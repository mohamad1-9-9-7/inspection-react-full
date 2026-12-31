// src/pages/inspection/branchScoring.js
// Branch Ranking — the scoring engine. Pure functions only: no React, no network.
//
// Model
//   • Criteria carry weights in percent. Weights are stored in TENTHS (integers)
//     inside the arithmetic, so the sum stays exactly 100.0 and never drifts.
//   • A branch's base score = Σ(weight × score) / Σ(weight of the criteria that
//     HAVE data for that branch). A criterion with no data is N/A — it is left out
//     and the rest are re-weighted, never scored as 0.
//   • Bonuses (+) and penalties (−) are added on top and the total is clamped to 0–100.
//   • Auto-normalize: changing a weight / enabling / adding / removing a criterion
//     redistributes the difference over the other enabled, UNLOCKED criteria.

export const TOTAL = 100;
const SCALE = 10; // tenths of a percent
const DAY_MS = 86400000;
const HOUR_MS = 3600000;

const toT = (w) => Math.round((Number(w) || 0) * SCALE);
const fromT = (t) => Math.round(t) / SCALE;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const round1 = (v) => Math.round(Number(v) * 10) / 10;
const pct = (a, b) => (b > 0 ? round1((a / b) * 100) : null);

/* ===================== Defaults ===================== */

// Built-in criteria. `source` names the data feed (see rankingData.js).
export const DEFAULT_CRITERIA = [
  { key: "dailyLogs", source: "daily", mode: "auto", direction: "higher", weight: 25, enabled: true, locked: false, builtin: true,
    nameEn: "Daily logs filed", nameAr: "التزام السجلات اليومية" },
  { key: "ncrCapa", source: "findings", mode: "auto", direction: "higher", weight: 25, enabled: true, locked: false, builtin: true,
    nameEn: "Inspection findings closed (NCR / CAPA)", nameAr: "التفتيش وإغلاق الملاحظات (NCR / CAPA)" },
  { key: "temperature", source: "temperature", mode: "auto", direction: "higher", weight: 20, enabled: true, locked: false, builtin: true,
    nameEn: "Cold-chain temperature", nameAr: "الالتزام الحراري (Cold Rooms / Chillers)" },
  { key: "ohcTraining", source: "certs", mode: "auto", direction: "higher", weight: 15, enabled: true, locked: false, builtin: true,
    nameEn: "Health certificates valid", nameAr: "الشهادات الصحية والتدريب" },
  { key: "returns", source: "report:returns", mode: "auto", direction: "lower", weight: 10, enabled: true, locked: false, builtin: true,
    nameEn: "Returns (lower is better)", nameAr: "المرتجعات (الأقل أفضل)" },
  { key: "maintenance", source: "maintenance", mode: "auto", direction: "higher", weight: 5, enabled: true, locked: false, builtin: true,
    nameEn: "Maintenance closed", nameAr: "الصيانة والاستجابة" },
];

// Bonus / penalty switches. `points` is always a positive number here; the kind sets the sign.
export const BONUS_META = {
  fullDailyMonth: { kind: "bonus",   points: 3, labelEn: "Full month of daily logs (100%)", labelAr: "التزام 100% بالسجلات اليومية لشهر كامل" },
  fastClosure:    { kind: "bonus",   points: 2, labelEn: "Every finding closed within the window", labelAr: "إغلاق كل ملاحظات التفتيش خلال المهلة السريعة" },
  expiredCert:    { kind: "penalty", points: 2, labelEn: "Per health certificate expired beyond grace", labelAr: "عن كل شهادة صحية منتهية تجاوزت فترة السماح" },
  lateFinding:    { kind: "penalty", points: 1, labelEn: "Per inspection finding late beyond SLA", labelAr: "عن كل ملاحظة تفتيش متأخرة عن المهلة" },
};

export const DEFAULT_BONUSES = Object.keys(BONUS_META).map((key) => ({ key, enabled: true, points: BONUS_META[key].points }));

