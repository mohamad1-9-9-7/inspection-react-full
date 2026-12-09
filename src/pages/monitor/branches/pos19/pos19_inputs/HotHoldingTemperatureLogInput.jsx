// src/pages/monitor/branches/pos19/pos19_inputs/HotHoldingTemperatureLogInput.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useChainSuggestions, CookChainPanel, fillFirstEmpty, takenKeys } from "../_shared/cookChain";
import ReportHeader from "../_shared/AlMawashiHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai,
  usePos19CheckedBy, SignOffFooter, ProductCodeInput, LockedName, Time12Input,
} from "../_shared/pos19EntryKit";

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

// فترات القياس
const TIME_SLOTS = [
  { key: "t1", label: "Reading 1" },
  { key: "t2", label: "Reading 2" },
  { key: "t3", label: "Reading 3" },
  { key: "t4", label: "Reading 4" },
];

function emptyRow() {
  const base = {
    foodItemCode: "",
    foodItem: "",
    targetTemp: "≥ 60°C",
    correctiveAction: "",
    checkedBy: "",
  };
  TIME_SLOTS.forEach(s => { base[`${s.key}_time`] = ""; base[`${s.key}_temp`] = ""; });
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
    return Array.isArray(d.rows) && d.rows.length ? d.rows : Array.from({ length: 5 }, () => emptyRow());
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
      setRows(list.length ? list : Array.from({ length: 5 }, () => emptyRow()));
      setVerifiedBy(p.verifiedBy || "");
      sig.load({ ...p, checkedBy: p.checkedBy || list.find((r) => r.checkedBy)?.checkedBy || "" });
    },
    onBlank: () => {
      setRows(Array.from({ length: 5 }, () => emptyRow()));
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
  function removeRow(i){ setRows(prev => prev.filter((_, idx) => idx !== i)); }

  const colDefs = useMemo(() => {
    const arr = [
      <col key="code"   style={{ width: 100 }} />,
      <col key="food"   style={{ width: 190 }} />,
      <col key="target" style={{ width: 100 }} />,
    ];
    TIME_SLOTS.forEach((_, i) => {
      arr.push(<col key={`t${i}time`} style={{ width: 165 }} />);
      arr.push(<col key={`t${i}temp`} style={{ width: 90 }} />);
    });
    arr.push(<col key="ca"  style={{ width: 200 }} />);
    arr.push(<col key="del" style={{ width: 70 }} />);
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
          slots: [...TIME_SLOTS.flatMap((s) => [`${s.key}_time`, `${s.key}_temp`]), "correctiveAction"],
          onMerged: (p) => setRows((p.entries || []).map((e) => ({ ...emptyRow(), ...e }))),
        },
        payload: {
          branch: BRANCH, formRef: FORM_REF, classification: "Official",
          section: "Kitchen", reportDate,
          // the viewer reads the checker per row
          entries: entries.map((r) => ({ ...r, checkedBy: signed.checkedBy })),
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

      {/* Note strip */}
      <div style={{ border:"1px solid #1f3b70", borderBottom:"none" }}>
        <div style={{ ...thCell, background:"#e9f0ff" }}>
          Critical Limit: Hot held food must be maintained at ≥ 60°C at all times
        </div>
      </div>

      {/* Table */}
      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", tableLayout:"fixed", fontSize:12 }}>
          <colgroup>{colDefs}</colgroup>
          <thead>
            <tr>
              <th style={thCell} rowSpan={2}>Item Code</th>
              <th style={thCell} rowSpan={2}>Food Item</th>
              <th style={thCell} rowSpan={2}>Target{"\n"}Temp</th>
              {TIME_SLOTS.map(s => (
                <th key={s.key} style={thCell} colSpan={2}>{s.label}</th>
              ))}
              <th style={thCell} rowSpan={2}>Corrective{"\n"}Action</th>
              <th style={thCell} rowSpan={2}>—</th>
            </tr>
            <tr>
              {TIME_SLOTS.map(s => (
                <React.Fragment key={s.key}>
                  <th style={thCell}>Time</th>
                  <th style={thCell}>Temp (°C)</th>
                </React.Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td style={tdCell}><ProductCodeInput code={r.foodItemCode || ""} name={r.foodItem} onChange={({ code, name }) => setRows(prev => prev.map((row, idx) => idx === i ? { ...row, foodItem: name, foodItemCode: code } : row))} style={inputStyle} /></td>
                <td style={tdCell}><LockedName name={r.foodItem} /></td>
                <td style={tdCell}><input type="text" value={r.targetTemp} onChange={e=>updateRow(i,"targetTemp",e.target.value)} style={inputStyle} /></td>
                {TIME_SLOTS.map(s => (
                  <React.Fragment key={s.key}>
                    <td style={tdCell}><Time12Input value={r[`${s.key}_time`]} onChange={v=>updateRow(i,`${s.key}_time`,v)} /></td>
                    <td style={{
                      ...tdCell,
                      background: r[`${s.key}_temp`] && parseFloat(r[`${s.key}_temp`]) < 60 ? "#fde8e8" : ""
                    }}>
                      <input
                        type="number" step="0.1"
                        value={r[`${s.key}_temp`]}
                        onChange={e=>updateRow(i,`${s.key}_temp`,e.target.value)}
                        style={{
                          ...inputStyle,
                          background: r[`${s.key}_temp`] && parseFloat(r[`${s.key}_temp`]) < 60 ? "#fde8e8" : "#fff"
                        }}
                        placeholder="°C"
                      />
                    </td>
                  </React.Fragment>
                ))}
                <td style={tdCell}><input type="text" value={r.correctiveAction} onChange={e=>updateRow(i,"correctiveAction",e.target.value)} style={inputStyle} placeholder="Action (if any)" /></td>
                <td style={tdCell}><button onClick={()=>removeRow(i)} style={btnStyle("#dc2626")}>Del</button></td>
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
