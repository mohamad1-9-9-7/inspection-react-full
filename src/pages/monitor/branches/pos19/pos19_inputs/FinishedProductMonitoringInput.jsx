// src/pages/monitor/branches/pos19/pos19_inputs/FinishedProductMonitoringInput.jsx
import React, { useMemo, useState } from "react";
import ReportHeader from "../_shared/AlMawashiHeader";
import { useKitchenLang } from "../_shared/ReportHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai,
  usePos19CheckedBy, SignOffFooter, ProductCodeInput, LockedName,
} from "../_shared/pos19EntryKit";
import { notify } from '../../../../../utils/notify';

import { useReportFormRef, useDocMeta } from "../../_shared/reportRules";
/* Who the product is for — internal use, or an outside delivery order. */
export const CUSTOMER_TYPES = [
  { value: "Internal", label: "Internal", labelAr: "داخلي" },
  { value: "External Delivery", label: "External Delivery", labelAr: "توصيل خارجي" },
];

/** Row keys the phone screen writes (Pos19QuickForms "finished") — kept from the server on a desk save. */
const PHONE_SLOTS = ["productCode", "productName", "productNameCode", "customerName", "productionDate", "expDate", "deliveryDate", "temp", "quantity", "overallCondition", "remarks", "enteredBy", "enteredByNo"];

const TYPE     = "pos19_finished_product_monitoring";
const BRANCH   = "POS 19";

const DOC_META_DEFAULT = {
  documentTitle: "Finished Product Monitoring Checklist",
  documentNo: "TELT/QA/FP/1",
  issueDate: "05/02/2020",
  revisionNo: "0",
  area: "QA",
  issuedBy: "MOHAMAD ABDULLAH QA",
  controllingOfficer: "QC Assistant",
  approvedBy: "Hussam O. Sarhan / Director",
  companyLine: "TRANS EMIRATES LIVESTOCK TRADING LLC",
  title: "FINISHED PRODUCT MONITORING CHECKLIST – AL MAWASHI BRAAI",
};

function emptyRow() {
  return {
    productCode: "",
    productName: "",
    customerName: "",
    productionDate: "",
    expDate: "",
    deliveryDate: "",
    temp: "",
    quantity: "",
    overallCondition: "",
    remarks: "",
  };
}

