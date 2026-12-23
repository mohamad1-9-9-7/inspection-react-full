// src/companies/exaltis/inspection/InspectionHub.jsx
// The "Inspection" card: one card for both kinds of inspection.
//   Internal audit (the checklist): New Audit, View Audits.
//   Branch inspection (before and correction photos): New Inspection Report,
//   View Inspection Reports.
// A tile opens its page inside the card and Back returns to the tiles. The
// checklist pages are unchanged; the two branch pages are the new ones.
import React, { Suspense, lazy, useState } from "react";
import { usePageLang } from "../../../utils/pageLang";
import BranchInspectionNew from "./BranchInspectionNew";
import BranchInspectionView from "./BranchInspectionView";
import { S } from "./branchInspectionStyles";

const AuditNew = lazy(() => import("../reports/InternalAuditInput"));
const AuditView = lazy(() => import("../reports/InternalAuditView"));

const GROUPS = [
  {
    id: "audit",
    en: "Internal audit (checklist)",
    ar: "التدقيق الداخلي (قائمة مراجعة)",
    tiles: [
      {
        id: "audit-new",
        icon: "➕",
        en: "New Audit",
        ar: "تدقيق جديد",
        descEn: "Fill a new internal audit",
        descAr: "تعبئة تدقيق داخلي جديد",
        Page: AuditNew,
      },
      {
        id: "audit-view",
        icon: "🗂️",
        en: "View Audits",
        ar: "عرض التدقيقات",
        descEn: "Browse saved audits",
        descAr: "تصفح التدقيقات المحفوظة",
        Page: AuditView,
      },
    ],
  },
  {
    id: "branch",
    en: "Branch inspection (before & correction photos)",
    ar: "تفتيش الفرع (صور قبل وصور التصحيح)",
    tiles: [
      {
        id: "branch-new",
        icon: "📝",
        en: "New Inspection Report",
        ar: "إدخال تقرير تفتيش",
        descEn: "Fill the branch inspection and corrective-action form, with before and correction photos",
        descAr: "تعبئة تقرير تفتيش الفرع والإجراءات التصحيحية، مع صور قبل وصور التصحيح والإجراء",
        Page: BranchInspectionNew,
      },
      {
        id: "branch-view",
        icon: "🗂️",
        en: "View Inspection Reports",
        ar: "عرض تقارير التفتيش",
        descEn: "Browse, filter, print and edit the saved branch inspection reports",
        descAr: "تصفح وفلترة وطباعة وتعديل تقارير تفتيش الفرع المحفوظة",
        Page: BranchInspectionView,
      },
    ],
  },
];

const ALL_TILES = GROUPS.flatMap((g) => g.tiles);

const TILE = {
  ...S.panel,
  display: "grid",
  gap: 6,
  textAlign: "start",
  cursor: "pointer",
  fontFamily: "inherit",
  color: "#0f172a",
};

export default function InspectionHub() {
  const isAr = usePageLang() === "ar";
  const tt = (en, ar) => (isAr ? ar : en);
  const [openId, setOpenId] = useState("");
  const current = ALL_TILES.find((t) => t.id === openId) || null;

  if (current) {
    const Page = current.Page;
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <div style={S.toolbar}>
          <button type="button" style={S.btnGhost} onClick={() => setOpenId("")}>
            {tt("Back", "رجوع")}
          </button>
          <span style={S.kicker}>{tt(current.en, current.ar)}</span>
        </div>
        <Suspense fallback={<div style={S.emptyBox}>{tt("Loading…", "جارٍ التحميل…")}</div>}>
          <Page />
        </Suspense>
      </div>
    );
  }

  return (
    <div style={S.page}>
      <div style={S.titleRow}>
        <div>
          <div style={S.kicker}>{tt("Inspection", "التفتيش")}</div>
          <h2 style={S.title}>{tt("Internal audit & inspection", "التدقيق والتفتيش الداخلي")}</h2>
        </div>
      </div>
      {GROUPS.map((g) => (
        <section key={g.id} style={{ display: "grid", gap: 8 }}>
          <div style={S.kicker}>{tt(g.en, g.ar)}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
            {g.tiles.map((t) => (
              <button key={t.id} type="button" style={TILE} onClick={() => setOpenId(t.id)}>
                <span style={{ fontSize: 24 }}>{t.icon}</span>
                <span style={{ fontWeight: 900, fontSize: 15 }}>{tt(t.en, t.ar)}</span>
                <span style={{ color: "#475569", fontSize: 13, lineHeight: 1.4 }}>{tt(t.descEn, t.descAr)}</span>
                <span style={{ color: "#0f766e", fontWeight: 900, fontSize: 12 }}>{tt("Open", "فتح")}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
