import { mergeEntries } from "./pos19Quick";

// network modules are not needed for the merge rules
jest.mock("../../../../../utils/reportOutbox", () => ({ saveReport: jest.fn(), newOutboxId: () => "t", queuedMessage: () => "" }));
jest.mock("./reportsApi", () => ({ getReportByDate: jest.fn(), invalidateReportDates: jest.fn(), reportId: (r) => r?.id }));

const SLOTS = ["t1_time", "t1_temp", "t2_time", "t2_temp"];

test("a phone reading on a desk row survives the desk save", () => {
  const local = [{ _rowId: "a", foodItem: "Rice", t1_temp: "65", t2_temp: "" }];
  const server = [{ _rowId: "a", foodItem: "Rice", t1_temp: "65", t2_temp: "63", t2_time: "02:00 PM" }];
  const out = mergeEntries(local, server, SLOTS);
  expect(out).toHaveLength(1);
  expect(out[0].t2_temp).toBe("63");
  expect(out[0].t2_time).toBe("02:00 PM");
});

test("desk value wins where both have one", () => {
  const out = mergeEntries([{ _rowId: "a", t1_temp: "70" }], [{ _rowId: "a", t1_temp: "65" }], SLOTS);
  expect(out[0].t1_temp).toBe("70");
});

test("a row added on the phone is appended; other server rows are not", () => {
  const local = [{ _rowId: "a", foodItem: "Rice" }];
  const server = [
    { _rowId: "a", foodItem: "Rice" },
    { _rowId: "b", foodItem: "Chicken", _src: "qr" },
    { _rowId: "c", foodItem: "Deleted on desk" },
  ];
  const out = mergeEntries(local, server, SLOTS);
  expect(out.map((r) => r._rowId)).toEqual(["a", "b"]);
});

test("an old row without an id matches by position + product and takes the server id", () => {
  const local = [{ foodItem: "Rice", t1_temp: "" }];
  const server = [{ _rowId: "x", foodItem: "Rice", t1_temp: "66" }];
  const out = mergeEntries(local, server, SLOTS);
  expect(out[0]._rowId).toBe("x");
  expect(out[0].t1_temp).toBe("66");
});

test("rows without an id get one", () => {
  const out = mergeEntries([{ foodItem: "Soup" }], [], SLOTS);
  expect(out[0]._rowId).toBeTruthy();
});
