// src/pages/monitor/branches/pos10/POS10TemperatureView.jsx
import React, { useEffect, useState, useRef, useMemo } from "react";
import SignatureName from "../../../shared/SignatureName";
import { isOffSlot, isOut } from "../_shared/coolerStatus/coolerStatusCore";
import useCoolerStatus from "../_shared/coolerStatus/useCoolerStatus";
import TemperatureMatchingReport from "../_shared/TemperatureMatchingReport";
import {
  getId,
  btn,
  toISODate,
  GlassShell,
  DateTreeSidebar,
  SidebarLayout,
  EmptyState,
} from "./pos10ViewKit";
import { listReportDates, getReportById, getReportRowByDate, reportDateOf } from "../_shared/reportApi";
import { canDelete } from "../../../../utils/perms";
import { notify } from '../../../../utils/notify';
import { useReportFormRef } from "../_shared/reportRules";

const API_BASE =
  process.env.REACT_APP_API_URL || "https://inspection-server-4nvj.onrender.com";

// Same times as the input
const times = [
  "8:00 AM",
  "11:00 AM",
  "2:00 PM",
  "5:00 PM",
  "8:00 PM",
  "10:00 PM",
  "Corrective Action",
];
const gridTimes = times.filter((t) => t !== "Corrective Action");

// Is the row a freezer?
const isFreezer = (name = "") => /^freezer/i.test(String(name).trim());

// KPI helper (coolers only, 0–5°C)
function calculateKPI(coolers = []) {
  const all = [];
  let out = 0;
  for (const c of coolers) {
    if (isFreezer(c.name)) continue;
    for (const [key, v] of Object.entries(c.temps || {})) {
      if (key === "Corrective Action" || isOffSlot(c, key)) continue;
      const n = Number(v);
      if (v !== "" && !isNaN(n)) {
        all.push(n);
        if (isOut(c, n, { min: 0, max: 5 })) out++;
      }
    }
  }
  const avg = all.length ? (all.reduce((a, b) => a + b, 0) / all.length).toFixed(2) : "—";
  const min = all.length ? Math.min(...all) : "—";
  const max = all.length ? Math.max(...all) : "—";
  return { avg, min, max, out };
}

