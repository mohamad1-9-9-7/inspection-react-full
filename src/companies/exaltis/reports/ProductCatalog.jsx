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
import { ALLERGEN_COLS, containsOf, mayContainOf } from "./allergenMatrixData";

// Plain CSS with class names (inline styles can't do media queries).
// Doubled class names out-rank the global `#root *` font rules.
const CSS = `
#root .pc.pc { font-size: 14px !important; color: #0f172a; }
.pc { width: 100%; padding: 16px 12px 40px; box-sizing: border-box; }
.pc *, .pc *::before, .pc *::after { box-sizing: border-box; }
.pc-head { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
.pc-icon { width: 46px; height: 46px; flex: none; border-radius: 14px; display: grid; place-items: center;
  font-size: 22px !important; color: #fff; background: linear-gradient(135deg, #14b8a6, #0f766e); box-shadow: 0 8px 18px rgba(15,118,110,.25); }
.pc-title { margin: 0; font-size: 22px !important; font-weight: 800; }
.pc-sub { margin: 2px 0 0; color: #64748b; font-size: 14px !important; }
.pc-layout { display: grid; grid-template-columns: minmax(300px, 370px) minmax(0, 1fr); gap: 16px; align-items: start; }
@media (max-width: 900px) { .pc-layout { grid-template-columns: 1fr; } }
.pc-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; box-shadow: 0 1px 2px rgba(15,23,42,.04); }
.pc-card-title { margin: 0 0 12px; font-size: 15px !important; font-weight: 800; display: flex; align-items: center; gap: 8px; }
.pc-section { margin-top: 16px; padding-top: 14px; border-top: 1px dashed #e2e8f0; }
.pc-section-title { margin: 0 0 4px; font-size: 13px !important; font-weight: 800; color: #334155; }
.pc-hint { margin: 0 0 10px; font-size: 12px !important; color: #64748b; }
.pc-field { display: grid; gap: 6px; margin-bottom: 12px; min-width: 0; }
.pc-field > span { font-size: 13px !important; font-weight: 700; color: #334155; }
.pc-input { width: 100%; height: 40px; padding: 0 12px; border: 1px solid #cbd5e1; border-radius: 10px; background: #fff; color: #0f172a; font-size: 14px !important; font-family: inherit; }
.pc-input:focus { outline: none; border-color: #0f766e; box-shadow: 0 0 0 3px rgba(15,118,110,.15); }
.pc-two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pc-check { display: flex; align-items: center; gap: 8px; font-size: 14px !important; font-weight: 700; margin-top: 4px; }
.pc-check input { width: 18px; height: 18px; accent-color: #0f766e; }
.pc-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.pc-chip { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 12px; border-radius: 999px; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; font-size: 13px !important; font-weight: 700; cursor: pointer; font-family: inherit; }
.pc-chip:hover { border-color: #94a3b8; }
.pc-chip[data-s="C"] { background: #fee2e2; border-color: #fca5a5; color: #991b1b; }
.pc-chip[data-s="M"] { background: #fef3c7; border-color: #fcd34d; color: #92400e; }
.pc-mark { min-width: 22px; height: 22px; padding: 0 5px; border-radius: 999px; display: inline-grid; place-items: center; font-size: 11px !important; font-weight: 900; background: #e2e8f0; color: #475569; }
.pc-chip[data-s="C"] .pc-mark { background: #dc2626; color: #fff; }
.pc-chip[data-s="M"] .pc-mark { background: #d97706; color: #fff; }
.pc-actions { display: flex; gap: 8px; margin-top: 16px; }
.pc-btn { height: 40px; padding: 0 16px; border-radius: 10px; border: none; font-size: 14px !important; font-weight: 800; cursor: pointer; font-family: inherit; white-space: nowrap; }
.pc-btn-primary { background: #0f766e; color: #fff; flex: 1; }
.pc-btn-primary:hover { background: #115e59; }
.pc-btn-primary:disabled { background: #94a3b8; cursor: not-allowed; }
.pc-btn-ghost { background: #f1f5f9; color: #0f172a; }
.pc-btn-soft { background: #e0f2f1; color: #0f766e; height: 32px; padding: 0 12px; font-size: 13px !important; }
.pc-btn-danger { background: #fff1f2; color: #be123c; height: 32px; padding: 0 12px; font-size: 13px !important; }
.pc-toolbar { display: flex; gap: 10px; align-items: center; margin-bottom: 12px; flex-wrap: wrap; }
.pc-search { flex: 1 1 220px; min-width: 0; }
.pc-count { font-size: 13px !important; color: #64748b; font-weight: 700; white-space: nowrap; }
.pc-tablewrap { overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 12px; }
.pc-table { width: 100%; border-collapse: collapse; font-size: 14px !important; }
.pc-table th { text-align: start; font-size: 12px !important; font-weight: 800; color: #64748b; padding: 10px 12px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; white-space: nowrap; }
.pc-table td { padding: 11px 12px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
.pc-table tr:last-child td { border-bottom: none; }
.pc-table tbody tr:hover td { background: #f8fafc; }
.pc-table tr.pc-off td { opacity: .55; }
.pc-name { font-weight: 800; }
.pc-meta { margin-top: 2px; font-size: 12px !important; color: #64748b; }
.pc-tag { display: inline-block; padding: 2px 9px; border-radius: 999px; background: #f1f5f9; color: #334155; font-size: 12px !important; font-weight: 700; white-space: nowrap; }
.pc-ok { display: inline-block; padding: 2px 9px; border-radius: 999px; background: #dcfce7; color: #166534; font-size: 12px !important; font-weight: 800; }
.pc-allergen { display: inline-block; margin: 0 4px 4px 0; padding: 2px 8px; border-radius: 999px; font-size: 12px !important; font-weight: 700; }
.pc-allergen.c { background: #fee2e2; color: #991b1b; }
.pc-allergen.m { background: #fef3c7; color: #92400e; }
.pc-empty { padding: 36px 12px; text-align: center; color: #64748b; }
.pc-msg { margin-top: 12px; padding: 9px 12px; border-radius: 10px; font-size: 13px !important; font-weight: 700; }
.pc-msg.ok { background: #ecfdf5; color: #166534; }
.pc-msg.err { background: #fef2f2; color: #b91c1c; }
.pc-savebar { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 14px; padding-top: 14px; border-top: 1px solid #e2e8f0; }
.pc-dirty { font-size: 13px !important; font-weight: 800; color: #b45309; }
.pc-clean { font-size: 13px !important; font-weight: 700; color: #64748b; }
`;

