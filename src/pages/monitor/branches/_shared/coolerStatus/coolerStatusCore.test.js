import { isIdleDay, isOffSlot, isOut, isRetired, limitsText, statusReader, unitNameFor } from "./coolerStatusCore";
import { loadDay, mergePhone, stripSavedRows } from "../branchTempDay";

jest.mock("../../../../../config/api", () => ({ __esModule: true, default: "", API_BASE: "", IMAGE_API_BASE: "" }));

const TYPE = "pos10_temperature";
const DAY = "2026-12-30";
const SLOTS = ["8:00 AM", "11:00 AM", "2:00 PM", "5:00 PM"];
const at = (hm, day = DAY) => new Date(`${day}T${hm}:00+04:00`).toISOString();
const ev = (status, when, x = {}) => ({ unit: "freezer 1", label: "Freezer 1", event: "status", status, at: when, ...x });

test("a pause covers its own hours only, whatever the case of the name", () => {
  const cs = statusReader(TYPE, [ev("paused", at("10:10"), { reason: "maintenance" }), ev("active", at("15:00"))]);
  expect(SLOTS.map((s) => cs.offAt("Freezer 1", DAY, s))).toEqual([false, true, true, false]);
  expect(cs.offAt("Freezer 1", "2026-12-29", "2:00 PM")).toBe(false);
  expect(cs.of("FREEZER 1").status).toBe("active");
});

test("an empty cell is excused when the unit went off before it was late", () => {
  const cs = statusReader(TYPE, [ev("paused", at("08:10"))]);
  expect(cs.offAt("Freezer 1", DAY, "8:00 AM")).toBe(false);
  expect(cs.excused("Freezer 1", DAY, "8:00 AM")).toBe(true);
});

test("a row carries its status; a save leaves the hours to come open", () => {
  const cs = statusReader(TYPE, [ev("paused", at("10:00"), { reason: "defrost" })]);
  const rows = [{ name: "Freezer 1", temps: { "8:00 AM": "-18" } }, { name: "Freezer 2", temps: {} }];
  const [live, other] = cs.withStatus(rows, DAY, SLOTS);
  expect(live.unitStatus).toMatchObject({ status: "paused", reason: "defrost", offSlots: SLOTS.slice(1), allDay: false });
  expect(other.unitStatus).toBeUndefined();
  const [saved] = cs.withStatus(rows, DAY, SLOTS, { until: Date.parse(at("12:00")) });
  expect(isOffSlot(saved, "11:00 AM")).toBe(true);
  expect(isOffSlot(saved, "2:00 PM")).toBe(false);
  // Read again after the unit ran all day: the old status is dropped.
  expect(statusReader(TYPE, []).withStatus([live], DAY, SLOTS)[0].unitStatus).toBeUndefined();
});

test("a saved report shows a pause made after it was saved, and nothing else changes", () => {
  const cs = statusReader(TYPE, [
    ev("paused", at("12:00"), { reason: "defrost" }),
    { unit: "chest", label: "Freezer 1", event: "edited", status: "active", at: at("09:00", "2026-12-31"), detail: { key: "freezer 1", name: ["Freezer 1", "Chest"], limits: [null, { min: -30, max: -20 }] } },
  ]);
  const saved = { reportDate: DAY, times: [...SLOTS, "Corrective Action"], checkedBy: "A", coolers: [{ name: "Freezer 1", temps: { "8:00 AM": "-18" } }, { name: "Cooler 1", temps: {} }] };
  const out = cs.onRecord(saved);
  expect(out.coolers[0]).toMatchObject({ name: "Freezer 1", temps: { "8:00 AM": "-18" }, unitStatus: { status: "paused", reason: "defrost", offSlots: ["2:00 PM", "5:00 PM"] } });
  expect(out.coolers[0].limits).toBeUndefined();
  expect(out.coolers[1]).toBe(saved.coolers[1]);
  expect(saved.coolers[0].unitStatus).toBeUndefined();
  // The day before it ran; without a log, or a date, the record stays as it was saved.
  expect(cs.onRecord({ ...saved, reportDate: "2026-12-29" }).coolers[0].unitStatus).toBeUndefined();
  expect(statusReader(TYPE, []).onRecord(saved)).toBe(saved);
  expect(cs.onRecord(null)).toBe(null);
  expect(cs.onRecord({ coolers: [] })).toEqual({ coolers: [] });
});

