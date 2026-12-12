// src/pages/monitor/branches/pos19/_shared/carryOver.jsx
// ───────────────────────────────────────────────────────────────────────────
// Rows still open from earlier days (a defrost that takes a day or two, a
// batch cooled overnight). The phone screen (Pos19QuickForms carryDays) shows
// them to finish; the desk sheet shows this notice with a jump to that day —
// the row is finished on the record of the day it started.
// ───────────────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from "react";
import { readDayFresh } from "./pos19Quick";
import { useKitchenLang } from "./ReportHeader";

const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** [{ day, row }] open on the `days` days before `date`. */
export function useOpenFromEarlierDays(type, date, isOpen, days = 3) {
  const [list, setList] = useState([]);
  useEffect(() => {
    let alive = true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) { setList([]); return undefined; }
    const dates = Array.from({ length: days }, (_, n) => addDays(date, -(n + 1)));
    Promise.all(dates.map((d) => readDayFresh(type, d).then((r) => ({ d, entries: r?.payload?.entries }), () => ({ d, entries: [] }))))
      .then((res) => {
        if (!alive) return;
        setList(res.flatMap(({ d, entries }) => (Array.isArray(entries) ? entries : []).filter(isOpen).map((row) => ({ day: d, row }))));
      });
    return () => { alive = false; };
  }, [type, date, days]); // eslint-disable-line react-hooks/exhaustive-deps
  return list;
}

/** The notice above a desk sheet; `onOpenDay(day)` switches the sheet to that date. */
export function OpenFromEarlierDays({ type, date, isOpen, nameOf, what, whatAr, onOpenDay, days = 3 }) {
  const ar = useKitchenLang() === "ar";
  const list = useOpenFromEarlierDays(type, date, isOpen, days);
  if (!list.length) return null;
  return (
    <div data-no-cards style={{ background: "#fffbeb", border: "1px solid #fcd34d", borderRadius: 12, padding: "10px 14px", margin: "0 0 12px", color: "#78350f" }}>
      <div style={{ fontWeight: 900 }}>
        {ar ? `⏳ ${list.length} ${whatAr} مفتوحة من أيام سابقة — بتنسكّر على سجل يوم البداية` : `⏳ ${list.length} ${what} still open from earlier days — finish them on the day they started`}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
        {list.map(({ day, row }, i) => (
          <button key={`${day}-${row._rowId || i}`} type="button" onClick={() => onOpenDay?.(day)}
            style={{ background: "#fff", border: "1px solid #fcd34d", borderRadius: 999, padding: "5px 12px", fontWeight: 800, cursor: "pointer", color: "#78350f" }}>
            📅 {day} · {nameOf(row) || "—"}
          </button>
        ))}
      </div>
    </div>
  );
}
