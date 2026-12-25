// src/pages/monitor/branches/pos19/pos19_inputs/OilQualityMonitoringInput.jsx
// Oil quality — test strips (%FFA in mg KOH/g), no more TPM meter.
// The strip is dipped (max oil temp 70°C), left 90 s, wiped and compared with
// the chart on the bottle:  0 · 0.3 · 0.5 = IDEAL  |  1.5 · 2.5 · 3.0 = CAUTION  |  5.0 = BAD.
// One row per fryer / test. Each row also keeps `result` + `action` text so
// the existing viewer and exports read it without changes.
import React, { useState } from "react";
import { RowPhotoThumbs } from "../_shared/rowPhotos";
import ReportHeader from "../_shared/AlMawashiHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai,
  usePos19CheckedBy, SignOffFooter, Time12Input, nowTime12,
} from "../_shared/pos19EntryKit";
import { notify } from '../../../../../utils/notify';

import { useReportFormRef } from "../../_shared/reportRules";
const TYPE     = "pos19_oil_quality_monitoring";
const BRANCH   = "POS 19";

/* Strip chart — colours read off the bottle (teal → green as FFA rises). */
export const OIL_STRIPS = [
  { value: "0",   color: "#13807f", band: "ideal" },
  { value: "0.3", color: "#1f8c78", band: "ideal" },
  { value: "0.5", color: "#2f9a74", band: "ideal" },
  { value: "1.5", color: "#3c9d68", band: "caution" },
  { value: "2.5", color: "#4cae67", band: "caution" },
  { value: "3.0", color: "#5ab960", band: "caution" },
  { value: "5.0", color: "#72c35a", band: "bad" },
];
export const OIL_BANDS = {
  ideal:   { label: "IDEAL",   labelAr: "مثالي", fg: "#166534", bg: "#dcfce7", border: "#86efac", action: "Continue use" },
  caution: { label: "CAUTION", labelAr: "تحذير", fg: "#92400e", bg: "#fef3c7", border: "#fcd34d", action: "Filter oil & re-test" },
  bad:     { label: "BAD",     labelAr: "سيئ",   fg: "#991b1b", bg: "#fee2e2", border: "#fca5a5", action: "Discard & change oil" },
};
const ACTIONS = ["Continue use", "Filter oil & re-test", "Top-up not allowed — change oil", "Discard & change oil"];
const bandOf = (v) => OIL_STRIPS.find((s) => s.value === String(v))?.band || "";

const emptyRow = () => ({ time: "", fryer: "", ffa: "", status: "", action: "", remarks: "" });

const inputStyle = {
  width: "100%", boxSizing: "border-box", border: "1px solid #c7d2fe", borderRadius: 6,
  padding: "5px 6px", display: "block", minWidth: 0, fontSize: 12,
};
const btnStyle = (bg) => ({
  background: bg, color: "#fff", border: "none", borderRadius: 10, padding: "10px 14px",
  fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.15)",
});

/** Old sheets held one free-text row { result, action }. */
function fromSaved(e = {}) {
  return { ...emptyRow(), ...e, remarks: e.remarks ?? (e.ffa ? "" : e.result || "") };
}

function StripPicker({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "center" }}>
      {OIL_STRIPS.map((s) => {
        const on = String(value) === s.value;
        return (
          <button
            key={s.value}
            type="button"
            onClick={() => onChange(on ? "" : s.value)}
            title={`${s.value} %FFA — ${OIL_BANDS[s.band].label}`}
            style={{
              width: 44, height: 40, borderRadius: 8, cursor: "pointer",
              background: s.color, color: "#fff", fontWeight: 900, fontSize: 12,
              border: on ? "3px solid #0b1f4d" : "2px solid transparent",
              boxShadow: on ? "0 0 0 3px #fde68a" : "0 1px 2px rgba(0,0,0,.2)",
              transform: on ? "scale(1.08)" : "none", transition: "transform .1s",
              textShadow: "0 1px 1px rgba(0,0,0,.35)",
            }}
          >
            {s.value}
          </button>
        );
      })}
    </div>
  );
}

