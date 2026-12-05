// src/pages/shared/customerReturnsOrigins.jsx
//
// ORIGIN on the customer-returns pages is a drop-down: LOCAL first (most
// returns are local products), then the origins used most often in past
// records, most common first, then "Other…" for anything new — which, once
// saved, joins the list by itself.

import React, { useState } from "react";

export const DEFAULT_ORIGIN = "LOCAL";
const OTHER = "__other__";

/** One spelling per origin: trimmed, single spaces, upper case. */
export function normalizeOrigin(v) {
  return String(v ?? "").trim().replace(/\s+/g, " ").toUpperCase();
}

/** LOCAL, then every other origin in `items` by how often it is used. */
export function buildOriginOptions(items = [], max = 25) {
  const counts = new Map();
  for (const it of items) {
    const o = normalizeOrigin(it?.origin);
    if (!o || o === DEFAULT_ORIGIN) continue;
    counts.set(o, (counts.get(o) || 0) + 1);
  }
  const common = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([o]) => o);
  return [DEFAULT_ORIGIN, ...common];
}

/** The drop-down. A value outside the list shows as its own option, so an
 *  old record's origin is never lost; "Other…" opens a text box. */
export function OriginSelect({ value, onChange, options, style, inputStyle }) {
  const v = normalizeOrigin(value);
  const inList = !v || options.includes(v);
  const [typing, setTyping] = useState(false);

  if (typing) {
    return (
      <span style={{ display: "flex", gap: 4 }}>
        <input
          autoFocus
          style={{ ...(inputStyle || style), flex: 1, minWidth: 0 }}
          placeholder="Type the origin"
          value={value || ""}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          onBlur={() => { if (!String(value || "").trim()) setTyping(false); }}
        />
        <button
          type="button"
          title="Back to the list"
          onClick={() => setTyping(false)}
          style={{ border: "1px solid #cbd5e1", background: "#fff", borderRadius: 8, padding: "0 8px", cursor: "pointer" }}
        >
          ▾
        </button>
      </span>
    );
  }

  return (
    <select
      style={style}
      value={v || ""}
      onChange={(e) => {
        if (e.target.value === OTHER) { onChange(""); setTyping(true); return; }
        onChange(e.target.value);
      }}
    >
      {!v && <option value="">— Origin —</option>}
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
      {!inList && <option value={v}>{v}</option>}
      <option value={OTHER}>Other…</option>
    </select>
  );
}
