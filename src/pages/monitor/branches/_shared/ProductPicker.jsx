// src/pages/monitor/branches/_shared/ProductPicker.jsx
//
// Shared product catalog + searchable dropdown.
// Source of products is the SAME as the Returns register:
//   - /public/data/items.json   (array of { item_code, description })
//   - localStorage "returns_custom_items_v1" (custom items added via Returns)
//
// The picker only lets the user SELECT an existing catalog item — free text
// that does not match a catalog entry is discarded on blur. This guarantees
// the product name always comes from the shared catalog.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePopupPlace } from "./floatingPopup";
import { cachedProductMedia, fetchProductMedia, MEDIA_EVENT } from "../../../../utils/productMedia";

export const CUSTOM_ITEMS_KEY = "returns_custom_items_v1";
// Fired when the editable catalog layer changes, so open dropdowns refresh live.
export const CATALOG_EVENT = "product_catalog_changed";
export const PRODUCT_CATALOG_SCOPE = "returns_items";

const API_ROOT_DEFAULT = "https://inspection-server-4nvj.onrender.com";
let apiFromVite;
try {
  apiFromVite =
    import.meta.env &&
    (import.meta.env.VITE_API_URL || import.meta.env.RENDER_EXTERNAL_URL);
} catch {
  apiFromVite = undefined;
}
const apiFromCRA = typeof process !== "undefined" ? process.env?.REACT_APP_API_URL : undefined;
const API_BASE = String(apiFromVite || apiFromCRA || API_ROOT_DEFAULT).replace(/\/$/, "");

/* Normalize for matching (same rules as Returns) */
export function normalizeCode(v) {
  return String(v ?? "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "")
    .replace(/[-_()/\\]/g, "");
}

/* ===== Editable custom-catalog layer (localStorage) ===== */
export function loadCustomItems() {
  try {
    const raw = localStorage.getItem(CUSTOM_ITEMS_KEY);
    const j = raw ? JSON.parse(raw) : [];
    return Array.isArray(j) ? j : [];
  } catch {
    return [];
  }
}

export function saveCustomItems(arr) {
  const list = Array.isArray(arr) ? arr : [];
  try { localStorage.setItem(CUSTOM_ITEMS_KEY, JSON.stringify(list)); } catch (err) { console.warn("ProductPicker.jsx: ignored error", err); /* ignore */  }
  try { window.dispatchEvent(new CustomEvent(CATALOG_EVENT)); } catch (err) { console.warn("ProductPicker.jsx: ignored error", err); /* ignore */  }
}

/* ===== Base catalog loader (/public/data/items.json) ===== */
export async function fetchBaseItems() {
  const tryUrl = async (url) => {
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        if (Array.isArray(j)) return j;
      }
    } catch (err) { console.warn("ProductPicker.jsx: ignored error", err);
      /* ignore */
     }
    return null;
  };
  let base = await tryUrl("/data/items.json");
  if (!base) {
    const pub = ((typeof process !== "undefined" && process.env?.PUBLIC_URL) || "").replace(/\/$/, "");
    base = await tryUrl(`${pub}/data/items.json`);
  }
  return base || [];
}

function normalizeCatalogItem(it) {
  const code = String(it?.item_code ?? it?.itemCode ?? it?.code ?? "").trim();
  const name = String(it?.description ?? it?.productName ?? it?.name ?? "").trim();
  if (!code || !name) return null;
  return { item_code: code, description: name };
}

export async function fetchServerItems() {
  try {
    const url = `${API_BASE}/api/catalog/products?scope=${encodeURIComponent(PRODUCT_CATALOG_SCOPE)}&limit=10000`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json().catch(() => ({}));
    const list = Array.isArray(json)
      ? json
      : Array.isArray(json?.items)
        ? json.items
        : [];
    return list.map(normalizeCatalogItem).filter(Boolean);
  } catch {
    return null;
  }
}

/* ===== Shared server-catalog cache =====
   Every coded cell on a sheet mounts its own catalog hook, and each used to
   read the server list once, on mount, and never again. A branch tablet keeps
   the same page open all day, so a product added in the Products Catalog
   after it opened stayed "No match in catalog" there until someone reloaded.
   Now one cache is shared by every hook on the page and is re-read when the
   tab comes back into view, and when someone types a code nobody knows. */
let serverCache = null;
let serverAt = 0;
let serverInflight = null;
const serverSubs = new Set();

export function refreshServerItems({ maxAgeMs = 0 } = {}) {
  if (serverInflight) return serverInflight;
  if (serverCache && Date.now() - serverAt < maxAgeMs) return Promise.resolve(serverCache);
  serverInflight = fetchServerItems().then((list) => {
    serverInflight = null;
    if (Array.isArray(list)) {
      serverCache = list;
      serverAt = Date.now();
      serverSubs.forEach((fn) => { try { fn(list); } catch (err) { console.warn("ProductPicker.jsx: ignored error", err); /* ignore */  } });
    }
    return serverCache;
  });
  return serverInflight;
}

