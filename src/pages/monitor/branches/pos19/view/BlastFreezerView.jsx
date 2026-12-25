// src/pages/monitor/branches/pos19/view/BlastFreezerView.jsx
// Blast Freezer / Chiller Log (CCP) — view page (Al Warqa Kitchen).
// Same look as the Cooking Record view (kitchenViewKit): date tree on the side,
// day summary, one roomy table grouped Start / End, CCP pills, sideways scroll
// on small screens instead of squeezed columns.
import React, { useEffect, useMemo, useRef, useState } from "react";
import ReportHeader from "../_shared/AlMawashiHeader";
import API_BASE from "../../../../../config/api";
import { listReportDates, getReportByDate, invalidateReportDates } from "../_shared/reportsApi";
import SignatureName from "../../../../shared/SignatureName";
import { DateTreeSidebar, ResponsiveReportLayout, ResponsiveTableWrap } from "../../_shared/branchViewKit";
import { canEdit, canDelete } from "../../../../../utils/perms";
import { CCP_LIMITS, diffMinutes, evaluateCCP } from "../pos19_inputs/BlastFreezerInput";
import { UI, Btn, Pill, Kpi, SignBox, safe, norm, getId, formatDMY, todayDubai, downloadBlob, nodeToPdf } from "./kitchenViewKit";
import { notify } from '../../../../../utils/notify';

import { useRecordFormRef } from "../../_shared/reportRules";
const TYPE     = "pos19_blast_freezer_ccp";
const BRANCH   = "POS 19";
const FILE     = "AlWarqaKitchen_BlastFreezer";

const KEYS = ["cycleType", "productCode", "productName", "batchNo", "quantity", "startTime", "startTemp", "endTime", "endTemp", "cabinetTemp", "correctiveAction", "operator"];
const isFilledRow = (r = {}) => KEYS.some((k) => norm(r[k]));
const emptyRow = () => ({
  cycleType: "", productCode: "", productName: "", batchNo: "", quantity: "",
  startTime: "", startTemp: "", endTime: "", endTemp: "",
  totalMinutes: "", cabinetTemp: "", ccpMet: "", correctiveAction: "", operator: "",
});
const limitOf = (r) => CCP_LIMITS[r.cycleType === "Blast Freeze" ? "freeze" : r.cycleType === "Blast Chill" ? "chill" : ""] || null;
const minutesOf = (r) => (r.totalMinutes !== "" && r.totalMinutes != null ? r.totalMinutes : diffMinutes(r.startTime, r.endTime));
const itemCode = (r) => r.productCode || r.productNameCode || "";
/** Recompute minutes + CCP after an edit. */
const recompute = (r) => {
  const d = diffMinutes(r.startTime, r.endTime);
  const next = { ...r, totalMinutes: d === "" ? "" : d };
  const { ok } = evaluateCCP(next);
  return { ...next, ccpMet: norm(next.endTemp) ? (ok === true ? "Yes" : ok === false ? "No" : "") : next.ccpMet };
};

