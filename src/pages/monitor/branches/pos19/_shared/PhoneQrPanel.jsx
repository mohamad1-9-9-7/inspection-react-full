// src/pages/monitor/branches/pos19/_shared/PhoneQrPanel.jsx
// ───────────────────────────────────────────────────────────────────────────
// 📱 The QR bar above every Al Warqa Kitchen input sheet (POS19Layout) — each
// sheet carries its own sticker(s); there is no separate QR hub page.
// A scan opens the right phone screen:
//   • a short phone form (Pos19QuickForms)            /monitor/pos19-quick/form/<key>
//   • one sticker per unit (hot holding, cooking)       /monitor/pos19-quick/<kind>/<unit>
//   • cooler readings (their own QR module)             /monitor/branch-temp/pos19
//   • any other sheet: the sheet itself, which turns into cards on a phone
//                                                        /monitor/pos19?tab=<key>
// Hidden on the phone itself (already there).
// ───────────────────────────────────────────────────────────────────────────
import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { buildPublicUrl } from "../../../../../config/publicOrigin";
import { usePhone } from "./PhoneCards";
import { KITCHEN_UNITS, unitKindOfTab, unitPath } from "./kitchenUnits";

/** Sheet tab → its phone form key in Pos19QuickForms.QUICK_FORMS (kept in step by a test). */
export const TAB_TO_QUICK = {
  dryStore: "dryStore",
  sanitizerConcentration: "sanitizer",
  vegSanitation: "veg",
  finishedProduct: "finished",
  oilQuality: "oil",
  cooling: "cooling",
  reheating: "reheating",
  defrosting: "defrosting",
  blastFreezer: "blastFreezer",
  glassItemsCondition: "glass",
  woodenItemsCondition: "wooden",
  calibration: "calibration",
  equipmentInspection: "equipment",
};

/** Coolers have their own QR module (one sticker per cooler, printed there). */
const COOLERS_PATH = "/monitor/branch-temp/pos19";

/**
 * Where this sheet's sticker(s) lead:
 *   { kind: "form" | "self", path }      one sticker
 *   { kind: "units", unitKind }          one sticker per unit
 *   { kind: "coolers", path }            printed in the coolers module
 */
