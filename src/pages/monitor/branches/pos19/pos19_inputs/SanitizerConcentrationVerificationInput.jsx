// src/pages/monitor/branches/pos19/pos19_inputs/SanitizerConcentrationVerificationInput.jsx
import React, { useMemo, useState } from "react";
import { RowPhotoThumbs } from "../_shared/rowPhotos";
import { queuedMessage, saveReport } from "../../../../../utils/reportOutbox";
import ReportHeader from "../_shared/AlMawashiHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai,
  usePos19CheckedBy, CheckedByField,
} from "../_shared/pos19EntryKit";
import { notify } from '../../../../../utils/notify';
import { useReportFormRef } from "../../_shared/reportRules";


const DEFAULT_TYPE     = "pos19_sanitizer_concentration";
const DEFAULT_BRANCH   = "POS 19";
const DEFAULT_FORM_REF = "FS-HACCP/POS19/SAN/08";

function emptyRow() {
  return {
    sanitizerType: "PH 30",
    location: "",
    targetConc: "200 ppm",
    actualConc: "",
    result: "",        // Pass / Fail
    correctiveAction: "",
    checkedBy: "",
  };
}

function btnStyle(bg) {
  return {
    background: bg, color: "#fff", border: "none",
    borderRadius: 10, padding: "10px 14px", fontWeight: 700,
    cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.15)",
  };
}

