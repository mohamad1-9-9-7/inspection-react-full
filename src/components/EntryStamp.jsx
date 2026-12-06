// src/components/EntryStamp.jsx
// 🕒 Inline "entered on … by …" line — rendered for admins only, never printed.
import React from "react";
import { entryOf, editedOf, fmtEntryTime, isAdminViewer } from "../utils/entryStamp";

export default function EntryStamp({ record, style }) {
  if (!isAdminViewer()) return null;
  const e = entryOf(record);
  if (!e) return null;
  const edited = editedOf(record);
  return (
    <div
      className="no-print entry-stamp"
      dir="rtl"
      title="يظهر للأدمن فقط"
      style={{
        display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 8,
        padding: "6px 12px", borderRadius: 10,
        background: "#f8fafc", border: "1px dashed #94a3b8", color: "#334155",
        fontWeight: 700, ...style,
      }}
    >
      <style>{"@media print{.entry-stamp{display:none !important}}"}</style>
      <span>🕒 أُدخل: <b style={{ color: "#0f172a" }}>{fmtEntryTime(e.at)}</b></span>
      <span>👤 الحساب: <b style={{ color: "#0f172a" }}>{e.by}</b></span>
      {edited ? <span style={{ color: "#64748b" }}>✏️ آخر تعديل: {fmtEntryTime(edited)}</span> : null}
      {e.legacy ? <span style={{ color: "#b45309" }} title="سجل قديم قبل تفعيل ختم الإدخال — الوقت من قاعدة البيانات والحساب كما أرسله الجهاز">~ سجل قديم</span> : null}
    </div>
  );
}
