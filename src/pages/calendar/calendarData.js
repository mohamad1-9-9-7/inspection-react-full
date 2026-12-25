// src/pages/calendar/calendarData.js
// Pure helpers for the calendar card: the saved records, grouped by day.
// No React and no network here, so the rules can be read on their own.
//
// Sources (all already saved on the server):
//   internal_multi_audit        → branch visits + their open findings
//   municipality_inspection     → municipality visits (Dubai ones are flagged)
//   email_history (sent_at)     → e-mails sent that day
//   calendar_appointment        → appointments the user books here (new)
import { parseReportDate, resolveReportBranch } from "../inspection/inspectionBranches";
import { normalizeVisit } from "../haccp-iso/dmInspectionShared";

export const AUDIT_TYPE = "internal_multi_audit";
export const VISIT_TYPE = "municipality_inspection";
export const APPOINTMENT_TYPE = "calendar_appointment";

const pad = (n) => String(n).padStart(2, "0");

/** Local calendar day as YYYY-MM-DD ("" when the date is not valid). */
export function dayKey(d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const blankDay = () => ({ audits: [], visits: [], emails: [], appointments: [] });

/** Group every record by its day. Returns { "YYYY-MM-DD": { audits, visits, emails, appointments } }. */
export function buildCalendarIndex({ audits = [], visits = [], emails = [], appointments = [] }) {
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

  for (const e of emails) {
    const sent = new Date(e.sent_at ?? e.sentAt);
    const day = dayOf(dayKey(sent));
    if (!day) continue;
    day.emails.push({
      id: e.id,
      subject: e.subject || "",
      sentBy: e.sent_by ?? e.sentBy ?? "",
      reportType: e.report_type ?? e.reportType ?? "",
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

/** The counts shown on a day cell and in the day panel. */
export function daySummary(day) {
  if (!day) return { branchVisits: 0, municipal: 0, dubai: 0, emails: 0, openNotes: 0, openAppts: 0 };
  return {
    branchVisits: day.audits.length,
    municipal: day.visits.length,
    dubai: day.visits.filter((v) => v.isDubai).length,
    emails: day.emails.length,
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
