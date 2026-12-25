// src/pages/calendar/engine/events.js
// One list of everything the calendar shows, each with a status, a colour and
// a severity. Input: the normalised shapes from sources.js. Output: plain data.
//
// Colours (from the spec): ok = emerald (done / passed), sched = blue (scheduled),
// warn = amber (expiry approaching), bad = coral (overdue, critical, re-inspection),
// info = slate (municipal visit, already happened).
import { scoreFromFindings, nextVisitAfter, expiryLevel } from "./rules";
import { areaOf, facilityOf } from "./geo";
import { diffDays } from "./dates";

export const KIND = {
  AUDIT: "audit",
  REINSPECTION: "reinspection",
  ROUTINE: "routine",
  APPOINTMENT: "appointment",
  CCP: "ccp",
  EXPIRY: "expiry",
  MUNICIPAL: "municipal",
};

/** Kinds that count as planned work (they can be due, overdue or done). */
export const PLANNED_KINDS = [KIND.REINSPECTION, KIND.ROUTINE, KIND.APPOINTMENT];

/** Expired items older than this are history, not tasks. */
const EXPIRED_KEEP_DAYS = 365;

const evt = (x) => ({
  id: null,
  time: "",
  inspector: "",
  branch: "",
  movable: false,
  dashed: false,
  meta: {},
  ...x,
});

