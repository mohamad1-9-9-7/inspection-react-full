// src/pages/recipes/recipesExport.js
//
// 📤 Everything the recipes page can hand out:
//  - exportRecipesWorkbook — one Excel with the Odoo BoM sheet (the exact shape
//    the 📥 import reads, so it round-trips), a summary, every recipe opened to
//    raw materials, and raw-material totals
//  - exportRecipesCsv     — the list as it is filtered on screen
//  - exportRecipesJson    — a full backup the 📥 import also restores
//  - exportRecipeSheet    — one recipe at a chosen batch weight (production sheet)
// xlsx is loaded only when an export is asked for.

import { analyse, depthOf, explode, factorFor, normalizeRecipe, toNum } from "./recipesApi";

const stamp = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const r4 = (n) => Math.round((Number(n) || 0) * 10000) / 10000;
const r1 = (n) => (n == null ? "" : Math.round(n * 10) / 10);
const safe = (s) => String(s || "recipe").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

/* "WKC · Chef Oday · 12/12/2026" back to Odoo's "WKC - Chef Oday 12-12-2026" */
const odooRef = (r) => {
  if (!r.kitchen && !r.chef && !r.date) return r.ref || "";
  const left = [r.kitchen, r.chef && `Chef ${r.chef}`].filter(Boolean).join(" - ");
  return [left, r.date ? r.date.replace(/\//g, "-") : ""].filter(Boolean).join(" ");
};

function sheetFrom(XLSX, rows, widths) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  if (widths) ws["!cols"] = widths.map((w) => ({ wch: w }));
  if (rows.length > 1) ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length - 1, c: rows[0].length - 1 } }) };
  return ws;
}

export async function exportRecipesWorkbook(list, index, { issuesOf, gapsOf } = {}) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();

  /* 1) Odoo BoM — the import format */
  const bom = [["Reference", "Product", "Quantity", "BoM Lines/Component", "BoM Lines/Quantity", "BoM Lines/Product Unit of Measure"]];
  list.forEach((r) => {
    (r.lines.length ? r.lines : [{ code: "", name: "", qty: "", uom: "" }]).forEach((l, i) => {
      bom.push([
        i ? "" : odooRef(r),
        i ? "" : `[${r.code}] ${r.name}`,
        i ? "" : r4(r.yieldQty),
        l.code || l.name ? `${l.code ? `[${l.code}] ` : ""}${l.name}` : "",
        l.qty === "" ? "" : r4(l.qty),
        l.uom || "",
      ]);
    });
  });
  XLSX.utils.book_append_sheet(wb, sheetFrom(XLSX, bom, [30, 48, 10, 52, 12, 12]), "BoM (Odoo)");

  /* 2) Summary */
  const sum = [["Code", "Product", "Batch", "Unit", "Ingredients", "Levels", "Total weight in (kg)", "Cooking yield %", "Kitchen", "Chef", "Date", "Status", "Approved by", "Approved at", "Not in catalog", "Issues", "Last change", "By"]];
  list.forEach((r) => {
    const a = analyse(r, 1);
    const iss = issuesOf ? issuesOf(r).filter((i) => i.level !== "info") : [];
    sum.push([
      r.code, r.name, r4(r.yieldQty), r.uom, r.lines.length, depthOf(r, index), r4(a.totalKg), r1(a.processYield),
      r.kitchen || "", r.chef || "", r.date || "", r.status === "approved" ? "Approved" : "Draft",
      r.approvedBy || "", r.approvedAt ? new Date(r.approvedAt).toLocaleString("en-GB") : "",
      gapsOf ? gapsOf(r).join(", ") : "", iss.map((i) => i.id).join(", "),
      r.at ? new Date(r.at).toLocaleString("en-GB") : "", r.by || "",
    ]);
  });
  XLSX.utils.book_append_sheet(wb, sheetFrom(XLSX, sum, [12, 44, 9, 7, 11, 7, 14, 12, 9, 12, 12, 10, 16, 18, 24, 22, 18, 14]), "Summary");

  /* 3) Each recipe opened to raw materials, for ONE batch */
  const raw = [["Recipe code", "Recipe", "Batch", "Unit", "Raw code", "Raw material", "Qty", "Raw unit", "% of mix", "Through sub-recipe"]];
  list.forEach((r) => {
    explode(r, index, 1).lines.forEach((l) => {
      raw.push([r.code, r.name, r4(r.yieldQty), r.uom, l.code, l.name, r4(l.qty), l.uom, r1(l.pctMix), l.via.join(", ")]);
    });
  });
  XLSX.utils.book_append_sheet(wb, sheetFrom(XLSX, raw, [12, 40, 8, 6, 12, 44, 10, 8, 9, 22]), "Raw materials");

  /* 4) Raw material → where it is used */
  const use = new Map();
  list.forEach((r) => explode(r, index, 1).lines.forEach((l) => {
    const k = l.code || l.name;
    const e = use.get(k) || { code: l.code, name: l.name, uom: l.uom, recipes: [] };
    e.recipes.push(r.code);
    use.set(k, e);
  }));
  const tot = [["Raw code", "Raw material", "Unit", "Used in (recipes)", "Recipe codes"]];
  [...use.values()].sort((a, b) => b.recipes.length - a.recipes.length || a.name.localeCompare(b.name))
    .forEach((e) => tot.push([e.code, e.name, e.uom, e.recipes.length, e.recipes.join(", ")]));
  XLSX.utils.book_append_sheet(wb, sheetFrom(XLSX, tot, [12, 46, 8, 16, 60]), "Raw usage");

  XLSX.writeFile(wb, `Kitchen Recipes ${stamp()}.xlsx`);
}

