// src/pages/calendar/engine/engine.test.js
// Tests for the compliance engine: dates, rules, events, and the .ics export.
import { addDays, diffDays, weekStartOf } from "./dates";
import {
  scoreFromFindings, gradeOf, nextVisitAfter, workloadWarnings, areaSuggestions, routeUrl, expiryLevel,
} from "./rules";
import { buildEvents, kpisFor, urgentList, KIND } from "./events";
import { buildIcs, foldLine } from "./ics";

const TODAY = "2026-12-25";

describe("dates", () => {
  test("addDays crosses the month and year boundary", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-12-25", -5)).toBe("2026-12-20");
  });

  test("diffDays counts whole days from a to b", () => {
    expect(diffDays("2026-12-25", "2026-12-31")).toBe(6);
    expect(diffDays("2026-12-31", "2026-12-25")).toBe(-6);
    expect(Number.isNaN(diffDays("", "2026-12-25"))).toBe(true);
  });

  test("weekStartOf returns the Monday of the week", () => {
    expect(weekStartOf("2026-12-25")).toBe("2026-12-21"); // Friday → Monday
    expect(weekStartOf("2026-12-21")).toBe("2026-12-21");
  });
});

describe("scoring and grades", () => {
  test("no findings is a clean A", () => {
    expect(scoreFromFindings([])).toMatchObject({ score: 100, grade: "A", openCount: 0 });
  });

  test("a checklist row with no risk and no note is not a finding", () => {
    expect(scoreFromFindings([{ status: "" }]).score).toBe(100);
  });

  test("an open High finding costs 20 and counts as critical", () => {
    expect(scoreFromFindings([{ risk: "High", status: "" }])).toMatchObject({ score: 80, grade: "B", criticalOpen: 1 });
  });

  test("a closed finding costs nothing", () => {
    expect(scoreFromFindings([{ risk: "High", status: "Closed" }])).toMatchObject({ score: 100, grade: "A", criticalOpen: 0 });
  });

  test("a note without a risk level is a Low finding", () => {
    expect(scoreFromFindings([{ riskNotes: "label missing" }]).score).toBe(95);
  });

  test("four Medium and one High open is weak (C)", () => {
    const rows = [...Array(4)].map(() => ({ risk: "Medium" })).concat([{ risk: "High" }]);
    expect(scoreFromFindings(rows)).toMatchObject({ score: 40, grade: "C" });
  });

  test("grade thresholds sit at 90 and 75", () => {
    expect([gradeOf(90), gradeOf(89), gradeOf(75), gradeOf(74)]).toEqual(["A", "B", "B", "C"]);
  });
});

describe("next visit rules", () => {
  test("grade A → routine in 30 days", () => {
    expect(nextVisitAfter({ date: "2026-12-01", grade: "A" })).toMatchObject({ kind: "routine", date: "2026-12-31" });
  });

  test("grade B → routine in 14 days", () => {
    expect(nextVisitAfter({ date: "2026-12-01", grade: "B" })).toMatchObject({ kind: "routine", date: "2026-12-15" });
  });

  test("grade C (weak) → re-inspection within 48 hours", () => {
    expect(nextVisitAfter({ date: "2026-12-01", grade: "C" })).toMatchObject({ kind: "reinspection", date: "2026-12-03", reason: "weak", urgent: true });
  });

  test("a critical violation or CCP failure overrides a good grade", () => {
    expect(nextVisitAfter({ date: "2026-12-01", grade: "A", criticalCount: 1 })).toMatchObject({ kind: "reinspection", reason: "critical" });
    expect(nextVisitAfter({ date: "2026-12-01", grade: "B", ccpDeviations: 2 })).toMatchObject({ kind: "reinspection", reason: "critical" });
  });
});

describe("workload and area suggestions", () => {
  const visit = (id, severity = 40) => ({ id, date: TODAY, inspector: "Ali", severity, movable: true });

  test("four visits in a day is allowed; five is a warning", () => {
    expect(workloadWarnings([1, 2, 3, 4].map((i) => visit(i)))).toHaveLength(0);
    const warned = workloadWarnings([1, 2, 3, 4, 5].map((i) => visit(i, i * 10)));
    expect(warned).toHaveLength(1);
    expect(warned[0]).toMatchObject({ inspector: "Ali", count: 5, limit: 4 });
    expect(warned[0].suggestion).toEqual({ id: 1, from: TODAY, to: addDays(TODAY, 1) });
  });

  test("the suggestion moves the least important movable visit", () => {
    const items = [visit("a", 90), visit("b", 40), visit("c", 70), visit("d", 80), visit("e", 60)];
    expect(workloadWarnings(items)[0].suggestion.id).toBe("b");
  });

  test("the same inspector visiting one area on several days gets a suggestion", () => {
    const items = [
      { id: "x", date: "2026-12-28", inspector: "Ali", area: "Dubai", movable: true },
      { id: "y", date: "2026-12-30", inspector: "Ali", area: "Dubai", movable: true },
    ];
    expect(areaSuggestions(items)).toEqual([
      { inspector: "Ali", area: "Dubai", dates: ["2026-12-28", "2026-12-30"], targetDate: "2026-12-28", ids: ["y"] },
    ]);
  });
});

