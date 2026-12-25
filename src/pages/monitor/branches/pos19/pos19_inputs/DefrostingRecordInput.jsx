// src/pages/monitor/branches/pos19/pos19_inputs/DefrostingRecordInput.jsx
import React, { useEffect, useRef, useState } from "react";
import { newOutboxId, queuedMessage, saveReport } from "../../../../../utils/reportOutbox";
import ReportHeader from "../_shared/AlMawashiHeader";
import { OpenFromEarlierDays } from "../_shared/carryOver";
import { getReportByDate, reportId, invalidateReportDates } from "../_shared/reportsApi";
import useReportDateStatus from "../_shared/useReportDateStatus";
import { readDayFresh, mergeEntries, withRowIds } from "../_shared/pos19Quick";
import { usePos19CheckedBy, SignOffFooter, ProductCodeInput, LockedName, Time12Input } from "../_shared/pos19EntryKit";
import { notify } from '../../../../../utils/notify';

import { useReportFormRef } from "../../_shared/reportRules";
/* Fields the phone screen (Pos19QuickForms) writes — kept on a desk save. */
const PHONE_SLOTS = ["rawMaterialCode","rawMaterial","quantity","defrostTemp","startTemp","defStartDate","defStartTime","endTemp","defEndDate","defEndTime","remarks"];

/* This page's id for new records (see the save below). */
const SHEET_ID = newOutboxId();


const TYPE     = "pos19_defrosting_record";
const BRANCH   = "POS 19";

const today = () => {
  try { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }); }
  catch { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
};

const EMPTY_ROW = () => ({
  rawMaterial: "", quantity: "", brand: "", rmProdDate: "", rmExpDate: "",
  defStartDate: "", defStartTime: "", startTemp: "",
  defEndDate: "", defEndTime: "", endTemp: "",
  defrostTemp: "", remarks: "",
});

/* tooltips for each field */
const HELP = {
  rawMaterial:  "Name of the frozen raw material being defrosted (e.g., Chicken, Beef, Fish).",
  quantity:     "Quantity defrosted (kg, units, etc.).",
  brand:        "Brand / manufacturer of the raw material.",
  rmProdDate:   "Production date printed on the raw material package.",
  rmExpDate:    "Expiry date printed on the raw material package.",
  defStartDate: "Date when defrosting started.",
  defStartTime: "Time when defrosting started.",
  startTemp:    "Temperature (°C) of the product at the start of defrosting.",
  defEndDate:   "Date when defrosting was completed.",
  defEndTime:   "Time when defrosting was completed.",
  endTemp:      "Temperature (°C) of the product at the end of defrosting. Must be ≤ 5°C.",
  defrostTemp:  "Ambient/chiller temperature where defrosting occurred (target ≤ 5°C).",
  remarks:      "Any deviations, corrective actions, or notes.",
};

