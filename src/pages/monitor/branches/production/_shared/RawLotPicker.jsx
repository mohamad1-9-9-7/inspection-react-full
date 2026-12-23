// src/pages/monitor/branches/production/_shared/RawLotPicker.jsx
// "Link from RAW" — pick one QCS shipment lot (qcs_raw_material) and hand its
// product, lot number and production / expiry dates back to the form line.
// The list is the shared shipment cache (useShipmentLotIndex), so opening it
// again costs nothing for 5 minutes.
import React, { useEffect, useMemo, useState } from "react";
import { loadShipmentLotList } from "../../../../traceability/useShipmentLotIndex";

const firstIso = (v) => (String(v || "").match(/\d{4}-\d{2}-\d{2}/) || [""])[0];
const dmy = (iso) => (iso ? iso.split("-").reverse().join("/") : "—");

export default function RawLotPicker({ isAr, code = "", name = "", onPick, onClose, accent = "#0284c7" }) {
  const [lots, setLots] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState(code || "");

  useEffect(() => {
    let alive = true;
    loadShipmentLotList()
      .then((l) => { if (alive) setLots(l); })
      .catch((e) => { if (alive) { setError(e?.message || String(e)); setLots([]); } });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const shown = useMemo(() => {
    if (!lots) return [];
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const list = words.length
      ? lots.filter((l) => {
          const hay = [l.lotNo, l.shipmentNo, l.code, l.name, l.prodDate, l.expiryDate, l.awb, l.invoice, l.supplier]
            .join(" ").toLowerCase();
          return words.every((w) => hay.includes(w));
        })
      : lots;
    return list.slice(0, 80);
  }, [lots, query]);

  const T = isAr
    ? { title: "ربط من شحنات RAW", ph: "ابحث بالكود أو المنتج أو رقم اللوت أو AWB أو الفاتورة", prod: "الإنتاج", exp: "الانتهاء", use: "استخدم", loading: "جارٍ تحميل الشحنات…", none: "لا توجد لوتات مطابقة.", close: "إغلاق", more: "تظهر أول 80 نتيجة — ضيّق البحث." }
    : { title: "Link from RAW", ph: "Search code, product, lot no., AWB or invoice", prod: "Prod.", exp: "Exp.", use: "Use", loading: "Loading shipments…", none: "No matching lot.", close: "Close", more: "Showing the first 80 — narrow the search." };

  return (
    <div className="rlp-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <style>{CSS}</style>
      <div className="rlp-dialog" dir={isAr ? "rtl" : "ltr"} role="dialog" aria-label={T.title}>
        <div className="rlp-head" style={{ borderColor: accent }}>
          <b>🔗 {T.title}</b>
          {name ? <span className="rlp-for">{name}</span> : null}
          <button className="rlp-x" onClick={onClose} aria-label={T.close}>×</button>
        </div>
        <input className="rlp-search" autoFocus value={query} placeholder={T.ph} onChange={(e) => setQuery(e.target.value)} />
        {error && <div className="rlp-err">⚠️ {error}</div>}
        <div className="rlp-list">
          {lots === null ? (
            <div className="rlp-empty">⏳ {T.loading}</div>
          ) : !shown.length ? (
            <div className="rlp-empty">{T.none}</div>
          ) : shown.map((l) => (
            <button key={l.lotNo + l.code + l.prodDate + l.expiryDate} className="rlp-item"
              onClick={() => onPick({
                lotNo: l.lotNo, shipmentNo: l.shipmentNo, code: l.code, name: l.name,
                productionDate: firstIso(l.prodDate), expiryDate: firstIso(l.expiryDate),
              })}>
              <span className="rlp-main">
                <b dir="ltr">{l.lotNo}</b>
                <span>{l.code ? <code dir="ltr">{l.code}</code> : null} {l.name || "—"}</span>
              </span>
              <span className="rlp-dates">
                <span>{T.prod} <b dir="ltr">{dmy(firstIso(l.prodDate))}</b></span>
                <span>{T.exp} <b dir="ltr">{dmy(firstIso(l.expiryDate))}</b></span>
              </span>
              <span className="rlp-meta" dir="ltr">{[l.awb, l.invoice, l.supplier].filter(Boolean).join(" · ") || dmy(l.shipDate)}</span>
              <span className="rlp-use" style={{ background: accent }}>{T.use}</span>
            </button>
          ))}
          {lots && shown.length === 80 && <div className="rlp-empty">{T.more}</div>}
        </div>
      </div>
    </div>
  );
}

const CSS = `
  .rlp-back { position: fixed; inset: 0; background: rgba(15,23,42,.45); display: grid; place-items: center; padding: 18px; z-index: 10060; }
  .rlp-dialog { width: min(820px, 100%); max-height: 84vh; display: flex; flex-direction: column; background: #fff; border-radius: 14px; box-shadow: 0 20px 50px rgba(15,23,42,.3); overflow: hidden; }
  .rlp-head { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 3px solid; }
  .rlp-for { color: #475569; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rlp-x { margin-inline-start: auto; border: 0; background: #f1f5f9; border-radius: 8px; width: 32px; height: 32px; cursor: pointer; font-weight: 900; }
  .rlp-search { margin: 12px 16px 6px; height: 40px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 0 12px; }
  .rlp-err { margin: 0 16px; color: #b91c1c; font-weight: 700; }
  .rlp-list { overflow: auto; padding: 6px 16px 16px; }
  .rlp-empty { padding: 18px; text-align: center; color: #64748b; }
  .rlp-item { width: 100%; display: grid; grid-template-columns: 1fr auto auto; grid-template-areas: "main dates use" "meta meta use"; gap: 4px 14px; align-items: center; text-align: start; padding: 10px 12px; margin-top: 8px; border: 1px solid #e2e8f0; border-radius: 10px; background: #fff; cursor: pointer; }
  .rlp-item:hover { border-color: #7dd3fc; background: #f0f9ff; }
  .rlp-main { grid-area: main; display: grid; gap: 2px; min-width: 0; }
  .rlp-main code { background: #f1f5f9; padding: 1px 5px; border-radius: 5px; }
  .rlp-dates { grid-area: dates; display: grid; gap: 2px; color: #334155; white-space: nowrap; }
  .rlp-meta { grid-area: meta; color: #64748b; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rlp-use { grid-area: use; color: #fff; font-weight: 800; padding: 7px 12px; border-radius: 8px; }
  @media (max-width: 640px) { .rlp-item { grid-template-columns: 1fr auto; grid-template-areas: "main use" "dates use" "meta meta"; } }
`;