export function buildEvents({ audits = [], ccp = [], expiry = [], appointments = [], municipal = [], today }) {
  const events = [];
  const latestByBranch = new Map();

  // 1. Completed internal inspections.
  for (const a of audits) {
    const s = scoreFromFindings(a.rows);
    events.push(evt({
      key: `audit:${a.id ?? `${a.date}:${a.branch}`}`,
      kind: KIND.AUDIT,
      date: a.date,
      branch: a.branch,
      title: `Inspection · ${a.branch || "—"}`,
      inspector: a.auditBy,
      status: "done",
      color: s.grade === "C" ? "bad" : "ok",
      severity: 60,
      meta: { score: s.score, grade: s.grade, openCount: s.openCount, criticalOpen: s.criticalOpen, reportNo: a.reportNo },
    }));
    if (!a.branch) continue;
    const cur = latestByBranch.get(a.branch);
    if (!cur || a.date > cur.date) {
      latestByBranch.set(a.branch, { ...a, grade: s.grade, criticalOpen: s.criticalOpen });
    }
  }

  // 2. Proposed next visits, from the latest inspection of each branch (rules.js).
  for (const [branch, last] of latestByBranch) {
    const deviations = ccp.filter((c) => c.branch === branch && c.date >= last.date).length;
    const next = nextVisitAfter({
      date: last.date,
      grade: last.grade,
      criticalCount: last.criticalOpen,
      ccpDeviations: deviations,
    });
    if (!next) continue;
    // A planned visit already booked on that day covers the proposal.
    if (appointments.some((ap) => ap.branch === branch && ap.date === next.date && !ap.done)) continue;
    const overdue = next.date < today;
    const re = next.kind === "reinspection";
    events.push(evt({
      key: `proposal:${branch}:${next.date}`,
      kind: re ? KIND.REINSPECTION : KIND.ROUTINE,
      date: next.date,
      branch,
      title: `${re ? "Re-inspection" : "Routine inspection"} · ${branch}`,
      inspector: last.auditBy || "",
      status: overdue ? "overdue" : "proposed",
      color: overdue || re ? "bad" : "sched",
      severity: re ? 100 : 40,
      dashed: true,
      meta: { reason: next.reason, basedOn: last.date, grade: last.grade, criticalOpen: last.criticalOpen, ccpDeviations: deviations },
    }));
  }

  // 3. Planned visits booked in the calendar.
  for (const ap of appointments) {
    const overdue = !ap.done && ap.date < today;
    const status = ap.done ? "done" : overdue ? "overdue" : "scheduled";
    events.push(evt({
      key: `appt:${ap.id ?? `${ap.date}:${ap.title}`}`,
      kind: KIND.APPOINTMENT,
      id: ap.id,
      date: ap.date,
      time: ap.time,
      branch: ap.branch,
      title: ap.title || "Appointment",
      inspector: ap.inspector,
      status,
      color: ap.done ? "ok" : overdue ? "bad" : "sched",
      severity: overdue ? 70 : 40,
      movable: !ap.done,
      meta: { notes: ap.notes, raw: ap.raw },
    }));
  }

  // 4. Expiry radar: licences, contracts, calibrations, certificates, OHC cards.
  for (const x of expiry) {
    const lvl = x.failed ? { level: "overdue", days: diffDays(today, x.date) } : expiryLevel(x.date, today);
    if (!lvl) continue;
    if (lvl.level === "overdue" && lvl.days < -EXPIRED_KEEP_DAYS) continue;
    const overdue = lvl.level === "overdue";
    events.push(evt({
      key: `expiry:${x.kind}:${x.subject}`,
      kind: KIND.EXPIRY,
      date: x.date,
      branch: x.branch,
      title: x.title,
      status: lvl.level,
      color: overdue ? "bad" : "warn",
      severity: x.failed ? 95 : { overdue: 90, d7: 70, d15: 50, d30: 30 }[lvl.level],
      meta: { expiryKind: x.kind, level: lvl.level, days: lvl.days, failed: !!x.failed },
    }));
  }

  // 5. CCP deviations: a critical limit was broken on that day.
  for (const c of ccp) {
    events.push(evt({
      key: `ccp:${c.id ?? `${c.date}:${c.branch}`}`,
      kind: KIND.CCP,
      date: c.date,
      branch: c.branch,
      title: `CCP deviation · ${c.title}`,
      status: "done",
      color: "bad",
      severity: 80,
      meta: { reading: c.reading },
    }));
  }

  // 6. Municipality visits (Dubai ranks higher).
  for (const m of municipal) {
    events.push(evt({
      key: `muni:${m.id ?? `${m.date}:${m.municipality}`}`,
      kind: KIND.MUNICIPAL,
      date: m.date,
      branch: m.branch,
      title: `${m.isDubai ? "Dubai Municipality" : m.municipality || "Municipality"} visit`,
      status: "done",
      color: "info",
      severity: m.isDubai ? 85 : 75,
      meta: { municipality: m.municipality, isDubai: m.isDubai },
    }));
  }

  for (const e of events) {
    e.area = e.branch ? areaOf(e.branch) : "";
    e.facility = e.branch ? facilityOf(e.branch) : "";
  }

  return events.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.time || "").localeCompare(b.time || "") ||
      b.severity - a.severity
  );
}

/** The live header numbers. Compliance is approximate: done planned visits ÷ planned visits already due. */
export function kpisFor(events, { today, from = "", to = "" }) {
  const inRange = events.filter((e) => e.date && (!from || e.date >= from) && (!to || e.date <= to));
  const due = inRange.filter((e) => PLANNED_KINDS.includes(e.kind) && e.date <= today);
  const done = due.filter((e) => e.status === "done").length;
  return {
    compliancePct: due.length ? Math.round((done / due.length) * 100) : null,
    dueCount: due.length,
    doneCount: done,
    overdueCount: inRange.filter((e) => e.status === "overdue").length,
    expiringCount: inRange.filter((e) => e.kind === KIND.EXPIRY && ["d30", "d15", "d7"].includes(e.meta?.level)).length,
    todayCount: events.filter((e) => e.date === today && (PLANNED_KINDS.includes(e.kind) || e.kind === KIND.AUDIT)).length,
  };
}

/** Overdue items first: the most severe, then the oldest. */
export function urgentList(events) {
  return events
    .filter((e) => e.status === "overdue")
    .sort((a, b) => b.severity - a.severity || a.date.localeCompare(b.date));
}