export default function DefrostingRecordInput() {
  const FORM_REF = useReportFormRef("pos19_defrosting_record", "FS-HACCP/POS19/DFR/01");
  const [reportDate, setReportDate] = useState(today());
  const [entries, setEntries]       = useState([EMPTY_ROW(), EMPTY_ROW()]);
  const sig = usePos19CheckedBy();
  const sigRef = useRef(sig);
  sigRef.current = sig;
  const [verifiedBy, setVerifiedBy] = useState("");
  const [, setSection]       = useState("");
  const [saving, setSaving]                 = useState(false);
  const [existingReport, setExistingReport] = useState(null);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [loadMsg, setLoadMsg] = useState("");
  const dateStatus = useReportDateStatus(TYPE, reportDate, { editing: !!existingReport?.id });
  const reqIdRef = useRef(0);

  const rowHasData = (r) =>
    Object.values(r).some(v => String(v ?? "").trim() !== "");

  const chRow  = (i, key, val) => setEntries(p => { const n=[...p]; n[i]={...n[i], [key]:val}; return n; });
  const addRow = () => setEntries(p => [...p, EMPTY_ROW()]);
  const rmRow  = (i) => setEntries(p => p.length === 1 ? p : p.filter((_, idx) => idx !== i));
  const resetToBlank = () => { setEntries([EMPTY_ROW(), EMPTY_ROW()]); sigRef.current.reset(); setVerifiedBy(""); setSection(""); setExistingReport(null); };

  useEffect(() => {
    if (!reportDate) return;
    const myReq = ++reqIdRef.current;
    (async () => {
      setLoadingExisting(true); setLoadMsg("");
      try {
        const latest = await getReportByDate(TYPE, reportDate);
        if (myReq !== reqIdRef.current) return;
        if (latest) {
          const p = latest?.payload || {};
          setEntries(p.entries?.length ? p.entries.map(r => ({...EMPTY_ROW(), ...r})) : [EMPTY_ROW(), EMPTY_ROW()]);
          sigRef.current.load(p);
          setVerifiedBy(p.verifiedBy || "");
          setSection(p.section || "");
          setExistingReport({ id: reportId(latest), savedAt: p?.savedAt || 0 });
          setLoadMsg("📝 Loaded existing record — edit mode");
        } else {
          resetToBlank();
          setLoadMsg("✏️ New record");
          setTimeout(() => setLoadMsg(m => m === "✏️ New record" ? "" : m), 2500);
        }
      } catch (e) {
        console.warn(e);
        if (myReq === reqIdRef.current) { setLoadMsg("⚠️ Failed to load"); setTimeout(() => setLoadMsg(""), 3500); }
      } finally {
        if (myReq === reqIdRef.current) setLoadingExisting(false);
      }
    })();
  }, [reportDate]);

  async function save() {
    const cleanEntries = entries.filter(rowHasData);
    const unknownCode = cleanEntries.findIndex((r) => String(r.rawMaterialCode || "").trim() && !String(r.rawMaterial || "").trim());
    if (unknownCode >= 0) { notify(`Row ${unknownCode + 1}: item code "${cleanEntries[unknownCode].rawMaterialCode}" is not in the product catalog.`); return; }
    if (!cleanEntries.length) { notify("Please fill at least one row before saving."); return; }
    if (sig.errors.length) { notify("⚠️ " + sig.errors.join("\n")); return; }
    setSaving(true);
    try {
      // phone (QR) rows / readings saved since this sheet was opened are kept
      let freshId = null;
      let merged = withRowIds(cleanEntries);
      try {
        const fresh = await readDayFresh(TYPE, reportDate);
        if (fresh) { freshId = reportId(fresh); merged = mergeEntries(cleanEntries, fresh.payload?.entries, PHONE_SLOTS); }
      } catch (err) { console.warn("DefrostingRecordInput.jsx: ignored error", err); /* offline: save what is on screen */  }
      const recId = existingReport?.id || freshId || null;
      const payload = {
        branch: BRANCH, formRef: FORM_REF, reportDate, section: "Kitchen",
        entries: merged, ...sig.fields(), verifiedBy,
        savedAt: Date.now(),
      };
      // PUT on the existing id (never DELETE+POST: a failed POST would lose the report)
      // Without a connection the report waits on this device and is sent
      // later (utils/reportOutbox.js).
      if (!recId && !payload._outboxId) payload._outboxId = `${SHEET_ID}:${payload.reportDate}`;
      let saved = null;
      try {
        const r = await saveReport({
          body: { reporter: "pos19", type: TYPE, payload },
          id: recId,
          label: `Al Warqa Kitchen Defrosting Record ${payload.reportDate || ""}`,
        });
        if (r.queued) { setLoadMsg(queuedMessage("ar")); setTimeout(() => setLoadMsg(""), 6000); return; }
        saved = r.report;
      } catch (err) {
        if (err?.status === 409) { notify("⚠️ يوجد تقرير محفوظ لنفس التاريخ. عدّله من شاشة العرض (View)."); dateStatus.refresh(); return; }
        throw err;
      }
      const savedId = reportId(saved) ?? recId;
      setEntries(merged.map((r) => ({ ...EMPTY_ROW(), ...r })));
      setExistingReport({ id: savedId, savedAt: payload.savedAt });
      invalidateReportDates(TYPE);
      dateStatus.refresh();
      setLoadMsg(recId ? "✅ Updated" : "✅ Saved");
      setTimeout(() => setLoadMsg(""), 2500);
    } catch (e) {
      notify("❌ Save failed: " + (e?.message || String(e)));
    } finally { setSaving(false); }
  }

  const isHigh = (v) => v && parseFloat(v) > 5;

  return (
    <div style={S.wrap}>
      <ReportHeader
        title="Defrosting Record"
        titleAr="سجل إذابة التجميد"
        subtitle="Al Warqa Kitchen"
        fields={[
          { label: "Form Ref",   value: FORM_REF },
          { label: "Branch",     value: BRANCH },
          { label: "Report Date", type: "date", value: reportDate, onChange: setReportDate, note: dateStatus.note },
          { label: "Section",    value: "Kitchen" },
        ]}
      />
      <OpenFromEarlierDays type={TYPE} date={reportDate} onOpenDay={setReportDate}
        what="defrost(s)" whatAr="إذابة"
        nameOf={(r) => r.rawMaterial}
        isOpen={(r) => (String(r.startTemp ?? "").trim() || String(r.defStartTime ?? "").trim()) && !String(r.endTemp ?? "").trim()} />

      <div style={S.banner}>
        <div style={S.bannerIcon}>⚠️</div>
        <div>
          <strong>Critical Limit (CCP):</strong> Defrost only inside a chiller at <b>≤ 5°C</b>.
          Never defrost at room temperature. Use defrosted material within <b>24 hours</b>.
        </div>
      </div>

      <div style={S.actions}>
        <button onClick={addRow} style={S.btnGhost} type="button">+ Add Row</button>
        {existingReport?.id && (
          <button onClick={() => { if (window.confirm("Reset to a new blank record?")) resetToBlank(); }} style={S.btnGhost} type="button">🆕 New</button>
        )}
        <div style={{flex:1}} />
        {loadingExisting && <span style={S.statusLoad}>Loading…</span>}
        {!loadingExisting && loadMsg && <span style={existingReport?.id ? S.statusEdit : S.statusNew}>{loadMsg}</span>}
        <button onClick={save} disabled={saving || loadingExisting || dateStatus.blocked} style={S.btnPrimary} type="button">
          {saving ? "Saving…" : existingReport?.id ? "Update" : "Save"}
        </button>
      </div>

      <div style={S.tableWrap}>
        <table style={S.table}>
          <colgroup>
            <col style={{width:48}}/>
            <col style={{width:100}}/><col style={{width:160}}/><col style={{width:90}}/><col style={{width:120}}/><col style={{width:120}}/><col style={{width:120}}/>
            <col style={{width:120}}/><col style={{width:100}}/><col style={{width:90}}/>
            <col style={{width:120}}/><col style={{width:100}}/><col style={{width:90}}/>
            <col style={{width:110}}/><col style={{width:160}}/><col style={{width:50}}/>
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2} style={S.th}>#</th>
              <th colSpan={5} style={{...S.th, background:"#e0f2fe"}}>Raw Material Details</th>
              <th colSpan={3} style={{...S.th, background:"#dbeafe"}}>Defrost START</th>
              <th colSpan={3} style={{...S.th, background:"#ede9fe"}}>Defrost END</th>
              <th colSpan={2} style={{...S.th, background:"#dcfce7"}}>Result</th>
              <th rowSpan={2} style={S.th}>—</th>
            </tr>
            <tr>
              <th style={S.th}>Item Code</th>
              <th style={S.th} title={HELP.rawMaterial}>Item ⓘ</th>
              <th style={S.th} title={HELP.quantity}>Qty ⓘ</th>
              <th style={S.th} title={HELP.brand}>Brand ⓘ</th>
              <th style={S.th} title={HELP.rmProdDate}>Prod. Date ⓘ</th>
              <th style={S.th} title={HELP.rmExpDate}>Exp. Date ⓘ</th>
              <th style={S.th} title={HELP.defStartDate}>Date ⓘ</th>
              <th style={S.th} title={HELP.defStartTime}>Time ⓘ</th>
              <th style={S.th} title={HELP.startTemp}>Temp °C ⓘ</th>
              <th style={S.th} title={HELP.defEndDate}>Date ⓘ</th>
              <th style={S.th} title={HELP.defEndTime}>Time ⓘ</th>
              <th style={S.th} title={HELP.endTemp}>Temp °C ⓘ</th>
              <th style={S.th} title={HELP.defrostTemp}>Chiller °C ⓘ</th>
              <th style={S.th} title={HELP.remarks}>Remarks ⓘ</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((r, i) => (
              <tr key={i}>
                <td style={S.tdIdx}>{i+1}</td>
                <td style={S.td}><ProductCodeInput code={r.rawMaterialCode || ""} name={r.rawMaterial} onChange={({ code, name }) => setEntries(p => p.map((row, idx) => idx === i ? { ...row, rawMaterial: name, rawMaterialCode: code } : row))} style={S.input} /></td>
                <td style={S.td}><LockedName name={r.rawMaterial} /></td>
                <td style={S.td}><input value={r.quantity}    onChange={e=>chRow(i,"quantity",e.target.value)}    style={S.input} title={HELP.quantity}    placeholder="kg"/></td>
                <td style={S.td}><input value={r.brand}       onChange={e=>chRow(i,"brand",e.target.value)}       style={S.input} title={HELP.brand}/></td>
                <td style={S.td}><input type="date" value={r.rmProdDate} onChange={e=>chRow(i,"rmProdDate",e.target.value)} style={S.input} title={HELP.rmProdDate}/></td>
                <td style={S.td}><input type="date" value={r.rmExpDate}  onChange={e=>chRow(i,"rmExpDate",e.target.value)}  style={S.input} title={HELP.rmExpDate}/></td>
                <td style={S.td}><input type="date" value={r.defStartDate} onChange={e=>chRow(i,"defStartDate",e.target.value)} style={S.input} title={HELP.defStartDate}/></td>
                <td style={S.td}><div style={{ minWidth: 160 }}><Time12Input value={r.defStartTime} onChange={v=>chRow(i,"defStartTime",v)} /></div></td>
                <td style={S.td}><input type="number" step="0.1" value={r.startTemp} onChange={e=>chRow(i,"startTemp",e.target.value)} style={{...S.input, ...(isHigh(r.startTemp)?S.warn:{})}} title={HELP.startTemp} placeholder="°C"/></td>
                <td style={S.td}><input type="date" value={r.defEndDate} onChange={e=>chRow(i,"defEndDate",e.target.value)} style={S.input} title={HELP.defEndDate}/></td>
                <td style={S.td}><div style={{ minWidth: 160 }}><Time12Input value={r.defEndTime} onChange={v=>chRow(i,"defEndTime",v)} /></div></td>
                <td style={S.td}><input type="number" step="0.1" value={r.endTemp} onChange={e=>chRow(i,"endTemp",e.target.value)} style={{...S.input, ...(isHigh(r.endTemp)?S.warn:{})}} title={HELP.endTemp} placeholder="°C"/></td>
                <td style={S.td}><input type="number" step="0.1" value={r.defrostTemp} onChange={e=>chRow(i,"defrostTemp",e.target.value)} style={{...S.input, ...(isHigh(r.defrostTemp)?S.warn:{})}} title={HELP.defrostTemp} placeholder="°C"/></td>
                <td style={S.td}><input value={r.remarks} onChange={e=>chRow(i,"remarks",e.target.value)} style={S.input} title={HELP.remarks}/></td>
                <td style={S.td}><button onClick={()=>rmRow(i)} style={S.btnDel} disabled={entries.length===1} type="button">×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />
    </div>
  );
}

const S = {
  wrap: { background:"#fff", border:"1px solid #dbe3f4", borderRadius:12, padding:16, color:"#0b1f4d" },
  banner: { display:"flex", gap:10, alignItems:"flex-start", padding:"12px 14px", background:"#fffbeb", border:"1px solid #fde68a", borderLeft:"4px solid #f59e0b", borderRadius:8, color:"#78350f", fontSize:13, lineHeight:1.5, marginBottom:12 },
  bannerIcon: { fontSize:18, lineHeight:1 },
  actions: { display:"flex", alignItems:"center", gap:8, marginBottom:10, flexWrap:"wrap" },
  btnGhost:   { background:"#fff", color:"#334155", border:"1px solid #e2e8f0", borderRadius:8, padding:"8px 14px", fontWeight:700, cursor:"pointer" },
  btnPrimary: { background:"linear-gradient(135deg,#2563eb,#3b82f6)", color:"#fff", border:"none", borderRadius:8, padding:"9px 18px", fontWeight:700, cursor:"pointer", boxShadow:"0 3px 10px rgba(59,130,246,.3)" },
  btnDel: { background:"#fef2f2", color:"#dc2626", border:"1px solid #fecaca", borderRadius:6, width:32, height:32, fontSize:18, fontWeight:800, cursor:"pointer" },
  statusLoad: { padding:"6px 10px", background:"#f1f5f9", color:"#475569", borderRadius:8, fontSize:12, fontWeight:700 },
  statusEdit: { padding:"6px 10px", background:"#fef3c7", color:"#92400e", borderRadius:8, fontSize:12, fontWeight:700 },
  statusNew:  { padding:"6px 10px", background:"#e0f2fe", color:"#075985", borderRadius:8, fontSize:12, fontWeight:700 },
  tableWrap: { overflowX:"auto", border:"1px solid #e2e8f0", borderRadius:10 },
  table: { width:"max-content", minWidth:"100%", borderCollapse:"collapse", fontSize:12 },
  th: { border:"1px solid #1f3b70", padding:"6px 5px", textAlign:"center", fontWeight:700, background:"#f5f8ff", color:"#0b1f4d", whiteSpace:"nowrap" },
  td: { border:"1px solid #cbd5e1", padding:"3px 4px", textAlign:"center", verticalAlign:"middle" },
  tdIdx: { border:"1px solid #cbd5e1", padding:"3px 4px", textAlign:"center", verticalAlign:"middle", fontWeight:700, background:"#f8fafc", color:"#64748b" },
  input: { width:"100%", boxSizing:"border-box", border:"1px solid #e2e8f0", borderRadius:5, padding:"5px 6px", fontSize:12, outline:"none" },
  warn:  { background:"#fef2f2", borderColor:"#fecaca", color:"#dc2626", fontWeight:700 },
  sig: { display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginTop:14 },
  sigBox: { background:"#f8fafc", border:"1px solid #e2e8f0", borderRadius:8, padding:"10px 12px" },
  sigLabel: { display:"block", fontSize:11, fontWeight:800, color:"#64748b", textTransform:"uppercase", letterSpacing:".06em", marginBottom:5 },
  sigInput: { width:"100%", boxSizing:"border-box", border:"1px solid #e2e8f0", borderRadius:6, padding:"7px 10px", fontSize:13, outline:"none" },
};
