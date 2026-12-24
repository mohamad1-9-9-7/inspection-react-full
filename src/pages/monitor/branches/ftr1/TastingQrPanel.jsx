// src/pages/monitor/branches/ftr1/TastingQrPanel.jsx
// QR for one tasting day: anyone with the sticker opens the public answer page
// (FTR1TastingPublic) with no account, enters name + employee number and rates
// the products of that day's sheet. The link is signed by the server
// (/api/tasting-public/link), so only staff who can see this panel can make it.
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import API_BASE from "../../../../config/api";
import { buildPublicUrl } from "../../../../config/publicOrigin";
import { tastingSite, dmy, t } from "./ftr1Tasting";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default function TastingQrPanel({ date, ar = false, site = "ftr1" }) {
  const boxRef = useRef(null);
  const valid = DATE_RE.test(String(date || ""));
  const [link, setLink] = useState(null); // { path } once the server signed it, { error } if it could not

  useEffect(() => {
    if (!valid) return undefined;
    let alive = true;
    setLink(null);
    (async () => {
      try {
        const res = await fetch(
          `${API_BASE}/api/tasting-public/link/${encodeURIComponent(site)}/${encodeURIComponent(date)}`,
          { headers: { Accept: "application/json" } }
        );
        const json = await res.json().catch(() => ({}));
        if (alive) setLink(res.ok && json?.path ? { path: json.path } : { error: true });
      } catch {
        if (alive) setLink({ error: true });
      }
    })();
    return () => { alive = false; };
  }, [valid, date, site]);

  if (!valid) return null;
  const code = tastingSite(site).code;
  const T = t(ar, { b: code });
  const url = link?.path ? buildPublicUrl(link.path) : "";

  function print() {
    const svg = boxRef.current?.querySelector("svg")?.outerHTML || "";
    if (!svg) return;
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
      <div ref={boxRef} style={{ background: "#fff", padding: 6, borderRadius: 8, lineHeight: 0, minWidth: 116, minHeight: 116 }}>
        {url ? <QRCodeSVG value={url} size={104} level="M" /> : null}
      </div>
      <div style={{ flex: "1 1 260px", minWidth: 0 }}>
        <div style={{ fontWeight: 900, color: "#0b1f4d" }}>{T("qrTitle")} — {dmy(date)}</div>
        <div style={{ fontSize: 12, color: "#334155", marginTop: 4 }}>{T("qrHint")}</div>
        {link?.error && (
          <div style={{ fontSize: 12, color: "#991b1b", fontWeight: 800, marginTop: 4 }}>
            {ar ? "تعذّر إنشاء رابط الرمز. حاول مرة أخرى." : "Could not create the QR link. Try again."}
          </div>
        )}
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
          <button type="button" onClick={print} disabled={!url} style={{ ...btn, opacity: url ? 1 : 0.5 }}>{T("qrPrint")}</button>
          {link?.path && (
            <Link to={link.path} style={{ ...btn, background: "#fff", color: "#1d4ed8", border: "1px solid #bfdbfe", textDecoration: "none" }}>{T("qrOpen")} ↗</Link>
          )}
        </div>
      </div>
    </div>
  );
}

const btn = { background: "#0f172a", color: "#fff", border: "none", borderRadius: 10, padding: "7px 12px", fontWeight: 800, cursor: "pointer" };