test("saved reports of the other two shapes: POS 6 units and the QCS places", () => {
  const six = statusReader("pos6_coolers_temperature", [ev("paused", at("10:00"))]);
  expect(six.onRecord({ reportDate: DAY, slots: ["08:00", "14:00"], units: [{ name: "Freezer 1", temps: {} }] }).units[0].unitStatus.offSlots).toEqual(["14:00"]);
  const qcs = statusReader("qcs-coolers", [{ ...ev("disabled", at("09:00", "2026-12-01")), unit: "cooler-1" }, { ...ev("paused", at("17:00")), unit: "loading-area" }]);
  const out = qcs.onRecord({ reportDate: DAY, coolers: [{ temps: {} }, { temps: {} }], loadingArea: { temps: {} } });
  expect(out.coolers[0].unitStatus).toBeUndefined();
  expect(out.coolers[1].unitStatus).toMatchObject({ status: "disabled", allDay: true });
  expect(out.loadingArea.unitStatus.offSlots).toEqual(["6:00 PM", "8:00 PM"]);
});

test("out of service all day: off the sheet, unless it holds a reading", () => {
  const cs = statusReader(TYPE, [ev("disabled", at("09:00", "2026-12-01"))]);
  const [row] = cs.withStatus([{ name: "Freezer 1", temps: {} }], DAY, SLOTS);
  expect(isRetired(row, SLOTS)).toBe(true);
  expect(isIdleDay([row])).toBe(true);
  expect(isRetired({ ...row, temps: { "8:00 AM": "-17" } }, SLOTS)).toBe(false);
});

test("an overdue return is told apart; a date alone runs to the end of its day", () => {
  const cs = statusReader(TYPE, [ev("paused", at("08:00"), { expectedBack: DAY })]);
  expect(cs.of("Freezer 1", Date.parse(at("22:00"))).overdue).toBe(false);
  expect(cs.of("Freezer 1", Date.parse(at("00:30", "2026-12-31"))).overdue).toBe(true);
});

test("a unit added from the app joins the sheet from its own day", () => {
  const cs = statusReader(TYPE, [{ unit: "chiller 9", label: "Chiller 9", unitType: "chiller", event: "added", status: "active", at: at("09:00") }]);
  const make = (a) => ({ name: a.label });
  expect(cs.sync([{ name: "Freezer 1" }], DAY, make)).toHaveLength(2);
  expect(cs.sync([{ name: "Freezer 1" }], "2026-12-29", make)).toHaveLength(1);
  const rows = [{ name: "chiller 9" }];
  expect(cs.sync(rows, DAY, make)).toBe(rows);
  expect(cs.excused("Chiller 9", DAY, "8:00 AM")).toBe(true);
});

/* Chiller 1 → "Meat Display" on 20 Dec, limits 1…7 from 25 Dec, paused on 26 Dec */
const edited = (id, unit, at, detail, status = "active") => ({ id, unit, label: detail.name?.[1] || unit, event: "edited", status, at, detail });
const RENAMED = [
  edited(1, "meat display", "2026-12-20T06:00:00Z", { key: "chiller 1", name: ["Chiller 1", "Meat Display"] }),
  edited(2, "meat display", "2026-12-25T06:00:00Z", { limits: [{ min: 0, max: 5 }, { min: 1, max: 7 }] }),
  { id: 3, unit: "meat display", label: "Meat Display", event: "status", status: "paused", reason: "defrost", at: "2026-12-26T06:00:00Z", detail: {} },
];
test("a renamed unit answers to every name it has had", () => {
  const cs = statusReader("pos10_temperature", RENAMED);
  expect(cs.same("Chiller 1", "MEAT DISPLAY")).toBe(true);
  expect(cs.same("Chiller 1", "Chiller 2")).toBe(false);
  expect(cs.of("Chiller 1", Date.parse("2026-12-27T00:00:00Z"))).toMatchObject({ status: "paused", reason: "defrost" });
  expect(cs.of("Meat Display", Date.parse("2026-12-25T12:00:00Z")).status).toBe("active");
  expect(cs.history("chiller 1")).toHaveLength(3);
  expect(cs.freeName("Chiller", 1, ["chiller 2"])).toBe("Chiller 3");
});

