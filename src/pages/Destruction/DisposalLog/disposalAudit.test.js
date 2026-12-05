import {
  activeExcludeSet, agingSummary, appendHistory, buildSnapshot, carriedItems, detectAnomalies,
  exclusionApplies, normalizeSettings, reasonBreakdown, sameExclusion, settingsDiff, snapshotDrift,
  historyOfPeriod, branchOpenItems,
} from "./disposalAudit";
import { buildDailyComparison, buildMonthlyComparison, DAY_STATUS } from "./disposalLogOptions";

const odoo = [
  { date: "2026-08-01", branch: "POS 10", code: "A1", product: "Lamb", uom: "KG", qty: 5 },
  { date: "2026-08-02", branch: "POS 10", code: "B2", product: "Salad", uom: "PLATE", qty: 3 },
  { date: "2026-08-05", branch: "POS 11", code: "C3", product: "Beef", uom: "KG", qty: 2 },
];
const mine = [
  { date: "2026-08-01", branch: "POS 10", code: "A1", product: "Lamb", uom: "KG", qty: 5, source: "branch", images: 1 },
  { date: "2026-08-03", branch: "POS 10", code: "B2", product: "Salad", uom: "PCS", qty: 2, source: "branch", images: 0 },
];

test("scoped exclusions", () => {
  const list = [
    { code: "A1", product: "Lamb" },                                    // legacy = every month
    { code: "C3", product: "Beef", scope: "month", period: "2026-08" },
  ];
  expect(exclusionApplies(list[1], "2026-08")).toBe(true);
  expect(exclusionApplies(list[1], "2026-09")).toBe(false);
  expect(activeExcludeSet(list, "2026-08").size).toBe(2);
  expect(activeExcludeSet(list, "2026-09").size).toBe(1);
  expect(sameExclusion(list[1], { ...list[1], at: "x" })).toBe(true);
  expect(sameExclusion(list[1], { ...list[1], period: "2026-09" })).toBe(false);
});

test("settings normalise and diff", () => {
  const s = normalizeSettings({ dayWindow: "2", sources: ["bogus"], unitMode: "family" });
  expect(s.dayWindow).toBe(2);
  expect(s.sources.length).toBeGreaterThan(0);
  expect(s.unitMode).toBe("family");
  expect(settingsDiff(s, s)).toBe("");
  expect(settingsDiff(s, { ...s, dayWindow: 1 })).toMatch(/±2 day.*→ ±1 day/);
});

test("history cap + period filter", () => {
  let h = [];
  for (let i = 0; i < 3010; i++) h = appendHistory(h, { action: "review", key: `2026-08-01|x${i}|KG` });
  expect(h.length).toBe(1500);
  const mixed = [{ action: "review", key: "2026-08-01|a|KG" }, { action: "review", key: "2026-09-01|a|KG" }, { action: "approve", period: "2026-08" }];
  expect(historyOfPeriod(mixed, "2026-08").length).toBe(2);
});

test("snapshot, drift, carried, aging, anomalies on real engine output", () => {
  const cmp = buildDailyComparison(odoo, mine, { dayWindow: 1, unitMode: "merge" });
  const month = buildMonthlyComparison(odoo, mine, { unitMode: "merge" });
  const open = cmp.rows.filter((r) => r.status !== DAY_STATUS.MATCH);
  expect(open.length).toBeGreaterThan(0);
  const snap = buildSnapshot({ cmp, month, settings: {}, openRows: open, period: "2026-08" });
  expect(snap.openItems.length).toBe(open.length);
  expect(snapshotDrift(snap, snap)).toEqual([]);
  expect(snapshotDrift(snap, { ...snap, odooLines: snap.odooLines + 1 }).map((d) => d.field)).toEqual(["odooLines"]);
  expect(snapshotDrift(snap, { ...snap, open: 0 })).toEqual([]); // resolving is not drift

  const closures = { "2026-08": { status: "approved", snapshot: snap } };
  const carried = carriedItems(closures, "2026-09", {}, {});
  expect(carried.length).toBe(open.length);
  const k = carried[0].key;
  expect(carriedItems(closures, "2026-09", { [k]: { reason: "posting_lag" } }, {}).length).toBe(open.length - 1);
  expect(carriedItems(closures, "2026-08", {}, {}).length).toBe(0); // not carried into itself

  const aging = agingSummary(open, "2026-09-15");
  expect(aging.reduce((s, b) => s + b.n, 0)).toBe(open.length);
  expect(aging.find((b) => b.id === "31-60").n).toBe(open.length);

  const an = detectAnomalies(cmp.rows);
  expect(an.noPhoto.length).toBe(1);
  expect(branchOpenItems(open, "POS 11").every((r) => r.branches.includes("POS 11"))).toBe(true);
});

