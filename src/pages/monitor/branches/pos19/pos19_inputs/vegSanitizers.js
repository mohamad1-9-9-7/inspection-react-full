// src/pages/monitor/branches/pos19/pos19_inputs/vegSanitizers.js
// Fruit & vegetable sanitizers of the Al Warqa kitchen (CCP-1).
//
//  • Peratek (peracetic acid) — primary. 60–80 ppm, PAA strip, no rinse.
//  • Chlorine tablets — Sanitek chlorinated disinfection tablets (troclosene
//    sodium, 1.7 g = 1,000 ppm available chlorine per litre), in use when
//    Peratek is out. Label, salad wash: 1 tablet / 20 L (eaten the same day,
//    ≈ 50 ppm) or 1 tablet / 10 L (longer shelf life, ≈ 100 ppm), SOAK 10 MIN.
//    1 tablet / 5 L = 200 ppm is the SURFACE strength, too strong for produce.
//    Kitchen rule: rinse with potable water BEFORE and AFTER; free chlorine
//    checked with a chlorine strip. Fresh solution every 24 h or when dirty.
//
// Rows saved before the chlorine option have no `sanitizer` → Peratek.
// The Peratek reading stays in `peratekConc` (old field name, kept so old
// records and exports read the same); the chlorine reading is `chlorineConc`.

export const CHLORINE = {
  product: "Sanitek",
  dose: "1 tablet / 20 L (same-day) or 1 tablet / 10 L (longer shelf life)",
  min: 50,
  max: 100,
  contact: "10 min",
};

export const SANITIZERS = {
  peratek: { key: "peratek", label: "Peratek", min: 60, max: 80, field: "peratekConc" },
  chlorine: { key: "chlorine", label: "Chlorine tablets (Sanitek)", min: CHLORINE.min, max: CHLORINE.max, field: "chlorineConc" },
};

export const sanitizerOf = (row) => (row?.sanitizer === "chlorine" ? "chlorine" : "peratek");

/** Chlorine test strip scale (free chlorine, ppm). */
export const CHLORINE_STRIPS = ["0", "10", "25", "50", "100", "200"];

export const CONTACT_TIMES = {
  peratek: ["90 sec (hard-skin)", "60 sec (soft-skin)", "3 min (leafy)"],
  chlorine: [`${CHLORINE.contact} (chlorine)`],
};

/** Status of a reading for a sanitizer: null (empty) | {key, label, fg, bg}. */
export function concStatus(sanitizer, v) {
  const s = SANITIZERS[sanitizer] || SANITIZERS.peratek;
  const n = Number(v);
  if (String(v ?? "").trim() === "" || !Number.isFinite(n)) return null;
  if (n < s.min) return { key: "low", label: "LOW — re-sanitize", fg: "#991b1b", bg: "#fee2e2" };
  if (n > s.max) return { key: "high", label: "HIGH — dilute & re-test", fg: "#92400e", bg: "#fef3c7" };
  return { key: "ok", label: `PASS (${s.min}–${s.max} ppm)`, fg: "#166534", bg: "#dcfce7" };
}

/** The reading of a row, whatever the sanitizer. */
export const concOf = (row) => row?.[SANITIZERS[sanitizerOf(row)].field] ?? "";

/** One-cell text for viewers / exports: "Peratek 70" · "Chlorine 100 · rinsed ✓". */
export function concText(row) {
  const v = String(concOf(row) ?? "").trim();
  if (sanitizerOf(row) === "peratek") return v;
  return `Chlorine ${v || "—"}${row?.postRinse ? " · rinsed ✓" : ""}`;
}
