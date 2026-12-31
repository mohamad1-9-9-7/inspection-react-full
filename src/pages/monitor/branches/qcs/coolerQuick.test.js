import { mergeServerDay } from "./coolerQuick";

jest.mock("../../../../config/api", () => ({ __esModule: true, default: "", API_BASE: "", IMAGE_API_BASE: "" }));

/* The unit pattern had lost a backslash, so a phone reading of a cooler never
   reached the open sheet, and saving the sheet wiped it from the record. */
test("a phone reading of a cooler fills its empty cell on the sheet", () => {
  const server = { quickReadings: [{ id: "a", unit: "cooler-3", slot: "8:00 AM", value: 9.5, kind: "reading" }] };
  const out = mergeServerDay({ coolers: Array.from({ length: 8 }, () => ({ temps: {} })), loadingArea: {} }, server);
  expect(out.coolers[3].temps["8:00 AM"]).toBe("9.5");
  expect(out.changed).toBe(1);
});
