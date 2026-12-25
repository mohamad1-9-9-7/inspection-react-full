// src/pages/calendar/engine/sources.js
// Turns saved records into the plain shapes the rules use. Every date leaves
// here as "YYYY-MM-DD" or is dropped. Nothing here reads the network.
import { canonicalInspectionBranch, isKnownInspectionBranch, resolveReportBranch } from "../../inspection/inspectionBranches";
import { normalizeVisit } from "../../haccp-iso/dmInspectionShared";
import { parseYmd, ymd } from "./dates";

/** Canonical branch code for any branch spelling, or "" when unknown. */
export function branchCodeOf(raw) {
  if (!raw) return "";
  const code = canonicalInspectionBranch(String(raw).trim());
  return code && isKnownInspectionBranch(code) ? code : "";
}

const dayOf = (v) => {
  const d = parseYmd(v);
  return d ? ymd(d) : "";
};

const PEST = /pest|insect|rodent|مكافحة|حشر|قوارض/i;
const LAB = /swab|water|lab|مسحة|مسحات|ماء|تحليل|مختبر/i;

/** Expiry items from licences, calibrations, training certificates and OHC cards. */
export function expiryItemsFrom({ licenses = [], calibrations = [], certificates = [], ohc = [] }) {
  const out = [];

  for (const r of licenses) {
    const p = r?.payload || {};
    const branch = branchCodeOf(p.branch);
    if (p.license?.expiryDate) {
      const name = p.license.name || "License";
      out.push({
        kind: "license",
        subject: `license|${branch}|${name}`,
        title: name,
        branch,
        date: dayOf(p.license.expiryDate),
      });
    }
    for (const c of Array.isArray(p.contracts) ? p.contracts : []) {
      const date = dayOf(c?.expiryDate);
      if (!date) continue;
      const type = String(c.contractType || "");
      const kind = PEST.test(type) ? "pest" : LAB.test(type) ? "lab" : "contract";
      out.push({
        kind,
        subject: `contract|${branch}|${c.uid || type}|${c.companyName || ""}`,
        title: `${type || "Contract"}${c.companyName ? ` · ${c.companyName}` : ""}`,
        branch,
        date,
      });
    }
  }

  for (const r of calibrations) {
    const p = r?.payload || {};
    const date = dayOf(p.nextDueDate);
    if (!date) continue;
    const branch = branchCodeOf(p.branch);
    const name = p.equipmentName || "Equipment";
    out.push({
      kind: "calibration",
      subject: `calibration|${branch}|${name}`,
      title: name,
      branch,
      date,
      failed: p.result === "FAIL",
    });
  }

  for (const r of certificates) {
    const p = r?.payload || {};
    const date = dayOf(p.expiryDate);
    if (!date) continue;
    const who = p.name || p.employeeName || p.appNo || `#${r.id ?? ""}`;
    const course = p.courseType || "Training";
    out.push({
      kind: "training_cert",
      subject: `cert|${who}|${course}`,
      title: `${course} · ${who}`,
      branch: branchCodeOf(p.branch),
      date,
    });
  }

  for (const r of ohc) {
    const p = r?.payload || {};
    const date = dayOf(p.expiryDate);
    if (!date) continue;
    const who = p.name || p.appNo || `#${r.id ?? ""}`;
    out.push({
      kind: "ohc",
      subject: `ohc|${who}`,
      title: `OHC · ${who}`,
      branch: branchCodeOf(p.branch),
      date,
    });
  }

  return out;
}

/** Only the latest expiry per subject counts: old renewals are history, not tasks. */
export function latestPerSubject(items) {
  const best = new Map();
  for (const it of items) {
    const cur = best.get(it.subject);
    if (!cur || it.date > cur.date) best.set(it.subject, it);
  }
  return [...best.values()];
}

/** CCP readings that broke their critical limit (the form saves autoEval on every reading). */
export function ccpDeviationsFrom(records) {
  const out = [];
  for (const r of records) {
    const p = r?.payload || {};
    const deviated = p.autoEval?.isDeviation === true || p.autoEval?.withinLimit === false;
    if (!deviated) continue;
    const date = dayOf(p.reportDate || p.savedAt || r.created_at || r.createdAt);
    if (!date) continue;
    out.push({
      id: r.id ?? r._id ?? null,
      date,
      branch: branchCodeOf(p.product?.branch),
      title: p.ccpSnapshot?.nameEn || p.ccpName || "CCP",
      reading: p.reading?.value ?? "",
    });
  }
  return out;
}

/** Internal branch audits, with their table rows kept for the scoring rules. */
export function auditsFrom(records) {
  const out = [];
  for (const r of records) {
    const p = r?.payload || {};
    const header = p.header || {};
    const date = dayOf(header.date || r.reportDate || p.createdAt || r.created_at || r.createdAt);
    if (!date) continue;
    out.push({
      id: r.id ?? r._id ?? null,
      date,
      branch: resolveReportBranch(r).code || "",
      auditBy: header.auditConductedBy || "",
      reportNo: header.reportNo || "",
      rows: Array.isArray(p.table) ? p.table : [],
    });
  }
  return out;
}

/** Municipality visits as calendar items. */
export function municipalFrom(records) {
  const out = [];
  for (const raw of records) {
    const v = normalizeVisit(raw);
    const date = dayOf(v.inspectionDate);
    if (!date) continue;
    out.push({
      id: v.id,
      date,
      branch: branchCodeOf(v.branchName),
      municipality: v.municipality || "",
      isDubai: /dubai|دبي/i.test(v.municipality || ""),
    });
  }
  return out;
}

/** Planned visits booked in the calendar (calendar_appointment records). */
export function appointmentsFrom(records) {
  const out = [];
  for (const r of records) {
    const p = r?.payload || {};
    const date = dayOf(p.date || p.reportDate);
    if (!date) continue;
    out.push({
      id: r.id ?? r._id ?? null,
      date,
      time: /^\d{2}:\d{2}$/.test(p.time || "") ? p.time : "",
      title: p.title || "",
      branch: branchCodeOf(p.branch),
      inspector: p.inspector || "",
      done: !!p.done,
      notes: p.notes || "",
      raw: p,
    });
  }
  return out;
}
