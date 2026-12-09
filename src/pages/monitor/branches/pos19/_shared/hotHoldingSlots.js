// src/pages/monitor/branches/pos19/_shared/hotHoldingSlots.js
// Hot Holding readings: a row starts with ONE reading (t1_time / t1_temp) and
// more are added as the day goes (t2, t3 … up to HH_MAX). The keys stay
// t1…tN so records saved with the old fixed four readings read the same.
export const HH_MAX = 12;
export const HH_KEYS = Array.from({ length: HH_MAX }, (_, i) => `t${i + 1}`);
const has = (v) => String(v ?? "").trim() !== "";

/** Highest reading number with a time or a temperature (0 = none). */
export function filledCount(row) {
  for (let n = HH_MAX; n >= 1; n -= 1) {
    if (has(row?.[`t${n}_time`]) || has(row?.[`t${n}_temp`])) return n;
  }
  return 0;
}

/** Reading columns a viewer / export needs for these rows (at least 1). */
export function sheetSlotCount(rows) {
  return Math.max(1, ...(rows || []).map(filledCount));
}

/** Key of the reading the next measurement goes into, or "" when full. */
export function nextSlot(row) {
  const n = filledCount(row) + 1;
  return n <= HH_MAX ? `t${n}` : "";
}

/** The merge keep-list for desk saves (every possible reading). */
export const HH_MERGE_SLOTS = [...HH_KEYS.flatMap((k) => [`${k}_time`, `${k}_temp`]), "correctiveAction"];
