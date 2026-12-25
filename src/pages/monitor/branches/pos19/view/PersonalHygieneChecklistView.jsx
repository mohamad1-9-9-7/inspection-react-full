// src/pages/monitor/branches/pos19/view/PersonalHygieneChecklistView.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import kitchenLogo from "../../../../../assets/almawashi-logo.jpg";
import html2canvas from "../../../../../utils/html2canvasPlain";
import jsPDF from "jspdf";
import ReportHeader from "../_shared/AlMawashiHeader";
import API_BASE from "../../../../../config/api";
import { listReportDates, getReportByDate, invalidateReportDates } from "../_shared/reportsApi";
import SignatureName from "../../../../shared/SignatureName";
import { canEdit, canDelete } from "../../../../../utils/perms";
import { colorBtn } from "../_shared/viewUi";
import { DateTreeSidebar } from "../../_shared/branchViewKit";
import { notify } from '../../../../../utils/notify';
import { useRecordFormRef } from "../../_shared/reportRules";



const TYPE = "pos19_personal_hygiene";
const BRANCH = "POS 19";

const COLS = [
  { key: "cleanUniform", label: "Clean\nUniform" },
  { key: "cleanShoes", label: "Clean\nShoes" },
  { key: "handwashGloves", label: "Hand washing and\nwearing disposable\ngloves when handling\nhigh risk food" },
  { key: "hairCovered", label: "Hair is short\nand clean\ncovered" },
  { key: "fingernails", label: "Fingernail\nis clean\nand short" },
  { key: "mustacheShaved", label: "Mustache/\nbeard properly\nshaved" },
  { key: "noJewelry", label: "No\nJewelry" },
  { key: "noIllness", label: "No Illness,\nNo Septic\nCuts, No Skin\nInfection" },
];