export function phonePathOf(tabKey) {
  if (TAB_TO_QUICK[tabKey]) return { kind: "form", path: `/monitor/pos19-quick/form/${TAB_TO_QUICK[tabKey]}` };
  const unitKind = unitKindOfTab(tabKey);
  if (unitKind) return { kind: "units", unitKind };
  if (tabKey === "temperatureMonitoring") return { kind: "coolers", path: COOLERS_PATH };
  return { kind: "self", path: `/monitor/pos19?tab=${encodeURIComponent(tabKey)}` };
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = (s) => String(s ?? "").trim();

export default function PhoneQrPanel({ tabKey, title, ar = false }) {
  const isPhone = usePhone();
  const [open, setOpen] = useState(false);
  const [extra, setExtra] = useState("");
  const [added, setAdded] = useState([]);
  const gridRef = useRef(null);
  if (!tabKey || isPhone) return null;
  const T = (en, arText) => (ar ? arText : en);
  const target = phonePathOf(tabKey);

  // the stickers this sheet prints
  let stickers = [];
  if (target.kind === "units") {
    const cfg = KITCHEN_UNITS[target.unitKind];
    stickers = [...cfg.units, ...added].map((u) => ({ head: `${cfg.icon} ${cfg.title}`, name: u, path: unitPath(target.unitKind, u), url: buildPublicUrl(unitPath(target.unitKind, u)) }));
  } else if (target.kind !== "coolers") {
    stickers = [{ head: "📱 Quick entry", name: title, url: buildPublicUrl(target.path) }];
  }

  const ghost = { background: "#fff", color: "#1d4ed8", border: "1px solid #bfdbfe", borderRadius: 10, padding: "8px 12px", fontWeight: 800, cursor: "pointer", textDecoration: "none", whiteSpace: "nowrap" };
  const dark = { background: "#0f172a", color: "#fff", border: "none", borderRadius: 10, padding: "9px 14px", fontWeight: 800, cursor: "pointer" };

  function printStickers() {
    const svgs = Array.from(gridRef.current?.querySelectorAll("[data-sticker]") || []).map((el) => ({
      head: el.getAttribute("data-head"), name: el.getAttribute("data-name"), svg: el.querySelector("svg")?.outerHTML || "",
    }));
    if (!svgs.length) return;
    const w = window.open("", "_blank", "width=820,height=640");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>QR — ${esc(title)}</title>
      <style>body{font-family:Arial,sans-serif;margin:0;padding:20px}
      .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px}
      .s{border:3px solid #0b1f4d;border-radius:16px;padding:16px;text-align:center;break-inside:avoid}
      .t{font-weight:900;font-size:18px;margin:4px 0 10px}.n{font-size:12px;color:#334155;margin-top:8px}
      svg{width:200px;height:200px}</style></head><body><div class="g">
      ${svgs.map((s) => `<div class="s"><div style="font-weight:900">${esc(s.head)}</div><div class="t">${esc(s.name)}</div>${s.svg}<div class="n">Al Warqa Kitchen · scan with your phone to record</div></div>`).join("")}
      </div><script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  }

  const hint = target.kind === "units"
    ? T("Each unit has its own sticker. Stick it on the unit — the reading lands in today's record here.", "لكل وحدة ملصق خاص. الصقه على الوحدة، والقراءة بتنزل مباشرة بسجل اليوم هنا.")
    : target.kind === "coolers"
      ? T("Each cooler has its own sticker — they are printed from the coolers phone page.", "لكل براد ملصق خاص، وبينطبعوا من صفحة الجوال تبع البرادات.")
      : T("Stick it where the check is done. The reading lands in today's record here.", "الصقه بمكان الفحص. القراءة بتنزل مباشرة بسجل اليوم هنا.");

  return (
    <div data-no-cards style={{
      display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap",
      padding: "10px 14px", marginBottom: 12, borderRadius: 14,
      background: "linear-gradient(135deg,#eff6ff,#f0fdf4)", border: "1px solid #bfdbfe", color: "#0b1f4d",
    }}>
      <div style={{ fontSize: 26, lineHeight: 1 }}>📱</div>
      <div style={{ flex: "1 1 240px", minWidth: 0 }}>
        <div style={{ fontWeight: 900 }}>{T("Record from a phone — scan the QR", "التسجيل من الجوال بالباركود")}</div>
        <div style={{ fontSize: 13, color: "#475569", marginTop: 2 }}>{hint}</div>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {target.kind === "coolers" ? (
          <Link to={target.path} style={ghost}>🏷️ {T("Cooler stickers", "ملصقات البرادات")}</Link>
        ) : (
          <>
            <button type="button" onClick={() => setOpen((v) => !v)} style={ghost}>
              {open ? T("Hide QR", "إخفاء الباركود") : target.kind === "units" ? T(`Show stickers (${stickers.length})`, `عرض الملصقات (${stickers.length})`) : T("Show QR", "عرض الباركود")}
            </button>
            {target.kind !== "units" && <Link to={target.path} style={ghost}>{T("Open phone screen", "فتح شاشة الجوال")}</Link>}
          </>
        )}
      </div>

      {open && stickers.length > 0 && (
        <div style={{ flexBasis: "100%", paddingTop: 6 }}>
          <div ref={gridRef} style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
            {stickers.map((s) => (
              <div key={s.url} data-sticker data-head={s.head} data-name={s.name}
                style={{ background: "#fff", padding: 10, borderRadius: 12, border: "2px solid #0b1f4d", textAlign: "center", width: 170 }}>
                <div style={{ fontWeight: 900, fontSize: 13, marginBottom: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={s.name}>{s.name}</div>
                <QRCodeSVG value={s.url} size={140} level="M" />
                {target.kind === "units" && (
                  <Link to={s.path} style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#1d4ed8", marginTop: 6, textDecoration: "none" }}>
                    {T("Open", "فتح")} ›
                  </Link>
                )}
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
            <button type="button" onClick={printStickers} style={dark}>🖨️ {stickers.length > 1 ? T("Print all stickers", "طباعة كل الملصقات") : T("Print sticker", "طباعة الملصق")}</button>
            {target.kind === "units" && (
              <>
                <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder={T("Another unit (e.g. Bain-marie 3)", "وحدة تانية (مثلاً Bain-marie 3)")}
                  style={{ border: "1px solid #c7d2fe", borderRadius: 10, padding: "8px 10px", minWidth: 220 }} />
                <button type="button" disabled={!norm(extra) || stickers.some((s) => s.name === norm(extra))}
                  onClick={() => { setAdded((a) => [...a, norm(extra)]); setExtra(""); }} style={ghost}>＋ {T("Add sticker", "إضافة ملصق")}</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