describe("route link", () => {
  test("no stops, no link", () => {
    expect(routeUrl([])).toEqual({ url: "", used: 0, dropped: 0 });
  });

  test("one stop opens a search", () => {
    expect(routeUrl([{ query: "POS 15 Dubai" }]).url).toContain("maps/search/?api=1&query=");
  });

  test("several stops: first is the origin, last the destination, the rest waypoints", () => {
    const { url, used } = routeUrl([{ query: "A" }, { query: "B" }, { query: "C" }]);
    expect(used).toBe(3);
    expect(url).toContain("maps/dir/");
    expect(url).toContain("origin=A");
    expect(url).toContain("destination=C");
    expect(url).toContain("waypoints=B");
  });

  test("more than ten stops are cut and reported", () => {
    const stops = Array.from({ length: 12 }, (_, i) => ({ query: `S${i}` }));
    expect(routeUrl(stops)).toMatchObject({ used: 10, dropped: 2 });
  });
});

describe("expiry radar", () => {
  test("levels step down at 30, 15 and 7 days, and overdue is past", () => {
    expect(expiryLevel(addDays(TODAY, 7), TODAY)).toMatchObject({ level: "d7", days: 7 });
    expect(expiryLevel(addDays(TODAY, 8), TODAY)).toMatchObject({ level: "d15" });
    expect(expiryLevel(addDays(TODAY, 15), TODAY)).toMatchObject({ level: "d15" });
    expect(expiryLevel(addDays(TODAY, 16), TODAY)).toMatchObject({ level: "d30" });
    expect(expiryLevel(addDays(TODAY, 30), TODAY)).toMatchObject({ level: "d30" });
    expect(expiryLevel(addDays(TODAY, 31), TODAY)).toBeNull();
    expect(expiryLevel(addDays(TODAY, -2), TODAY)).toMatchObject({ level: "overdue", days: -2 });
  });
});

