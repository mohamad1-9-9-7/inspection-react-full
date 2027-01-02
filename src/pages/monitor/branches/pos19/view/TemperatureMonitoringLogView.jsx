// src/pages/monitor/branches/pos19/view/TemperatureMonitoringLogView.jsx
// Al Warqa Kitchen — coolers & freezer temperature, viewer.
// Same design as the butcher shops' viewer (POS 15): date tree + unit cards
// with product matching. Days saved before Nov 2026 (payload.entries, morning
// / midday / evening) are shown in their original table.
import React, { useEffect, useMemo, useRef, useState } from "react";
import SignatureName from "../../../../shared/SignatureName";
import API_BASE from "../../../../../config/api";
import { canDelete } from "../../../../../utils/perms";
import { isOffSlot, isOut } from "../../_shared/coolerStatus/coolerStatusCore";
import useCoolerStatus from "../../_shared/coolerStatus/useCoolerStatus";
import TemperatureMatchingReport from "../../_shared/TemperatureMatchingReport";
import { formatDMY, IsoShell, ISO_UI, DateTreeSidebar, SidebarLayout, EmptyState } from "../../_shared/branchViewKit";
import { listReportDates, getReportById, getReportRowByDate, reportId, reportDateOf, payloadOf } from "../../_shared/reportApi";
import { escapeHtml } from "../../../../../utils/escapeHtml";
import { notify } from '../../../../../utils/notify';
import { useRecordFormRef } from "../../_shared/reportRules";

const TYPE = "pos19_temperature_monitoring";
const DEFAULT_TIMES = ["8:00 AM", "11:00 AM", "2:00 PM", "5:00 PM", "7:00 PM"];
const LEGACY_READINGS = [{ key: "am", label: "Morning" }, { key: "pm", label: "Midday" }, { key: "ev", label: "Evening" }];
const isFreezer = (name = "") => /freez/i.test(String(name));

function calculateKPI(coolers = []) {
  const all = [];
  let out = 0;
  for (const c of coolers) {
    if (isFreezer(c.name)) continue;
    for (const [key, v] of Object.entries(c.temps || {})) {
      if (key === "Corrective Action" || isOffSlot(c, key)) continue;
      const n = Number(v);
      if (v !== "" && v != null && !isNaN(n)) { all.push(n); if (isOut(c, n, { min: 0, max: 5 })) out++; }
    }
  }
  return {
    avg: all.length ? (all.reduce((a, b) => a + b, 0) / all.length).toFixed(2) : "—",
    min: all.length ? Math.min(...all) : "—",
    max: all.length ? Math.max(...all) : "—",
    out,
  };
}

