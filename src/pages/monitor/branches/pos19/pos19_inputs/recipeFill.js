// src/pages/monitor/branches/pos19/pos19_inputs/recipeFill.js
//
// Traceability Log ← Kitchen Recipes: when a final product IS a recipe card
// and has a weight, its raw materials are written into the batch by the
// recipe (percentage + weight), locked; the user may still add extra RAW rows.
//
// Sub-recipes are exploded down to raw materials (what traces back to a
// shipment); packaging lines are left out (not a raw product).

import {
  explode, factorFor, isWeightUnit, lineKind, normUnit, recipeIndex, toNum,
} from "../../../../recipes/recipesApi";

const r2 = (n, d = 3) => {
  const p = 10 ** d;
  return Math.round((Number(n) || 0) * p) / p;
};
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().toUpperCase();

/** The active recipe for a final product — by item code first, then by name. */
export function findRecipe(list, code, name) {
  const live = (list || []).filter((r) => !r.disabled);
  const c = norm(code);
  if (c) {
    const byCode = live.find((r) => norm(r.code) === c);
    if (byCode) return byCode;
  }
  const n = norm(name);
  return n ? live.find((r) => norm(r.name) === n) || null : null;
}

/**
 * Raw rows for `finalKg` of the recipe's product:
 *   [{ code, name, pct, weight, unit }]
 * - weight is in kg for lines that weigh; counted lines keep their own unit.
 * - When the recipe yields a weight (KG / L), the amounts scale by batches
 *   (so cooking loss is respected); otherwise each line takes its % share.
 */
export function recipeRawRows(recipe, list, finalKg) {
  const kg = toNum(finalKg);
  if (!recipe || !(kg > 0)) return [];
  const index = recipeIndex(list);
  const weighs = isWeightUnit(recipe.uom) && toNum(recipe.yieldQty) > 0;
  const factor = weighs ? factorFor(recipe, normUnit(recipe.uom) === "G" || normUnit(recipe.uom) === "ML" ? kg * 1000 : kg) : 1;
  const { lines, totalKg } = explode(recipe, index, factor);
  const raw = lines.filter((l) => lineKind(l, index) !== "pack");
  const rawKg = raw.reduce((s, l) => s + (l.kg || 0), 0);
  return raw.map((l) => {
    const pct = l.kg != null && rawKg > 0 ? (l.kg / rawKg) * 100 : null;
    let weight;
    let unit = "KG";
    if (l.kg == null) {
      /* counted (eggs, pieces…): scaled count when we scale by batches,
         otherwise by the share of the mix it had in the recipe */
      unit = normUnit(l.uom) || "PC";
      weight = weighs ? l.qty : (totalKg > 0 ? l.qty * (kg / totalKg) : l.qty);
    } else {
      weight = weighs ? l.kg : (kg * (pct || 0)) / 100;
    }
    return {
      code: l.code || "",
      name: l.name || "",
      pct: pct == null ? "" : String(r2(pct, 2)),
      weight: String(r2(weight, 3)),
      unit,
    };
  });
}
