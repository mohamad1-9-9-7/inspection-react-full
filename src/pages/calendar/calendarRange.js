// src/pages/calendar/calendarRange.js
// Which days each view shows, what the arrows do, and how the period is named.
// Pure functions: no React, no network.
import { addDays, parseYmd, weekStartOf, ymd } from "./engine/dates";

const pad = (n) => String(n).padStart(2, "0");

/** The first day of the month that holds `day`, as YYYY-MM-01. */
export function monthStart(day) {
  return `${day.slice(0, 7)}-01`;
}

/** Every day of the month that holds `day`. */
export function monthDays(day) {
  const [y, m] = day.split("-").map(Number);
  const count = new Date(y, m, 0).getDate();
  return Array.from({ length: count }, (_, i) => `${y}-${pad(m)}-${pad(i + 1)}`);
}

/** Six full Monday-first weeks that cover the month of `day` (42 days). */
export function monthGridDays(day) {
  const start = weekStartOf(monthStart(day));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** The days a view shows, counted from its anchor day. */
export function rangeFor(view, anchor) {
  if (view === "day") return [anchor];
  if (view === "week") {
    const start = weekStartOf(anchor);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }
  if (view === "agenda") return Array.from({ length: 14 }, (_, i) => addDays(anchor, i));
  if (view === "timeline") return monthDays(anchor);
  return monthGridDays(anchor);
}

/** One press of the arrows: a day, a week, two weeks for the agenda, or a month. */
export function shiftAnchor(view, anchor, dir) {
  if (view === "day") return addDays(anchor, dir);
  if (view === "week") return addDays(anchor, 7 * dir);
  if (view === "agenda") return addDays(anchor, 14 * dir);
  const first = parseYmd(monthStart(anchor));
  return ymd(new Date(first.getFullYear(), first.getMonth() + dir, 1));
}

/** Is `day` in the same calendar month as `anchor`? */
export function inMonthOf(day, anchor) {
  return day.slice(0, 7) === anchor.slice(0, 7);
}

const localeOf = (lang) => (lang === "ar" ? "ar-AE" : "en-GB");

/** Monday-first short weekday names. 1 Jan 2024 was a Monday. */
export function weekdayLabels(lang) {
  const fmt = new Intl.DateTimeFormat(localeOf(lang), { weekday: "short" });
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 1 + i)));
}

/** The heading for the period on screen. */
export function periodLabel(view, anchor, lang) {
  const loc = localeOf(lang);
  const d = parseYmd(anchor);
  if (view === "day") {
    return new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
  }
  if (view === "week" || view === "agenda") {
    const days = rangeFor(view, anchor);
    const from = parseYmd(days[0]);
    const to = parseYmd(days[days.length - 1]);
    const short = new Intl.DateTimeFormat(loc, { day: "numeric", month: "short" });
    return `${short.format(from)} – ${short.format(to)} ${to.getFullYear()}`;
  }
  return new Intl.DateTimeFormat(loc, { month: "long", year: "numeric" }).format(d);
}