const ACCENT = "#0f766e";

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

const nextMark = (v) => (v === "C" ? "M" : v === "M" ? "" : "C");
const MARK_TITLE = { "": "free", C: "contains", M: "may contain" };

const matches = (p, q) =>
  !q || [p.name, p.code, p.category].some((v) => String(v || "").toLowerCase().includes(q));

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
  const cycleCell = (key) => setDraft((d) => ({ ...d, cells: { ...d.cells, [key]: nextMark(d.cells?.[key] || "") || undefined } }));

  const resetDraft = () => { setDraft(blankCatalogProduct()); setEditing(false); };

  const addOrUpdate = () => {
    try {
      // Validate first (throws on a bad entry); never throw inside a state updater.
      const next = upsertCatalogProduct(products, draft);
      setProducts(next);
      setDirty(true);
      setMsg({ ok: true, text: editing ? "Updated. Press Save catalogue to keep it." : "Added. Press Save catalogue to keep it." });
      resetDraft();
    } catch (e) {
      setMsg({ ok: false, text: e.message });
    }
  };

  const edit = (p) => {
    setDraft({ ...p, cells: { ...p.cells } });
    setEditing(true);
    setMsg(null);
  };

  const remove = (p) => {
    if (!window.confirm(`Remove "${p.name}" from the catalogue?`)) return;
    setProducts((list) => removeCatalogProduct(list, p.id));
    setDirty(true);
    setMsg({ ok: true, text: "Removed. Press Save catalogue to keep it." });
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
    return products.filter((p) => matches(p, q));
  }, [products, query]);

  return (
    <div className="pc">
      <style>{CSS}</style>
      <div className="pc-head">
        <div className="pc-icon" aria-hidden="true">🧾</div>
        <div>
          <h2 className="pc-title"><Bi en="Products Catalogue" /></h2>
          <p className="pc-sub"><Bi en="Products you make or buy. Other reports suggest these names." /></p>
        </div>
      </div>

      <div className="pc-layout">
        {/* ── Form ── */}
        <form className="pc-card" onSubmit={(e) => { e.preventDefault(); addOrUpdate(); }}>
          <h3 className="pc-card-title">
            <span aria-hidden="true">{editing ? "✏️" : "➕"}</span>
            {editing ? <Bi en="Edit product" /> : <Bi en="New product" />}
          </h3>

          <label className="pc-field"><span><Bi en="Product name *" /></span>
            <input className="pc-input" value={draft.name} onChange={(e) => set("name", e.target.value)} />
          </label>

          <div className="pc-two">
            <label className="pc-field"><span><Bi en="Code" /></span>
              <input className="pc-input" value={draft.code} onChange={(e) => set("code", e.target.value)} />
            </label>
            <label className="pc-field"><span><Bi en="Unit" /></span>
              <select className="pc-input" value={draft.unit} onChange={(e) => set("unit", e.target.value)}>
                {CATALOG_UNITS.map((o) => <option key={o} value={o}>{bi(o)}</option>)}
              </select>
            </label>
          </div>

          <div className="pc-two">
            <label className="pc-field"><span><Bi en="Category" /></span>
              <select className="pc-input" value={draft.category} onChange={(e) => set("category", e.target.value)}>
                {CATALOG_CATEGORIES.map((o) => <option key={o} value={o}>{bi(o)}</option>)}
              </select>
            </label>
            <label className="pc-field"><span><Bi en="Storage" /></span>
              <select className="pc-input" value={draft.storage} onChange={(e) => set("storage", e.target.value)}>
                {CATALOG_STORAGE.map((o) => <option key={o} value={o}>{bi(o)}</option>)}
              </select>
            </label>
          </div>

          <div className="pc-two">
            <label className="pc-field"><span><Bi en="Shelf life (days)" /></span>
              <input className="pc-input" type="number" min="1" value={draft.shelfLifeDays} onChange={(e) => set("shelfLifeDays", e.target.value)} />
            </label>
            <label className="pc-field"><span><Bi en="Nut type (if nuts)" /></span>
              <input className="pc-input" value={draft.nutTypes} onChange={(e) => set("nutTypes", e.target.value)} placeholder="Almond, Walnut…" />
            </label>
          </div>

          <label className="pc-field"><span><Bi en="Notes" /></span>
            <input className="pc-input" value={draft.notes} onChange={(e) => set("notes", e.target.value)} />
          </label>

          <div className="pc-section">
            <h4 className="pc-section-title"><Bi en="Allergens" /></h4>
            <p className="pc-hint"><Bi en="Tap to change: free → contains → may contain." /></p>
            <div className="pc-chips">
              {ALLERGEN_COLS.map((c) => {
                const v = draft.cells?.[c.key] || "";
                return (
                  <button
                    key={c.key}
                    type="button"
                    className="pc-chip"
                    data-s={v}
                    title={`${c.en}: ${MARK_TITLE[v]}`}
                    aria-label={`${c.en}: ${MARK_TITLE[v]}`}
                    onClick={() => cycleCell(c.key)}
                  >
                    <span aria-hidden="true">{c.icon}</span>
                    <span>{bi(c.en, c.ar)}</span>
                    <span className="pc-mark">{v || "–"}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="pc-check pc-section" style={{ borderTop: "1px dashed #e2e8f0" }}>
            <input type="checkbox" checked={draft.active} onChange={(e) => set("active", e.target.checked)} />
            <Bi en="Active (shown in suggestions)" />
          </label>

          <div className="pc-actions">
            <button type="submit" className="pc-btn pc-btn-primary" disabled={!draft.name.trim()}>
              {editing ? <Bi en="Update product" /> : <Bi en="Add product" />}
            </button>
            {editing && (
              <button type="button" className="pc-btn pc-btn-ghost" onClick={() => { resetDraft(); setMsg(null); }}>
                <Bi en="Cancel" />
              </button>
            )}
          </div>

          {msg && <div className={`pc-msg ${msg.ok ? "ok" : "err"}`}>{msg.text}</div>}
        </form>

        {/* ── List ── */}
        <section className="pc-card">
          <div className="pc-toolbar">
            <input
              className="pc-input pc-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={bi("Search products…")}
              aria-label={bi("Search products…")}
            />
            <span className="pc-count">{shown.length} / {products.length}</span>
          </div>

          {error && <div className="pc-msg err">{error}</div>}
          <CatalogTable
            products={shown}
            loading={loading}
            actions={(p) => (
              <span style={{ display: "inline-flex", gap: 6 }}>
                <button type="button" className="pc-btn pc-btn-soft" onClick={() => edit(p)}><Bi en="Edit" /></button>
                <button type="button" className="pc-btn pc-btn-danger" onClick={() => remove(p)}><Bi en="Delete" /></button>
              </span>
            )}
          />

          <div className="pc-savebar">
            {dirty ? <span className="pc-dirty"><Bi en="Unsaved changes" /></span> : <span className="pc-clean"><Bi en="All changes saved" /></span>}
            <button type="button" className="pc-btn pc-btn-primary" style={{ flex: "none" }} disabled={!dirty || saving} onClick={save}>
              {saving ? <Bi en="Saving…" /> : <Bi en="Save catalogue" />}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ───────────────────────────── View (browse) ───────────────────────────── */
export function ProductCatalogView() {
  const { products, loading, error } = useCatalog();
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cleanCatalog(products).filter((p) => matches(p, q));
  }, [products, query]);
  return (
    <div className="pc">
      <style>{CSS}</style>
      <div className="pc-head">
        <div className="pc-icon" aria-hidden="true">🗂️</div>
        <div>
          <h2 className="pc-title"><Bi en="Products Catalogue" /></h2>
          <p className="pc-sub"><Bi en="Browse the products, codes, storage and allergens." /></p>
        </div>
      </div>
      <section className="pc-card">
        <div className="pc-toolbar">
          <input
            className="pc-input pc-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={bi("Search products…")}
            aria-label={bi("Search products…")}
          />
          <span className="pc-count">{shown.length} / {products.length}</span>
        </div>
        {error && <div className="pc-msg err">{error}</div>}
        <CatalogTable products={shown} loading={loading} />
      </section>
    </div>
  );
}

/* One allergen line for the table: red "contains", amber "may contain". */
function AllergenBadges({ p }) {
  const c = containsOf(p);
  const m = mayContainOf(p);
  if (!c.length && !m.length) return <span className="pc-ok"><Bi en="Allergen-free" /></span>;
  return (
    <span>
      {c.map((x) => <span key={`c${x.key}`} className="pc-allergen c">{bi(x.en, x.ar)}</span>)}
      {m.map((x) => <span key={`m${x.key}`} className="pc-allergen m">≈ {bi(x.en, x.ar)}</span>)}
    </span>
  );
}

function CatalogTable({ products, loading, actions }) {
  if (loading && !products.length) return <div className="pc-empty"><Bi en="Loading…" /></div>;
  if (!products.length) return <div className="pc-empty"><Bi en="No products yet." /></div>;
  return (
    <div className="pc-tablewrap">
      <table className="pc-table">
        <thead>
          <tr>
            <th><Bi en="Product" /></th>
            <th><Bi en="Code" /></th>
            <th><Bi en="Storage" /></th>
            <th><Bi en="Shelf life (days)" /></th>
            <th><Bi en="Allergens" /></th>
            {actions && <th />}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} className={p.active ? undefined : "pc-off"}>
              <td>
                <div className="pc-name">{p.name}</div>
                <div className="pc-meta">
                  {bi(p.category)} · {bi(p.unit)}
                  {!p.active && <> · <Bi en="inactive" /></>}
                </div>
              </td>
              <td><span className="pc-tag">{p.code || "—"}</span></td>
              <td>{bi(p.storage)}</td>
              <td>{p.shelfLifeDays || "—"}</td>
              <td><AllergenBadges p={p} /></td>
              {actions && <td style={{ textAlign: "end", whiteSpace: "nowrap" }}>{actions(p)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
