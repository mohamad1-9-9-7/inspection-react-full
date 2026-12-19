// src/pages/recipes/recipesHealth.js
//
// 🩺 Readiness checks — what would stop a recipe from being used today or
// questioned in an audit. Each issue: { level: "error"|"warn"|"info", id, args }.
// The words live in recipesText (T[lang].hc[id]).

import { analyse, explode, isWeightUnit, lineKind, normUnit, subRecipeOf, toNum } from "./recipesApi";

export const LEVEL_ORDER = { error: 0, warn: 1, info: 2 };

export function checkRecipe(r, index, inCatalog) {
  const out = [];
  const add = (level, id, args = {}) => out.push({ level, id, args });

  if (!(toNum(r.yieldQty) > 0)) add("error", "noYield");
  if (!r.uom) add("warn", "noUom");
  if (!r.lines?.length) add("error", "noLines");

  const zero = r.lines.filter((l) => !(toNum(l.qty) > 0));
  if (zero.length) add("error", "zeroQty", { n: zero.length, names: zero.map((l) => l.name).join(", ") });

  const noUnit = r.lines.filter((l) => !l.uom);
  if (noUnit.length) add("warn", "noUnit", { n: noUnit.length, names: noUnit.map((l) => l.name).join(", ") });

  const seen = new Map();
  r.lines.forEach((l) => { if (l.code) seen.set(l.code, (seen.get(l.code) || 0) + 1); });
  const dup = [...seen.entries()].filter(([, n]) => n > 1).map(([c]) => c);
  if (dup.length) add("warn", "dupLine", { names: dup.join(", ") });

  if (inCatalog) {
    const gaps = [r, ...r.lines].filter((l) => l.code && !inCatalog(l.code)).map((l) => l.code);
    if (gaps.length) add("warn", "catalog", { n: gaps.length, names: gaps.join(", ") });
  }

  /* a sub-recipe used in another unit than it is made in can't be scaled */
  r.lines.forEach((l) => {
    const sub = subRecipeOf(index, l.code);
    if (sub && l.uom && sub.uom && normUnit(l.uom) !== normUnit(sub.uom)) {
      add("warn", "subUnit", { name: sub.name, a: l.uom, b: sub.uom });
    }
  });

  const off = r.lines.map((l) => subRecipeOf(index, l.code)).filter((s) => s && s.disabled);
  if (off.length) add("warn", "usesDisabled", { names: off.map((s) => s.name).join(", ") });

  const ex = explode(r, index, 1);
  if (ex.loops.length) add("error", "loop", { names: ex.loops.join(" · ") });

  const a = analyse(r, 1);
  /* only when every food line weighs — a counted item (6 frozen packs) makes
     the in-weight look tiny; soups legitimately gain water, hence 400% */
  const allWeigh = a.lines.every((l) => l.kg != null || lineKind(l, index) === "pack");
  if (allWeigh && isWeightUnit(r.uom) && a.processYield != null && (a.processYield < 40 || a.processYield > 400)) {
    add("warn", "yieldOdd", { pct: Math.round(a.processYield) });
  }

  if (r.status !== "approved") add("info", "notApproved");
  return out.sort((x, y) => LEVEL_ORDER[x.level] - LEVEL_ORDER[y.level]);
}

/** Worst level of a list of issues ("ok" when there is none above info). */
export const worstLevel = (issues) =>
  issues.some((i) => i.level === "error") ? "error" : issues.some((i) => i.level === "warn") ? "warn" : "ok";