export const DEFAULT_PARAMS = {
  slaDays: 14,         // a finding older than this (and still open / closed late) counts as late
  certGraceDays: 7,    // a certificate expired for more than this counts against the branch
  fastCloseHours: 48,  // "all findings closed within 48h" bonus window
  alertPenalty: 10,    // each alert of a custom alert-criterion costs this many points
};

// Alert rules the server raises (utils/alertEngine.cjs) — usable as an auto criterion.
export const ALERT_RULES = [
  { id: "temperature", en: "Temperature out of range", ar: "حرارة خارج النطاق" },
  { id: "ccp", en: "CCP limit breach", ar: "تجاوز حد CCP" },
  { id: "missedReports", en: "Missed daily reports", ar: "تقارير يومية لم تُرفع" },
  { id: "noReadingToday", en: "No temperature reading", ar: "لا قراءة حرارة" },
  { id: "expiries", en: "Expiring items", ar: "عناصر قاربت على الانتهاء" },
  { id: "capa", en: "Overdue CAPA", ar: "إجراء تصحيحي متأخر" },
];

// Report types usable as an auto criterion (a count of records per branch).
export const REPORT_SOURCES = [
  { id: "returns", en: "Returns", ar: "المرتجعات" },
  { id: "maintenance_request", en: "Maintenance requests", ar: "طلبات الصيانة" },
  { id: "training_session", en: "Training sessions", ar: "جلسات التدريب" },
  { id: "municipality_inspection", en: "Municipality inspections", ar: "تفتيش البلدية" },
];

/* ===================== Participation ===================== */
// branchStatus[code] = { participating, closed }. A branch with no entry is
// participating and not closed. Only non-default entries are stored.
// Included in the ranking ⇔ participating AND NOT closed. Data is never deleted.

export function participationOf(branchStatus, code) {
  const s = branchStatus?.[code];
  return { participating: s?.participating !== false, closed: s?.closed === true };
}

export function isIncluded(branchStatus, code) {
  const p = participationOf(branchStatus, code);
  return p.participating && !p.closed;
}

/** "active" | "excluded" (temporarily left out) | "closed" (closed branch). Closed wins. */
export function statusOfBranch(branchStatus, code) {
  const p = participationOf(branchStatus, code);
  if (p.closed) return "closed";
  if (!p.participating) return "excluded";
  return "active";
}

/** Store a branch's flags, dropping the entry when it is back to the default. */
export function withParticipation(branchStatus, code, patch) {
  const cur = participationOf(branchStatus, code);
  const next = { ...cur, ...patch };
  // A closed branch can never be "participating": ticking Closed unticks it.
  if (patch.closed === true) next.participating = false;
  const out = { ...(branchStatus || {}) };
  if (next.participating && !next.closed) delete out[code];
  else out[code] = { participating: next.participating, closed: next.closed };
  return out;
}

export function defaultConfig() {
  return {
    criteria: DEFAULT_CRITERIA.map((c) => ({ ...c })),
    bonuses: DEFAULT_BONUSES.map((b) => ({ ...b })),
    params: { ...DEFAULT_PARAMS },
    manualScores: {},
    branchStatus: {},
    autoNormalize: true,
  };
}

/* ===================== Weights (auto-normalize) ===================== */

export function totalOf(list) {
  return fromT(list.filter((c) => c.enabled).reduce((s, c) => s + toT(c.weight), 0));
}

/**
 * Spread (100 − fixed) over the free criteria. Fixed = locked + explicitly named keys.
 * Returns { ok, values } where values maps key → new weight (one decimal).
 */
