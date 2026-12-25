// src/companies/exaltis/reports/StaffSicknessInput.jsx
import React, { useEffect, useRef, useState } from "react";
import API_BASE from "../../../config/api";
import { getActiveCompanyName } from "../../../utils/companyContext";
import { getReportRowByDate, payloadOf, reportId } from "../../../pages/monitor/branches/_shared/reportApi";
import { useSweetsStaff, normalizeEmpNo, normalizeName } from "./sweetsStaff";
import SweetsStaffManager from "./SweetsStaffManager";
import { Bi } from "./bilingual";
import { notify } from '../../../utils/notify';
import { useDocMeta } from "../../../pages/monitor/branches/_shared/reportRules";

const blankRows = () => [
  { employeeNo: "", staffName: "", details: "", action: "", dateFrom: "", dateReturned: "", comments: "" },
  { employeeNo: "", staffName: "", details: "", action: "", dateFrom: "", dateReturned: "", comments: "" },
];

/* ===== API base ===== */


/* ===== Constants ===== */
const TYPE = "sweets_staff_sickness";

const DOC_META_DEFAULT = {
  docTitle: "Staff Sickness Form",
  docNo: "SW-QA-SS-01",
  issueDate: "",
  area: "",
  controllingOfficer: "",
  issuedBy: "",
  approvedBy: "",
};

/* ===== UI helpers ===== */
const card = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 16,
  padding: 16,
};
const table = { width: "100%", borderCollapse: "collapse" };
const th = {
  border: "1px solid #cbd5e1",
  background: "#0f3d2e",
  color: "#fff",
  padding: "8px 10px",
  textAlign: "left",
  fontWeight: 800,
  fontSize: 13,
};
const td = {
  border: "1px solid #cbd5e1",
  padding: "6px 8px",
  verticalAlign: "top",
  background: "#fff",
};
const input = {
  width: "100%",
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  padding: "8px 10px",
  boxSizing: "border-box",
  background: "#fff",
  fontSize: 13,
};
const textarea = { ...input, minHeight: 90, resize: "vertical" };
const label = {
  display: "block",
  fontSize: 12,
  fontWeight: 700,
  color: "#475569",
  textTransform: "uppercase",
  letterSpacing: ".05em",
  marginBottom: 6,
};

const submitBtn = (disabled) => ({
  width: "100%",
  background: disabled ? "#94a3b8" : "linear-gradient(135deg,#0f3d2e,#0b5236)",
  color: "#fff",
  border: "none",
  borderRadius: 12,
  padding: "14px 18px",
  fontWeight: 900,
  fontSize: 16,
  cursor: disabled ? "not-allowed" : "pointer",
  boxShadow: "0 6px 16px rgba(11,82,54,.25)",
  marginTop: 16,
});

const addRowBtn = {
  background: "#0f172a",
  color: "#fff",
  border: "none",
  borderRadius: 10,
  padding: "10px 16px",
  fontWeight: 800,
  cursor: "pointer",
  marginTop: 10,
  fontSize: 13,
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
};

const delRowBtn = {
  background: "#fee2e2",
  color: "#dc2626",
  border: "1px solid #fecaca",
  borderRadius: 8,
  padding: "6px 10px",
  fontWeight: 800,
  cursor: "pointer",
  fontSize: 12,
};

