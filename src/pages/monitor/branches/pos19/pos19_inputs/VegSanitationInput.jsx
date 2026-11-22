// src/pages/monitor/branches/pos19/pos19_inputs/VegSanitationInput.jsx
import React, { useMemo, useState } from "react";
import { queuedMessage, saveReport } from "../../../../../utils/reportOutbox";
import ReportHeader from "../_shared/AlMawashiHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai, FoodItemInput,
  usePos19CheckedBy, SignOffFooter, Time12Input, nowTime12,
} from "../_shared/pos19EntryKit";

/* PAA test strip (Micro Essential PAA-160): dip 1–2 s, shake, match at 10 s
   (not later than 15 s). Colours read off the vial; the CCP limit is 60–80 ppm. */
export const PAA_STRIPS = [
  { value: "0",   color: "#efeab0", ink: "#57534e" },
  { value: "10",  color: "#c5d3c7", ink: "#334155" },
  { value: "30",  color: "#7d9bb5", ink: "#fff" },
  { value: "60",  color: "#4f5d92", ink: "#fff" },
  { value: "80",  color: "#363a6b", ink: "#fff" },
  { value: "160", color: "#1f2a27", ink: "#fff" },
];
export function paaStatus(v) {
  const n = Number(v);
  if (String(v ?? "").trim() === "" || !Number.isFinite(n)) return null;
  if (n < 60) return { key: "low", label: "LOW — re-sanitize", fg: "#991b1b", bg: "#fee2e2" };
  if (n > 80) return { key: "high", label: "HIGH — dilute & re-test", fg: "#92400e", bg: "#fef3c7" };
  return { key: "ok", label: "PASS (60–80 ppm)", fg: "#166534", bg: "#dcfce7" };
}
function PaaStripPicker({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 3, flexWrap: "wrap", justifyContent: "center" }}>
      {PAA_STRIPS.map((s) => {
        const on = String(value) === s.value;
        return (
          <button key={s.value} type="button" onClick={() => onChange(on ? "" : s.value)} title={`${s.value} ppm`}
            style={{
              width: 40, height: 34, borderRadius: 7, cursor: "pointer", background: s.color, color: s.ink,
              fontWeight: 900, fontSize: 11.5, border: on ? "3px solid #0b1f4d" : "1px solid #cbd5e1",
              boxShadow: on ? "0 0 0 3px #fde68a" : "none", transform: on ? "scale(1.08)" : "none",
            }}>
            {s.value}
          </button>
        );
      })}
    </div>
  );
}

const DEFAULT_TYPE     = "pos19_veg_sanitation_ccp";
const DEFAULT_BRANCH   = "POS 19";
const DEFAULT_FORM_REF = "TELT/CK/QA/SR/1";

const DOC_META = {
  documentTitle: "Sanitation Record",
  documentNo: "TELT/CK/QA/SR/1",
  issueDate: "01/08/2021",
  revisionNo: "0",
  area: "CENTRAL KITCHEN",
  controllingOfficer: "CHEF",
  approvedBy: "Hussam O. Sarhan / Director",
  companyLine: "AL MAWASHI BRAAI RESTAURANT LLC",
  title: "SANITATION RECORD (CCP) – CENTRAL KITCHEN",
};

const METHODOLOGY_NOTE =
  "Pre-Wash (Fruits & Veg wash with fresh water to remove dirt). " +
  "Disinfect (Soak Fruits & Veg in Peratek solution — contact time: hard skin 90 sec, soft skin 60 sec, leafy 3 min). " +
  "Drain the water. No rinsing required.";

function emptyRow() {
  return {
    time: "",
    productDetails: "",
    quantitySanitized: "",
    contactTime: "",
    peratekConc: "",
    remarks: "",
    verifiedBy: "",
  };
}

