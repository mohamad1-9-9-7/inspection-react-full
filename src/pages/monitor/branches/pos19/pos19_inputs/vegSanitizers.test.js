// Peratek (primary) + chlorine tablets (back-up) on the POS 19 veg sanitation record.
import { concOf, concStatus, concText, sanitizerOf } from "./vegSanitizers";

test("old rows without a sanitizer read as Peratek, unchanged", () => {
  const old = { peratekConc: "60" };
  expect(sanitizerOf(old)).toBe("peratek");
  expect(concOf(old)).toBe("60");
  expect(concText(old)).toBe("60");
  expect(concStatus("peratek", "80").key).toBe("ok");
  expect(concStatus("peratek", "30").key).toBe("low");
  expect(concStatus("peratek", "160").key).toBe("high");
});

test("chlorine rows use their own reading and limits", () => {
  const row = { sanitizer: "chlorine", chlorineConc: "100", postRinse: "yes", peratekConc: "" };
  expect(concOf(row)).toBe("100");
  expect(concStatus("chlorine", "100").key).toBe("ok");
  expect(concStatus("chlorine", "25").key).toBe("low");
  expect(concStatus("chlorine", "200").key).toBe("high");
  expect(concStatus("chlorine", "")).toBeNull();
  expect(concText(row)).toBe("Chlorine 100 · rinsed ✓");
});
