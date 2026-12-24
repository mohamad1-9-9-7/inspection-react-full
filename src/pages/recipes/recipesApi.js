// src/pages/recipes/recipesApi.js
//
// 🍲 Kitchen recipes (BOMs) — one finished product made from many raw
// materials (the opposite of the butcher's cutting BOMs in /mrp, where one
// carcass gives many cuts).
//
// One config record on the server holds every recipe:
//   type = kitchen_recipes , payload.reportDate = "recipes"
//   payload.recipes = [{
//     id, code, name, uom,            // the finished product (our item code)
//     yieldQty,                       // what one batch gives, in `uom`
//     ref, kitchen, chef, date,       // where it came from (Odoo "Reference")
//     lines: [{ code, name, uom, qty }],
//     notes, by, at }]
// A line whose code is itself a recipe is a sub-recipe (Fattoush plate →
// Fattoush KG → vegetables): explode() walks that tree down to raw materials.
// Saving re-reads the record and changes only the recipes it was given, so two
// people editing different recipes never overwrite each other.

import API_BASE from "../../config/api";

export const RECIPES_TYPE = "kitchen_recipes";
const KEY = "recipes";
const CACHE = "kitchen_recipes_cache_v1";
export const RECIPES_EVENT = "kitchen_recipes_changed";

/* ───────────────────────── numbers & units ───────────────────────── */

export const toNum = (v) => {
  if (v === "" || v == null) return 0;
  const n = Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
};
const round = (n, d = 3) => {
  const p = 10 ** d;
  return Math.round((Number(n) || 0) * p) / p;
};
export const fmtQty = (n, d = 3) =>
  (Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: d });
export const fmtPct = (n) => `${(Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;

/* One spelling per unit, whatever the catalog or the product name used. */
const UNIT_ALIASES = {
  KG: "KG", KGS: "KG", KILO: "KG",
  G: "G", GM: "G", GMS: "G", GR: "G", GRM: "G", GRMS: "G", GRAM: "G", GRAMS: "G",
  L: "L", LT: "L", LTR: "L", LTRS: "L", LITRE: "L", LITER: "L", LITRES: "L",
  ML: "ML",
  PC: "PC", PCS: "PC", PIECE: "PC", PIECES: "PC",
  PLATE: "PLATE", PLATES: "PLATE",
  BOX: "BOX", PACK: "PACK", PKT: "PACK", CUP: "PC",
};
export const normUnit = (u) => UNIT_ALIASES[String(u || "").trim().toUpperCase()] || String(u || "").trim().toUpperCase();

/* What the product name says its unit is: "… - KG", "…_LTR", "… _PC". */
export function unitFromName(name) {
  const m = String(name || "").trim().match(/[\s_\-–]+(KGS?|LTRS?|LITRE|PIECES?|PCS?|PLATES?|KG)\s*$/i);
  return m ? normUnit(m[1]) : "";
}

/* Units that weigh: kg, litres (≈ 1 kg) and grams. */
const KG_PER = { KG: 1, L: 1, G: 0.001, ML: 0.001 };
export const isWeightUnit = (u) => normUnit(u) in KG_PER;

/* A counted pack whose name carries its weight ("NUTMEG GROUND - 90 gm",
   "Corn Oil - 1.8 ltr") — the weight of ONE pack in kg, else 0. */
export function packKg(name) {
  const m = String(name || "").match(/(\d+(?:\.\d+)?)\s*(kg|gms?|grms?|g|ltrs?|litre|l|ml)\b/i);
  if (!m) return 0;
  const per = KG_PER[normUnit(m[2])];
  return per ? toNum(m[1]) * per : 0;
}

/** A line's weight in kg (≈ for litres and counted packs), or null when it doesn't weigh. */
export function lineKg(line) {
  const u = normUnit(line?.uom);
  if (u in KG_PER) return toNum(line.qty) * KG_PER[u];
  if (u === "PC" || u === "PACK") {
    const p = packKg(line?.name);
    if (p) return toNum(line.qty) * p;
  }
  return null;
}

/* ───────────────────────── record I/O ───────────────────────── */

const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE) || "null") || []; } catch { return []; } };
const writeCache = (list) => {
  try { localStorage.setItem(CACHE, JSON.stringify(list)); } catch (err) { console.warn("recipesApi.js: ignored error", err); /* cache only */  }
  try { window.dispatchEvent(new Event(RECIPES_EVENT)); } catch (err) { console.warn("recipesApi.js: ignored error", err); /* non-browser */  }
};

async function readRecord() {
  const res = await fetch(`${API_BASE}/api/reports?type=${encodeURIComponent(RECIPES_TYPE)}&limit=5`, {
    cache: "no-store", headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Recipes read failed (${res.status})`);
  const json = await res.json().catch(() => null);
  const rows = Array.isArray(json) ? json : json?.data || json?.items || [];
  const row = rows.find((r) => String(r?.payload?.reportDate || "") === KEY) || null;
  const list = row?.payload?.recipes;
  return Array.isArray(list) ? list.map(normalizeRecipe).filter(Boolean) : [];
}