function rebalance(list, fixedKeys = []) {
  const fixed = new Set(fixedKeys);
  for (const c of list) if (c.enabled && c.locked) fixed.add(c.key);
  const enabled = list.filter((c) => c.enabled);
  const fixedSum = enabled.filter((c) => fixed.has(c.key)).reduce((s, c) => s + toT(c.weight), 0);
  const free = enabled.filter((c) => !fixed.has(c.key));
  const remain = TOTAL * SCALE - fixedSum;
  if (remain < 0) return { ok: false, reason: "locked-over", values: null };
  if (free.length === 0) return { ok: remain === 0, reason: remain === 0 ? null : "no-free", values: null };

  const freeSum = free.reduce((s, c) => s + toT(c.weight), 0);
  const raw = free.map((c) => (freeSum > 0 ? (toT(c.weight) * remain) / freeSum : remain / free.length));
  const floors = raw.map(Math.floor);
  let left = remain - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < left; k++) floors[order[k].i] += 1;

  const values = {};
  free.forEach((c, i) => { values[c.key] = fromT(floors[i]); });
  return { ok: true, reason: null, values };
}

function applyValues(list, values) {
  if (!values) return list;
  return list.map((c) => (values[c.key] !== undefined ? { ...c, weight: values[c.key] } : c));
}

/** Change one criterion's weight. With auto on, the others absorb the difference. */
export function setWeight(list, key, value, auto = true) {
  const target = list.find((c) => c.key === key);
  if (!target) return { list, ok: false, reason: "missing" };
  if (target.locked) return { list, ok: false, reason: "locked" };
  const w = round1(clamp(Number(value) || 0, 0, 100));
  const next = list.map((c) => (c.key === key ? { ...c, weight: w } : c));
  if (!auto) return { list: next, ok: true, reason: null };
  const r = rebalance(next, [key]);
  if (!r.ok) return { list, ok: false, reason: r.reason };
  return { list: applyValues(next, r.values), ok: true, reason: null };
}

/** Turn a criterion on or off. Off → its weight is handed to the others (auto). */
export function setEnabled(list, key, on, auto = true) {
  const next = list.map((c) => (c.key === key ? { ...c, enabled: !!on } : c));
  if (!auto) return { list: next, ok: true, reason: null };
  const r = rebalance(next, on ? [key] : []);
  if (!r.ok) return { list, ok: false, reason: r.reason };
  return { list: applyValues(next, r.values), ok: true, reason: null };
}

export function setLocked(list, key, locked) {
  return list.map((c) => (c.key === key ? { ...c, locked: !!locked } : c));
}

/** Add a criterion. Its weight is kept; the others shrink to make room (auto). */
export function addCriterion(list, criterion, auto = true) {
  const next = [...list, { enabled: true, locked: false, ...criterion }];
  if (!auto) return { list: next, ok: true, reason: null };
  const r = rebalance(next, [criterion.key]);
  if (!r.ok) return { list, ok: false, reason: r.reason };
  return { list: applyValues(next, r.values), ok: true, reason: null };
}

/** Remove a custom criterion. Its weight goes back to the others (auto). */
export function removeCriterion(list, key, auto = true) {
  const target = list.find((c) => c.key === key);
  if (!target || target.builtin) return { list, ok: false, reason: "builtin" };
  const next = list.filter((c) => c.key !== key);
  if (!auto) return { list: next, ok: true, reason: null };
  const r = rebalance(next, []);
  if (!r.ok) return { list, ok: false, reason: r.reason };
  return { list: applyValues(next, r.values), ok: true, reason: null };
}

/** The "Auto-Balance" button: scale everything to 100, locked criteria stay put. */
export function balance(list) {
  const r = rebalance(list, []);
  if (!r.ok) return { list, ok: false, reason: r.reason };
  return { list: applyValues(list, r.values), ok: true, reason: null };
}

/* ===================== Checks ===================== */

/** Which data feed a criterion reads. Two criteria with the same id double-count. */
export function sourceIdOf(c) {
  if (!c || c.mode === "manual") return null;
  if (c.source === "temperature") return "alert:temperature";
  return c.source || null;
}