export default function BlastFreezerView() {
  const reportRef    = useRef(null);
  const fileInputRef = useRef(null);
  const today = useMemo(todayDubai, []);

  const [date, setDate]         = useState(today);
  const [loading, setLoading]   = useState(false);
  const [err, setErr]           = useState("");
  const [record, setRecord]     = useState(null);
  const FORM_REF = useRecordFormRef("pos19_blast_freezer_ccp", record?.payload, "TELT/CK/QA/BF/1");
  const [editRows, setEditRows] = useState([]);
  const [editing, setEditing]   = useState(false);
  const [allDates, setAllDates] = useState([]);

  const resetEdit = (rec) => {
    const rows = rec?.payload?.entries ?? [];
    setEditRows(rows.length ? JSON.parse(JSON.stringify(rows)) : [emptyRow()]);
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

  const upd = (i, key, val) => setEditRows((p) => p.map((r, k) => (k === i ? recompute({ ...r, [key]: val }) : r)));
  const addRow = () => setEditRows((p) => [...p, emptyRow()]);
  const delRow = (i) => setEditRows((p) => (p.length === 1 ? p : p.filter((_, k) => k !== i)));

  async function saveEdit() {
    if (!record) return;
    const rid = getId(record);
    const payload = { ...(record.payload || {}), branch: BRANCH, entries: editRows.filter(isFilledRow), savedAt: Date.now() };
    try {
      setLoading(true);
      // PUT on the existing id (never DELETE+POST: a failed POST would lose the report)
      const r = await fetch(rid ? `${API_BASE}/api/reports/${encodeURIComponent(rid)}` : `${API_BASE}/api/reports`, {
        method: rid ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reporter: "pos19", type: TYPE, payload }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      notify("✅ Changes saved");
      await fetchRecord(payload.reportDate);
      invalidateReportDates(TYPE); await fetchAllDates();
    } catch (e) { console.error(e); notify("❌ Saving failed."); }
    finally { setLoading(false); }
  }

  async function handleDelete() {
    if (!record || !window.confirm("Delete this report?")) return;
    const rid = getId(record);
    if (!rid) { notify("⚠️ Missing id."); return; }
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      notify("✅ Deleted");
      invalidateReportDates(TYPE); await fetchAllDates();
      setDate(allDates.find((d) => d !== record?.payload?.reportDate) || today);
    } catch { notify("❌ Delete failed."); }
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
      notify("✅ Imported");
      setDate(payload.reportDate);
      invalidateReportDates(TYPE); await fetchAllDates();
      await fetchRecord(payload.reportDate);
    } catch (e) { console.error(e); notify("❌ Invalid JSON or save failed"); }
    finally { if (fileInputRef.current) fileInputRef.current.value = ""; setLoading(false); }
  }

  /* XLSX = the same columns, in the same order, as the table on screen. */
  async function exportXLSX() {
    try {
      const mod = await import("exceljs");
      const ExcelJS = mod.default || mod;
      const p = record?.payload || {};
      const rows = (p.entries || []).filter(isFilledRow);
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("BlastFreezer");
      const thin = { style: "thin", color: { argb: "94A3B8" } };
      const border = { top: thin, left: thin, bottom: thin, right: thin };
      const N = 15;
      ws.columns = [5, 12, 26, 13, 12, 10, 11, 10, 11, 10, 10, 11, 9, 28, 20].map((width) => ({ width }));

      ws.mergeCells(1, 1, 1, N);
      Object.assign(ws.getCell(1, 1), { value: "Blast Freezer / Chiller Monitoring Log (CCP) — Al Warqa Kitchen", font: { size: 14, bold: true, color: { argb: "FFFFFF" } }, alignment: { horizontal: "center", vertical: "middle" }, fill: { type: "pattern", pattern: "solid", fgColor: { argb: "0284C7" } } });
      ws.getRow(1).height = 26;
      ws.mergeCells(2, 1, 2, N);
      Object.assign(ws.getCell(2, 1), { value: `Branch: ${BRANCH}   |   Form Ref: ${FORM_REF}   |   Date: ${formatDMY(p.reportDate)}   |   Chill: 60°C → ≤5°C in ≤90 min (cabinet ≤-25°C)   |   Freeze: 60°C → ≤-18°C in ≤240 min (cabinet ≤-35°C)`, alignment: { horizontal: "center", vertical: "middle", wrapText: true } });
      ws.getRow(2).height = 30;

      const head = (r, c, value, opts = {}) => {
        if (opts.span) ws.mergeCells(r, c, r + (opts.rows || 1) - 1, c + opts.span - 1);
        else if (opts.rows) ws.mergeCells(r, c, r + opts.rows - 1, c);
        Object.assign(ws.getCell(r, c), { value, font: { bold: true, color: { argb: "FFFFFF" } }, alignment: { horizontal: "center", vertical: "middle", wrapText: true }, fill: { type: "pattern", pattern: "solid", fgColor: { argb: opts.sub ? "0EA5E9" : "0284C7" } }, border });
      };
      ["#", "Item Code", "Product", "Cycle", "Batch No", "Quantity"].forEach((t, i) => head(4, i + 1, t, { rows: 2 }));
      head(4, 7, "Start", { span: 2 }); head(4, 9, "End", { span: 2 });
      ["Time (min)", "Cabinet °C", "CCP Met", "Corrective Action", "Operator"].forEach((t, i) => head(4, 11 + i, t, { rows: 2 }));
      head(5, 7, "Time", { sub: true }); head(5, 8, "Core °C", { sub: true }); head(5, 9, "Time", { sub: true }); head(5, 10, "Core °C", { sub: true });
      ws.getRow(4).height = 22; ws.getRow(5).height = 20;

      rows.forEach((e, i) => {
        const row = ws.getRow(6 + i);
        row.values = [i + 1, itemCode(e), safe(e.productName), safe(e.cycleType), safe(e.batchNo), safe(e.quantity),
          safe(e.startTime), safe(e.startTemp), safe(e.endTime), safe(e.endTemp), safe(minutesOf(e)), safe(e.cabinetTemp),
          safe(e.ccpMet), safe(e.correctiveAction), safe(e.operator)];
        row.eachCell({ includeEmpty: true }, (cell, c) => {
          if (c > N) return;
          cell.border = border;
          cell.alignment = { horizontal: c === 3 || c === 14 ? "left" : "center", vertical: "middle", wrapText: true };
          if (e.ccpMet === "No") cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FEE2E2" } };
        });
        row.height = 22;
      });
      const foot = 7 + rows.length;
      ws.mergeCells(foot, 1, foot, 7);
      ws.getCell(foot, 1).value = `Checked by: ${safe(p.checkedBy)}`;
      ws.mergeCells(foot, 8, foot, N);
      ws.getCell(foot, 8).value = `Verified by: ${safe(verifiedOf(p))}`;
      [1, 8].forEach((c) => { ws.getCell(foot, c).font = { bold: true }; });

      const buf = await wb.xlsx.writeBuffer();
      downloadBlob(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${FILE}_${p.reportDate || date}.xlsx`);
    } catch (e) { console.error(e); notify("⚠️ XLSX export failed."); }
  }

  async function exportPDF() {
    if (!reportRef.current) return;
    try {
      await nodeToPdf(reportRef.current, `Al Warqa Kitchen | Blast Freezer / Chiller Log (CCP) — ${formatDMY(record?.payload?.reportDate || date)}`, `${FILE}_${record?.payload?.reportDate || date}.pdf`);
    } catch (e) { console.error(e); notify("⚠️ PDF export failed."); }
  }

  const rows = useMemo(() => (record?.payload?.entries || []).filter(isFilledRow), [record]);
  const stats = useMemo(() => {
    const s = { cycles: rows.length, chill: 0, freeze: 0, failed: 0, passed: 0 };
    rows.forEach((r) => {
      if (r.cycleType === "Blast Chill") s.chill += 1;
      if (r.cycleType === "Blast Freeze") s.freeze += 1;
      if (r.ccpMet === "No") s.failed += 1;
      if (r.ccpMet === "Yes") s.passed += 1;
    });
    return s;
  }, [rows]);
  const dateItems = useMemo(() => allDates.map((d) => ({ key: d, dateISO: d, label: formatDMY(d) })), [allDates]);

  // read mode: a column empty for the whole day is left out (edit + XLSX keep all)
  const show = useMemo(() => {
    const has = (fn) => editing || rows.some((r) => norm(fn(r)));
    return { code: has(itemCode), batch: has((r) => r.batchNo), qty: has((r) => r.quantity), cab: has((r) => r.cabinetTemp), action: has((r) => r.correctiveAction), operator: has((r) => r.operator) };
  }, [rows, editing]);
  const colCount = 9 + Object.values(show).filter(Boolean).length;
  const th = (label, extra) => <th style={{ ...UI.thGroup, ...extra }} rowSpan={2}>{label}</th>;

  return (
    <div style={UI.panel}>
      <div style={UI.headBar}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
          <span style={{ fontSize: 30 }}>🌬️</span>
          <div style={{ minWidth: 0 }}>
            <div style={UI.titleEn}>Blast Freezer / Chiller Log (CCP)</div>
            <div style={UI.titleSub}>Al Warqa Kitchen · {BRANCH}</div>
          </div>
        </div>
        <span style={UI.refChip}>{FORM_REF}</span>
        <div style={{ ...UI.btnGroup, marginInlineStart: "auto" }}>
          {canEdit("daily") && record && (
            <Btn tone={editing ? "slate" : "violet"} onClick={() => (editing ? resetEdit(record) : setEditing(true))}>
              {editing ? "✕ Cancel Edit" : "✎ Edit"}
            </Btn>
          )}
          {editing && (
            <>
              <Btn tone="sky" onClick={addRow}>＋ Row</Btn>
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
              <Kpi label="Cycles" value={stats.cycles} tone="info" />
              <Kpi label="Blast Chill" value={stats.chill} unit="≤ 5°C · ≤ 90 min" tone="info" />
              <Kpi label="Blast Freeze" value={stats.freeze} unit="≤ -18°C · ≤ 240 min" tone="info" />
              <Kpi label="CCP failed" value={stats.failed} unit={stats.failed ? "corrective action required" : "all cycles within limits"} tone={stats.failed ? "bad" : "ok"} />
            </div>

            <div ref={reportRef} style={{ background: "#fff" }}>
              <ReportHeader
                title="Blast Freezer / Chiller Log (CCP)"
                subtitle="HACCP-compliant rapid chilling / freezing record"
                fields={[
                  { label: "Report Date", value: formatDMY(safe(record.payload?.reportDate)) },
                  { label: "Branch",      value: safe(record.payload?.branch) || BRANCH },
                  { label: "Form Ref",    value: FORM_REF },
                  { label: "Document No", value: safe(record.payload?.docMeta?.documentNo) || FORM_REF },
                ]}
              />

              <div style={UI.legend}>
                <span style={{ fontWeight: 900, color: "#0b1f4d" }}>Critical limits:</span>
                <span><Pill tone="info">Blast Chill</Pill>&nbsp; 60°C → ≤ 5°C in ≤ 90 min · cabinet ≤ -25°C</span>
                <span><Pill tone="info">Blast Freeze</Pill>&nbsp; 60°C → ≤ -18°C in ≤ 240 min · cabinet ≤ -35°C</span>
                <span><Pill tone="bad">over limit</Pill></span>
              </div>

              <ResponsiveTableWrap style={{ border: "1px solid #cbd5e1" }}>
                <table style={{ ...UI.table, minWidth: editing ? 1500 : 0 }}>
                  <thead>
                    <tr>
                      {th("#", { width: 44 })}
                      {show.code && th("Item Code")}
                      {th("Product", { minWidth: 130 })}
                      {th("Cycle")}
                      {show.batch && th("Batch No")}
                      {show.qty && th("Qty")}
                      <th style={UI.thGroup} colSpan={2}>Start</th>
                      <th style={UI.thGroup} colSpan={2}>End</th>
                      {th("Minutes")}
                      {show.cab && th("Cabinet")}
                      {th("CCP")}
                      {show.action && th("Corrective Action", { minWidth: 180 })}
                      {show.operator && th("Operator", { minWidth: 140 })}
                      {editing && th("")}
                    </tr>
                    <tr>
                      <th style={UI.thCell}>Time</th>
                      <th style={UI.thCell}>Core °C</th>
                      <th style={UI.thCell}>Time</th>
                      <th style={UI.thCell}>Core °C</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!editing && !rows.length && (
                      <tr><td colSpan={colCount} style={{ ...UI.td, padding: 28, color: "#64748b", fontWeight: 800 }}>No cycles recorded for this date.</td></tr>
                    )}
                    {!editing && rows.map((r, i) => <ReadRow key={r._rowId || i} r={r} i={i} show={show} />)}
                    {editing && editRows.map((r, i) => (
                      <EditRow key={r._rowId || i} r={r} i={i} upd={upd} del={() => delRow(i)} />
                    ))}
                  </tbody>
                </table>
              </ResponsiveTableWrap>

              <div style={UI.signRow}>
                <SignBox label="Checked by:">{norm(record.payload?.checkedBy) && <SignatureName name={record.payload.checkedBy} underline={false} />}</SignBox>
                <SignBox label="Verified by:">{norm(verifiedOf(record.payload)) && <SignatureName name={verifiedOf(record.payload)} underline={false} />}</SignBox>
              </div>

              <div style={UI.notes}>
                <b>Notes:</b> Use a calibrated probe thermometer (sanitised between products), inserted at the geometric centre of the thickest piece.
                Cycles failing the CCP must be re-blasted, diverted or discarded — never released to service.
              </div>
            </div>
          </>
        )}
      </ResponsiveReportLayout>
    </div>
  );
}

const verifiedOf = (p = {}) => p.verifiedBy || (p.entries || []).find((x) => norm(x?.verifiedBy))?.verifiedBy || "";

/* ─────────────────────────────── rows */

function ReadRow({ r, i, show }) {
  const lim = limitOf(r);
  const endT = parseFloat(r.endTemp);
  const cab = parseFloat(r.cabinetTemp);
  const mins = minutesOf(r);
  const fail = r.ccpMet === "No";
  const bg = fail ? "#fff5f5" : i % 2 ? "#f8fbff" : "#fff";
  const td = { ...UI.td, background: bg };
  const temp = (v, over) => (norm(v) === "" ? UI.dash : <Pill tone={over ? "bad" : "none"}>{v}°C</Pill>);
  return (
    <tr>
      <td style={{ ...UI.rowNo, ...(fail ? { background: "#fee2e2", color: "#b91c1c" } : null) }}>{i + 1}</td>
      {show.code && <td style={{ ...td, fontWeight: 800, color: "#4338ca" }}>{itemCode(r) || UI.dash}</td>}
      <td style={{ ...td, ...UI.tdText, fontWeight: 800 }}>{safe(r.productName) || UI.dash}</td>
      <td style={td}>{r.cycleType ? <Pill tone="info">{r.cycleType.replace("Blast ", "")}</Pill> : UI.dash}</td>
      {show.batch && <td style={td}>{safe(r.batchNo) || UI.dash}</td>}
      {show.qty && <td style={td}>{safe(r.quantity) || UI.dash}</td>}
      <td style={{ ...td, borderInlineStart: "3px solid #bae6fd", color: "#475569", fontWeight: 700, whiteSpace: "nowrap" }}>{safe(r.startTime) || UI.dash}</td>
      <td style={td}>{temp(r.startTemp, false)}</td>
      <td style={{ ...td, borderInlineStart: "3px solid #bae6fd", color: "#475569", fontWeight: 700, whiteSpace: "nowrap" }}>{safe(r.endTime) || UI.dash}</td>
      <td style={td}>{temp(r.endTemp, lim && Number.isFinite(endT) && endT > lim.toC)}</td>
      <td style={td}>{mins === "" ? UI.dash : <Pill tone={lim && mins > lim.maxMinutes ? "bad" : "none"}>{mins}</Pill>}</td>
      {show.cab && <td style={td}>{temp(r.cabinetTemp, lim && Number.isFinite(cab) && cab > lim.cabinetMaxC)}</td>}
      <td style={td}>{r.ccpMet ? <Pill tone={r.ccpMet === "Yes" ? "ok" : "bad"}>{r.ccpMet === "Yes" ? "✓ Met" : "✗ Not met"}</Pill> : UI.dash}</td>
      {show.action && <td style={{ ...td, ...UI.tdText, color: fail ? "#991b1b" : "#0f172a", fontWeight: fail ? 800 : 500 }}>{safe(r.correctiveAction) || UI.dash}</td>}
      {show.operator && <td style={{ ...td, ...UI.tdText, fontWeight: 700 }}>{norm(r.operator) ? <SignatureName name={r.operator} underline={false} /> : UI.dash}</td>}
    </tr>
  );
}

function EditRow({ r, i, upd, del }) {
  const fail = r.ccpMet === "No";
  const td = { ...UI.td, padding: "8px 6px", background: fail ? "#fff5f5" : "#fff" };
  const inp = (key, extra = {}) => (
    <input value={r[key] ?? ""} onChange={(e) => upd(i, key, e.target.value)} style={{ ...UI.input, ...extra.style }} placeholder={extra.ph} inputMode={extra.num ? "decimal" : undefined} />
  );
  return (
    <tr>
      <td style={UI.rowNo}>{i + 1}</td>
      <td style={td}>{inp("productCode", { style: { minWidth: 90 } })}</td>
      <td style={td}>{inp("productName", { style: { minWidth: 170 } })}</td>
      <td style={td}>
        <select value={r.cycleType || ""} onChange={(e) => upd(i, "cycleType", e.target.value)} style={{ ...UI.input, minWidth: 120 }}>
          <option value="" />
          <option value="Blast Chill">Blast Chill</option>
          <option value="Blast Freeze">Blast Freeze</option>
        </select>
      </td>
      <td style={td}>{inp("batchNo", { style: { minWidth: 90 } })}</td>
      <td style={td}>{inp("quantity", { style: { minWidth: 70 } })}</td>
      <td style={td}>{inp("startTime", { ph: "02:00 PM", style: { minWidth: 100 } })}</td>
      <td style={td}>{inp("startTemp", { num: true, style: { minWidth: 70, textAlign: "center" } })}</td>
      <td style={td}>{inp("endTime", { ph: "03:15 PM", style: { minWidth: 100 } })}</td>
      <td style={td}>{inp("endTemp", { num: true, style: { minWidth: 70, textAlign: "center" } })}</td>
      <td style={{ ...td, fontWeight: 800, background: "#f1f5f9" }}>{minutesOf(r) === "" ? "—" : `${minutesOf(r)} min`}</td>
      <td style={td}>{inp("cabinetTemp", { num: true, style: { minWidth: 70, textAlign: "center" } })}</td>
      <td style={td}>{r.ccpMet ? <Pill tone={r.ccpMet === "Yes" ? "ok" : "bad"}>{r.ccpMet}</Pill> : UI.dash}</td>
      <td style={td}>{inp("correctiveAction", { style: { minWidth: 180 } })}</td>
      <td style={td}>{inp("operator", { style: { minWidth: 130 } })}</td>
      <td style={td}><Btn tone="red" onClick={del}>✕</Btn></td>
    </tr>
  );
}
