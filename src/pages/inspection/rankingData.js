// src/pages/inspection/rankingData.js
// Branch Ranking — the data layer. Reads the feeds the engine needs and turns them into
// one metrics object per branch. No scoring here (that is branchScoring.js).
//
// Feeds (all already saved on the server, all read through /api/reports or /api/alerts):
//   daily logs ........ /api/reports/kpi-days  (count per day per log type, DAILY_LOG_BRANCHES)
//   findings .......... internal_multi_audit rows + NCR records (calendarData NCR_TYPES)
//   temperature ....... daily temperature logs (readings) + alerts rule "temperature" (out of range)
//   cooler status ..... /api/cooler-status/off-days (days every cooler of a sheet was paused
//                       or out of service: no log is expected, nothing is scored)
//   certificates ...... branch_certificates — the SGS validity dates (CERT_SITES, static)
//   OHC ............... ohc_certificate — one record per employee (name, branch, expiry)
//   maintenance ....... maintenance_request (status: Completed / Rejected)
//   reports ........... any report type (returns + the custom ones the admin picked)
//   alerts ............ /api/alerts (rule, branch, severity, status, title, link)
// The saved criteria (weights, locks, bonuses, manual grades, participation) live as one
// record of type inspection_ranking_config in the same tenant-scoped /api/reports store.

import API_BASE from "../../config/api";
import { DAILY_LOG_BRANCHES } from "../../utils/dailyLogs";
import { CERT_SITES } from "../monitor/branches/_shared/BranchCertificates";
import { AUDIT_TYPE, NCR_TYPES } from "../calendar/calendarData";
import {
  INSPECTION_BRANCHES,
  canonicalInspectionBranch,
  isKnownInspectionBranch,
  parseReportDate,
  resolveReportBranch,
} from "./inspectionBranches";

export const CONFIG_TYPE = "inspection_ranking_config";
const MAINTENANCE_TYPE = "maintenance_request";
const RETURNS_TYPE = "returns";
const OHC_TYPE = "ohc_certificate";
const REPORTS_URL = `${API_BASE}/api/reports`;
const ITEM_CAP = 300; // list entries kept per branch (the counts stay exact)

/* ===================== Dates ===================== */

const pad = (n) => String(n).padStart(2, "0");
export const ymd = (d) => (d instanceof Date && !isNaN(d) ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : "");

/** The date range a filter selects. Modes: year · month · quarter · custom. */
export function rangeFromFilter(f = {}, today = new Date()) {
  const year = Number(f.year) || today.getFullYear();
  if (f.mode === "month") {
    const m = Number(f.month) || today.getMonth() + 1;
    return { from: ymd(new Date(year, m - 1, 1)), to: ymd(new Date(year, m, 0)), year };
  }
  if (f.mode === "quarter") {
    const q = Number(f.quarter) || Math.floor(today.getMonth() / 3) + 1;
    return { from: ymd(new Date(year, (q - 1) * 3, 1)), to: ymd(new Date(year, q * 3, 0)), year };
  }
  if (f.mode === "custom") {
    return { from: f.from || `${year}-01-01`, to: f.to || ymd(today), year };
  }
  return { from: `${year}-01-01`, to: `${year}-12-31`, year };
}

/** Every calendar day from → to (inclusive), as YYYY-MM-DD, never past `cap`. */
function dayList(from, to, cap) {
  const end = to < cap ? to : cap;
  const out = [];
  if (!from || !end || from > end) return out;
  const d = new Date(`${from}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (d <= last) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

const inRange = (d, from, to) => !!d && ymd(d) >= from && ymd(d) <= to;

/* ===================== Fetch ===================== */

function unwrapList(data) {
  return Array.isArray(data) ? data
    : Array.isArray(data?.items) ? data.items
    : Array.isArray(data?.data) ? data.data
    : Array.isArray(data?.reports) ? data.reports
    : [];
}

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Failed (${res.status}) ${url.split("?")[0].replace(API_BASE, "")}`);
  const text = await res.text();
  try { return text ? JSON.parse(text) : null; } catch { return null; }
}

/** Report rows of one type that fall in the period (server from/to, then checked here). */
async function reportRows(type, from, to) {
  const json = await getJson(`${REPORTS_URL}?type=${encodeURIComponent(type)}&from=${from}&to=${to}&limit=5000`);
  return unwrapList(json);
}

/** Every row of a type, no date filter. */
async function typeRowsAll(type) {
  const json = await getJson(`${REPORTS_URL}?type=${encodeURIComponent(type)}&limit=5000`);
  return unwrapList(json);
}

