import fs from "fs";
import path from "path";
import { QUICK_FORMS, quickSlots, currentSlot, slotStartHour } from "./Pos19QuickForms";
import { TAB_TO_QUICK, phonePathOf } from "./_shared/PhoneQrPanel";

jest.mock("../../../../config/api", () => ({ __esModule: true, default: "", API_BASE: "" }));
// UI-only modules (catalog loader uses import.meta, which jest can't parse)
jest.mock("../_shared/CodedProductField", () => ({
  ItemNameInput: () => null, ItemCodeInput: () => null,
  useCatalogIndex: () => ({ items: [], byCode: new Map(), byName: new Map() }), normalizeName: (s) => s,
}));
jest.mock("../_shared/ProductPicker", () => ({ normalizeCode: (s) => s }));

const q = (k) => QUICK_FORMS[k];

test("sanitizer: 200–400 ppm passes, outside fails and needs a corrective action", () => {
  expect(q("sanitizer").compute({ actualConc: "250" }).result).toBe("Pass");
  const bad = q("sanitizer").compute({ actualConc: "150" });
  expect(bad.result).toBe("Fail");
  expect(q("sanitizer").problem(bad)).toMatch(/200/);
});

test("veg: Peratek 60–80, chlorine (Sanitek) 50–100 ppm; desk row shape", () => {
  const v = QUICK_FORMS.veg;
  const per = v.compute({ sanitizer: "peratek", peratekConc: "60", chlorineConc: "50", postRinse: "yes" });
  expect(per).toMatchObject({ sanitizer: "", peratekConc: "60", chlorineConc: "", postRinse: "" });
  expect(v.problem(per)).toBe("");
  expect(v.problem(v.compute({ sanitizer: "peratek", peratekConc: "30" }))).toMatch(/LOW/);
  const cl = v.compute({ sanitizer: "chlorine", chlorineConc: "100", peratekConc: "60", postRinse: "yes" });
  expect(cl).toMatchObject({ sanitizer: "chlorine", chlorineConc: "100", peratekConc: "", contactTime: "10 min (chlorine)" });
  expect(v.problem(cl)).toBe("");
  expect(v.problem(v.compute({ sanitizer: "chlorine", chlorineConc: "200" }))).toMatch(/HIGH/);
  expect(v.problem(v.compute({ sanitizer: "chlorine", chlorineConc: "25" }))).toMatch(/LOW/);
});

test("finished product: Not Acceptable needs a corrective action; code copied for old viewers", () => {
  const f = QUICK_FORMS.finished;
  const ok = f.compute({ productCode: "97101", productName: "Fattoush", overallCondition: "Acceptable" });
  expect(ok.productNameCode).toBe("97101");
  expect(f.problem(ok)).toBe("");
  expect(f.problem({ overallCondition: "Not Acceptable" })).toMatch(/Not Acceptable/);
  expect(f.stampUser).toBe(true);
});

test("oil: strip value gives the band and its action", () => {
  const r = q("oil").compute({ fryer: "F1", ffa: "5.0", time: "02:00 PM" });
  expect(r.status).toBe("bad");
  expect(r.action).toMatch(/Discard/);
  expect(q("oil").problem(r)).toBeTruthy();
  expect(q("oil").problem(q("oil").compute({ ffa: "0.3" }))).toBe("");
});

test("blast chill: minutes and CCP from start/end", () => {
  const ok = q("blastFreezer").compute({ cycleType: "Blast Chill", startTime: "01:00 PM", endTime: "02:10 PM", endTemp: "4" });
  expect(ok.totalMinutes).toBe(70);
  expect(ok.ccpMet).toBe("Yes");
  const late = q("blastFreezer").compute({ cycleType: "Blast Chill", startTime: "01:00 PM", endTime: "03:00 PM", endTemp: "4" });
  expect(late.ccpMet).toBe("No");
  expect(q("blastFreezer").problem(late)).toMatch(/90/);
});

test("cooling / reheating / dry store limits", () => {
  expect(q("cooling").problem({ check2hTemp: "25" })).toMatch(/21/);
  expect(q("cooling").problem({ check2hTemp: "20", check6hTemp: "4" })).toBe("");
  expect(q("reheating").problem({ finalTemp: "70" })).toMatch(/75/);
  expect(q("dryStore").problem({ tempAM: "22", humidityAM: "65" })).toMatch(/humidity/);
});

/* The desk sheet keeps these fields from the server when it saves — every
   field the phone writes must be in its list, or a desk save would drop it. */
const DESK = {
  dryStore: "DryStoreTempHumidityInput.jsx",
  sanitizer: "SanitizerConcentrationVerificationInput.jsx",
  oil: "OilQualityMonitoringInput.jsx",
  cooling: "CoolingLogInput.jsx",
  reheating: "ReheatingLogInput.jsx",
  defrosting: "DefrostingRecordInput.jsx",
  blastFreezer: "BlastFreezerInput.jsx",
  veg: "VegSanitationInput.jsx",
  finished: "FinishedProductMonitoringInput.jsx",
  glass: "GlassItemsConditionChecklistInput.jsx",
  wooden: "WoodenItemsConditionChecklistInput.jsx",
  calibration: "CalibrationLogInput.jsx",
  equipment: "EquipmentInspectionSanitizingLogInput.jsx",
};
test.each(Object.entries(DESK))("%s: desk keep-list covers the phone fields", (key, file) => {
  const src = fs.readFileSync(path.join(__dirname, "pos19_inputs", file), "utf8");
  const m = src.match(/PHONE_SLOTS = (\[[^\]]*\])/) || src.match(/merge: \{ slots: (\[[^\]]*\])/);
  expect(m).toBeTruthy();
  const desk = JSON.parse(m[1]);
  quickSlots(key).forEach((k) => expect(desk).toContain(k));
});

