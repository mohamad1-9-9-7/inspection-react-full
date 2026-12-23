// src/components/EntryLogPanel.jsx — the list behind the 🕒 button (lazy).
// Each row opens that report's edit history: every create / edit / delete the
// server audited for it (/api/audit?reportId= — admin-only there too).
import React, { Fragment, useEffect, useMemo, useState } from "react";
import API_BASE from "../config/api";
import { fmtEntryTime, loadedRows, subscribeRows } from "../utils/entryStamp";
import { describeReportType } from "../pages/settings/reportTypeCatalog";

const dmy = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split("-").reverse().join("/") : d || "—");

const ACTION = {
  create: { label: "إدخال", color: "#047857" },
  update: { label: "تعديل", color: "#1d4ed8" },
  delete: { label: "حذف", color: "#b91c1c" },
};
const actionKey = (a) => {
  const s = String(a || "").toLowerCase();
  return s.includes("delete") ? "delete" : s.includes("create") ? "create" : "update";
};

/* The edit history of ONE report, oldest first: the action, the server time,
   the account and the device address of every save. */
function ReportHistory({ id }) {
  const [state, setState] = useState({ status: "loading", rows: [] });

  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/api/audit?reportId=${encodeURIComponent(id)}&limit=200`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => {
        if (!alive) return;
        const rows = (j?.rows || []).slice().sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
        setState({ status: "ready", rows });
      })
      .catch(() => { if (alive) setState({ status: "failed", rows: [] }); });
    return () => { alive = false; };
  }, [id]);

  if (state.status === "loading") return <div style={msg}>جاري التحميل…</div>;
  if (state.status === "failed") return <div style={{ ...msg, color: "#b91c1c" }}>تعذّر تحميل السجل.</div>;
  if (!state.rows.length) return <div style={msg}>لا توجد حركات مسجّلة لهذا التقرير.</div>;
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", background: "#fff" }}>
      <thead>
        <tr style={{ background: "#e0f2fe", color: "#0c4a6e" }}>
          {["الحركة", "الوقت", "الحساب", "عنوان الجهاز"].map((h) => (
            <th key={h} style={{ textAlign: "right", padding: "6px 10px", whiteSpace: "nowrap" }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {state.rows.map((r, i) => {
          const a = ACTION[actionKey(r.action)];
          return (
            <tr key={r.id || i} style={{ borderBottom: "1px solid #e2e8f0" }}>
              <td style={{ ...td, fontWeight: 900, color: a.color }}>{a.label}</td>
              <td style={td}>{fmtEntryTime(r.created_at)}</td>
              <td style={td}>{String(r.username || "").trim() || "—"}</td>
              <td style={{ ...td, direction: "ltr", textAlign: "right", color: "#64748b" }}>{String(r.ip_addr || "").trim() || "—"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function EntryLogPanel({ onClose }) {
  const [rows, setRows] = useState(() => loadedRows());
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState(null);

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
        position: "fixed", top: 52, right: 8, zIndex: 9995, width: "min(760px, calc(100vw - 16px))",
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
                {["وقت الإدخال", "الحساب", "التقرير", "تاريخ التقرير", "المرجع", "آخر تعديل", "السجل"].map((h) => (
                  <th key={h} style={{ textAlign: "right", padding: "8px 10px", borderBottom: "1px solid #e2e8f0", color: "#475569", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const key = String(r.id);
                const open = openId === key;
                return (
                  <Fragment key={key}>
                    <tr>
                      <td style={td}><b>{fmtEntryTime(r.entry.at)}</b>{r.entry.legacy ? <span title="سجل قديم — الوقت من قاعدة البيانات" style={{ color: "#b45309" }}> ~</span> : null}</td>
                      <td style={td}>{r.entry.by}</td>
                      <td style={td}>{r.label}</td>
                      <td style={td}>{dmy(r.date)}</td>
                      <td style={{ ...td, direction: "ltr", textAlign: "right" }}>{r.refNo || "—"}</td>
                      <td style={{ ...td, color: "#64748b" }}>{r.edited ? fmtEntryTime(r.edited) : "—"}</td>
                      <td style={td}>
                        <button
                          type="button"
                          aria-expanded={open}
                          onClick={() => setOpenId(open ? null : key)}
                          style={{
                            border: "1px solid #7dd3fc", background: open ? "#0ea5e9" : "#fff",
                            color: open ? "#fff" : "#0369a1", borderRadius: 999, padding: "4px 10px",
                            fontWeight: 850, fontSize: 12, cursor: "pointer",
                          }}
                        >
                          {open ? "إخفاء" : "📜 السجل"}
                        </button>
                      </td>
                    </tr>
                    {open ? (
                      <tr>
                        <td colSpan={7} style={{ padding: "6px 12px 12px", background: "#f8fafc" }}>
                          <ReportHistory id={r.id} />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

const td = { padding: "7px 10px", borderBottom: "1px solid #f1f5f9", whiteSpace: "nowrap" };
const msg = { padding: 12, color: "#64748b", fontWeight: 700 };
