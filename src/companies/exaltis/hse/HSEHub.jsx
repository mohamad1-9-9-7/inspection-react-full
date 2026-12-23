// src/companies/exaltis/hse/HSEHub.jsx
// The EXALTIS HSE hub, opened from the HSE card on the home grid. Every HSE page is a
// tile in its group; a tile opens its page with a Back button, as the Inspection hub does.
import React, { Suspense, useState } from "react";
import { usePageLang } from "../../../utils/pageLang";
import { S } from "../inspection/branchInspectionStyles";
import HSERecordPage from "./HSERecordPage";
import { HSE_GROUPS, HSE_TILES } from "./hseRegistry";

const TILE = {
  ...S.panel,
  display: "grid",
  gap: 6,
  textAlign: "start",
  cursor: "pointer",
  fontFamily: "inherit",
  color: "#0f172a",
};

export default function HSEHub() {
  const isAr = usePageLang() === "ar";
  const tt = (en, ar) => (isAr ? ar : en);
  const [openKey, setOpenKey] = useState("");
  const open = HSE_TILES.find((t) => t.key === openKey) || null;

  if (open) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <div style={S.toolbar}>
          <button type="button" style={S.btnGhost} onClick={() => setOpenKey("")}>
            {tt("Back", "رجوع")}
          </button>
          <span style={S.kicker}>{tt(open.title.en, open.title.ar)}</span>
        </div>
        <Suspense fallback={<div style={S.emptyBox}>{tt("Loading…", "جارٍ التحميل…")}</div>}>
          {open.kind === "record" ? <HSERecordPage config={open.config} /> : <open.Page />}
        </Suspense>
      </div>
    );
  }

  return (
    <div style={S.page}>
      <div style={S.titleRow}>
        <div>
          <div style={S.kicker}>{tt("HSE", "السلامة المهنية")}</div>
          <h2 style={S.title}>{tt("Health, Safety & Environment", "الصحة والسلامة والبيئة")}</h2>
        </div>
      </div>
      {HSE_GROUPS.map((g) => {
        const tiles = HSE_TILES.filter((t) => t.group === g.key);
        if (!tiles.length) return null;
        return (
          <section key={g.key} style={{ display: "grid", gap: 8 }}>
            <div style={S.kicker}>{tt(g.en, g.ar)}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
              {tiles.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  style={{ ...TILE, borderTop: `4px solid ${t.accent}` }}
                  onClick={() => setOpenKey(t.key)}
                >
                  <span style={{ fontSize: 24 }}>{t.icon}</span>
                  <span style={{ fontWeight: 900, fontSize: 15 }}>{tt(t.title.en, t.title.ar)}</span>
                  <span style={{ color: "#475569", fontSize: 13, lineHeight: 1.4 }}>{tt(t.sub.en, t.sub.ar)}</span>
                  <span style={{ color: "#0f766e", fontWeight: 900, fontSize: 12 }}>{tt("Open", "فتح")}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
