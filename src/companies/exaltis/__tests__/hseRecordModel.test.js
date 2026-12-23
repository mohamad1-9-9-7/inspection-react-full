// Rules for the EXALTIS HSE forms: the blank form, validation, the saved payload,
// computed columns, list text and the monthly KPI rates. Pure functions, no React.
import {
  blankRecord,
  buildPayload,
  fromRecord,
  licenseStatus,
  monthHeaders,
  monthlyTotals,
  primaryText,
  productOf,
  ratesOf,
  riskLevel,
  sortNewest,
  validateRecord,
} from "../hse/hseRecordModel";
import { HSE_CONFIGS_A } from "../hse/hseConfigsA";
import { HSE_CONFIGS_B } from "../hse/hseConfigsB";

const NOW = new Date(2026, 11, 23); // 23 Dec 2026, local time
const config = (key) => [...HSE_CONFIGS_A, ...HSE_CONFIGS_B].find((c) => c.key === key);
const entry = (id, createdAt, header) => ({ id, createdAt, payload: { header } });

describe("risk rating", () => {
  test("5 x 5 bands: 1-4 Low, 5-9 Medium, 10-16 High, 17-25 Extreme", () => {
    expect(riskLevel(1)).toBe("Low");
    expect(riskLevel(4)).toBe("Low");
    expect(riskLevel(5)).toBe("Medium");
    expect(riskLevel(9)).toBe("Medium");
    expect(riskLevel(10)).toBe("High");
    expect(riskLevel(16)).toBe("High");
    expect(riskLevel(17)).toBe("Extreme");
    expect(riskLevel(25)).toBe("Extreme");
    expect(riskLevel("")).toBe("");
  });

  test("a score is blank until both ratings are chosen", () => {
    expect(productOf("3", "4")).toBe(12);
    expect(productOf("", "4")).toBe("");
    expect(productOf("x", "4")).toBe("");
  });
});

describe("licence expiry", () => {
  test("expired, expires within 60 days, or valid", () => {
    expect(licenseStatus("2026-12-01", NOW)).toBe("Expired");
    expect(licenseStatus("2027-01-31", NOW)).toBe("Expires soon"); // 39 days away
    expect(licenseStatus("2027-06-01", NOW)).toBe("Valid");
    expect(licenseStatus("", NOW)).toBe("");
  });
});

describe("blank forms", () => {
  test("the date starts on today; rows and checklist answers start empty", () => {
    const rec = blankRecord(config("incident-report"), NOW);
    expect(rec.header.date).toBe("2026-12-23");
    expect(rec.rows).toEqual([]);
    expect(blankRecord(config("welfare"), NOW).items.toilets).toEqual({ answer: "", remark: "" });
  });

  test("emergency contacts start with the three emergency numbers", () => {
    const rec = blankRecord(config("emergency-contacts"), NOW);
    expect(rec.rows.map((r) => r.phone)).toEqual(["999", "998", "997"]);
  });
});

describe("validation", () => {
  test("a missing required field is named", () => {
    const cfg = config("incident-report");
    expect(validateRecord(cfg, blankRecord(cfg, NOW))).toEqual({
      en: "Location is required",
      ar: "المكان مطلوب",
    });
  });

  test("a table needs one row, and its required cells in every filled row", () => {
    const cfg = config("cleaning-log");
    const rec = blankRecord(cfg, NOW);
    expect(validateRecord(cfg, rec)).toEqual({
      en: "Add at least one row",
      ar: "أضف سطراً واحداً على الأقل",
    });
    rec.rows = [{ area: "Mixer", method: "", chemical: "", dilution: "", time: "", doneBy: "", checkedBy: "" }];
    expect(validateRecord(cfg, rec)).toEqual({
      en: "Row 1: Method is required",
      ar: "السطر 1: طريقة التنظيف مطلوب",
    });
  });

  test("a checklist needs every item answered", () => {
    const cfg = config("welfare");
    const rec = blankRecord(cfg, NOW);
    rec.header.inspectedBy = "Ali";
    expect(validateRecord(cfg, rec)).toEqual({
      en: "Answer every item (10 left)",
      ar: "أجب على كل البنود (10 متبقٍ)",
    });
    for (const it of cfg.items) rec.items[it.key].answer = "yes";
    expect(validateRecord(cfg, rec)).toBeNull();
  });
});

