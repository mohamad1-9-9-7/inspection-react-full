// src/companies/exaltis/reports/ProductCatalog.jsx
// The Products card: Add (manage the catalogue) and View (browse it).
// The catalogue is one company-wide list (productCatalogData.js). Production,
// baking, cooling, returns and stock count suggest its names, and production
// fills a batch's allergens from it.

import React, { useEffect, useMemo, useState } from "react";
import { Bi, bi } from "./bilingual";
import {
  blankCatalogProduct, cleanCatalog, fetchProductCatalog, loadCatalogCache,
  saveProductCatalog, upsertCatalogProduct, removeCatalogProduct,
  CATALOG_CATEGORIES, CATALOG_STORAGE, CATALOG_UNITS,
} from "./productCatalogData";
import { ALLERGEN_COLS, labelStatement } from "./allergenMatrixData";

const ACCENT = "#0f766e";
const S = {
  wrap: { maxWidth: 1100, margin: "0 auto", padding: "8px 4px", color: "#0f172a", fontFamily: "inherit" },
  bar: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: "10px 0" },
  card: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: 14, marginBottom: 14 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 },
  label: { display: "grid", gap: 4, fontSize: 13, fontWeight: 700 },
  input: { padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1", fontSize: 14, minHeight: 36 },
  btn: (bg = ACCENT, fg = "#fff") => ({ minHeight: 36, padding: "0 14px", borderRadius: 9, border: "none", background: bg, color: fg, fontWeight: 800, cursor: "pointer" }),
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { textAlign: "start", padding: "8px 6px", borderBottom: "2px solid #cbd5e1", background: "#f8fafc", fontWeight: 800 },
  td: { padding: "8px 6px", borderBottom: "1px solid #e2e8f0", verticalAlign: "top" },
  msgOk: { color: "#166534", fontWeight: 700 },
  msgErr: { color: "#b91c1c", fontWeight: 700 },
};

/* Loads the catalogue (cache first, then the server). */
function useCatalog() {
  const [products, setProducts] = useState(loadCatalogCache);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const ctl = new AbortController();
    fetchProductCatalog(ctl.signal)
      .then((list) => { if (!ctl.signal.aborted) setProducts(list); })
      .catch(() => { if (!ctl.signal.aborted) setError("Could not reach the server — showing the last saved copy."); })
      .finally(() => { if (!ctl.signal.aborted) setLoading(false); });
    return () => ctl.abort();
  }, []);
  return { products, setProducts, loading, error };
}

