import { filledCount, sheetSlotCount, nextSlot, HH_MAX, HH_MERGE_SLOTS } from "./hotHoldingSlots";

test("a new row has one reading; the next goes after the last filled one", () => {
  expect(filledCount({ t1_time: "", t1_temp: "" })).toBe(0);
  expect(nextSlot({})).toBe("t1");
  expect(nextSlot({ t1_temp: "65", t1_time: "10:00 AM" })).toBe("t2");
  // old four-slot records read the same
  expect(filledCount({ t1_temp: "65", t2_temp: "", t3_temp: "", t4_temp: "" })).toBe(1);
  expect(filledCount({ t4_time: "6:00 PM" })).toBe(4);
});

test("sheets get as many reading columns as the busiest row", () => {
  expect(sheetSlotCount([])).toBe(1);
  expect(sheetSlotCount([{ t1_temp: "61" }, { t1_temp: "62", t2_temp: "63", t5_temp: "64" }])).toBe(5);
  const full = Object.fromEntries(Array.from({ length: HH_MAX }, (_, i) => [`t${i + 1}_temp`, "70"]));
  expect(nextSlot(full)).toBe("");
  expect(HH_MERGE_SLOTS).toContain(`t${HH_MAX}_temp`);
});
