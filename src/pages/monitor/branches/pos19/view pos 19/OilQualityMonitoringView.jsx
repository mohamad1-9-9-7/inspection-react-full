// src/pages/monitor/branches/pos19/view pos 19/OilQualityMonitoringView.jsx
// Oil Quality (FFA test strips) — view page (Al Warqa Kitchen).
// Same look as the Cooking Record view (kitchenViewKit). One row per fryer
// test with its own columns — Time · Fryer · Strip (%FFA) · Status · Action ·
// Remarks · Checked by — instead of the old single "Evaluation Results" text.
// Old free-text sheets ({ result, action } only) still show: the text goes
// under Remarks.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { RowPhotoThumbs } from "../_shared/rowPhotos";
import ReportHeader from "../_shared/AlMawashiHeader";
import API_BASE from "../../../../../config/api";
import { listReportDates, getReportByDate, invalidateReportDates } from "../_shared/reportsApi";
import SignatureName from "../../../../shared/SignatureName";
import { DateTreeSidebar, ResponsiveReportLayout, ResponsiveTableWrap } from "../../_shared/branchViewKit";
import { canEdit, canDelete } from "../../../../../utils/perms";
import { OIL_STRIPS, OIL_BANDS } from "../pos19_inputs/OilQualityMonitoringInput";
import { UI, Btn, Pill, Kpi, SignBox, safe, norm, getId, formatDMY, todayDubai, downloadBlob, nodeToPdf } from "./kitchenViewKit";

const TYPE     = "pos19_oil_quality_monitoring";
const BRANCH   = "POS 19";
const FORM_REF = "FS-HACCP/AWK/OIL/04";
const FILE     = "AlWarqaKitchen_OilQuality";
const ACTIONS  = ["Continue use", "Filter oil & re-test", "Top-up not allowed — change oil", "Discard & change oil"];

const emptyRow = () => ({ time: "", fryer: "", ffa: "", status: "", action: "", remarks: "", checkedBy: "" });
const bandOf = (v) => OIL_STRIPS.find((s) => s.value === String(v))?.band || "";
const stripOf = (v) => OIL_STRIPS.find((s) => s.value === String(v));
/** A saved row in today's shape (old sheets kept everything in `result`). */
const fromSaved = (e = {}) => ({
  ...emptyRow(), ...e,
  status: e.status || bandOf(e.ffa),
  remarks: e.remarks ?? (e.ffa ? "" : e.result || ""),
});
const isFilledRow = (r = {}) => ["time", "fryer", "ffa", "action", "remarks", "result"].some((k) => norm(r[k]));
const BAND_TONE = { ideal: "ok", caution: "warn", bad: "bad" };
/** The joined text older exports and the backup read. */
const withResult = (r) => {
  const b = OIL_BANDS[r.status];
  return {
    ...r,
    result: r.ffa
      ? [r.time, r.fryer, `${r.ffa} %FFA${b ? ` — ${b.label}` : ""}`, r.remarks].filter((x) => norm(x)).join(" · ")
      : norm(r.remarks) || norm(r.result),
  };
};

