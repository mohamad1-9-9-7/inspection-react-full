// src/pages/calendar/engine/rules.js
// The compliance rules as pure functions. They decide; they never read or write
// records. Every threshold is named here, so a change of policy is one edit.
//
// Score: the internal audit form has no score field yet, so the score is
// ESTIMATED from its findings: start at 100 and take off a weight for each open
// finding (High 20, Medium 10, Low 5). A checklist row with no risk and no note
// is not a finding and costs nothing. When the audit form gets a real score,
// replace scoreFromFindings and nothing else changes.
import { addDays, diffDays } from "./dates";

export const RISK_WEIGHT = { High: 20, Medium: 10, Low: 5 };
export const GRADE_A_MIN = 90;
export const GRADE_B_MIN = 75;
export const ROUTINE_DAYS = { A: 30, B: 14 };
export const REINSPECTION_DAYS = 2; // "within 48 hours"
export const DAILY_VISIT_LIMIT = 4;
export const EXPIRY_WINDOW_DAYS = 30;
export const MAX_ROUTE_STOPS = 10;

const cap = (s) => {
  const t = String(s || "").trim().toLowerCase();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
};
export const riskOf = (row) => cap(row?.risk);
const isClosed = (row) => String(row?.status || "").trim().toLowerCase() === "closed";

/** A row is a finding when it carries a risk level or a note. */
export function isFinding(row) {
  return Boolean(riskOf(row) || String(row?.riskNotes || "").trim());
}

export function gradeOf(score) {
  if (score >= GRADE_A_MIN) return "A";
  if (score >= GRADE_B_MIN) return "B";
  return "C";
}

/** Estimated score and grade of one internal audit, from its table rows. */
export function scoreFromFindings(rows = []) {
  const findings = (Array.isArray(rows) ? rows : []).filter(isFinding);
  const open = findings.filter((r) => !isClosed(r));
  const penalty = open.reduce((sum, r) => sum + (RISK_WEIGHT[riskOf(r)] ?? RISK_WEIGHT.Low), 0);
  const score = Math.max(0, 100 - penalty);
  return {
    score,
    grade: gradeOf(score),
    openCount: open.length,
    criticalOpen: open.filter((r) => riskOf(r) === "High").length,
    estimated: true,
  };
}

/**
 * The next visit after a finished inspection.
 *  - a critical violation (open High finding) or a CCP deviation → re-inspection in 48 h
 *  - grade C (weak) → re-inspection in 48 h
 *  - grade A → routine in 30 days, grade B → routine in 14 days
 */
export function nextVisitAfter({ date, grade, criticalCount = 0, ccpDeviations = 0 }) {
  if (!date) return null;
  const critical = criticalCount > 0 || ccpDeviations > 0;
  if (critical || grade === "C") {
    return {
      kind: "reinspection",
      date: addDays(date, REINSPECTION_DAYS),
      reason: critical ? "critical" : "weak",
      urgent: true,
    };
  }
  return { kind: "routine", date: addDays(date, ROUTINE_DAYS[grade]), reason: "grade", urgent: false };
}

/**
 * Inspectors with more visits on one day than the limit. The suggestion moves
 * the least important MOVABLE visit (a planned appointment) to the next day.
 * items: [{ id, date, inspector, severity, movable }]
 */
export function workloadWarnings(items, limit = DAILY_VISIT_LIMIT) {
  const groups = new Map();
  for (const it of items) {
    if (!it.inspector || !it.date) continue;
    const key = JSON.stringify([it.inspector, it.date]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  }
  const out = [];
  for (const [key, list] of groups) {
    if (list.length <= limit) continue;
    const [inspector, date] = JSON.parse(key);
    const movable = list.filter((i) => i.movable).sort((a, b) => (a.severity || 0) - (b.severity || 0));
    out.push({
      inspector,
      date,
      count: list.length,
      limit,
      suggestion: movable[0] ? { id: movable[0].id, from: date, to: addDays(date, 1) } : null,
    });
  }
  return out;
}

/**
 * Same inspector, same area, visits on several days → suggest one day for them.
 * Only planned (movable) visits are suggested for moving.
 */
export function areaSuggestions(items) {
  const groups = new Map();
  for (const it of items) {
    if (!it.inspector || !it.area || !it.date || !it.movable) continue;
    const key = JSON.stringify([it.inspector, it.area]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  }
  const out = [];
  for (const [key, list] of groups) {
    const dates = [...new Set(list.map((i) => i.date))].sort();
    if (dates.length < 2) continue;
    const [inspector, area] = JSON.parse(key);
    out.push({
      inspector,
      area,
      dates,
      targetDate: dates[0],
      ids: list.filter((i) => i.date !== dates[0]).map((i) => i.id),
    });
  }
  return out;
}

/**
 * A Google Maps link for a day's stops, built from text queries (no API key).
 * The web link cannot reorder stops, so stops are passed in the order given —
 * the caller groups them by area first.
 */
export function routeUrl(stops) {
  const queries = (stops || []).map((s) => s.query).filter(Boolean);
  if (!queries.length) return { url: "", used: 0, dropped: 0 };
  const used = queries.slice(0, MAX_ROUTE_STOPS);
  const dropped = queries.length - used.length;
  if (used.length === 1) {
    return {
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(used[0])}`,
      used: 1,
      dropped,
    };
  }
  const params = new URLSearchParams({
    api: "1",
    origin: used[0],
    destination: used[used.length - 1],
    travelmode: "driving",
  });
  const waypoints = used.slice(1, -1);
  if (waypoints.length) params.set("waypoints", waypoints.join("|"));
  return { url: `https://www.google.com/maps/dir/?${params.toString()}`, used: used.length, dropped };
}

/**
 * Where a due date stands today. Returns null when it is more than the expiry
 * window away. Levels: overdue (past), d7, d15, d30 (days left at or below each step).
 */
export function expiryLevel(date, today) {
  const days = diffDays(today, date);
  if (Number.isNaN(days)) return null;
  if (days < 0) return { level: "overdue", days };
  if (days <= 7) return { level: "d7", days };
  if (days <= 15) return { level: "d15", days };
  if (days <= EXPIRY_WINDOW_DAYS) return { level: "d30", days };
  return null;
}
