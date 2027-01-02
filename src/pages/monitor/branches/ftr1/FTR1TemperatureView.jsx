// src/pages/monitor/branches/ftr1/FTR1TemperatureView.jsx
import React, { useEffect, useState, useRef, useMemo } from "react";
import API_BASE from "../../../../config/api";
import SignatureName from "../../../shared/SignatureName";
import CreatorBadge from "./CreatorBadge";
import useCoolerStatus from "../_shared/coolerStatus/useCoolerStatus";
import TemperatureMatchingReport from "../_shared/TemperatureMatchingReport";
import { GRID_TIMES, makeClassify, calcKPI } from "./ftr1TempUnits";
import {
  getId,
  btn,
  formatDMY,
  GlassShell,
  DateTreeSidebar,
  SidebarLayout,
  EmptyState,
} from "../_shared/branchViewKit";
import { listReportDates, listReports, getReportById, getReportRowByDate, reportDateOf, payloadOf } from "../_shared/reportApi";
import { canDelete } from "../../../../utils/perms";
import { notify } from '../../../../utils/notify';
import { useReportFormRef } from "../_shared/reportRules";

const TYPE = "ftr1_temperature";

/* The units to show. The oldest sheets had a spare ninth row that was never
   used; those rows have no `type`. A real ninth unit carries one. */
const unitsOf = (payload) =>
  (payload?.coolers || [])
    .map((c, idx) => ({ ...c, __idx: idx, __name: String(c?.name || c?.label || `Cooler ${idx + 1}`) }))
    .filter((c) => c.type || (c.__idx !== 8 && c.__name.trim().toLowerCase().replace(/\s+/g, "") !== "cooler9"));

const toDate = (v) => {
  const d = v ? new Date(v) : null;
  return d && !isNaN(d) ? d : null;
};