test("reasons counted per month", () => {
  const rb = reasonBreakdown(
    { "2026-08-01|a|KG": { reason: "unit" }, "M|2026-08|product|x": { reason: "unit" }, "2026-09-01|a|KG": { reason: "unit" } },
    { "D|2026-08-02|b|KG": { reason: "return_edited" } },
    "2026-08"
  );
  expect(rb.find((r) => r.kind === "reviewed" && r.reason === "unit").n).toBe(2);
  expect(rb.find((r) => r.kind === "corrected").n).toBe(1);
});

test("late action change keeps the report date; food trucks map by name", () => {
  const { disposalDateOf, resolveOdooBranch } = require("./disposalLogOptions");
  const it = { action: "Disposed", actionDate: "2026-12-05" };
  expect(disposalDateOf(it, "2026-11-20", null, "branch", true, 7)).toMatchObject({ date: "2026-11-20", from: "late", changedAt: "2026-12-05" });
  expect(disposalDateOf(it, "2026-12-01", null, "branch", true, 7)).toMatchObject({ date: "2026-12-05", from: "stamp" });
  expect(disposalDateOf(it, "2026-11-20", null, "branch", true, 0)).toMatchObject({ date: "2026-12-05" });
  expect(resolveOdooBranch("Mushrif Park Food truck 1")).toBe("FTR 1");
  expect(resolveOdooBranch("[010] Abu Dhabi Butchery POS10")).toBe("POS 10");
});

test("productDays: finds the real difference day and pairs timing gaps", () => {
  const { productDays } = require("./disposalAudit");
  const o = [
    { date: "2026-11-03", branch: "POS 47", code: "97101", product: "Fattoush", uom: "PLATE", qty: 10 },
    { date: "2026-11-10", branch: "POS 47", code: "97101", product: "Fattoush", uom: "PLATE", qty: 6 },
    { date: "2026-11-20", branch: "POS 47", code: "97101", product: "Fattoush", uom: "PLATE", qty: 8 },
    { date: "2026-11-20", branch: "POS 47", code: "11111", product: "Other", uom: "PLATE", qty: 99 },
  ];
  const m = [
    { date: "2026-11-03", branch: "POS 47", code: "97101", product: "Fattoush", uom: "PCS", qty: 10 },
    { date: "2026-11-11", branch: "POS 47", code: "97101", product: "Fattoush", uom: "PCS", qty: 6 },
    { date: "2026-11-20", branch: "POS 47", code: "97101", product: "Fattoush", uom: "PCS", qty: 2 },
  ];
  const r = productDays(o, m, { codeKey: "97101", famKey: "COUNT" }, { period: "2026-11" });
  expect(r.days.length).toBe(30);
  expect(r.totals).toMatchObject({ odoo: 24, mine: 18, diff: -6 });
  expect(r.realDiffDays.map((d) => d.date)).toEqual(["2026-11-20"]);
  expect(r.timingDays.map((d) => d.pairedWith).sort()).toEqual(["2026-11-10", "2026-11-11"]);
  /* another branch's line is not counted on a branch row */
  expect(productDays(o, m, { codeKey: "97101", famKey: "COUNT", bKey: "POS11" }, { period: "2026-11" }).activeDays).toBe(0);
});

test("productDays: whole month of a unit family, exclusions out, one branch", () => {
  const { productDays } = require("./disposalAudit");
  const o = [
    { date: "2026-11-03", branch: "POS 47", code: "97101", product: "Fattoush", uom: "PLATE", qty: 10 },
    { date: "2026-11-03", branch: "W K C", code: "97104", product: "Mutabal", uom: "PLATE", qty: 4 },
    { date: "2026-11-03", branch: "POS 47", code: "50001", product: "Lamb", uom: "KG", qty: 3 },
    { date: "2026-11-04", branch: "POS 47", code: "99430", product: "Red bull", uom: "PCS", qty: 5 },
  ];
  const m = [
    { date: "2026-11-03", branch: "POS 47", code: "97101", product: "Fattoush", uom: "PCS", qty: 8 },
    { date: "2026-11-03", branch: "W K C", code: "97104", product: "Mutabal", uom: "PCS", qty: 4 },
  ];
  const r = productDays(o, m, { codeKey: "*", famKey: "COUNT" }, { period: "2026-11", exclude: new Set(["99430"]) });
  expect(r.totals).toMatchObject({ odoo: 14, mine: 12, diff: -2 });
  expect(r.branches.map((b) => b.label).sort()).toEqual(["POS 47", "W K C"]);
  const wkc = productDays(o, m, { codeKey: "*", famKey: "COUNT" }, { period: "2026-11", branch: "WKC" });
  expect(wkc.totals.diff).toBe(0);
});

