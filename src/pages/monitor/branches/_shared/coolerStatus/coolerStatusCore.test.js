import { isIdleDay, isOffSlot, isRetired, statusReader, unitNameFor, withAdded } from "./coolerStatusCore";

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
  expect(withAdded([{ name: "Freezer 1" }], cs.added, DAY, make)).toHaveLength(2);
  expect(withAdded([{ name: "Freezer 1" }], cs.added, "2026-12-29", make)).toHaveLength(1);
  const rows = [{ name: "chiller 9" }];
  expect(withAdded(rows, cs.added, DAY, make)).toBe(rows);
  expect(cs.excused("Chiller 9", DAY, "8:00 AM")).toBe(true);
});

test("a new unit's name says its kind", () => {
  expect(unitNameFor("freezer", "Meat 2").name).toBe("Freezer Meat 2");
  expect(unitNameFor("chiller", "Freezer 9").error).toBe("name_kind");
  expect(unitNameFor("chiller", "cooler 1", ["Cooler 1"]).error).toBe("unit_exists");
});
