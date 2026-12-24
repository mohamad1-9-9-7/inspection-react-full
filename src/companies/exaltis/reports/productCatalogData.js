// src/companies/exaltis/reports/productCatalogData.js
//
// The confectionery company's own product catalogue: the products it makes or
// buys, with code, category, storage, shelf life and allergens. Other reports
// read it: production batches, baking & cooking, returns and stock count
// suggest its product names, and production fills a batch's allergens from it
// (through useMatrixProducts, which reads this catalogue first).
//
// Storage: one config record on the server, like sweetsStaff.js
//   type = sweets_product_catalog , payload.reportDate = "config"
// PUT /api/reports upserts on (company, type, reportDate) → one catalogue per
// company. localStorage is a first-paint cache only, keyed per company.
//
// Allergen cells use the same shape as the Allergen Matrix (allergenMatrixData.js):
// cells[key] = "C" (contains) | "M" (may contain) | "" (free).

import API_BASE from "../../../config/api";
import { companyScopedKey } from "./sweetsRecord";

export const PRODUCT_CATALOG_TYPE = "sweets_product_catalog";
const CATALOG_KEY = "config";
const CATALOG_EVENT = "sweets_product_catalog_changed";

export const CATALOG_CATEGORIES = ["Finished product", "Semi-finished", "Raw material", "Packaging"];
export const CATALOG_STORAGE = ["Dry", "Chilled", "Frozen"];
export const CATALOG_UNITS = ["pcs", "kg", "g", "L", "box", "tray", "carton"];

const cacheKey = () => companyScopedKey("sweets_product_catalog_cache_v1");

export const blankCatalogProduct = () => ({
  id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  name: "",
  code: "",
  category: "Finished product",
  unit: "pcs",
  storage: "Dry",
  shelfLifeDays: "",
  nutTypes: "",
  cells: {},
  notes: "",
  active: true,
});

/* ───────── normalisation ───────── */

function normalizeProduct(raw) {
  if (!raw) return null;
  const name = String(raw.name ?? "").trim();
  if (!name) return null;
  const days = Number(raw.shelfLifeDays);
  return {
    id: String(raw.id || `c${name.replace(/\W+/g, "").toLowerCase()}`),
    name,
    code: String(raw.code ?? "").trim(),
    category: CATALOG_CATEGORIES.includes(raw.category) ? raw.category : CATALOG_CATEGORIES[0],
    unit: CATALOG_UNITS.includes(raw.unit) ? raw.unit : "pcs",
    storage: CATALOG_STORAGE.includes(raw.storage) ? raw.storage : "Dry",
    shelfLifeDays: Number.isFinite(days) && days > 0 ? Math.round(days) : "",
    nutTypes: String(raw.nutTypes ?? "").trim(),
    cells: raw.cells && typeof raw.cells === "object" ? raw.cells : {},
    notes: String(raw.notes ?? "").trim(),
    active: raw.active !== false,
  };
}

const sortByName = (list) =>
  [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

export const cleanCatalog = (list) =>
  sortByName((Array.isArray(list) ? list : []).map(normalizeProduct).filter(Boolean));

/* ───────── cache (first paint only) ───────── */

export function loadCatalogCache() {
  try { return cleanCatalog(JSON.parse(localStorage.getItem(cacheKey()) || "[]")); } catch { return []; }
}
function saveCatalogCache(list) {
  try { localStorage.setItem(cacheKey(), JSON.stringify(list)); } catch (err) { console.warn("productCatalogData.js: ignored error", err); /* optional */  }
  try { window.dispatchEvent(new CustomEvent(CATALOG_EVENT)); } catch (err) { console.warn("productCatalogData.js: ignored error", err); /* ignore */  }
}

/* ───────── server ───────── */

/** The catalogue, or throws when the server cannot be reached. */
export async function fetchProductCatalog(signal) {
  const res = await fetch(
    `${API_BASE}/api/reports?type=${PRODUCT_CATALOG_TYPE}&reportDate=${CATALOG_KEY}`,
    { cache: "no-store", signal, headers: { Accept: "application/json" } }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json().catch(() => null);
  const rows = Array.isArray(json) ? json : json?.data || [];
  const row = rows.find((r) => String(r?.payload?.reportDate || "") === CATALOG_KEY) || null;
  const list = cleanCatalog(row?.payload?.products);
  saveCatalogCache(list);
  return list;
}

/** Writes the whole catalogue back (one row per company). */
export async function saveProductCatalog(list, user = "") {
  const products = cleanCatalog(list);
  const res = await fetch(`${API_BASE}/api/reports`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      reporter: "sweets",
      type: PRODUCT_CATALOG_TYPE,
      payload: { reportDate: CATALOG_KEY, products, updatedAt: new Date().toISOString(), updatedBy: user },
    }),
  });
  if (!res.ok) throw new Error(`Save failed (HTTP ${res.status})`);
  saveCatalogCache(products);
  return products;
}

/* ───────── pure list operations ───────── */

/** Adds or replaces one product (matched by id). Names must stay unique. */
export function upsertCatalogProduct(list, entry) {
  const rec = normalizeProduct(entry);
  if (!rec) throw new Error("Product name is required.");
  const key = rec.name.toLowerCase();
  const clash = (list || []).some((p) => p.id !== rec.id && p.name.trim().toLowerCase() === key);
  if (clash) throw new Error(`"${rec.name}" is already in the catalogue.`);
  const rest = (list || []).filter((p) => p.id !== rec.id);
  return sortByName([...rest, rec]);
}

export const removeCatalogProduct = (list, id) => (list || []).filter((p) => p.id !== id);
