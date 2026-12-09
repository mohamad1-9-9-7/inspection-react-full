// src/pages/monitor/branches/pos19/pos19_inputs/CookingTemperatureMonitoringInput.jsx
// Cooking record (CCP) — ONE product per row.
//
// The paper form squeezed three products side by side into each line, which
// made the screen hard to read and impossible to check. Here every cooked
// batch is its own row: code → product (locked), what kind of food (it sets
// the core-temperature limit), how it was cooked, start / end time (12-hour),
// core temperature → PASS / FAIL on the spot, and the re-check when it failed.
//
// Each row also carries p1_name / p1_time / p1_temp / comment so sheets
// opened by the older viewer and exports still show the product.
import React, { useState } from "react";
import { Link } from "react-router-dom";
import ReportHeader from "../_shared/AlMawashiHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai,
  usePos19CheckedBy, SignOffFooter, ProductCodeInput, LockedName, Time12Input, nowTime12,
} from "../_shared/pos19EntryKit";

const TYPE     = "pos19_cooking_temperature";
const BRANCH   = "POS 19";
const FORM_REF = "FSM-QM/REC/CR";

/* The food decides the limit. */
export const COOK_CATEGORIES = [
  { value: "meat",    label: "Red meat — whole cuts", min: 75 },
  { value: "poultry", label: "Poultry",               min: 82 },
  { value: "minced",  label: "Minced / burger / kebab", min: 82 },
  { value: "seafood", label: "Fish / seafood",        min: 75 },
  { value: "rice",    label: "Rice / grains / veg",   min: 75 },
  { value: "other",   label: "Other",                 min: 75 },
];
const METHODS = ["Grill", "Oven", "Deep fry", "Pan fry", "Boil", "Steam", "Braise / stew", "Other"];
const limitOf = (cat) => (COOK_CATEGORIES.find((c) => c.value === cat) || COOK_CATEGORIES[0]).min;

function resultOf(r) {
  const min = limitOf(r.category);
  const t = parseFloat(r.coreTemp);
  if (!Number.isFinite(t)) return "";
  if (t >= min) return "PASS";
  const re = parseFloat(r.recheckTemp);
  if (Number.isFinite(re) && re >= min) return "PASS (re-cooked)";
  return "FAIL";
}

const emptyRow = () => ({
  productCode: "", productName: "", category: "meat", method: "", batch: "",
  startTime: "", endTime: "", coreTemp: "", recheckTemp: "", correctiveAction: "", remarks: "",
});

/** A row saved by the old three-products-per-line sheet → up to three rows. */
function splitLegacy(e) {
  if (e.productName !== undefined || e.productCode !== undefined) return [{ ...emptyRow(), ...e }];
  return ["p1", "p2", "p3"]
    .filter((k) => String(e[`${k}_name`] || "").trim())
    .map((k) => ({
      ...emptyRow(),
      productCode: e[`${k}_nameCode`] || "",
      productName: e[`${k}_name`] || "",
      endTime: e[`${k}_time`] || "",
      coreTemp: e[`${k}_temp`] || "",
      remarks: e.comment || "",
    }));
}

const inputStyle = {
  width: "100%", boxSizing: "border-box", border: "1px solid #c7d2fe", borderRadius: 6,
  padding: "5px 6px", display: "block", minWidth: 0, fontSize: 12, background: "#fff",
};
const btnStyle = (bg) => ({
  background: bg, color: "#fff", border: "none", borderRadius: 10, padding: "10px 14px",
  fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.15)",
});
const RESULT_TONE = {
  "PASS":             { fg: "#166534", bg: "#dcfce7" },
  "PASS (re-cooked)": { fg: "#166534", bg: "#ecfccb" },
  "FAIL":             { fg: "#991b1b", bg: "#fee2e2" },
};