describe("buildEvents", () => {
  const audit = { id: 1, date: "2026-12-01", branch: "POS 15", auditBy: "Ali", rows: [] };

  test("a completed inspection is a done event, and the routine next visit is proposed", () => {
    const events = buildEvents({ audits: [audit], today: TODAY });
    const done = events.find((e) => e.kind === KIND.AUDIT);
    expect(done).toMatchObject({ status: "done", color: "ok", area: "Dubai", facility: "butchery" });
    const next = events.find((e) => e.kind === KIND.ROUTINE);
    expect(next).toMatchObject({ date: "2026-12-31", status: "proposed", color: "sched", dashed: true });
  });

  test("a proposed visit whose date has passed is escalated to overdue (red)", () => {
    const next = buildEvents({ audits: [audit], today: "2027-01-05" }).find((e) => e.kind === KIND.ROUTINE);
    expect(next).toMatchObject({ status: "overdue", color: "bad" });
  });

  test("a booked visit on the same day covers the proposal", () => {
    const booked = { id: 2, date: "2026-12-31", branch: "POS 15", title: "Visit", time: "09:00", inspector: "Ali", done: false };
    const events = buildEvents({ audits: [audit], appointments: [booked], today: TODAY });
    expect(events.some((e) => e.kind === KIND.ROUTINE)).toBe(false);
  });

  test("a critical CCP deviation after the last inspection turns the next visit into a red re-inspection", () => {
    const ccp = [{ id: 9, date: "2026-12-10", branch: "POS 15", title: "Cooking", reading: 60 }];
    const re = buildEvents({ audits: [audit], ccp, today: TODAY }).find((e) => e.kind === KIND.REINSPECTION);
    expect(re).toMatchObject({ date: "2026-12-03", color: "bad", status: "overdue" });
  });

  test("an unfinished booked visit in the past is overdue, and stays movable", () => {
    const late = { id: 3, date: "2026-12-20", branch: "POS 6", title: "Visit", time: "", inspector: "", done: false };
    const e = buildEvents({ appointments: [late], today: TODAY })[0];
    expect(e).toMatchObject({ status: "overdue", color: "bad", movable: true });
  });

  test("expiry: close dates are amber, past ones red, and very old expiries are dropped", () => {
    const expiry = [
      { kind: "ohc", subject: "ohc|A", title: "OHC · A", branch: "QCS", date: addDays(TODAY, 20) },
      { kind: "training_cert", subject: "cert|B", title: "EFST · B", branch: "QCS", date: addDays(TODAY, -3) },
      { kind: "license", subject: "license|C", title: "Old", branch: "", date: addDays(TODAY, -400) },
    ];
    const events = buildEvents({ expiry, today: TODAY });
    expect(events.find((e) => e.title === "OHC · A")).toMatchObject({ status: "d30", color: "warn" });
    expect(events.find((e) => e.title === "EFST · B")).toMatchObject({ status: "overdue", color: "bad" });
    expect(events.find((e) => e.title === "Old")).toBeUndefined();
  });

  test("a failed calibration is overdue even when its date is far away", () => {
    const expiry = [{ kind: "calibration", subject: "cal|X", title: "Probe", branch: "QCS", date: addDays(TODAY, 100), failed: true }];
    expect(buildEvents({ expiry, today: TODAY })[0]).toMatchObject({ status: "overdue", color: "bad" });
  });

  test("events come out sorted by date", () => {
    const expiry = [
      { kind: "ohc", subject: "a", title: "later", branch: "", date: addDays(TODAY, 20) },
      { kind: "ohc", subject: "b", title: "sooner", branch: "", date: addDays(TODAY, 2) },
    ];
    expect(buildEvents({ expiry, today: TODAY }).map((e) => e.title)).toEqual(["sooner", "later"]);
  });

  test("urgentList puts the most severe overdue item first", () => {
    const expiry = [
      { kind: "ohc", subject: "a", title: "mild", branch: "", date: addDays(TODAY, -1) },
      { kind: "calibration", subject: "b", title: "failed", branch: "", date: addDays(TODAY, 50), failed: true },
    ];
    expect(urgentList(buildEvents({ expiry, today: TODAY })).map((e) => e.title)).toEqual(["failed", "mild"]);
  });

  test("kpis: approximate compliance counts done planned visits among those already due", () => {
    const done = { id: 1, date: "2026-12-10", branch: "POS 6", title: "a", time: "", inspector: "", done: true };
    const late = { id: 2, date: "2026-12-20", branch: "POS 7", title: "b", time: "", inspector: "", done: false };
    const k = kpisFor(buildEvents({ appointments: [done, late], today: TODAY }), { today: TODAY });
    expect(k).toMatchObject({ dueCount: 2, doneCount: 1, compliancePct: 50, overdueCount: 1 });
    expect(kpisFor([], { today: TODAY }).compliancePct).toBeNull();
  });
});

describe("ics export", () => {
  test("an empty calendar is still a valid envelope with CRLF endings", () => {
    const ics = buildIcs([]);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  test("a timed UAE event is written in UTC (09:00 UAE = 05:00Z)", () => {
    const ics = buildIcs([{ key: "k1", date: "2026-12-25", time: "09:00", title: "Visit", kind: "appointment" }]);
    expect(ics).toContain("DTSTART:20261225T050000Z");
    expect(ics).toContain("DTEND:20261225T060000Z");
  });

  test("an untimed event is an all-day event", () => {
    const ics = buildIcs([{ key: "k2", date: "2026-12-25", title: "Expiry", kind: "expiry" }]);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261225");
    expect(ics).toContain("DTEND;VALUE=DATE:20261226");
  });

  test("commas and semicolons in text are escaped", () => {
    const ics = buildIcs([{ key: "k3", date: "2026-12-25", title: "A, B; C", kind: "audit" }]);
    expect(ics).toContain("SUMMARY:A\\, B\\; C");
  });

  test("events without a date are skipped", () => {
    expect(buildIcs([{ key: "k4", title: "no date" }])).not.toContain("BEGIN:VEVENT");
  });

  test("long lines are folded to at most 75 UTF-8 octets", () => {
    const ics = buildIcs([{ key: "k5", date: "2026-12-25", title: "مرحبا ".repeat(40), kind: "audit" }]);
    ics.split("\r\n").forEach((line) => {
      expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
    });
  });

  test("foldLine leaves short lines alone", () => {
    expect(foldLine("SHORT:1")).toBe("SHORT:1");
  });
});
