// src/companies/exaltis/inspection/BranchInspectionNew.jsx
// The "New Inspection Report" card. One blank form at a time. Once a report is
// saved the form is taken away (so it cannot be saved twice) and a confirmation
// shows instead, with a button for the next report.
import React, { useState } from "react";
import { usePageLang } from "../../../utils/pageLang";
import BranchInspectionForm from "./BranchInspectionForm";
import { S } from "./branchInspectionStyles";

export default function BranchInspectionNew() {
  const isAr = usePageLang() === "ar";
  const tt = (en, ar) => (isAr ? ar : en);
  const [round, setRound] = useState(0);
  const [saved, setSaved] = useState(null);

  if (saved) {
    const openNow = saved.kpis.open + saved.kpis.inProgress;
    return (
      <div style={S.page}>
        <div style={{ ...S.panel, display: "grid", gap: 10, justifyItems: "start" }}>
          <div style={S.okText}>{tt("Report saved.", "تم حفظ التقرير.")}</div>
          <p style={S.note}>
            {tt(
              `${saved.header.branch}, ${saved.header.date}: ${saved.kpis.total} finding(s), ${openNow} still open.`,
              `${saved.header.branch} — ${saved.header.date}: ${saved.kpis.total} ملاحظة، منها ${openNow} ما زالت مفتوحة.`
            )}
          </p>
          <button
            type="button"
            style={S.btnPrimary}
            onClick={() => {
              setSaved(null);
              setRound((n) => n + 1);
            }}
          >
            {tt("New inspection report", "تقرير تفتيش جديد")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={S.page}>
      <div style={S.titleRow}>
        <div>
          <div style={S.kicker}>{tt("Branch inspection", "تفتيش الفرع")}</div>
          <h2 style={S.title}>{tt("New inspection report", "تقرير تفتيش جديد")}</h2>
        </div>
      </div>
      <BranchInspectionForm key={round} onSaved={setSaved} />
    </div>
  );
}
