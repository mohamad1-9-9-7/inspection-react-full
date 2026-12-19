// src/pages/recipes/RecipeDetail.jsx
//
// One recipe: the finished product (with its catalog photo), the batch
// calculator — type the final weight and every raw material follows its
// percentage — this level's ingredients (sub-recipes open inline), the full
// raw-material explosion, allergens rolled up from the catalog and the
// recipes that use this product.

import React, { useEffect, useMemo, useState } from "react";
import { allergenOf, allergensOf } from "../../utils/productMedia";
import {
  analyse, explode, factorFor, fetchRecipeHistory, fmtPct, fmtQty, isWeightUnit, KINDS, lineKind, subRecipeOf, toNum, usedIn,
} from "./recipesApi";
import { KIND_ICON, KIND_LABEL, T, unitLabel } from "./recipesText";
import { KIND_COLOR } from "./recipesCss";
import { exportRecipeSheet } from "./recipesExport";
import RecipePhoto from "./RecipePhoto";

/* % with a bar in the ingredient's own colour (the row's --kc). */
const Pct = ({ pct }) => (pct == null ? <span className="muted">—</span> : (
  <div className="pct"><b>{fmtPct(pct)}</b><div className="pbar"><i style={{ width: `${Math.min(100, pct)}%` }} /></div></div>
));

