// src/pages/calendar/engine/dates.js
// Calendar days as plain "YYYY-MM-DD" strings. Parsing is done in local time on
// purpose: new Date("2026-12-25") is UTC midnight and can show as the day before.

const pad = (n) => String(n).padStart(2, "0");

/** Local calendar day of a Date as YYYY-MM-DD ("" when the Date is invalid). */
export function ymd(d) {
  if (!(d instanceof Date) || isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** YYYY-MM-DD (or any string starting with it) → local Date at midnight, or null. */
export function parseYmd(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || "").trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
}

/** The day `n` days after `s` (n may be negative). "" when `s` is not a date. */
export function addDays(s, n) {
  const d = parseYmd(s);
  if (!d) return "";
  d.setDate(d.getDate() + Number(n || 0));
  return ymd(d);
}

/** Whole days from a to b (b − a). NaN when either is not a date. */
export function diffDays(a, b) {
  const da = parseYmd(a);
  const db = parseYmd(b);
  if (!da || !db) return NaN;
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

/** Monday of the week that contains `s` ("" when `s` is not a date). */
export function weekStartOf(s) {
  const d = parseYmd(s);
  if (!d) return "";
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return ymd(d);
}