test("a day keeps the name and the limits it was recorded with", () => {
  const cs = statusReader("pos10_temperature", RENAMED);
  const rows = [{ name: "Chiller 1", temps: { "8:00 AM": "6" } }, { name: "Chiller 2", temps: {} }];
  expect(cs.sync(rows, "2026-12-19")).toBe(rows);
  const now = cs.sync(rows, "2026-12-25");
  expect(now.map((r) => r.name)).toEqual(["Meat Display", "Chiller 2"]);
  const [before] = cs.withStatus(rows, "2026-12-24", ["8:00 AM"]);
  const [after] = cs.withStatus(now, "2026-12-25", ["8:00 AM"]);
  expect([before.limits, after.limits]).toEqual([undefined, { min: 1, max: 7 }]);
  expect([isOut(before, "6", { min: 0, max: 5 }), isOut(after, "6", { min: 0, max: 5 })]).toEqual([true, false]);
  expect([isOut({ limits: { min: null, max: 4 } }, -40), limitsText({ min: null, max: 4 })]).toEqual([false, "≤ 4°C"]);
});

test("old and new name of one unit never make two rows, and no reading is lost", () => {
  const cs = statusReader("pos10_temperature", RENAMED);
  const both = [{ name: "Chiller 1", temps: { "8:00 AM": "3" } }, { name: "Meat Display", temps: { "11:00 AM": "4" }, remarks: "ok" }];
  expect(cs.sync(both, "2026-12-25")).toEqual([{ name: "Meat Display", temps: { "8:00 AM": "3", "11:00 AM": "4" }, remarks: "ok" }]);
  const clash = [both[0], { name: "Meat Display", temps: { "8:00 AM": "9" } }];
  expect(cs.sync(clash, "2026-12-25")).toHaveLength(2);
  const server = { coolers: [{ name: "Meat Display", temps: { "8:00 AM": "3" } }], quickReadings: [{ id: "a", unit: "Meat Display", slot: "11:00 AM", value: 4 }] };
  const local = [{ name: "Chiller 1", temps: { "2:00 PM": "2" } }];
  expect(loadDay("grid", local, server, cs.same).rows).toHaveLength(1);
  expect(mergePhone("grid", local, server, new Set(), cs.same).rows[0].temps).toEqual({ "2:00 PM": "2", "11:00 AM": "4" });
  expect(stripSavedRows("grid", [{ name: "Chiller 1", temps: { "8:00 AM": "3" } }], server, cs.same)[0].temps).toEqual({});
});

test("a van unit's kind and QCS numbers", () => {
  const van = statusReader("ftr1_temperature", [edited(1, "unit a", "2026-12-20T06:00:00Z", { kind: ["chiller", "freezer"], limits: [{ min: 0, max: 5 }, { min: -20, max: -16 }] })]);
  expect(van.sync([{ name: "Unit A", type: "chiller" }], "2026-12-21")[0].type).toBe("freezer");
  expect(van.sync([{ name: "Unit A", type: "chiller" }], "2026-12-19")[0].type).toBe("chiller");
  const qcs = statusReader("qcs-coolers", [edited(1, "cooler-0", "2026-12-20T06:00:00Z", { name: ["Cooler 1", "Veg"], limits: [{ min: 0, max: 5 }, { min: 1, max: 6 }] })]);
  const row = { temps: {} };
  expect(qcs.withStatus([row], DAY, ["8:00 AM"], { keyOf: () => "cooler-0" })[0]).toBe(row); // its limits are in coolerDefs
  expect(qcs.of("cooler-0").status).toBe("active");
});

test("a new unit's name says its kind", () => {
  expect(unitNameFor("freezer", "Meat 2").name).toBe("Freezer Meat 2");
  expect(unitNameFor("chiller", "Freezer 9").error).toBe("name_kind");
  expect(unitNameFor("chiller", "cooler 1", ["Cooler 1"]).error).toBe("unit_exists");
});