/* ===================== Branch of a row ===================== */

function branchOf(row) {
  const r = resolveReportBranch(row);
  if (r.known) return r.code;
  const loc = canonicalInspectionBranch(row?.payload?.location || "");
  return isKnownInspectionBranch(loc) ? loc : "";
}

/** Where a report type is worked on in the app (for the "open" links). */
export function linkForReportType(type) {
  if (type === RETURNS_TYPE) return "/returns/menu";
  if (type === MAINTENANCE_TYPE) return "/maintenance-home";
  if (type === AUDIT_TYPE) return "/monitor/internal-audit";
  if (type === OHC_TYPE) return "/ohc/view";
  return "/monitor";
}

/* ===================== Loader ===================== */

/**
 * Build the metrics for the period. `reportTypes` = extra report types the admin chose
 * for custom criteria (returns is always included). Branches with no data at all in
 * the period are left out of `codes` so they do not show up as zeros.
 */
export async function loadRankingMetrics({ from, to, today = new Date(), reportTypes = [] }) {
  const cap = ymd(today);
  const days = dayList(from, to, cap);
  const types = [...new Set([RETURNS_TYPE, ...reportTypes])];
  const dailyDefs = DAILY_LOG_BRANCHES.map((b) => ({ code: b.perm, types: b.types }));
  const dailyTypes = [...new Set(dailyDefs.flatMap((b) => b.types.map(([t]) => t)))];

  const [kpi, offDays, audits, ncrRows, maint, alertsJson, ohcRows, ...typeRows] = await Promise.all([
    dailyTypes.length && days.length
      ? getJson(`${REPORTS_URL}/kpi-days?types=${encodeURIComponent(dailyTypes.join(","))}&from=${from}&to=${to}`)
      : Promise.resolve([]),
    // Not readable → every day is expected, as before.
    getJson(`${API_BASE}/api/cooler-status/off-days?from=${from}&to=${to}`)
      .then((j) => j?.data || {}).catch(() => ({})),
    reportRows(AUDIT_TYPE, from, to),
    Promise.all(NCR_TYPES.map((t) => reportRows(t, from, to))).then((g) => g.flat()),
    reportRows(MAINTENANCE_TYPE, from, to),
    getJson(`${API_BASE}/api/alerts?status=all&limit=1000`),
    typeRowsAll(OHC_TYPE),
    ...types.map((t) => reportRows(t, from, to)),
  ]);

  /* ---- daily logs (kpi-days: [{type, day, n}]) ---- */
  const kpiRows = Array.isArray(kpi) ? kpi : unwrapList(kpi);
  const idle = new Set(Object.entries(offDays).flatMap(([type, list]) => (list || []).map((day) => `${type}|${day}`)));
  const filed = new Set(kpiRows.map((r) => `${r.type}|${String(r.day).slice(0, 10)}`));
  const readings = new Map(); // code → temperature readings in the period
  const dailyByCode = {};
  for (const def of dailyDefs) {
    const byMonth = {};
    const missing = [];
    let done = 0;
    let expected = 0;
    for (const day of days) {
      const ym = day.slice(0, 7);
      for (const [type] of def.types) {
        const key = `${type}|${day}`;
        if (idle.has(key) && !filed.has(key)) continue; // every cooler was off that day
        byMonth[ym] = byMonth[ym] || { done: 0, expected: 0 };
        byMonth[ym].expected += 1;
        expected += 1;
        if (filed.has(key)) {
          byMonth[ym].done += 1;
          done += 1;
        } else if (missing.length < ITEM_CAP) {
          missing.push({ type, day });
        }
      }
    }
    dailyByCode[def.code] = expected ? { done, expected, byMonth, missing } : null;
  }
  for (const r of kpiRows) {
    const def = dailyDefs.find((d) => d.types.some(([t, tag]) => t === r.type && tag === "temp"));
    if (!def || idle.has(`${r.type}|${String(r.day).slice(0, 10)}`)) continue;
    readings.set(def.code, (readings.get(def.code) || 0) + (Number(r.n) || 1));
  }

  /* ---- alerts: counts in the period, the open ones, and each alert as a line ---- */
  const alertList = unwrapList(alertsJson);
  const alerts = {};
  const criticalOpen = {};
  const alertItems = {};
  for (const a of alertList) {
    const code = canonicalInspectionBranch(a?.branch || "");
    if (!isKnownInspectionBranch(code)) continue;
    const isOpen = String(a?.status || "").toLowerCase() === "open";
    if (isOpen && String(a?.severity || "").toLowerCase() === "critical") {
      criticalOpen[code] = (criticalOpen[code] || 0) + 1;
    }
    const when = parseReportDate(a?.created_at || a?.createdAt);
    const rule = String(a?.rule || "");
    if (!rule) continue;
    if (isOpen || inRange(when, from, to)) {
      (alertItems[code] = alertItems[code] || []).push({
        id: a.id ?? null,
        rule,
        severity: String(a?.severity || "warning").toLowerCase(),
        status: String(a?.status || ""),
        title: String(a?.title || rule),
        body: String(a?.body || ""),
        link: String(a?.link || ""),
        at: when,
        open: isOpen,
      });
    }
    if (!inRange(when, from, to)) continue;
    alerts[code] = alerts[code] || {};
    alerts[code][rule] = (alerts[code][rule] || 0) + 1;
  }

  /* ---- findings: inspection findings + NCR records ---- */
  const findings = {};
  const pushFinding = (code, f) => { (findings[code] = findings[code] || []).push(f); };
  for (const r of audits) {
    const p = r?.payload || {};
    const header = p.header || {};
    const date = parseReportDate(header.date || r.reportDate || r.created_at || r.createdAt);
    const code = branchOf(r);
    if (!code || !inRange(date, from, to)) continue;
    for (const row of Array.isArray(p.table) ? p.table : []) {
      pushFinding(code, {
        open: String(row?.status || "").toLowerCase() !== "closed",
        date,
        closedAt: parseReportDate(row?.closureDate || row?.closedAt || row?.closed_at),
        title: String(row?.finding || row?.description || row?.item || row?.observation || row?.title || "Inspection finding"),
        ref: String(header.reportNo || ""),
        reportId: r.id ?? null,
        link: linkForReportType(AUDIT_TYPE),
      });
    }
  }
  for (const r of ncrRows) {
    const p = r?.payload || {};
    const extras = p.correctiveActionExtras || {};
    const head = p.headRow || {};
    const date = parseReportDate(head.reportDate || p.date || r.reportDate || r.created_at || r.createdAt);
    const code = branchOf(r);
    if (!code || !inRange(date, from, to)) continue;
    pushFinding(code, {
      open: !/closed/i.test(String(extras.status || "Open")),
      date,
      closedAt: parseReportDate(extras.closedAt || extras.closureDate),
      title: String(r.title || p.title || "Non-conformance"),
      ref: String(head.ncNo || head.ncNumber || p.ncNumber || ""),
      reportId: r.id ?? null,
      link: "/monitor",
    });
  }

  /* ---- maintenance: counts, plus the open requests ---- */
  const maintenance = {};
  for (const r of maint) {
    const p = r?.payload || {};
    const code = branchOf(r);
    const date = parseReportDate(p.dateOfForm || r.reportDate || r.created_at || r.createdAt);
    if (!code || !inRange(date, from, to)) continue;
    const status = String(p.status || "");
    if (/rejected|مرفوض/i.test(status)) continue;
    maintenance[code] = maintenance[code] || { done: 0, total: 0, open: [] };
    maintenance[code].total += 1;
    if (/completed|مكتمل/i.test(status)) {
      maintenance[code].done += 1;
    } else if (maintenance[code].open.length < ITEM_CAP) {
      maintenance[code].open.push({
        id: r.id ?? null,
        ref: String(p.requestNo || p.ref || p.refNo || ""),
        title: String(p.title || p.subject || p.description || p.problem || p.item || "Maintenance request"),
        status: status || "New",
        date,
        link: linkForReportType(MAINTENANCE_TYPE),
      });
    }
  }

  /* ---- report counts per type (returns + custom), with the records behind them ---- */
  const counts = {};
  const reportItems = {};
  types.forEach((type, i) => {
    for (const r of typeRows[i]) {
      const date = parseReportDate(r?.payload?.date || r?.payload?.header?.date || r.reportDate || r.created_at || r.createdAt);
      if (!inRange(date, from, to)) continue;
      const items = Array.isArray(r?.payload?.items) ? r.payload.items : [];
      const itemBranches = items.map((it) => canonicalInspectionBranch(it?.branch || "")).filter((c) => isKnownInspectionBranch(c));
      const hits = itemBranches.length ? itemBranches : [branchOf(r)].filter(Boolean);
      const title = String(r.title || r?.payload?.title || r?.payload?.item || type);
      for (const code of hits) {
        counts[code] = counts[code] || {};
        counts[code][type] = (counts[code][type] || 0) + 1;
        reportItems[code] = reportItems[code] || {};
        const list = (reportItems[code][type] = reportItems[code][type] || []);
        if (list.length < ITEM_CAP) list.push({ id: r.id ?? null, date, title, link: linkForReportType(type) });
      }
    }
  });

  /* ---- OHC: one record per employee certificate ---- */
  const ohc = {};
  for (const r of ohcRows) {
    const p = r?.payload || {};
    const code = branchOf(r);
    if (!code) continue;
    (ohc[code] = ohc[code] || []).push({
      id: r.id ?? null,
      name: String(p.fullName || p.name || p.employeeName || "—"),
      expiry: parseReportDate(p.expiryDate || p.expiry),
      link: linkForReportType(OHC_TYPE),
    });
  }

  /* ---- certificates (static validity dates from the SGS certificates) ---- */
  const certs = {};
  for (const [site, info] of Object.entries(CERT_SITES)) {
    certs[site] = info.certs.map((c) => ({
      name: c.short || c.standard || "Certificate",
      certNo: c.certNo || "",
      validTo: parseReportDate(c.validTo),
      link: "/monitor",
    }));
  }

  /* ---- assemble per branch; include only branches with data in the period ---- */
  const metrics = {};
  const codes = [];
  for (const b of INSPECTION_BRANCHES) {
    const code = b.code;
    const temp = readings.get(code) || 0;
    const out = alerts[code]?.temperature || 0;
    const reports = Object.fromEntries(types.map((t) => [t, counts[code]?.[t] || 0]));
    const m = {
      dailyLogs: dailyByCode[code] || null,
      findings: findings[code] || [],
      temperature: (temp || out) ? { readings: temp, outOfRange: out } : null,
      certs: certs[code] || null,
      ohc: ohc[code] || [],
      maintenance: maintenance[code] || null,
      reports,
      reportItems: reportItems[code] || {},
      alerts: alerts[code] || {},
      alertItems: alertItems[code] || [],
      criticalOpen: criticalOpen[code] || 0,
    };
    const hasData = !!m.dailyLogs
      || m.findings.length > 0
      || !!m.temperature
      || !!m.certs
      || m.ohc.length > 0
      || !!m.maintenance
      || Object.values(reports).some((n) => n > 0)
      || Object.keys(m.alerts).length > 0
      || m.criticalOpen > 0;
    if (hasData) {
      metrics[code] = m;
      codes.push(code);
    }
  }

  return { metrics, codes, days: days.length, from, to, today, reportTypes: types };
}