export default function VegSanitationInput({
  reportType = DEFAULT_TYPE,
  branch = DEFAULT_BRANCH,
  formRef = DEFAULT_FORM_REF,
  reporter = "pos19",
  docMeta = null,
  areaLabel = "Central Kitchen",
  showEntryDateTime = false,
  initialRowCount = 1,
  allowRowDelete = true,
} = {}) {
  const TYPE = reportType;
  const BRANCH = branch;
  const FORM_REF = formRef;
  const RESOLVED_DOC_META = { ...DOC_META, ...(docMeta || {}), documentNo: formRef };
  // Shared with other branches; the quicker entry (open the day's report here,
  // catalog product picker) is POS 19 only.
  const isPos19 = reporter === "pos19";
  const [reportDate, setReportDate] = useState(todayDubai);

  const [rows, setRows] = useState(() => Array.from({ length: initialRowCount }, () => emptyRow()));
  const [saving, setSaving] = useState(false);
  // Al Warqa Kitchen: one Checked by + one Verified by at the end of the sheet
  const [verifiedBy, setVerifiedBy] = useState("");
  const sig = usePos19CheckedBy();
  const showTime = showEntryDateTime || isPos19;
  const rowVerified = !isPos19;
  const day = usePos19Day(isPos19 ? TYPE : null, reportDate, {
    onLoad: (p) => {
      const list = Array.isArray(p.entries) ? p.entries.map((e) => ({ ...emptyRow(), ...e })) : [];
      setRows(list.length ? list : Array.from({ length: initialRowCount }, () => emptyRow()));
      setVerifiedBy(p.verifiedBy || list.find((r) => r.verifiedBy)?.verifiedBy || "");
      sig.load(p);
    },
    onBlank: () => {
      setRows(Array.from({ length: initialRowCount }, () => emptyRow()));
      setVerifiedBy("");
      sig.reset();
    },
  });
  const dateStatus = useReportDateStatus(TYPE, reportDate, { editing: day.editing });

  const monthText = useMemo(() => {
    const m = String(reportDate || "").match(/^(\d{4})-(\d{2})-\d{2}$/);
    return m ? `${m[2]}/${m[1]}` : "";
  }, [reportDate]);

  const gridStyle = useMemo(() => ({
    width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontSize: 12,
  }), []);

  const thCell = {
    border: "1px solid #1f3b70", padding: "6px 4px",
    textAlign: "center", whiteSpace: "pre-line",
    fontWeight: 700, background: "#f5f8ff", color: "#0b1f4d",
  };
  const tdCell = {
    border: "1px solid #1f3b70", padding: "6px 4px",
    textAlign: "center", verticalAlign: "middle",
  };
  const inputStyle = {
    width: "100%", boxSizing: "border-box",
    border: "1px solid #c7d2fe", borderRadius: 6,
    padding: "4px 6px", display: "block",
    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0,
  };
  const btn = (bg) => ({
    background: bg, color: "#fff", border: "none",
    borderRadius: 10, padding: "10px 14px", fontWeight: 700,
    cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.15)",
  });

  const colDefs = useMemo(() => ([
    <col key="sl"    style={{ width: 50 }} />,
    ...(showTime ? [
      <col key="time" style={{ width: isPos19 ? 170 : 100 }} />,
    ] : []),
    <col key="prod"  style={{ width: 220 }} />,
    <col key="qty"   style={{ width: 130 }} />,
    <col key="ct"    style={{ width: 110 }} />,
    <col key="conc"  style={{ width: isPos19 ? 280 : 130 }} />,
    <col key="rem"   style={{ width: 180 }} />,
    ...(rowVerified ? [<col key="ver" style={{ width: 150 }} />] : []),
    ...(allowRowDelete ? [<col key="del" style={{ width: 70 }} />] : []),
  ]), [showTime, isPos19, rowVerified, allowRowDelete]);

  function updateRow(idx, key, val) {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [key]: val };
      return next;
    });
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()]);
  }

  function removeRow(index) {
    setRows((prev) => prev.length === 1 ? prev : prev.filter((_, rowIndex) => rowIndex !== index));
  }

  async function handleSave() {
    const entries = rows.filter((r) =>
      Object.values(r).some((v) => String(v || "").trim() !== "")
    );
    if (entries.length === 0) {
      alert("لا يوجد بيانات للحفظ.");
      return;
    }
    if (isPos19) {
      const noConc = entries.findIndex((r) => String(r.peratekConc ?? "").trim() === "");
      if (noConc >= 0) { alert(`Row ${noConc + 1}: pick the strip colour (ppm).`); return; }
      const off = entries.findIndex((r) => paaStatus(r.peratekConc)?.key !== "ok" && !String(r.remarks || "").trim());
      if (off >= 0) { alert(`Row ${off + 1}: the reading is outside 60–80 ppm — write the corrective action in Remarks / CA.`); return; }
      if (sig.errors.length) { alert("⚠️ " + sig.errors.join("\n")); return; }
    }
    const payload = {
      branch: BRANCH,
      formRef: FORM_REF,
      docMeta: RESOLVED_DOC_META,
      methodologyNote: METHODOLOGY_NOTE,
      reportDate,
      month: monthText,
      entries,
      ...(isPos19 ? { method: "PAA test strips (ppm)", ...sig.fields(), verifiedBy } : {}),
      savedAt: Date.now(),
    };
    if (isPos19) {
      setSaving(true);
      try {
        await savePos19Report({ type: TYPE, day, dateStatus, label: `Al Warqa Kitchen Veg Sanitation ${reportDate}`, payload });
      } finally { setSaving(false); }
      return;
    }
    try {
      setSaving(true);
      // Without a connection the report waits on this device and is sent
      // later (utils/reportOutbox.js).
      let queued = false;
      try {
        ({ queued } = await saveReport({ body: { reporter, type: TYPE, payload }, label: `POS 19 Veg Sanitation ${payload.reportDate || ""}` }));
      } catch (err) {
        if (err?.status === 409) { alert("⚠️ يوجد تقرير محفوظ لنفس التاريخ. عدّل التقرير من شاشة العرض (View) أو غيّر التاريخ."); return; }
        throw err;
      }
      alert(queued ? queuedMessage("ar") : "✅ تم الحفظ بنجاح!");
      dateStatus.refresh();
    } catch (e) {
      console.error(e);
      alert("❌ فشل الحفظ. تحقق من السيرفر أو الشبكة.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ background: "#fff", border: "1px solid #dbe3f4", borderRadius: 12, padding: 16, color: "#0b1f4d" }}>
      <ReportHeader
        title="Sanitation Record (CCP)"
        subtitle={`Fruits & Vegetables — ${areaLabel}`}
        fields={[
          { label: "Document No", value: RESOLVED_DOC_META.documentNo },
          { label: "Issue Date", value: RESOLVED_DOC_META.issueDate },
          { label: "Revision No", value: RESOLVED_DOC_META.revisionNo },
          { label: "Area", value: RESOLVED_DOC_META.area },
          { label: "Controlling Officer", value: RESOLVED_DOC_META.controllingOfficer },
          { label: "Approved By", value: RESOLVED_DOC_META.approvedBy },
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
        <div style={{ fontSize: 13 }}>{RESOLVED_DOC_META.companyLine}</div>
        <div style={{ fontSize: 15, marginTop: 4 }}>{RESOLVED_DOC_META.title}</div>
      </div>

      {/* CCP critical limit banner */}
      <div style={{
        display: "flex", gap: 10, alignItems: "flex-start",
        padding: "12px 14px", background: "#fffbeb",
        border: "1px solid #fde68a", borderLeft: "4px solid #f59e0b",
        borderRadius: 8, color: "#78350f", fontSize: 13, lineHeight: 1.5, marginBottom: 12,
      }}>
        <div style={{ fontSize: 18, lineHeight: 1 }}>⚠️</div>
        <div>
          <strong>CCP — Critical Limit:</strong> Peratek concentration must be between <b>60–80 ppm</b>.
          {isPos19 && <> Test with the <b>PAA strip</b>: dip 1–2 s, shake off, match the colour at <b>10 s</b> (not later than 15 s).</>}
          <span dir="rtl"> يجب أن تكون القراءة بين <b>60–80 ppm</b>.</span>
          Contact times: <b>hard-skin 90 sec</b>, <b>soft-skin 60 sec</b>, <b>leafy 3 min</b>.
          Any deviation requires re-sanitizing and a Corrective Action.
        </div>
      </div>

      {/* Table */}
      <div style={{ overflowX: "auto" }}>
        <table style={gridStyle}>
          <colgroup>{colDefs}</colgroup>
          <thead>
            <tr>
              <th style={thCell}>SL NO</th>
              {showTime && <th style={thCell}>Time</th>}
              <th style={thCell}>RM / Product Details</th>
              <th style={thCell}>Quantity Sanitized</th>
              <th style={thCell}>Contact Time</th>
              <th style={thCell}>{isPos19 ? "Peratek Conc. — PAA strip (ppm)" : "Conc. of Peratek (ppm)"}</th>
              <th style={thCell}>Remarks / CA</th>
              {rowVerified && <th style={thCell}>Verified By / Signature</th>}
              {allowRowDelete && <th style={thCell}>Action</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={idx}>
                <td style={{ ...tdCell, fontWeight: 700, background: "#f8fafc" }}>{idx + 1}</td>
                {showTime && (
                  <td style={tdCell}>
                    {isPos19
                      ? <Time12Input value={r.time} onChange={(v) => updateRow(idx, "time", v)} />
                      : <input type="time" value={r.time} onChange={(e) => updateRow(idx, "time", e.target.value)} style={inputStyle} />}
                  </td>
                )}
                <td style={tdCell}>
                  {isPos19
                    ? <FoodItemInput value={r.productDetails} code={r.productDetailsCode || ""} onChange={(name, code) => setRows((prev) => prev.map((row, i) => i === idx ? { ...row, productDetails: name, productDetailsCode: code } : row))} style={inputStyle} placeholder="e.g., Lettuce, Tomato" />
                    : <input type="text" value={r.productDetails} onChange={(e) => updateRow(idx, "productDetails", e.target.value)} style={inputStyle} placeholder="e.g., Lettuce, Tomato" />}
                </td>
                <td style={tdCell}><input type="text" value={r.quantitySanitized} onChange={(e) => updateRow(idx, "quantitySanitized", e.target.value)} style={inputStyle} placeholder="kg / pcs" /></td>
                <td style={tdCell}>
                  <select value={r.contactTime} onChange={(e) => updateRow(idx, "contactTime", e.target.value)} style={inputStyle}>
                    <option value=""></option>
                    <option value="90 sec (hard-skin)">90 sec (hard-skin)</option>
                    <option value="60 sec (soft-skin)">60 sec (soft-skin)</option>
                    <option value="3 min (leafy)">3 min (leafy)</option>
                  </select>
                </td>
                <td style={{ ...tdCell, background: isPos19 && paaStatus(r.peratekConc) ? paaStatus(r.peratekConc).bg : "" }}>
                  {isPos19 ? (
                    <>
                      <PaaStripPicker
                        value={r.peratekConc}
                        onChange={(v) => setRows((prev) => prev.map((row, i) => i === idx ? { ...row, peratekConc: v, ...(v && !row.time ? { time: nowTime12() } : null) } : row))}
                      />
                      {paaStatus(r.peratekConc) && (
                        <div style={{ marginTop: 4, fontWeight: 800, fontSize: 11.5, color: paaStatus(r.peratekConc).fg }}>
                          {r.peratekConc} ppm — {paaStatus(r.peratekConc).label}
                        </div>
                      )}
                    </>
                  ) : (
                    <input type="number" step="1" value={r.peratekConc} onChange={(e) => updateRow(idx, "peratekConc", e.target.value)} style={inputStyle} placeholder="ppm" />
                  )}
                </td>
                <td style={tdCell}><input type="text" value={r.remarks} onChange={(e) => updateRow(idx, "remarks", e.target.value)} style={inputStyle} /></td>
                {rowVerified && <td style={tdCell}><input type="text" value={r.verifiedBy} onChange={(e) => updateRow(idx, "verifiedBy", e.target.value)} style={inputStyle} /></td>}
                {allowRowDelete && <td style={tdCell}><button type="button" onClick={() => removeRow(idx)} disabled={rows.length === 1} style={{ ...btn("#dc2626"), padding: "6px 9px", opacity: rows.length === 1 ? 0.5 : 1, cursor: rows.length === 1 ? "not-allowed" : "pointer" }}>Delete</button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add row */}
      <div style={{ marginTop: 8 }}>
        <button onClick={addRow} style={{ ...btn("#0ea5e9"), padding: "6px 10px", fontSize: 12 }}>+ Add Row</button>
      </div>

      {/* Methodology note */}
      <div style={{ marginTop: 14, padding: "10px 12px", background: "#f0f9ff", border: "1px solid #bae6fd", borderRadius: 8, fontSize: 12, color: "#0c4a6e" }}>
        <strong>Sanitizing Methodology:</strong> {METHODOLOGY_NOTE}
      </div>

      {isPos19 && <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />}

      {/* Save */}
      <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
        <button onClick={handleSave} disabled={saving || day.loading || dateStatus.blocked} style={btn("#2563eb")}>
          {saving ? "Saving…" : day.editing ? "Update Sanitation Record" : dateStatus.blocked ? "🔒 محفوظ مسبقاً" : "Save Sanitation Record"}
        </button>
        {isPos19 && <DayStatus day={day} />}
      </div>
    </div>
  );
}
