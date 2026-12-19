// src/pages/recipes/RecipesPage.jsx — /haccp-iso/kitchen/recipes
//
// 🍲 Kitchen recipes (a module of the Kitchen hub, item "kitchen.recipes" of
// the "iso" section): every recipe (BOM) with its finished product linked
// to the products catalog by item code, the raw materials inside it, and a
// batch calculator. Data: recipesApi.js (one kitchen_recipes record + a
// version-history record).
//   🎛 View      — cards / table / compact, grouping, sort, which facts show
//                  (a per-viewer preference: recipesPrefs.js)
//   📤 Export    — Excel workbook (re-importable), CSV, JSON backup, print
//   🩺 Readiness — checks every recipe (recipesHealth.js) so the page is ready
//                  for an audit or a change at any moment; approval; history
//   🚫 Disabled  — recipes are never deleted from here: disabling takes one out
//                  of the list/counts/exports into its own panel, enable brings it back
// ?code=<item code> opens a recipe directly (the catalog links here), ?q= searches.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLangState, getAppLang } from "../../utils/appLang";
import { can, getCurrentUser } from "../../utils/perms";
import { fetchProductMedia, cachedProductMedia, MEDIA_EVENT, nameArOf } from "../../utils/productMedia";
import { resolveName } from "../../utils/productNames";
import { normalizeCode, useProductCatalog } from "../monitor/branches/_shared/ProductPicker";
import {
  cachedRecipes, depthOf, fetchRecipes, fmtQty, importPlan, parseRecipesWorkbook,
  recipeIndex, RecipeConflict, saveRecipes, normUnit, lineKind, KINDS,
} from "./recipesApi";
import { checkRecipe, worstLevel } from "./recipesHealth";
import { exportRecipesCsv, exportRecipesJson, exportRecipesWorkbook, parseRecipesJson } from "./recipesExport";
import { useRecipePrefs } from "./recipesPrefs";
import { KIND_ICON, KIND_LABEL, T, unitLabel } from "./recipesText";
import { KIND_COLOR, RECIPES_CSS } from "./recipesCss";
import RecipeDetail from "./RecipeDetail";
import RecipeEditor from "./RecipeEditor";
import RecipePhoto from "./RecipePhoto";

