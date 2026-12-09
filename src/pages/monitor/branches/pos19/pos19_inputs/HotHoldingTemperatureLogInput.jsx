// src/pages/monitor/branches/pos19/pos19_inputs/HotHoldingTemperatureLogInput.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useChainSuggestions, CookChainPanel, fillFirstEmpty, takenKeys } from "../_shared/cookChain";
import ReportHeader from "../_shared/AlMawashiHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai,
  usePos19CheckedBy, SignOffFooter, ProductCodeInput, LockedName, Time12Input, nowTime12,
} from "../_shared/pos19EntryKit";
import { HH_MAX, HH_MERGE_SLOTS, filledCount } from "../_shared/hotHoldingSlots";

/* ===== Draft (localStorage) ===== */
const DRAFT_KEY = "pos19_hot_holding_temp_draft_v1";
const loadDraft = () => {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};


const TYPE     = "pos19_hot_holding_temperature";
const BRANCH   = "POS 19";
const FORM_REF = "FS-HACCP/POS19/HHT/07";

/* Readings: a row starts with ONE time + temperature; "+ Add time" adds the
   next one (t2, t3 … up to HH_MAX). _shown = how many the row displays —
   screen only, dropped on save. */
const shownOf = (r) => Math.max(1, filledCount(r), r._shown || 0);
const isLow = (v) => String(v ?? "").trim() !== "" && parseFloat(v) < 60;

function emptyRow() {
  const base = {
    foodItemCode: "",
    foodItem: "",
    targetTemp: "≥ 60°C",
    correctiveAction: "",
    checkedBy: "",
  };
  base.t1_time = ""; base.t1_temp = "";
  return base;
}

function btnStyle(bg) {
  return {
    background: bg, color: "#fff", border: "none",
    borderRadius: 10, padding: "10px 14px", fontWeight: 700,
    cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.15)",
  };
}

