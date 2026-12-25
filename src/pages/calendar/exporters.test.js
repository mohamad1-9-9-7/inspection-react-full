// src/pages/calendar/exporters.test.js
import { latinOnly, pdfLine, worstTone } from "./exporters";

describe("PDF text is plain ASCII", () => {
  test("Arabic and symbols are dropped and spaces tidied", () => {
    expect(latinOnly("Visit · دبي 09")).toBe("Visit 09");
  });

  test("a planned visit line: time, branch, kind", () => {
    expect(pdfLine({ kind: "appointment", time: "09:00", branch: "POS 15" })).toBe("09:00 POS 15: Planned visit");
  });

  test("a proposed visit is marked as proposed", () => {
    expect(pdfLine({ kind: "routine", branch: "POS 6", dashed: true })).toBe("POS 6: Routine visit (proposed)");
  });

  test("an expiry line uses the item's name", () => {
    expect(pdfLine({ kind: "expiry", title: "OHC · Ali" })).toBe("Expiry: OHC Ali");
  });
});

describe("cell colour", () => {
  test("the most urgent tone wins", () => {
    expect(worstTone([{ color: "ok" }, { color: "bad" }, { color: "sched" }])).toBe("bad");
  });

  test("an empty day has no tone", () => {
    expect(worstTone([])).toBe("");
  });

  test("an unknown colour is ignored", () => {
    expect(worstTone([{ color: "weird" }, { color: "ok" }])).toBe("ok");
  });
});