/* ───────────────────────────── Add (manage) ───────────────────────────── */
export function ProductCatalogInput() {
  const { products, setProducts, loading, error } = useCatalog();
  const [draft, setDraft] = useState(blankCatalogProduct);
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const setCell = (key, v) => setDraft((d) => ({ ...d, cells: { ...d.cells, [key]: v || undefined } }));

  const resetDraft = () => { setDraft(blankCatalogProduct()); setEditing(false); setMsg(null); };

  const addOrUpdate = () => {
    try {
      setProducts((list) => upsertCatalogProduct(list, draft));
      setDirty(true);
      setMsg({ ok: true, text: editing ? "Updated — press Save catalogue to keep it." : "Added — press Save catalogue to keep it." });
      resetDraft();
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    }
  };

  const edit = (p) => { setDraft({ ...p, cells: { ...p.cells } }); setEditing(true); setMsg(null); window.scrollTo?.({ top: 0, behavior: "smooth" }); };
  const remove = (p) => {
    if (!window.confirm(`Remove "${p.name}" from the catalogue?`)) return;
    setProducts((list) => removeCatalogProduct(list, p.id));
    setDirty(true);
    setMsg({ ok: true, text: "Removed — press Save catalogue to keep it." });
  };

  const save = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const user = (() => { try { return JSON.parse(localStorage.getItem("currentUser") || "{}").displayName || ""; } catch { return ""; } })();
      const saved = await saveProductCatalog(products, user);
      setProducts(saved);
      setDirty(false);
      setMsg({ ok: true, text: "Catalogue saved." });
    } catch (e) {
      setMsg({ ok: false, text: `Not saved: ${e.message}` });
    } finally {
      setSaving(false);
    }
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => !q || [p.name, p.code, p.category].some((v) => String(v || "").toLowerCase().includes(q)));
  }, [products, query]);

  return (
    <div style={S.wrap}>
      <h2 style={{ margin: "6px 0 2px", fontSize: 22 }}><Bi en="Products Catalogue" /></h2>
      <p style={{ margin: "0 0 10px", color: "#475569", fontSize: 14 }}>
        <Bi en="Add the products you make or buy. Production, baking, returns and stock count suggest these names." />
      </p>

      <div style={S.card}>
        <h3 style={{ margin: "0 0 10px", fontSize: 16 }}>
          {editing ? <Bi en="Edit product" /> : <Bi en="New product" />}
        </h3>
        <div style={S.grid}>
          <label style={S.label}><Bi en="Product name *" />
            <input style={S.input} value={draft.name} onChange={(e) => set("name", e.target.value)} />
          </label>
          <label style={S.label}><Bi en="Code" />
            <input style={S.input} value={draft.code} onChange={(e) => set("code", e.target.value)} />
          </label>
          <label style={S.label}><Bi en="Category" />
            <select style={S.input} value={draft.category} onChange={(e) => set("category", e.target.value)}>
              {CATALOG_CATEGORIES.map((o) => <option key={o} value={o}>{bi(o)}</option>)}
            </select>
          </label>
          <label style={S.label}><Bi en="Unit" />
            <select style={S.input} value={draft.unit} onChange={(e) => set("unit", e.target.value)}>
              {CATALOG_UNITS.map((o) => <option key={o} value={o}>{bi(o)}</option>)}
            </select>
          </label>
          <label style={S.label}><Bi en="Storage" />
            <select style={S.input} value={draft.storage} onChange={(e) => set("storage", e.target.value)}>
              {CATALOG_STORAGE.map((o) => <option key={o} value={o}>{bi(o)}</option>)}
            </select>
          </label>
          <label style={S.label}><Bi en="Shelf life (days)" />
            <input style={S.input} type="number" min="1" value={draft.shelfLifeDays} onChange={(e) => set("shelfLifeDays", e.target.value)} />
          </label>
          <label style={S.label}><Bi en="Nut type (if nuts)" />
            <input style={S.input} value={draft.nutTypes} onChange={(e) => set("nutTypes", e.target.value)} placeholder="Almond, Walnut…" />
          </label>
          <label style={S.label}><Bi en="Notes" />
            <input style={S.input} value={draft.notes} onChange={(e) => set("notes", e.target.value)} />
          </label>
        </div>

        <h4 style={{ margin: "14px 0 6px", fontSize: 14 }}><Bi en="Allergens" /> <span style={{ fontWeight: 500, color: "#64748b" }}>— C = <Bi en="contains" /> · M = <Bi en="may contain" /></span></h4>
        <div style={S.grid}>
          {ALLERGEN_COLS.map((c) => (
            <label key={c.key} style={S.label}>
              <span>{c.icon} {bi(c.en, c.ar)}</span>
              <select style={S.input} value={draft.cells?.[c.key] || ""} onChange={(e) => setCell(c.key, e.target.value)}>
                <option value="">—</option>
                <option value="C">C</option>
                <option value="M">M</option>
              </select>
            </label>
          ))}
        </div>

        <label style={{ ...S.label, marginTop: 10, gridAutoFlow: "column", justifyContent: "start", alignItems: "center" }}>
          <input type="checkbox" checked={draft.active} onChange={(e) => set("active", e.target.checked)} />
          <Bi en="Active (shown in suggestions)" />
        </label>

        <div style={{ ...S.bar, marginBottom: 0 }}>
          <button type="button" style={S.btn()} onClick={addOrUpdate}>
            {editing ? <Bi en="Update product" /> : <Bi en="Add product" />}
          </button>
          {editing && <button type="button" style={S.btn("#e2e8f0", "#0f172a")} onClick={resetDraft}><Bi en="Cancel" /></button>}
        </div>
        {msg && <p style={{ margin: "10px 0 0" }}><span style={msg.ok ? S.msgOk : S.msgErr}>{msg.text}</span></p>}
      </div>

      <div style={S.bar}>
        <input style={{ ...S.input, flex: "1 1 240px" }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={bi("Search products…")} />
        <span style={{ color: "#475569", fontSize: 13 }}>{shown.length} / {products.length}</span>
        <button type="button" style={S.btn(dirty ? ACCENT : "#94a3b8")} disabled={!dirty || saving} onClick={save}>
          {saving ? <Bi en="Saving…" /> : <Bi en="Save catalogue" />}
        </button>
      </div>
      {error && <p style={S.msgErr}>{error}</p>}
      {loading && <p style={{ color: "#475569" }}><Bi en="Loading…" /></p>}

      <CatalogTable products={shown} actions={(p) => (
        <span style={{ display: "flex", gap: 6 }}>
          <button type="button" style={S.btn("#e0f2fe", "#0369a1")} onClick={() => edit(p)}><Bi en="Edit" /></button>
          <button type="button" style={S.btn("#fee2e2", "#991b1b")} onClick={() => remove(p)}><Bi en="Delete" /></button>
        </span>
      )} />
    </div>
  );
}