const SECTION = "iso"; // add / edit / delete follow the ISO & HACCP section's ops
const who = () => { const u = getCurrentUser(); return u.displayName || u.username || u.name || ""; };
const dateKey = (d) => { const m = String(d || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? `${m[3]}${m[2]}${m[1]}` : ""; };
const hhmm = (d) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const dt = (iso) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
const STALE_MS = 60 * 1000;

export default function RecipesPage() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [lang] = useLangState(() => getAppLang() || "ar");
  const L = lang === "ar" ? "ar" : "en";
  const t = T[L];
  const [prefs, setPrefs, resetPrefs] = useRecipePrefs();
  const show = prefs.show;

  const [list, setList] = useState(() => cachedRecipes());
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [syncedAt, setSyncedAt] = useState(null);
  const [media, setMedia] = useState(() => cachedProductMedia());
  const [q, setQ] = useState(() => params.get("q") || "");
  const [filter, setFilter] = useState("all"); // all | dishes | subs | missing | issues | approved | draft | hc:<id>
  const [panel, setPanel] = useState(null); // view | export | health | disabled
  const [editing, setEditing] = useState(null); // {} = new, recipe = edit
  const [imp, setImp] = useState(null); // { plan, errors }
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const fileRef = useRef(null);
  const loadingRef = useRef(false);

  const mayWrite = !offline && can(SECTION, "write");
  const mayEdit = !offline && can(SECTION, "edit");
  /* disabling replaces deleting: edit or delete permission may do it */
  const mayDisable = !offline && (can(SECTION, "edit") || can(SECTION, "delete"));

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2800); };

  /* ── load, and stay fresh: re-read when the tab comes back (no polling) ── */
  const load = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    const { list: l, offline: off } = await fetchRecipes();
    setList(l);
    setOffline(off);
    if (!off) setSyncedAt(new Date());
    setLoading(false);
    loadingRef.current = false;
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const onVis = () => {
      if (document.hidden || editing) return;
      if (!syncedAt || Date.now() - syncedAt.getTime() > STALE_MS) load();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("online", onVis); };
  }, [load, syncedAt, editing]);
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
  const catalogReady = allItems.length > 0;
  const inCatalog = useCallback((code) => !!code && catalog.has(normalizeCode(code)), [catalog]);
  /* one name per product, in the account's language (utils/productNames) */
  const nameOf = useCallback((code, fallback) => resolveName(code, fallback, L, catalog, media), [L, catalog, media]);
  const both = useCallback((code, fallback) => `${resolveName(code, fallback, "en", catalog, media)} ${nameArOf(media, code)}`, [catalog, media]);
  const index = useMemo(() => recipeIndex(list), [list]);

  const options = useMemo(() => {
    const seen = new Set();
    const out = [];
    allItems.forEach((it) => {
      const code = String(it.item_code || "").trim();
      if (!code) return;
      seen.add(normalizeCode(code));
      out.push({ code, name: it.description, label: nameOf(code, it.description), alt: nameArOf(media, code), uom: it.uom, recipe: index.has(code.toUpperCase()) });
    });
    list.forEach((r) => { if (r.code && !seen.has(normalizeCode(r.code))) out.push({ code: r.code, name: r.name, label: nameOf(r.code, r.name), alt: nameArOf(media, r.code), uom: r.uom, recipe: true }); });
    return out;
  }, [allItems, list, index, nameOf, media]);

  /* ── per-recipe facts ── */
  const usedSet = useMemo(() => {
    const s = new Set();
    list.forEach((r) => { if (!r.disabled) r.lines.forEach((l) => { if (l.code) s.add(l.code.toUpperCase()); }); });
    return s;
  }, [list]);
  const gapsOf = useCallback((r) => [...new Set([r, ...r.lines].filter((l) => l.code && !inCatalog(l.code)).map((l) => l.code))], [inCatalog]);
  const issuesOf = useCallback((r) => checkRecipe(r, index, catalogReady ? inCatalog : null), [index, inCatalog, catalogReady]);
  const active = useMemo(() => list.filter((r) => !r.disabled), [list]);
  const disabledList = useMemo(() => list.filter((r) => r.disabled)
    .sort((a, b) => String(b.disabledAt || "").localeCompare(String(a.disabledAt || ""))), [list]);
  const rows = useMemo(() => active.map((r) => {
    const issues = issuesOf(r);
    return {
      r,
      isSub: usedSet.has(String(r.code).toUpperCase()),
      gaps: catalogReady ? gapsOf(r).length : 0,
      depth: depthOf(r, index),
      issues,
      level: worstLevel(issues),
      mix: r.lines.reduce((m, l) => { const k = lineKind(l, index); m[k] = (m[k] || 0) + 1; return m; }, {}),
      hay: [r.code, both(r.code, r.name), r.chef, r.ref, ...r.lines.flatMap((l) => [l.code, both(l.code, l.name)])].join(" ").toLowerCase(),
    };
  }), [active, usedSet, index, gapsOf, issuesOf, catalogReady, both]);

  const stats = useMemo(() => {
    const raw = new Set();
    active.forEach((r) => r.lines.forEach((l) => { if (l.code && !index.has(l.code.toUpperCase())) raw.add(l.code.toUpperCase()); }));
    return {
      all: rows.length,
      dishes: rows.filter((x) => !x.isSub).length,
      subs: rows.filter((x) => x.isSub).length,
      raw: raw.size,
      missing: rows.filter((x) => x.gaps > 0).length,
      issues: rows.filter((x) => x.level !== "ok").length,
      approved: rows.filter((x) => x.r.status === "approved").length,
    };
  }, [rows, active, index]);

  /* readiness summary: issue id → recipes */
  const health = useMemo(() => {
    const by = {};
    rows.forEach((x) => x.issues.forEach((i) => {
      const e = by[i.id] || { id: i.id, level: i.level, n: 0 };
      e.n += 1;
      by[i.id] = e;
    }));
    return Object.values(by).sort((a, b) => ({ error: 0, warn: 1, info: 2 }[a.level] - { error: 0, warn: 1, info: 2 }[b.level]) || b.n - a.n);
  }, [rows]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    let out = rows;
    if (s) out = out.filter((x) => x.hay.includes(s));
    if (filter === "dishes") out = out.filter((x) => !x.isSub);
    else if (filter === "subs") out = out.filter((x) => x.isSub);
    else if (filter === "missing") out = out.filter((x) => x.gaps > 0);
    else if (filter === "issues") out = out.filter((x) => x.level !== "ok");
    else if (filter === "approved") out = out.filter((x) => x.r.status === "approved");
    else if (filter === "draft") out = out.filter((x) => x.r.status !== "approved");
    else if (filter.startsWith("hc:")) out = out.filter((x) => x.issues.some((i) => i.id === filter.slice(3)));
    const lvl = { error: 0, warn: 1, ok: 2 };
    const by = {
      name: (a, b) => a.r.name.localeCompare(b.r.name),
      code: (a, b) => a.r.code.localeCompare(b.r.code, undefined, { numeric: true }),
      lines: (a, b) => b.r.lines.length - a.r.lines.length,
      date: (a, b) => dateKey(b.r.date).localeCompare(dateKey(a.r.date)),
      health: (a, b) => lvl[a.level] - lvl[b.level] || a.r.name.localeCompare(b.r.name),
    }[prefs.sort] || ((a, b) => a.r.name.localeCompare(b.r.name));
    return [...out].sort(by);
  }, [rows, q, filter, prefs.sort]);

  const groups = useMemo(() => {
    const g = prefs.groupBy;
    if (g === "none") return [{ key: "", label: "", items: shown }];
    const keyOf = (x) => {
      if (g === "type") return x.isSub ? `2|🍲 ${t.sub}` : `1|🍽️ ${t.dish}`;
      if (g === "chef") return `1|👨‍🍳 ${x.r.chef || t.noGroup}`;
      if (g === "status") return x.r.status === "approved" ? `1|✅ ${t.approved}` : `2|📝 ${t.draft}`;
      if (g === "health") return x.level === "error" ? `1|⛔ ${t.hcErrors}` : x.level === "warn" ? `2|⚠️ ${t.hcWarns}` : `3|✅ ${t.ok}`;
      const k = dateKey(x.r.date);
      return k ? `${9e9 - Number(k.slice(0, 6))}|📅 ${k.slice(4, 6)}/${k.slice(0, 4)}` : `9999999999|📅 ${t.mNone}`;
    };
    const m = new Map();
    shown.forEach((x) => { const k = keyOf(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
      .map(([k, items]) => ({ key: k, label: k.split("|").slice(1).join("|"), items }));
  }, [shown, prefs.groupBy, t]);

  /* ── open / close (in the URL so the catalog can link here) ── */
  const openCode = params.get("code") || "";
  const current = openCode ? index.get(openCode.toUpperCase()) || null : null;
  const openRecipe = (code) => setParams((p) => { const n = new URLSearchParams(p); n.set("code", code); return n; });
  const closeRecipe = () => setParams((p) => { const n = new URLSearchParams(p); n.delete("code"); return n; });

  /* ── save (with a check that nobody saved the same recipe meanwhile) ── */
  const saveWithGuard = async (recipes, opts = {}) => {
    try {
      return await saveRecipes(recipes, { user: who(), ...opts });
    } catch (e) {
      if (!(e instanceof RecipeConflict)) throw e;
      if (!window.confirm(t.conflict(e.recipe.by, dt(e.recipe.at)))) throw new Error(t.cancel);
      return saveRecipes(recipes, { user: who(), ...opts, force: true });
    }
  };
  const save = async (recipe) => {
    const next = await saveWithGuard([recipe]);
    setList(next);
    setEditing(null);
    flash(t.saved);
    if (recipe.code) openRecipe(recipe.code);
  };
  const setDisabled = async (recipe, off) => {
    if (off && !window.confirm(t.confirmDisable(nameOf(recipe.code, recipe.name)))) return;
    try {
      setBusy(true);
      const patch = off
        ? { ...recipe, disabled: true, disabledBy: who(), disabledAt: new Date().toISOString(), _baseAt: recipe.at || "" }
        : { ...recipe, disabled: false, _baseAt: recipe.at || "" };
      const next = await saveWithGuard([patch], { action: off ? "disabled" : "enabled" });
      setList(next);
      if (off) closeRecipe();
      flash(off ? t.disabledOk : t.enabledOk);
    } catch (e) {
      flash(t.failed + (e?.message || e));
    } finally { setBusy(false); }
  };
  const setApproval = async (recipe, on) => {
    try {
      setBusy(true);
      const patch = on
        ? { ...recipe, status: "approved", approvedBy: who(), approvedAt: new Date().toISOString(), _baseAt: recipe.at || "" }
        : { ...recipe, status: "", approvedBy: "", approvedAt: "", _baseAt: recipe.at || "" };
      const next = await saveWithGuard([patch], { approval: true });
      setList(next);
      flash(t.saved);
    } catch (e) {
      flash(t.failed + (e?.message || e));
    } finally { setBusy(false); }
  };
  const restoreVersion = async (version, liveRecipe) => {
    if (!window.confirm(t.restoreQ(nameOf(version.code, version.name), dt(version.replacedAt)))) return false;
    try {
      setBusy(true);
      const base = liveRecipe ? { _baseAt: liveRecipe.at || "", id: liveRecipe.id } : {};
      const next = await saveWithGuard([{ ...version, ...base, status: "" }]);
      setList(next);
      flash(t.restored);
      return true;
    } catch (e) {
      flash(t.failed + (e?.message || e));
      return false;
    } finally { setBusy(false); }
  };

  /* ── import: Odoo Excel or a JSON backup ── */
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      setBusy(true);
      const unitOf = (code) => normUnit(catalog.get(normalizeCode(code))?.uom);
      const { recipes, errors } = /\.json$/i.test(f.name) ? await parseRecipesJson(f) : await parseRecipesWorkbook(f, unitOf);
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

  /* ── export ── */
  const doExport = async (kind) => {
    setPanel(null);
    try {
      if (kind === "xlsx") await exportRecipesWorkbook(active, index, { issuesOf, gapsOf });
      else if (kind === "json") exportRecipesJson(list);
      else if (kind === "csv") {
        exportRecipesCsv(
          shown.map((x) => [x.r.code, x.r.name, x.r.yieldQty, x.r.uom, x.r.lines.length, x.depth, x.isSub ? "Sub-recipe" : "Dish",
            x.r.chef || "", x.r.date || "", x.r.status === "approved" ? "Approved" : "Draft", gapsOf(x.r).join(" "),
            x.issues.filter((i) => i.level !== "info").map((i) => i.id).join(" ")]),
          ["Code", "Product", "Batch", "Unit", "Ingredients", "Levels", "Type", "Chef", "Date", "Status", "Not in catalog", "Issues"],
        );
      } else if (kind === "print") {
        document.body.classList.add("rcp-printing-list");
        const done = () => { document.body.classList.remove("rcp-printing-list"); window.removeEventListener("afterprint", done); };
        window.addEventListener("afterprint", done);
        setTimeout(() => { window.print(); setTimeout(done, 1500); }, 50);
      }
    } catch (e) {
      flash(t.failed + (e?.message || e));
    }
  };


  const u = (x) => unitLabel(x, L);
  const statusTag = (x) => (x.r.status === "approved"
    ? <span className="tag ok">✅ {t.approved}</span>
    : <span className="tag draft">📝 {t.draft}</span>);
  const healthTag = (x) => (x.level === "ok" ? <span className="tag ok">🩺 {t.ok}</span>
    : <span className={`tag ${x.level === "error" ? "bad" : "gap"}`} title={x.issues.filter((i) => i.level !== "info").map((i) => t.hc[i.id](i.args)).join("\n")}>
      {x.level === "error" ? "⛔" : "⚠️"} {x.issues.filter((i) => i.level !== "info").map((i) => t.hcShort[i.id]).join(" · ")}
    </span>);
  const photo = (x, size) => show.photo && (
    <RecipePhoto media={media} code={x.r.code} name={nameOf(x.r.code, x.r.name)} size={size} canAdd={mayEdit} t={t}
      onSaved={() => flash(t.photoSaved)} onError={(m) => flash(t.failed + m)} />
  );

  /* ── one recipe, three layouts ── */
  const card = (x) => (
    <div key={x.r.id} role="button" tabIndex={0} className={`rc ${x.isSub ? "subr" : "dish"} lv-${x.level} ${current?.id === x.r.id ? "sel" : ""}`}
      onClick={() => openRecipe(x.r.code)} onKeyDown={(e) => { if (e.key === "Enter") openRecipe(x.r.code); }}>
      <div className="rc-h">
        {photo(x, 52)}
        <div style={{ minWidth: 0 }}>
          <div className="nm">{nameOf(x.r.code, x.r.name)}</div>
          <div className="rc-m" style={{ marginTop: 4 }}>
            {show.code && <span className="mono">{x.r.code}</span>}
            <span className={`tag ${x.isSub ? "sub" : "dish"}`}>{x.isSub ? `🍲 ${t.sub}` : `🍽️ ${t.dish}`}</span>
            {show.status && statusTag(x)}
          </div>
        </div>
      </div>
      {show.stats && (
        <div className="rc-n">
          <div><b>{fmtQty(x.r.yieldQty)} <em>{u(x.r.uom)}</em></b><small>{t.colYield}</small></div>
          <div><b>{x.r.lines.length}</b><small>{t.colLines}</small></div>
          <div><b>{x.depth}</b><small>{t.colLevels}</small></div>
        </div>
      )}
      {show.mix && (
        <div className="rc-k" title={KINDS.filter((k) => x.mix[k]).map((k) => `${KIND_LABEL[L][k]}: ${x.mix[k]}`).join(" · ")}>
          {KINDS.filter((k) => x.mix[k]).map((k) => (
            <i key={k} style={{ width: `${(x.mix[k] / x.r.lines.length) * 100}%`, background: KIND_COLOR[k] }} />
          ))}
        </div>
      )}
      {show.health && x.level !== "ok" && <div>{healthTag(x)}</div>}
      {(show.who || show.catalog) && (
        <div className="rc-f">
          {show.who && <span className="who">{x.r.chef ? `👨‍🍳 ${x.r.chef}` : ""}{x.r.date ? <span className="dt">📅 {x.r.date}</span> : null}</span>}
          {show.catalog && (x.gaps
            ? <span className="tag gap" title={t.gapsN(x.gaps)}>⚠️ {t.gapsShort(x.gaps)}</span>
            : <span className="tag ok">✅ {t.inCat}</span>)}
        </div>
      )}
    </div>
  );

  const tableView = (items) => (
    <div className="card tw">
      <table>
        <thead>
          <tr>
            <th>#</th>{show.code && <th>{t.colCode}</th>}<th>{t.colProduct}</th>
            {show.stats && <><th className="num">{t.colYield}</th><th className="num">{t.colLines}</th><th className="num">{t.colLevels}</th></>}
            {show.who && <><th>{t.colChef}</th><th>{t.colDate}</th></>}
            {show.status && <th>{t.fStatus}</th>}{show.health && <th>{t.fHealth}</th>}{show.catalog && <th>{t.colCatalog}</th>}
          </tr>
        </thead>
        <tbody>
          {items.map((x, i) => (
            <tr key={x.r.id} className={`row lv-${x.level} ${current?.id === x.r.id ? "sel" : ""}`} onClick={() => openRecipe(x.r.code)}>
              <td className="muted">{i + 1}</td>
              {show.code && <td><span className="mono">{x.r.code}</span></td>}
              <td>
                <div className="prod">
                  {photo(x, 40)}
                  <div><div className="nm">{nameOf(x.r.code, x.r.name)}</div><span className={`tag ${x.isSub ? "sub" : "dish"}`}>{x.isSub ? `🍲 ${t.sub}` : `🍽️ ${t.dish}`}</span></div>
                </div>
              </td>
              {show.stats && <>
                <td className="num"><b>{fmtQty(x.r.yieldQty)}</b> {u(x.r.uom)}</td>
                <td className="num">{x.r.lines.length}</td>
                <td className="num">{x.depth}</td>
              </>}
              {show.who && <><td>{x.r.chef || <span className="muted">—</span>}</td><td className="num">{x.r.date || <span className="muted">—</span>}</td></>}
              {show.status && <td>{statusTag(x)}</td>}
              {show.health && <td>{healthTag(x)}</td>}
              {show.catalog && <td>{x.gaps ? <span className="tag gap">⚠️ {x.gaps}</span> : <span className="tag ok">✅</span>}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const compactView = (items) => (
    <div className="card cl">
      {items.map((x) => (
        <div key={x.r.id} role="button" tabIndex={0} className={`cl-row ${x.isSub ? "subr" : "dish"} lv-${x.level} ${current?.id === x.r.id ? "sel" : ""}`}
          onClick={() => openRecipe(x.r.code)} onKeyDown={(e) => { if (e.key === "Enter") openRecipe(x.r.code); }}>
          {photo(x, 34)}
          <span className="nm">{nameOf(x.r.code, x.r.name)}</span>
          {show.code && <span className="mono">{x.r.code}</span>}
          {show.stats && <span className="cl-y">{fmtQty(x.r.yieldQty)} {u(x.r.uom)} · {x.r.lines.length} {t.colLines}</span>}
          {show.status && (x.r.status === "approved" ? <span title={t.approved}>✅</span> : <span title={t.draft}>📝</span>)}
          {show.health && x.level !== "ok" && <span title={x.issues.map((i) => t.hcShort[i.id]).join(" · ")}>{x.level === "error" ? "⛔" : "⚠️"}</span>}
          {show.catalog && x.gaps > 0 && <span className="tag gap">{x.gaps}</span>}
        </div>
      ))}
    </div>
  );

  const renderItems = (items) => (prefs.view === "table" ? tableView(items) : prefs.view === "compact" ? compactView(items) : <div className="grid">{items.map(card)}</div>);

  const Toggle = ({ k, label }) => (
    <label className="tg"><input type="checkbox" checked={!!show[k]} onChange={(e) => setPrefs((p) => ({ ...p, show: { ...p.show, [k]: e.target.checked } }))} /> {label}</label>
  );
  const Seg = ({ value, opts, onPick }) => (
    <div className="seg">{opts.map(([v, label]) => <button key={v} type="button" className={value === v ? "on" : ""} onClick={() => onPick(v)}>{label}</button>)}</div>
  );

  return (
    <div className={`rcp rcp ${prefs.density === "dense" ? "dense" : ""}`} dir={L === "ar" ? "rtl" : "ltr"}>
      <style>{RECIPES_CSS}</style>

      <div className="hero noprint">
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
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.json" style={{ display: "none" }} onChange={onFile} />
          </div>
        </div>

        <div className="stats">
          {[
            ["all", t.stRecipes, stats.all, "#0369a1"],
            ["dishes", t.stDishes, stats.dishes, "#0284c7"],
            ["subs", t.stSubs, stats.subs, "#7c3aed"],
            [null, t.stRaw, stats.raw, "#16a34a"],
            ["approved", t.stApproved, stats.approved, "#15803d"],
            ["issues", t.stIssues, stats.issues, "#dc2626"],
            ["missing", t.stMissing, stats.missing, "#d97706"],
          ].map(([f, label, n, c]) => (
            <button key={label} type="button" className={`stat ${f && filter === f ? "on" : ""}`}
              onClick={() => f && setFilter(filter === f ? "all" : f)} style={{ "--c": c, cursor: f ? "pointer" : "default" }}>
              <b>{n}</b><span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {offline && <div className="note warn noprint">{t.offline}</div>}
      {!offline && !loading && !can(SECTION, "write") && !can(SECTION, "edit") && <div className="note info noprint">{t.noPerm}</div>}

      <div className="bar noprint">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`🔍 ${t.search}`} />
        <select value={filter.startsWith("hc:") ? filter : filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">{t.fAll}</option>
          <option value="dishes">{t.fDishes}</option>
          <option value="subs">{t.fSubs}</option>
          <option value="approved">{t.fApproved}</option>
          <option value="draft">{t.fDraft}</option>
          <option value="issues">{t.fIssues}</option>
          <option value="missing">{t.fMissing}</option>
          {health.map((h) => <option key={h.id} value={`hc:${h.id}`}>🩺 {t.hcShort[h.id]} ({h.n})</option>)}
        </select>
        <div className="tools">
          <button type="button" className={`b ${panel === "view" ? "on" : ""}`} onClick={() => setPanel(panel === "view" ? null : "view")}>{t.viewBtn}</button>
          <button type="button" className={`b ${panel === "export" ? "on" : ""}`} onClick={() => setPanel(panel === "export" ? null : "export")}>{t.exportBtn}</button>
          <button type="button" className={`b ${panel === "health" ? "on" : ""} ${stats.issues ? "warnb" : ""}`} onClick={() => setPanel(panel === "health" ? null : "health")}>
            {t.healthBtn}{stats.issues ? ` (${stats.issues})` : " ✓"}
          </button>
          {(disabledList.length > 0 || mayDisable) && (
            <button type="button" className={`b ${panel === "disabled" ? "on" : ""}`} onClick={() => setPanel(panel === "disabled" ? null : "disabled")}>
              {t.disabledBtn(disabledList.length)}
            </button>
          )}
          <button type="button" className="b" disabled={loading} onClick={load} title={syncedAt ? t.synced(hhmm(syncedAt)) : ""}>
            {loading ? t.syncing : t.refresh}
          </button>
          {syncedAt && !loading && <span className="sync">● {t.synced(hhmm(syncedAt))}</span>}
        </div>
      </div>

      {panel === "view" && (
        <div className="card pnl noprint">
          <div className="pgrid">
            <div><h4>{t.vTitle}</h4><Seg value={prefs.view} opts={[["cards", t.vCards], ["table", t.vTable], ["compact", t.vCompact]]} onPick={(v) => setPrefs({ view: v })} /></div>
            <div><h4>{t.density}</h4><Seg value={prefs.density} opts={[["normal", t.dNormal], ["dense", t.dDense]]} onPick={(v) => setPrefs({ density: v })} /></div>
            <div>
              <h4>{t.groupBy}</h4>
              <select value={prefs.groupBy} onChange={(e) => setPrefs({ groupBy: e.target.value })}>
                {[["none", t.gNone], ["type", t.gType], ["chef", t.gChef], ["month", t.gMonth], ["status", t.gStatus], ["health", t.gHealth]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <h4>{t.sortBy}</h4>
              <select value={prefs.sort} onChange={(e) => setPrefs({ sort: e.target.value })}>
                {[["name", t.sortName], ["code", t.sortCode], ["lines", t.sortLines], ["date", t.sortDate], ["health", t.sortHealth]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          <h4 style={{ marginTop: 12 }}>{t.fields}</h4>
          <div className="tgs">
            <Toggle k="photo" label={t.fPhoto} /><Toggle k="code" label={t.fCode} /><Toggle k="stats" label={t.fStats} />
            <Toggle k="mix" label={t.fMix} /><Toggle k="who" label={t.fWho} /><Toggle k="status" label={t.fStatus} />
            <Toggle k="health" label={t.fHealth} /><Toggle k="catalog" label={t.fCatalog} />
          </div>
          <div style={{ marginTop: 10 }}><button type="button" className="b sm" onClick={resetPrefs}>↺ {t.resetView}</button></div>
        </div>
      )}

      {panel === "export" && (
        <div className="card pnl noprint">
          <div className="exl">
            <button type="button" className="ex" disabled={!active.length} onClick={() => doExport("xlsx")}><b>{t.exXlsx}</b><small>{t.exXlsxSub}</small></button>
            <button type="button" className="ex" disabled={!shown.length} onClick={() => doExport("csv")}><b>{t.exCsv}</b><small>{t.exCsvSub(shown.length)}</small></button>
            <button type="button" className="ex" disabled={!list.length} onClick={() => doExport("json")}><b>{t.exJson}</b><small>{t.exJsonSub}</small></button>
            <button type="button" className="ex" disabled={!shown.length} onClick={() => doExport("print")}><b>{t.exPrint}</b><small>{t.exCsvSub(shown.length)}</small></button>
          </div>
        </div>
      )}

      {panel === "health" && (
        <div className="card pnl noprint">
          <h4>🩺 {t.hcTitle}</h4>
          {!health.filter((h) => h.level !== "info").length ? (
            <div className="note info" style={{ margin: "6px 0 0" }}>✅ {t.hcAllGood}</div>
          ) : null}
          <div className="hcl">
            {health.map((h) => (
              <button key={h.id} type="button" className={`hc hc-${h.level} ${filter === `hc:${h.id}` ? "on" : ""}`}
                onClick={() => setFilter(filter === `hc:${h.id}` ? "all" : `hc:${h.id}`)}>
                <b>{h.n}</b>
                <span>{h.level === "error" ? "⛔" : h.level === "warn" ? "⚠️" : "📝"} {t.hcShort[h.id]}</span>
                <small>{h.level === "error" ? t.hcErrors : h.level === "warn" ? t.hcWarns : t.hcInfo} · {t.hcShow}</small>
              </button>
            ))}
          </div>
        </div>
      )}

      {panel === "disabled" && (
        <div className="card pnl noprint">
          <h4>🚫 {t.disabledTitle}</h4>
          <div className="muted small" style={{ marginBottom: 8 }}>{t.disabledHint}</div>
          {!disabledList.length ? <div className="muted">{t.disabledEmpty}</div> : (
            <div className="hist">
              {disabledList.map((r) => (
                <div key={r.id} className="hv off">
                  <div className="prod">
                    <RecipePhoto media={media} code={r.code} name={nameOf(r.code, r.name)} size={40} t={t} />
                    <div>
                      <b>{nameOf(r.code, r.name)}</b> <span className="mono">{r.code}</span>
                      <div className="muted small">🚫 {dt(r.disabledAt)}{r.disabledBy ? ` · ${r.disabledBy}` : ""} · {fmtQty(r.yieldQty)} {u(r.uom)} · {t.impLines(r.lines.length)}</div>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button type="button" className="b sm" onClick={() => openRecipe(r.code)}>{t.open}</button>
                    {mayDisable && <button type="button" className="b sm okw" disabled={busy} onClick={() => setDisabled(r, false)}>{t.enable}</button>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="legend noprint">
        {KINDS.map((k) => <span key={k} className={`kind k-${k}`}>{KIND_ICON[k]} {KIND_LABEL[L][k]}</span>)}
      </div>

      <div className="rcp-list">
        {loading && !list.length ? (
          <div className="emptybox">{t.loading}</div>
        ) : !shown.length ? (
          <div className="emptybox">
            {list.length ? t.noMatch : <>{t.empty}{mayWrite && <div style={{ marginTop: 14 }}><button type="button" className="b pri" onClick={() => fileRef.current?.click()}>{t.import}</button></div>}</>}
          </div>
        ) : groups.map((g) => (
          <section key={g.key || "all"} className="grp">
            {g.label && <h3 className="gh">{g.label} <span>{g.items.length}</span></h3>}
            {renderItems(g.items)}
          </section>
        ))}
      </div>

      {current && (
        <RecipeDetail
          recipe={current} list={list} index={index} media={media} inCatalog={inCatalog} lang={L} nameOf={nameOf}
          canEdit={mayEdit} canDisable={mayDisable} busy={busy}
          issues={rows.find((x) => x.r.id === current.id)?.issues || []}
          onEdit={() => setEditing(current)} onDisable={(off) => setDisabled(current, off)}
          onApprove={(on) => setApproval(current, on)} onRestore={(v) => restoreVersion(v, current)}
          onOpen={openRecipe} onClose={closeRecipe} onFlash={flash}
        />
      )}

      {editing && (
        <RecipeEditor
          initial={editing.id ? editing : null} list={list} options={options} lang={L} nameOf={nameOf}
          onCancel={() => setEditing(null)} onSave={save}
        />
      )}

      {imp && (
        <div className="modal" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setImp(null); }}>
          <div className="mbox" role="dialog" aria-label={t.impTitle}>
            <h2>📥 {t.impTitle}</h2>
            <div className="mbody">
              {imp.errors.length > 0 && (
                <div className="note warn"><b>{t.impWarn}:</b> {imp.errors.slice(0, 12).join(" · ")}{imp.errors.length > 12 ? ` · +${imp.errors.length - 12}` : ""}</div>
              )}
              {[["new", t.impNew, "k-raw"], ["changed", t.impChanged, "k-oil"], ["same", t.impSame, "k-pack"]].map(([k, label, cls]) => {
                const items = imp.plan.filter((p) => p.kind === k);
                if (!items.length) return null;
                return (
                  <div key={k} className={`imp-sec ${cls}`}>
                    <h4>{label} ({items.length})</h4>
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
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
