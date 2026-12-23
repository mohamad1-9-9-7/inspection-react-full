// src/companies/exaltis/inspection/branchInspectionModel.js
// Branch inspection (CAPA): the rules for one report, kept apart from the screens
// so they can be tested on their own.
//
// A report is one branch visit: a header and a table of findings. Each finding has
// a "before" photo (what the inspector saw) and a "correction & action" photo (what
// was done about it). Photos are hosted URLs from utils/imageUpload.js, never
// base64. The payload is stored on the server under REPORT_TYPE.

export const REPORT_TYPE = "sweets_branch_inspection";
export const TEMPLATE = "branch_inspection_v1";
export const MAX_PHOTOS = 5;
export const DEFAULT_BRANCH = "Main Branch";
export const RISK_LEVELS = ["Low", "Medium", "High"];
export const STATUSES = ["Open", "In Progress", "Closed"];

const MONTHS_BACK = { "3m": 3, "6m": 6, "12m": 12 };

const text = (v) => (v == null ? "" : String(v));
/** Photo URLs only: blanks and embedded data URIs are dropped. */
const photoList = (v) =>
  Array.isArray(v) ? v.filter((u) => typeof u === "string" && u.trim() !== "" && !/^data:/i.test(u)) : [];
const pad = (n) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD (local, not UTC: the site runs on UAE time). */
export function isoDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** One finding row with every field present; unknown risk/status codes are dropped. */
export function makeFinding(seed = {}) {
  return {
    finding: text(seed.finding),
    rootCause: text(seed.rootCause),
    corrective: text(seed.corrective),
    beforeImgs: photoList(seed.beforeImgs),
    correctionImgs: photoList(seed.correctionImgs),
    risk: RISK_LEVELS.includes(seed.risk) ? seed.risk : "",
    riskNotes: text(seed.riskNotes),
    status: STATUSES.includes(seed.status) ? seed.status : "",
  };
}

export function makeHeader(seed = {}) {
  return {
    date: text(seed.date).slice(0, 10),
    reportNo: text(seed.reportNo),
    branch: text(seed.branch).trim() || DEFAULT_BRANCH,
    auditedBy: text(seed.auditedBy),
    branchSupervisor: text(seed.branchSupervisor),
  };
}

export function makeFooter(seed = {}) {
  return { commentForNext: text(seed.commentForNext), reviewedBy: text(seed.reviewedBy) };
}

/** A row counts once anything on it is filled in. Blank rows are not saved. */
export function isUsedFinding(f) {
  return (
    [f.finding, f.rootCause, f.corrective, f.riskNotes].some((s) => text(s).trim() !== "") ||
    f.beforeImgs.length > 0 ||
    f.correctionImgs.length > 0 ||
    f.risk !== "" ||
    f.status !== ""
  );
}

/** Every photo URL on these findings, before and correction. */
export function allPhotoUrls(findings) {
  return findings.flatMap((f) => [...f.beforeImgs, ...f.correctionImgs]);
}

/** Counts for the KPI tiles. Only used rows count. */
export function kpisOf(findings) {
  const used = findings.filter(isUsedFinding);
  const count = (pred) => used.filter(pred).length;
  const closed = count((f) => f.status === "Closed");
  return {
    total: used.length,
    closed,
    open: count((f) => f.status === "Open"),
    inProgress: count((f) => f.status === "In Progress"),
    highRisk: count((f) => f.risk === "High"),
    percentClosed: used.length ? Math.round((closed / used.length) * 100) : 0,
    withBeforePhoto: count((f) => f.beforeImgs.length > 0),
    withCorrectionPhoto: count((f) => f.correctionImgs.length > 0),
  };
}

/** What must be fixed before saving. `code` is "" when the report is valid. */
export function validateReport({ header, findings }) {
  if (!text(header.date)) return { ok: false, code: "date" };
  if (!text(header.branch).trim()) return { ok: false, code: "branch" };
  const used = findings.map((f, i) => ({ f, row: i + 1 })).filter(({ f }) => isUsedFinding(f));
  if (used.length === 0) return { ok: false, code: "no-findings" };
  const blank = used.find(({ f }) => text(f.finding).trim() === "");
  if (blank) return { ok: false, code: "no-description", row: blank.row };
  return { ok: true, code: "" };
}

/** The payload stored on the server for one report. */
export function buildPayload({ header, findings, footer, createdAt, now = new Date() }) {
  const h = makeHeader(header);
  const table = findings.filter(isUsedFinding).map((f) => makeFinding(f));
  const stamp = now.toISOString();
  return {
    template: TEMPLATE,
    title: `${h.branch} - ${h.date}`,
    // Kept here as well as in header: the server does not keep a top-level branch.
    branch: h.branch,
    header: h,
    table,
    footer: makeFooter(footer),
    kpis: kpisOf(table),
    createdAt: createdAt || stamp,
    updatedAt: stamp,
  };
}

/** A saved row from GET /api/reports, in the shape the screens use. */
export function reportFromServer(row = {}) {
  const p = row && row.payload && typeof row.payload === "object" ? row.payload : {};
  return {
    id: row && row.id != null ? String(row.id) : "",
    header: makeHeader({
      date: p.header?.date || row?.reportDate || "",
      reportNo: p.header?.reportNo,
      branch: p.header?.branch || p.branch,
      auditedBy: p.header?.auditedBy,
      branchSupervisor: p.header?.branchSupervisor,
    }),
    findings: (Array.isArray(p.table) ? p.table : []).map((f) => makeFinding(f)),
    footer: makeFooter(p.footer),
    createdAt: text(p.createdAt || row?.created_at || row?.createdAt),
  };
}

/** Newest first: by inspection date, then by when it was saved. */
export function sortNewestFirst(reports) {
  return [...reports].sort(
    (a, b) => b.header.date.localeCompare(a.header.date) || b.createdAt.localeCompare(a.createdAt)
  );
}

/** Earliest date a period shows, or "" for all time. */
export function periodFloor(period, today = new Date()) {
  const months = MONTHS_BACK[period];
  if (!months) return "";
  return isoDate(new Date(today.getFullYear(), today.getMonth() - months, today.getDate()));
}

/** The list filters: period, branch, text search, and only reports with open findings. */
export function filterReports(
  reports,
  { period = "3m", branch = "", query = "", onlyOpen = false, today } = {}
) {
  const floor = periodFloor(period, today);
  const q = text(query).trim().toLowerCase();
  return reports.filter((r) => {
    if (floor && r.header.date < floor) return false;
    if (branch && r.header.branch !== branch) return false;
    if (onlyOpen) {
      const k = kpisOf(r.findings);
      if (k.open + k.inProgress === 0) return false;
    }
    if (!q) return true;
    const haystack = [
      r.header.date,
      r.header.branch,
      r.header.reportNo,
      r.header.auditedBy,
      r.header.branchSupervisor,
      ...r.findings.map((f) => f.finding),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

/** Branch names used by the reports, sorted, for the branch filter. */
export function branchesOf(reports) {
  return [...new Set(reports.map((r) => r.header.branch))].sort();
}