export default function POS10TemperatureView() {
  const FORM_NO = useReportFormRef("pos10_temperature", "FS-QM/REC/TMP");
  // `reports` holds lightweight index rows (id + reportDate, no payload); the
  // full record for the open date is fetched on demand into `selectedReport`.
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const reportRef = useRef();

  // 🔐 Password prompt (9999)
  const askPass = (label = "") =>
    (window.prompt(`${label}\nEnter password:`) || "") === "9999";

  // Pick the correct date field: payload.date (from input) or created_at
  const getReportDate = (r) => {
    const d =
      (r?.payload?.date && new Date(r.payload.date)) ||
      (r?.payload?.reportDate && new Date(r.payload.reportDate)) ||
      (r?.reportDate && new Date(r.reportDate)) ||
      (r?.created_at && new Date(r.created_at)) ||
      new Date(NaN);
    return d;
  };

  useEffect(() => {
    fetchReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchReports = async () => {
    setLoading(true);
    try {
      // Lightweight index only (dates + ids); the record loads on click.
      const rows = await listReportDates("pos10_temperature");
      rows.sort((a, b) => getReportDate(b) - getReportDate(a)); // newest -> oldest
      setReports(rows);
      setSelectedReport(null); // nothing open until the user picks a date
    } catch (e) {
      console.error(e);
      notify("⚠️ Failed to fetch data.");
    } finally {
      setLoading(false);
    }
  };

  // Pull one full record (by id, falling back to a date-targeted read).
  const openRow = async (row) => {
    setLoadingReport(true);
    try {
      const id = getId(row);
      let full = id ? await getReportById(id) : null;
      if (!full) full = await getReportRowByDate("pos10_temperature", reportDateOf(row));
      setSelectedReport(full);
    } finally {
      setLoadingReport(false);
    }
  };

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    // Dynamic import — lightens the page on open
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import("../../../../utils/html2canvasPlain"),
      import("jspdf"),
    ]);
    const canvas = await html2canvas(reportRef.current, {
      scale: 2,
      windowWidth: reportRef.current.scrollWidth,
      windowHeight: reportRef.current.scrollHeight,
    });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("l", "pt", "a4");
    const pageWidth = pdf.internal.pageSize.getWidth();
    pdf.setFontSize(18);
    pdf.setFont("helvetica", "bold");
    pdf.text("AL MAWASHI — POS 10 Temperature Record", pageWidth / 2, 30, { align: "center" });
    const imgWidth = pageWidth - 40;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    pdf.addImage(imgData, "PNG", 20, 50, imgWidth, imgHeight);
    const fileDate =
      selectedReport?.payload?.date ||
      selectedReport?.payload?.reportDate ||
      getReportDate(selectedReport)?.toISOString()?.slice(0, 10) ||
      "report";
    pdf.save(`POS10_Temperature_${fileDate}.pdf`);
  };

  // 📌 Delete report (requires password 9999 + confirm)
  const handleDelete = async (report) => {
    if (!askPass("Delete confirmation")) {
      notify("❌ Wrong password");
      return;
    }
    if (!window.confirm("Are you sure you want to delete this report?")) return;

    const rid = getId(report);
    if (!rid) return notify("⚠️ Missing report ID.");
    try {
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      notify("✅ Report deleted successfully.");
      await fetchReports();
    } catch (e) {
      console.error(e);
      notify("❌ Failed to delete report.");
    }
  };

  // -------- Unified date-tree items --------
  const treeItems = useMemo(
    () =>
      reports.map((r, i) => {
        const d = getReportDate(r);
        const iso = toISODate(d);
        return {
          key: getId(r) || `${iso}-${i}`,
          dateISO: iso,
          label: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`,
          data: r,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reports]
  );

  // The units' status as the log has it now: one may have been paused after the save.
  const { onRecord } = useCoolerStatus("pos10_temperature");
  const coolers = useMemo(() => onRecord(selectedReport?.payload, gridTimes)?.coolers || [], [onRecord, selectedReport]);
  const kpi = useMemo(() => calculateKPI(coolers), [coolers]);

  return (
    <GlassShell
      icon="🌡️"
      title="Temperature Log — View (POS 10)"
      actions={
        selectedReport && (
          <>
            <button onClick={handleExportPDF} style={btn("#27ae60")}>⬇ Export PDF</button>
            {canDelete("daily") && (
              <button onClick={() => handleDelete(selectedReport)} style={btn("#c0392b")} data-delete-action="true">
                🗑 Delete
              </button>
            )}
          </>
        )
      }
    >
      <SidebarLayout
        sidebarWidth={300}
        sidebar={
          <DateTreeSidebar
            title="🗓️ Saved Reports"
            items={treeItems}
            activeKey={getId(selectedReport)}
            onPick={(it) => openRow(it.data)}
            loading={loading}
            emptyText="❌ No reports"
          />
        }
      >
        {loadingReport ? (
          <EmptyState text="⏳ Loading…" />
        ) : !selectedReport ? (
          <EmptyState text="📅 Pick a date from the list to open its report." />
        ) : (
          <div ref={reportRef}>
            {/* Header */}
            <table style={topTable}>
              <tbody>
                <tr>
                  <td rowSpan={4} style={{ ...tdHeader, width: 120, textAlign: "center" }}>
                    <div style={{ fontWeight: 900, color: "#a00" }}>
                      AL
                      <br />
                      MAWASHI
                    </div>
                  </td>
                  <td style={tdHeader}>
                    <b>Document Title:</b> Temperature Control Record
                  </td>
                  <td style={tdHeader}>
                    <b>Document No:</b> {FORM_NO}
                  </td>
                </tr>
                <tr>
                  <td style={tdHeader}>
                    <b>Issue Date:</b> 05/02/2020
                  </td>
                  <td style={tdHeader}>
                    <b>Revision No:</b> 0
                  </td>
                </tr>
                <tr>
                  <td style={tdHeader}>
                    <b>Area:</b> POS 10
                  </td>
                  <td style={tdHeader}>
                    <b>Issued by:</b> MOHAMAD ABDULLAH
                  </td>
                </tr>
                <tr>
                  <td style={tdHeader}>
                    <b>Controlling Officer:</b> Quality Controller
                  </td>
                  <td style={tdHeader}>
                    <b>Approved by:</b> Hussam O. Sarhan
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={band1}>TRANS EMIRATES LIVESTOCK MEAT TRADING LLC</div>
            <div style={band2}>TEMPERATURE CONTROL CHECKLIST (CCP)</div>

            <div style={{ margin: "8px 0 10px" }}>
              <strong>Date:</strong>{" "}
              {selectedReport?.payload?.date ||
                selectedReport?.payload?.reportDate ||
                getReportDate(selectedReport)?.toISOString()?.slice(0, 10) ||
                "—"}
            </div>

            {/* Temperatures + integrated product matching */}
            <TemperatureMatchingReport
              units={coolers}
              times={gridTimes}
              productVerifications={selectedReport?.payload?.productVerifications || []}
              readOnly
            />

            {/* KPI */}
            <div style={{ marginTop: 12, fontWeight: 700 }}>
              KPI — Avg: {kpi.avg}°C | Min: {kpi.min}°C | Max: {kpi.max}°C | Out-of-range: {kpi.out}{" "}
              <span style={{ color: "#374151" }}>(Coolers only)</span>
            </div>

            <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
              <SignatureName label="Checked By" name={selectedReport?.payload?.checkedBy} align="start" />
              <SignatureName label="Verified By" name={selectedReport?.payload?.verifiedBy} align="end" />
            </div>
          </div>
        )}
      </SidebarLayout>
    </GlassShell>
  );
}

/* ==== Styles ==== */
const topTable = {
  width: "100%",
  borderCollapse: "collapse",
  marginBottom: 8,
  fontSize: "1rem",
  border: "1px solid #9aa4ae",
  background: "#f8fbff",
};
const tdHeader = { border: "1px solid #9aa4ae", padding: "6px 8px", verticalAlign: "middle" };
const band1 = {
  textAlign: "center",
  background: "#bfc7cf",
  fontWeight: 700,
  padding: "6px 4px",
  border: "1px solid #9aa4ae",
  borderTop: "none",
};
const band2 = {
  textAlign: "center",
  background: "#dde3e9",
  fontWeight: 700,
  padding: "6px 4px",
  border: "1px solid #9aa4ae",
  borderTop: "none",
  marginBottom: 8,
};
