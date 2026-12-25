// src/pages/monitor/branches/pos10/POS10PersonalHygieneView.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import SignatureName from "../../../shared/SignatureName";
import {
  getId,
  btn,
  toISODate,
  GlassShell,
  DateTreeSidebar,
  SidebarLayout,
  EmptyState,
} from "./pos10ViewKit";
import { listReportDates, listReports, getReportById, getReportRowByDate, reportDateOf, payloadOf } from "../_shared/reportApi";
import { canDelete } from "../../../../utils/perms";
import { notify } from '../../../../utils/notify';
import { useReportFormRef } from "../_shared/reportRules";

const API_BASE =
  process.env.REACT_APP_API_URL || "https://inspection-server-4nvj.onrender.com";

const TYPE = "pos10_personal_hygiene";

/* ✅ أعمدة النظافة فقط (مثل الإدخال) */
const HYGIENE_COLUMNS = [
  "Nails",
  "Hair",
  "Not wearing Jewelry",
  "Wearing Clean Cloth/Hair Net/Hand Glove/Face masks/Shoe",
];


export default function POS10PersonalHygieneView() {
  const FORM_NO = useReportFormRef("pos10_personal_hygiene", "FS-QM/REC/PH");
  // `reports` holds lightweight index rows (id + reportDate, no payload); the
  // full record for the open date is fetched on demand into `selectedReport`.
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const reportRef = useRef();
  const fileInputRef = useRef(null);

  // 🔐 مطالبة كلمة السر (9999)
  const askPass = (label = "") =>
    (window.prompt(`${label}\nEnter password:`) || "") === "9999";

  useEffect(() => {
    fetchReports();
  }, []);

  // helper: تاريخ آمن من reportDate ثم fallback على created_at
  const getReportDate = (r) => {
    const d1 = new Date(r?.payload?.reportDate);
    if (!isNaN(d1)) return d1;
    const d3 = new Date(r?.reportDate);
    if (!isNaN(d3)) return d3;
    const d2 = new Date(r?.created_at);
    return isNaN(d2) ? new Date(0) : d2;
  };

  const fetchReports = async () => {
    setLoading(true);
    try {
      // Lightweight index only (dates + ids); the record loads on click.
      const rows = await listReportDates(TYPE);
      rows.sort((a, b) => getReportDate(b) - getReportDate(a)); // newest first
      setReports(rows);
      setSelectedReport(null); // nothing open until the user picks a date
    } catch (err) {
      console.error(err);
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
      if (!full) full = await getReportRowByDate(TYPE, reportDateOf(row));
      setSelectedReport(full);
    } finally {
      setLoadingReport(false);
    }
  };

  const payload = selectedReport?.payload || {};
  const branchLabel = payload?.branchLabel || "POS 10 — Abu Dhabi Butchery";
  const reportDate = payload?.reportDate || payload?.date || "—";

  // ✅ لو التقارير القديمة كانت تستخدم checkedBy/verifiedBy
  const checkedBySupervisor =
    payload?.checkedBySupervisor || payload?.checkedBy || "—";
  const verifiedByQA = payload?.verifiedByQA || payload?.verifiedBy || "—";

  const noteChecked =
    payload?.checkedByNote ||
    "Checked By was conducted by the branch supervisor who holds a valid PIC certificate.";
  const noteElectronic =
    payload?.electronicApprovalNote ||
    "This report is electronically approved; no signature is required.";

  const entries = Array.isArray(payload?.entries) ? payload.entries : [];

  // تصدير PDF + عنوان
  const handleExportPDF = async () => {
    if (!reportRef.current) return;

    // تحميل ديناميكي — يخفّف حجم الصفحة عند الفتح
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import("../../../../utils/html2canvasPlain"),
      import("jspdf"),
    ]);

    // إخفاء أزرار الأكشن أثناء التصوير
    const actions = reportRef.current.querySelector(".action-bar");
    const prev = actions?.style.display;
    if (actions) actions.style.display = "none";

    const canvas = await html2canvas(reportRef.current, {
      scale: 2,
      windowWidth: reportRef.current.scrollWidth,
      windowHeight: reportRef.current.scrollHeight,
    });
    const imgData = canvas.toDataURL("image/png");

    const pdf = new jsPDF("l", "pt", "a4"); // Landscape
    const pageWidth = pdf.internal.pageSize.getWidth();
    const margin = 20;

    pdf.setFontSize(18);
    pdf.setFont("helvetica", "bold");
    pdf.text(`AL MAWASHI — ${branchLabel}`, pageWidth / 2, 30, { align: "center" });

    const imgWidth = pageWidth - margin * 2;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    pdf.addImage(imgData, "PNG", margin, 50, imgWidth, imgHeight);

    pdf.save(`POS10_Personal_Hygiene_${reportDate}.pdf`);

    if (actions) actions.style.display = prev || "flex";
  };

  // 📌 حذف التقرير (يتطلب كلمة سر 9999 + تأكيد)
  const handleDelete = async (report) => {
    if (!askPass("Delete confirmation")) {
      notify("❌ Wrong password");
      return;
    }
    if (!window.confirm("Are you sure you want to delete this report?")) return;

    const rid = getId(report);
    if (!rid) return notify("⚠️ Missing report ID.");
    try {
      const res = await fetch(
        `${API_BASE}/api/reports/${encodeURIComponent(rid)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete");
      notify("✅ Report deleted successfully.");
      fetchReports();
    } catch (err) {
      console.error(err);
      notify("⚠️ Failed to delete report.");
    }
  };

  // ===== Export JSON (كل تقارير POS 10 فقط) =====
  const handleExportJSON = async () => {
    try {
      const rows = await listReports(TYPE);
      const payloads = rows.map((r) => payloadOf(r));
      const bundle = {
        type: TYPE,
        branch: "POS 10",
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
      a.download = `POS10_Personal_Hygiene_ALL_${ts}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      notify("❌ Failed to export JSON.");
    }
  };

  // ===== Import JSON (رفع وإنشاء سجلات على السيرفر) =====
  const triggerImport = () => fileInputRef.current?.click();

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
        notify("⚠️ ملف JSON لا يحتوي عناصر قابلة للاستيراد.");
        return;
      }

      let ok = 0, fail = 0;
      for (const item of itemsRaw) {
        const payload = item?.payload ?? item;
        if (!payload || typeof payload !== "object") {
          fail++;
          continue;
        }

        try {
          const res = await fetch(`${API_BASE}/api/reports`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              reporter: "pos10",
              type: TYPE,
              payload,
            }),
          });
          if (res.ok) ok++;
          else fail++;
        } catch {
          fail++;
        }
      }

      notify(`✅ Imported: ${ok} ${fail ? `| ❌ Failed: ${fail}` : ""}`);
      await fetchReports();
    } catch (err) {
      console.error(err);
      notify("❌ Invalid JSON file.");
    } finally {
      setLoading(false);
      if (e?.target) e.target.value = "";
    }
  };

  // عناصر شجرة التاريخ الموحّدة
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

  return (
    <GlassShell
      icon="🧑‍🔬"
      title="Personal Hygiene — View (POS 10)"
      actions={
        <>
          <button onClick={handleExportPDF} disabled={!selectedReport} style={btn("#27ae60")}>
            ⬇ Export PDF
          </button>

          <button onClick={handleExportJSON} style={btn("#16a085")}>
            ⬇ Export JSON
          </button>

          <button onClick={triggerImport} style={btn("#f39c12")}>
            ⬆ Import JSON
          </button>

          {canDelete("daily") && (
            <button onClick={() => handleDelete(selectedReport)} disabled={!selectedReport} style={btn("#c0392b")} data-delete-action="true">
              🗑 Delete
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: "none" }}
            onChange={handleImportJSON}
          />
        </>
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
              {/* Header info */}
              <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "0.75rem" }}>
                <tbody>
                  <tr>
                    <td style={tdHeader}>
                      <strong>Document Title:</strong> Personal Hygiene Check List
                    </td>
                    <td style={tdHeader}>
                      <strong>Document No:</strong> {FORM_NO}
                    </td>
                  </tr>
                  <tr>
                    <td style={tdHeader}>
                      <strong>Issue Date:</strong> 05/02/2020
                    </td>
                    <td style={tdHeader}>
                      <strong>Revision No:</strong> 0
                    </td>
                  </tr>
                  <tr>
                    <td style={tdHeader}>
                      <strong>Area:</strong> QA &nbsp;&nbsp; <span style={{ fontWeight: 800 }}>{branchLabel}</span>
                    </td>
                    <td style={tdHeader}>
                      <strong>Date:</strong> {reportDate}
                    </td>
                  </tr>
                  <tr>
                    <td style={tdHeader}>
                      <strong>Controlling Officer:</strong> Quality Controller
                    </td>
                    <td style={tdHeader}>
                      <strong>Approved By:</strong> Hussam.O.Sarhan
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Title */}
              <h3
                style={{
                  textAlign: "center",
                  background: "#e5e7eb",
                  padding: "6px",
                  marginBottom: "0.5rem",
                }}
              >
                {branchLabel}
                <br />
                PERSONAL HYGIENE CHECKLIST
              </h3>

              {/* ✅ ملاحظات (مهمة) */}
              <div
                style={{
                  marginBottom: "10px",
                  padding: "10px",
                  borderRadius: 10,
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  fontWeight: 700,
                  color: "#0f172a",
                  display: "grid",
                  gap: 6,
                }}
              >
                <div>Note: {noteChecked}</div>
                <div>Note: Verified by must be QA (independent).</div>
                <div style={{ color: "#065f46" }}>✅ {noteElectronic}</div>
              </div>

              {/* Table */}
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  tableLayout: "fixed",
                }}
              >
                <thead>
                  <tr style={{ background: "#2980b9", color: "#fff" }}>
                    <th style={{ ...thStyle, width: "50px" }}>S.No</th>
                    <th style={{ ...thStyle, width: "160px" }}>Employee Name</th>

                    {HYGIENE_COLUMNS.map((col, i) => (
                      <th key={i} style={{ ...thStyle, width: "120px" }}>
                        {col}
                      </th>
                    ))}

                    <th style={{ ...thStyle, width: "150px" }}>
                      Fit for Food Handling?
                      <br />
                      (Yes/No)
                    </th>
                    <th style={{ ...thStyle, width: "140px" }}>
                      If No: Communicable disease
                      <br />
                      (Yes/No)
                    </th>
                    <th style={{ ...thStyle, width: "140px" }}>
                      If No: Open wound
                      <br />
                      (Yes/No)
                    </th>
                    <th style={{ ...thStyle, width: "170px" }}>If No: Other</th>

                    <th style={{ ...thStyle, width: "260px" }}>
                      Remarks and Corrective Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry, i) => (
                    <tr key={i}>
                      <td style={tdStyle}>{i + 1}</td>
                      <td style={tdStyle}>{entry?.name || "—"}</td>

                      {HYGIENE_COLUMNS.map((col, cIndex) => (
                        <td key={cIndex} style={tdStyle}>
                          {entry?.[col] || "—"}
                        </td>
                      ))}

                      <td style={tdStyle}>{entry?.fitForFoodHandling || "—"}</td>
                      <td style={tdStyle}>{entry?.reasonCommunicableDisease || "—"}</td>
                      <td style={tdStyle}>{entry?.reasonOpenWound || "—"}</td>
                      <td style={tdStyle}>{entry?.reasonOther || "—"}</td>

                      <td style={tdStyle}>{entry?.remarks || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Remarks footer */}
              <div style={{ marginTop: "1rem", fontWeight: "600" }}>
                REMARKS / CORRECTIVE ACTIONS:
              </div>

              {/* Checked / Verified */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginTop: "1rem",
                  fontWeight: 700,
                  gap: "1rem",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  Checked By (Branch Supervisor - PIC):{" "}
                  <SignatureName name={checkedBySupervisor === "—" ? "" : checkedBySupervisor} underline={false} inline />
                </div>
                <div>
                  Verified by (QA):{" "}
                  <SignatureName name={verifiedByQA === "—" ? "" : verifiedByQA} underline={false} inline />
                </div>
              </div>

              {/* ✅ سطر اعتماد إلكتروني آخر تحت التقرير */}
              <div
                style={{
                  marginTop: "10px",
                  textAlign: "center",
                  fontWeight: 900,
                  color: "#065f46",
                  borderTop: "1px dashed #94a3b8",
                  paddingTop: "8px",
                }}
              >
                ✅ This report is electronically approved; no signature is required.
              </div>
            </div>
        )}
      </SidebarLayout>
    </GlassShell>
  );
}

const thStyle = {
  padding: "6px",
  border: "1px solid #ccc",
  textAlign: "center",
  fontSize: "0.95rem",
};
const tdStyle = {
  padding: "6px",
  border: "1px solid #ccc",
  textAlign: "center",
  fontSize: "0.95rem",
};
const tdHeader = {
  border: "1px solid #ccc",
  padding: "5px 7px",
  fontSize: "0.95rem",
};