describe("saved payload", () => {
  test("empty rows are dropped and the computed columns are stored", () => {
    const cfg = config("risk-register");
    const rec = blankRecord(cfg, NOW);
    const filled = {
      activity: "Mixing",
      hazard: "Hot surface",
      who: "Operators",
      likelihood: "4",
      severity: "4",
      controls: "Guard",
      residualLikelihood: "2",
      residualSeverity: "2",
      owner: "",
      due: "",
      status: "Open",
    };
    const empty = Object.fromEntries(Object.keys(filled).map((k) => [k, ""]));
    rec.rows = [filled, empty];
    const payload = buildPayload({ config: cfg, record: rec, now: NOW });
    expect(payload.rows).toHaveLength(1);
    expect(payload.rows[0]).toMatchObject({ score: 16, level: "High", residualScore: 4 });
    expect(payload.createdAt).toBe(NOW.toISOString());
  });

  test("editing keeps the original save time", () => {
    const cfg = config("ncr");
    const rec = blankRecord(cfg, NOW);
    rec.header.area = "Line 2";
    rec.header.description = "Wrong pack";
    const payload = buildPayload({ config: cfg, record: rec, createdAt: "2026-12-01T08:00:00.000Z", now: NOW });
    expect(payload.createdAt).toBe("2026-12-01T08:00:00.000Z");
    expect(payload.updatedAt).toBe(NOW.toISOString());
  });

  test("a saved record opens back into the same form", () => {
    const cfg = config("welfare");
    const rec = blankRecord(cfg, NOW);
    rec.header.inspectedBy = "Ali";
    rec.items.toilets = { answer: "no", remark: "Soap missing" };
    const saved = { id: "7", payload: buildPayload({ config: cfg, record: rec, now: NOW }) };
    const back = fromRecord(cfg, saved);
    expect(back.header.inspectedBy).toBe("Ali");
    expect(back.items.toilets).toEqual({ answer: "no", remark: "Soap missing" });
    expect(back.items.bins).toEqual({ answer: "", remark: "" });
  });
});

describe("list text and order", () => {
  test("the title is the header value, else the first filled row", () => {
    expect(primaryText(config("incident-report"), { header: { location: "Store" } })).toBe("Store");
    expect(primaryText(config("cleaning-log"), { rows: [{ area: "" }, { area: "Mixer" }] })).toBe("Mixer");
  });

  test("newest first by the record date, then by save time", () => {
    const list = sortNewest([
      { createdAt: "2026-12-01T00:00:00Z", payload: { header: { date: "2026-12-01" } } },
      { createdAt: "2026-12-05T00:00:00Z", payload: { header: { date: "2026-12-05" } } },
      { createdAt: "2026-12-09T00:00:00Z", payload: { header: { date: "2026-12-05" } } },
    ]);
    expect(list.map((r) => r.createdAt)).toEqual([
      "2026-12-09T00:00:00Z",
      "2026-12-05T00:00:00Z",
      "2026-12-01T00:00:00Z",
    ]);
  });
});

describe("KPI rates", () => {
  test("LTIFR uses 1,000,000 and TRIR uses 200,000 as the multiplier", () => {
    expect(ratesOf({ manhours: 200000, lti: 2, recordable: 3 })).toEqual({ ltifr: 10, trir: 3 });
    expect(ratesOf({ manhours: 0, lti: 2, recordable: 3 })).toEqual({ ltifr: null, trir: null });
  });

  test("a month reported twice counts once, using the latest save", () => {
    const records = [
      entry("1", "2026-04-01T08:00:00.000Z", { date: "2026-03-31", manhours: 200000, lti: 9, recordable: 9 }),
      entry("2", "2026-04-02T08:00:00.000Z", { date: "2026-03-31", manhours: 200000, lti: 2, recordable: 3 }),
      entry("3", "2026-05-01T08:00:00.000Z", { date: "2026-04-30", manhours: 100000, lti: 0, recordable: 1 }),
      entry("4", "2025-05-01T08:00:00.000Z", { date: "2025-04-30", manhours: 999, lti: 5, recordable: 5 }),
    ];
    expect(monthHeaders(records, 2026)).toHaveLength(2);
    const totals = monthlyTotals(records, 2026);
    expect(totals.months).toBe(2);
    expect(totals.manhours).toBe(300000);
    expect(totals.lti).toBe(2);
    expect(totals.ltifr).toBeCloseTo(6.67, 2);
    expect(totals.trir).toBeCloseTo(2.67, 2);
  });
});