function normISO(dateStr) {
  const m = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

export default function TemperatureMonitoringLogView() {
  const [index, setIndex] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const sheetRef = useRef(null);

  async function load() {
    setLoading(true);
    try {
      const rows = await listReportDates(TYPE);
      setIndex(rows);
      setSelected(null);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  async function openRow(row) {
    setLoadingReport(true);
    try {
      const id = reportId(row);
      let full = id ? await getReportById(id) : null;
      if (!full) full = await getReportRowByDate(TYPE, reportDateOf(row));
      setSelected(full);
    } finally {
      setLoadingReport(false);
    }
  }

  const treeItems = useMemo(() => {
    const byDate = new Map();
    for (const r of index) {
      const iso = normISO(reportDateOf(r));
      if (!iso) continue;
      const prev = byDate.get(iso);
      if (!prev || Number(reportId(r)) > Number(reportId(prev))) byDate.set(iso, r);
    }
    return Array.from(byDate.entries())
      .map(([iso, r]) => ({ key: reportId(r) || iso, dateISO: iso, label: formatDMY(iso), data: r }))
      .sort((a, b) => String(b.dateISO).localeCompare(String(a.dateISO)));
  }, [index]);

  // The units' status as the log has it now: one may have been paused after the save.
  const { onRecord } = useCoolerStatus(TYPE);
  const shown = useMemo(() => onRecord(payloadOf(selected)) || {}, [onRecord, selected]);
  const selectedKey = selected ? reportId(selected) || normISO(reportDateOf(selected)) || "" : "";

  function exportPDF() {
    if (!sheetRef.current || !selected) return;
    const d = payloadOf(selected)?.reportDate || "";
    const CSS = `@page { size: A4 landscape; margin: 10mm; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { margin:0; font-family: Inter, Arial, sans-serif; color:#0f172a; }
      table { border-collapse: collapse; width:100%; } th, td { border:1.5px solid #94a3b8; padding:6px; font-size:12px; }`;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.open();
    w.document.write(`<html><head><meta charset="utf-8"/><title>Al Warqa Kitchen Temperature - ${escapeHtml(d)}</title><style>${CSS}</style></head><body>${sheetRef.current.outerHTML}</body></html>`);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 100);
  }

  async function handleDelete() {
    if (!selected) return;
    const rid = reportId(selected);
    if (!rid) return notify("⚠️ Missing report ID.");
    if (!window.confirm("Delete this report permanently?")) return;
    try {
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setIndex((prev) => prev.filter((r) => String(reportId(r)) !== String(rid)));
      setSelected(null);
    } catch (e) {
      notify("Failed to delete: " + (e?.message || String(e)));
    }
  }

  return (
    <IsoShell
      icon="🌡️"
      title="Temperature Control Record — Al Warqa Kitchen"
      subtitle="Coolers & freezer — readings and product matching"
      actions={
        <>
          <button onClick={load} style={ISO_UI.btn("violet")}>Refresh</button>
          <button onClick={exportPDF} style={ISO_UI.btn("secondary", !selected)} disabled={!selected}>Export PDF</button>
          {canDelete("daily") && <button onClick={handleDelete} style={ISO_UI.btn("danger", !selected)} disabled={!selected} data-delete-action="true">Delete</button>}
        </>
      }
    >
      <SidebarLayout
        sidebarWidth={300}
        sidebar={<DateTreeSidebar items={treeItems} activeKey={selectedKey} onPick={(it) => openRow(it.data)} loading={loading && !index.length} />}
      >
        {(loading || loadingReport) && <p>Loading…</p>}
        {!loading && !loadingReport && !selected && <EmptyState text="No report selected" />}
        {!loadingReport && selected && (
          <div style={{ overflowX: "auto" }}>
            <ReportSheet ref={sheetRef} data={shown} />
          </div>
        )}
      </SidebarLayout>
    </IsoShell>
  );
}

const ReportSheet = React.forwardRef(function ReportSheet({ data }, ref) {
  const FORM_NO = useRecordFormRef("pos19_temperature_monitoring", data, "FS-QM/REC/TMP");
  const grid = Array.isArray(data.coolers) && data.coolers.length > 0;
  const times = (Array.isArray(data.times) ? data.times : DEFAULT_TIMES).filter((t) => t !== "Corrective Action");
  const kpi = grid ? calculateKPI(data.coolers) : null;
  const metaBadge = ISO_UI.metaBadge;
  return (
    <div ref={ref} style={{ padding: 6 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
        <span style={metaBadge}><strong>Document Title:</strong> Temperature Control Record</span>
        <span style={metaBadge}><strong>Document No:</strong> {FORM_NO}</span>
        <span style={metaBadge}><strong>Branch:</strong> Al Warqa Kitchen</span>
        <span style={metaBadge}><strong>Section:</strong> Kitchen</span>
      </div>
      <div style={ISO_UI.band}>🌡️ TEMPERATURE CONTROL CHECKLIST (CCP) — COOLERS & FREEZER</div>
      <div style={{ marginBottom: 8, fontWeight: 900 }}>Date: {data.reportDate || data.date || "—"}</div>

      {grid ? (
        <>
          <TemperatureMatchingReport units={data.coolers} times={times} productVerifications={data.productVerifications || []} readOnly />
          <div style={{ marginTop: 10, padding: "8px 12px", background: "#e0f2fe", border: "1px solid rgba(15,23,42,0.14)", borderRadius: 10, fontWeight: 700, fontSize: 13, color: "#0c4a6e" }}>
            KPI (Coolers only) — Avg: {kpi.avg}°C | Min: {kpi.min}°C | Max: {kpi.max}°C | Out-of-range: {kpi.out}
          </div>
        </>
      ) : (
        <LegacyTable entries={Array.isArray(data.entries) ? data.entries : []} />
      )}

      <div style={{ marginTop: 14, fontWeight: 900, display: "flex", justifyContent: "space-between", gap: 16 }}>
        <div style={{ flex: 1 }}><SignatureName label="Checked By" name={data.checkedBy || "—"} align="start" /></div>
        <div style={{ flex: 1, display: "flex", justifyContent: "flex-end" }}><SignatureName label="Verified By" name={data.verifiedBy || "—"} align="end" /></div>
      </div>
    </div>
  );
});

/* Days saved before the grid: equipment rows with morning / midday / evening. */
function LegacyTable({ entries }) {
  const th = { border: "1px solid #1f3b70", padding: "6px 4px", background: "#f5f8ff", fontWeight: 700, textAlign: "center" };
  const td = { border: "1px solid #1f3b70", padding: "6px 4px", textAlign: "center" };
  return (
    <>
      <div style={{ marginBottom: 6, fontSize: 12, color: "#64748b", fontWeight: 700 }}>Saved in the previous layout (morning / midday / evening).</div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <thead>
          <tr>
            <th style={th} rowSpan={2}>Equipment</th>
            <th style={th} rowSpan={2}>Type</th>
            {LEGACY_READINGS.map((r) => <th key={r.key} style={th} colSpan={2}>{r.label}</th>)}
            <th style={th} rowSpan={2}>Corrective Action</th>
          </tr>
          <tr>{LEGACY_READINGS.map((r) => <React.Fragment key={r.key}><th style={th}>Time</th><th style={th}>°C</th></React.Fragment>)}</tr>
        </thead>
        <tbody>
          {entries.length === 0 && <tr><td style={td} colSpan={9}>No readings.</td></tr>}
          {entries.map((e, i) => (
            <tr key={i}>
              <td style={{ ...td, fontWeight: 700 }}>{e.equipment || "—"}</td>
              <td style={td}>{e.unitType || ""}</td>
              {LEGACY_READINGS.map((r) => (
                <React.Fragment key={r.key}>
                  <td style={td}>{e[`${r.key}_time`] || ""}</td>
                  <td style={td}>{e[`${r.key}_temp`] || ""}</td>
                </React.Fragment>
              ))}
              <td style={td}>{e.correctiveAction || ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
