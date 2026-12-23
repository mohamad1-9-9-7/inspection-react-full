// src/components/EntryDetailsPanel.jsx
// 🕒 Full entry details of ONE report — for ADMINS only, never printed.
//
// Shows when the record was entered (UAE date + time, server clock), by which
// account, the last edit, the reference number and the record id; "History"
// opens every create / edit / delete of this record from the server's audit
// trail (/api/audit?reportId= — admin-only there too), with the account, the
// time and the device address of each save.
//
// Usage: <EntryDetailsPanel record={rawApiRow} />  (the row as GET /api/reports
// returns it: { id, reporter, payload, created_at, updated_at }).
import React, { useEffect, useState } from "react";
import API_BASE from "../config/api";
import { entryOf, editedOf, fmtEntryTime, isAdminViewer } from "../utils/entryStamp";
import { useLangState } from "../utils/appLang";

const T = {
  ar: {
    title: "تفاصيل الإدخال",
    adminOnly: "يظهر للأدمن فقط",
    enteredDate: "تاريخ الإدخال",
    enteredTime: "ساعة الإدخال",
    by: "الحساب",
    lastEdit: "آخر تعديل",
    noEdit: "لم يُعدَّل",
    ref: "الرقم المرجعي",
    id: "رقم السجل",
    reportDate: "تاريخ التقرير",
    lines: "عدد الأسطر",
    legacy: "سجل قديم قبل تفعيل ختم الإدخال — الوقت من قاعدة البيانات والحساب كما أرسله الجهاز",
    history: "سجل التعديلات",
    hide: "إخفاء السجل",
    loading: "جاري التحميل…",
    empty: "لا توجد حركات مسجّلة لهذا التقرير.",
    failed: "تعذّر تحميل السجل.",
    create: "إدخال",
    update: "تعديل",
    delete: "حذف",
    device: "عنوان الجهاز",
    onTime: "أُدخل بنفس يوم التقرير",
    late: (n) => `⚠️ إدخال متأخر: ${n} ${n === 1 ? "يوم" : n === 2 ? "يومين" : n <= 10 ? "أيام" : "يوماً"} بعد تاريخ التقرير`,
    early: "أُدخل قبل تاريخ التقرير",
  },
  en: {
    title: "Entry details",
    adminOnly: "Visible to admins only",
    enteredDate: "Entry date",
    enteredTime: "Entry time",
    by: "Account",
    lastEdit: "Last edit",
    noEdit: "Not edited",
    ref: "Reference no.",
    id: "Record id",
    reportDate: "Report date",
    lines: "Lines",
    legacy: "Older record saved before the entry stamp existed — time from the database, account as the device sent it",
    history: "Edit history",
    hide: "Hide history",
    loading: "Loading…",
    empty: "No recorded activity for this report.",
    failed: "Could not load the history.",
    create: "Entered",
    update: "Edited",
    delete: "Deleted",
    device: "Device address",
    onTime: "Entered on the report day",
    late: (n) => `⚠️ Late entry: ${n} day${n === 1 ? "" : "s"} after the report date`,
    early: "Entered before the report date",
  },
};

const s = (v) => String(v ?? "").trim();

/* Whole days between the report's own date and the UAE day it was entered.
   null when either date is unknown. */
function lateDays(reportDate, enteredIso) {
  const rd = s(reportDate).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rd)) return null;
  const d = new Date(enteredIso);
  if (Number.isNaN(d.getTime())) return null;
  const entered = d.toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
  return Math.round((Date.parse(entered) - Date.parse(rd)) / 86400000);
}

function splitStamp(iso) {
  const [d = "", t = ""] = fmtEntryTime(iso).split(" · ");
  return { d, t };
}