export default function FinishedProductMonitoringInput() {
  const DOC_META = useDocMeta("pos19_finished_product_monitoring", DOC_META_DEFAULT);
  const FORM_REF = useReportFormRef("pos19_finished_product_monitoring", "TELT/QA/FP/1");
  const [reportDate, setReportDate] = useState(todayDubai);
  const ar = useKitchenLang() === "ar";

  const [rows, setRows] = useState(() => [emptyRow()]);
  const [correctiveActions, setCorrectiveActions] = useState("");
  const [verifiedBy, setVerifiedBy] = useState("");
  const [saving, setSaving] = useState(false);
  const sig = usePos19CheckedBy();
  const day = usePos19Day(TYPE, reportDate, {
    onLoad: (p) => {
      // older rows kept the code as productNameCode
      const list = Array.isArray(p.entries) ? p.entries.map((e) => ({ ...emptyRow(), productCode: e.productNameCode || "", ...e })) : [];
      setRows(list.length ? list : [emptyRow()]);
      setCorrectiveActions(p.correctiveActions || "");
      setVerifiedBy(p.verifiedBy || "");
      sig.load(p);
    },
    onBlank: () => {
      setRows([emptyRow()]);
      setCorrectiveActions(""); setVerifiedBy("");
      sig.reset();
    },
  });
  const dateStatus = useReportDateStatus(TYPE, reportDate, { editing: day.editing });

  const monthText = useMemo(() => {
    const m = String(reportDate || "").match(/^(\d{4})-(\d{2})-\d{2}$/);
    return m ? `${m[2]}/${m[1]}` : "";
  }, [reportDate]);

  const gridStyle = useMemo(() => ({
    width: "100%", minWidth: 1650, borderCollapse: "collapse", tableLayout: "fixed", fontSize: 13,
  }), []);

  const thCell = {
    border: "1px solid #1e3a8a", padding: "10px 8px",
    textAlign: "center", whiteSpace: "pre-line",
    fontWeight: 800, background: "#1e3a8a", color: "#fff", letterSpacing: ".02em",
  };
  const tdCell = {
    border: "1px solid #dbe3f4", padding: "10px 8px",
    textAlign: "center", verticalAlign: "middle",
  };
  const inputStyle = {
    width: "100%", boxSizing: "border-box", height: 40,
    border: "1px solid #c7d2fe", borderRadius: 8, background: "#fff",
    padding: "0 10px", display: "block",
    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0,
  };
  const btn = (bg) => ({
    background: bg, color: "#fff", border: "none",
    borderRadius: 10, padding: "10px 14px", fontWeight: 700,
    cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.15)",
  });

  const colDefs = useMemo(() => ([
    <col key="sl"      style={{ width: 54 }} />,
    <col key="code"    style={{ width: 140 }} />,
    <col key="prod"    style={{ width: 250 }} />,
    <col key="cust"    style={{ width: 170 }} />,
    <col key="pdate"   style={{ width: 150 }} />,
    <col key="edate"   style={{ width: 150 }} />,
    <col key="ddate"   style={{ width: 150 }} />,
    <col key="temp"    style={{ width: 100 }} />,
    <col key="qty"     style={{ width: 110 }} />,
    <col key="cond"    style={{ width: 160 }} />,
    <col key="rem"     style={{ width: 210 }} />,
    <col key="by"      style={{ width: 130 }} />,
    <col key="del"     style={{ width: 60 }} />,
  ]), []);

  function updateRow(idx, key, val) {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [key]: val };
      return next;
    });
  }

  async function handleSave() {
    const entries = rows
      .filter((r) => Object.values(r).some((v) => String(v || "").trim() !== ""))
      .map((r) => ({ ...r, productNameCode: r.productCode }));
    const unknown = entries.findIndex((r) => String(r.productCode || "").trim() && !String(r.productName || "").trim());
    if (unknown >= 0) { notify(`Row ${unknown + 1}: item code "${entries[unknown].productCode}" is not in the product catalog.`); return; }
    if (entries.length === 0 && !correctiveActions.trim() && !verifiedBy.trim()) {
      notify("لا يوجد بيانات للحفظ.");
      return;
    }
    if (sig.errors.length) { notify("⚠️ " + sig.errors.join("\n")); return; }
    try {
      setSaving(true);
      await savePos19Report({
        type: TYPE,
        day,
        dateStatus,
        label: `Al Warqa Kitchen Finished Product ${reportDate}`,
        // rows saved from phones (QR) since this sheet was opened are kept
        merge: { slots: PHONE_SLOTS, onMerged: (p) => setRows((p.entries || []).map((e) => ({ ...emptyRow(), productCode: e.productNameCode || "", ...e }))) },
        payload: {
          branch: BRANCH,
          formRef: FORM_REF,
          docMeta: DOC_META,
          reportDate,
          month: monthText,
          entries,
          correctiveActions,
          ...sig.fields(),
          verifiedBy,
        },
      });
    } finally {
      setSaving(false);
    }
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()]);
  }
  function removeRow(i) {
    setRows((prev) => (prev.length === 1 ? [emptyRow()] : prev.filter((_, idx) => idx !== i)));
  }

  return (
    <div style={{ background: "#fff", border: "1px solid #dbe3f4", borderRadius: 12, padding: 16, color: "#0b1f4d" }}>
      <ReportHeader
        title="Finished Product Monitoring Checklist"
        subtitle="Al Mawashi Braai"
        fields={[
          { label: "Document No", value: DOC_META.documentNo },
          { label: "Issue Date", value: DOC_META.issueDate },
          { label: "Revision No", value: DOC_META.revisionNo },
          { label: "Area", value: DOC_META.area },
          { label: "Issued By", value: DOC_META.issuedBy },
          { label: "Controlling Officer", value: DOC_META.controllingOfficer },
          { label: "Approved By", value: DOC_META.approvedBy },
          { label: "Branch", value: BRANCH },
          { label: "Report Date", type: "date", value: reportDate, onChange: setReportDate, note: dateStatus.note },
        ]}
      />

      {/* Company / report title banner */}
      <div style={{
        textAlign: "center", padding: "10px 12px", marginBottom: 10,
        background: "#1e3a5f", color: "#fff", borderRadius: 8,
        fontWeight: 800, letterSpacing: 0.3,
      }}>
        <div style={{ fontSize: 13 }}>{DOC_META.companyLine}</div>
        <div style={{ fontSize: 15, marginTop: 4 }}>{DOC_META.title}</div>
      </div>

      {/* Table */}
      <div style={{ overflowX: "auto", borderRadius: 12, border: "1px solid #dbe3f4", boxShadow: "0 6px 18px rgba(30,58,138,.08)" }}>
        <table style={gridStyle}>
          <colgroup>{colDefs}</colgroup>
          <thead>
            <tr>
              <th style={thCell}>SL NO</th>
              <th style={thCell}>Item Code</th>
              <th style={thCell}>Product Name</th>
              <th style={thCell}>Customer</th>
              <th style={thCell}>Production Date</th>
              <th style={thCell}>Exp Date</th>
              <th style={thCell}>Delivery Date</th>
              <th style={thCell}>Temp (°C)</th>
              <th style={thCell}>Quantity</th>
              <th style={thCell}>Overall Condition</th>
              <th style={thCell}>Remarks</th>
              <th style={thCell}>Entered by</th>
              <th style={thCell}>—</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={idx} style={{ background: r.overallCondition === "Not Acceptable" ? "#fef2f2" : idx % 2 ? "#f8fafc" : "#fff" }}>
                <td style={tdCell}>
                  <span style={{ display: "inline-grid", placeItems: "center", width: 28, height: 28, borderRadius: 999, background: "#1e3a8a", color: "#fff", fontWeight: 900 }}>{idx + 1}</span>
                </td>
                <td style={tdCell}><ProductCodeInput code={r.productCode} name={r.productName} onChange={({ code, name }) => setRows((prev) => prev.map((row, i) => i === idx ? { ...row, productCode: code, productName: name } : row))} style={inputStyle} /></td>
                <td style={tdCell}><LockedName name={r.productName} style={{ height: 40, padding: "0 10px", borderRadius: 8 }} /></td>
                <td style={tdCell}>
                  <select value={r.customerName} onChange={(e) => updateRow(idx, "customerName", e.target.value)} style={inputStyle}>
                    <option value=""></option>
                    {CUSTOMER_TYPES.map((c) => <option key={c.value} value={c.value}>{ar ? c.labelAr : c.label}</option>)}
                    {r.customerName && !CUSTOMER_TYPES.some((c) => c.value === r.customerName) ? <option value={r.customerName}>{r.customerName}</option> : null}
                  </select>
                </td>
                <td style={tdCell}><input type="date" value={r.productionDate} onChange={(e) => updateRow(idx, "productionDate", e.target.value)} style={inputStyle} /></td>
                <td style={tdCell}><input type="date" value={r.expDate} onChange={(e) => updateRow(idx, "expDate", e.target.value)} style={inputStyle} /></td>
                <td style={tdCell}><input type="date" value={r.deliveryDate || ""} onChange={(e) => updateRow(idx, "deliveryDate", e.target.value)} style={inputStyle} /></td>
                <td style={tdCell}><input type="number" step="0.1" inputMode="decimal" value={r.temp} onChange={(e) => updateRow(idx, "temp", e.target.value)} style={{ ...inputStyle, textAlign: "center", fontWeight: 900 }} placeholder="°C" /></td>
                <td style={tdCell}><input type="text" value={r.quantity} onChange={(e) => updateRow(idx, "quantity", e.target.value)} style={inputStyle} /></td>
                <td style={tdCell}>
                  <select value={r.overallCondition} onChange={(e) => updateRow(idx, "overallCondition", e.target.value)}
                    style={{ ...inputStyle, fontWeight: 800, ...(r.overallCondition === "Acceptable" ? { background: "#f0fdf4", borderColor: "#86efac", color: "#15803d" } : r.overallCondition === "Not Acceptable" ? { background: "#fef2f2", borderColor: "#fca5a5", color: "#b91c1c" } : {}) }}>
                    <option value=""></option>
                    <option value="Acceptable">Acceptable</option>
                    <option value="Not Acceptable">Not Acceptable</option>
                  </select>
                </td>
                <td style={tdCell}><input type="text" value={r.remarks} onChange={(e) => updateRow(idx, "remarks", e.target.value)} style={{ ...inputStyle, ...(r.overallCondition === "Not Acceptable" && !String(r.remarks || "").trim() ? { borderColor: "#ef4444" } : {}) }} placeholder={r.overallCondition === "Not Acceptable" ? "Corrective action" : ""} /></td>
                <td style={{ ...tdCell, fontWeight: 700, color: "#475569" }} title={r._src === "qr" ? "Saved from a phone" : ""}>
                  {r.enteredBy ? <>{r._src === "qr" ? "📱 " : ""}{r.enteredBy}{r.enteredByNo ? <span style={{ color: "#64748b" }}> (#{r.enteredByNo})</span> : null}</> : <span style={{ color: "#cbd5e1" }}>—</span>}
                </td>
                <td style={tdCell}>
                  <button type="button" onClick={() => removeRow(idx)} title="Delete this row" style={{ width: 40, height: 40, borderRadius: 10, border: "1px solid #fecaca", background: "#fff", color: "#dc2626", fontWeight: 900, cursor: "pointer" }}>🗑</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add row */}
      <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" onClick={addRow} style={btn("#0ea5e9")}>＋ Add Row</button>
      </div>

      {/* Remarks / Corrective Actions */}
      <div style={{ marginTop: 14 }}>
        <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 13 }}>Remarks / Corrective Actions:</div>
        <textarea
          value={correctiveActions}
          onChange={(e) => setCorrectiveActions(e.target.value)}
          rows={3}
          style={{
            width: "100%", boxSizing: "border-box",
            border: "1px solid #c7d2fe", borderRadius: 8,
            padding: "8px 10px", fontSize: 13, color: "#0b1f4d", resize: "vertical",
          }}
        />
      </div>

      <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />

      {/* Save */}
      <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
        <button onClick={handleSave} disabled={saving || day.loading || dateStatus.blocked} style={btn("#2563eb")}>
          {saving ? "Saving…" : day.editing ? "Update Finished Product Checklist" : "Save Finished Product Checklist"}
        </button>
        <DayStatus day={day} />
      </div>
    </div>
  );
}
