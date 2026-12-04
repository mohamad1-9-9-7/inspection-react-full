// src/pages/haccp and iso/SOP/SopRevisionLog.jsx
// Revision log of one controlled document (from sopRevisions.js via the
// registry). Opened from the 🕘 icon on the SOP card and in the SOP viewer.
import React, { useEffect } from "react";

export function RevisionLogButton({ sop, isAr, onOpen, compact = false }) {
  const n = sop.revisionHistory?.length || 0;
  return (
    <button
      type="button"
      title={isAr ? "سجل التحديثات" : "Revision log"}
      onClick={(e) => { e.stopPropagation(); onOpen(); }}
      onKeyDown={(e) => e.stopPropagation()}
      style={{
        display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer",
        padding: compact ? "2px 8px" : "7px 12px", borderRadius: compact ? 999 : 10,
        border: "1px solid rgba(15,23,42,0.16)", background: compact ? "#f8fafc" : "#fff",
        color: "#0f172a", fontSize: compact ? 11 : 13, fontWeight: 900, fontFamily: "inherit",
      }}
    >
      <span aria-hidden="true">🕘</span>
      {compact
        ? `${isAr ? "إصدار" : "Rev"} ${sop.revision}`
        : `${isAr ? "سجل التحديثات" : "Revision log"} (${n})`}
    </button>
  );
}

export default function SopRevisionLog({ sop, isAr, onClose }) {
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, [onClose]);

  const rows = [...(sop.revisionHistory || [])].reverse();
  const L = (en, ar) => (isAr ? ar : en);
  const th = { padding: "8px 10px", fontSize: 11, fontWeight: 900, color: "#475569", textTransform: "uppercase", letterSpacing: "0.06em", textAlign: isAr ? "right" : "left", background: "#f1f5f9", whiteSpace: "nowrap" };
  const td = { padding: "10px", fontSize: 13, color: "#0f172a", borderTop: "1px solid #e2e8f0", verticalAlign: "top", textAlign: isAr ? "right" : "left" };

  return (
    <div
      onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: "fixed", inset: 0, zIndex: 1300, background: "rgba(7,27,45,0.45)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16, cursor: "default",
      }}
    >
      <div dir={isAr ? "rtl" : "ltr"} style={{
        width: "min(860px, 100%)", maxHeight: "85vh", overflow: "auto", background: "#fff",
        borderRadius: 16, boxShadow: "0 30px 80px rgba(2,12,27,0.35)",
      }}>
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
          padding: "16px 20px", borderBottom: "1px solid #e2e8f0",
          background: "linear-gradient(135deg,rgba(14,165,233,0.10),rgba(34,197,94,0.06))",
        }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 900, color: "#64748b", letterSpacing: "0.1em", textTransform: "uppercase" }}>
              🕘 {L("Revision log", "سجل التحديثات")} · {sop.number} · {sop.docNo}
            </div>
            <div style={{ fontSize: 18, fontWeight: 950, color: "#071b2d", marginTop: 3 }}>
              {isAr ? (sop.titleAr || sop.title) : sop.title}
            </div>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#0f766e", marginTop: 3 }}>
              {L("In force", "الساري")}: {L("Rev", "إصدار")} {sop.revision} — {sop.issueDate}
            </div>
          </div>
          <button type="button" onClick={onClose} style={{
            width: 34, height: 34, borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff",
            cursor: "pointer", fontSize: 16, fontWeight: 900, color: "#334155",
          }}>✕</button>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={th}>{L("Rev", "الإصدار")}</th>
              <th style={th}>{L("Date", "التاريخ")}</th>
              <th style={th}>{L("By", "بواسطة")}</th>
              <th style={{ ...th, width: "100%" }}>{L("What changed", "ما الذي تغيّر")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.rev}-${i}`} style={{ background: i === 0 ? "rgba(34,197,94,0.06)" : "#fff" }}>
                <td style={{ ...td, fontWeight: 950, whiteSpace: "nowrap" }}>
                  {r.rev}{i === 0 && <span style={{ marginInlineStart: 6, fontSize: 10, color: "#15803d" }}>● {L("current", "الحالي")}</span>}
                </td>
                <td style={{ ...td, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{r.date}</td>
                <td style={{ ...td, whiteSpace: "nowrap" }}>{r.by}</td>
                <td style={{ ...td, lineHeight: 1.6 }}>{(isAr ? r.changeAr : r.change) || r.change || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
