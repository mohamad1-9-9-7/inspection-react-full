// src/pages/inspection/branchScoring.test.js
import {
  isIncluded,
  participationOf,
  statusOfBranch,
  withParticipation,
  DEFAULT_CRITERIA,
  DEFAULT_BONUSES,
  DEFAULT_PARAMS,
  addCriterion,
  balance,
  criteriaWarnings,
  removeCriterion,
  scoreBranches,
  setEnabled,
  setLocked,
  setWeight,
  totalOf,
} from "./branchScoring";

const copy = () => DEFAULT_CRITERIA.map((c) => ({ ...c }));
const w = (list, key) => list.find((c) => c.key === key).weight;
const asOf = new Date(2026, 11, 31);

describe("weights — auto-normalize keeps the total at 100", () => {
  test("defaults sum to exactly 100", () => {
    expect(totalOf(copy())).toBe(100);
  });

  test("raising one weight takes the difference from the others, pro rata", () => {
    const r = setWeight(copy(), "ncrCapa", 35, true);
    expect(r.ok).toBe(true);
    expect(w(r.list, "ncrCapa")).toBe(35);
    expect(totalOf(r.list)).toBe(100);
    // dailyLogs (25) and temperature (20) shrink in the same ratio as before
    expect(w(r.list, "dailyLogs")).toBeLessThan(25);
    expect(w(r.list, "temperature")).toBeLessThan(20);
  });

  test("a locked criterion keeps its weight while the others rebalance", () => {
    const locked = setLocked(copy(), "dailyLogs", true);
    const r = setWeight(locked, "ncrCapa", 40, true);
    expect(w(r.list, "dailyLogs")).toBe(25);
    expect(totalOf(r.list)).toBe(100);
  });

  test("a locked criterion cannot be edited", () => {
    const locked = setLocked(copy(), "ncrCapa", true);
    const r = setWeight(locked, "ncrCapa", 50, true);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("locked");
    expect(w(r.list, "ncrCapa")).toBe(25);
  });

  test("auto off: the total can drift, and balance() brings it back", () => {
    const r = setWeight(copy(), "ncrCapa", 40, false);
    expect(totalOf(r.list)).toBe(115);
    expect(criteriaWarnings(r.list).balanced).toBe(false);
    const b = balance(r.list);
    expect(totalOf(b.list)).toBe(100);
  });

  test("turning a criterion off hands its weight to the others", () => {
    const r = setEnabled(copy(), "maintenance", false, true);
    expect(totalOf(r.list)).toBe(100);
    expect(w(r.list, "maintenance")).toBe(5); // stored, not lost
  });

  test("adding a custom criterion shrinks the others to make room", () => {
    const r = addCriterion(copy(), { key: "c_1", mode: "manual", direction: "higher", weight: 10, nameEn: "Cleanliness", nameAr: "النظافة" }, true);
    expect(totalOf(r.list)).toBe(100);
    expect(w(r.list, "c_1")).toBe(10);
  });

  test("removing a custom criterion returns its weight to the others", () => {
    const added = addCriterion(copy(), { key: "c_1", mode: "manual", weight: 10 }, true).list;
    const r = removeCriterion(added, "c_1", true);
    expect(totalOf(r.list)).toBe(100);
    expect(r.list.find((c) => c.key === "c_1")).toBeUndefined();
  });

  test("built-in criteria cannot be deleted", () => {
    const r = removeCriterion(copy(), "ncrCapa", true);
    expect(r.ok).toBe(false);
  });

  test("rounding: weights keep one decimal and still total exactly 100", () => {
    let list = copy();
    list = setWeight(list, "returns", 7.3, true).list;
    list = setWeight(list, "maintenance", 11.1, true).list;
    expect(totalOf(list)).toBe(100);
    list.forEach((c) => expect(Math.round(c.weight * 10)).toBe(c.weight * 10));
  });
});