export function exportRecipesCsv(rows, headers) {
  const esc = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  download(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }), `Kitchen Recipes ${stamp()}.csv`);
}

export function exportRecipesJson(list) {
  const body = { kind: "kitchen_recipes_backup", version: 1, exportedAt: new Date().toISOString(), count: list.length, recipes: list };
  download(new Blob([JSON.stringify(body, null, 2)], { type: "application/json" }), `Kitchen Recipes backup ${stamp()}.json`);
}

/** A JSON backup back into recipes (the import preview decides what changes). */
export async function parseRecipesJson(file) {
  const text = await file.text();
  let j;
  try { j = JSON.parse(text); } catch { return { recipes: [], errors: ["The file is not valid JSON."] }; }
  const arr = Array.isArray(j) ? j : Array.isArray(j?.recipes) ? j.recipes : null;
  if (!arr) return { recipes: [], errors: ["No recipes found in this file."] };
  const recipes = arr.map(normalizeRecipe).filter(Boolean);
  const errors = arr.length !== recipes.length ? [`${arr.length - recipes.length} entries skipped (no code or name).`] : [];
  return { recipes, errors };
}

/** One recipe for a chosen final weight — what the cook works from. */
export async function exportRecipeSheet(recipe, index, target) {
  const XLSX = await import("xlsx");
  const f = factorFor(recipe, target);
  const a = analyse(recipe, f);
  const ex = explode(recipe, index, f);
  const head = [
    ["Kitchen recipe — production sheet"],
    ["Product", `[${recipe.code}] ${recipe.name}`],
    ["Base batch", `${r4(recipe.yieldQty)} ${recipe.uom}`],
    ["This batch", `${r4(toNum(target) || recipe.yieldQty)} ${recipe.uom}`, "Factor", r4(f)],
    ["Source", recipe.ref || ""],
    ["Status", recipe.status === "approved" ? `Approved — ${recipe.approvedBy || ""}` : "Draft"],
    ["Printed", new Date().toLocaleString("en-GB")],
    [],
  ];
  const lvl = [["#", "Code", "Ingredient", "Unit", "Recipe qty", "% of mix", "For this batch"]];
  a.lines.forEach((l, i) => lvl.push([i + 1, l.code, l.name, l.uom, r4(l.qty), r1(l.pctMix), r4(l.scaled)]));
  lvl.push(["", "", "Total weight in (kg)", "KG", r4(a.totalKg), 100, r4(a.scaledKg)]);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([...head, ...lvl]);
  ws["!cols"] = [{ wch: 18 }, { wch: 14 }, { wch: 46 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, ws, "Ingredients");
  const rw = [["#", "Code", "Raw material", "Unit", "For this batch", "% of mix", "Through"]];
  ex.lines.forEach((l, i) => rw.push([i + 1, l.code, l.name, l.uom, r4(l.qty), r1(l.pctMix), l.via.join(", ")]));
  XLSX.utils.book_append_sheet(wb, sheetFrom(XLSX, rw, [5, 12, 46, 8, 14, 10, 22]), "Raw materials");
  XLSX.writeFile(wb, `${safe(recipe.name)} — ${r4(toNum(target) || recipe.yieldQty)} ${recipe.uom}.xlsx`);
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
