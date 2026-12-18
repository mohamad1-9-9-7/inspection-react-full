// src/pages/monitor/branches/ftr1/TastingQrPanel.jsx
// QR for one tasting day: each taster scans it, signs in, and rates the
// products of that day's sheet on their phone (FTR1TastingPhone).
import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { buildPublicUrl } from "../../../../config/publicOrigin";
import { tastingPhonePath, tastingSite, dmy, t } from "./ftr1Tasting";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export default function TastingQrPanel({ date, ar = false, site = "ftr1" }) {
  const boxRef = useRef(null);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return null;
  const code = tastingSite(site).code;
  const T = t(ar, { b: code });
  const path = tastingPhonePath(date, site);
  const url = buildPublicUrl(path);

  function print() {
    const svg = boxRef.current?.querySelector("svg")?.outerHTML || "";
    const w = window.open("", "_blank", "width=520,height=640");
    if (!w) return;
    // The printed sticker carries both languages: it is read by anyone in the truck.
    w.document.write(`<!DOCTYPE html><html><head><title>QR — Food Tasting ${esc(dmy(date))}</title>
      <style>body{font-family:Arial,sans-serif;margin:0;padding:24px;text-align:center}
      .s{border:3px solid #0b1f4d;border-radius:16px;padding:18px;display:inline-block}
      .h{font-weight:900;font-size:20px;margin-bottom:4px}.d{font-size:15px;margin-bottom:12px}
      .n{font-size:12px;color:#334155;margin-top:10px;max-width:280px}</style></head><body>
      <div class="s"><div class="h">${esc(code)} — Food Tasting</div><div class="h" dir="rtl">تذوق الطعام</div>
      <div class="d">${esc(dmy(date))}</div>${svg}
      <div class="n">Scan, enter your name + employee number and rate each product.</div>
      <div class="n" dir="rtl">امسح الرمز، اكتب اسمك ورقمك الوظيفي وقيّم كل صنف.</div></div>
      <script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  }

  return (
    <div dir={ar ? "rtl" : "ltr"} style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", border: "1px dashed #93c5fd", background: "#eff6ff", borderRadius: 12, padding: "10px 14px", margin: "0 0 12px" }}>
      <div ref={boxRef} style={{ background: "#fff", padding: 6, borderRadius: 8, lineHeight: 0 }}>
        <QRCodeSVG value={url} size={104} level="M" />
      </div>
      <div style={{ flex: "1 1 260px", minWidth: 0 }}>
        <div style={{ fontWeight: 900, color: "#0b1f4d" }}>{T("qrTitle")} — {dmy(date)}</div>
        <div style={{ fontSize: 12, color: "#334155", marginTop: 4 }}>{T("qrHint")}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
          <button type="button" onClick={print} style={btn}>{T("qrPrint")}</button>
          <Link to={path} style={{ ...btn, background: "#fff", color: "#1d4ed8", border: "1px solid #bfdbfe", textDecoration: "none" }}>{T("qrOpen")} ↗</Link>
        </div>
      </div>
    </div>
  );
}

const btn = { background: "#0f172a", color: "#fff", border: "none", borderRadius: 10, padding: "7px 12px", fontWeight: 800, cursor: "pointer" };