export default function OilQualityMonitoringView() {
  const reportRef    = useRef(null);
  const fileInputRef = useRef(null);
  const today = useMemo(todayDubai, []);

  const [date, setDate]         = useState(today);
  const [loading, setLoading]   = useState(false);
  const [err, setErr]           = useState("");
  const [record, setRecord]     = useState(null);
  const [editing, setEditing]   = useState(false);
  const [editRows, setEditRows] = useState([emptyRow()]);
  const [editVerifiedBy, setEditVerifiedBy] = useState("");
  const [allDates, setAllDates] = useState([]);

  const resetEdit = (rec) => {
    const list = (rec?.payload?.entries || []).map(fromSaved);
    setEditRows(list.length ? list : [emptyRow()]);
    setEditVerifiedBy(rec?.payload?.verifiedBy || "");
    setEditing(false);
  };

  async function fetchAllDates() {
    try {
      const uniq = await listReportDates(TYPE);
      setAllDates(uniq);
      if (!uniq.includes(date) && uniq.length) setDate(uniq[0]);
    } catch (e) { console.warn(e); }
  }
  async function fetchRecord(d = date) {
    setLoading(true); setErr(""); setRecord(null);
    try {
      const match = await getReportByDate(TYPE, d);
      setRecord(match);
      resetEdit(match);
    } catch (e) { console.error(e); setErr("Failed to fetch data."); }
    finally { setLoading(false); }
  }
  useEffect(() => { fetchAllDates(); /* eslint-disable-next-line */ }, []);
  useEffect(() => { if (date) fetchRecord(date); /* eslint-disable-next-line */ }, [date]);

  const upd = (i, patch) => setEditRows((p) => p.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const pickStrip = (i, v) => {
    const band = bandOf(v);
    upd(i, { ffa: v, status: band, action: band ? OIL_BANDS[band].action : "" });
  };

  async function saveEdit() {
    if (!record) return;
    const entries = editRows.filter(isFilledRow);
    const badNoAction = entries.findIndex((r) => r.status === "bad" && !/discard|change/i.test(r.action || ""));
    if (badNoAction >= 0) { alert(`Row ${badNoAction + 1}: a BAD reading (5.0) must be discarded / changed.`); return; }
    const rid = getId(record);
    const payload = {
      ...(record.payload || {}),
      branch: BRANCH,
      entries: entries.map(withResult),
      verifiedBy: editVerifiedBy,
      savedAt: Date.now(),
    };
    try {
      setLoading(true);
      // PUT on the existing id (never DELETE+POST: a failed POST would lose the report)
      const r = await fetch(rid ? `${API_BASE}/api/reports/${encodeURIComponent(rid)}` : `${API_BASE}/api/reports`, {
        method: rid ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reporter: "pos19", type: TYPE, payload }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      alert("✅ Changes saved");
      await fetchRecord(payload.reportDate);
      invalidateReportDates(TYPE); await fetchAllDates();
    } catch (e) { console.error(e); alert("❌ Saving failed."); }
    finally { setLoading(false); }
  }

  async function handleDelete() {
    if (!record || !window.confirm("Delete this report?")) return;
    const rid = getId(record);
    if (!rid) { alert("⚠️ Missing id."); return; }
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      alert("✅ Deleted");
      invalidateReportDates(TYPE); await fetchAllDates();
      setDate(allDates.find((d) => d !== record?.payload?.reportDate) || today);
    } catch { alert("❌ Delete failed."); }
    finally { setLoading(false); }
  }

  function exportJSON() {
    if (!record) return;
    downloadBlob(new Blob([JSON.stringify({ type: TYPE, payload: record.payload }, null, 2)], { type: "application/json" }), `${FILE}_${record.payload?.reportDate || date}.json`);
  }

  async function importJSON(file) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const payload = parsed?.payload || parsed;
      if (!payload?.reportDate) throw new Error();
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/reports`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reporter: "pos19", type: TYPE, payload }),
      });
      if (!res.ok) throw new Error();
      alert("✅ Imported");
      setDate(payload.reportDate);
      invalidateReportDates(TYPE); await fetchAllDates();
      await fetchRecord(payload.reportDate);
    } catch (e) { console.error(e); alert("❌ Invalid JSON or save failed"); }
    finally { if (fileInputRef.current) fileInputRef.current.value = ""; setLoading(false); }
  }

  /* XLSX = the same columns, in the same order, as the table on screen. */
  async function exportXLSX() {
    try {
      const mod = await import("exceljs");
      const ExcelJS = mod.default || mod;
      const p = record?.payload || {};
  // read mode: Remarks / Checked by are left out when empty for the whole day
  const showRemarks = editing || rows.some((r) => norm(r.remarks));
  const showChecked = editing || rows.some((r) => norm(r.checkedBy));
  const colCount = 6 + (showRemarks ? 1 : 0) + (showChecked ? 1 : 0);
      const list = (p.entries || []).map(fromSaved).filter(isFilledRow);
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("OilQuality");
      const thin = { style: "thin", color: { argb: "94A3B8" } };
      const border = { top: thin, left: thin, bottom: thin, right: thin };
      const HEAD = ["#", "Time", "Fryer", "Strip (%FFA)", "Status", "Action", "Remarks", "Checked by"];
      const N = HEAD.length;
      ws.columns = [5, 12, 20, 13, 12, 30, 34, 22].map((width) => ({ width }));

      ws.mergeCells(1, 1, 1, N);
      Object.assign(ws.getCell(1, 1), { value: "Oil Quality Monitoring (FFA test strips) — Al Warqa Kitchen", font: { size: 14, bold: true, color: { argb: "FFFFFF" } }, alignment: { horizontal: "center", vertical: "middle" }, fill: { type: "pattern", pattern: "solid", fgColor: { argb: "0284C7" } } });
      ws.getRow(1).height = 26;
      ws.mergeCells(2, 1, 2, N);
      Object.assign(ws.getCell(2, 1), { value: `Branch: ${BRANCH}   |   Form Ref: ${p.formRef || FORM_REF}   |   Date: ${formatDMY(p.reportDate)}   |   Section: ${p.section || "Kitchen"}   |   0–0.5 IDEAL · 1.5–3.0 CAUTION · 5.0 BAD`, alignment: { horizontal: "center", vertical: "middle", wrapText: true } });
      ws.getRow(2).height = 22;

      const hr = ws.getRow(4);
      hr.values = HEAD;
      hr.eachCell((c) => Object.assign(c, { font: { bold: true, color: { argb: "FFFFFF" } }, alignment: { horizontal: "center", vertical: "middle" }, fill: { type: "pattern", pattern: "solid", fgColor: { argb: "0EA5E9" } }, border }));
      hr.height = 22;
      const FILL = { ideal: "DCFCE7", caution: "FEF3C7", bad: "FEE2E2" };
      list.forEach((e, i) => {
        const row = ws.getRow(5 + i);
        row.values = [i + 1, safe(e.time), safe(e.fryer), e.ffa ? `${e.ffa}` : "", OIL_BANDS[e.status]?.label || "", safe(e.action), safe(e.remarks), safe(e.checkedBy)];
        row.eachCell({ includeEmpty: true }, (cell, c) => {
          if (c > N) return;
          cell.border = border;
          cell.alignment = { horizontal: c >= 6 ? "left" : "center", vertical: "middle", wrapText: true };
          if (c === 5 && FILL[e.status]) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: FILL[e.status] } };
        });
        row.height = 20;
      });
      const foot = 6 + list.length;
      ws.mergeCells(foot, 1, foot, 4);
      ws.getCell(foot, 1).value = `Checked by: ${safe(p.checkedBy)}`;
      ws.mergeCells(foot, 5, foot, N);
      ws.getCell(foot, 5).value = `Verified by: ${safe(p.verifiedBy)}`;
      [1, 5].forEach((c) => { ws.getCell(foot, c).font = { bold: true }; });

      const buf = await wb.xlsx.writeBuffer();
      downloadBlob(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${FILE}_${p.reportDate || date}.xlsx`);
    } catch (e) { console.error(e); alert("⚠️ XLSX export failed."); }
  }

  async function exportPDF() {
    if (!reportRef.current) return;
    try {
      await nodeToPdf(reportRef.current, `Al Warqa Kitchen | Oil Quality Monitoring — ${formatDMY(record?.payload?.reportDate || date)}`, `${FILE}_${record?.payload?.reportDate || date}.pdf`);
    } catch (e) { console.error(e); alert("⚠️ PDF export failed."); }
  }

  const rows = useMemo(() => (record?.payload?.entries || []).map(fromSaved).filter(isFilledRow), [record]);
  const stats = useMemo(() => {
    const s = { tests: 0, ideal: 0, caution: 0, bad: 0, fryers: new Set() };
    rows.forEach((r) => {
      if (r.ffa) s.tests += 1;
      if (s[r.status] != null) s[r.status] += 1;
      if (norm(r.fryer)) s.fryers.add(norm(r.fryer).toLowerCase());
    });
    return s;
  }, [rows]);
  const dateItems = useMemo(() => allDates.map((d) => ({ key: d, dateISO: d, label: formatDMY(d) })), [allDates]);
  const p = record?.payload || {};
  // read mode: Remarks / Checked by are left out when empty for the whole day
  const showRemarks = editing || rows.some((r) => norm(r.remarks));
  const showChecked = editing || rows.some((r) => norm(r.checkedBy));
  const colCount = 6 + (showRemarks ? 1 : 0) + (showChecked ? 1 : 0);

  return (
    <div style={UI.panel}>
      <div style={UI.headBar}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
          <span style={{ fontSize: 30 }}>🍟</span>
          <div style={{ minWidth: 0 }}>
            <div style={UI.titleEn}>Oil Quality Monitoring</div>
            <div style={UI.titleSub}>FFA test strips · Al Warqa Kitchen · {BRANCH}</div>
          </div>
        </div>
        <span style={UI.refChip}>{p.formRef || FORM_REF}</span>
        <div style={{ ...UI.btnGroup, marginInlineStart: "auto" }}>
          {canEdit("daily") && record && (
            <Btn tone={editing ? "slate" : "violet"} onClick={() => (editing ? resetEdit(record) : setEditing(true))}>
              {editing ? "✕ Cancel Edit" : "✎ Edit"}
            </Btn>
          )}
          {editing && (
            <>
              <Btn tone="sky" onClick={() => setEditRows((l) => [...l, emptyRow()])}>＋ Row</Btn>
              <Btn tone="green" onClick={saveEdit}>💾 Save Changes</Btn>
            </>
          )}
          <span style={UI.divider} />
          <Btn onClick={exportXLSX} disabled={!rows.length}>📊 XLSX</Btn>
          <Btn onClick={exportJSON} disabled={!record}>🗄 JSON</Btn>
          <Btn tone="dark" onClick={exportPDF} disabled={!record}>📄 PDF</Btn>
          <Btn tone="green" onClick={() => fileInputRef.current?.click()}>⬆ Import</Btn>
          <input ref={fileInputRef} type="file" accept="application/json" onChange={(e) => importJSON(e.target.files?.[0])} style={{ display: "none" }} />
          {canDelete("daily") && (
            <>
              <span style={UI.divider} />
              <Btn tone="red" onClick={handleDelete} disabled={!record} data-delete-action="true">🗑 Delete</Btn>
            </>
          )}
        </div>
      </div>

      <ResponsiveReportLayout
        sidebarWidth={240}
        sidebar={(
          <DateTreeSidebar
            items={dateItems}
            activeKey={date}
            onPick={(it) => setDate(it.dateISO)}
            title="📅 Report dates"
            loading={loading && !allDates.length}
            emptyText="No saved reports yet."
            maxHeight={520}
          />
        )}
      >
        {loading && <div style={UI.empty}>⏳ Loading…</div>}
        {err && <div style={{ ...UI.empty, color: "#b91c1c", borderColor: "#fca5a5", background: "#fef2f2" }}>{err}</div>}
        {!loading && !err && !record && <div style={UI.empty}>📭 No report saved for {formatDMY(date)}.</div>}

        {record && (
          <>
            <div style={UI.kpiGrid}>
              <Kpi label="Strip tests" value={stats.tests} unit={`${stats.fryers.size} fryer${stats.fryers.size === 1 ? "" : "s"}`} tone="info" />
              <Kpi label="Ideal" value={stats.ideal} unit="continue use" tone="ok" />
              <Kpi label="Caution" value={stats.caution} unit="filter & re-test" tone={stats.caution ? "warn" : "none"} />
              <Kpi label="Bad" value={stats.bad} unit={stats.bad ? "oil must be changed" : "none today"} tone={stats.bad ? "bad" : "ok"} />
            </div>

            <div ref={reportRef} style={{ background: "#fff" }}>
              <ReportHeader
                title="Oil Quality Monitoring"
                subtitle="Test strips — %FFA in mg KOH/g"
                fields={[
                  { label: "Report Date",    value: formatDMY(safe(p.reportDate)) },
                  { label: "Branch",         value: safe(p.branch) || BRANCH },
                  { label: "Form Ref",       value: p.formRef || FORM_REF },
                  { label: "Classification", value: p.classification || "Official" },
                  { label: "Section",        value: p.section || "Kitchen" },
                ]}
              />

              {/* the strip chart, so a colour on the sheet needs no explanation */}
              <div style={UI.legend}>
                <span style={{ fontWeight: 900, color: "#0b1f4d" }}>Strip chart:</span>
                {Object.entries(OIL_BANDS).map(([key, b]) => (
                  <span key={key} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    {OIL_STRIPS.filter((s) => s.band === key).map((s) => <Swatch key={s.value} strip={s} small />)}
                    <Pill tone={BAND_TONE[key]}>{b.label}</Pill>
                    <span style={{ color: "#64748b", fontWeight: 600 }}>{b.action}</span>
                  </span>
                ))}
              </div>

              <ResponsiveTableWrap style={{ border: "1px solid #cbd5e1" }}>
                <table style={{ ...UI.table, minWidth: editing ? 1180 : 0 }}>
                  <thead>
                    <tr>
                      <th style={{ ...UI.thGroup, width: 44 }}>#</th>
                      <th style={UI.thGroup}>Time</th>
                      <th style={{ ...UI.thGroup, minWidth: 110 }}>Fryer</th>
                      <th style={{ ...UI.thGroup, minWidth: editing ? 360 : 110 }}>Strip (%FFA)</th>
                      <th style={UI.thGroup}>Status</th>
                      <th style={{ ...UI.thGroup, minWidth: 150 }}>Action</th>
                      {showRemarks && <th style={{ ...UI.thGroup, minWidth: 150 }}>Remarks</th>}
                      {showChecked && <th style={{ ...UI.thGroup, minWidth: 120 }}>Checked by</th>}
                      {editing && <th style={UI.thGroup} />}
                    </tr>
                  </thead>
                  <tbody>
                    {!editing && !rows.length && (
                      <tr><td colSpan={colCount} style={{ ...UI.td, padding: 28, color: "#64748b", fontWeight: 800 }}>No tests recorded for this date.</td></tr>
                    )}
                    {!editing && rows.map((r, i) => {
                      const bad = r.status === "bad";
                      const td = { ...UI.td, background: bad ? "#fff5f5" : i % 2 ? "#f8fbff" : "#fff" };
                      const strip = stripOf(r.ffa);
                      return (
                        <tr key={r._rowId || i}>
                          <td style={{ ...UI.rowNo, ...(bad ? { background: "#fee2e2", color: "#b91c1c" } : null) }}>{i + 1}</td>
                          <td style={{ ...td, fontWeight: 700, color: "#475569", whiteSpace: "nowrap" }}>{safe(r.time) || UI.dash}</td>
                          <td style={{ ...td, ...UI.tdText, fontWeight: 800 }}>{safe(r.fryer) || UI.dash}</td>
                          <td style={td}>{strip ? <Swatch strip={strip} /> : r.ffa ? `${r.ffa} %FFA` : UI.dash}</td>
                          <td style={td}>{r.status ? <Pill tone={BAND_TONE[r.status]}>{OIL_BANDS[r.status]?.label}</Pill> : UI.dash}</td>
                          <td style={{ ...td, ...UI.tdText, fontWeight: bad ? 800 : 600, color: bad ? "#991b1b" : "#0f172a" }}>{safe(r.action) || UI.dash}<RowPhotoThumbs photos={r.photos} /></td>
                          {showRemarks && <td style={{ ...td, ...UI.tdText }}>{safe(r.remarks) || UI.dash}</td>}
                          {showChecked && <td style={{ ...td, ...UI.tdText, fontWeight: 700 }}>{norm(r.checkedBy) ? <SignatureName name={r.checkedBy} underline={false} /> : UI.dash}</td>}
                        </tr>
                      );
                    })}
                    {editing && editRows.map((r, i) => {
                      const td = { ...UI.td, padding: "8px 6px" };
                      return (
                        <tr key={r._rowId || i}>
                          <td style={UI.rowNo}>{i + 1}</td>
                          <td style={td}><input value={r.time || ""} placeholder="02:00 PM" onChange={(e) => upd(i, { time: e.target.value })} style={{ ...UI.input, minWidth: 100 }} /></td>
                          <td style={td}><input value={r.fryer || ""} onChange={(e) => upd(i, { fryer: e.target.value })} style={{ ...UI.input, minWidth: 120 }} /></td>
                          <td style={td}>
                            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "center" }}>
                              {OIL_STRIPS.map((s) => (
                                <button key={s.value} type="button" onClick={() => pickStrip(i, String(r.ffa) === s.value ? "" : s.value)}
                                  title={`${s.value} %FFA — ${OIL_BANDS[s.band].label}`}
                                  style={{
                                    width: 42, height: 36, borderRadius: 8, cursor: "pointer", background: s.color, color: "#fff",
                                    fontWeight: 900, textShadow: "0 1px 1px rgba(0,0,0,.35)",
                                    border: String(r.ffa) === s.value ? "3px solid #0b1f4d" : "2px solid transparent",
                                    boxShadow: String(r.ffa) === s.value ? "0 0 0 3px #fde68a" : "0 1px 2px rgba(0,0,0,.2)",
                                  }}>
                                  {s.value}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td style={td}>{r.status ? <Pill tone={BAND_TONE[r.status]}>{OIL_BANDS[r.status]?.label}</Pill> : UI.dash}</td>
                          <td style={td}>
                            <select value={r.action || ""} onChange={(e) => upd(i, { action: e.target.value })} style={{ ...UI.input, minWidth: 170 }}>
                              <option value="" />
                              {[...new Set([...ACTIONS, ...(r.action ? [r.action] : [])])].map((a) => <option key={a} value={a}>{a}</option>)}
                            </select>
                          </td>
                          <td style={td}><input value={r.remarks || ""} onChange={(e) => upd(i, { remarks: e.target.value })} style={{ ...UI.input, minWidth: 170 }} /></td>
                          <td style={td}><input value={r.checkedBy || ""} onChange={(e) => upd(i, { checkedBy: e.target.value })} style={{ ...UI.input, minWidth: 130 }} /></td>
                          <td style={td}>
                            <Btn tone="red" onClick={() => setEditRows((l) => (l.length === 1 ? l : l.filter((_, k) => k !== i)))}>✕</Btn>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </ResponsiveTableWrap>

              <div style={UI.signRow}>
                <SignBox label="Checked by:">{norm(p.checkedBy) && <SignatureName name={p.checkedBy} underline={false} />}</SignBox>
                <SignBox label="Verified by:">
                  {editing
                    ? <input value={editVerifiedBy} onChange={(e) => setEditVerifiedBy(e.target.value)} style={UI.input} />
                    : norm(p.verifiedBy) && <SignatureName name={p.verifiedBy} underline={false} />}
                </SignBox>
              </div>

              <div style={UI.notes}>
                <b>Method:</b> dip the strip in oil at max 70°C, wait 90 seconds, wipe and compare with the chart on the bottle.
                A BAD reading (5.0) means the oil is discarded and changed — topping up is not allowed.
              </div>
            </div>
          </>
        )}
      </ResponsiveReportLayout>
    </div>
  );
}

/** The strip colour as on the bottle chart, with its %FFA value. */
function Swatch({ strip, small }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
      <span style={{
        display: "inline-block", width: small ? 18 : 26, height: small ? 18 : 26, borderRadius: 6,
        background: strip.color, border: "1px solid rgba(0,0,0,.15)", boxShadow: "inset 0 -2px 0 rgba(0,0,0,.12)",
      }} />
      {!small && <b style={{ color: "#0f172a" }}>{strip.value} %FFA</b>}
    </span>
  );
}
