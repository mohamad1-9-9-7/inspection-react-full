// src/pages/recipes/RecipesPage.jsx — /haccp-iso/kitchen/recipes
//
// 🍲 Kitchen recipes (a module of the Kitchen hub, item "kitchen.recipes" of
// the "iso" section): every recipe (BOM) with its finished product linked
// to the products catalog by item code, the raw materials inside it, and a
// batch calculator. Data: recipesApi.js (one kitchen_recipes record).
// ?code=<item code> opens that recipe directly (the catalog links here).

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLangState, getAppLang } from "../../utils/appLang";
import { can, getCurrentUser } from "../../utils/perms";
import { fetchProductMedia, cachedProductMedia, MEDIA_EVENT } from "../../utils/productMedia";
import { normalizeCode, useProductCatalog } from "../monitor/branches/_shared/ProductPicker";
import {
  cachedRecipes, depthOf, fetchRecipes, fmtQty, importPlan, parseRecipesWorkbook,
  recipeIndex, saveRecipes, normUnit,
} from "./recipesApi";
import { T, unitLabel } from "./recipesText";
import { RECIPES_CSS } from "./recipesCss";
import RecipeDetail, { Avatar } from "./RecipeDetail";
import RecipeEditor from "./RecipeEditor";

const SECTION = "iso"; // add / edit / delete follow the ISO & HACCP section's ops
const who = () => { const u = getCurrentUser(); return u.displayName || u.username || u.name || ""; };
const dateKey = (d) => { const m = String(d || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? `${m[3]}${m[2]}${m[1]}` : ""; };

export default function RecipesPage() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [lang] = useLangState(() => getAppLang() || "ar");
  const L = lang === "ar" ? "ar" : "en";
  const t = T[L];

  const [list, setList] = useState(() => cachedRecipes());
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [media, setMedia] = useState(() => cachedProductMedia());
  const [q, setQ] = useState(() => params.get("q") || "");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("name");
  const [editing, setEditing] = useState(null); // {} = new, recipe = edit
  const [imp, setImp] = useState(null); // { plan, errors }
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const fileRef = useRef(null);

  const mayWrite = !offline && can(SECTION, "write");
  const mayEdit = !offline && can(SECTION, "edit");
  const mayDelete = !offline && can(SECTION, "delete");

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2600); };

  const load = useCallback(async () => {
    setLoading(true);
    const { list: l, offline: off } = await fetchRecipes();
    setList(l);
    setOffline(off);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    fetchProductMedia().then(setMedia);
    const on = () => setMedia(cachedProductMedia());
    window.addEventListener(MEDIA_EVENT, on);
    return () => window.removeEventListener(MEDIA_EVENT, on);
  }, []);

  /* ── the catalog link ── */
  const { allItems } = useProductCatalog();
  const catalog = useMemo(() => {
    const m = new Map();
    allItems.forEach((it) => { const k = normalizeCode(it.item_code); if (k) m.set(k, it); });
    return m;
  }, [allItems]);
  const inCatalog = useCallback((code) => !!code && catalog.has(normalizeCode(code)), [catalog]);
  const index = useMemo(() => recipeIndex(list), [list]);

  /* The picker's options: catalog products + recipes not in the catalog yet. */
  const options = useMemo(() => {
    const seen = new Set();
    const out = [];
    allItems.forEach((it) => {
      const code = String(it.item_code || "").trim();
      if (!code) return;
      seen.add(normalizeCode(code));
      out.push({ code, name: it.description, uom: it.uom, recipe: index.has(code.toUpperCase()) });
    });
    list.forEach((r) => { if (r.code && !seen.has(normalizeCode(r.code))) out.push({ code: r.code, name: r.name, uom: r.uom, recipe: true }); });
    return out;
  }, [allItems, list, index]);

  /* ── per-recipe facts ── */
  const usedSet = useMemo(() => {
    const s = new Set();
    list.forEach((r) => r.lines.forEach((l) => { if (l.code) s.add(l.code.toUpperCase()); }));
    return s;
  }, [list]);
  const rows = useMemo(() => list.map((r) => {
    const gaps = new Set();
    if (!inCatalog(r.code)) gaps.add(r.code);
    r.lines.forEach((l) => { if (l.code && !inCatalog(l.code)) gaps.add(l.code); });
    return {
      r,
      isSub: usedSet.has(String(r.code).toUpperCase()),
      gaps: gaps.size,
      depth: depthOf(r, index),
      hay: [r.code, r.name, r.chef, r.ref, ...r.lines.flatMap((l) => [l.code, l.name])].join(" ").toLowerCase(),
    };
  }), [list, usedSet, index, inCatalog]);

  const stats = useMemo(() => {
    const raw = new Set();
    list.forEach((r) => r.lines.forEach((l) => { if (l.code && !index.has(l.code.toUpperCase())) raw.add(l.code.toUpperCase()); }));
    return {
      all: rows.length,
      dishes: rows.filter((x) => !x.isSub).length,
      subs: rows.filter((x) => x.isSub).length,
      raw: raw.size,
      missing: rows.filter((x) => x.gaps > 0).length,
    };
  }, [rows, list, index]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    let out = rows;
    if (s) out = out.filter((x) => x.hay.includes(s));
    if (filter === "dishes") out = out.filter((x) => !x.isSub);
    else if (filter === "subs") out = out.filter((x) => x.isSub);
    else if (filter === "missing") out = out.filter((x) => x.gaps > 0);
    const by = {
      name: (a, b) => a.r.name.localeCompare(b.r.name),
      code: (a, b) => a.r.code.localeCompare(b.r.code, undefined, { numeric: true }),
      lines: (a, b) => b.r.lines.length - a.r.lines.length,
      date: (a, b) => dateKey(b.r.date).localeCompare(dateKey(a.r.date)),
    }[sort];
    return [...out].sort(by);
  }, [rows, q, filter, sort]);

  /* ── open / close (in the URL so the catalog can link here) ── */
  const openCode = params.get("code") || "";
  const current = openCode ? index.get(openCode.toUpperCase()) || null : null;
  const openRecipe = (code) => setParams((p) => { const n = new URLSearchParams(p); n.set("code", code); return n; });
  const closeRecipe = () => setParams((p) => { const n = new URLSearchParams(p); n.delete("code"); return n; });

  /* ── save / delete ── */
  const save = async (recipe) => {
    const next = await saveRecipes([recipe], { user: who() });
    setList(next);
    setEditing(null);
    flash(t.saved);
    if (recipe.code) openRecipe(recipe.code);
  };
  const remove = async (recipe) => {
    if (!window.confirm(t.confirmDel(recipe.name))) return;
    try {
      setBusy(true);
      const next = await saveRecipes([], { user: who(), removeIds: [recipe.id] });
      setList(next);
      closeRecipe();
      flash(t.deleted);
    } catch (e) {
      flash(t.failed + (e?.message || e));
    } finally { setBusy(false); }
  };

  /* ── Excel import ── */
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      setBusy(true);
      const unitOf = (code) => normUnit(catalog.get(normalizeCode(code))?.uom);
      const { recipes, errors } = await parseRecipesWorkbook(f, unitOf);
      setImp({ plan: importPlan(recipes, list), errors });
    } catch (err) {
      flash(t.failed + (err?.message || err));
    } finally { setBusy(false); }
  };
  const applyImport = async () => {
    const todo = imp.plan.filter((p) => p.kind !== "same").map((p) => p.recipe);
    try {
      setBusy(true);
      const next = await saveRecipes(todo, { user: who() });
      setList(next);
      setImp(null);
      flash(t.saved);
    } catch (err) {
      flash(t.failed + (err?.message || err));
    } finally { setBusy(false); }
  };

  const u = (x) => unitLabel(x, L);

  return (
    <div className="rcp rcp" dir={L === "ar" ? "rtl" : "ltr"}>
      <style>{RECIPES_CSS}</style>

      <div className="top">
        <div className="ttl">
          <div className="ic">🍲</div>
          <div><h1>{t.title}</h1><p>{t.subtitle}</p></div>
        </div>
        <div className="acts">
          <button type="button" className="b" onClick={() => nav("/haccp-iso/kitchen")}>{L === "ar" ? "→" : "←"} {t.back}</button>
          <button type="button" className="b" onClick={() => nav("/inventory/products")}>{t.catalog}</button>
          {mayWrite && <button type="button" className="b" disabled={busy} onClick={() => fileRef.current?.click()}>{t.import}</button>}
          {mayWrite && <button type="button" className="b pri" onClick={() => setEditing({})}>{t.add}</button>}
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: "none" }} onChange={onFile} />
        </div>
      </div>

      {offline && <div className="note warn">{t.offline}</div>}
      {!offline && !loading && !can(SECTION, "write") && !can(SECTION, "edit") && <div className="note info">{t.noPerm}</div>}

      <div className="stats">
        {[
          ["all", t.stRecipes, stats.all],
          ["dishes", t.stDishes, stats.dishes],
          ["subs", t.stSubs, stats.subs],
          [null, t.stRaw, stats.raw],
          ["missing", t.stMissing, stats.missing, "warn"],
        ].map(([f, label, n, cls]) => (
          <button key={label} type="button" className={`stat ${cls || ""} ${f && filter === f ? "on" : ""}`}
            onClick={() => f && setFilter(f)} style={f ? undefined : { cursor: "default" }}>
            <b>{n}</b><span>{label}</span>
          </button>
        ))}
      </div>

      <div className="bar">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} />
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">{t.fAll}</option>
          <option value="dishes">{t.fDishes}</option>
          <option value="subs">{t.fSubs}</option>
          <option value="missing">{t.fMissing}</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="name">↕ {t.sortName}</option>
          <option value="code">↕ {t.sortCode}</option>
          <option value="lines">↕ {t.sortLines}</option>
          <option value="date">↕ {t.sortDate}</option>
        </select>
      </div>

      <div className="card tw">
        <table>
          <thead>
            <tr>
              <th>#</th><th>{t.colCode}</th><th>{t.colProduct}</th><th className="num">{t.colYield}</th>
              <th className="num">{t.colLines}</th><th className="num">{t.colLevels}</th>
              <th>{t.colChef}</th><th>{t.colDate}</th><th>{t.colCatalog}</th>
            </tr>
          </thead>
          <tbody>
            {loading && !list.length ? (
              <tr><td colSpan={9} className="muted" style={{ padding: 24, textAlign: "center" }}>{t.loading}</td></tr>
            ) : !shown.length ? (
              <tr><td colSpan={9} className="muted" style={{ padding: 24, textAlign: "center" }}>{list.length ? t.noMatch : t.empty}</td></tr>
            ) : shown.map((x, i) => (
              <tr key={x.r.id} className={`row ${current?.id === x.r.id ? "sel" : ""}`} onClick={() => openRecipe(x.r.code)}>
                <td className="muted">{i + 1}</td>
                <td className="mono">{x.r.code}</td>
                <td>
                  <div className="prod">
                    <Avatar media={media} code={x.r.code} name={x.r.name} />
                    <div>
                      <div className="nm">{x.r.name}</div>
                      <span className={`tag ${x.isSub ? "sub" : "dish"}`}>{x.isSub ? t.sub : t.dish}</span>
                    </div>
                  </div>
                </td>
                <td className="num">{fmtQty(x.r.yieldQty)} {u(x.r.uom)}</td>
                <td className="num">{x.r.lines.length}</td>
                <td className="num">{x.depth}</td>
                <td>{x.r.chef || <span className="muted">—</span>}</td>
                <td className="num">{x.r.date || <span className="muted">—</span>}</td>
                <td>
                  {x.gaps ? <span className="tag gap" title={t.gapsN(x.gaps)}>⚠️ {x.gaps}</span> : <span className="tag ok">📦 {t.inCat}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {current && (
        <RecipeDetail
          recipe={current} list={list} index={index} media={media} inCatalog={inCatalog} lang={L}
          canEdit={mayEdit} canDelete={mayDelete && !busy}
          onEdit={() => setEditing(current)} onDelete={() => remove(current)}
          onOpen={openRecipe} onClose={closeRecipe}
        />
      )}

      {editing && (
        <RecipeEditor
          initial={editing.id ? editing : null} list={list} options={options} lang={L}
          onCancel={() => setEditing(null)} onSave={save}
        />
      )}

      {imp && (
        <div className="modal" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setImp(null); }}>
          <div className="mbox" role="dialog" aria-label={t.impTitle}>
            <h2>{t.impTitle}</h2>
            {imp.errors.length > 0 && (
              <div className="note warn"><b>{t.impWarn}:</b> {imp.errors.slice(0, 12).join(" · ")}{imp.errors.length > 12 ? ` · +${imp.errors.length - 12}` : ""}</div>
            )}
            {[["new", t.impNew, "#166534"], ["changed", t.impChanged, "#b45309"], ["same", t.impSame, "#64748b"]].map(([k, label, color]) => {
              const items = imp.plan.filter((p) => p.kind === k);
              if (!items.length) return null;
              return (
                <div key={k} className="imp-sec">
                  <h4 style={{ color }}>{label} ({items.length})</h4>
                  <div className="imp-list">
                    {items.map((p) => (
                      <span key={p.recipe.code || p.recipe.name} className="imp-it" title={t.impLines(p.recipe.lines.length)}>
                        <span className="mono">{p.recipe.code}</span> {p.recipe.name} · {fmtQty(p.recipe.yieldQty)} {u(p.recipe.uom)}
                        {k === "changed" && p.was && <span className="muted"> ({t.impWas} {fmtQty(p.was.yieldQty)} {u(p.was.uom)} · {t.impLines(p.was.lines.length)})</span>}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
            <div className="mfoot">
              {(() => {
                const n = imp.plan.filter((p) => p.kind !== "same").length;
                return (
                  <>
                    {!n && <div className="errs" style={{ color: "#64748b" }}>{t.impNothing}</div>}
                    <button type="button" className="b" disabled={busy} onClick={() => setImp(null)}>{t.cancel}</button>
                    <button type="button" className="b pri" disabled={busy || !n} onClick={applyImport}>{busy ? t.saving : t.impApply(n)}</button>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
