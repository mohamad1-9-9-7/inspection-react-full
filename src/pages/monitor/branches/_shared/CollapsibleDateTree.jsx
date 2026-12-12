// src/pages/monitor/branches/_shared/CollapsibleDateTree.jsx
// Date tree for the FTR 1 / FTR 2 Preloading viewers — now drawn by the shared
// DateTreeSidebar, so it looks like every other view's tree (year → month →
// day tiles; several records on one day show as separate tiles with their time).
//
// props (unchanged):
//   groupedNav: [{ year, months: [{ ym, days: [{ date, items: [...] }] }] }]
//   activeId:   id of the open item
//   onSelectItem(item)
//   onRefresh()
//   storageKey: no longer used (the tree opens on the open record's month)

import React, { useMemo } from "react";
import { DateTreeSidebar } from "./branchViewKit";

export default function CollapsibleDateTree({ groupedNav = [], activeId, onSelectItem, onRefresh }) {
  const { items, byKey } = useMemo(() => {
    const list = [];
    const map = new Map();
    groupedNav.forEach((y) => (y.months || []).forEach((m) => (m.days || []).forEach((d) => {
      (d.items || []).forEach((it, i) => {
        const key = String(it?.id || it?._id || `${d.date}#${i}`);
        map.set(key, it);
        list.push({ key, dateISO: d.date, label: String(d.date || "").split("-").reverse().join("/"), data: it });
      });
    })));
    return { items: list, byKey: map };
  }, [groupedNav]);

  const top = onRefresh ? (
    <button
      type="button"
      onClick={onRefresh}
      style={{
        width: "100%", marginBottom: 10, padding: "9px 12px", borderRadius: 10, border: "1px solid #0284c7",
        background: "linear-gradient(135deg,#38bdf8,#0284c7)", color: "#fff", fontWeight: 800, cursor: "pointer",
      }}
    >
      🔄 Refresh
    </button>
  ) : null;

  return (
    <DateTreeSidebar
      items={items}
      activeKey={activeId != null ? String(activeId) : null}
      onPick={(it) => onSelectItem?.(byKey.get(it.key))}
      title="📅 Report dates"
      emptyText="No saved reports yet."
      topSlot={top}
      maxHeight={560}
    />
  );
}