/* ───────────────────────────── View (browse) ───────────────────────────── */
export function ProductCatalogView() {
  const { products, loading, error } = useCatalog();
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cleanCatalog(products).filter((p) => !q || [p.name, p.code, p.category].some((v) => String(v || "").toLowerCase().includes(q)));
  }, [products, query]);
  return (
    <div style={S.wrap}>
      <h2 style={{ margin: "6px 0 2px", fontSize: 22 }}><Bi en="Products Catalogue" /></h2>
      <div style={S.bar}>
        <input style={{ ...S.input, flex: "1 1 240px" }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={bi("Search products…")} />
        <span style={{ color: "#475569", fontSize: 13 }}>{shown.length} / {products.length}</span>
      </div>
      {error && <p style={S.msgErr}>{error}</p>}
      {loading && <p style={{ color: "#475569" }}><Bi en="Loading…" /></p>}
      <CatalogTable products={shown} />
    </div>
  );
}

function CatalogTable({ products, actions }) {
  if (!products.length) return <p style={{ color: "#475569" }}><Bi en="No products yet." /></p>;
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={S.table}>
        <thead>
          <tr>
            <th style={S.th}><Bi en="Code" /></th>
            <th style={S.th}><Bi en="Product" /></th>
            <th style={S.th}><Bi en="Category" /></th>
            <th style={S.th}><Bi en="Storage" /></th>
            <th style={S.th}><Bi en="Shelf life (days)" /></th>
            <th style={S.th}><Bi en="Allergens" /></th>
            {actions && <th style={S.th}><Bi en="Actions" /></th>}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} style={p.active ? undefined : { opacity: 0.55 }}>
              <td style={S.td}>{p.code || "—"}</td>
              <td style={S.td}><b>{p.name}</b>{!p.active && <div style={{ fontSize: 12, color: "#64748b" }}><Bi en="inactive" /></div>}</td>
              <td style={S.td}>{bi(p.category)}</td>
              <td style={S.td}>{bi(p.storage)}</td>
              <td style={S.td}>{p.shelfLifeDays || "—"}</td>
              <td style={S.td}>{labelStatement(p)}</td>
              {actions && <td style={S.td}>{actions(p)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
