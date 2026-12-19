import { parseClipboardGrid, pastedDateToIso, pastedTick } from "./receivingPaste";

test("an Excel column becomes one cell per line, trailing newline dropped", () => {
  expect(parseClipboardGrid("22160\r\n22161\r\n22162\r\n")).toEqual([["22160"], ["22161"], ["22162"]]);
  expect(parseClipboardGrid("A\t1\nB\t2")).toEqual([["A", "1"], ["B", "2"]]);
});

test("Excel dates and C/NC values are normalised", () => {
  expect(pastedDateToIso("19/12/2026")).toBe("2026-12-19");
  expect(pastedDateToIso("5-1-26")).toBe("2026-01-05");
  expect(pastedDateToIso("2026-12-19")).toBe("2026-12-19");
  expect(pastedDateToIso("46375")).toBe("2026-12-19");
  expect(pastedTick("✓")).toBe("C");
  expect(pastedTick("nc")).toBe("NC");
  expect(pastedTick("?")).toBe("");
});