export default function FTR1TemperatureView() {
  const FORM_NO = useReportFormRef("ftr1_temperature", "FS-QM/REC/TMP");
  // `reports` holds lightweight index rows (id + reportDate, no payload); the
  // full record for the open date is fetched on demand into `selectedReport`.
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);

  const reportRef = useRef();
  const fileInputRef = useRef(null);

  // ===== Fetch (newest first) =====
  async function fetchReports() {
    setLoading(true);
    try {
      // Lightweight index only (dates + ids); the record loads on click.
      const rows = await listReportDates(TYPE);
      rows.sort((a, b) => {
        const da = toDate(reportDateOf(a))?.getTime() || 0;
        const db = toDate(reportDateOf(b))?.getTime() || 0;
        return db - da;
      });
      setReports(rows);
      setSelectedReport(null); // nothing open until the user picks a date
    } catch (err) {
      console.error(err);
      notify("Failed to fetch data from server.");
    } finally {
      setLoading(false);
    }
  }

  // Pull one full record (by id, falling back to a date-targeted read).
  async function openRow(row) {
    setLoadingReport(true);
    try {
      const id = getId(row);
      let full = id ? await getReportById(id) : null;
      if (!full) full = await getReportRowByDate(TYPE, reportDateOf(row));
      setSelectedReport(full);
    } finally {
      setLoadingReport(false);
    }
  }

  useEffect(() => {
    fetchReports();
  }, []);

  // ===== Export PDF =====
  const handleExportPDF = async () => {
    if (!reportRef.current) return;

    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import("../../../../utils/html2canvasPlain"),
      import("jspdf"),
    ]);

    const canvas = await html2canvas(reportRef.current, {
      scale: 4,
      windowWidth: reportRef.current.scrollWidth,
      windowHeight: reportRef.current.scrollHeight,
    });

    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("l", "pt", "a4");
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    let imgWidth = pageWidth - 20;
    let imgHeight = (canvas.height * imgWidth) / canvas.width;
    if (imgHeight > pageHeight - 20) {
      imgHeight = pageHeight - 20;
      imgWidth = (canvas.width * imgHeight) / canvas.height;
    }
    const x = (pageWidth - imgWidth) / 2;
    const y = (pageHeight - imgHeight) / 2;

    pdf.addImage(imgData, "PNG", x, y, imgWidth, imgHeight);
    pdf.save(`FTR1_Temperature_${selectedReport?.payload?.date || "report"}.pdf`);
  };

  // ===== Export XLS (CSV) =====
  const handleExportXLS = () => {
    if (!selectedReport) return;

    const times =
      (selectedReport?.payload?.times || [
        "4:00 AM","6:00 AM","8:00 AM","10:00 AM","12:00 PM","2:00 PM","4:00 PM","6:00 PM","8:00 PM",
      ]).filter((t) => String(t).toLowerCase() !== "corrective action");

    const coolers = unitsOf(selectedReport?.payload);

    const header = ["Cooler", ...times, "Remarks"];
    const rows = [header, ...coolers.map((c) => [
      c.__name,
      ...times.map((t) => c?.temps?.[t] ?? ""),
      c?.remarks ?? "",
    ])];

    const csv = rows
      .map((r) =>
        r
          .map((cell) => {
            const s = String(cell ?? "");
            const needsQuotes = /[",\n;]/.test(s);
            const escaped = s.replace(/"/g, '""');
            return needsQuotes ? `"${escaped}"` : escaped;
          })
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "application/vnd.ms-excel;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const nameDate = selectedReport?.payload?.date || "report";
    a.href = url;
    a.download = `FTR1_Temperature_${nameDate}.xls`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // ===== Delete =====
  const handleDelete = async (report) => {
    const pwd = window.prompt("Enter password to delete this report:");
    if (pwd === null) return;
    if (pwd.trim() !== "9999") {
      notify("Wrong password.");
      return;
    }
    if (!window.confirm("Are you sure you want to delete this report?")) return;

    const rid = getId(report);
    if (!rid) return notify("Missing report ID.");
    try {
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      notify("Report deleted successfully.");
      fetchReports();
    } catch (err) {
      console.error(err);
      notify("Failed to delete report.");
    }
  };

  // ===== Export JSON =====
  const handleExportJSON = async () => {
    try {
      const rows = await listReports(TYPE);
      const payloads = rows.map((r) => payloadOf(r));
      const bundle = {
        type: TYPE,
        exportedAt: new Date().toISOString(),
        count: payloads.length,
        items: payloads,
      };
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const ts = new Date().toISOString().replace(/[:.]/g, "-");
      a.href = url;
      a.download = `FTR1_Temperature_ALL_${ts}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      notify("Failed to export JSON.");
    }
  };

  // ===== Import JSON =====

  const handleImportJSON = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setLoading(true);
      const text = await file.text();
      const json = JSON.parse(text);
      const itemsRaw =
        Array.isArray(json) ? json :
        Array.isArray(json?.items) ? json.items :
        Array.isArray(json?.data) ? json.data : [];
      if (!itemsRaw.length) {
        notify("JSON file has no importable items.");
        return;
      }
      let ok = 0, fail = 0;
      for (const item of itemsRaw) {
        const payload = item?.payload ?? item;
        if (!payload || typeof payload !== "object") { fail++; continue; }
        try {
          const res = await fetch(`${API_BASE}/api/reports`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reporter: "ftr1", type: TYPE, payload }),
          });
          if (res.ok) ok++; else fail++;
        } catch {
          fail++;
        }
      }
      notify(`Imported: ${ok} ${fail ? `| Failed: ${fail}` : ""}`);
      await fetchReports();
    } catch (err) {
      console.error(err);
      notify("Invalid JSON file.");
    } finally {
      setLoading(false);
      if (e?.target) e.target.value = "";
    }
  };

  // ===== Tree items from reports =====
  const treeItems = useMemo(() => {
    return reports.map((r) => {
      const raw = reportDateOf(r) || "";
      const iso = raw ? String(raw).slice(0, 10) : "";
      return {
        key: getId(r) || iso,
        dateISO: iso,
        label: formatDMY(iso) || raw || "No date",
        data: r,
      };
    });
  }, [reports]);

  const activeKey = useMemo(() => getId(selectedReport), [selectedReport]);

  // Times and coolers for selected report
  const times = useMemo(() =>
    (selectedReport?.payload?.times || [
      "4:00 AM","6:00 AM","8:00 AM","10:00 AM","12:00 PM","2:00 PM","4:00 PM","6:00 PM","8:00 PM",
    ]).filter((t) => String(t).toLowerCase() !== "corrective action"),
  [selectedReport]);

  // The units' status as the log has it now: one may have been paused after the save.
  const { onRecord } = useCoolerStatus(TYPE);
  const coolers = useMemo(() => unitsOf(onRecord(selectedReport?.payload)), [onRecord, selectedReport]);

  // Old records carry their own time list; new ones use the sheet's slots.
  const sheetTimes = times.length ? times : GRID_TIMES;
  const classify = useMemo(() => {
    const fn = makeClassify(coolers);
    return (name, i) => fn(name, i);
  }, [coolers]);
  const kpi = useMemo(() => calcKPI(coolers, sheetTimes), [coolers, sheetTimes]);

  return (
    <GlassShell
      icon="🌡️"
      title="Temperature Control — View (FTR1 Mushrif Park)"
      actions={
        <>
          {canDelete("daily") && (
            <button onClick={() => handleDelete(selectedReport)} style={btn("#dc2626")} data-delete-action="true">Delete</button>
          )}
          <button onClick={handleExportPDF} style={btn("#27ae60")}>Export PDF</button>
          <button onClick={handleExportJSON} style={btn("#16a085")}>Export JSON</button>
          <button onClick={handleExportXLS} style={btn("#0ea5e9")}>Export XLS</button>
          <label style={{ ...btn("#059669"), display: "inline-block" }}>
            Import JSON
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJSON}
              style={{ display: "none" }}
            />
          </label>
        </>
      }
    >
      <SidebarLayout
        sidebarWidth={300}
        sidebar={
          <DateTreeSidebar
            items={treeItems}
            activeKey={activeKey}
            onPick={(it) => openRow(it.data)}
            loading={loading}
          />
        }
      >
        {(loading || loadingReport) && <p>Loading...</p>}

        {!loading && !loadingReport && !selectedReport && <EmptyState text="📅 Pick a date from the list to open its report." />}

        {!loadingReport && selectedReport && (
          <div ref={reportRef} style={{ overflowX: "auto" }}>
            {/* Meta badges */}
            <div style={{ marginBottom: 8 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 6 }}>
                <tbody>
                  <tr>
                    <td style={metaCell}><strong>Document Title:</strong> Temperature Control Record</td>
                    <td style={metaCell}><strong>Document No:</strong> {FORM_NO}</td>
                  </tr>
                  <tr>
                    <td style={metaCell}><strong>Issue Date:</strong> 05/02/2020</td>
                    <td style={metaCell}><strong>Revision No:</strong> 0</td>
                  </tr>
                  <tr>
                    <td style={metaCell}><strong>Area:</strong> QA</td>
                    <td style={metaCell}><strong>Issued by:</strong> MOHAMAD ABDULLAH</td>
                  </tr>
                  <tr>
                    <td style={metaCell}><strong>Controlling Officer:</strong> Quality Controller</td>
                    <td style={metaCell}><strong>Approved by:</strong> Hussam O. Sarhan</td>
                  </tr>
                </tbody>
              </table>

              {/* Title strip */}
              <div style={{
                textAlign: "center",
                background: "linear-gradient(90deg,#ede9fe,#e0f2fe,#d1fae5)",
                border: "1px solid #c7d2fe",
                borderRadius: 10,
                padding: "9px 6px",
                fontWeight: 800,
                fontSize: 16,
                color: "#0b1f4d",
                marginBottom: 10,
              }}>
                TEMPERATURE CONTROL CHECKLIST (CCP) — FTR1
              </div>
            </div>

            {/* Rules */}
            <div style={{
              border: "1px solid #c7d2fe",
              background: "rgba(255,255,255,0.6)",
              borderRadius: 10,
              padding: "8px 10px",
              fontSize: "0.92rem",
              marginBottom: 10,
            }}>
              <div><b>Limits:</b> Chillers 0°C to +5°C · Freezers −20°C to −16°C.</div>
              <div>1. If the temp is +5°C or more / Check product temperature - corrective action should be taken.</div>
              <div>2. If the loading area is more than +16°C - corrective action should be taken.</div>
              <div>3. If the preparation area is more than +10°C - corrective action should be taken.</div>
              <div style={{ marginTop: 6 }}>
                <b>Corrective action:</b> Transfer the meat to another cold room and call maintenance department to check and solve the problem.
              </div>
            </div>

            {/* Units (cards) + product matching — same layout as the input sheet */}
            <TemperatureMatchingReport
              units={coolers}
              times={sheetTimes}
              classify={classify}
              productVerifications={selectedReport?.payload?.productVerifications || []}
              readOnly
            />

            {kpi.readings > 0 && (
              <div style={{ marginTop: 10, padding: "8px 12px", background: "#e0f2fe", border: "1px solid #bae6fd", borderRadius: 10, fontWeight: 700, color: "#0c4a6e" }}>
                KPI — Readings: {kpi.readings}/{kpi.total} · Out of range: {kpi.out} · Compliance: {kpi.compliance}% · Min/Max: {kpi.min}°C / {kpi.max}°C
              </div>
            )}

            {/* Signatures */}
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, fontWeight: 700, flexWrap: "wrap", gap: 12 }}>
              {selectedReport?.payload?.createdBy ? <CreatorBadge name={selectedReport?.payload.createdBy} empNo={selectedReport?.payload.createdByEmpNo} /> : null}
              <SignatureName label="Checked By" name={selectedReport?.payload?.checkedBy} align="start" />
              <SignatureName label="Verified By" name={selectedReport?.payload?.verifiedBy} align="end" />
            </div>
          </div>
        )}
      </SidebarLayout>
    </GlassShell>
  );
}

const metaCell = {
  border: "1px solid #d1d5db",
  padding: "7px 10px",
  fontSize: 14,
  lineHeight: 1.4,
};