describe("scoring — missing data is re-weighted, never zero", () => {
  const base = {
    codes: ["QCS", "POS 10"],
    criteria: copy(),
    bonuses: DEFAULT_BONUSES,
    params: DEFAULT_PARAMS,
    asOf,
  };

  test("a branch with only daily logs is scored on that alone", () => {
    const metrics = { QCS: { dailyLogs: { done: 80, expected: 100, byMonth: {} } }, "POS 10": {} };
    const rows = scoreBranches({ ...base, metrics });
    const qcs = rows.find((r) => r.code === "QCS");
    expect(qcs.final).toBe(80);
    expect(qcs.naCount).toBe(5);
    expect(qcs.dataCount).toBe(1);
  });

  test("a branch with no data at all ranks last with no score", () => {
    const metrics = { QCS: { dailyLogs: { done: 50, expected: 100, byMonth: {} } }, "POS 10": {} };
    const rows = scoreBranches({ ...base, metrics });
    expect(rows[0].code).toBe("QCS");
    expect(rows[1].final).toBeNull();
    expect(rows[1].rank).toBeNull();
  });

  test("weighted mean uses only criteria with data", () => {
    const metrics = {
      QCS: {
        dailyLogs: { done: 100, expected: 100, byMonth: {} },   // 25 → 100
        findings: [{ open: false }, { open: true }],            // 25 → 50
      },
    };
    const rows = scoreBranches({ ...base, codes: ["QCS"], metrics });
    // (25*100 + 25*50) / (25+25) = 75
    expect(rows[0].base).toBe(75);
    expect(rows[0].final).toBe(75);
  });

  test("a manual criterion uses the typed 0–100 grade; direction lower inverts it", () => {
    const crit = [
      ...copy(),
      { key: "m1", mode: "manual", direction: "higher", weight: 10, enabled: true, locked: false, nameEn: "A", nameAr: "أ" },
      { key: "m2", mode: "manual", direction: "lower", weight: 10, enabled: true, locked: false, nameEn: "B", nameAr: "ب" },
    ];
    const rows = scoreBranches({
      codes: ["QCS"],
      metrics: { QCS: {} },
      criteria: crit,
      bonuses: DEFAULT_BONUSES,
      params: DEFAULT_PARAMS,
      asOf,
      manualScores: { m1: { QCS: 90 }, m2: { QCS: 20 } },
    });
    const parts = Object.fromEntries(rows[0].parts.map((p) => [p.key, p.score]));
    expect(parts.m1).toBe(90);
    expect(parts.m2).toBe(80);
  });
});

describe("bonuses and penalties", () => {
  test("bonus for a full month, penalty for an expired certificate, clamp to 0–100", () => {
    const crit = copy();
    const metrics = {
      QCS: {
        dailyLogs: { done: 100, expected: 100, byMonth: { "2026-11": { done: 30, expected: 30 } } },
        certs: [{ validTo: new Date(2026, 0, 1) }], // expired long ago → −2
      },
    };
    const rows = scoreBranches({ codes: ["QCS"], metrics, criteria: crit, bonuses: DEFAULT_BONUSES, params: DEFAULT_PARAMS, asOf });
    const r = rows[0];
    const kinds = Object.fromEntries(r.bonuses.map((b) => [b.key, b]));
    expect(kinds.fullDailyMonth.points).toBe(3);
    expect(kinds.expiredCert.count).toBe(1);
    expect(r.bonus).toBe(3 - 2);
    expect(r.final).toBeLessThanOrEqual(100);
  });

  test("a disabled bonus does nothing", () => {
    const bonuses = DEFAULT_BONUSES.map((b) => (b.key === "fullDailyMonth" ? { ...b, enabled: false } : b));
    const metrics = { QCS: { dailyLogs: { done: 10, expected: 10, byMonth: { "2026-11": { done: 10, expected: 10 } } } } };
    const rows = scoreBranches({ codes: ["QCS"], metrics, criteria: copy(), bonuses, params: DEFAULT_PARAMS, asOf });
    expect(rows[0].bonuses.find((b) => b.key === "fullDailyMonth")).toBeUndefined();
  });

  test("fast-closure bonus needs a closure date for every finding", () => {
    const metrics = {
      QCS: { findings: [{ open: false, date: new Date(2026, 10, 1), closedAt: null }] },
    };
    const rows = scoreBranches({ codes: ["QCS"], metrics, criteria: copy(), bonuses: DEFAULT_BONUSES, params: DEFAULT_PARAMS, asOf });
    expect(rows[0].bonuses.find((b) => b.key === "fastClosure")).toBeUndefined();
  });

  test("zero-tolerance flag is set by an open critical alert, without hiding the row", () => {
    const metrics = { QCS: { criticalOpen: 2, dailyLogs: { done: 1, expected: 1, byMonth: {} } } };
    const rows = scoreBranches({ codes: ["QCS"], metrics, criteria: copy(), bonuses: DEFAULT_BONUSES, params: DEFAULT_PARAMS, asOf });
    expect(rows[0].zeroTolerance).toBe(true);
    expect(rows[0].final).not.toBeNull();
  });
});