export function criteriaWarnings(list) {
  const seen = new Map();
  const duplicates = [];
  for (const c of list) {
    if (!c.enabled) continue;
    const id = sourceIdOf(c);
    if (!id) continue;
    if (seen.has(id)) duplicates.push({ source: id, a: seen.get(id), b: c.key });
    else seen.set(id, c.key);
  }
  const total = totalOf(list);
  return { total, balanced: Math.abs(total - TOTAL) < 0.05, duplicates };
}

/* ===================== Scoring ===================== */

function scoreCriterion(c, code, ctx) {
  const NA = { score: null, detail: null };
  const m = ctx.metrics[code] || {};

  if (c.mode === "manual") {
    const raw = ctx.manualScores?.[c.key]?.[code];
    if (raw === undefined || raw === null || raw === "") return NA;
    const v = clamp(Number(raw) || 0, 0, 100);
    return { score: c.direction === "lower" ? 100 - v : v, detail: { value: v } };
  }

  switch (c.source) {
    case "daily": {
      const d = m.dailyLogs;
      if (!d || !d.expected) return NA;
      return { score: pct(d.done, d.expected), detail: { done: d.done, expected: d.expected } };
    }
    case "findings": {
      const f = m.findings || [];
      if (!f.length) return NA;
      const closed = f.filter((x) => !x.open).length;
      return { score: pct(closed, f.length), detail: { closed, total: f.length } };
    }
    case "temperature": {
      const t = m.temperature;
      if (!t || !t.readings) return NA;
      const inRange = Math.max(0, t.readings - t.outOfRange);
      return { score: pct(inRange, t.readings), detail: { inRange, readings: t.readings, outOfRange: t.outOfRange } };
    }
    case "certs": {
      const cs = m.certs;
      if (!cs || !cs.length) return NA;
      const valid = cs.filter((x) => x.validTo && x.validTo >= ctx.asOf).length;
      return { score: pct(valid, cs.length), detail: { valid, total: cs.length } };
    }
    case "maintenance": {
      const mt = m.maintenance;
      if (!mt || !mt.total) return NA;
      return { score: pct(mt.done, mt.total), detail: { done: mt.done, total: mt.total } };
    }
    default:
      break;
  }

  if (String(c.source || "").startsWith("report:")) {
    // The loader sets `reports` for every branch it scores. A branch without it was
    // never reported on, so it is N/A — not "0 returns = perfect".
    if (!m.reports) return NA;
    const type = c.source.slice("report:".length);
    const count = (code2) => ctx.metrics[code2]?.reports?.[type] || 0;
    const vals = ctx.codes.map(count);
    const v = count(code);
    if (c.direction === "lower") {
      const avg = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
      if (avg <= 0 || v <= avg) return { score: 100, detail: { count: v, avg: round1(avg) } };
      return { score: round1(Math.max(0, 100 - ((v - avg) / avg) * 100)), detail: { count: v, avg: round1(avg) } };
    }
    const max = Math.max(0, ...vals);
    if (max <= 0) return NA;
    return { score: round1((v / max) * 100), detail: { count: v, max } };
  }

  if (String(c.source || "").startsWith("alert:")) {
    const rule = c.source.slice("alert:".length);
    const n = m.alerts?.[rule] || 0;
    return { score: round1(Math.max(0, 100 - n * ctx.params.alertPenalty)), detail: { alerts: n } };
  }

  return NA;
}