/* ===== Component ===== */
export default function StaffSicknessInput({ type = TYPE, reporter = "sweets" } = {}) {
  const DOC_META = useDocMeta("sweets_staff_sickness", DOC_META_DEFAULT);
  const [headerDate, setHeaderDate] = useState("");
  const [rows, setRows] = useState(blankRows);
  const [remarks, setRemarks] = useState("");
  const [checkedBy, setCheckedBy] = useState({ name: "", date: "" });
  const [verifiedBy, setVerifiedBy] = useState({ name: "", date: "" });

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  /* True once the user has changed anything on the current date's form —
     guards the load effect below from clobbering in-progress typing (its
     fetch can be slow) or a save that just completed while an older,
     now-stale fetch for the same date was still in flight. Reset whenever
     the date itself changes, so switching dates still loads normally. */
  const touchedRef = useRef(false);

  /* Several sick-leave entries can land on the same date, so opening (or
     saving twice under) a date that already has a record must load it
     instead of starting blank — otherwise a second save that date would
     overwrite the first entry rather than add to it. */
  useEffect(() => {
    if (!headerDate) return;
    touchedRef.current = false;
    let cancelled = false;
    (async () => {
      let existing = null;
      try {
        existing = await getReportRowByDate(type, headerDate);
      } catch (e) {
        console.error("StaffSicknessInput: failed to load existing report for", headerDate, e);
        return;
      }
      if (cancelled || touchedRef.current) return;
      const p = existing ? payloadOf(existing) : null;
      if (p) {
        setRows(
          Array.isArray(p.rows) && p.rows.length
            ? p.rows.map((r) => ({
                employeeNo: (r || {}).employeeNo || "",
                staffName: (r || {}).staffName || "",
                details: (r || {}).details || "",
                action: (r || {}).action || "",
                dateFrom: (r || {}).dateFrom || "",
                dateReturned: (r || {}).dateReturned || "",
                comments: (r || {}).comments || "",
              }))
            : blankRows()
        );
        setRemarks(p.remarks || "");
        setCheckedBy({ name: p.footer?.checkedBy?.name || "", date: p.footer?.checkedBy?.date || "" });
        setVerifiedBy({ name: p.footer?.verifiedBy?.name || "", date: p.footer?.verifiedBy?.date || "" });
      } else {
        setRows(blankRows());
        setRemarks("");
        setCheckedBy({ name: "", date: "" });
        setVerifiedBy({ name: "", date: "" });
      }
    })();
    return () => { cancelled = true; };
  }, [type, headerDate]);

  /* Staff list (this company only) — filling in either the employee number or
     the name looks the other one up, so the pair always matches the list. */
  const { roster: staff, byNo, byName } = useSweetsStaff();
  const [staffOpen, setStaffOpen] = useState(false);

  function setRow(idx, field, v) {
    touchedRef.current = true;
    setRows((p) =>
      p.map((r, i) => {
        if (i !== idx) return r;
        if (field === "employeeNo") {
          const match = byNo.get(normalizeEmpNo(v));
          return { ...r, employeeNo: v, ...(match ? { staffName: match.name } : {}) };
        }
        if (field === "staffName") {
          const match = byName.get(normalizeName(v));
          return { ...r, staffName: v, ...(match ? { employeeNo: match.empNo } : {}) };
        }
        return { ...r, [field]: v };
      })
    );
  }
  function addRow() {
    touchedRef.current = true;
    setRows((p) => [...p, { employeeNo: "", staffName: "", details: "", action: "", dateFrom: "", dateReturned: "", comments: "" }]);
  }
  function delRow(idx) {
    touchedRef.current = true;
    setRows((p) => (p.length <= 1 ? p : p.filter((_, i) => i !== idx)));
  }

  async function handleSave() {
    if (!headerDate) return notify("Please select the header date. · اختر التاريخ.");
    const filledRows = rows.filter((r) => (r.staffName || r.details || r.action || r.dateFrom || r.dateReturned || r.comments));
    if (filledRows.length === 0) return notify("Please fill at least one row. · عبّئ سطراً واحداً على الأقل.");

    const payload = {
      headerTop: {
        documentTitle: DOC_META.docTitle,
        documentNo:    DOC_META.docNo,
        issueDate:     DOC_META.issueDate,
        area:          DOC_META.area,
        controllingOfficer: DOC_META.controllingOfficer,
        issuedBy:      DOC_META.issuedBy,
        approvedBy:    DOC_META.approvedBy,
      },
      date: headerDate,
      rows: rows.map((r, i) => ({
        sNo: i + 1,
        employeeNo:   String(r.employeeNo || "").trim(),
        staffName:    r.staffName.trim(),
        details:      r.details.trim(),
        action:       r.action.trim(),
        dateFrom:     r.dateFrom,
        dateReturned: r.dateReturned,
        comments:     r.comments.trim(),
      })),
      remarks: remarks.trim(),
      footer: {
        checkedBy:  { name: checkedBy.name.trim(),  date: checkedBy.date },
        verifiedBy: { name: verifiedBy.name.trim(), date: verifiedBy.date },
      },
      savedAt: Date.now(),
    };

    try {
      setSaving(true);
      setMsg("Saving… · جارٍ الحفظ…");

      // A same-day save must UPDATE the day's one record, not file a second,
      // disconnected report for the same date.
      const existing = await getReportRowByDate(type, headerDate);
      const existingId = existing ? reportId(existing) : "";

      const url = existingId
        ? `${API_BASE}/api/reports/${encodeURIComponent(existingId)}`
        : `${API_BASE}/api/reports`;

      const res = await fetch(url, {
        method: existingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reporter, type, payload }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setMsg("✅ Saved successfully · تم الحفظ بنجاح");
      // Keep the just-saved rows on screen (matching the one-record-per-day
      // load effect above) instead of wiping the form back to blank.
    } catch (e) {
      console.error(e);
      setMsg("❌ Failed to save · فشل الحفظ");
    } finally {
      setSaving(false);
      setTimeout(() => setMsg(""), 3000);
    }
  }

  return (
    <div style={card}>
      {/* ===== Header band ===== */}
      <div
        style={{
          background: "linear-gradient(135deg,#0f3d2e,#0b5236)",
          color: "#fff",
          borderRadius: 12,
          padding: "14px 18px",
          marginBottom: 12,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div>
          <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: ".5px" }}>
             <span style={{ opacity: 0.85, fontWeight: 700 }}>{getActiveCompanyName()}</span>
          </div>
          <div style={{ fontSize: 13, opacity: 0.9 }}><Bi en="Quality Assurance" ar="ضمان الجودة" /></div>
        </div>
        <div style={{ textAlign: "right", fontSize: 12, opacity: 0.95, lineHeight: 1.7 }}>
          <div><Bi en="Doc No:" ar="رقم الوثيقة:" /> <b>{DOC_META.docNo}</b></div>
                    <div><Bi en="Area:" /> <b>{DOC_META.area}</b></div>
        </div>
      </div>

      {/* ===== Issued/Approved row ===== */}
      <table style={{ ...table, marginBottom: 12 }}>
        <tbody>
          <tr>
            <td style={{ ...th, width: 180, color: "#fff" }}><Bi en="Controlling Officer" /></td>
            <td style={td}>{DOC_META.controllingOfficer}</td>
            <td style={{ ...th, width: 180, color: "#fff" }}><Bi en="Document" ar="الوثيقة" /></td>
            <td style={td}>{DOC_META.docTitle}</td>
          </tr>
          <tr>
            <td style={th}><Bi en="Issued by" ar="أصدر بواسطة" /></td>
            <td style={td}>{DOC_META.issuedBy}</td>
            <td style={th}><Bi en="Approved by" ar="اعتمد بواسطة" /></td>
            <td style={td}>{DOC_META.approvedBy}</td>
          </tr>
        </tbody>
      </table>

      {/* ===== Title ===== */}
      <div style={{ textAlign: "center", marginBottom: 14 }}>
        <div style={{ fontStyle: "italic", color: "#0b5236", fontWeight: 800, fontSize: 17 }}>
          <Bi en="Staff Sickness / Occupational Injury Record" ar="سجل مرض الموظفين / إصابات العمل" />
        </div>
      </div>

      {/* ===== Header Date ===== */}
      <div style={{ marginBottom: 14, display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
        <div style={{ maxWidth: 360, flex: 1 }}>
          <span style={label}><Bi en="Date" /></span>
          <input style={input} type="date" value={headerDate} onChange={(e) => setHeaderDate(e.target.value)} />
        </div>
        <button type="button" onClick={() => setStaffOpen(true)}
          style={{ padding: "9px 14px", borderRadius: 9, border: "1px solid #cbd5e1", background: "#fff", fontWeight: 800, cursor: "pointer" }}>
          ✏️ <Bi en={`Staff list (${staff.length})`} ar="قائمة الموظفين" />
        </button>
      </div>
      <SweetsStaffManager open={staffOpen} onClose={() => setStaffOpen(false)} />

      {/* Directory-backed suggestions for both employee columns */}
      <datalist id="staff-empno-options">
        {staff.map((s) => <option key={s.empNo} value={s.empNo}>{s.name}</option>)}
      </datalist>
      <datalist id="staff-empname-options">
        {staff.map((s) => <option key={s.empNo} value={s.name}>{s.empNo}</option>)}
      </datalist>

      {/* ===== Table ===== */}
      <div style={{ overflowX: "auto" }}>
        <table style={table}>
          <colgroup>
            <col style={{ width: 60 }} />
            <col style={{ width: 110 }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: 150 }} />
            <col style={{ width: 150 }} />
            <col />
            <col style={{ width: 70 }} />
          </colgroup>
          <thead>
            <tr>
              <th style={th}><Bi en="S.No" stack center /></th>
              <th style={th}><Bi en="Employee No" stack center /></th>
              <th style={th}><Bi en="Staff Name" ar="اسم الموظف" stack center /></th>
              <th style={th}><Bi en="Details of Sickness" ar="تفاصيل المرض" stack center /></th>
              <th style={th}><Bi en="Action Taken" ar="الإجراء المتخذ" stack center /></th>
              <th style={th}><Bi en="Date From" ar="من تاريخ" stack center /></th>
              <th style={th}><Bi en="Date Returned" ar="تاريخ العودة" stack center /></th>
              <th style={th}><Bi en="Comments" stack center /></th>
              <th style={th}>—</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td style={{ ...td, fontWeight: 800, textAlign: "center", color: "#475569" }}>{i + 1}</td>
                <td style={td}>
                  <input
                    style={input}
                    list="staff-empno-options"
                    placeholder="No. · رقم"
                    value={r.employeeNo || ""}
                    onChange={(e) => setRow(i, "employeeNo", e.target.value)}
                  />
                </td>
                <td style={td}>
                  <input
                    style={input}
                    list="staff-empname-options"
                    placeholder="Name · الاسم"
                    value={r.staffName}
                    onChange={(e) => setRow(i, "staffName", e.target.value)}
                  />
                </td>
                <td style={td}>
                  <textarea style={{ ...input, minHeight: 60, resize: "vertical" }} placeholder="Details… · التفاصيل…" value={r.details} onChange={(e) => setRow(i, "details", e.target.value)} />
                </td>
                <td style={td}>
                  <textarea style={{ ...input, minHeight: 60, resize: "vertical" }} placeholder="Action… · الإجراء…" value={r.action} onChange={(e) => setRow(i, "action", e.target.value)} />
                </td>
                <td style={td}>
                  <input style={input} type="date" value={r.dateFrom} onChange={(e) => setRow(i, "dateFrom", e.target.value)} />
                </td>
                <td style={td}>
                  <input style={input} type="date" value={r.dateReturned} onChange={(e) => setRow(i, "dateReturned", e.target.value)} />
                </td>
                <td style={td}>
                  <textarea style={{ ...input, minHeight: 60, resize: "vertical" }} placeholder="Comments… · تعليقات…" value={r.comments} onChange={(e) => setRow(i, "comments", e.target.value)} />
                </td>
                <td style={{ ...td, textAlign: "center" }}>
                  <button type="button" onClick={() => delRow(i)} style={delRowBtn} disabled={rows.length <= 1}>
                    🗑
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button type="button" onClick={addRow} style={addRowBtn}>
        ＋ <Bi en="Add Row" />
      </button>

      {/* ===== Remarks ===== */}
      <div style={{ marginTop: 16, padding: 14, border: "1px solid #cbd5e1", borderRadius: 12, background: "#f8fafc" }}>
        <span style={label}><Bi en="Remarks / Corrective Actions" ar="الملاحظات / الإجراءات التصحيحية" /></span>
        <textarea
          style={textarea}
          placeholder="Enter corrective actions taken… · أدخل الإجراءات التصحيحية المتخذة…"
          value={remarks}
          onChange={(e) => { touchedRef.current = true; setRemarks(e.target.value); }}
        />
      </div>

      {/* ===== Sign-off ===== */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12, marginTop: 14 }}>
        <div style={{ padding: 14, border: "1px solid #e5e7eb", borderRadius: 12, background: "#fafafa" }}>
          <span style={label}><Bi en="Checked By" /></span>
          <input
            style={{ ...input, marginBottom: 8 }}
            placeholder="Signature (type full name) · التوقيع (الاسم الكامل)"
            value={checkedBy.name}
            onChange={(e) => { touchedRef.current = true; setCheckedBy((p) => ({ ...p, name: e.target.value })); }}
          />
          <input style={input} type="date" value={checkedBy.date} onChange={(e) => { touchedRef.current = true; setCheckedBy((p) => ({ ...p, date: e.target.value })); }} />
        </div>
        <div style={{ padding: 14, border: "1px solid #e5e7eb", borderRadius: 12, background: "#fafafa" }}>
          <span style={label}><Bi en="Verified By" /></span>
          <input
            style={{ ...input, marginBottom: 8 }}
            placeholder="Signature (type full name) · التوقيع (الاسم الكامل)"
            value={verifiedBy.name}
            onChange={(e) => { touchedRef.current = true; setVerifiedBy((p) => ({ ...p, name: e.target.value })); }}
          />
          <input style={input} type="date" value={verifiedBy.date} onChange={(e) => { touchedRef.current = true; setVerifiedBy((p) => ({ ...p, date: e.target.value })); }} />
        </div>
      </div>

      {/* ===== Submit ===== */}
      <button onClick={handleSave} disabled={saving} style={submitBtn(saving)}>
        {saving ? <Bi en="Saving…" /> : <>📝 <Bi en="Submit Record" ar="إرسال السجل" /></>}
      </button>
      {msg && (
        <div style={{ textAlign: "center", marginTop: 10, fontWeight: 800, color: msg.startsWith("✅") ? "#16a34a" : msg.startsWith("❌") ? "#dc2626" : "#334155" }}>
          {msg}
        </div>
      )}
    </div>
  );
}