export default function SanitizerConcentrationVerificationInput({
  reportType = DEFAULT_TYPE,
  branch = DEFAULT_BRANCH,
  formRef = DEFAULT_FORM_REF,
  reporter = "pos19",
} = {}) {
  const TYPE = reportType;
  const BRANCH = branch;
  const FORM_REF = useReportFormRef(TYPE, formRef);
  // This sheet is shared with POS 10/11/15 and Production; the quicker entry
  // (open the day's report here, Checked by from the Staff Directory) is POS 19 only.
  const isPos19 = reporter === "pos19";
  const [reportDate, setReportDate] = useState(todayDubai);
  const [section, setSection]       = useState("");
  const [rows, setRows]             = useState(() => [emptyRow()]);
  const [verifiedBy, setVerifiedBy] = useState("");
  const [checkedBy, setCheckedBy]   = useState("");
  const [revDate, setRevDate]       = useState("");
  const [revNo, setRevNo]           = useState("");
  const [saving, setSaving]         = useState(false);
  const sig = usePos19CheckedBy();
  const day = usePos19Day(isPos19 ? TYPE : null, reportDate, {
    onLoad: (p) => {
      const list = Array.isArray(p.entries) ? p.entries.map((e) => ({ ...emptyRow(), ...e })) : [];
      setRows(list.length ? list : [emptyRow()]);
      setSection(p.section || "");
      setVerifiedBy(p.verifiedBy || "");
      setRevDate(p.revDate || "");
      setRevNo(p.revNo || "");
      sig.load({ ...p, checkedBy: p.checkedBy || list.find((r) => r.checkedBy)?.checkedBy || "" });
    },
    onBlank: () => {
      setRows([emptyRow()]);
      setSection(""); setVerifiedBy(""); setRevDate(""); setRevNo("");
      sig.reset();
    },
  });
  const dateStatus = useReportDateStatus(TYPE, reportDate, { editing: day.editing });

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
    padding: "4px 6px", display: "block", minWidth: 0,
  };

  function updateRow(idx, key, val) {
    setRows(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], [key]: val };
      return next;
    });
  }
  function addRow()    { setRows(prev => [...prev, emptyRow()]); }
  function removeRow(i){ setRows(prev => prev.length === 1 ? prev : prev.filter((_, idx) => idx !== i)); }

  const colDefs = useMemo(() => ([
    <col key="type"    style={{ width: 160 }} />,
    <col key="loc"     style={{ width: 160 }} />,
    <col key="target"  style={{ width: 110 }} />,
    <col key="actual"  style={{ width: 110 }} />,
    <col key="result"  style={{ width: 90 }} />,
    <col key="ca"      style={{ width: 200 }} />,
    ...(isPos19 ? [] : [<col key="chk" style={{ width: 130 }} />]),
    <col key="del"     style={{ width: 70 }} />,
  ]), [isPos19]);

  async function handleSave() {
    if (!reportDate) { notify("الرجاء تحديد التاريخ"); return; }
    const entries = rows.filter(r => [r.location, r.actualConc, r.result, r.correctiveAction, r.checkedBy]
      .some(value => String(value || "").trim() !== ""));
    if (!entries.length) { notify("أضف على الأقل صفًا واحدًا"); return; }

    // تحقق: Fail يستلزم corrective action
    for (const r of entries) {
      if (r.result === "Fail" && !r.correctiveAction.trim()) {
        notify("يوجد صف نتيجته Fail بدون Corrective Action. الرجاء التعبئة.");
        return;
      }
    }

    if (isPos19) {
      if (sig.errors.length) { notify("⚠️ " + sig.errors.join("\n")); return; }
      const signed = sig.fields();
      setSaving(true);
      try {
        await savePos19Report({
          type: TYPE,
          day,
          dateStatus,
          label: `${BRANCH} Sanitizer ${reportDate}`,
          // rows / readings saved from the phone screen meanwhile are kept
          merge: { slots: ["location","actualConc","sanitizerType","targetConc","result","correctiveAction","photos"], onMerged: (p) => setRows((p.entries || []).map((e) => ({ ...emptyRow(), ...e }))) },
          payload: {
            branch: BRANCH, formRef: FORM_REF, classification: "Official",
            section, reportDate,
            // the viewer reads the checker per row
            entries: entries.map((r) => ({ ...r, checkedBy: signed.checkedBy })),
            ...signed, verifiedBy, revDate, revNo,
          },
        });
      } finally { setSaving(false); }
      return;
    }

    setSaving(true);
    const payload = {
      branch: BRANCH, formRef: FORM_REF, classification: "Official",
      section, reportDate, entries, checkedBy, verifiedBy, revDate, revNo,
      savedAt: Date.now(),
    };
    try {
      // Without a connection the report waits on this device and is sent
      // later (utils/reportOutbox.js).
      let queued = false;
      try {
        ({ queued } = await saveReport({ body: { reporter, type: TYPE, payload }, label: `${BRANCH} Sanitizer ${reportDate}` }));
      } catch (err) {
        if (err?.status === 409) { notify("⚠️ يوجد تقرير محفوظ لنفس التاريخ. عدّله من شاشة العرض (View)."); dateStatus.refresh(); return; }
        throw err;
      }
      notify(queued ? queuedMessage("ar") : "✅ تم الحفظ بنجاح!");
      dateStatus.refresh();
    } catch (e) {
      console.error(e);
      notify("❌ فشل الحفظ. تحقق من السيرفر أو الشبكة.");
    } finally { setSaving(false); }
  }

  return (
    <div style={{ background:"#fff", border:"1px solid #dbe3f4", borderRadius:12, padding:16, color:"#0b1f4d" }}>
      <ReportHeader
        title="Sanitizer Concentration Verification Log"
        fields={[
          { label: "Form Ref", value: FORM_REF },
          { label: "Branch", value: BRANCH },
          { label: "Classification", value: "Official" },
          { label: "Report Date", type: "date", value: reportDate, onChange: setReportDate, note: dateStatus.note },
          { label: "Section", value: section, onChange: setSection, placeholder: "e.g. Butchery" },
        ]}
      />

      {/* Critical info banner */}
      <div style={{ display:"flex", gap:10, alignItems:"flex-start", padding:"12px 14px", background:"#fffbeb", border:"1px solid #fde68a", borderLeft:"4px solid #f59e0b", borderRadius:8, color:"#78350f", fontSize:13, lineHeight:1.5, marginBottom:12 }}>
        <div style={{ fontSize:18, lineHeight:1 }}>⚠️</div>
        <div><strong>Sanitizer / اسم المعقم: PH 30.</strong> &nbsp; <strong>Required reading / القراءة المطلوبة:</strong> The concentration must be between <b>200–400 ppm</b>. يجب أن تكون القراءة بين <b>200–400 ppm</b>. Verify the reading with <b>test strips before each use</b> and after refill. Any reading below 200 ppm or above 400 ppm is out of range and requires corrective action.</div>
      </div>

      {/* Note strip */}
      <div style={{ border:"1px solid #1f3b70", borderBottom:"none" }}>
        <div style={{ ...thCell, background:"#e9f0ff" }}>
          Sanitizer: PH 30 — Actual reading must be within 200–400 ppm — يجب أن تكون القراءة بين 200–400 ppm
        </div>
      </div>

      {/* Table */}
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", tableLayout:"fixed", fontSize:12 }}>
          <colgroup>{colDefs}</colgroup>
          <thead>
            <tr>
              <th style={thCell}>Sanitizer{"\n"}Type</th>
              <th style={thCell}>Location /{ "\n"}Area</th>
              <th style={thCell}>Target{"\n"}Conc. (ppm)</th>
              <th style={thCell}>Actual{"\n"}Conc. (ppm)</th>
              <th style={thCell}>Result{"\n"}(Pass/Fail)</th>
              <th style={thCell}>Corrective{"\n"}Action</th>
              {!isPos19 && <th style={thCell}>Checked{"\n"}by</th>}
              <th style={thCell}>—</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td style={tdCell}><input type="text" value={r.sanitizerType} onChange={e=>updateRow(i,"sanitizerType",e.target.value)} style={inputStyle} placeholder="PH 30" /></td>
                <td style={tdCell}><input type="text" value={r.location} onChange={e=>updateRow(i,"location",e.target.value)} style={inputStyle} placeholder="Area" /></td>
                <td style={tdCell}><input type="text" value={r.targetConc} onChange={e=>updateRow(i,"targetConc",e.target.value)} style={inputStyle} /></td>
                <td style={tdCell}>
                  <input
                    type="number" step="1"
                    value={r.actualConc}
                    onChange={e=>updateRow(i,"actualConc",e.target.value)}
                    style={{ ...inputStyle, background: r.result==="Fail" ? "#fde8e8" : "#fff" }}
                    placeholder="ppm"
                  />
                </td>
                <td style={{ ...tdCell, background: r.result==="Pass" ? "#e7f7ec" : r.result==="Fail" ? "#fde8e8" : "" }}>
                  <select value={r.result} onChange={e=>updateRow(i,"result",e.target.value)} style={inputStyle}>
                    <option value=""></option>
                    <option value="Pass">Pass</option>
                    <option value="Fail">Fail</option>
                  </select>
                </td>
                <td style={tdCell}>
                  <input type="text" value={r.correctiveAction} onChange={e=>updateRow(i,"correctiveAction",e.target.value)} style={{ ...inputStyle, background: r.result==="Fail" ? "#fff7ed" : "#fff" }} placeholder={r.result==="Fail" ? "Required" : "If any"} />
                  <RowPhotoThumbs photos={r.photos} />
                </td>
                {!isPos19 && <td style={tdCell}><input type="text" value={r.checkedBy} onChange={e=>updateRow(i,"checkedBy",e.target.value)} style={inputStyle} /></td>}
                <td style={tdCell}><button onClick={()=>removeRow(i)} disabled={rows.length === 1} style={{...btnStyle("#dc2626"),opacity:rows.length===1?0.5:1,cursor:rows.length===1?"not-allowed":"pointer"}}>Del</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Controls */}
      <div style={{ display:"flex", gap:8, marginTop:12, flexWrap:"wrap" }}>
        <button onClick={addRow}      style={btnStyle("#0ea5e9")}>+ Add Row</button>
        <button onClick={handleSave} disabled={saving || day.loading || dateStatus.blocked} style={btnStyle("#2563eb")}>
          {saving ? "Saving…" : day.editing ? "Update Sanitizer Log" : dateStatus.blocked ? "🔒 محفوظ مسبقاً" : "Save Sanitizer Log"}
        </button>
        {isPos19 && <DayStatus day={day} />}
      </div>

      {/* Footer */}
      {isPos19 && <div style={{ marginTop:16 }}><CheckedByField sig={sig} /></div>}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:12, marginTop:16, alignItems:"center", fontSize:12 }}>
        {!isPos19 && (
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span>Checked by:</span>
            <input value={checkedBy} onChange={e=>setCheckedBy(e.target.value)} style={inputStyle} />
          </div>
        )}
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <span>Verified by:</span>
          <input value={verifiedBy} onChange={e=>setVerifiedBy(e.target.value)} style={inputStyle} />
        </div>
        {!isPos19 && (<>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <span>Rev. Date:</span>
          <input value={revDate} onChange={e=>setRevDate(e.target.value)} style={inputStyle} placeholder="YYYY-MM-DD" />
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <span>Rev. No:</span>
          <input value={revNo} onChange={e=>setRevNo(e.target.value)} style={inputStyle} />
        </div>
        </>)}
      </div>
    </div>
  );
}