function bonusResults(code, ctx) {
  const m = ctx.metrics[code] || {};
  const out = [];
  const byKey = Object.fromEntries(ctx.bonuses.map((b) => [b.key, b]));
  const enabled = (k) => byKey[k] && byKey[k].enabled !== false;
  const pts = (k) => Number(byKey[k]?.points ?? BONUS_META[k].points) || 0;

  if (enabled("fullDailyMonth")) {
    const months = Object.values(m.dailyLogs?.byMonth || {});
    const full = months.filter((x) => x.expected > 0 && x.done >= x.expected).length;
    if (full > 0) out.push({ key: "fullDailyMonth", kind: "bonus", count: full, points: pts("fullDailyMonth") });
  }

  if (enabled("fastClosure")) {
    const f = m.findings || [];
    const windowMs = ctx.params.fastCloseHours * HOUR_MS;
    const allFast = f.length > 0 && f.every((x) => !x.open && x.date && x.closedAt && x.closedAt - x.date <= windowMs);
    if (allFast) out.push({ key: "fastClosure", kind: "bonus", count: 1, points: pts("fastClosure") });
  }

  const today = ctx.asOf;
  if (enabled("expiredCert")) {
    const n = (m.certs || []).filter((x) => x.validTo && (today - x.validTo) / DAY_MS > ctx.params.certGraceDays).length;
    if (n > 0) out.push({ key: "expiredCert", kind: "penalty", count: n, points: pts("expiredCert") });
  }

  if (enabled("lateFinding")) {
    const n = (m.findings || []).filter((x) => {
      if (!x.date) return false;
      const end = x.open ? today : (x.closedAt || today);
      return (end - x.date) / DAY_MS > ctx.params.slaDays;
    }).length;
    if (n > 0) out.push({ key: "lateFinding", kind: "penalty", count: n, points: pts("lateFinding") });
  }
  return out;
}

/**
 * Score every branch in `codes`. Returns rows sorted best → worst (no-data last),
 * each with per-criterion parts, bonuses, the zero-tolerance flag and a rank.
 */
export function scoreBranches({ codes, metrics, criteria, bonuses = DEFAULT_BONUSES, params = DEFAULT_PARAMS, asOf, manualScores = {} }) {
  const ctx = { metrics, codes, criteria, bonuses, params, asOf, manualScores };
  const active = criteria.filter((c) => c.enabled && toT(c.weight) > 0);

  const rows = codes.map((code) => {
    const parts = [];
    let wSum = 0;
    let wScore = 0;
    for (const c of active) {
      const { score, detail } = scoreCriterion(c, code, ctx);
      const wt = toT(c.weight);
      parts.push({ key: c.key, weight: fromT(wt), score, detail, na: score === null });
      if (score !== null) { wSum += wt; wScore += wt * score; }
    }
    const base = wSum > 0 ? round1(wScore / wSum) : null;
    const bonusList = base === null ? [] : bonusResults(code, ctx);
    const net = bonusList.reduce((s, b) => s + (b.kind === "bonus" ? b.points * b.count : -b.points * b.count), 0);
    const final = base === null ? null : round1(clamp(base + net, 0, 100));
    const criticalOpen = metrics[code]?.criticalOpen || 0;
    return {
      code,
      base,
      bonus: net,
      final,
      parts,
      naCount: parts.filter((p) => p.na).length,
      dataCount: parts.filter((p) => !p.na).length,
      bonuses: bonusList,
      zeroTolerance: criticalOpen > 0,
      criticalOpen,
      rank: null,
    };
  });

  rows.sort((a, b) => {
    if (a.final === null && b.final === null) return a.code.localeCompare(b.code);
    if (a.final === null) return 1;
    if (b.final === null) return -1;
    return b.final - a.final || a.code.localeCompare(b.code);
  });
  let rank = 0;
  for (const r of rows) if (r.final !== null) r.rank = ++rank;
  return rows;
}

export function statusOf(score) {
  if (score === null || score === undefined) return "nodata";
  if (score >= 90) return "excellent";
  if (score >= 75) return "good";
  if (score >= 60) return "watch";
  return "risk";
}

export const STATUS_COLOR = {
  excellent: "#059669",
  good: "#0f766e",
  watch: "#d97706",
  risk: "#dc2626",
  nodata: "#94a3b8",
};

/** Criteria display name for the active language. */
export function criterionName(c, isAr) {
  if (!c) return "";
  return (isAr ? c.nameAr : c.nameEn) || c.nameEn || c.nameAr || c.key;
}

export const __test = { rebalance, toT, fromT };