async function writeList(list, user) {
  const res = await fetch(`${API_BASE}/api/reports`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ reporter: user || "kitchen-recipes", type: RECIPES_TYPE, payload: { reportDate: KEY, recipes: list } }),
  });
  if (!res.ok) throw new Error((await res.text().catch(() => "")) || `Save failed (${res.status})`);
  writeCache(list);
  return list;
}

/** Every recipe — from the server, or this device's copy when it can't be reached. */
export async function fetchRecipes() {
  try {
    const list = await readRecord();
    writeCache(list);
    return { list, offline: false };
  } catch {
    return { list: readCache(), offline: true };
  }
}
export const cachedRecipes = () => readCache();

const newId = () => `r_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function normalizeLine(raw) {
  const name = String(raw?.name ?? "").trim();
  return {
    code: String(raw?.code ?? "").trim(),
    name,
    uom: normUnit(raw?.uom) || unitFromName(name),
    qty: round(toNum(raw?.qty), 4),
  };
}

export function normalizeRecipe(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = String(raw.name ?? "").trim();
  const code = String(raw.code ?? "").trim();
  if (!name && !code) return null;
  const out = {
    id: String(raw.id || "") || newId(),
    code,
    name,
    uom: normUnit(raw.uom) || unitFromName(name),
    yieldQty: round(toNum(raw.yieldQty), 4),
    lines: (Array.isArray(raw.lines) ? raw.lines : []).map(normalizeLine).filter((l) => l.code || l.name),
  };
  ["ref", "kitchen", "chef", "date", "notes", "by", "at", "approvedBy", "approvedAt", "disabledBy", "disabledAt"].forEach((k) => {
    const v = String(raw[k] ?? "").trim();
    if (v) out[k] = v;
  });
  if (raw.status === "approved") out.status = "approved";
  /* disabled = taken out of use (never deleted): hidden from the list, kept
     for sub-recipe maths, history and the 🚫 Disabled panel */
  if (raw.disabled === true) out.disabled = true;
  else { delete out.disabledBy; delete out.disabledAt; }
  return out;
}

/* ───────────────────────── version history ───────────────────────── */

/* Every save keeps the version it replaced (and a deleted recipe) in a second
   record, newest first, HISTORY_KEEP per recipe:
     type = kitchen_recipes_history , payload.reportDate = "history"
     payload.versions = { "<recipe id>": [{ ...recipe, replacedAt, replacedBy, action }] } */
export const HISTORY_TYPE = "kitchen_recipes_history";
const HISTORY_KEY = "history";
const HISTORY_KEEP = 15;

async function readHistory() {
  const res = await fetch(`${API_BASE}/api/reports?type=${encodeURIComponent(HISTORY_TYPE)}&limit=5`, {
    cache: "no-store", headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`History read failed (${res.status})`);
  const json = await res.json().catch(() => null);
  const rows = Array.isArray(json) ? json : json?.data || json?.items || [];
  const row = rows.find((r) => String(r?.payload?.reportDate || "") === HISTORY_KEY) || null;
  const v = row?.payload?.versions;
  return v && typeof v === "object" ? v : {};
}

async function appendHistory(entries, user) {
  if (!entries.length) return;
  const versions = await readHistory();
  const at = new Date().toISOString();
  entries.forEach(({ recipe, action }) => {
    const list = Array.isArray(versions[recipe.id]) ? versions[recipe.id] : [];
    versions[recipe.id] = [{ ...recipe, replacedAt: at, replacedBy: user || "", action }, ...list].slice(0, HISTORY_KEEP);
  });
  const res = await fetch(`${API_BASE}/api/reports`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ reporter: user || "kitchen-recipes", type: HISTORY_TYPE, payload: { reportDate: HISTORY_KEY, versions } }),
  });
  if (!res.ok) throw new Error(`History save failed (${res.status})`);
}

/** Earlier versions of one recipe, newest first. */
export async function fetchRecipeHistory(id) {
  const v = await readHistory();
  return Array.isArray(v[id]) ? v[id].map((x) => ({ ...normalizeRecipe(x), replacedAt: x.replacedAt, replacedBy: x.replacedBy, action: x.action })) : [];
}

/** Everything that was deleted (last version of each), newest first. */
export async function fetchDeletedRecipes(liveIds) {
  const v = await readHistory();
  const alive = new Set(liveIds);
  return Object.entries(v)
    .filter(([id, list]) => !alive.has(id) && Array.isArray(list) && list[0]?.action === "deleted")
    .map(([, list]) => ({ ...normalizeRecipe(list[0]), replacedAt: list[0].replacedAt, replacedBy: list[0].replacedBy }))
    .sort((a, b) => String(b.replacedAt).localeCompare(String(a.replacedAt)));
}

/** A save that found someone else's newer change on the same recipe. */
export class RecipeConflict extends Error {
  constructor(recipe) {
    super("conflict");
    this.recipe = recipe;
  }
}

/**
 * Saves the recipes given (matched by id, then by code) on top of what the
 * server holds now; `removeIds` are deleted (the page no longer offers that —
 * recipes are disabled instead). A save that does not mention `disabled`
 * keeps the recipe's current state. Returns the full new list.
 */
export async function saveRecipes(changed = [], { user = "", removeIds = [], approval = false, force = false, action = "" } = {}) {
  const live = await readRecord();
  const gone = new Set(removeIds);
  const at = new Date().toISOString();
  const old = [];
  live.filter((r) => gone.has(r.id)).forEach((r) => old.push({ recipe: r, action: "deleted" }));
  let list = live.filter((r) => !gone.has(r.id));
  changed.forEach((raw) => {
    const i = list.findIndex((x) => x.id === raw.id || (raw.code && x.code === raw.code));
    const was = i >= 0 ? list[i] : null;
    /* someone saved this recipe after it was opened here */
    if (!force && was && raw._baseAt !== undefined && (was.at || "") !== (raw._baseAt || "")) throw new RecipeConflict(was);
    const keepOff = was && !("disabled" in raw) && was.disabled
      ? { disabled: true, disabledBy: was.disabledBy, disabledAt: was.disabledAt } : {};
    const r = normalizeRecipe({ ...raw, ...keepOff, by: user || raw.by || "", at });
    if (!r) return;
    /* approval belongs to the content it was given for: a real change
       drops it, an unchanged save keeps it, the approve action sets it */
    if (!approval) {
      if (was && recipeSig(was) === recipeSig(r) && was.status === "approved") {
        r.status = "approved"; r.approvedBy = was.approvedBy; r.approvedAt = was.approvedAt;
      } else { delete r.status; delete r.approvedBy; delete r.approvedAt; }
    }
    if (was) old.push({ recipe: was, action: action || (approval ? "approval" : "edited") });
    if (i >= 0) list[i] = { ...r, id: was.id };
    else list.push(r);
  });
  list = list.sort((a, b) => a.name.localeCompare(b.name));
  const saved = await writeList(list, user);
  /* history is a safety net — a failure there must not undo the save */
  try { await appendHistory(old, user); } catch (err) { console.warn("recipesApi.js: ignored error", err); /* recipe saved; history skipped */  }
  return saved;
}

/* ───────────────────────── tree & maths ───────────────────────── */

export const recipeIndex = (list) => {
  const m = new Map();
  (list || []).forEach((r) => { if (r.code) m.set(r.code.toUpperCase(), r); });
  return m;
};
export const subRecipeOf = (index, code) => (code ? index.get(String(code).toUpperCase()) || null : null);

/** Batch factor: how many times the recipe is made to reach `target` of its product. */
export const factorFor = (recipe, target) => {
  const y = toNum(recipe?.yieldQty);
  const t = toNum(target);
  return y > 0 && t > 0 ? t / y : 1;
};

/**
 * The lines of one level with their share of the mix and per-unit amount:
 *   kg       — weight of the line (null when it is counted, e.g. sleeves)
 *   pctMix   — its share of everything that weighs in the batch
 *   perUnit  — how much of it goes into ONE unit of the product (1 kg / 1 plate)
 *   scaled   — the amount for the chosen batch (factor applied)
 */
export function analyse(recipe, factor = 1) {
  const lines = (recipe?.lines || []).map((l) => ({ ...l, kg: lineKg(l) }));
  const totalKg = lines.reduce((s, l) => s + (l.kg || 0), 0);
  const y = toNum(recipe?.yieldQty);
  const yieldKg = isWeightUnit(recipe?.uom) ? y * KG_PER[normUnit(recipe.uom)] : null;
  return {
    lines: lines.map((l) => ({
      ...l,
      pctMix: l.kg != null && totalKg > 0 ? (l.kg / totalKg) * 100 : null,
      perUnit: y > 0 ? toNum(l.qty) / y : null,
      scaled: toNum(l.qty) * factor,
    })),
    totalKg,
    scaledKg: totalKg * factor,
    yieldKg,
    /* cooking yield: what comes out against what goes in (water and loss make
       it differ from 100%) — only when both sides weigh */
    processYield: yieldKg && totalKg > 0 ? (yieldKg / totalKg) * 100 : null,
  };
}

/**
 * Raw materials only: every sub-recipe is replaced by what it is made of,
 * all the way down, and equal codes are added up. `qty` is for `factor`
 * batches of the top recipe. A loop (A uses B uses A) is stopped and reported.
 */
export function explode(recipe, index, factor = 1) {
  const totals = new Map();
  const loops = [];
  const walk = (rec, mult, path) => {
    (rec.lines || []).forEach((l) => {
      const sub = subRecipeOf(index, l.code);
      const need = toNum(l.qty) * mult;
      if (sub && toNum(sub.yieldQty) > 0) {
        if (path.includes(sub.code)) { loops.push([...path, sub.code].join(" → ")); return; }
        walk(sub, need / toNum(sub.yieldQty), [...path, sub.code]);
        return;
      }
      const k = (l.code || l.name).toUpperCase();
      const cur = totals.get(k) || { code: l.code, name: l.name, uom: l.uom, qty: 0, via: new Set() };
      cur.qty += need;
      if (path.length > 1) cur.via.add(path[path.length - 1]);
      totals.set(k, cur);
    });
  };
  walk(recipe, factor, [recipe.code || recipe.id]);
  const lines = [...totals.values()].map((l) => ({ ...l, via: [...l.via], kg: lineKg(l) }));
  const totalKg = lines.reduce((s, l) => s + (l.kg || 0), 0);
  return {
    lines: lines
      .map((l) => ({ ...l, pctMix: l.kg != null && totalKg > 0 ? (l.kg / totalKg) * 100 : null }))
      .sort((a, b) => (b.kg || 0) - (a.kg || 0) || a.name.localeCompare(b.name)),
    totalKg,
    loops,
  };
}

/** How deep a recipe goes (1 = raw materials only). */
export function depthOf(recipe, index, seen = []) {
  if (seen.includes(recipe.code)) return 1;
  let d = 1;
  (recipe.lines || []).forEach((l) => {
    const sub = subRecipeOf(index, l.code);
    if (sub) d = Math.max(d, 1 + depthOf(sub, index, [...seen, recipe.code]));
  });
  return d;
}

/** Recipes that use `code` as an ingredient. */
export const usedIn = (list, code) => {
  const c = String(code || "").trim().toUpperCase();
  if (!c) return [];
  return (list || []).filter((r) => (r.lines || []).some((l) => String(l.code).toUpperCase() === c));
};

/* ───────────────────────── Excel import (Odoo BoM export) ───────────────────────── */

/* "[97101KG] FATTOUSH SALAD -  KG" → { code, name } */
export function splitCodeName(v) {
  const s = String(v ?? "").trim();
  const m = s.match(/^\[([^\]]+)\]\s*(.*)$/);
  return m ? { code: m[1].trim(), name: m[2].replace(/\s+/g, " ").trim() } : { code: "", name: s.replace(/\s+/g, " ") };
}

/* "WKC - CHEF Oday 12-12-2026" → kitchen WKC · chef Oday · 12/12/2026 */
export function parseRef(v) {
  const s = String(v ?? "").replace(/\s+/g, " ").trim();
  if (!s) return {};
  const dm = s.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  const date = dm ? `${dm[1].padStart(2, "0")}/${dm[2].padStart(2, "0")}/${dm[3]}` : "";
  const rest = (dm ? s.replace(dm[0], "") : s).replace(/[\s\-–]+$/, "").trim();
  const parts = rest.split(/\s+-\s+|\s-\s|\s+–\s+/).map((x) => x.trim()).filter(Boolean);
  const kitchen = parts.length > 1 ? parts[0].toUpperCase() : "";
  const who = (parts.length > 1 ? parts.slice(1).join(" ") : parts[0] || "").replace(/^chef\s*/i, "").replace(/[-–\s]+$/, "").trim();
  const chef = who ? who.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\B\w/g, (c) => c.toLowerCase()) : "";
  const ref = [kitchen, chef && `Chef ${chef}`, date].filter(Boolean).join(" · ");
  return { ref, kitchen, chef, date };
}

const HEAD = {
  ref: ["reference"],
  product: ["product"],
  qty: ["quantity", "product quantity"],
  comp: ["bom lines/component", "component"],
  compQty: ["bom lines/quantity", "component quantity"],
  compUom: ["bom lines/product unit of measure", "bom lines/unit of measure", "component uom"],
  uom: ["unit of measure", "product unit of measure"],
};

/**
 * Reads an Odoo "Bills of Materials" export (one header row, a recipe starts
 * on a row with a Product, following rows add components). `unitOf(code)`
 * gives the catalog unit when known. Returns { recipes, errors }.
 */
export async function parseRecipesWorkbook(file, unitOf = () => "") {
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, blankrows: false, defval: null });
  if (!rows.length) return { recipes: [], errors: ["The sheet is empty."] };
  const head = rows[0].map((h) => String(h ?? "").trim().toLowerCase());
  const col = {};
  Object.entries(HEAD).forEach(([k, names]) => { col[k] = head.findIndex((h) => names.includes(h)); });
  if (col.product < 0 || col.comp < 0 || col.compQty < 0) {
    return { recipes: [], errors: ["Columns not found — expected Product, BoM Lines/Component and BoM Lines/Quantity."] };
  }
  const recipes = [];
  const errors = [];
  let cur = null;
  rows.slice(1).forEach((r, i) => {
    const at = i + 2;
    const prodCell = r[col.product];
    if (prodCell != null && String(prodCell).trim()) {
      const { code, name } = splitCodeName(prodCell);
      const meta = col.ref >= 0 ? parseRef(r[col.ref]) : {};
      cur = {
        code, name,
        uom: normUnit((col.uom >= 0 && r[col.uom]) || unitOf(code)) || unitFromName(name),
        yieldQty: toNum(col.qty >= 0 ? r[col.qty] : 1) || 1,
        lines: [],
        ...meta,
      };
      if (!code) errors.push(`Row ${at}: product "${name}" has no [code].`);
      recipes.push(cur);
    }
    const compCell = r[col.comp];
    if (compCell == null || !String(compCell).trim()) return;
    if (!cur) { errors.push(`Row ${at}: component before any product — skipped.`); return; }
    const { code, name } = splitCodeName(compCell);
    const qty = toNum(r[col.compQty]);
    if (!(qty > 0)) errors.push(`Row ${at}: ${name} has no quantity.`);
    cur.lines.push({
      code, name,
      uom: normUnit((col.compUom >= 0 && r[col.compUom]) || unitOf(code)) || unitFromName(name),
      qty,
    });
  });
  /* The same product twice in one file: the later one wins (Odoo lists the
     newest version last), and the file is flagged so it isn't silent. */
  const byCode = new Map();
  recipes.forEach((rc) => {
    const k = (rc.code || rc.name).toUpperCase();
    if (byCode.has(k)) errors.push(`${rc.code || rc.name} appears twice — the last one is kept.`);
    byCode.set(k, rc);
  });
  return { recipes: [...byCode.values()].map(normalizeRecipe).filter(Boolean), errors };
}

export const recipeSig = (r) => JSON.stringify([
  r.name, r.uom, round(r.yieldQty, 4),
  (r.lines || []).map((l) => [l.code, l.name, l.uom, round(l.qty, 4)]),
]);

/** What an import would do against the current list: add / change / same. */
export function importPlan(incoming, current) {
  const idx = recipeIndex(current);
  return incoming.map((r) => {
    const was = r.code ? idx.get(r.code.toUpperCase()) : (current || []).find((x) => x.name === r.name);
    if (!was) return { kind: "new", recipe: r };
    if (recipeSig(was) === recipeSig(r)) return { kind: "same", recipe: { ...r, id: was.id }, was };
    return { kind: "changed", recipe: { ...r, id: was.id, notes: r.notes || was.notes }, was };
  });
}

/* ───────────────────────── colour groups ───────────────────────── */

/* What kind of ingredient a line is — drives its colour on screen:
   sub = another recipe · pack = packaging · spice = spices & seasoning ·
   oil = oils, ghee & fats · liquid = milk, stock, sauces · raw = food. */
const PACK_RX = /container|sleeve|\bbox\b|\bbag\b|\blid\b|foil|wrap|tray|cup holder|packaging|label/i;
const SPICE_RX = /spice|powder|pepper|\bsalt\b|cumin|cardamom|cinnamon|clove|anise|bay lea|paprika|turmeric|seed|chill?i|nutmeg|coloring|colouring|masala|stock cube|sugar|thyme|oregano|sumac|za.?atar|ginger/i;
const OIL_RX = /\boil\b|ghee|butter|margarine/i;
const LIQ_RX = /milk|cream|\bwater\b(?!\s*(?:grass|cress))|vinegar|juice|sauce|stock|laban|yogurt|yoghurt|tahin/i;
export function lineKind(line, index) {
  if (index && subRecipeOf(index, line?.code)) return "sub";
  const code = String(line?.code || "");
  const name = String(line?.name || "");
  if (/^61/.test(code) || PACK_RX.test(name)) return "pack";
  if (SPICE_RX.test(name)) return "spice";
  if (OIL_RX.test(name)) return "oil";
  if (LIQ_RX.test(name)) return "liquid";
  return "raw";
}
export const KINDS = ["raw", "liquid", "oil", "spice", "pack", "sub"];