export default function OilQualityMonitoringInput() {
  const FORM_REF = useReportFormRef("pos19_oil_quality_monitoring", "FS-HACCP/AWK/OIL/04");
  const [reportDate, setReportDate] = useState(todayDubai);
  const [rows, setRows]             = useState(() => [emptyRow()]);
  const [verifiedBy, setVerifiedBy] = useState("");
  const [saving, setSaving]         = useState(false);

  const sig = usePos19CheckedBy();
  const day = usePos19Day(TYPE, reportDate, {
    onLoad: (p) => {
      const list = Array.isArray(p.entries) ? p.entries.map(fromSaved) : [];
      setRows(list.length ? list : [emptyRow()]);
      setVerifiedBy(p.verifiedBy || "");
      sig.load({ ...p, checkedBy: p.checkedBy || list[0]?.checkedBy || "" });
    },
    onBlank: () => {
      setRows([emptyRow()]);
      setVerifiedBy("");
      sig.reset();
    },
  });
  const dateStatus = useReportDateStatus(TYPE, reportDate, { editing: day.editing });

  const update = (i, patch) => setRows((prev) => prev.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const pickStrip = (i, v) => {
    const band = bandOf(v);
    update(i, {
      ffa: v,
      status: band,
      // a new reading proposes its own action; a time is stamped when empty
      action: band ? OIL_BANDS[band].action : "",
      ...(v && !rows[i]?.time ? { time: nowTime12() } : null),
    });
  };

  async function handleSave() {
    if (!reportDate) { notify("الرجاء تحديد التاريخ أعلى الصفحة"); return; }
    const entries = rows.filter((r) => r.ffa || String(r.fryer || "").trim() || String(r.remarks || "").trim());
    if (!entries.length) { notify("اختر لون الشريحة لفرّامة واحدة على الأقل."); return; }
    const noStrip = entries.findIndex((r) => !r.ffa);
    if (noStrip >= 0) { notify(`Row ${noStrip + 1}: pick the strip colour (%FFA).`); return; }
    const badNoAction = entries.findIndex((r) => r.status === "bad" && !/discard|change/i.test(r.action || ""));
    if (badNoAction >= 0) { notify(`Row ${badNoAction + 1}: a BAD reading (5.0) must be discarded / changed.`); return; }
    if (sig.errors.length) { notify("⚠️ " + sig.errors.join("\n")); return; }
    const signed = sig.fields();
    setSaving(true);
    try {
      await savePos19Report({
        type: TYPE,
        day,
        dateStatus,
        label: `Al Warqa Kitchen Oil Quality ${reportDate}`,
        // rows / readings saved from the phone screen meanwhile are kept
        merge: { slots: ["fryer","ffa","time","status","action","result","remarks","photos"], onMerged: (p) => setRows((p.entries || []).map((e) => ({ ...emptyRow(), ...e }))) },
        payload: {
          branch: BRANCH,
          formRef: FORM_REF,
          classification: "Official",
          method: "FFA test strips (%FFA in mg KOH/g)",
          section: "Kitchen",
          reportDate,
          entries: entries.map((r) => {
            const b = OIL_BANDS[r.status];
            return {
              ...r,
              // read by the viewer and the exports
              result: [r.time, r.fryer, `${r.ffa} %FFA${b ? ` — ${b.label}` : ""}`, r.remarks].filter((x) => String(x || "").trim()).join(" · "),
              checkedBy: signed.checkedBy,
            };
          }),
          ...signed,
          verifiedBy,
        },
      });
    } finally {
      setSaving(false);
    }
  }

  const thCell = {
    border: "1px solid #1f3b70", padding: "8px 4px", textAlign: "center",
    fontWeight: 700, background: "#f5f8ff", color: "#0b1f4d", fontSize: 12,
  };
  const tdCell = { border: "1px solid #1f3b70", padding: "6px 4px", textAlign: "center", verticalAlign: "middle" };

  return (
    <div style={{ background:"#fff", border:"1px solid #dbe3f4", borderRadius:12, padding:16, color:"#0b1f4d" }}>
      <ReportHeader
        title="Oil Quality Monitoring Form"
        fields={[
          { label: "Form Ref", value: FORM_REF },
          { label: "Branch", value: BRANCH },
          { label: "Classification", value: "Official" },
          { label: "Report Date", type: "date", value: reportDate, onChange: setReportDate, note: dateStatus.note },
          { label: "Section", value: "Kitchen" },
          { label: "Method", value: "FFA test strips" },
        ]}
      />

      {/* How to test */}
      <div style={{ display:"flex", gap:10, alignItems:"flex-start", padding:"12px 14px", background:"#fffbeb", border:"1px solid #fde68a", borderLeft:"4px solid #f59e0b", borderRadius:8, color:"#78350f", fontSize:13, lineHeight:1.55, marginBottom:12 }}>
        <div style={{ fontSize:18, lineHeight:1 }}>🧪</div>
        <div>
          <strong>Test strip — %FFA in mg KOH/g.</strong> Dip the reagent end into the oil (<b>max oil temp 70°C</b>) and swirl 3–4 s,
          remove and <b>wait 90 seconds</b>, wipe the excess oil with tissue and compare with the colour chart.
          <div style={{ marginTop: 6, display: "flex", gap: 8, flexWrap: "wrap" }}>
            {Object.entries(OIL_BANDS).map(([k, b]) => (
              <span key={k} style={{ padding: "2px 10px", borderRadius: 999, background: b.bg, color: b.fg, border: `1px solid ${b.border}`, fontWeight: 800, fontSize: 12 }}>
                {b.label}: {OIL_STRIPS.filter((s) => s.band === k).map((s) => s.value).join(" · ")} → {b.action}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div style={{ overflowX:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", tableLayout:"fixed", fontSize:12, minWidth: 980 }}>
          <colgroup>
            <col style={{ width: 40 }} />
            <col style={{ width: 170 }} />
            <col style={{ width: 130 }} />
            <col style={{ width: 360 }} />
            <col style={{ width: 100 }} />
            <col style={{ width: 170 }} />
            <col style={{ width: 160 }} />
            <col style={{ width: 50 }} />
          </colgroup>
          <thead>
            <tr>
              <th style={thCell}>#</th>
              <th style={thCell}>Time</th>
              <th style={thCell}>Fryer / Oil</th>
              <th style={thCell}>Strip colour (%FFA) — tap the matching colour</th>
              <th style={thCell}>Status</th>
              <th style={thCell}>Corrective Action</th>
              <th style={thCell}>Remarks</th>
              <th style={thCell}></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const b = OIL_BANDS[r.status];
              return (
                <tr key={i}>
                  <td style={{ ...tdCell, fontWeight: 800, background: "#f8fafc" }}>{i + 1}</td>
                  <td style={tdCell}><Time12Input value={r.time} onChange={(v) => update(i, { time: v })} /></td>
                  <td style={tdCell}><input value={r.fryer} onChange={(e) => update(i, { fryer: e.target.value })} placeholder="e.g. Fryer 1" style={inputStyle} /></td>
                  <td style={tdCell}><StripPicker value={r.ffa} onChange={(v) => pickStrip(i, v)} /></td>
                  <td style={{ ...tdCell, background: b ? b.bg : "" }}>
                    {b ? <b style={{ color: b.fg }}>{b.label}<br /><span style={{ fontWeight: 700 }}>{r.ffa}</span></b> : <span style={{ color: "#94a3b8" }}>—</span>}
                  </td>
                  <td style={tdCell}>
                    <select value={r.action} onChange={(e) => update(i, { action: e.target.value })} style={inputStyle}>
                      <option value=""></option>
                      {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                      {r.action && !ACTIONS.includes(r.action) ? <option value={r.action}>{r.action}</option> : null}
                    </select>
                  </td>
                  <td style={tdCell}><input value={r.remarks} onChange={(e) => update(i, { remarks: e.target.value })} style={inputStyle} /><RowPhotoThumbs photos={r.photos} /></td>
                  <td style={tdCell}>
                    {rows.length > 1 && (
                      <button type="button" onClick={() => setRows((prev) => prev.filter((_, k) => k !== i))} title="Remove row"
                        style={{ background: "#fee2e2", color: "#b91c1c", border: "1px solid #fecaca", borderRadius: 6, padding: "4px 8px", cursor: "pointer", fontWeight: 800 }}>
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

      <div style={{ marginTop: 8 }}>
        <button type="button" onClick={() => setRows((prev) => [...prev, emptyRow()])} style={{ ...btnStyle("#0ea5e9"), padding: "6px 12px", fontSize: 12 }}>+ Add fryer / test</button>
      </div>

      <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />

      <div style={{ display:"flex", gap:8, marginTop:14, flexWrap:"wrap", alignItems:"center" }}>
        <button onClick={handleSave} disabled={saving || day.loading || dateStatus.blocked} style={btnStyle("#2563eb")}>
          {saving ? "Saving…" : day.editing ? "Update Oil Quality" : "Save Oil Quality"}
        </button>
        <DayStatus day={day} />
      </div>
    </div>
  );
}
