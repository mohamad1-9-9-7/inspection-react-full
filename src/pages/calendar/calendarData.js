// src/pages/calendar/calendarData.js
// Pure helpers for the calendar: the saved records, grouped by day.
// No React and no network here, so the rules can be read on their own.
//
// Sources (all already saved on the server):
//   internal_multi_audit        → branch inspections + their open findings
//   municipality_inspection     → municipality visits (Dubai ones are flagged)
//   training_session            → internal training sessions
//   *_non_conformance / ncr     → non-conformance reports (NCR)
//   email_history (sent_at)     → e-mails sent that day, sorted by category
//   calendar_appointment        → appointments booked in the calendar (new)
import { parseReportDate, resolveReportBranch } from "../inspection/inspectionBranches";
import { normalizeVisit } from "../haccp-iso/dmInspectionShared";

export const AUDIT_TYPE = "internal_multi_audit";
export const VISIT_TYPE = "municipality_inspection";
export const TRAINING_TYPE = "training_session";
export const NCR_TYPES = ["qcs_non_conformance", "pos19_non_conformance", "hse_ncr_reports", "sweets_non_conformance"];
export const APPOINTMENT_TYPE = "calendar_appointment";

const pad = (n) => String(n).padStart(2, "0");

/** Local calendar day as YYYY-MM-DD ("" when the date is not valid). */
export function dayKey(d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Which group an e-mail belongs to, from the report_type it was sent with. */
export function emailCategory(reportType = "") {
  const s = String(reportType).toLowerCase();
  if (/garbage|waste/.test(s)) return "other";
  if (/destruct|condemn|disposal/.test(s)) return "disposal";
  if (/receiv|raw_material|(^|_)rm_/.test(s)) return "receiving";
  if (/non_conform|ncr|capa/.test(s)) return "ncr";
  if (/internal_(multi_)?audit|internal_audit/.test(s)) return "audit";
  if (/training/.test(s)) return "training";
  return "other";
}

export const EMAIL_CATS = ["disposal", "receiving", "ncr", "audit", "training", "other"];

const blankDay = () => ({ audits: [], visits: [], trainings: [], ncrs: [], emails: [], appointments: [] });

/** Group every record by its day. Returns { "YYYY-MM-DD": { audits, visits, trainings, ncrs, emails, appointments } }. */
export function buildCalendarIndex({
  audits = [], visits = [], trainings = [], ncrs = [], emails = [], appointments = [],
}) {
  const index = {};
  const dayOf = (key) => {
    if (!key) return null;
    if (!index[key]) index[key] = blankDay();
    return index[key];
  };

  for (const r of audits) {
    const p = r?.payload || {};
    const header = p.header || {};
    const day = dayOf(dayKey(parseReportDate(header.date || r.reportDate || p.createdAt || r.created_at || r.createdAt || r.timestamp)));
    if (!day) continue;
    const branch = resolveReportBranch(r);
    const rows = Array.isArray(p.table) ? p.table : [];
    day.audits.push({
      id: r.id ?? r._id ?? null,
      branch: branch.code || branch.raw || "",
      auditBy: header.auditConductedBy || "",
      reportNo: header.reportNo || "",
      findings: rows.length,
      open: rows.filter((x) => String(x?.status || "").toLowerCase() !== "closed").length,
    });
  }

  for (const raw of visits) {
    const v = normalizeVisit(raw);
    const day = dayOf(dayKey(parseReportDate(v.inspectionDate)));
    if (!day) continue;
    day.visits.push({
      id: v.id,
      municipality: v.municipality,
      isDubai: /dubai|دبي/i.test(v.municipality || ""),
      branch: v.branchName,
      visitType: v.visitType,
      outcome: v.outcome,
      inspector: v.inspectorName,
      notes: v.notes,
      openFindings: v.findings.filter((f) => f.status === "open"),
    });
  }

  for (const r of trainings) {
    const p = r?.payload || {};
    const day = dayOf(dayKey(parseReportDate(p.date || p.reportDate || r.created_at || r.createdAt)));
    if (!day) continue;
    day.trainings.push({
      id: r.id ?? r._id ?? null,
      title: p.title || r.title || "",
      module: p.moduleName || "",
      branch: p.branch || r.branch || "",
      conductedBy: p.conductedBy || "",
      participants: Array.isArray(p.participants) ? p.participants.length : 0,
    });
  }

  for (const r of ncrs) {
    const p = r?.payload || {};
    const head = p.headRow || {};
    const day = dayOf(dayKey(parseReportDate(head.reportDate || p.date || r.created_at || r.createdAt)));
    if (!day) continue;
    const status = p?.correctiveActionExtras?.status || "Open";
    day.ncrs.push({
      id: r.id ?? r._id ?? null,
      branch: p.branch || p.location || "",
      status,
      open: !/closed/i.test(status),
      ref: head.ncNo || head.ncNumber || p.ncNumber || "",
      title: r.title || p.title || "",
    });
  }

  for (const e of emails) {
    const sent = new Date(e.sent_at ?? e.sentAt);
    const day = dayOf(dayKey(sent));
    if (!day) continue;
    const reportType = e.report_type ?? e.reportType ?? "";
    day.emails.push({
      id: e.id,
      subject: e.subject || "",
      sentBy: e.sent_by ?? e.sentBy ?? "",
      reportType,
      cat: emailCategory(reportType),
      recipients: Number(e.recipient_count ?? e.recipientCount) || 0,
      at: sent,
    });
  }

  for (const r of appointments) {
    const p = r?.payload || {};
    const day = dayOf(p.date);
    if (!day) continue;
    day.appointments.push({
      id: r.id ?? r._id ?? null,
      title: p.title || "",
      time: p.time || "",
      notes: p.notes || "",
      done: !!p.done,
      remindAt: p.remindAt || "",
      notifiedAt: p.notifiedAt || "",
      raw: p,
    });
  }

  for (const k of Object.keys(index)) {
    index[k].appointments.sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  }
  return index;
}

/** The counts shown on a day cell and in the day summary. */
export function daySummary(day) {
  const emailCats = Object.fromEntries(EMAIL_CATS.map((c) => [c, 0]));
  if (!day) {
    return {
      branchVisits: 0, municipal: 0, dubai: 0, trainings: 0, ncrs: 0, openNcrs: 0,
      emails: 0, emailCats, openNotes: 0, openAppts: 0,
    };
  }
  for (const e of day.emails) emailCats[e.cat] = (emailCats[e.cat] || 0) + 1;
  return {
    branchVisits: day.audits.length,
    municipal: day.visits.length,
    dubai: day.visits.filter((v) => v.isDubai).length,
    trainings: day.trainings.length,
    ncrs: day.ncrs.length,
    openNcrs: day.ncrs.filter((n) => n.open).length,
    emails: day.emails.length,
    emailCats,
    openNotes:
      day.audits.reduce((s, a) => s + a.open, 0) +
      day.visits.reduce((s, v) => s + v.openFindings.length, 0),
    openAppts: day.appointments.filter((a) => !a.done).length,
  };
}

/** ISO time to fire the reminder: the appointment moment minus `minutesBefore`. "" if incomplete. */
export function remindAtOf(date, time, minutesBefore) {
  if (!date || !time) return "";
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const when = new Date(y, m - 1, d, hh, mm);
  if (isNaN(when.getTime())) return "";
  when.setMinutes(when.getMinutes() - (Number(minutesBefore) || 0));
  return when.toISOString();
}