describe("participation — excluded and closed branches", () => {
  test("default: every branch is included; closed or excluded ones are not", () => {
    expect(isIncluded({}, "QCS")).toBe(true);
    const ex = withParticipation({}, "POS 6", { participating: false });
    const cl = withParticipation(ex, "POS 7", { closed: true });
    expect(isIncluded(cl, "POS 6")).toBe(false);
    expect(isIncluded(cl, "POS 7")).toBe(false);
    expect(statusOfBranch(cl, "POS 6")).toBe("excluded");
    expect(statusOfBranch(cl, "POS 7")).toBe("closed");
  });

  test("ticking Closed also unticks Participates (never both)", () => {
    const closed = withParticipation({}, "POS 7", { closed: true });
    expect(participationOf(closed, "POS 7")).toEqual({ participating: false, closed: true });
    expect(statusOfBranch(closed, "POS 7")).toBe("closed");
  });

  test("restoring a branch to the default drops its entry", () => {
    const ex = withParticipation({}, "POS 6", { participating: false });
    const back = withParticipation(ex, "POS 6", { participating: true });
    expect(back).toEqual({});
  });

  test("excluded branches do not move the returns average of the others", () => {
    const metrics = {
      QCS: { reports: { returns: 12 }, dailyLogs: { done: 1, expected: 1, byMonth: {} } },
      "POS 10": { reports: { returns: 8 }, dailyLogs: { done: 1, expected: 1, byMonth: {} } },
      "POS 6": { reports: { returns: 40 }, dailyLogs: { done: 1, expected: 1, byMonth: {} } },
    };
    const branchStatus = withParticipation({}, "POS 6", { participating: false });
    const codes = ["QCS", "POS 10", "POS 6"];
    const kept = codes.filter((c) => isIncluded(branchStatus, c));
    const q = (rows) => rows.find((r) => r.code === "QCS").parts.find((p) => p.key === "returns").score;

    // POS 6 excluded: average of QCS and POS 10 = 10 → QCS (12) is 20% above it → 80
    const sub = scoreBranches({ codes: kept, metrics, criteria: copy(), bonuses: DEFAULT_BONUSES, params: DEFAULT_PARAMS, asOf });
    expect(q(sub)).toBe(80);
    expect(sub.find((r) => r.code === "POS 6")).toBeUndefined();

    // POS 6 included (the bug this prevents): average = 20 → QCS is under it → 100
    const all = scoreBranches({ codes, metrics, criteria: copy(), bonuses: DEFAULT_BONUSES, params: DEFAULT_PARAMS, asOf });
    expect(q(all)).toBe(100);
  });
});

describe("duplicate sources", () => {
  test("a custom criterion reading the same feed as a built-in is flagged", () => {
    const withDup = addCriterion(copy(), { key: "c_t", source: "alert:temperature", mode: "auto", direction: "higher", weight: 5, nameEn: "x", nameAr: "x" }, true).list;
    const warn = criteriaWarnings(withDup);
    expect(warn.duplicates.length).toBe(1);
    expect(warn.duplicates[0].source).toBe("alert:temperature");
  });
});
