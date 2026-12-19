// src/pages/recipes/RecipeEditor.jsx
//
// Add / edit one recipe. The product and every ingredient are picked from the
// products catalog (plus the other recipes, so a sub-recipe that is not in the
// catalog yet can still be used); picking fills the name and the unit.
// The % column updates live while quantities are typed.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { analyse, fmtPct, normUnit, toNum, unitFromName } from "./recipesApi";
import { T, UNIT_OPTIONS, unitLabel } from "./recipesText";

/* Search the catalog + recipes by code or name; list-only pick. */
export function ItemSearch({ value, options, onPick, placeholder, autoFocus }) {
  const [q, setQ] = useState(null); // null = not typing → show the value
  const [sel, setSel] = useState(0);
  const box = useRef(null);
  const typing = q !== null;
  const hits = useMemo(() => {
    if (!typing) return [];
    const s = q.trim().toLowerCase();
    const list = !s ? options : options.filter((o) => o.code.toLowerCase().includes(s) || o.name.toLowerCase().includes(s) || (o.alt || "").includes(q.trim()));
    return list.slice(0, 40);
  }, [typing, q, options]);
  const pick = (o) => { onPick(o); setQ(null); };
  return (
    <div className="pick" ref={box}>
      <input
        value={typing ? q : value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onFocus={() => { setQ(""); setSel(0); }}
        onChange={(e) => { setQ(e.target.value); setSel(0); }}
        onBlur={() => setTimeout(() => setQ(null), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, hits.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
          else if (e.key === "Enter") { e.preventDefault(); if (hits[sel]) pick(hits[sel]); }
          else if (e.key === "Escape") setQ(null);
        }}
      />
      {typing && hits.length > 0 && (
        <div className="pop">
          {hits.map((o, i) => (
            <div key={`${o.code}-${i}`} className={i === sel ? "on" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
              <span className="mono" style={{ minWidth: 60 }}>{o.code || "—"}</span>
              <span>{o.label || o.name}</span>
              {o.recipe && <span className="tag sub">🍲</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const blankLine = () => ({ code: "", name: "", uom: "KG", qty: "" });

export default function RecipeEditor({ initial, list, options, lang, nameOf = (c, n) => n, onCancel, onSave }) {
  const t = T[lang];
  const [r, setR] = useState(() => ({
    id: initial?.id || "",
    code: initial?.code || "", name: initial?.name || "", uom: initial?.uom || "KG",
    yieldQty: initial?.yieldQty != null ? String(initial.yieldQty) : "",
    kitchen: initial?.kitchen || "", chef: initial?.chef || "", date: initial?.date || "",
    ref: initial?.ref || "", notes: initial?.notes || "",
    lines: initial?.lines?.length ? initial.lines.map((l) => ({ ...l, qty: String(l.qty) })) : [blankLine()],
  }));
  const [errs, setErrs] = useState([]);
  /* unsaved-changes guard: closing the window or the tab asks first */
  const startRef = useRef(null);
  if (startRef.current === null) startRef.current = JSON.stringify(r);
  const dirty = JSON.stringify(r) !== startRef.current;
  useEffect(() => {
    if (!dirty) return undefined;
    const h = (ev) => { ev.preventDefault(); ev.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);
  const cancel = () => { if (!dirty || window.confirm(t.unsaved)) onCancel(); };
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setR((x) => ({ ...x, [k]: v }));
  const setLine = (i, patch) => setR((x) => ({ ...x, lines: x.lines.map((l, k) => (k === i ? { ...l, ...patch } : l)) }));

  const live = useMemo(() => analyse({ ...r, yieldQty: toNum(r.yieldQty), lines: r.lines.map((l) => ({ ...l, qty: toNum(l.qty) })) }), [r]);
  const unitOf = (o) => normUnit(o.uom) || unitFromName(o.name);

  const submit = async () => {
    const e = [];
    if (!r.code || !r.name) e.push(t.needProduct);
    if (!(toNum(r.yieldQty) > 0)) e.push(t.needYield);
    const lines = r.lines.filter((l) => (l.code || l.name) && toNum(l.qty) > 0).map((l) => ({ ...l, qty: toNum(l.qty) }));
    if (!lines.length) e.push(t.needLines);
    if (r.code && list.some((x) => x.id !== r.id && x.code.toUpperCase() === r.code.toUpperCase())) e.push(t.dupCode);
    if (r.code && lines.some((l) => l.code.toUpperCase() === r.code.toUpperCase())) e.push(t.selfUse);
    setErrs(e);
    if (e.length) return;
    setBusy(true);
    try {
      const ref = [r.kitchen.trim().toUpperCase(), r.chef.trim() && `Chef ${r.chef.trim()}`, r.date.trim()].filter(Boolean).join(" · ");
      await onSave({ ...r, ref: ref || r.ref, yieldQty: toNum(r.yieldQty), lines, ...(initial ? { _baseAt: initial.at || "", status: initial.status, approvedBy: initial.approvedBy, approvedAt: initial.approvedAt } : {}) });
    } catch (err) {
      setErrs([String(err?.message || err)]);
      setBusy(false);
    }
  };

  return (
    <div className="modal" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) cancel(); }}>
      <div className="mbox" role="dialog" aria-label={initial ? t.editTitle : t.newTitle}>
        <h2>{initial ? `✏️ ${t.editTitle}` : `🍲 ${t.newTitle}`}</h2>
        <div className="mbody">
        <div className="fgrid">
          <div className="fld wide">
            <label>{t.product}</label>
            <ItemSearch
              value={r.code ? `${r.code} — ${nameOf(r.code, r.name)}` : ""}
              options={options.filter((o) => !o.recipe || o.code === r.code)}
              placeholder={t.pickProduct}
              onPick={(o) => setR((x) => ({ ...x, code: o.code, name: o.name, uom: unitOf(o) || x.uom }))}
              autoFocus={!initial}
            />
          </div>
          <div className="fld">
            <label>{t.yieldQty}</label>
            <input type="number" inputMode="decimal" min="0" step="any" value={r.yieldQty} onChange={(e) => set("yieldQty", e.target.value)} />
          </div>
          <div className="fld">
            <label>{t.unit}</label>
            <select value={r.uom} onChange={(e) => set("uom", e.target.value)}>
              <option value="">—</option>{[...new Set([...UNIT_OPTIONS, r.uom])].filter(Boolean).map((x) => <option key={x} value={x}>{unitLabel(x, lang)}</option>)}
            </select>
          </div>
          <div className="fld"><label>{t.kitchen}</label><input value={r.kitchen} onChange={(e) => set("kitchen", e.target.value)} /></div>
          <div className="fld"><label>{t.chef}</label><input value={r.chef} onChange={(e) => set("chef", e.target.value)} /></div>
          <div className="fld"><label>{t.date}</label><input value={r.date} placeholder="DD/MM/YYYY" onChange={(e) => set("date", e.target.value)} /></div>
        </div>

        <div className="card tw">
          <table>
            <thead>
              <tr>
                <th style={{ width: 34 }}>#</th>
                <th style={{ minWidth: 320 }}>{t.cItem}</th>
                <th style={{ width: 120 }}>{t.qty}</th>
                <th style={{ width: 110 }}>{t.unit}</th>
                <th className="num" style={{ width: 90 }}>{t.cPct}</th>
                <th style={{ width: 50 }} />
              </tr>
            </thead>
            <tbody>
              {r.lines.map((l, i) => (
                <tr key={i}>
                  <td className="muted">{i + 1}</td>
                  <td>
                    <ItemSearch
                      value={l.code || l.name ? `${l.code} — ${nameOf(l.code, l.name)}` : ""}
                      options={options.filter((o) => o.code !== r.code)}
                      placeholder={t.pickProduct}
                      onPick={(o) => setLine(i, { code: o.code, name: o.name, uom: unitOf(o) || l.uom })}
                    />
                  </td>
                  <td><input type="number" inputMode="decimal" min="0" step="any" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} /></td>
                  <td>
                    <select value={l.uom} onChange={(e) => setLine(i, { uom: e.target.value })}>
                      <option value="">—</option>{[...new Set([...UNIT_OPTIONS, l.uom])].filter(Boolean).map((x) => <option key={x} value={x}>{unitLabel(x, lang)}</option>)}
                    </select>
                  </td>
                  <td className="num">{live.lines[i]?.pctMix != null ? fmtPct(live.lines[i].pctMix) : "—"}</td>
                  <td>
                    <button type="button" className="b sm red" title={t.remove} aria-label={t.remove}
                      onClick={() => setR((x) => ({ ...x, lines: x.lines.length > 1 ? x.lines.filter((_, k) => k !== i) : [blankLine()] }))}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 8 }}>
          <button type="button" className="b" onClick={() => setR((x) => ({ ...x, lines: [...x.lines, blankLine()] }))}>{t.addLine}</button>
        </div>

        <div className="fld" style={{ marginTop: 12 }}>
          <label>{t.notes}</label>
          <textarea rows={2} value={r.notes} onChange={(e) => set("notes", e.target.value)} />
        </div>

        <div className="mfoot">
          {errs.length > 0 && <div className="errs">{errs.join(" · ")}</div>}
          <button type="button" className="b" disabled={busy} onClick={cancel}>{t.cancel}</button>
          <button type="button" className="b ok" disabled={busy} onClick={submit}>{busy ? t.saving : t.save}</button>
        </div>
        </div>
      </div>
    </div>
  );
}
