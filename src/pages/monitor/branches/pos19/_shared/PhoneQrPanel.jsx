// src/pages/monitor/branches/pos19/_shared/PhoneQrPanel.jsx
// ───────────────────────────────────────────────────────────────────────────
// 📱 One QR bar above every Al Warqa Kitchen input sheet (POS19Layout).
// Most sheets are filled from a phone: a sticker on the unit / door / wall is
// scanned and opens the right phone screen —
//   • a short phone form (Pos19QuickForms)          /monitor/pos19-quick/form/<key>
//   • per-unit stickers (hot holding, cooking units)  /monitor/pos19-quick/…
//   • cooler readings                                  /monitor/branch-temp/pos19
//   • any other sheet: the sheet itself, which turns into cards on a phone
//                                                      /monitor/pos19?tab=<key>
// Hidden on the phone itself (already there).
// ───────────────────────────────────────────────────────────────────────────
import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { buildPublicUrl } from "../../../../../config/publicOrigin";
import { usePhone } from "./PhoneCards";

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

/** Sheets whose stickers go on each unit — the panel links to that sticker page. */
const UNIT_STICKERS = {
  hotHoldingTemp: "/monitor/pos19-quick/hot-holding",
  cookingTemperature: "/monitor/pos19-quick/cooking",
  temperatureMonitoring: "/monitor/branch-temp/pos19",
};

/** { path, perUnit } — where a scan of this sheet's sticker should land. */
export function phonePathOf(tabKey) {
  if (TAB_TO_QUICK[tabKey]) return { path: `/monitor/pos19-quick/form/${TAB_TO_QUICK[tabKey]}`, perUnit: false };
  if (UNIT_STICKERS[tabKey]) return { path: UNIT_STICKERS[tabKey], perUnit: true };
  return { path: `/monitor/pos19?tab=${encodeURIComponent(tabKey)}`, perUnit: false };
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export default function PhoneQrPanel({ tabKey, title, ar = false }) {
  const isPhone = usePhone();
  const [open, setOpen] = useState(false);
  const qrRef = useRef(null);
  if (!tabKey || isPhone) return null;
  const { path, perUnit } = phonePathOf(tabKey);
  const url = buildPublicUrl(path);
  const T = (en, arText) => (ar ? arText : en);

  const ghost = { background: "#fff", color: "#1d4ed8", border: "1px solid #bfdbfe", borderRadius: 10, padding: "8px 12px", fontWeight: 800, cursor: "pointer", textDecoration: "none", whiteSpace: "nowrap" };

  function printSticker() {
    const svg = qrRef.current?.querySelector("svg")?.outerHTML;
    if (!svg) return;
    const w = window.open("", "_blank", "width=420,height=580");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>QR — ${esc(title)}</title>
      <style>body{font-family:Arial,sans-serif;display:grid;place-items:center;margin:0;padding:24px}
      .s{border:3px solid #0b1f4d;border-radius:16px;padding:18px 22px;text-align:center;width:300px}
      .t{font-weight:900;font-size:19px;margin:4px 0 12px}.n{font-size:12px;color:#334155;margin-top:10px}
      svg{width:240px;height:240px}</style></head><body><div class="s">
      <div style="font-weight:900">📱 Quick entry</div><div class="t">${esc(title)}</div>
      ${svg}<div class="n">Al Warqa Kitchen · scan with your phone to record</div></div>
      <script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  }

  return (
    <div data-no-cards style={{
      display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap",
      padding: "10px 14px", marginBottom: 12, borderRadius: 14,
      background: "linear-gradient(135deg,#eff6ff,#f0fdf4)", border: "1px solid #bfdbfe", color: "#0b1f4d",
    }}>
      <div style={{ fontSize: 26, lineHeight: 1 }}>📱</div>
      <div style={{ flex: "1 1 240px", minWidth: 0 }}>
        <div style={{ fontWeight: 900 }}>{T("Record from a phone — scan the QR", "التسجيل من الجوال بالباركود")}</div>
        <div style={{ fontSize: 13, color: "#475569", marginTop: 2 }}>
          {perUnit
            ? T("Each unit has its own sticker — print them from the sticker page.", "لكل وحدة ملصق خاص — اطبعها من صفحة الملصقات.")
            : T("Stick it where the check is done. The reading lands in today's record here.", "الصقه بمكان الفحص. القراءة بتنزل مباشرة بسجل اليوم هنا.")}
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {perUnit ? (
          <Link to={path} style={ghost}>🏷️ {T("Unit stickers", "ملصقات الوحدات")}</Link>
        ) : (
          <>
            <button type="button" onClick={() => setOpen((v) => !v)} style={ghost}>{open ? T("Hide QR", "إخفاء الباركود") : T("Show QR", "عرض الباركود")}</button>
            <Link to={path} style={ghost}>{T("Open phone screen", "فتح شاشة الجوال")}</Link>
          </>
        )}
      </div>
      {open && !perUnit && (
        <div style={{ flexBasis: "100%", display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", paddingTop: 6 }}>
          <div ref={qrRef} style={{ background: "#fff", padding: 10, borderRadius: 12, border: "2px solid #0b1f4d" }}>
            <QRCodeSVG value={url} size={150} level="M" />
          </div>
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 12, color: "#64748b", wordBreak: "break-all", maxWidth: 380 }}>{url}</div>
            <button type="button" onClick={printSticker}
              style={{ justifySelf: "start", background: "#0f172a", color: "#fff", border: "none", borderRadius: 10, padding: "9px 14px", fontWeight: 800, cursor: "pointer" }}>
              🖨️ {T("Print sticker", "طباعة الملصق")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