let baseOnce = null;

export async function saveServerItem(item, oldCode = "") {
  const normalized = normalizeCatalogItem(item);
  if (!normalized) throw new Error("code & name required");

  const targetCode = String(oldCode || "").trim();
  const url = targetCode
    ? `${API_BASE}/api/catalog/products/${encodeURIComponent(targetCode)}`
    : `${API_BASE}/api/catalog/products`;

  const res = await fetch(url, {
    method: targetCode ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      scope: PRODUCT_CATALOG_SCOPE,
      item: normalized,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) {
    throw new Error(json?.message || json?.error || `Catalog save failed: ${res.status}`);
  }
  return normalizeCatalogItem(json?.item) || normalized;
}

export async function deleteServerItem(code) {
  const c = String(code || "").trim();
  if (!c) throw new Error("code required");
  const res = await fetch(
    `${API_BASE}/api/catalog/products/${encodeURIComponent(c)}?scope=${encodeURIComponent(PRODUCT_CATALOG_SCOPE)}`,
    { method: "DELETE" }
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) {
    throw new Error(json?.message || json?.error || `Catalog delete failed: ${res.status}`);
  }
  return json;
}

/* ===== Shared catalog loader (items.json + custom items) ===== */
/* Products stopped in the Products Catalog (product_media … active:false):
   they stay in allItems — old records still show their names — but are left
   out of pickItems, the list a dropdown offers. One read per page load. */
let mediaOnce = null;
const stoppedCodes = (map) => new Set(
  Object.entries(map || {}).filter(([, v]) => v && v.active === false).map(([c]) => normalizeCode(c))
);

export function useProductCatalog() {
  const [stopped, setStopped] = useState(() => stoppedCodes(cachedProductMedia()));
  useEffect(() => {
    let alive = true;
    if (!mediaOnce) mediaOnce = fetchProductMedia();
    mediaOnce.then((m) => { if (alive) setStopped(stoppedCodes(m)); });
    const onChange = () => setStopped(stoppedCodes(cachedProductMedia()));
    window.addEventListener(MEDIA_EVENT, onChange);
    return () => { alive = false; window.removeEventListener(MEDIA_EVENT, onChange); };
  }, []);
  const [itemsAll, setItemsAll] = useState([]);
  const [serverItems, setServerItems] = useState(() => serverCache || []);
  const [customItems, setCustomItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    serverSubs.add(setServerItems);
    (async () => {
      setLoading(true);
      if (!baseOnce) baseOnce = fetchBaseItems();
      // A list read in the last minute is reused (40 cells → one request).
      const [base] = await Promise.all([baseOnce, refreshServerItems({ maxAgeMs: 60000 })]);
      if (!cancelled) {
        setItemsAll(base);
        if (serverCache) setServerItems(serverCache);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      serverSubs.delete(setServerItems);
    };
  }, []);

  // Custom layer: read on mount + refresh live when edited (same tab or other tabs)
  useEffect(() => {
    const read = () => setCustomItems(loadCustomItems());
    read();
    const onStorage = (e) => { if (!e || e.key === CUSTOM_ITEMS_KEY) read(); };
    const onCatalogChange = () => {
      read();
      refreshServerItems();
    };
    // Back on a page left open for hours: pick up products added meanwhile.
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshServerItems({ maxAgeMs: 60000 });
    };
    window.addEventListener(CATALOG_EVENT, onCatalogChange);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(CATALOG_EVENT, onCatalogChange);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const allItems = useMemo(() => {
    const map = new Map();
    /* A later layer wins on code and name, but only fills origin / category /
       uom when it actually carries one: the server catalog stores just a code
       and a name, so overriding an items.json row with it used to erase the
       origin tag and the unit. */
    const entry = (r, prev) => ({
      item_code: r.item_code,
      description: r.description,
      origin: r.origin || prev?.origin || "",
      category: r.category || prev?.category || "",
      uom: r.uom || prev?.uom || "",
    });
    const norm = (it) => {
      const code = String(it?.item_code ?? it?.itemCode ?? "").trim();
      const name = String(it?.description ?? it?.productName ?? it?.name ?? "").trim();
      if (!name) return null;
      const key = normalizeCode(code) || normalizeCode(name);
      return key
        ? {
            key,
            item_code: code,
            description: name,
            origin: String(it?.origin ?? "").trim(),
            category: String(it?.category ?? "").trim(),
            uom: String(it?.uom ?? "").trim(),
          }
        : null;
    };
    // Base first (keep first occurrence), then custom entries override by code.
    (Array.isArray(itemsAll) ? itemsAll : []).forEach((it) => {
      const r = norm(it);
      if (r && !map.has(r.key)) map.set(r.key, entry(r));
    });
    (Array.isArray(customItems) ? customItems : []).forEach((it) => {
      const r = norm(it);
      if (r) map.set(r.key, entry(r, map.get(r.key)));
    });
    (Array.isArray(serverItems) ? serverItems : []).forEach((it) => {
      const r = norm(it);
      if (r) map.set(r.key, entry(r, map.get(r.key)));
    });
    return Array.from(map.values());
  }, [itemsAll, customItems, serverItems]);

  const pickItems = useMemo(
    () => (stopped.size ? allItems.filter((it) => !stopped.has(normalizeCode(it.item_code))) : allItems),
    [allItems, stopped]
  );

  return { allItems, pickItems, loading };
}

/* ===== Searchable, catalog-restricted product dropdown ===== */
export default function ProductPicker({
  value = "",
  itemCode = "",
  onPick,
  placeholder = "Search code or product…",
  disabled = false,
  accent = "#2563eb",
  inputStyle = {},
  maxResults = 30,
}) {
  const { pickItems: allItems, loading } = useProductCatalog();
  const boxRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState(0);

  const display = editing ? query : value || "";

  const results = useMemo(() => {
    if (!editing) return [];
    const qn = normalizeCode(query);
    const qLower = String(query).toLowerCase().trim();
    if (!qn && !qLower) return allItems.slice(0, maxResults);
    return allItems
      .filter((it) => {
        const c = normalizeCode(it.item_code);
        const n = String(it.description || "").toLowerCase();
        return (qn && c.includes(qn)) || (qLower && n.includes(qLower));
      })
      .slice(0, maxResults);
  }, [allItems, editing, query, maxResults]);

  useEffect(() => {
    const onDoc = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target) && !popRef.current?.contains(e.target)) {
        setOpen(false);
        setEditing(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const popRef = useRef(null); // the list lives in a portal on <body>
  const place = usePopupPlace(open && editing, boxRef, 260);

  const commit = (it) => {
    if (typeof onPick === "function") {
      onPick({ item_code: it.item_code || "", description: it.description || "" });
    }
    setOpen(false);
    setEditing(false);
    setQuery("");
  };

  const baseInput = {
    width: "100%",
    padding: "7px 9px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    background: "#fff",
    color: "#0f172a",
    fontWeight: 700,
    boxSizing: "border-box",
    ...inputStyle,
  };

  return (
    <div ref={boxRef} style={{ position: "relative", width: "100%" }}>
      <input
        type="text"
        disabled={disabled}
        value={display}
        placeholder={placeholder}
        title={itemCode ? `Item code: ${itemCode}` : undefined}
        onFocus={() => {
          setEditing(true);
          setQuery(value || "");
          setSel(0);
          setOpen(true);
        }}
        onChange={(e) => {
          setEditing(true);
          setQuery(e.target.value);
          setSel(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setSel((s) => Math.min(s + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSel((s) => Math.max(s - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (results[sel]) commit(results[sel]);
          } else if (e.key === "Escape") {
            setOpen(false);
            setEditing(false);
            setQuery("");
          }
        }}
        onBlur={() => {
          // Enforce list-only selection: discard typed text that was not picked.
          setTimeout(() => {
            setEditing(false);
            setQuery("");
            setOpen(false);
          }, 150);
        }}
        style={baseInput}
      />

      {open && editing && place && createPortal(
        <div
          ref={popRef}
          style={{
            position: "fixed",
            ...place,
            width: "max-content",
            maxWidth: 420,
            background: "#fff",
            border: "1px solid #e2e8f0",
            borderRadius: 10,
            boxShadow: "0 10px 24px rgba(15,23,42,.12)",
            zIndex: 10050,
            overflowY: "auto",
          }}
        >
          {loading ? (
            <div style={{ padding: "10px 12px", color: "#94a3b8", fontWeight: 700 }}>Loading catalog…</div>
          ) : results.length === 0 ? (
            <div style={{ padding: "10px 12px", color: "#94a3b8", fontWeight: 700 }}>No match in catalog</div>
          ) : (
            results.map((it, k) => (
              <div
                key={`${it.item_code}-${k}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commit(it)}
                style={{
                  padding: "8px 10px",
                  cursor: "pointer",
                  display: "flex",
                  gap: 8,
                  alignItems: "baseline",
                  background: k === sel ? "#eef2ff" : "transparent",
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                <span style={{ fontWeight: 800, color: accent, minWidth: 52 }}>{it.item_code || "—"}</span>
                <span style={{ color: "#334155", fontSize: ".9rem" }}>{it.description}</span>
              </div>
            ))
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
