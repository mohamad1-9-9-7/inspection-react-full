// src/pages/monitor/branches/pos19/_shared/PhoneCards.jsx
// ───────────────────────────────────────────────────────────────────────────
// Phone layout for every Al Warqa Kitchen input sheet — without touching the
// sheets. On a narrow screen each table row becomes a card: the header row is
// hidden and every cell carries its column name above the box (data-label,
// worked out from the <thead>, including two-row headers with colSpan /
// rowSpan, e.g. "8:00 AM · Temp (°C)"). Bigger touch targets, 16px inputs
// (no iOS zoom). Desktop is untouched.
//
// A table that must stay a table (a header/doc-control grid) opts out with
// data-no-cards on the <table> or any ancestor.
// ───────────────────────────────────────────────────────────────────────────
import React, { useEffect, useRef, useState } from "react";

export const PHONE_MAX = 760;

export function usePhone(max = PHONE_MAX) {
  const query = `(max-width: ${max}px)`;
  const [on, setOn] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return undefined;
    const fn = () => setOn(mq.matches);
    fn();
    mq.addEventListener ? mq.addEventListener("change", fn) : mq.addListener(fn);
    return () => (mq.removeEventListener ? mq.removeEventListener("change", fn) : mq.removeListener(fn));
  }, [query]);
  return on;
}

const text = (el) => String(el?.textContent || "").replace(/\s+/g, " ").replace(/ⓘ/g, "").trim();

/** Column labels from a <thead>: one string per column. */
export function headerLabels(thead) {
  if (!thead) return [];
  const grid = []; // grid[row][col] = label text
  Array.from(thead.rows).forEach((tr, r) => {
    grid[r] = grid[r] || [];
    let c = 0;
    Array.from(tr.cells).forEach((cell) => {
      while (grid[r][c] !== undefined) c += 1;
      const span = Math.max(1, cell.colSpan || 1);
      const down = Math.max(1, cell.rowSpan || 1);
      const t = text(cell);
      for (let dr = 0; dr < down; dr += 1) {
        grid[r + dr] = grid[r + dr] || [];
        for (let dc = 0; dc < span; dc += 1) grid[r + dr][c + dc] = dr === 0 ? t : null; // null = same cell spanning down
      }
      c += span;
    });
  });
  const cols = Math.max(0, ...grid.map((row) => row.length));
  const out = [];
  for (let c = 0; c < cols; c += 1) {
    const parts = [];
    grid.forEach((row) => {
      const t = row[c];
      if (t && parts[parts.length - 1] !== t) parts.push(t);
    });
    out.push(parts.join(" · "));
  }
  return out;
}

/** Label every body cell of one table. */
function labelTable(table) {
  if (table.closest("[data-no-cards]")) return;
  const labels = headerLabels(table.tHead);
  if (!labels.length) return;
  table.setAttribute("data-cards", "1");
  Array.from(table.tBodies).forEach((tb) => {
    const taken = []; // rowSpan in the body: taken[row][col]
    Array.from(tb.rows).forEach((tr, r) => {
      taken[r] = taken[r] || [];
      let c = 0;
      Array.from(tr.cells).forEach((cell) => {
        while (taken[r][c]) c += 1;
        const span = Math.max(1, cell.colSpan || 1);
        const down = Math.max(1, cell.rowSpan || 1);
        for (let dr = 1; dr < down; dr += 1) {
          taken[r + dr] = taken[r + dr] || [];
          for (let dc = 0; dc < span; dc += 1) taken[r + dr][c + dc] = true;
        }
        const label = span > 1 ? "" : labels[c] || "";
        // the row-number column ("#", "SL", "No.") becomes the card heading
        const isIndex = c === 0 && /^(#|sl|s\.?\s?no\.?|no\.?)$/i.test(label);
        if (isIndex) cell.setAttribute("data-index", "1");
        else if (cell.hasAttribute("data-index")) cell.removeAttribute("data-index");
        if (label && !isIndex) {
          if (cell.getAttribute("data-label") !== label) cell.setAttribute("data-label", label);
        } else if (cell.hasAttribute("data-label")) {
          cell.removeAttribute("data-label");
        }
        c += span;
      });
    });
  });
}

/**
 * Wrap a sheet. On a phone, tables inside become cards (re-labelled whenever
 * rows are added / the sheet re-renders).
 */
export default function PhoneCards({ children, max = PHONE_MAX }) {
  const phone = usePhone(max);
  const ref = useRef(null);

  useEffect(() => {
    const root = ref.current;
    if (!phone || !root) return undefined;
    let raf = 0;
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => root.querySelectorAll("table").forEach(labelTable));
    };
    run();
    const mo = new MutationObserver((list) => {
      // only structure changes (rows added / removed) need a new pass
      if (list.some((m) => m.type === "childList")) run();
    });
    mo.observe(root, { childList: true, subtree: true });
    return () => { mo.disconnect(); cancelAnimationFrame(raf); };
  }, [phone]);

  return (
    <div ref={ref} className={phone ? "p19-cards" : undefined}>
      {phone && <style>{CSS}</style>}
      {children}
    </div>
  );
}