export default function HotHoldingTemperatureLogInput() {
  const [reportDate, setReportDate] = useState(() => {
    const dft = loadDraft();
    if (dft.reportDate) return dft.reportDate;
    return todayDubai();
  });
  const [rows, setRows]             = useState(() => {
    const d = loadDraft();
    // an old draft may carry several empty rows — keep only rows with something typed
    const typed = (Array.isArray(d.rows) ? d.rows : []).filter((r) => Object.entries(r || {}).some(([k, v]) => k !== "targetTemp" && k !== "_shown" && String(v ?? "").trim() !== ""));
    return typed.length ? typed : [emptyRow()];
  });
  const [verifiedBy, setVerifiedBy] = useState(() => loadDraft().verifiedBy || "");
  const [saving, setSaving]         = useState(false);

  const chain = useChainSuggestions([{ stage: "cooking" }, { stage: "reheating" }], reportDate);
  const pickChain = (s) => setRows((p) => fillFirstEmpty(p, emptyRow, (r) => !String(r.foodItem || "").trim() && !String(r.foodItemCode || "").trim(), { foodItem: s.name, foodItemCode: s.code }));
  const sig = usePos19CheckedBy();
  /* The saved report always wins over the local draft. */
  const day = usePos19Day(TYPE, reportDate, {
    onLoad: (p) => {
      const list = Array.isArray(p.entries) ? p.entries.map((e) => ({ ...emptyRow(), ...e })) : [];
      setRows(list.length ? list : [emptyRow()]);
      setVerifiedBy(p.verifiedBy || "");
      sig.load({ ...p, checkedBy: p.checkedBy || list.find((r) => r.checkedBy)?.checkedBy || "" });
    },
    onBlank: () => {
      setRows([emptyRow()]);
      setVerifiedBy("");
      sig.reset();
    },
  });
  const dateStatus = useReportDateStatus(TYPE, reportDate, { editing: day.editing });

  /* ✅ Auto-save draft */
  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({ reportDate, rows, verifiedBy, ts: Date.now() })
      );
    } catch {}
  }, [reportDate, rows, verifiedBy]);

  const thCell = {
    border: "1px solid #1e3a8a", padding: "10px 8px",
    textAlign: "center", whiteSpace: "pre-line",
    fontWeight: 800, background: "#1e3a8a", color: "#fff", letterSpacing: ".02em",
  };
  const tdCell = {
    border: "1px solid #dbe3f4", padding: "10px 8px",
    textAlign: "center", verticalAlign: "top",
  };
  const inputStyle = {
    width: "100%", boxSizing: "border-box", height: 40,
    border: "1px solid #c7d2fe", borderRadius: 8,
    padding: "0 10px", display: "block", minWidth: 0, background: "#fff",
  };

  function updateRow(idx, key, val) {
    setRows(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], [key]: val };
      return next;
    });
  }
  function addTime(i) {
    setRows((prev) => prev.map((r, idx) => {
      if (idx !== i) return r;
      const n = Math.min(HH_MAX, shownOf(r) + 1);
      return { ...r, _shown: n, [`t${n}_time`]: r[`t${n}_time`] || nowTime12() };
    }));
  }
  function removeTime(i, n) {
    // drop reading n and move the later ones up, so there are no gaps
    setRows((prev) => prev.map((r, idx) => {
      if (idx !== i) return r;
      const next = { ...r };
      const last = shownOf(r);
      for (let k = n; k < last; k += 1) {
        next[`t${k}_time`] = r[`t${k + 1}_time`] || "";
        next[`t${k}_temp`] = r[`t${k + 1}_temp`] || "";
      }
      next[`t${last}_time`] = ""; next[`t${last}_temp`] = "";
      next._shown = Math.max(1, last - 1);
      return next;
    }));
  }
  function addRow()    { setRows(prev => [...prev, emptyRow()]); }
  function removeRow(i){ setRows(prev => (prev.length === 1 ? [emptyRow()] : prev.filter((_, idx) => idx !== i))); }

  const colDefs = useMemo(() => {
    const arr = [
      <col key="code"   style={{ width: 140 }} />,
      <col key="food"   style={{ width: 240 }} />,
      <col key="target" style={{ width: 100 }} />,
    ];
    arr.push(<col key="readings" style={{ width: 430 }} />);
    arr.push(<col key="ca"  style={{ width: 230 }} />);
    arr.push(<col key="del" style={{ width: 64 }} />);
    return arr;
  }, []);

  async function handleSave() {
    if (!reportDate) { alert("الرجاء تحديد التاريخ"); return; }
    const entries = rows.filter(r => String(r.foodItem || "").trim() !== "" || String(r.foodItemCode || "").trim() !== "");
    const bad = entries.findIndex((r) => !String(r.foodItem || "").trim());
    if (bad >= 0) { alert(`Row ${bad + 1}: item code "${entries[bad].foodItemCode}" is not in the product catalog.`); return; }
    if (!entries.length) { alert("أضف على الأقل صفًا واحدًا"); return; }
    if (sig.errors.length) { alert("⚠️ " + sig.errors.join("\n")); return; }
    const signed = sig.fields();
    setSaving(true);
    try {
      const ok = await savePos19Report({
        type: TYPE,
        day,
        dateStatus,
        label: `Al Warqa Kitchen Hot Holding ${reportDate}`,
        // readings taken on a phone (QR) since this sheet was opened are kept
        merge: {
          slots: HH_MERGE_SLOTS,
          onMerged: (p) => setRows((p.entries || []).map((e) => ({ ...emptyRow(), ...e }))),
        },
        payload: {
          branch: BRANCH, formRef: FORM_REF, classification: "Official",
          section: "Kitchen", reportDate,
          // the viewer reads the checker per row
          entries: entries.map(({ _shown, ...r }) => ({ ...r, checkedBy: signed.checkedBy })),
          ...signed, verifiedBy,
        },
      });
      if (ok) { try { localStorage.removeItem(DRAFT_KEY); } catch {} }
    } finally { setSaving(false); }
  }

  return (
    <div style={{ background:"#fff", border:"1px solid #dbe3f4", borderRadius:12, padding:16, color:"#0b1f4d" }}>
      <CookChainPanel {...chain} taken={takenKeys(rows, "foodItemCode", "foodItem")} onPick={pickChain} title="Cooked / reheated today" />
      <ReportHeader
        title="Hot Holding Temperature Monitoring Log Sheet"
        fields={[
          { label: "Form Ref", value: FORM_REF },
          { label: "Branch", value: BRANCH },
          { label: "Classification", value: "Official" },
          { label: "Report Date", type: "date", value: reportDate, onChange: setReportDate, note: dateStatus.note },
          { label: "Section", value: "Kitchen" },
        ]}
      />

      {/* Critical info banner */}
      <div style={{ display:"flex", gap:10, alignItems:"flex-start", padding:"12px 14px", background:"#fffbeb", border:"1px solid #fde68a", borderLeft:"4px solid #f59e0b", borderRadius:8, color:"#78350f", fontSize:13, lineHeight:1.5, marginBottom:12 }}>
        <div style={{ fontSize:18, lineHeight:1 }}>⚠️</div>
        <div><strong>Critical Limit (CCP):</strong> Hot-held food must be maintained at <b>≥ 60°C continuously</b>. Check temperature at least <b>every 2 hours</b>. Any food held below 60°C for more than <b>2 hours</b> must be either reheated to ≥ 75°C or discarded — never returned to hot holding.</div>
      </div>


      {/* Table */}
      <div style={{ overflowX:"auto", borderRadius:12, border:"1px solid #dbe3f4", boxShadow:"0 6px 18px rgba(30,58,138,.08)" }}>
        <table style={{ width:"100%", minWidth:1200, borderCollapse:"collapse", tableLayout:"fixed", fontSize:13 }}>
          <colgroup>{colDefs}</colgroup>
          <thead>
            <tr>
              <th style={thCell}>Item Code</th>
              <th style={thCell}>Food Item</th>
              <th style={thCell}>Target Temp</th>
              <th style={thCell}>Readings (Time · °C)</th>
              <th style={thCell}>Corrective Action</th>
              <th style={thCell}>—</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} style={{ background: i % 2 ? "#f8fafc" : "#fff" }}>
                <td style={tdCell}><ProductCodeInput code={r.foodItemCode || ""} name={r.foodItem} onChange={({ code, name }) => setRows(prev => prev.map((row, idx) => idx === i ? { ...row, foodItem: name, foodItemCode: code } : row))} style={inputStyle} /></td>
                <td style={tdCell}><LockedName name={r.foodItem} style={{ height: 40, padding: "0 10px", borderRadius: 8 }} /></td>
                <td style={tdCell}><input type="text" value={r.targetTemp} onChange={e=>updateRow(i,"targetTemp",e.target.value)} style={inputStyle} /></td>
                <td style={{ ...tdCell, textAlign: "left" }}>
                  <div style={{ display: "grid", gap: 6 }}>
                    {Array.from({ length: shownOf(r) }, (_, k) => k + 1).map((n) => {
                      const t = r[`t${n}_temp`];
                      const filled = String(t ?? "").trim() !== "";
                      const low = isLow(t);
                      const tone = !filled ? { bd: "#e2e8f0", bg: "#fff", fg: "#94a3b8" }
                        : low ? { bd: "#fca5a5", bg: "#fef2f2", fg: "#b91c1c" } : { bd: "#86efac", bg: "#f0fdf4", fg: "#15803d" };
                      return (
                        <div key={n} style={{ display: "flex", alignItems: "center", gap: 8, padding: 6, borderRadius: 10, border: `1px solid ${tone.bd}`, background: tone.bg }}>
                          <span style={{ flex: "0 0 26px", height: 26, borderRadius: 999, display: "grid", placeItems: "center", background: "#1e3a8a", color: "#fff", fontWeight: 900 }}>{n}</span>
                          <Time12Input size="lg" value={r[`t${n}_time`] || ""} onChange={(v) => updateRow(i, `t${n}_time`, v)} style={{ flex: "1 1 170px" }} />
                          <input
                            type="number" step="0.1" placeholder="°C" inputMode="decimal"
                            value={t || ""}
                            onChange={(e) => updateRow(i, `t${n}_temp`, e.target.value)}
                            style={{ ...inputStyle, width: 86, flex: "0 0 86px", textAlign: "center", fontWeight: 900, borderColor: low ? "#ef4444" : "#c7d2fe" }}
                          />
                          <span style={{ flex: "0 0 52px", textAlign: "center", fontWeight: 900, color: tone.fg }}>
                            {!filled ? "—" : low ? "✗ LOW" : "✓ OK"}
                          </span>
                          {shownOf(r) > 1 && (
                            <button type="button" onClick={() => removeTime(i, n)} title="Remove this reading"
                              style={{ flex: "0 0 30px", height: 30, borderRadius: 8, border: "1px solid #fecaca", background: "#fff", color: "#dc2626", fontWeight: 900, cursor: "pointer" }}>×</button>
                          )}
                        </div>
                      );
                    })}
                    {shownOf(r) < HH_MAX && (
                      <button type="button" onClick={() => addTime(i)} title="Adds a reading at the current time"
                        style={{ justifySelf: "start", border: "1px dashed #60a5fa", background: "#eff6ff", color: "#1d4ed8", borderRadius: 10, padding: "8px 14px", fontWeight: 800, cursor: "pointer" }}>
                        ＋ Add time
                      </button>
                    )}
                  </div>
                </td>
                <td style={tdCell}><textarea value={r.correctiveAction} onChange={e=>updateRow(i,"correctiveAction",e.target.value)} style={{ ...inputStyle, height: "auto", minHeight: 40, padding: "9px 10px", resize: "vertical" }} rows={2} placeholder="Action (if any)" /></td>
                <td style={tdCell}><button type="button" onClick={()=>removeRow(i)} title="Delete this row" style={{ width: 40, height: 40, borderRadius: 10, border: "1px solid #fecaca", background: "#fff", color: "#dc2626", fontWeight: 900, cursor: "pointer" }}>🗑</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Controls */}
      <div style={{ display:"flex", gap:8, marginTop:12, flexWrap:"wrap" }}>
        <button onClick={addRow}      style={btnStyle("#0ea5e9")}>+ Add Row</button>
        <button onClick={handleSave} disabled={saving || day.loading || dateStatus.blocked} style={btnStyle("#2563eb")}>
          {saving ? "Saving…" : day.editing ? "Update Hot Holding Log" : "Save Hot Holding Log"}
        </button>
        <DayStatus day={day} />
        <Link to="/monitor/pos19-quick/hot-holding" title="Phone entry: scan the sticker on the hot-holding unit" style={{ background: "#fff", color: "#1d4ed8", border: "1px solid #bfdbfe", borderRadius: 10, padding: "8px 12px", fontWeight: 800, textDecoration: "none" }}>📱 QR stickers</Link>
      </div>

      <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />
    </div>
  );
}