/* ===================== Saved config ===================== */

/** The saved criteria record (newest), or null when none was saved yet. */
export async function fetchRankingConfig() {
  const json = await getJson(`${REPORTS_URL}?type=${encodeURIComponent(CONFIG_TYPE)}&limit=500`);
  const rows = unwrapList(json);
  const sorted = rows
    .map((r) => ({ row: r, at: new Date(r?.payload?.updatedAt || r?.updated_at || r?.created_at || 0).getTime() || 0 }))
    .sort((a, b) => b.at - a.at);
  if (!sorted.length) return { config: null, id: null };
  const r = sorted[0].row;
  return { config: r.payload?.config || null, id: r.id ?? r._id ?? r.payload?.id ?? null };
}

async function safeJson(res) {
  const text = await res.text();
  try { return text ? JSON.parse(text) : null; } catch { return text || null; }
}

/**
 * Save the criteria config on the server. Updates the existing record by id (never the
 * generic PUT, which upserts by date). Returns the record id.
 */
export async function saveRankingConfig(config, id) {
  const year = new Date().getFullYear();
  const body = {
    type: CONFIG_TYPE,
    title: "Branch ranking criteria",
    branch: "ALL",
    reportDate: `${year}-01-01`,
    payload: { config, updatedAt: new Date().toISOString() },
  };
  let res;
  if (id) {
    res = await fetch(`${REPORTS_URL}/${encodeURIComponent(id)}`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (!res.ok) {
      res = await fetch(`${REPORTS_URL}/${encodeURIComponent(id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
    }
  } else {
    res = await fetch(REPORTS_URL, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body),
    });
  }
  if (!res.ok) {
    const d = await safeJson(res);
    throw new Error(d?.message || d?.error || `Failed (${res.status})`);
  }
  const saved = await safeJson(res);
  return saved?.id ?? saved?._id ?? saved?.report?.id ?? id ?? null;
}