// helpers
const btn = (bg) => colorBtn(bg);
const safe = (v) => v ?? "";
const getId = (r) => r?.id || r?._id || r?.payload?.id || r?.payload?._id;
const formatDMY = (iso) => {
  if (!iso) return iso;
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

// — شعار كـ DataURL للـ PDF
function loadImageDataURL(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        resolve(c.toDataURL("image/png"));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export default function PersonalHygieneChecklistView() {
  const fileInputRef = useRef(null);
  const reportRef = useRef(null); // PDF snapshot only

  const todayDubai = useMemo(() => {
    try {
      return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
    } catch {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
    }
  }, []);

  // state
  const [date, setDate] = useState(todayDubai);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [record, setRecord] = useState(null);
  const FORM_NO = useRecordFormRef("pos19_personal_hygiene", record?.payload, "FS-HACCP/POS19/HYG/05");
  const [allDates, setAllDates] = useState([]);
  const [editing, setEditing] = useState(false);
  const [editEntries, setEditEntries] = useState([]);

  // accordion states

  // table styles
  const gridStyle = useMemo(
    () => ({ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontSize: 12 }),
    []
  );
  const thCell = {
    border: "1px solid #1f3b70",
    padding: "6px 4px",
    textAlign: "center",
    whiteSpace: "pre-line",
    fontWeight: 700,
    background: "#f5f8ff",
    color: "#0b1f4d",
  };
  const tdCell = {
    border: "1px solid #1f3b70",
    padding: "6px 4px",
    textAlign: "center",
    verticalAlign: "middle",
  };

  // <colgroup>
  const colDefs = useMemo(
    () => [
      <col key="name" style={{ width: 170 }} />,
      ...COLS.map((_, i) => <col key={`c${i}`} style={{ width: 110 }} />),
      <col key="action" style={{ width: 190 }} />,
    ],
    []
  );

  // fetch helpers
  async function fetchAllDates() {
    try {
      const uniq = await listReportDates(TYPE);
      setAllDates(uniq);

      // Tree stays collapsed by default.
      if (!uniq.includes(date) && uniq.length) setDate(uniq[0]);
    } catch (e) {
      console.warn("Failed to fetch dates", e);
    }
  }

  async function fetchRecord(d = date) {
    setLoading(true);
    setErr("");
    setRecord(null);
    try {
      const match = await getReportByDate(TYPE, d);

      setRecord(match);
      setEditing(false);
      setEditEntries(
        match?.payload?.entries ? JSON.parse(JSON.stringify(match.payload.entries)) : []
      );
    } catch (e) {
      console.error(e);
      setErr("Failed to fetch data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAllDates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (date) fetchRecord(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  // DELETE by id
  async function handleDelete() {
    if (!record) return;
    if (!window.confirm("Are you sure you want to delete this report?")) return;

    const rid = getId(record);
    if (!rid) return notify("⚠️ Missing record id.");

    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      notify("✅ Deleted");
      invalidateReportDates(TYPE); await fetchAllDates();
      const next = allDates.find((d) => d !== record?.payload?.reportDate) || todayDubai;
      setDate(next);
    } catch (e) {
      console.error(e);
      notify("❌ Delete failed.");
    } finally {
      setLoading(false);
    }
  }

  // toggle edit
  function toggleEdit() {
    if (editing) {
      setEditing(false);
      setEditEntries(record?.payload?.entries || []);
      return;
    }

    setEditEntries(
      record?.payload?.entries ? JSON.parse(JSON.stringify(record.payload.entries)) : []
    );
    setEditing(true);
  }

  // save edit (PUT by id; POST only when the record has no id)
  async function saveEdit() {
    if (!record) return;

    const rid = getId(record);
    const payload = {
      ...(record?.payload || {}),
      branch: BRANCH,
      reportDate: record?.payload?.reportDate,
      entries: editEntries,
      savedAt: Date.now(),
    };

    try {
      setLoading(true);

      // No POST fallback: reportDate is already taken by this very record, so a
      // POST would only bounce off the unique index as a 409.
      const saveRes = await fetch(
        rid ? `${API_BASE}/api/reports/${encodeURIComponent(rid)}` : `${API_BASE}/api/reports`,
        {
          method: rid ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reporter: "pos19", type: TYPE, payload }),
        }
      );
      if (!saveRes.ok) throw new Error(`HTTP ${saveRes.status}`);

      notify("✅ Changes saved");
      setEditing(false);
      await fetchRecord(payload.reportDate);
      invalidateReportDates(TYPE); await fetchAllDates();
    } catch (e) {
      console.error(e);
      notify("❌ Saving failed.\n" + String(e?.message || e));
    } finally {
      setLoading(false);
    }
  }

  // ===== Export / Import =====

  // ✅ Export JSON
  function exportJSON() {
    if (!record) return;
    const out = { type: TYPE, payload: record.payload };
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `AlWarqaKitchen_PersonalHygiene_${record?.payload?.reportDate || date}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ✅ Export XLSX (كل المعلومات + الجدول كله)
  // ✅ Export XLSX with fixed design (styled like your screenshot)
async function exportXLSX() {
  try {
    const ExcelJS = (await import("exceljs")).default;

    // بيانات التقرير
    const p = record?.payload || {};
    const entries = Array.isArray(p.entries) ? p.entries : [];
    const reportDate = p.reportDate || date;

    // ترويسة الأعمدة (مثل القالب)
    const tableHeader = [
      "Date",
      "Staff Name",
      ...COLS.map((c) => c.label.replace(/\n/g, " ")),
      "Corrective Action",
    ];

    // نحضّر الـ workbook / worksheet
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Personal Hygiene Checklist", {
      views: [{ showGridLines: false }],
      pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
    });

    // ألوان وخطوط
    const BLUE = "1F3B70";
    const SKY  = "E9F0FF";
    const HEAD = "F5F8FF";
    const BLACK = "000000";

    const thinBorder = {
      top: { style: "thin", color: { argb: BLUE } },
      left: { style: "thin", color: { argb: BLUE } },
      bottom:{ style: "thin", color: { argb: BLUE } },
      right: { style: "thin", color: { argb: BLUE } },
    };

    // عرض الأعمدة
    ws.columns = [
      { width: 13 },   // Date
      { width: 18 },   // Staff Name
      ...COLS.map(() => ({ width: 17 })),
      { width: 20 },   // Corrective Action
    ];

    // ====== الصفوف العلوية: الشعار + عنوان + معلومات النموذج ======
    // الشعار يسار الأعلى
    const logoDataUrl = await loadImageDataURL(kitchenLogo); // موجودة عندك مسبقًا
    let logoId = null;
    if (logoDataUrl) {
      const base64 = logoDataUrl.split(",")[1]; // ExcelJS يحتاج base64 بدون الـ prefix
      logoId = wb.addImage({ base64, extension: "png" });
      // ضع الشعار في A1:B5 (حسب الشكل)
      ws.addImage(logoId, { tl: { col: 0, row: 0 }, br: { col: 2, row: 5 } });
    }

    // العنوان في الصف 2 عبر C إلى آخر عمود
    const lastCol = tableHeader.length;
    ws.mergeCells(2, 3, 2, lastCol);
    const titleCell = ws.getCell(2, 3);
    titleCell.value = "Al Warqa Kitchen\nPersonal Hygiene Checklist";
    titleCell.alignment = { horizontal: "left", vertical: "middle", wrapText: true };
    titleCell.font = { bold: true, size: 16, color: { argb: BLACK } };

    // مربع معلومات: Form Ref / Section / Classification على اليمين
    // نعمل جدول صغير في الأعمدة الأخيرة (يناسب اللقطة)
    const infoStartCol = lastCol - 4; // أربع أعمدة تقريبًا للمربع
    const infoRows = [
      ["Form Ref. No", ":", record?.payload?.formRef || FORM_NO],
      ["Section",      ":", safe(p.section)],
      ["Classification",":", safe(p.classification || "Official")],
    ];
    infoRows.forEach((arr, i) => {
      const r = 2 + i; // صفوف 2..4
      ws.getCell(r, infoStartCol).value = arr[0];
      ws.getCell(r, infoStartCol+1).value = arr[1];
      ws.getCell(r, infoStartCol+2).value = arr[2];
      [infoStartCol, infoStartCol+1, infoStartCol+2].forEach(c => {
        const cell = ws.getCell(r, c);
        cell.font = { bold: true, size: 11 };
        cell.alignment = { vertical: "middle" };
      });
    });

    // ====== شريط "Good Hygiene Practices" + الأسطورة ======
    // شريط العنوان الممتد
    const bandRow = 6;
    ws.mergeCells(bandRow, 1, bandRow, lastCol);
    const band = ws.getCell(bandRow, 1);
    band.value = "Good Hygiene Practices";
    band.alignment = { horizontal: "center", vertical: "middle" };
    band.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SKY } };
    band.font = { bold: true, color: { argb: BLUE } };
    band.border = thinBorder;

    // الأسطورة أسفل الشريط
    const legendRow = bandRow + 1;
    ws.mergeCells(legendRow, 1, legendRow, lastCol);
    const legend = ws.getCell(legendRow, 1);
    legend.value = "(LEGEND: (√) – For Satisfactory & (✗) – For Needs Improvement)";
    legend.alignment = { horizontal: "center", vertical: "middle" };
    legend.font = { size: 11 };
    legend.border = thinBorder;

    // ====== رأس الجدول (صفوف متعددة مثل القالب) ======
    const headerRow = legendRow + 1; // الصف الذي يحتوي أسماء الأعمدة
    // نكتب العناوين مباشرة (سطر واحد مبسط مع نفس التسميات)
    tableHeader.forEach((txt, i) => {
      const cell = ws.getCell(headerRow, i + 1);
      cell.value = txt;
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.font = { bold: true, color: { argb: BLUE } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEAD } };
      cell.border = thinBorder;
    });

    // ====== بيانات الجدول ======
    let rowIdx = headerRow + 1;
    const makeCell = (r, c, v, align = "center") => {
      const cell = ws.getCell(r, c);
      cell.value = v;
      cell.alignment = { horizontal: align, vertical: "middle", wrapText: true };
      cell.border = thinBorder;
      return cell;
    };

    if (entries.length === 0) {
      tableHeader.forEach((_, cIdx) => makeCell(rowIdx, cIdx + 1, "—"));
      rowIdx++;
    } else {
      entries.forEach((r) => {
        let c = 1;
        makeCell(rowIdx, c++, reportDate);               // Date
        makeCell(rowIdx, c++, safe(r.name), "left");     // Staff Name
        COLS.forEach((col) => {
          const v = safe(r[col.key]);
          const cell = makeCell(rowIdx, c++, v);
          // تلوين √ و ✗
          if (v === "√") cell.font = { bold: true, color: { argb: "166534" } };
          if (v === "✗" || v === "X" || v === "x")
            cell.font = { bold: true, color: { argb: "B91C1C" } };
        });
        makeCell(rowIdx, c++, safe(r.remarks), "left");  // Corrective Action
        rowIdx++;
      });
    }

    // ====== فوتر: Checked / Verified / Rev.Date / Rev.No ======
    rowIdx += 1;
    const footer = [
      ["Checked by:", safe(p.checkedBy)],
      ["Verified by:", safe(p.verifiedBy)],
      ["Rev.Date:", safe(p.revDate)],
      ["Rev.No:",   safe(p.revNo)],
    ];

    // نوزّع عناصر الفوتر على 8 خلايا (عنوان + قيمة) ×4
    let c0 = 1;
    footer.forEach(([label, val]) => {
      const cLabel = ws.getCell(rowIdx, c0);
      cLabel.value = label;
      cLabel.font = { bold: true, color: { argb: BLUE } };
      cLabel.alignment = { horizontal: "center", vertical: "middle" };
      cLabel.border = thinBorder;

      const cVal = ws.getCell(rowIdx, c0 + 1);
      cVal.value = val;
      cVal.alignment = { horizontal: "center", vertical: "middle" };
      cVal.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FDE7D9" } };
      cVal.border = thinBorder;

      c0 += 2;
    });

    // إذا بقيت أعمدة فارغة في الصف نفسه، نمدها بحدود خفيفة
    for (; c0 <= lastCol; c0++) {
      const cell = ws.getCell(rowIdx, c0);
      cell.border = thinBorder;
    }

    // حفظ الملف
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], {
      type:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `AlWarqaKitchen_PersonalHygiene_${reportDate}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (e) {
    console.error(e);
    notify("⚠️ فشل إنشاء ملف XLSX بالقالب. تفعيل ExcelJS مطلوب.\n" + (e?.message || e));
  }
}
    // ✅ Import JSON (POST)

  async function importJSON(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const payload = parsed?.payload || parsed;
      if (!payload?.reportDate) throw new Error("Invalid payload: missing reportDate");
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reporter: "pos19", type: TYPE, payload }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      notify("✅ Imported and saved");
      setDate(payload.reportDate);
      invalidateReportDates(TYPE); await fetchAllDates();
      await fetchRecord(payload.reportDate);
    } catch (e) {
      console.error(e);
      notify("❌ Invalid JSON or save failed");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setLoading(false);
    }
  }

  // ✅ Export ONLY the report area as PDF + header logo
  async function exportPDF() {
    if (!reportRef.current) return;

    const node = reportRef.current;
    const canvas = await html2canvas(node, {
      scale: 2,
      windowWidth: node.scrollWidth,
      windowHeight: node.scrollHeight,
    });
    const logoDataUrl = await loadImageDataURL(kitchenLogo);

    const pdf = new jsPDF("l", "pt", "a4");
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 20;
    const headerH = 60;

    // header
    pdf.setFillColor(247, 249, 252);
    pdf.rect(0, 0, pageW, headerH, "F");
    if (logoDataUrl) {
      const logoW = 110;
      const logoH = 110 * 0.5 * 0.9;
      pdf.addImage(logoDataUrl, "PNG", margin, 8, logoW, logoH);
    }
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(16);
    pdf.text(
      `Al Warqa Kitchen | Personal Hygiene Checklist (${record?.payload?.reportDate || date})`,
      pageW / 2,
      28,
      { align: "center" }
    );

    const usableW = pageW - margin * 2;
    const availableH = pageH - (headerH + 10) - margin;

    // slice tall image to multiple pages
    const ratio = usableW / canvas.width;
    const totalHpx = canvas.height;
    let ypx = 0;

    while (ypx < totalHpx) {
      const sliceHpx = Math.min(totalHpx - ypx, availableH / ratio);

      const partCanvas = document.createElement("canvas");
      partCanvas.width = canvas.width;
      partCanvas.height = sliceHpx;
      const ctx = partCanvas.getContext("2d");
      ctx.drawImage(canvas, 0, ypx, canvas.width, sliceHpx, 0, 0, canvas.width, sliceHpx);
      const partData = partCanvas.toDataURL("image/png");

      const partHpt = sliceHpx * ratio;
      pdf.addImage(partData, "PNG", margin, headerH + 10, usableW, partHpt);

      ypx += sliceHpx;
      if (ypx < totalHpx) {
        pdf.addPage("a4", "l");
        // header for next page
        pdf.setFillColor(247, 249, 252);
        pdf.rect(0, 0, pageW, headerH, "F");
        if (logoDataUrl) {
          const logoW = 110;
          const logoH = 110 * 0.5 * 0.9;
          pdf.addImage(logoDataUrl, "PNG", margin, 8, logoW, logoH);
        }
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(16);
        pdf.text(
          `Al Warqa Kitchen | Personal Hygiene Checklist (${record?.payload?.reportDate || date})`,
          pageW / 2,
          28,
          { align: "center" }
        );
      }
    }

    pdf.save(`AlWarqaKitchen_PersonalHygiene_${record?.payload?.reportDate || date}.pdf`);
  }

  // group dates: Year -> Month -> [iso dates]


  // UI
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #dbe3f4",
        borderRadius: 12,
        padding: 16,
        color: "#0b1f4d",
        direction: "ltr",
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
        <img src={kitchenLogo} alt="Al Mawashi" style={{ width: 56, height: 56, objectFit: "contain" }} />
        <div style={{ fontWeight: 800, fontSize: 18 }}>
          Personal Hygiene Checklist — View (Al Warqa Kitchen)
        </div>

        <div
          style={{ marginInlineStart: "auto", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}
        >
          {/* Admin actions */}
          {canEdit("daily") && (
            <button onClick={toggleEdit} style={btn(editing ? "#6b7280" : "#7c3aed")}>
              {editing ? "Cancel Edit" : "Edit"}
            </button>
          )}
          {editing && (
            <button onClick={saveEdit} style={btn("#10b981")}>Save Changes</button>
          )}
          {canDelete("daily") && (
            <button onClick={handleDelete} style={btn("#dc2626")} data-delete-action="true">Delete</button>
          )}

          {/* Export / Import */}
          <button onClick={exportXLSX} disabled={!record?.payload?.entries?.length} style={btn("#0ea5e9")}>
            Export XLSX
          </button>
          <button onClick={exportJSON} disabled={!record} style={btn("#0284c7")}>
            Export JSON
          </button>
          <button onClick={exportPDF} style={btn("#374151")}>
            Export PDF
          </button>
          <label style={{ ...btn("#059669"), display: "inline-block" }}>
            Import JSON
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={(e) => importJSON(e.target.files?.[0])}
              style={{ display: "none" }}
            />
          </label>
        </div>
      </div>

      {/* Layout: Date tree + content */}
      <div style={{ display: "grid", gridTemplateColumns: "240px minmax(0, 1fr)", gap: 12 }}>
        {/* Date tree (Year -> Month -> Dates) */}
        <DateTreeSidebar
          items={allDates.map((d) => ({ key: d, dateISO: d, label: formatDMY(d) }))}
          activeKey={date}
          onPick={(it) => setDate(it.dateISO)}
          title="📅 Report dates"
          emptyText="No saved reports yet."
          maxHeight={520}
        />

        {/* Report content (wrapped by ref for PDF export) */}
        <div>
          {loading && <p>Loading…</p>}
          {err && <p style={{ color: "#b91c1c" }}>{err}</p>}

          {!loading && !err && !record && (
            <div
              style={{ padding: 12, border: "1px dashed #9ca3af", borderRadius: 8, textAlign: "center" }}
            >
              No report for this date.
            </div>
          )}

          {record && (
            <div ref={reportRef}>
              {/* Info band */}
              <ReportHeader
                title="Personal Hygiene Checklist"
                fields={[
                  { label: "Report Date", value: safe(record.payload?.reportDate) },
                  { label: "Section",     value: safe(record.payload?.section) },
                  { label: "Branch",      value: safe(record.payload?.branch) },
                  { label: "Form Ref",    value: safe(record.payload?.formRef || FORM_NO) },
                ]}
              />

              <div style={{ border: "1px solid #1f3b70", borderBottom: "none" }}>
                <div style={{ ...thCell, background: "#e9f0ff" }}>Good Hygiene Practices</div>
                <div style={{ fontSize: 11, textAlign: "center", padding: "6px 0", color: "#0b1f4d" }}>
                  <strong>(LEGEND: (√) – For Satisfactory & (✗) – For Needs Improvement)</strong>
                </div>
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={gridStyle}>
                  <colgroup>{colDefs}</colgroup>
                  <thead>
                    <tr>
                      <th style={thCell}>Staff Name</th>
                      {COLS.map((c) => (
                        <th key={c.key} style={thCell}>{c.label}</th>
                      ))}
                      <th style={thCell}>Corrective Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!editing ? (
                      record.payload?.entries?.length ? (
                        record.payload.entries.map((r, i) => (
                          <tr key={i}>
                            <td style={tdCell}>{safe(r.name)}</td>
                            {COLS.map((c) => (
                              <td key={c.key} style={tdCell}>{safe(r[c.key])}</td>
                            ))}
                            <td style={tdCell}>{safe(r.remarks)}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td style={{ ...tdCell, textAlign: "center" }} colSpan={COLS.length + 2}>
                            — No data —
                          </td>
                        </tr>
                      )
                    ) : editEntries?.length ? (
                      editEntries.map((r, i) => (
                        <tr key={i}>
                          <td style={tdCell}>
                            <input
                              type="text"
                              value={r.name || ""}
                              onChange={(e) => {
                                const next = [...editEntries];
                                next[i] = { ...next[i], name: e.target.value };
                                setEditEntries(next);
                              }}
                              style={{ width: "100%", border: "1px solid #c7d2fe", borderRadius: 6, padding: "4px 6px" }}
                            />
                          </td>
                          {COLS.map((c) => (
                            <td key={c.key} style={tdCell}>
                              <select
                                value={r[c.key] || ""}
                                onChange={(e) => {
                                  const next = [...editEntries];
                                  next[i] = { ...next[i], [c.key]: e.target.value };
                                  setEditEntries(next);
                                }}
                                style={{ width: "100%", border: "1px solid #c7d2fe", borderRadius: 6, padding: "4px 6px" }}
                                title="√ = Satisfactory, ✗ = Needs Improvement"
                              >
                                <option value=""></option>
                                <option value="√">√</option>
                                <option value="✗">✗</option>
                              </select>
                            </td>
                          ))}
                          <td style={tdCell}>
                            <input
                              type="text"
                              value={r.remarks || ""}
                              onChange={(e) => {
                                const next = [...editEntries];
                                next[i] = { ...next[i], remarks: e.target.value };
                                setEditEntries(next);
                              }}
                              style={{ width: "100%", border: "1px solid #c7d2fe", borderRadius: 6, padding: "4px 6px" }}
                            />
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td style={{ ...tdCell, textAlign: "center" }} colSpan={COLS.length + 2}>
                          — No data —
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer info */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 1fr 1fr",
                  gap: 12,
                  marginTop: 12,
                  fontSize: 12,
                }}
              >
                <div><strong>Checked by:</strong> <SignatureName name={safe(record.payload?.checkedBy)} underline={false} /></div>
                <div><strong>Verified by:</strong> <SignatureName name={safe(record.payload?.verifiedBy)} underline={false} /></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