const CSS = `
#root .p19-cards table[data-cards] { width: 100% !important; min-width: 0 !important; max-width: 100% !important; table-layout: auto !important; border: none !important; border-collapse: separate !important; background: transparent !important; }
#root .p19-cards table[data-cards] > colgroup { display: none !important; }
#root .p19-cards table[data-cards] > thead { display: none !important; }
#root .p19-cards table[data-cards] > tbody,
#root .p19-cards table[data-cards] > tfoot { display: block !important; width: 100% !important; }
#root .p19-cards table[data-cards] > tbody > tr,
#root .p19-cards table[data-cards] > tfoot > tr {
  display: block !important; width: auto !important; margin: 0 0 12px !important; padding: 8px 10px !important;
  border: 1px solid #dbe3f4 !important; border-radius: 14px !important; background: #fff !important;
  box-shadow: 0 2px 10px rgba(15, 23, 42, .06) !important;
}
#root .p19-cards table[data-cards] > tbody > tr > td,
#root .p19-cards table[data-cards] > tbody > tr > th,
#root .p19-cards table[data-cards] > tfoot > tr > td {
  display: flex !important; flex-wrap: wrap !important; align-items: center !important; gap: 6px !important;
  width: auto !important; min-width: 0 !important; max-width: none !important; height: auto !important;
  border: none !important; border-bottom: 1px dashed #eef2f7 !important; padding: 7px 2px !important;
  text-align: left !important; white-space: normal !important; background-clip: padding-box !important;
}
#root .p19-cards table[data-cards] > tbody > tr > td:last-child { border-bottom: none !important; }
#root .p19-cards table[data-cards] td[data-label]::before,
#root .p19-cards table[data-cards] th[data-label]::before {
  content: attr(data-label); flex: 0 0 100%; font-weight: 800; color: #475569;
  font-size: calc(12px * var(--app-fs, 1)) !important; letter-spacing: .02em;
}
#root .p19-cards table[data-cards] > tbody > tr > td[data-index] {
  display: inline-flex !important; border-bottom: none !important; padding: 0 0 2px !important;
  font-weight: 900 !important; color: #1d4ed8 !important; background: transparent !important;
}
#root .p19-cards table[data-cards] > tbody > tr > td[data-index]::before { content: "#"; }
#root .p19-cards table[data-cards] td > *,
#root .p19-cards table[data-cards] th > * { flex: 1 1 auto; min-width: 0; max-width: 100%; }
#root .p19-cards table[data-cards] td > button,
#root .p19-cards table[data-cards] td > span { flex: 0 0 auto; }
#root .p19-cards input:not([type=checkbox]):not([type=radio]),
#root .p19-cards select,
#root .p19-cards textarea {
  font-size: calc(16px * var(--app-fs, 1)) !important; min-height: 42px !important; box-sizing: border-box !important;
}
#root .p19-cards button { min-height: 38px; }
#root .p19-cards [style*="overflow-x: auto"], #root .p19-cards [style*="overflow-x:auto"] { overflow-x: visible !important; }
`;