export default function EntryDetailsPanel({ record, linesCount, style }) {
  const [lang] = useLangState(() => {
    try { return localStorage.getItem("settings_lang") || "ar"; } catch { return "ar"; }
  });
  const t = T[lang === "en" ? "en" : "ar"];
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(null);
  const [state, setState] = useState("idle"); // idle | loading | error
  const id = record?.id ?? record?._id;

  // A different record clicked in the tree → its own history.
  useEffect(() => { setOpen(false); setRows(null); setState("idle"); }, [id]);

  useEffect(() => {
    if (!open || rows || !id) return undefined;
    let alive = true;
    setState("loading");
    fetch(`${API_BASE}/api/audit?reportId=${encodeURIComponent(id)}&limit=200`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => {
        if (!alive) return;
        const list = (j?.rows || []).slice().sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
        setRows(list); setState("idle");
      })
      .catch(() => { if (alive) setState("error"); });
    return () => { alive = false; };
  }, [open, rows, id]);

  if (!isAdminViewer() || !record) return null;
  const e = entryOf(record);
  if (!e) return null;
  const edited = editedOf(record);
  const p = record.payload || {};
  const at = splitStamp(e.at);
  const late = lateDays(p.reportDate, e.at);
  // 0 = same day (green), 1 = next day (amber), 2+ = red
  const lateStyle = late == null ? null
    : late > 1 ? { bg: "#fee2e2", bd: "#fca5a5", fg: "#991b1b", text: t.late(late) }
    : late === 1 ? { bg: "#fef3c7", bd: "#fcd34d", fg: "#92400e", text: t.late(1) }
    : late === 0 ? { bg: "#d1fae5", bd: "#6ee7b7", fg: "#065f46", text: `✅ ${t.onTime}` }
    : { bg: "#e0e7ff", bd: "#a5b4fc", fg: "#3730a3", text: t.early };

  const cell = { display: "flex", flexDirection: "column", gap: 2, minWidth: 120 };
  const lab = { fontSize: 11, color: "#64748b", fontWeight: 700 };
  const val = { fontSize: 14, color: "#0f172a", fontWeight: 850 };
  const actionColor = { create: "#047857", update: "#1d4ed8", delete: "#b91c1c" };

  return (
    <div
      className="no-print entry-details"
      dir={lang === "en" ? "ltr" : "rtl"}
      style={{
        marginBottom: 12, padding: "10px 14px", borderRadius: 14,
        background: "linear-gradient(180deg,#f8fafc,#eef6ff)", border: "1px dashed #7dd3fc",
        boxShadow: "0 6px 16px rgba(2,132,199,0.06)", ...style,
      }}
    >
      <style>{"@media print{.entry-details{display:none !important}}"}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <div style={{ fontWeight: 900, color: "#0c4a6e", fontSize: 14 }}>
          🕒 {t.title} <span style={{ fontSize: 11, color: "#64748b", fontWeight: 700 }}>· 🔒 {t.adminOnly}</span>
        </div>
        {lateStyle ? (
          <span style={{ padding: "4px 12px", borderRadius: 999, background: lateStyle.bg, border: `1px solid ${lateStyle.bd}`, color: lateStyle.fg, fontWeight: 900, fontSize: 12.5 }}>
            {lateStyle.text}
          </span>
        ) : null}
        {id ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            style={{ border: "1px solid #7dd3fc", background: open ? "#0ea5e9" : "#fff", color: open ? "#fff" : "#0369a1", borderRadius: 999, padding: "5px 12px", fontWeight: 850, fontSize: 12, cursor: "pointer" }}
          >
            {open ? t.hide : `📜 ${t.history}`}
          </button>
        ) : null}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
        <div style={cell}><span style={lab}>{t.enteredDate}</span><span style={val}>{at.d}</span></div>
        <div style={cell}><span style={lab}>{t.enteredTime}</span><span style={val}>{at.t || "—"}</span></div>
        <div style={cell}><span style={lab}>{t.by}</span><span style={val}>👤 {e.by}</span></div>
        <div style={cell}>
          <span style={lab}>{t.lastEdit}</span>
          <span style={{ ...val, color: edited ? "#1d4ed8" : "#94a3b8" }}>{edited ? fmtEntryTime(edited) : t.noEdit}</span>
        </div>
        {s(p.reportDate) ? <div style={cell}><span style={lab}>{t.reportDate}</span><span style={val}>{s(p.reportDate).slice(0, 10)}</span></div> : null}
        {s(p.refNo) ? <div style={cell}><span style={lab}>{t.ref}</span><span style={{ ...val, color: "#312e81" }}>{s(p.refNo)}</span></div> : null}
        {linesCount != null ? <div style={cell}><span style={lab}>{t.lines}</span><span style={val}>{linesCount}</span></div> : null}
        {id ? <div style={cell}><span style={lab}>{t.id}</span><span style={{ ...val, color: "#475569" }}>#{id}</span></div> : null}
      </div>
      {e.legacy ? <div style={{ marginTop: 6, fontSize: 11, color: "#b45309", fontWeight: 700 }}>~ {t.legacy}</div> : null}

      {open && (
        <div style={{ marginTop: 10, borderTop: "1px solid #bae6fd", paddingTop: 8 }}>
          {state === "loading" && <div style={{ color: "#64748b", fontWeight: 700 }}>{t.loading}</div>}
          {state === "error" && <div style={{ color: "#b91c1c", fontWeight: 700 }}>{t.failed}</div>}
          {rows && !rows.length && <div style={{ color: "#64748b", fontWeight: 700 }}>{t.empty}</div>}
          {rows && rows.length > 0 && (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "#e0f2fe", color: "#0c4a6e" }}>
                  <th style={{ padding: 6, textAlign: "start" }}>#</th>
                  <th style={{ padding: 6, textAlign: "start" }}>{t.enteredDate}</th>
                  <th style={{ padding: 6, textAlign: "start" }}>{t.enteredTime}</th>
                  <th style={{ padding: 6, textAlign: "start" }}>{t.by}</th>
                  <th style={{ padding: 6, textAlign: "start" }}>{t.device}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const a = s(r.action).toLowerCase();
                  const k = a.includes("delete") ? "delete" : a.includes("create") ? "create" : "update";
                  const w = splitStamp(r.created_at);
                  return (
                    <tr key={r.id || i} style={{ borderBottom: "1px solid #e2e8f0", background: i % 2 ? "#f8fafc" : "#fff" }}>
                      <td style={{ padding: 6 }}>
                        <span style={{ fontWeight: 850, color: actionColor[k] }}>{t[k]}</span>
                      </td>
                      <td style={{ padding: 6, fontWeight: 700 }}>{w.d}</td>
                      <td style={{ padding: 6, fontWeight: 700 }}>{w.t}</td>
                      <td style={{ padding: 6, fontWeight: 700 }}>{s(r.username) || "—"}</td>
                      <td style={{ padding: 6, color: "#64748b", direction: "ltr", textAlign: "start" }}>{s(r.ip_addr) || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
