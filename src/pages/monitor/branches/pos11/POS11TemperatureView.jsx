// src/pages/monitor/branches/pos11/POS11TemperatureView.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import API_BASE from "../../../../config/api";
import SignatureName from "../../../shared/SignatureName";
import { isChillerName, isOffSlot, isOut } from "../_shared/coolerStatus/coolerStatusCore";
import useCoolerStatus from "../_shared/coolerStatus/useCoolerStatus";
import TemperatureMatchingReport from "../_shared/TemperatureMatchingReport";
import {
  safe,
  getId,
  btn,
  formatDMY,
  toISODate,
  GlassShell,
  DateTreeSidebar,
  SidebarLayout,
  EmptyState,
} from "../_shared/branchViewKit";
import { listReportDates, getReportById, getReportRowByDate, reportDateOf } from "../_shared/reportApi";
import { canDelete } from "../../../../utils/perms";
import { notify } from '../../../../utils/notify';
import { useReportFormRef } from "../_shared/reportRules";

/* ===== Report constants ===== */
const TYPE   = "pos11_temperature";
const BRANCH = "POS 11";
const ADMIN_PIN = "9999";

/* ===== Domain helpers ===== */

function calculateKPI(rows = []) {
  const all = [];
  let out = 0;
  for (const r of rows) {
    if (!isChillerName(r.name)) continue;
    for (const [k, v] of Object.entries(r.temps || {})) {
      if (k === "Corrective Action" || isOffSlot(r, k)) continue;
      const n = Number(v);
      if (v !== "" && !isNaN(n)) {
        all.push(n);
        if (isOut(r, n, { min: 0, max: 5 })) out += 1;
      }
    }
  }
  const avg = all.length
    ? (all.reduce((a, b) => a + b, 0) / all.length).toFixed(2)
    : "—";
  const min = all.length ? Math.min(...all) : "—";
  const max = all.length ? Math.max(...all) : "—";
  return { avg, min, max, out };
}

const getReportDate = (r) => {
  try {
    const p = r?.payload ?? r ?? {};
    const raw = p?.date || p?.reportDate || r?.reportDate || r?.created_at;
    const d = raw ? new Date(raw) : null;
    if (d && !isNaN(d)) return d;
  } catch (err) { console.warn("POS11TemperatureView.jsx: ignored error", err); /* ignore */  }
  return new Date(0);
};