test("alignByReference: remark voucher no. pairs the same product across days", () => {
  const { alignByReference, refNumbersOf, odooRefNo } = require("./disposalLogOptions");
  expect(refNumbersOf("00711")).toEqual(["711"]);
  expect(refNumbersOf("expired 16/11/2026")).toEqual([]);
  expect(odooRefNo("WKC/INT/00711")).toBe("711");
  const o = [
    { date: "2026-11-18", branch: "W K C", code: "97101", product: "Fattoush", uom: "PLATE", qty: 3, reference: "WKC/INT/00711" },
    { date: "2026-11-18", branch: "W K C", code: "97104", product: "Mutabal", uom: "PLATE", qty: 1, reference: "WKC/INT/00709" },
  ];
  const m = [
    { date: "2026-11-16", code: "97101", product: "Fattoush", uom: "PCS", qty: 3, remarks: "00711" },
    { date: "2026-11-16", code: "97101", product: "Fattoush", uom: "PCS", qty: 1, remarks: "00709" }, // other product's voucher
  ];
  const r = alignByReference(o, m);
  expect(r).toMatchObject({ paired: 1, moved: 1 });
  expect(r.rows[0]).toMatchObject({ date: "2026-11-18", refMatch: "WKC/INT/00711", refFromDate: "2026-11-16", dateFrom: "ref" });
  expect(r.rows[1].date).toBe("2026-11-16");
});

test("alignByReference: warehouses, branch fill/clash, reported misses", () => {
  const { alignByReference, refTokensOf } = require("./disposalLogOptions");
  expect(refTokensOf("RED BULL 250 ML")).toEqual([]); // 3-digit sizes never read as vouchers
  expect(refTokensOf("see WKC/INT/00711")).toEqual([{ no: "711", full: "WKC/INT/00711", strong: true }]);
  const o = [
    { date: "2026-11-18", branch: "W K C", code: "97101", product: "Fattoush", reference: "WKC/INT/00711", qty: 3 },
    { date: "2026-11-02", branch: "QCS", code: "97101", product: "Fattoush", reference: "QCS/INT/00711", qty: 1 },
    { date: "2026-11-05", branch: "POS 10", code: "50001", product: "Lamb", reference: "POS10/INT/00800", qty: 2 },
    { date: "2026-11-06", branch: "W K C", code: "97104", product: "Mutabal", reference: "WKC/INT/00900", qty: 1 },
  ];
  const m = [
    { date: "2026-11-16", branch: "", customer: "UNION COOP", code: "97101", product: "Fattoush", remarks: "00711" },   // nearest day -> WKC, branch filled
    { date: "2026-11-01", branch: "QCS", code: "97101", product: "Fattoush", remarks: "00711" },                         // same branch wins -> QCS
    { date: "2026-11-04", branch: "POS 11", code: "50001", product: "Lamb", transferNo: "00800" },                       // other branch -> clash
    { date: "2026-11-06", branch: "", code: "97101", product: "Fattoush", remarks: "00900" },                            // voucher of Mutabal
    { date: "2026-11-07", branch: "", code: "97101", product: "Fattoush", remarks: "00999" },                            // not in file
    { date: "2026-11-07", branch: "", code: "97101", product: "Fattoush", remarks: "batch 4521" },                       // weak number, not reported
  ];
  const r = alignByReference(o, m);
  expect(r.rows[0]).toMatchObject({ date: "2026-11-18", branch: "W K C", refBranchFilled: true, refMatch: "WKC/INT/00711" });
  expect(r.rows[1]).toMatchObject({ date: "2026-11-02", refMatch: "QCS/INT/00711" });
  expect(r.rows[2]).toMatchObject({ refBranchClash: "POS 10", branch: "POS 11" });
  expect(r.issues.wrongProduct.map((x) => x.no)).toEqual(["900"]);
  expect(r.issues.notFound.map((x) => x.no)).toEqual(["999"]);
  expect(r.issues.branchClash.length).toBe(1);
  expect(r).toMatchObject({ paired: 3, branchFilled: 1 });
});