export default function CookingTemperatureMonitoringInput() {
  const [reportDate, setReportDate] = useState(todayDubai);
  const [rows, setRows]             = useState(() => [emptyRow(), emptyRow(), emptyRow()]);
  const [verifiedBy, setVerifiedBy] = useState("");
  const [saving, setSaving]         = useState(false);
  const sig = usePos19CheckedBy();

  const day = usePos19Day(TYPE, reportDate, {
    onLoad: (p) => {
      const list = (Array.isArray(p.entries) ? p.entries : []).flatMap(splitLegacy);
      setRows(list.length ? list : [emptyRow(), emptyRow(), emptyRow()]);
      setVerifiedBy(p.verifiedBy || "");
      sig.load({ ...p, checkedBy: p.checkedBy || p.entries?.find?.((r) => r.monitoredBy)?.monitoredBy || "" });
    },
    onBlank: () => {
      setRows([emptyRow(), emptyRow(), emptyRow()]);
      setVerifiedBy("");
      sig.reset();
    },
  });
  const dateStatus = useReportDateStatus(TYPE, reportDate, { editing: day.editing });

  const update = (i, patch) => setRows((prev) => prev.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  async function handleSave() {
    if (!reportDate) { alert("الرجاء تحديد التاريخ"); return; }
    const entries = rows.filter((r) => String(r.productCode || "").trim() || String(r.productName || "").trim() || String(r.coreTemp || "").trim());
    if (!entries.length) { alert("أضف منتجاً واحداً على الأقل."); return; }
    for (let i = 0; i < entries.length; i++) {
      const r = entries[i];
      if (!String(r.productName || "").trim()) { alert(`Row ${i + 1}: type a valid item code.`); return; }
      if (!String(r.coreTemp || "").trim()) { alert(`Row ${i + 1}: enter the core temperature.`); return; }
      if (resultOf(r) === "FAIL" && !String(r.correctiveAction || "").trim()) {
        alert(`Row ${i + 1} (${r.productName}): below ${limitOf(r.category)}°C — re-cook and record the re-check, or write the corrective action.`);
        return;
      }
    }
    if (sig.errors.length) { alert("⚠️ " + sig.errors.join("\n")); return; }
    const signed = sig.fields();
    setSaving(true);
    try {
      await savePos19Report({
        type: TYPE,
        day,
        dateStatus,
        label: `Al Warqa Kitchen Cooking Record ${reportDate}`,
        // products cooked and logged on a phone (QR) meanwhile are kept
        merge: {
          slots: ["endTime", "coreTemp", "recheckTemp", "correctiveAction"],
          onMerged: (p) => setRows((p.entries || []).flatMap(splitLegacy)),
        },
        payload: {
          branch: BRANCH, formRef: FORM_REF, classification: "Official",
          documentTitle: "Cooking Record",
          layout: "per-product",
          area: "Kitchen",
          reportDate,
          entries: entries.map((r) => {
            const result = resultOf(r);
            return {
              ...r,
              criticalLimit: `≥ ${limitOf(r.category)}°C`,
              result,
              // older viewer / exports
              p1_name: r.productName, p1_nameCode: r.productCode, p1_time: r.endTime, p1_temp: r.coreTemp,
              comment: [result, r.correctiveAction, r.remarks].filter(Boolean).join(" · "),
              monitoredBy: signed.checkedBy,
            };
          }),
          ...signed,
          verifiedBy,
        },
      });
    } finally { setSaving(false); }
  }

  const thCell = {
    border: "1px solid #1f3b70", padding: "8px 4px", textAlign: "center", whiteSpace: "pre-line",
    fontWeight: 700, background: "#f5f8ff", color: "#0b1f4d", fontSize: 12,
  };
  const tdCell = { border: "1px solid #1f3b70", padding: "6px 4px", textAlign: "center", verticalAlign: "middle" };

  const passed = rows.filter((r) => resultOf(r).startsWith("PASS")).length;
  const failed = rows.filter((r) => resultOf(r) === "FAIL").length;

  return (
    <div style={{ background:"#fff", border:"1px solid #dbe3f4", borderRadius:12, padding:16, color:"#0b1f4d" }}>
      <ReportHeader
        title="Cooking Temperature Record (CCP)"
        fields={[
          { label: "Document No", value: FORM_REF },
          { label: "Branch", value: BRANCH },
          { label: "Section", value: "Kitchen" },
          { label: "Report Date", type: "date", value: reportDate, onChange: setReportDate, note: dateStatus.note },
        ]}
      />

      <div style={{ display:"flex", gap:10, alignItems:"flex-start", padding:"12px 14px", background:"#fffbeb", border:"1px solid #fde68a", borderLeft:"4px solid #f59e0b", borderRadius:8, color:"#78350f", fontSize:13, lineHeight:1.55, marginBottom:12 }}>
        <div style={{ fontSize:18, lineHeight:1 }}>🌡️</div>
        <div>
          <strong>Critical Limit (CCP):</strong> core temperature <b>≥ 75°C</b> for at least 15 seconds —
          <b> poultry and minced meat ≥ 82°C</b>. Probe the thickest part with a calibrated thermometer.
          One row per cooked batch; the limit follows the food type you choose. A batch below the limit is cooked further
          and checked again (Re-check °C), then moved to hot holding (≥ 60°C).
        </div>
      </div>

      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", tableLayout:"fixed", fontSize:12, minWidth: 1320 }}>
          <colgroup>
            <col style={{ width: 36 }} />
            <col style={{ width: 100 }} />
            <col style={{ width: 190 }} />
            <col style={{ width: 150 }} />
            <col style={{ width: 110 }} />
            <col style={{ width: 80 }} />
            <col style={{ width: 165 }} />
            <col style={{ width: 165 }} />
            <col style={{ width: 80 }} />
            <col style={{ width: 80 }} />
            <col style={{ width: 95 }} />
            <col style={{ width: 160 }} />
            <col style={{ width: 40 }} />
          </colgroup>
          <thead>
            <tr>
              <th style={thCell}>#</th>
              <th style={thCell}>Item Code</th>
              <th style={thCell}>Product</th>
              <th style={thCell}>Food Type{"\n"}(sets the limit)</th>
              <th style={thCell}>Method</th>
              <th style={thCell}>Batch / Qty</th>
              <th style={thCell}>Start Time</th>
              <th style={thCell}>End Time{"\n"}(probe)</th>
              <th style={thCell}>Core °C</th>
              <th style={thCell}>Re-check °C</th>
              <th style={thCell}>Result</th>
              <th style={thCell}>Corrective Action / Remarks</th>
              <th style={thCell}></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const min = limitOf(r.category);
              const result = resultOf(r);
              const tone = RESULT_TONE[result];
              const core = parseFloat(r.coreTemp);
              const low = Number.isFinite(core) && core < min;
              return (
                <tr key={i}>
                  <td style={{ ...tdCell, fontWeight: 800, background: "#f8fafc" }}>{i + 1}</td>
                  <td style={tdCell}>
                    <ProductCodeInput code={r.productCode} name={r.productName} onChange={({ code, name }) => update(i, { productCode: code, productName: name })} style={inputStyle} />
                  </td>
                  <td style={tdCell}><LockedName name={r.productName} /></td>
                  <td style={tdCell}>
                    <select value={r.category} onChange={(e) => update(i, { category: e.target.value })} style={inputStyle}>
                      {COOK_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label} (≥{c.min}°C)</option>)}
                    </select>
                  </td>
                  <td style={tdCell}>
                    <select value={r.method} onChange={(e) => update(i, { method: e.target.value })} style={inputStyle}>
                      <option value=""></option>
                      {METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </td>
                  <td style={tdCell}><input value={r.batch} onChange={(e) => update(i, { batch: e.target.value })} style={inputStyle} placeholder="kg / pcs" /></td>
                  <td style={tdCell}><Time12Input value={r.startTime} onChange={(v) => update(i, { startTime: v })} /></td>
                  <td style={tdCell}><Time12Input value={r.endTime} onChange={(v) => update(i, { endTime: v })} /></td>
                  <td style={{ ...tdCell, background: low ? "#fde8e8" : "" }}>
                    <input
                      type="number" step="0.1" value={r.coreTemp} placeholder="°C"
                      onChange={(e) => update(i, { coreTemp: e.target.value, ...(e.target.value && !r.endTime ? { endTime: nowTime12() } : null) })}
                      style={{ ...inputStyle, background: low ? "#fde8e8" : "#fff", fontWeight: 800 }}
                    />
                  </td>
                  <td style={tdCell}>
                    <input
                      type="number" step="0.1" value={r.recheckTemp} placeholder={low ? `≥ ${min}` : "—"} disabled={!low && !r.recheckTemp}
                      onChange={(e) => update(i, { recheckTemp: e.target.value })}
                      style={{ ...inputStyle, background: !low && !r.recheckTemp ? "#f1f5f9" : "#fff" }}
                    />
                  </td>
                  <td style={{ ...tdCell, background: tone?.bg || "", color: tone?.fg || "#94a3b8", fontWeight: 900 }}>
                    {result || "—"}
                  </td>
                  <td style={tdCell}>
                    <input
                      value={r.correctiveAction} onChange={(e) => update(i, { correctiveAction: e.target.value })}
                      placeholder={result === "FAIL" ? "Required" : "Optional"}
                      style={{ ...inputStyle, borderColor: result === "FAIL" && !r.correctiveAction ? "#ef4444" : "#c7d2fe" }}
                    />
                  </td>
                  <td style={tdCell}>
                    {rows.length > 1 && (
                      <button type="button" onClick={() => setRows((prev) => prev.filter((_, k) => k !== i))} title="Remove row"
                        style={{ background: "#fee2e2", color: "#b91c1c", border: "1px solid #fecaca", borderRadius: 6, padding: "4px 7px", cursor: "pointer", fontWeight: 800 }}>
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" onClick={() => setRows((prev) => [...prev, emptyRow()])} style={{ ...btnStyle("#0ea5e9"), padding: "6px 12px", fontSize: 12 }}>+ Add product</button>
        <span style={{ fontSize: 12, fontWeight: 800, color: "#166534" }}>✓ Pass: {passed}</span>
        <span style={{ fontSize: 12, fontWeight: 800, color: failed ? "#b91c1c" : "#94a3b8" }}>✗ Fail: {failed}</span>
      </div>

      <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />

      <div style={{ display:"flex", gap:8, marginTop:14, flexWrap:"wrap" }}>
        <button onClick={handleSave} disabled={saving || day.loading || dateStatus.blocked} style={btnStyle("#2563eb")}>
          {saving ? "Saving…" : day.editing ? "Update Cooking Record" : "Save Cooking Record"}
        </button>
        <DayStatus day={day} />
        <Link to="/monitor/pos19-quick/cooking" title="Phone entry: scan the sticker on the grill / oven" style={{ background: "#fff", color: "#1d4ed8", border: "1px solid #bfdbfe", borderRadius: 10, padding: "8px 12px", fontWeight: 800, textDecoration: "none" }}>📱 QR stickers</Link>
      </div>
    </div>
  );
}