test("dry store: limits need a corrective action; phone stamps Monitored By and the desk keeps it", () => {
  const d = QUICK_FORMS.dryStore;
  expect(d.problem({ tempAM: "24", humidityAM: "55", stacked: "Yes" })).toBe("");
  expect(d.problem({ tempAM: "26" })).toMatch(/25/);
  expect(d.problem({ humidityPM: "65" })).toMatch(/60/);
  expect(d.problem({ clean: "No" })).toMatch(/No/);
  expect(d.stampUser).toBe("monitoredBy");
  expect(quickSlots("dryStore")).toEqual(expect.arrayContaining(["tempAM", "humidityPM", "correctiveAction", "monitoredBy"]));
});

test("QR bar: every phone form is reachable from its sheet tab; other sheets open themselves", () => {
  const fromForms = Object.fromEntries(Object.entries(QUICK_FORMS).map(([k, f]) => [f.tab, k]));
  expect(TAB_TO_QUICK).toEqual(fromForms);
  expect(phonePathOf("dryStore").path).toBe("/monitor/pos19-quick/form/dryStore");
  expect(phonePathOf("hotHoldingTemp")).toEqual({ kind: "units", unitKind: "hot-holding" });
  expect(phonePathOf("cookingTemperature").unitKind).toBe("cooking");
  expect(phonePathOf("temperatureMonitoring").kind).toBe("coolers");
  expect(phonePathOf("glassItemsCondition").path).toBe("/monitor/pos19-quick/form/glass");
  expect(phonePathOf("cleaningProgramme").path).toBe("/monitor/pos19?tab=cleaningProgramme");
});

test("glass / wooden: any ✗ needs a corrective action; checker stamped from the phone", () => {
  expect(q("glass").problem({ inGoodRepair: "√", noBreakage: "√", cleanDry: "√" })).toBe("");
  expect(q("glass").problem({ inGoodRepair: "√", noBreakage: "✗" })).toBeTruthy();
  expect(q("wooden").problem({ structurallyOK: "✗" })).toBeTruthy();
  expect(q("glass").stampUser).toBe("checkedBy");
});

test("calibration: reference from the method, pass within ±1°C", () => {
  const c = q("calibration");
  expect(c.compute({ testMethod: "Ice bath", reading: "0.8" })).toMatchObject({ referenceTemp: "0", status: "Pass" });
  const boil = c.compute({ testMethod: "Boiling water", reading: "97.5" });
  expect(boil).toMatchObject({ referenceTemp: "100", status: "Fail" });
  expect(c.problem(boil)).toMatch(/1°C/);
  expect(c.compute({ testMethod: "Reference thermometer", referenceTemp: "60", reading: "60.5" }).status).toBe("Pass");
});

test("equipment grid: the slot running now is chosen (wraps past midnight)", () => {
  const slots = QUICK_FORMS.equipment.grid.slots;
  expect(slotStartHour("12-1 AM")).toBe(0);
  expect(slotStartHour("12-1 PM")).toBe(12);
  expect(slotStartHour("4-5 PM")).toBe(16);
  expect(currentSlot(slots, 9)).toBe("s_8_9_AM");
  expect(currentSlot(slots, 13)).toBe("s_12_1_PM");
  expect(currentSlot(slots, 23)).toBe("s_8_9_PM");
  expect(currentSlot(slots, 0)).toBe("s_12_1_AM");
  expect(currentSlot(slots, 5)).toBe("s_12_1_AM");
});

test("＋ Add another: every per-entry field is a real field of the form; dry store has none", () => {
  Object.entries(QUICK_FORMS).forEach(([k, f]) => {
    if (!f.perItem) return;
    const keys = f.start.map((x) => x.key);
    f.perItem.keys.forEach((p) => expect([k, keys.includes(p) && p]).toEqual([k, p]));
    expect(f.perItem.label).toBeTruthy();
  });
  expect(QUICK_FORMS.veg.perItem.keys).toEqual(["item", "quantitySanitized", "photos"]);
  expect(QUICK_FORMS.dryStore.perItem).toBeUndefined();
  expect(QUICK_FORMS.equipment.perItem).toBeUndefined();
});

test("photos (optional, per entry) on veg / dry store / sanitizer / oil / cooling only; delivery date on finished product", () => {
  const withPhotos = Object.entries(QUICK_FORMS).filter(([, f]) => f.start.some((x) => x.kind === "photos")).map(([k]) => k).sort();
  expect(withPhotos).toEqual(["cooling", "dryStore", "oil", "sanitizer", "veg"]);
  withPhotos.forEach((k) => {
    const f = QUICK_FORMS[k].start.find((x) => x.kind === "photos");
    expect(f.optional).toBe(true);
    expect(quickSlots(k)).toContain("photos"); // the desk save keeps them
  });
  const d = QUICK_FORMS.finished.start.find((x) => x.key === "deliveryDate");
  expect(d).toMatchObject({ kind: "date", optional: true });
  expect(quickSlots("finished")).toContain("deliveryDate");
});

test("defrosting / cooling keep rows open from the earlier days (finished on the day they started)", () => {
  expect(QUICK_FORMS.defrosting.carryDays).toBe(3);
  expect(QUICK_FORMS.defrosting.overdueDays).toBe(2);
  expect(QUICK_FORMS.cooling.carryDays).toBe(3);
  // only sheets with a later step can have an open row
  Object.values(QUICK_FORMS).filter((f) => f.carryDays).forEach((f) => expect(f.steps.length).toBeGreaterThan(0));
});