/* ====== Component ====== */
export default function POS11TemperatureView() {
  const FORM_NO = useReportFormRef("pos11_temperature", "FS-QM/REC/TMP");
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [opMsg, setOpMsg] = useState("");
  const printRef = useRef(null);

  /* Fetch all reports */
  useEffect(() => {
    let abort = false;
    async function load() {
      setLoading(true);
      try {
        // Lightweight index only (dates + ids); the record loads on click.
        const arr = await listReportDates(TYPE);
        if (!abort) {
          const sorted = [...arr].sort((a, b) => getReportDate(b) - getReportDate(a));
          setReports(sorted);
          // Nothing opens by default; the user picks a date from the tree.
        }
      } catch {
        if (!abort) setReports([]);
      } finally {
        if (!abort) setLoading(false);
      }
    }
    load();
    return () => { abort = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The full record for the selected id is fetched on demand; the tree itself
  // only carries lightweight index rows.
  const [selectedFull, setSelectedFull] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  useEffect(() => {
    let abort = false;
    if (!selectedId) { setSelectedFull(null); return undefined; }
    (async () => {
      setLoadingReport(true);
      try {
        let full = await getReportById(selectedId);
        if (!full) {
          const row = reports.find((r) => String(getId(r)) === String(selectedId));
          if (row) full = await getReportRowByDate(TYPE, reportDateOf(row));
        }
        if (!abort) setSelectedFull(full);
      } finally {
        if (!abort) setLoadingReport(false);
      }
    })();
    return () => { abort = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, reports]);

  const selected = selectedFull;
  const payload = selected?.payload ?? {};
  const times = (payload?.times || []).filter((t) => t !== "Corrective Action");
  // The units' status as the log has it now: one may have been paused after the save.
  const { onRecord } = useCoolerStatus(TYPE);
  const rows = useMemo(() => onRecord(selected?.payload)?.coolers || [], [onRecord, selected]);
  const kpi = useMemo(() => calculateKPI(rows), [rows]);

  /* Build treeItems from reports */
  const treeItems = useMemo(
    () =>
      reports.map((r) => {
        const id = getId(r);
        const d = getReportDate(r);
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        return { key: id, dateISO: iso, label: formatDMY(iso), data: r };
      }),
    [reports]
  );

  /* PDF export (dynamic) */
  const exportPDF = async () => {
    if (!printRef.current) return;
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import("../../../../utils/html2canvasPlain"),
      import("jspdf"),
    ]);
    const node = printRef.current;
    const canvas = await html2canvas(node, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("l", "pt", "a4");
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const ratio = Math.min(pageW / canvas.width, pageH / canvas.height);
    const w = canvas.width * ratio;
    const h = canvas.height * ratio;
    pdf.addImage(imgData, "PNG", (pageW - w) / 2, 16, w, h);
    pdf.save(`POS11_Temperature_${formatDMY(payload?.date)}.pdf`);
  };

  /* CSV export */
  const csvSafe = (v) => {
    const s = String(v ?? "");
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };

  const exportCSV = () => {
    if (!rows.length) return;
    const headers = ["Cooler/Freezer", ...times, "Remarks"];
    const lines = [headers.join(",")];
    for (const r of rows) {
      const row = [csvSafe(r.name)];
      for (const t of times) row.push(csvSafe(r?.temps?.[t] ?? ""));
      row.push(csvSafe(r?.remarks ?? r?.temps?.["Corrective Action"] ?? ""));
      lines.push(row.join(","));
    }
    const meta = [
      `Document Title:,Temperature Control Record`,
      `Document No:,${FORM_NO}`,
      `Area:,${BRANCH}`,
      `Date:,${formatDMY(payload?.date)}`,
    ].join("\n");
    const csv = meta + "\n\n" + lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `POS11_Temperature_${toISODate(payload?.date ? new Date(payload.date) : new Date()) || "report"}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  /* Delete */
  const handleDelete = async () => {
    if (!selectedId) return;
    const pin = window.prompt("Enter PIN to delete:");
    if (pin !== ADMIN_PIN) {
      notify("❌ Wrong PIN.");
      return;
    }
    try {
      setOpMsg("⏳ Deleting…");
      const id = selectedId;
      const res = await fetch(
        `${API_BASE}/api/reports/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      setReports((prev) => {
        const rest = prev.filter((r) => getId(r) !== id);
        setSelectedId(rest[0] ? getId(rest[0]) : "");
        return rest;
      });

      setOpMsg("✅ Deleted.");
    } catch {
      setOpMsg("❌ Failed to delete.");
    } finally {
      setTimeout(() => setOpMsg(""), 3000);
    }
  };

  const dateStr = payload?.date ? formatDMY(payload.date) : "—";

  return (
    <GlassShell
      icon="🌡️"
      title="Temperature Records — View (POS 11)"
      actions={
        <>
          <button onClick={exportPDF} style={btn("#0ea5e9")}>
            ⬇️ Export PDF
          </button>
          <button onClick={exportCSV} style={btn("#10b981")}>
            ⬇️ Export Excel (CSV)
          </button>
          {canDelete("daily") && (
            <button onClick={handleDelete} style={btn("#ef4444")} data-delete-action="true">
              🗑️ Delete
            </button>
          )}
        </>
      }
    >
      <SidebarLayout
        sidebarWidth={300}
        sidebar={
          <DateTreeSidebar
            items={treeItems}
            activeKey={selectedId}
            onPick={(it) => setSelectedId(it.key)}
            loading={loading && !reports.length}
          />
        }
      >
        {loading && <p>Loading…</p>}
        {opMsg && (
          <div
            style={{
              marginBottom: 8,
              fontWeight: 700,
              color: opMsg.startsWith("❌") ? "#b91c1c" : "#065f46",
            }}
          >
            {opMsg}
          </div>
        )}
        {loadingReport && <p>⏳ Loading…</p>}
        {!loading && !loadingReport && !selected && <EmptyState />}
        {!loadingReport && selected && (
          <div ref={printRef} style={{ width: "100%", minWidth: 0 }}>
            {/* Glass meta badges */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8, marginBottom: 10, fontSize: 14.5 }}>
              {[["Branch", BRANCH], ["Report Date", dateStr]].map(([k, v]) => (
                <div key={k} style={{
                  background: "linear-gradient(135deg, rgba(237,233,254,0.6), rgba(224,242,254,0.5))",
                  border: "1px solid rgba(139,92,246,0.25)",
                  borderRadius: 10,
                  padding: "7px 12px",
                }}>
                  <strong style={{ color: "#5b21b6" }}>{k}:</strong> {v || "—"}
                </div>
              ))}
            </div>

            {/* Signatures */}
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 10 }}>
              <SignatureName label="Checked By" name={safe(payload?.checkedBy)} align="start" />
              <SignatureName label="Verified By" name={safe(payload?.verifiedBy)} align="end" />
            </div>

            {/* Rules box */}
            <div style={{
              border: "1px solid rgba(139,92,246,0.25)",
              background: "rgba(241,245,249,0.7)",
              padding: "8px 10px",
              fontSize: 14,
              marginBottom: 10,
              borderRadius: 10,
            }}>
              <div>1. If the cooler temp is +5°C or more – corrective action should be taken.</div>
              <div>2. If the loading area is more than +16°C – corrective action should be taken.</div>
              <div>3. If the preparation area is more than +10°C – corrective action should be taken.</div>
              <div style={{ marginTop: 6 }}><b>Note (Freezers):</b> acceptable range -25°C to -12°C.</div>
              <div style={{ marginTop: 6 }}>
                <b>Corrective action:</b> Transfer the meat to another cold room and call maintenance department to check and solve the problem.
              </div>
            </div>

            {/* Temperatures + integrated product matching */}
            <TemperatureMatchingReport
              units={rows}
              times={times}
              productVerifications={payload?.productVerifications || []}
              readOnly
            />

            {/* KPI */}
            <div style={{ marginTop: 10, fontWeight: 800, fontSize: 14 }}>
              KPI — Avg: {kpi.avg}°C | Min: {kpi.min}°C | Max: {kpi.max}°C | Out-of-range: {kpi.out}
              <span style={{ marginInlineStart: 10, fontWeight: 600, color: "#374151" }}>
                (Chillers/Coolers only)
              </span>
            </div>
          </div>
        )}
      </SidebarLayout>
    </GlassShell>
  );
}
