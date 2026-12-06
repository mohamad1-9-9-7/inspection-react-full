// src/components/EntryLogPanel.jsx — the list behind the 🕒 button (lazy).
import React, { useEffect, useMemo, useState } from "react";
import { fmtEntryTime, loadedRows, subscribeRows } from "../utils/entryStamp";
import { describeReportType } from "../pages/settings/reportTypeCatalog";

const dmy = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split("-").reverse().join("/") : d || "—");

export default function EntryLogPanel({ onClose }) {
  const [rows, setRows] = useState(() => loadedRows());
  const [q, setQ] = useState("");

  useEffect(() => subscribeRows(() => setRows(loadedRows())), []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .map((r) => ({ ...r, label: describeReportType(r.type).label }))
      .filter((r) => !needle || [r.label, r.type, r.entry.by, r.refNo, r.date, dmy(r.date), fmtEntryTime(r.entry.at)]
        .some((v) => String(v || "").toLowerCase().includes(needle)))
      .sort((a, b) => String(b.entry.at).localeCompare(String(a.entry.at)));
  }, [rows, q]);

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-label="سجل الإدخال"
      style={{
        position: "fixed", top: 52, right: 8, zIndex: 9995, width: "min(720px, calc(100vw - 16px))",
        maxHeight: "min(70vh, 640px)", display: "flex", flexDirection: "column",
        background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14,
        boxShadow: "0 18px 40px rgba(15,23,42,.18)", color: "#0f172a",
      }}
    >
      <div style={{ padding: "12px 14px", borderBottom: "1px solid #e2e8f0", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <b style={{ fontSize: 16 }}>🕒 سجل الإدخال</b>
        <span style={{ color: "#64748b", fontWeight: 700 }}>تقارير هذه الصفحة · {rows.length} · للأدمن فقط</span>
        <span style={{ flex: 1 }} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="بحث: حساب، تقرير، تاريخ، مرجع…"
          style={{ padding: "7px 10px", borderRadius: 9, border: "1px solid #cbd5e1", minWidth: 210 }}
        />
        <button type="button" onClick={onClose} style={{ border: 0, background: "#f1f5f9", borderRadius: 9, padding: "7px 11px", cursor: "pointer", fontWeight: 900 }}>✕</button>
      </div>
      <div style={{ overflow: "auto" }}>
        {!list.length ? (
          <div style={{ padding: 22, color: "#64748b", fontWeight: 700, lineHeight: 1.9 }}>
            {rows.length ? "لا نتائج لهذا البحث." : "لم تُحمَّل أي تقارير في هذه الصفحة بعد — افتح تقريراً أو تاريخاً ثم ارجع هنا."}
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#f8fafc", position: "sticky", top: 0 }}>
                {["وقت الإدخال", "الحساب", "التقرير", "تاريخ التقرير", "المرجع", "آخر تعديل"].map((h) => (
                  <th key={h} style={{ textAlign: "right", padding: "8px 10px", borderBottom: "1px solid #e2e8f0", color: "#475569", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td style={td}><b>{fmtEntryTime(r.entry.at)}</b>{r.entry.legacy ? <span title="سجل قديم — الوقت من قاعدة البيانات" style={{ color: "#b45309" }}> ~</span> : null}</td>
                  <td style={td}>{r.entry.by}</td>
                  <td style={td}>{r.label}</td>
                  <td style={td}>{dmy(r.date)}</td>
                  <td style={{ ...td, direction: "ltr", textAlign: "right" }}>{r.refNo || "—"}</td>
                  <td style={{ ...td, color: "#64748b" }}>{r.edited ? fmtEntryTime(r.edited) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const td = { padding: "7px 10px", borderBottom: "1px solid #f1f5f9", whiteSpace: "nowrap" };