export default function RecipeDetail({
  recipe, list, index, media, inCatalog, lang, nameOf = (c, n) => n, canEdit, canDisable, busy, issues = [],
  onEdit, onDisable, onApprove, onRestore, onOpen, onClose, onFlash = () => {},
}) {
  const [hist, setHist] = useState(null); // null = closed, [] = loaded
  const [histLoading, setHistLoading] = useState(false);
  const toggleHist = async () => {
    if (hist) { setHist(null); return; }
    setHistLoading(true);
    try { setHist(await fetchRecipeHistory(recipe.id)); } catch { setHist([]); } finally { setHistLoading(false); }
  };
  useEffect(() => { setHist(null); }, [recipe.id, recipe.at]);
  const dt = (iso) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
  const photo = (code, name, size, label) => (
    <RecipePhoto media={media} code={code} name={name} size={size} canAdd={canEdit} t={T[lang]} label={label}
      onSaved={() => onFlash(T[lang].photoSaved)} onError={(m) => onFlash(T[lang].failed + m)} />
  );
  const realIssues = issues.filter((i) => i.level !== "info");
  const t = T[lang];
  const u = (x) => unitLabel(x, lang);
  const U = (x) => <span className={`unit u-${x}`}>{u(x)}</span>;
  const kindOf = (l) => lineKind(l, index);
  const Kind = ({ k }) => <span className={`kind k-${k}`}>{KIND_ICON[k]} {KIND_LABEL[lang][k]}</span>;
  const [target, setTarget] = useState(String(recipe.yieldQty || ""));
  const [tab, setTab] = useState("level");
  const [open, setOpen] = useState({});
  useEffect(() => { setTarget(String(recipe.yieldQty || "")); setOpen({}); }, [recipe.id, recipe.yieldQty]);

  const factor = factorFor(recipe, target);
  const lvl = useMemo(() => analyse(recipe, factor), [recipe, factor]);
  const raw = useMemo(() => explode(recipe, index, factor), [recipe, index, factor]);
  const parents = useMemo(() => usedIn(list, recipe.code), [list, recipe.code]);

  /* Allergens: the product's own + every raw material's, from the catalog. */
  const allergens = useMemo(() => {
    const m = new Map();
    const add = (code, from) => allergensOf(media, code).forEach((a) => {
      const e = m.get(a) || new Set();
      e.add(from);
      m.set(a, e);
    });
    add(recipe.code, nameOf(recipe.code, recipe.name));
    raw.lines.forEach((l) => add(l.code, nameOf(l.code, l.name)));
    (recipe.lines || []).forEach((l) => add(l.code, nameOf(l.code, l.name)));
    return [...m.entries()];
  }, [media, raw, recipe, nameOf]);

  const presets = [0.5, 1, 2, 3].map((k) => toNum(recipe.yieldQty) * k).filter((v) => v > 0);
  const weighs = isWeightUnit(recipe.uom);

  const doPrint = () => {
    document.body.classList.add("rcp-printing");
    const done = () => { document.body.classList.remove("rcp-printing"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();
    setTimeout(done, 1500);
  };

  const codeCell = (code) => (
    <span className="mono">{code || "—"}{code && !inCatalog(code) && <span title={t.notInCat}> ⚠️</span>}</span>
  );

  return (
    <div className="ov" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="drawer rcp-sheet" role="dialog" aria-label={nameOf(recipe.code, recipe.name)}>
        <div className={`dtop ${parents.length ? "subr" : ""}`}>
        <div className="dhead">
          <div className="dprod">
            {photo(recipe.code, nameOf(recipe.code, recipe.name), 76, true)}
            <div>
              <h2>{nameOf(recipe.code, recipe.name)}</h2>
              <div className="meta">
                <span className="mono">{recipe.code}</span>
                <span className={`tag ${inCatalog(recipe.code) ? "ok" : "gap"}`}>{inCatalog(recipe.code) ? `📦 ${t.inCat}` : `⚠️ ${t.notInCat}`}</span>
                <span className={`tag ${parents.length ? "sub" : "dish"}`}>{parents.length ? `🍲 ${t.sub}` : `🍽️ ${t.dish}`}</span>
                <span className="tag yield">⚖️ {fmtQty(recipe.yieldQty)} {u(recipe.uom)}</span>
                {recipe.status === "approved"
                  ? <span className="tag ok" title={t.approveHint}>✅ {t.approvedBy(recipe.approvedBy || "—", dt(recipe.approvedAt))}</span>
                  : <span className="tag draft" title={t.approveHint}>📝 {t.draft}</span>}
                {recipe.ref && <span className="muted small">{t.source}: {recipe.ref}</span>}
              </div>
            </div>
          </div>
          <div className="acts noprint">
            <button type="button" className="b" onClick={doPrint}>{t.print}</button>
            <button type="button" className="b" onClick={() => exportRecipeSheet(recipe, index, target).catch((e) => onFlash(t.failed + (e?.message || e)))}>{t.exSheet}</button>
            <button type="button" className="b" onClick={toggleHist}>{t.history}</button>
            {canEdit && !recipe.disabled && (recipe.status === "approved"
              ? <button type="button" className="b" disabled={busy} onClick={() => onApprove(false)}>{t.unapprove}</button>
              : <button type="button" className="b okw" disabled={busy || realIssues.some((i) => i.level === "error")} onClick={() => onApprove(true)}>{t.approve}</button>)}
            {canEdit && <button type="button" className="b" onClick={onEdit}>{t.edit}</button>}
            {canDisable && (recipe.disabled
              ? <button type="button" className="b" disabled={busy} onClick={() => onDisable(false)}>{t.enable}</button>
              : <button type="button" className="b red" disabled={busy} onClick={() => onDisable(true)}>{t.disable}</button>)}
            <button type="button" className="b" onClick={onClose}>{t.close}</button>
          </div>
        </div>
        </div>
        <div className="dbody">

        {recipe.disabled && (
          <div className="note err noprint" style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
            <span>🚫 {t.disabledBanner(recipe.disabledBy, dt(recipe.disabledAt))} {t.disabledHint}</span>
            {canDisable && <button type="button" className="b sm okw" disabled={busy} onClick={() => onDisable(false)}>{t.enable}</button>}
          </div>
        )}

        {realIssues.length > 0 && (
          <div className={`note ${realIssues.some((i) => i.level === "error") ? "err" : "warn"} noprint`}>
            <b>🩺 {t.issues}:</b>
            <ul className="iss">{realIssues.map((i) => <li key={i.id + JSON.stringify(i.args)}>{i.level === "error" ? "⛔" : "⚠️"} {t.hc[i.id](i.args)}</li>)}</ul>
          </div>
        )}

        {hist && (
          <div className="card blk noprint">
            <h3>🕘 {t.histTitle}</h3>
            {!hist.length ? <div className="muted">{t.histEmpty}</div> : (
              <div className="hist">
                {hist.map((v, k) => (
                  <div key={k} className="hv">
                    <div>
                      <b>{dt(v.replacedAt)}</b>{v.replacedBy ? ` · ${v.replacedBy}` : ""}
                      <span className="tag dish" style={{ marginInlineStart: 6 }}>{v.action === "approval" ? t.actApproval : v.action === "deleted" ? t.actDeleted : v.action === "disabled" ? t.disable : v.action === "enabled" ? t.enable : t.actEdited}</span>
                      <div className="muted small">{fmtQty(v.yieldQty)} {u(v.uom)} · {t.impLines(v.lines.length)}{v.status === "approved" ? ` · ✅ ${t.approved}` : ""}</div>
                    </div>
                    {canEdit && <button type="button" className="b sm" disabled={busy} onClick={() => onRestore(v)}>{t.restore}</button>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {histLoading && <div className="muted noprint" style={{ marginBottom: 10 }}>{t.loadingHist}</div>}

        {/* ⚖️ batch calculator */}
        <div className="card calc">
          <h3>{t.calcTitle}</h3>
          <p>{t.calcHint}</p>
          <div className="crow">
            <div className="fld">
              <label>{t.finalWeight}</label>
              <div className="big">
                <input type="number" inputMode="decimal" min="0" step="any" value={target}
                  onChange={(e) => setTarget(e.target.value)} />
                <span>{u(recipe.uom)}</span>
              </div>
            </div>
            <div className="kpi c-blue"><small>{t.baseBatch}</small><b>{fmtQty(recipe.yieldQty)} {u(recipe.uom)}</b></div>
            <div className="kpi c-violet"><small>{t.factor}</small><b>× {fmtQty(factor, 3)}</b></div>
            {lvl.totalKg > 0 && (
              <div className="kpi c-green"><small>{t.totalIn}</small><b>{fmtQty(lvl.scaledKg, 2)} {u("KG")}</b></div>
            )}
            {lvl.processYield != null && (
              <div className="kpi c-teal" title={t.approx}><small>{t.processYield}</small><b>{fmtPct(lvl.processYield)}</b></div>
            )}
            <div className="chips noprint">
              {presets.map((v) => (
                <button key={v} type="button" className={`chip ${Math.abs(toNum(target) - v) < 1e-9 ? "on" : ""}`}
                  onClick={() => setTarget(String(Math.round(v * 1000) / 1000))}>
                  {fmtQty(v)} {u(recipe.uom)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {(() => {
          const kg = {};
          raw.lines.forEach((l) => { if (l.kg) { const k = lineKind(l); kg[k] = (kg[k] || 0) + l.kg; } });
          const tot = Object.values(kg).reduce((a, b) => a + b, 0);
          if (!tot) return null;
          return (
            <div className="card blk">
              <div className="mixbar">
                {KINDS.filter((k) => kg[k]).map((k) => (
                  <i key={k} title={`${KIND_LABEL[lang][k]} ${fmtPct((kg[k] / tot) * 100)}`} style={{ width: `${(kg[k] / tot) * 100}%`, background: KIND_COLOR[k] }} />
                ))}
              </div>
              <div className="legend" style={{ margin: 0 }}>
                {KINDS.filter((k) => kg[k]).map((k) => (
                  <span key={k} className={`kind k-${k}`}>{KIND_ICON[k]} {KIND_LABEL[lang][k]} · {fmtPct((kg[k] / tot) * 100)}</span>
                ))}
              </div>
            </div>
          );
        })()}

        <div className="tabs noprint">
          <button type="button" className={`chip ${tab === "level" ? "on" : ""}`} onClick={() => setTab("level")}>{t.tabLevel} ({recipe.lines.length})</button>
          <button type="button" className={`chip ${tab === "raw" ? "on" : ""}`} onClick={() => setTab("raw")}>{t.tabRaw} ({raw.lines.length})</button>
        </div>

        {raw.loops.length > 0 && <div className="note err">{t.loop} {raw.loops.join(" · ")}</div>}

        {tab === "level" ? (
          <div className="card tw" style={{ marginBottom: 14 }}>
            <table>
              <thead>
                <tr>
                  <th>{t.cNo}</th><th>{t.cCode}</th><th>{t.cItem}</th><th>{t.cUnit}</th>
                  <th className="num">{t.cBase}</th><th className="num">{t.cPct}</th>
                  <th className="num">{t.cPer(u(recipe.uom))}</th><th className="num hi">{t.cBatch}</th>
                </tr>
              </thead>
              <tbody>
                {lvl.lines.map((l, i) => {
                  const sub = subRecipeOf(index, l.code);
                  const isOpen = !!open[i];
                  const subA = sub && isOpen ? analyse(sub, toNum(sub.yieldQty) > 0 ? l.scaled / toNum(sub.yieldQty) : 1) : null;
                  return (
                    <React.Fragment key={`${l.code}-${i}`}>
                      <tr className={`ing k-${kindOf(l)} ${sub ? "subrow" : ""}`}>
                        <td className="muted">{i + 1}</td>
                        <td>{codeCell(l.code)}</td>
                        <td>
                          <div className="prod">
                          {photo(l.code, nameOf(l.code, l.name), 40)}
                          <div>
                          <div className="nm">{nameOf(l.code, l.name)}</div>
                          <div style={{ marginTop: 3 }}><Kind k={kindOf(l)} /></div>
                          {sub && (
                            <div className="noprint" style={{ display: "flex", gap: 10, marginTop: 2 }}>
                              <button type="button" className="lnk" onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))}>
                                {isOpen ? t.collapse : t.expand}
                              </button>
                              <button type="button" className="lnk" onClick={() => onOpen(sub.code)}>{t.openSub} ↗</button>
                            </div>
                          )}
                          {l.kg == null && <div className="muted small">{t.counted}</div>}
                          </div>
                          </div>
                        </td>
                        <td>{U(l.uom)}</td>
                        <td className="num">{fmtQty(l.qty, 4)}</td>
                        <td className="num"><Pct pct={l.pctMix} /></td>
                        <td className="num">{l.perUnit != null ? fmtQty(l.perUnit, 4) : "—"}</td>
                        <td className="num hi">{fmtQty(l.scaled, 3)} {u(l.uom)}</td>
                      </tr>
                      {subA && subA.lines.map((c, k) => (
                        <tr key={`c-${i}-${k}`} className={`child ing k-${kindOf(c)}`}>
                          <td className="muted">{i + 1}.{k + 1}</td>
                          <td>{codeCell(c.code)}</td>
                          <td>↳ {nameOf(c.code, c.name)}{subRecipeOf(index, c.code) && <span className="tag sub" style={{ marginInlineStart: 6 }}>{t.sub}</span>}</td>
                          <td>{U(c.uom)}</td>
                          <td className="num">{fmtQty(c.qty, 4)}</td>
                          <td className="num"><Pct pct={c.pctMix} /></td>
                          <td className="num">—</td>
                          <td className="num hi">{fmtQty(c.scaled, 3)} {u(c.uom)}</td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
                <tr className="tot">
                  <td colSpan={4}>{t.totalIn}</td>
                  <td className="num">{lvl.totalKg > 0 ? `${fmtQty(lvl.totalKg, 3)} ${u("KG")}` : "—"}</td>
                  <td className="num">{lvl.totalKg > 0 ? "100%" : "—"}</td>
                  <td className="num">{weighs && lvl.totalKg > 0 && toNum(recipe.yieldQty) > 0 ? fmtQty(lvl.totalKg / toNum(recipe.yieldQty), 4) : "—"}</td>
                  <td className="num hi">{lvl.totalKg > 0 ? `${fmtQty(lvl.scaledKg, 3)} ${u("KG")}` : "—"}</td>
                </tr>
                <tr className="tot out">
                  <td colSpan={7}>{t.yieldOut}</td>
                  <td className="num hi">{fmtQty(toNum(target) || recipe.yieldQty, 3)} {u(recipe.uom)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="card tw" style={{ marginBottom: 14 }}>
            <div className="note info" style={{ margin: 10 }}>{t.rawHint}</div>
            <table>
              <thead>
                <tr>
                  <th>{t.cNo}</th><th>{t.cCode}</th><th>{t.cItem}</th><th>{t.cUnit}</th>
                  <th className="num">{t.cPct}</th><th className="num hi">{t.cBatch}</th><th>{t.cVia}</th>
                </tr>
              </thead>
              <tbody>
                {raw.lines.map((l, i) => (
                  <tr key={`${l.code}-${i}`} className={`ing k-${lineKind(l)}`}>
                    <td className="muted">{i + 1}</td>
                    <td>{codeCell(l.code)}</td>
                    <td><div className="prod">{photo(l.code, nameOf(l.code, l.name), 40)}<div><div className="nm">{nameOf(l.code, l.name)}</div><div style={{ marginTop: 3 }}><Kind k={lineKind(l)} /></div>{l.kg == null && <div className="muted small">{t.counted}</div>}</div></div></td>
                    <td>{U(l.uom)}</td>
                    <td className="num"><Pct pct={l.pctMix} /></td>
                    <td className="num hi">{fmtQty(l.qty, 3)} {u(l.uom)}</td>
                    <td className="small muted">{l.via.map((c) => { const s = subRecipeOf(index, c); return s ? nameOf(s.code, s.name) : c; }).join(", ")}</td>
                  </tr>
                ))}
                <tr className="tot">
                  <td colSpan={4}>{t.totalIn}</td>
                  <td className="num">{raw.totalKg > 0 ? "100%" : "—"}</td>
                  <td className="num hi">{raw.totalKg > 0 ? `${fmtQty(raw.totalKg, 3)} ${u("KG")}` : "—"}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}
        <div className="muted small" style={{ margin: "-6px 0 14px" }}>{t.approx}</div>

        <div className="grid2">
          <div className="card blk">
            <h3>⚠️ {t.allergens}</h3>
            {allergens.length ? (
              <div className="chips" style={{ marginTop: 6 }}>
                {allergens.map(([a, from]) => (
                  <span key={a} className="alg" title={[...from].join("\n")}>{allergenOf(a).icon} {allergenOf(a).label}</span>
                ))}
              </div>
            ) : <div className="muted small">{t.noAllergens}</div>}
          </div>
          <div className="card blk">
            <h3>🔗 {t.usedIn}</h3>
            {parents.length ? (
              <div className="chips" style={{ marginTop: 6 }}>
                {parents.map((p) => (
                  <button key={p.id} type="button" className="chip" onClick={() => onOpen(p.code)}>{nameOf(p.code, p.name)}</button>
                ))}
              </div>
            ) : <div className="muted small">{t.notUsed}</div>}
          </div>
          {(recipe.notes || recipe.at) && (
            <div className="card blk">
              {recipe.notes && <><h3>📝 {t.notes}</h3><div style={{ whiteSpace: "pre-wrap" }}>{recipe.notes}</div></>}
              {recipe.at && (
                <div className="muted small" style={{ marginTop: 6 }}>
                  {t.lastChange}: {new Date(recipe.at).toLocaleString("en-GB")}{recipe.by ? ` · ${recipe.by}` : ""}
                </div>
              )}
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
