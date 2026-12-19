// src/pages/monitor/branches/pos19/view pos 19/ReceivingLogView.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import kitchenLogo from "../../../../../assets/almawashi-logo.jpg";
import { Link } from "react-router-dom";
import { useKitchenLang } from "../_shared/ReportHeader";
import API_BASE from "../../../../../config/api";
import { listReportDates, getReportByDate, invalidateReportDates } from "../_shared/reportsApi";
import SignatureName from "../../../../shared/SignatureName";
import { canEdit, canDelete } from "../../../../../utils/perms";
import { vehicleTempSummary, vehicleTempValue, applyVehicleTemp } from "../../_shared/vehicleTemp";
import RemarkPhotos from "../../_shared/RemarkPhotos";
import { DateTreeSidebar } from "../../_shared/branchViewKit";
import { listReports, payloadOf } from "../../_shared/reportApi";



const TYPE   = "pos19_receiving_log_butchery";
const BRANCH = "POS 19";

const TICK_COLS = [
  { key: "vehicleClean",   label: "Vehicle clean",        short: "Vehicle", labelAr: "نظافة المركبة",      shortAr: "المركبة" },
  { key: "handlerHygiene", label: "Food handler hygiene", short: "Hygiene", labelAr: "نظافة متداول الغذاء", shortAr: "النظافة" },
  { key: "appearanceOK",   label: "Appearance",           short: "Appear",  labelAr: "المظهر",            shortAr: "المظهر" },
  { key: "firmnessOK",     label: "Firmness",             short: "Firm",    labelAr: "القوام",            shortAr: "القوام" },
  { key: "smellOK",        label: "Smell",                short: "Smell",   labelAr: "الرائحة",           shortAr: "الرائحة" },
  { key: "packagingGood",  label: "Packaging good/undamaged/clean/no pests", short: "Pack", labelAr: "التغليف سليم ونظيف وبلا آفات", shortAr: "التغليف" },
];

/* ===== Helpers & styles ===== */
const safe = (v) => (v ?? "");
const getId = (r) => r?.id || r?._id || r?.payload?.id || r?.payload?._id;
const formatDMY = (iso) => {
  if (!iso) return iso;
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

async function loadImageDataURL(src) {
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

function emptyRow() {
  return {
    supplier: "",
    itemCode: "",
    foodItem: "",
    vehicleTemp: "",
    foodTemp: "",
    vehicleClean: "",
    handlerHygiene: "",
    appearanceOK: "",
    firmnessOK: "",
    smellOK: "",
    packagingGood: "",
    countryOfOrigin: "",
    productionDate: "",
    expiryDate: "",
    invoiceNo: "",
    remarks: "",
    receivedBy: "",
  };
}

export default function ReceivingLogView() {
  const reportRef = useRef(null);
  const fileInputRef = useRef(null);

  const todayDubai = useMemo(() => {
    try {
      return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
    } catch {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    }
  }, []);

  const [date, setDate] = useState(todayDubai);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [record, setRecord] = useState(null);

  const [editRows, setEditRows] = useState(Array.from({ length: 15 }, () => emptyRow()));
  const [editVehicleTemp, setEditVehicleTemp] = useState("");
  const [editing, setEditing] = useState(false);

  const [editVerifiedBy, setEditVerifiedBy] = useState("");
  const [editRevDate, setEditRevDate] = useState("");
  const [editRevNo, setEditRevNo] = useState("");

  const [allDates, setAllDates] = useState([]);

  // Search: one box that searches every saved day + filters the open day.
  const [search, setSearch] = useState("");
  const [allPayloads, setAllPayloads] = useState([]);
  const [payloadsLoaded, setPayloadsLoaded] = useState(false);
  const [payloadsLoading, setPayloadsLoading] = useState(false);
  // after any write the cross-day cache is stale — reload on the next query
  const resetSearchCache = () => { setPayloadsLoaded(false); setAllPayloads([]); };

  const [quickFilter, setQuickFilter] = useState("all"); // all | ok | nc
  const [exportOpen, setExportOpen] = useState(false);

  // one language per page — follows the account's ع / EN choice
  const lang = useKitchenLang();
  const t = TEXT[lang] || TEXT.en;
  const dir = lang === "ar" ? "rtl" : "ltr";

  const setCell = (idx, key, value) =>
    setEditRows((prev) => { const n = [...prev]; n[idx] = { ...n[idx], [key]: value }; return n; });

  const gridStyle = useMemo(() => ({
    width: "100%",
    borderCollapse: "collapse",
    tableLayout: "fixed",
    fontSize: 12,
  }), []);

  const thCell = {
    border: "1px solid #93c5fd",
    padding: "8px 6px",
    textAlign: "center",
    whiteSpace: "pre-line",
    fontWeight: 800,
    background: "#e0f2fe",
    color: "#0c4a6e",
  };
  const tdCell = {
    border: "1px solid #cbd5e1",
    padding: "7px 6px",
    textAlign: "center",
    verticalAlign: "middle",
  };

  const colDefs = useMemo(() => ([
    <col key="supplier"     style={{ width: 170 }} />,
    <col key="itemCode"     style={{ width: 110 }} />,
    <col key="food"         style={{ width: 190 }} />,
    <col key="foodT"        style={{ width: 90 }} />,
    <col key="vehClean"     style={{ width: 120 }} />,
    <col key="handler"      style={{ width: 140 }} />,
    <col key="appearanceOK" style={{ width: 120 }} />,
    <col key="firmnessOK"   style={{ width: 110 }} />,
    <col key="smellOK"      style={{ width: 110 }} />,
    <col key="pack"         style={{ width: 220 }} />,
    <col key="origin"       style={{ width: 120 }} />,
    <col key="prod"         style={{ width: 120 }} />,
    <col key="exp"          style={{ width: 120 }} />,
    <col key="lot"          style={{ width: 120 }} />,
    <col key="inv"         style={{ width: 120 }} />,
    <col key="remarks"      style={{ width: 180 }} />,
    <col key="received"     style={{ width: 120 }} />,
  ]), []);

  /* ====== Fetch ====== */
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

      const rows = Array.from({ length: 15 }, (_, i) => match?.payload?.entries?.[i] || emptyRow());
      setEditRows(rows);
      setEditVehicleTemp(vehicleTempValue(match?.payload || {}));
      setEditVerifiedBy(match?.payload?.verifiedBy || "");
      setEditRevDate(match?.payload?.revDate || "");
      setEditRevNo(match?.payload?.revNo || "");
      setEditing(false);
    } catch (e) {
      console.error(e);
      setErr("Failed to fetch data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchAllDates(); }, []);
  useEffect(() => { if (date) fetchRecord(date); }, [date]);

  /* ====== Edit / Save / Delete ====== */

  function toggleEdit() {
    if (editing) {
      const rows = Array.from({ length: 15 }, (_, i) => record?.payload?.entries?.[i] || emptyRow());
      setEditRows(rows);
      setEditVehicleTemp(vehicleTempValue(record?.payload || {}));
      setEditVerifiedBy(record?.payload?.verifiedBy || "");
      setEditRevDate(record?.payload?.revDate || "");
      setEditRevNo(record?.payload?.revNo || "");
      setEditing(false);
      return;
    }

    setEditing(true);
  }

  async function saveEdit() {
    if (!record) return;

    const rid = getId(record);
    const cleaned = editRows.filter((r) =>
      Object.values(r).some((v) => String(v || "").trim() !== "")
    );

    // one vehicle temperature for the sheet — written onto every row/delivery,
    // but only when it was changed (several deliveries may carry their own)
    const vtChanged = String(editVehicleTemp ?? "").trim() !== vehicleTempValue(record?.payload || {});
    const payload = (vtChanged ? applyVehicleTemp : (x) => x)({
      ...(record?.payload || {}),
      branch: BRANCH,
      reportDate: record?.payload?.reportDate,
      entries: cleaned,
      verifiedBy: editVerifiedBy,
      revDate: editRevDate,
      revNo: editRevNo,
      savedAt: Date.now(),
    }, editVehicleTemp);

    try {
      setLoading(true);
      const saveRes = await fetch(
        rid ? `${API_BASE}/api/reports/${encodeURIComponent(rid)}` : `${API_BASE}/api/reports`,
        {
          method: rid ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reporter: "pos19", type: TYPE, payload }),
        }
      );
      if (!saveRes.ok) throw new Error(`HTTP ${saveRes.status}`);
      alert("✅ Changes saved");
      setEditing(false);
      await fetchRecord(payload.reportDate);
      invalidateReportDates(TYPE); resetSearchCache(); await fetchAllDates();
    } catch (e) {
      console.error(e);
      alert("❌ Saving failed.\n" + String(e?.message || e));
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    if (!record) return;
    if (!window.confirm("Are you sure you want to delete this report?")) return;

    const rid = getId(record);
    if (!rid) return alert("⚠️ Missing record id.");

    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      alert("✅ Deleted");
      invalidateReportDates(TYPE); resetSearchCache(); await fetchAllDates();
      const next = allDates.find((d) => d !== record?.payload?.reportDate) || todayDubai;
      setDate(next);
    } catch (e) {
      console.error(e);
      alert("❌ Delete failed.");
    } finally {
      setLoading(false);
    }
  }

  /* ====== Export / Import ====== */
  function exportJSON() {
    if (!record) return;
    const out = { type: TYPE, payload: record.payload };
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `AlWarqaKitchen_ReceivingLog_${record?.payload?.reportDate || date}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function loadExcelJS() {
    try {
      const m = await import(/* webpackChunkName: "exceljs-browser" */ "exceljs/dist/exceljs.min.js");
      const ExcelJS = m?.default ?? m;
      if (ExcelJS?.Workbook) return ExcelJS;
    } catch (_) {}
    try {
      const m2 = await import(/* webpackChunkName: "exceljs-browser" */ "exceljs/dist/exceljs.min");
      const ExcelJS2 = m2?.default ?? m2;
      if (ExcelJS2?.Workbook) return ExcelJS2;
    } catch (_) {}
    const m3 = await import(/* webpackChunkName: "exceljs" */ "exceljs");
    const ExcelJS3 = m3?.default ?? m3;
    if (ExcelJS3?.Workbook) return ExcelJS3;
    throw new Error("Failed to load ExcelJS");
  }

  async function resolveSaveAs() {
    const mod = await import("file-saver");
    return mod?.saveAs || mod?.default?.saveAs || mod?.default || mod;
  }

  function fallbackCSV(p) {
    const headers = [
      "Supplier","Item Code","Food Item","Food Temp (°C)",
      "Vehicle clean","Food handler hygiene","Appearance","Firmness","Smell",
      "Packaging good/undamaged/clean/no pests",
      "Country of origin","Production Date","Expiry Date","Lot No.","Invoice No","Remarks (if any)","Received by"
    ];
    const rows = (p.entries || []).map(e => ([
      e?.supplier ?? "", e?.itemCode ?? "", e?.foodItem ?? "",
      e?.foodTemp ?? "",
      e?.vehicleClean ?? "", e?.handlerHygiene ?? "", e?.appearanceOK ?? "",
      e?.firmnessOK ?? "", e?.smellOK ?? "", e?.packagingGood ?? "",
      e?.countryOfOrigin ?? "", e?.productionDate ?? "", e?.expiryDate ?? "", e?.lotNo ?? "",
      e?.invoiceNo ?? "", e?.remarks ?? "", e?.receivedBy ?? ""
    ]));
    const csv = [["Vehicle Temp (°C)", vehicleTempSummary(p)], [], headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `AlWarqaKitchen_ReceivingLog_${p.reportDate || date}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function exportXLSX() {
    try {
      const ExcelJS = await loadExcelJS();
      const saveAs = await resolveSaveAs();

      const p = record?.payload || {};
      const rawRows = Array.isArray(p.entries) ? p.entries : [];

      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("ReceivingLog");

      const lightBlue    = "D9E2F3";
      const headerBlue   = "BDD7EE";
      const tableHeaderBlue = "DCE6F1";
      const footerFill   = "FCE4D6";
      const borderThin   = { style: "thin", color: { argb: "1F3B70" } };

      const logoData = await loadImageDataURL(kitchenLogo);
      if (logoData) {
        const imgId = wb.addImage({ base64: logoData, extension: "png" });
        ws.addImage(imgId, {
          tl: { col: 0.15, row: 0.15 },
          ext: { width: 130, height: 50 }
        });
      }

      // Title (row 1)
      ws.mergeCells(1, 1, 1, 16);
      const r1 = ws.getCell(1, 1);
      r1.value = "Al Warqa Kitchen | Receiving Log (Butchery)";
      r1.alignment = { horizontal: "center", vertical: "middle" };
      r1.font = { size: 14, bold: true };
      r1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: lightBlue } };
      ws.getRow(1).height = 26;

      // Meta (rows 2-5)
      const meta = [
        ["Classification:", p.classification || "Official"],
        ["Form Ref:",        p.formRef       || "FS-HACCP/Al Warqa Kitchen/RCV/06"],
        ["Branch:",          p.branch        || "POS 19"],
        ["Date:",            p.reportDate    || ""],
        ["Vehicle Temp (°C):", vehicleTempSummary(p) || "—"],
      ];
      for (let i = 0; i < meta.length; i++) {
        const rowIdx = 2 + i;
        ws.mergeCells(rowIdx, 9, rowIdx, 16);
        const c = ws.getCell(rowIdx, 9);
        c.value = `${meta[i][0]} ${meta[i][1]}`;
        c.alignment = { horizontal: "right", vertical: "middle" };
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: headerBlue } };
        ws.getRow(rowIdx).height = 18;
      }

      // Column widths (16 columns now)
      ws.columns = [
        { width: 24 }, { width: 13 }, { width: 20 },
        { width: 14 },
        { width: 16 }, { width: 18 }, { width: 14 },
        { width: 12 }, { width: 12 }, { width: 36 },
        { width: 16 }, { width: 15 }, { width: 15 }, { width: 14 },
        { width: 14 }, { width: 22 }, { width: 16 },
      ];

      // Headers row (row 7)
      const COL_HEADERS = [
        "Name of the Supplier","Item Code","Food Item",
        "Food Temp (°C)",
        "Vehicle clean","Food handler hygiene","Appearance","Firmness","Smell",
        "Packaging of food is good and undamaged, clean and no signs of pest infestation",
        "Country of origin","Production Date","Expiry Date","Lot No.","Invoice No:","Remarks (if any)","Received by"
      ];
      const hr = ws.getRow(7);
      hr.values = COL_HEADERS;
      hr.eachCell((cell) => {
        cell.font = { bold: true };
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: tableHeaderBlue } };
        cell.border = { top: borderThin, left: borderThin, bottom: borderThin, right: borderThin };
      });
      hr.height = 28;

      // Data rows
      const isFilledRow = (r={}) => Object.values(r).some(v => String(v ?? "").trim() !== "");
      const rows = rawRows.filter(isFilledRow);

      let rowIdx = 8;
      rows.forEach((e) => {
        ws.getRow(rowIdx).values = [
          e?.supplier || "", e?.itemCode || "", e?.foodItem || "",
          e?.foodTemp || "",
          e?.vehicleClean || "", e?.handlerHygiene || "", e?.appearanceOK || "",
          e?.firmnessOK || "", e?.smellOK || "", e?.packagingGood || "",
          e?.countryOfOrigin || "", e?.productionDate || "", e?.expiryDate || "", e?.lotNo || "",
          e?.invoiceNo || "", e?.remarks || "", e?.receivedBy || "",
        ];
        ws.getRow(rowIdx).eachCell((cell) => {
          cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
          cell.border = { top: borderThin, left: borderThin, bottom: borderThin, right: borderThin };
        });
        ws.getRow(rowIdx).height = 20;
        rowIdx++;
      });

      // Legend
      const legendRow = rowIdx + 1;
      ws.mergeCells(legendRow, 1, legendRow, 10);
      const legCell = ws.getCell(legendRow, 1);
      legCell.value = "Legend: (√) – Satisfactory   (✗) – Needs Improvement";
      legCell.font = { bold: true };
      legCell.alignment = { horizontal: "left", vertical: "middle" };
      legCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: lightBlue } };
      ws.getRow(legendRow).height = 18;

      // Footer
      const footIdx = legendRow + 2;
      const footPairs = [
        ["Verified by:", p.verifiedBy || ""],
        ["Rev.Date:",    p.revDate    || ""],
        ["Rev.No:",      p.revNo      || ""],
      ];
      let colPtr = 1;
      footPairs.forEach(([label, val]) => {
        const labelCell = ws.getCell(footIdx, colPtr++);
        const valueCell = ws.getCell(footIdx, colPtr++);
        labelCell.value = label;
        labelCell.font = { bold: true };
        labelCell.alignment = { horizontal: "left", vertical: "middle" };
        valueCell.value = val;
        valueCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: footerFill } };
        valueCell.alignment = { horizontal: "left", vertical: "middle" };
        labelCell.border = valueCell.border = { top: borderThin, left: borderThin, bottom: borderThin, right: borderThin };
      });

      const buf = await wb.xlsx.writeBuffer({ useStyles: true, useSharedStrings: true });
      saveAs(
        new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
        `AlWarqaKitchen_ReceivingLog_${p.reportDate || date}.xlsx`
      );
    } catch (err) {
      console.error("[XLSX export error]", err);
      try {
        const p = record?.payload || {};
        fallbackCSV(p);
        alert("⚠️ تعذر تصدير XLSX، تم تصدير CSV بدلاً منه.\n" + (err?.message || err));
      } catch (e2) {
        alert("⚠️ فشل تصدير XLSX وCSV.\n" + (err?.message || err));
      }
    }
  }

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
      alert("✅ Imported and saved");
      setDate(payload.reportDate);
      invalidateReportDates(TYPE); resetSearchCache(); await fetchAllDates();
      await fetchRecord(payload.reportDate);
    } catch (e) {
      console.error(e);
      alert("❌ Invalid JSON or save failed");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
      setLoading(false);
    }
  }

  /* ====== PDF ====== */
  async function exportPDF() {
    if (!reportRef.current) return;
    const node = reportRef.current;
    const canvas = await html2canvas(node, {
      scale: 2,
      windowWidth: node.scrollWidth,
      windowHeight: node.scrollHeight,
    });
    const logo = await loadImageDataURL(kitchenLogo);

    const pdf = new jsPDF("l", "pt", "a4");
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 20;
    const headerH = 60;

    pdf.setFillColor(247, 249, 252);
    pdf.rect(0, 0, pageW, headerH, "F");
    if (logo) {
      const logoW = 110;
      const logoH = 110 * 0.5 * 0.9;
      pdf.addImage(logo, "PNG", margin, 8, logoW, logoH);
    }
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(16);
    pdf.text(
      `Al Warqa Kitchen | Receiving Log (Butchery) (${record?.payload?.reportDate || date})`,
      pageW / 2, 28,
      { align: "center" }
    );

    const usableW = pageW - margin * 2;
    const availableH = pageH - (headerH + 10) - margin;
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
        pdf.setFillColor(247, 249, 252);
        pdf.rect(0, 0, pageW, headerH, "F");
        if (logo) {
          const logoW = 110;
          const logoH = 110 * 0.5 * 0.9;
          pdf.addImage(logo, "PNG", margin, 8, logoW, logoH);
        }
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(16);
        pdf.text(
          `Al Warqa Kitchen | Receiving Log (Butchery) (${record?.payload?.reportDate || date})`,
          pageW / 2, 28,
          { align: "center" }
        );
      }
    }
    pdf.save(`AlWarqaKitchen_ReceivingLog_${record?.payload?.reportDate || date}.pdf`);
  }

  /* ====== Search ====== */
  const isFilledRow = (r={}) => Object.values(r).some(v => String(v ?? "").trim() !== "");

  const q = norm(search);

  // Cross-day search needs every payload — pulled only once the user types.
  useEffect(() => {
    if (!q || payloadsLoaded || payloadsLoading) return;
    let alive = true;
    setPayloadsLoading(true);
    listReports(TYPE, { limit: 5000 })
      .then((list) => {
        if (!alive) return;
        setAllPayloads(
          list.map(payloadOf)
            .filter((p) => p && p.reportDate)
            .sort((a, b) => String(b.reportDate).localeCompare(String(a.reportDate)))
        );
        setPayloadsLoaded(true);
      })
      .catch((e) => console.warn("Failed to load search data", e))
      .finally(() => { if (alive) setPayloadsLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, payloadsLoaded]);

  const globalResults = useMemo(() => {
    if (!q) return [];
    const out = [];
    for (const p of allPayloads) {
      if (metaHaystack(p).includes(q)) {
        out.push({ key: `m-${p.reportDate}`, date: p.reportDate, tag: t.header, label: t.headerMatch });
      }
      (Array.isArray(p.entries) ? p.entries : []).filter(isFilledRow).forEach((r, i) => {
        if (rowHaystack(r).includes(q)) {
          out.push({
            key: `r-${p.reportDate}-${i}`,
            date: p.reportDate,
            tag: r.itemCode || t.row,
            label: `${safe(r.supplier) || "—"} — ${safe(r.foodItem) || "—"}${r.expiryDate ? ` (${t.exp}: ${formatDMY(r.expiryDate)})` : ""}`,
          });
        }
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allPayloads, q, lang]);

  const filledRows = useMemo(
    () => (record?.payload?.entries || []).filter(isFilledRow),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [record]
  );

  const reportDateISO = record?.payload?.reportDate || date;
  const isExpired = (r) => !!(r.expiryDate && reportDateISO && String(r.expiryDate) < reportDateISO);
  const rowIsNC = (r) => TICK_COLS.some((c) => isNC(r[c.key])) || isExpired(r);

  const headerHit = !!q && metaHaystack(record?.payload || {}).includes(q);
  const rowMatches = (r) => !q || headerHit || rowHaystack(r).includes(q);
  const searchedRows = filledRows.filter(rowMatches);
  const viewRows = searchedRows.filter((r) =>
    quickFilter === "nc" ? rowIsNC(r) : quickFilter === "ok" ? !rowIsNC(r) : true
  );

  /* ====== Day summary ====== */
  const stats = useMemo(() => {
    const deliveries = new Set(filledRows.map((r) => `${norm(r.supplier)}|${norm(r.invoiceNo)}`));
    const supplierNames = [];
    const seen = new Set();
    filledRows.forEach((r) => {
      const k = norm(r.supplier);
      if (k && !seen.has(k)) { seen.add(k); supplierNames.push(String(r.supplier).trim()); }
    });
    let ncChecks = 0;
    filledRows.forEach((r) => TICK_COLS.forEach((c) => { if (isNC(r[c.key])) ncChecks++; }));
    const ncRows = filledRows.filter(rowIsNC).length;
    const expired = filledRows.filter(isExpired).length;
    // chilled / frozen is not stored on the line — inferred from the reading (≤ -10 °C = frozen)
    const temps = filledRows.map((r) => parseFloat(r.foodTemp)).filter((n) => Number.isFinite(n));
    const avg = (a) => (a.length ? (a.reduce((s, n) => s + n, 0) / a.length).toFixed(1) : null);
    return {
      items: filledRows.length,
      deliveries: filledRows.length ? deliveries.size : 0,
      supplierNames,
      ncChecks,
      ncRows,
      expired,
      chilledAvg: avg(temps.filter((n) => n > -10)),
      frozenAvg: avg(temps.filter((n) => n <= -10)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filledRows, reportDateISO]);

  const ncCountInSearch = searchedRows.filter(rowIsNC).length;

  const supplierLine = stats.supplierNames.length > 3
    ? `${stats.supplierNames.slice(0, 3).join(", ")} +${stats.supplierNames.length - 3}`
    : stats.supplierNames.join(", ");

  const vtSummary = record ? (vehicleTempSummary(record.payload || {}) || "—") : "—";

  /* ====== UI ====== */
  return (
    <div className="rlv19" style={S.shell} dir={dir}>
      <style>{RLV_CSS}</style>

      {/* ── Page header ── */}
      <div className="rlv19-head">
        <div style={{ display:"flex", alignItems:"center", gap:12, minWidth:0 }}>
          <img src={kitchenLogo} alt="Al Mawashi" style={S.logo} />
          <div style={{ minWidth:0 }}>
            <div style={S.title}>📦 {t.title}</div>
            <div style={S.subtitle}>{t.subtitle}{record ? ` · ${formatDMY(reportDateISO)}` : ""}</div>
          </div>
        </div>

        <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
          {canEdit("daily") && (
            <button onClick={toggleEdit} disabled={!record} style={editing ? S.btnGhost : S.btnViolet}>
              {editing ? `✖ ${t.cancelEdit}` : `✏️ ${t.editRecord}`}
            </button>
          )}
          {editing && (
            <button onClick={saveEdit} style={S.btnGreen}>💾 {t.save}</button>
          )}

          <div style={{ position:"relative" }}>
            <button onClick={() => setExportOpen((v) => !v)} style={S.btnGhost} aria-expanded={exportOpen}>
              ⬇️ {t.export} ▾
            </button>
            {exportOpen && (
              <>
                <div style={S.menuBackdrop} onClick={() => setExportOpen(false)} />
                <div style={{ ...S.menu, [dir === "rtl" ? "left" : "right"]: 0 }}>
                  <button className="rlv19-mi" disabled={!record} onClick={() => { setExportOpen(false); exportXLSX(); }}>📗 Excel (XLSX)</button>
                  <button className="rlv19-mi" disabled={!record} onClick={() => { setExportOpen(false); exportPDF(); }}>📕 PDF</button>
                  <button className="rlv19-mi" disabled={!record} onClick={() => { setExportOpen(false); exportJSON(); }}>🧾 JSON</button>
                  <label className="rlv19-mi" style={{ borderTop:"1px solid #eef2f7" }}>
                    📥 {t.importJson}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json"
                      onChange={(e) => { setExportOpen(false); importJSON(e.target.files?.[0]); }}
                      style={{ display:"none" }}
                    />
                  </label>
                </div>
              </>
            )}
          </div>

          <Link to="/monitor/pos19?tab=receivingLog" style={S.btnGreenLink}>＋ {t.addEntry}</Link>

          {canDelete("daily") && (
            <button onClick={handleDelete} disabled={!record} style={S.btnDanger} data-delete-action="true">🗑️ {t.deleteRecord}</button>
          )}
        </div>
      </div>

      {/* ── Search ── */}
      <div style={S.searchCard}>
        <span style={{ fontSize:16, color:"#64748b" }}>🔎</span>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.searchPh}
          style={S.searchInput}
          aria-label={t.searchPh}
        />
        {search && (
          <button onClick={() => setSearch("")} style={S.clearBtn} title={t.clear}>✕</button>
        )}
        {q && (
          <div style={S.searchCount}>
            {payloadsLoading ? t.searching : (
              <>
                <b style={{ color:"#0369a1" }}>{globalResults.length}</b> {t.inAllDays}
                {record && <> · <b style={{ color:"#0369a1" }}>{searchedRows.length}</b> {t.inThisDay}</>}
              </>
            )}
          </div>
        )}
      </div>

      {/* ── KPI cards ── */}
      {record && !loading && (
        <div className="rlv19-kpis">
          <Kpi icon="📦" label={t.totalDeliveries} value={`${stats.deliveries} ${t.deliveries}`} sub={`${stats.items} ${t.items}`} />
          <Kpi icon="🚚" label={t.suppliers} value={`${stats.supplierNames.length} ${t.suppliersWord}`} sub={supplierLine || "—"} />
          <Kpi
            icon="🛡️"
            label={t.nonConformity}
            value={`${stats.ncChecks} NC`}
            valueColor={stats.ncChecks ? "#b91c1c" : undefined}
            pill={{ text: `${stats.ncRows} ${t.incidents}`, bad: stats.ncRows > 0 }}
          />
          <Kpi icon="📅" label={t.expiredOnArrival} value={`${stats.expired} ${t.items}`} valueColor={stats.expired ? "#b91c1c" : undefined} />
          <Kpi
            icon="🌡️"
            label={t.avgFoodTemp}
            small
            value={
              stats.chilledAvg == null && stats.frozenAvg == null ? "—" : (
                [
                  stats.chilledAvg != null ? `${t.chilled}: ${stats.chilledAvg} °C` : null,
                  stats.frozenAvg != null ? `${t.frozen}: ${stats.frozenAvg} °C` : null,
                ].filter(Boolean).join(" • ")
              )
            }
          />
        </div>
      )}

      {/* ── Layout ── */}
      <div className="rlv19-grid">
        {/* Sidebar */}
        <aside style={{ minWidth:0, display:"flex", flexDirection:"column", gap:14 }}>
          {q && (
            <div style={S.card}>
              <div style={S.cardTitle}>🧭 {t.resultsAllDays}</div>
              {payloadsLoading ? (
                <div style={S.muted}>{t.loadingDays}</div>
              ) : globalResults.length === 0 ? (
                <div style={{ ...S.muted, color:"#b91c1c" }}>{t.noMatchesAll}</div>
              ) : (
                <div style={{ maxHeight:300, overflowY:"auto", margin:"0 -6px" }}>
                  {globalResults.slice(0, 200).map((g) => (
                    <button
                      key={g.key}
                      onClick={() => setDate(g.date)}
                      className={`rlv19-hit${g.date === date ? " is-active" : ""}`}
                      title={t.openDay}
                    >
                      <div style={{ display:"flex", alignItems:"center", gap:6, fontWeight:700, color:"#0f172a" }}>
                        {formatDMY(g.date)}
                        <span style={S.hitTag}>{g.tag}</span>
                      </div>
                      <div style={{ color:"#475569", marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                        <Hi text={g.label} q={search} />
                      </div>
                    </button>
                  ))}
                  {globalResults.length > 200 && (
                    <div style={{ ...S.muted, padding:"6px 10px" }}>{t.first200}</div>
                  )}
                </div>
              )}
            </div>
          )}

          <div dir="ltr">
            <DateTreeSidebar
              items={allDates.map((d) => ({ key: d, dateISO: d, label: formatDMY(d) }))}
              activeKey={date}
              onPick={(it) => setDate(it.dateISO)}
              title={`📅 ${t.reportDates}`}
              emptyText={t.noReportsYet}
              maxHeight={460}
            />
          </div>

          {record && !editing && (
            <div style={S.card}>
              <div style={S.cardTitle}>{t.quickFilter}</div>
              <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                {[
                  ["all", `${t.all} (${searchedRows.length})`],
                  ["ok", `${t.compliant} (${searchedRows.length - ncCountInSearch})`],
                  ["nc", `${t.nonConformity} (${ncCountInSearch})`],
                ].map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => setQuickFilter(k)}
                    className={`rlv19-chip${quickFilter === k ? " is-on" : ""}${k === "nc" && ncCountInSearch ? " is-bad" : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Report */}
        <section style={{ minWidth: 0 }}>
          {loading && <div style={{ ...S.card, ...S.muted, textAlign:"center", padding:24 }}>{t.loading}</div>}
          {err && <div style={{ ...S.card, color:"#b91c1c", fontWeight:700 }}>{err}</div>}

          {!loading && !err && !record && (
            <div style={{ ...S.card, textAlign:"center", padding:32, color:"#64748b" }}>
              <div style={{ fontSize:30 }}>📭</div>
              <div style={{ fontWeight:800, marginTop:6 }}>{t.noReportFor} {formatDMY(date)}</div>
              <div style={{ fontSize:13, marginTop:4 }}>{t.pickAnother}</div>
            </div>
          )}

          {record && !loading && (
            <div style={{ ...S.card, padding:16 }}>
              <div ref={reportRef} style={{ background:"#fff" }}>
                <div style={S.sectionTitle}>{t.logReport}</div>

                {/* Meta strip */}
                <div className="rlv19-meta">
                  <Meta label={t.formRef} value={safe(record.payload?.formRef || "FS-HACCP/Al Warqa Kitchen/RCV/06")} />
                  <Meta label={t.classification} value={safe(record.payload?.classification || "Official")} />
                  <Meta label={t.branch} value="Al Warqa Kitchen" />
                  <Meta label={t.date} value={formatDMY(reportDateISO)} />
                  <Meta
                    label={t.vehicleTemp}
                    value={editing ? (
                      <input
                        type="number"
                        step="0.1"
                        value={editVehicleTemp}
                        onChange={(e) => setEditVehicleTemp(e.target.value)}
                        style={{ ...S.input, width:110 }}
                      />
                    ) : (vtSummary === "—" ? "—" : `${vtSummary} °C`)}
                  />
                </div>

                {!editing ? (
                  /* ── Compact view table ── */
                  <div className="rlv19-scroll">
                    <table className="rlv19-table">
                      <thead>
                        <tr>
                          <th>{t.supplier}</th>
                          <th>{t.code}</th>
                          <th>{t.foodItem}</th>
                          <th>{t.temp}</th>
                          <th style={{ textAlign:"center" }}>
                            {t.checks}
                            <div style={S.checksSub}>{TICK_COLS.map((c) => (lang === "ar" ? c.shortAr : c.short)).join(" · ")}</div>
                          </th>
                          <th>{t.origin}</th>
                          <th>{t.prodExp}</th>
                          <th>{t.lotNo}</th>
                          <th>{t.invoiceNo}</th>
                          <th>{t.remarks}</th>
                          <th>{t.receivedBy}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewRows.length === 0 ? (
                          <tr>
                            <td colSpan={11} style={{ textAlign:"center", padding:22, color:"#64748b" }}>
                              {q ? <>{t.noRowsMatch} <b>“{search}”</b></> : quickFilter !== "all" ? t.noRowsFilter : t.noRows}
                            </td>
                          </tr>
                        ) : viewRows.map((r, idx) => {
                          const expired = isExpired(r);
                          const bad = rowIsNC(r);
                          return (
                            <tr key={idx} className={bad ? "is-nc" : undefined}>
                              <td>
                                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                                  <span style={S.avatar}>{initial(r.supplier)}</span>
                                  <span><Hi text={safe(r.supplier) || "—"} q={search} /></span>
                                </div>
                              </td>
                              <td style={{ whiteSpace:"nowrap", fontWeight:600, color:"#334155" }}><Hi text={safe(r.itemCode) || "—"} q={search} /></td>
                              <td style={{ fontWeight:600, color:"#0f172a" }}><Hi text={safe(r.foodItem)} q={search} /></td>
                              <td><TempBadge v={r.foodTemp} /></td>
                              <td style={{ textAlign:"center", whiteSpace:"nowrap" }}>
                                {TICK_COLS.map((c) => (
                                  <Tick key={c.key} v={r[c.key]} title={lang === "ar" ? c.labelAr : c.label} />
                                ))}
                              </td>
                              <td><Hi text={safe(r.countryOfOrigin) || "—"} q={search} /></td>
                              <td style={{ whiteSpace:"nowrap", lineHeight:1.5 }}>
                                <div>{formatDMY(safe(r.productionDate)) || "—"} •</div>
                                <div
                                  style={expired ? { color:"#b91c1c", fontWeight:800 } : undefined}
                                  title={expired ? t.expiredTip : ""}
                                >
                                  {formatDMY(safe(r.expiryDate)) || "—"}{expired && " ⚠️"}
                                </div>
                              </td>
                              <td style={{ whiteSpace:"nowrap" }}><Hi text={safe(r.lotNo) || "—"} q={search} /></td>
                              <td style={{ whiteSpace:"nowrap" }}><Hi text={safe(r.invoiceNo) || "—"} q={search} /></td>
                              <td style={{ minWidth:140 }}><Hi text={safe(r.remarks)} q={search} /><RemarkPhotos row={r} /></td>
                              <td><Hi text={safe(r.receivedBy) || "—"} q={search} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  /* ── Edit table (every column editable) ── */
                  <div className="rlv19-scroll" dir="ltr">
                    <table style={gridStyle} className="rlv19-edit">
                      <colgroup>{colDefs}</colgroup>
                      <thead>
                        <tr>
                          <th style={thCell}>Name of the Supplier</th>
                          <th style={thCell}>Item Code</th>
                          <th style={thCell}>Food Item</th>
                          <th style={thCell}>Food Temp (°C)</th>
                          <th style={thCell}>Vehicle clean</th>
                          <th style={thCell}>Food handler hygiene</th>
                          <th style={thCell}>Appearance</th>
                          <th style={thCell}>Firmness</th>
                          <th style={thCell}>Smell</th>
                          <th style={thCell}>Packaging of food is good and undamaged, clean and no signs of pest infestation</th>
                          <th style={thCell}>Country of origin</th>
                          <th style={thCell}>Production Date</th>
                          <th style={thCell}>Expiry Date</th>
                          <th style={thCell} title="🔒 from the QCS shipments — not editable">Lot No.</th>
                          <th style={thCell}>Invoice No:</th>
                          <th style={thCell}>Remarks (if any)</th>
                          <th style={thCell}>Received by</th>
                        </tr>
                      </thead>
                      <tbody>
                        {editRows.map((r, idx) => (
                          <tr key={idx} className={q && isFilledRow(r) && rowMatches(r) ? "rlv19-match" : undefined}>
                            {["supplier", "itemCode", "foodItem"].map((k) => (
                              <td key={k} style={tdCell}>
                                <input type="text" value={r[k] || ""} onChange={(e) => setCell(idx, k, e.target.value)} style={S.input} />
                              </td>
                            ))}
                            <td style={tdCell}>
                              <input type="number" step="0.1" value={r.foodTemp || ""} onChange={(e) => setCell(idx, "foodTemp", e.target.value)} style={S.input} />
                            </td>
                            {TICK_COLS.map((c) => (
                              <td key={c.key} style={tdCell}>
                                <select
                                  value={r[c.key] || ""}
                                  onChange={(e) => setCell(idx, c.key, e.target.value)}
                                  style={S.input}
                                  title="C = Conform, NC = Non-conform (older sheets: √ / ✗)"
                                >
                                  <option value=""></option>
                                  <option value="C">C</option>
                                  <option value="NC">NC</option>
                                  {/* sheets saved before the shared form used √ / ✗ */}
                                  {(r[c.key] === "√" || r[c.key] === "✗") && <option value={r[c.key]}>{r[c.key]}</option>}
                                </select>
                              </td>
                            ))}
                            <td style={tdCell}>
                              <input type="text" value={r.countryOfOrigin || ""} onChange={(e) => setCell(idx, "countryOfOrigin", e.target.value)} style={S.input} />
                            </td>
                            {["productionDate", "expiryDate"].map((k) => (
                              <td key={k} style={tdCell}>
                                <input type="date" value={r[k] || ""} onChange={(e) => setCell(idx, k, e.target.value)} style={S.input} />
                              </td>
                            ))}
                            <td style={{ ...tdCell, fontWeight: 800, color: "#312e81", whiteSpace: "nowrap" }} title="🔒">{r.lotNo || "—"}</td>
                            {["invoiceNo", "remarks", "receivedBy"].map((k) => (
                              <td key={k} style={tdCell}>
                                <input type="text" value={r[k] || ""} onChange={(e) => setCell(idx, k, e.target.value)} style={S.input} />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Legend + verification */}
                <div className="rlv19-foot">
                  <div style={S.legend}>
                    <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                      <b>{t.legend}:</b>
                      <Tick v="C" /> {t.satisfactory}
                      <Tick v="NC" /> {t.needsImprovement}
                    </div>
                    <div><b>{t.organoleptic}:</b> {t.organolepticText}</div>
                    <div><b>{t.criticalLimits}:</b> {t.criticalText}</div>
                    {t.guidance.map((g, i) => <div key={i}>• {g}</div>)}
                  </div>

                  <div style={S.verify}>
                    <div style={{ fontSize:12, color:"#64748b", fontWeight:600 }}>{t.verifiedBy}</div>
                    {!editing ? (
                      <div style={{ fontSize:15, fontWeight:800, color:"#0f172a", marginTop:4, minHeight:24 }}>
                        {record.payload?.verifiedBy
                          ? <SignatureName name={safe(record.payload?.verifiedBy)} underline={false} />
                          : "—"}
                      </div>
                    ) : (
                      <input
                        value={editVerifiedBy}
                        onChange={(e) => setEditVerifiedBy(e.target.value)}
                        style={{ ...S.input, marginTop:4 }}
                      />
                    )}
                    <div style={{ fontSize:12, color:"#64748b", marginTop:4 }}>{formatDMY(reportDateISO)}</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ===== Text (follows the account language: ع / EN) ===== */
const TEXT = {
  en: {
    title: "Receiving Log (Butchery)",
    subtitle: "Al Warqa Kitchen · Official HACCP Log",
    editRecord: "Edit Record", cancelEdit: "Cancel Edit", save: "Save Changes",
    export: "Export", importJson: "Import JSON", addEntry: "Add Entry", deleteRecord: "Delete Record",
    searchPh: "Search all days: supplier, item code, food item, invoice, lot, origin, remarks…",
    clear: "Clear search", searching: "Searching…", inAllDays: "in all days", inThisDay: "in this day",
    totalDeliveries: "Total Deliveries", deliveries: "Deliveries", items: "Items",
    suppliers: "Suppliers", suppliersWord: "Suppliers",
    nonConformity: "Non-Conformity", incidents: "rows affected",
    expiredOnArrival: "Expired on Arrival",
    avgFoodTemp: "Avg Food Temp", chilled: "Chilled", frozen: "Frozen",
    resultsAllDays: "Results in all days", loadingDays: "Loading saved days…",
    noMatchesAll: "No matches across all days.", openDay: "Open this day",
    first200: "Showing first 200 — refine the search.",
    reportDates: "Report Dates", noReportsYet: "No saved reports yet.",
    quickFilter: "Quick Filter", all: "All", compliant: "Compliant",
    loading: "Loading…", noReportFor: "No report for", pickAnother: "Pick another day from the date list.",
    logReport: "Log Report",
    formRef: "Form Ref", classification: "Classification", branch: "Branch", date: "Date", vehicleTemp: "Vehicle Temp",
    supplier: "Supplier", code: "Code", foodItem: "Food Item", temp: "Temp", checks: "Checks",
    origin: "Origin", prodExp: "Production • Expiry", lotNo: "Lot No.", invoiceNo: "Invoice No",
    remarks: "Remarks", receivedBy: "Received By",
    noRowsMatch: "No rows in this day match", noRowsFilter: "No rows for this filter.", noRows: "No rows saved.",
    expiredTip: "Expired before the receiving date",
    header: "Header", headerMatch: "Header match (verified by / vehicle °C)", row: "Row", exp: "Exp",
    legend: "Legend", satisfactory: "Satisfactory", needsImprovement: "Needs Improvement",
    organoleptic: "Organoleptic Checks",
    organolepticText: "Appearance: normal colour, no discoloration • Firmness: firm, not soft • Smell: normal, no rancid or strange smell",
    criticalLimits: "Critical Limits",
    criticalText: "Chilled ≤ 5 °C (deviations ≤ 15 min in transfer) • Frozen ≤ -18 °C (raw frozen ≤ -10 °C) • Hot ≥ 60 °C • Dry / low risk ≤ 25 °C",
    guidance: [
      "Reject damaged or expired packs.",
      "Record every deviation and its corrective action before accepting the delivery.",
    ],
    verifiedBy: "Verified by",
  },
  ar: {
    title: "سجل الاستلام (الملحمة)",
    subtitle: "مطبخ الورقاء · سجل HACCP الرسمي",
    editRecord: "تعديل السجل", cancelEdit: "إلغاء التعديل", save: "حفظ التعديلات",
    export: "تصدير", importJson: "استيراد JSON", addEntry: "إضافة إدخال", deleteRecord: "حذف السجل",
    searchPh: "ابحث في كل الأيام: المورد، كود الصنف، الصنف، الفاتورة، اللوت، المنشأ، الملاحظات…",
    clear: "مسح البحث", searching: "جارٍ البحث…", inAllDays: "في كل الأيام", inThisDay: "في هذا اليوم",
    totalDeliveries: "إجمالي الشحنات", deliveries: "شحنات", items: "أصناف",
    suppliers: "الموردون", suppliersWord: "موردين",
    nonConformity: "عدم المطابقة", incidents: "صفوف متأثرة",
    expiredOnArrival: "منتهي عند الاستلام",
    avgFoodTemp: "متوسط حرارة الغذاء", chilled: "مبرّد", frozen: "مجمّد",
    resultsAllDays: "النتائج في كل الأيام", loadingDays: "جارٍ تحميل الأيام المحفوظة…",
    noMatchesAll: "لا نتائج في أي يوم.", openDay: "افتح هذا اليوم",
    first200: "أول 200 نتيجة فقط — ضيّق البحث.",
    reportDates: "تواريخ التقارير", noReportsYet: "لا توجد تقارير محفوظة.",
    quickFilter: "فلتر سريع", all: "الكل", compliant: "مطابق",
    loading: "جارٍ التحميل…", noReportFor: "لا يوجد تقرير بتاريخ", pickAnother: "اختر يوماً آخر من قائمة التواريخ.",
    logReport: "تقرير السجل",
    formRef: "مرجع النموذج", classification: "التصنيف", branch: "الفرع", date: "التاريخ", vehicleTemp: "حرارة الشاحنة",
    supplier: "المورد", code: "الكود", foodItem: "الصنف الغذائي", temp: "الحرارة", checks: "الفحوص",
    origin: "المنشأ", prodExp: "الإنتاج • الانتهاء", lotNo: "رقم اللوت", invoiceNo: "رقم الفاتورة",
    remarks: "ملاحظات", receivedBy: "المستلِم",
    noRowsMatch: "لا صفوف في هذا اليوم تطابق", noRowsFilter: "لا صفوف لهذا الفلتر.", noRows: "لا صفوف محفوظة.",
    expiredTip: "منتهي قبل تاريخ الاستلام",
    header: "الترويسة", headerMatch: "تطابق في الترويسة (المتحقق / حرارة الشاحنة)", row: "صف", exp: "انتهاء",
    legend: "الدليل", satisfactory: "مُرضٍ", needsImprovement: "يحتاج تحسين",
    organoleptic: "الفحوص الحسية",
    organolepticText: "المظهر: لون طبيعي بلا تغيّر • القوام: متماسك غير طري • الرائحة: طبيعية بلا تزنّخ أو رائحة غريبة",
    criticalLimits: "الحدود الحرجة",
    criticalText: "المبرّد ≤ 5°م (انحراف ≤ 15 دقيقة أثناء النقل) • المجمّد ≤ -18°م (المجمّد النيء ≤ -10°م) • الساخن ≥ 60°م • الجاف/منخفض الخطورة ≤ 25°م",
    guidance: [
      "ارفض العبوات التالفة أو المنتهية.",
      "سجّل كل انحراف وإجراءه التصحيحي قبل قبول الاستلام.",
    ],
    verifiedBy: "تحقّق بواسطة",
  },
};

/* ===== Search helpers ===== */
const norm = (s) => String(s ?? "").toLowerCase().replace(/\s+/g, " ").trim();

const ROW_KEYS = [
  "supplier", "itemCode", "foodItem", "foodTemp", "vehicleTemp", "countryOfOrigin",
  "productionDate", "expiryDate", "lotNo", "invoiceNo", "remarks", "receivedBy",
];
function rowHaystack(r = {}) {
  const parts = ROW_KEYS.map((k) => r?.[k] ?? "");
  parts.push(formatDMY(r?.productionDate || ""), formatDMY(r?.expiryDate || ""));
  return norm(parts.join(" | "));
}
function metaHaystack(p = {}) {
  return norm([p.verifiedBy, p.reportDate, formatDMY(p.reportDate || ""), vehicleTempSummary(p)].join(" | "));
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Highlights every occurrence of the search term inside `text`. */
function Hi({ text, q }) {
  const s = String(text ?? "");
  const term = String(q ?? "").trim();
  if (!term || !s) return s;
  const parts = s.split(new RegExp(`(${escapeRe(term)})`, "ig"));
  if (parts.length === 1) return s;
  return parts.map((part, i) =>
    i % 2 === 1 ? <mark key={i} className="rlv19-mark">{part}</mark> : <React.Fragment key={i}>{part}</React.Fragment>
  );
}

const isNC = (v) => v === "NC" || v === "✗";
const initial = (s) => (String(s || "").trim()[0] || "?").toUpperCase();

/** C / NC as a small square pill (older sheets: √ / ✗). */
function Tick({ v, title }) {
  const bad = isNC(v);
  const empty = !v;
  return (
    <span
      title={title ? `${title}: ${v || "—"}` : undefined}
      style={{
        display:"inline-flex", alignItems:"center", justifyContent:"center",
        minWidth:22, height:22, padding:"0 4px", margin:"0 2px", borderRadius:5,
        fontWeight:700, fontSize:11,
        background: empty ? "#f8fafc" : bad ? "#fee2e2" : "#ecfdf5",
        color: empty ? "#cbd5e1" : bad ? "#b91c1c" : "#047857",
        border: `1px solid ${empty ? "#e2e8f0" : bad ? "#fca5a5" : "#a7f3d0"}`,
      }}
    >{v || "—"}</span>
  );
}

/** Food temperature badge — light blue chilled, dark blue frozen, red above 5 °C. */
function TempBadge({ v }) {
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return <span style={{ color:"#94a3b8" }}>—</span>;
  const frozen = n <= -10;
  const warm = n > 5;
  const style = frozen
    ? { background:"#1e40af", color:"#fff", border:"1px solid #1e3a8a" }
    : warm
      ? { background:"#fee2e2", color:"#b91c1c", border:"1px solid #fca5a5" }
      : { background:"#dbeafe", color:"#1e40af", border:"1px solid #bfdbfe" };
  return (
    <span style={{ ...style, display:"inline-block", padding:"3px 8px", borderRadius:6, fontWeight:700, fontSize:12, whiteSpace:"nowrap" }}>
      {v} °C
    </span>
  );
}

function Kpi({ icon, label, value, sub, pill, valueColor, small = false }) {
  return (
    <div style={S.kpi}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:8 }}>
        <div style={{ fontSize:13, fontWeight:600, color:"#334155" }}>{label}</div>
        <span style={{ fontSize:18, lineHeight:1 }}>{icon}</span>
      </div>
      <div style={{ fontSize: small ? 14 : 20, fontWeight:800, color: valueColor || "#0f172a", marginTop:8, lineHeight:1.3 }}>{value}</div>
      {sub && <div style={{ fontSize:12, color:"#64748b", marginTop:4, lineHeight:1.4 }}>{sub}</div>}
      {pill && (
        <span style={{
          display:"inline-block", marginTop:6, padding:"2px 10px", borderRadius:999, fontSize:11, fontWeight:700,
          background: pill.bad ? "#fee2e2" : "#ecfdf5", color: pill.bad ? "#b91c1c" : "#047857",
          border: `1px solid ${pill.bad ? "#fca5a5" : "#a7f3d0"}`,
        }}>{pill.text}</span>
      )}
    </div>
  );
}

function Meta({ label, value }) {
  return (
    <div className="rlv19-meta-cell">
      <div style={{ fontSize:11, color:"#64748b", fontWeight:600 }}>{label}</div>
      <div style={{ fontSize:13.5, fontWeight:700, color:"#0f172a", marginTop:3 }}>{value || "—"}</div>
    </div>
  );
}

/* ===== Soft Sky look ===== */
const S = {
  shell: { background:"#f8fafc", borderRadius:16, padding:18, color:"#0f172a" },
  logo: { width:48, height:48, objectFit:"contain", borderRadius:10, background:"#fff", border:"1px solid #e2e8f0" },
  title: { fontWeight:800, fontSize:24, lineHeight:1.2 },
  subtitle: { fontSize:14, color:"#475569", marginTop:3 },
  btnBase: {},
  btnViolet: { background:"#7c3aed", color:"#fff", border:"1px solid #6d28d9", borderRadius:8, padding:"8px 14px", fontWeight:700, fontSize:13, cursor:"pointer" },
  btnGreen: { background:"#16a34a", color:"#fff", border:"1px solid #15803d", borderRadius:8, padding:"8px 14px", fontWeight:700, fontSize:13, cursor:"pointer" },
  btnGreenLink: { background:"#16a34a", color:"#fff", border:"1px solid #15803d", borderRadius:8, padding:"8px 14px", fontWeight:700, fontSize:13, textDecoration:"none", display:"inline-block" },
  btnGhost: { background:"#fff", color:"#0f172a", border:"1px solid #cbd5e1", borderRadius:8, padding:"8px 14px", fontWeight:700, fontSize:13, cursor:"pointer" },
  btnDanger: { background:"#fef2f2", color:"#b91c1c", border:"1px solid #fca5a5", borderRadius:8, padding:"8px 14px", fontWeight:700, fontSize:13, cursor:"pointer" },
  menuBackdrop: { position:"fixed", inset:0, zIndex:40 },
  menu: {
    position:"absolute", top:"calc(100% + 6px)", zIndex:41, minWidth:190, background:"#fff",
    border:"1px solid #e2e8f0", borderRadius:10, boxShadow:"0 12px 30px rgba(15,23,42,0.14)", overflow:"hidden",
  },
  searchCard: {
    display:"flex", alignItems:"center", gap:10, flexWrap:"wrap",
    padding:"8px 12px", marginBottom:16, borderRadius:10, background:"#fff", border:"1px solid #e2e8f0",
  },
  searchInput: {
    flex:"1 1 360px", minWidth:200, border:"none", outline:"none", fontSize:14,
    padding:"6px 4px", background:"transparent", color:"#0f172a",
  },
  clearBtn: {
    border:"1px solid #cbd5e1", background:"#fff", color:"#475569", borderRadius:999,
    width:28, height:28, cursor:"pointer", fontWeight:800,
  },
  searchCount: { marginInlineStart:"auto", fontSize:13, fontWeight:600, color:"#475569" },
  card: {
    background:"#fff", border:"1px solid #e2e8f0", borderRadius:12, padding:14,
    boxShadow:"0 1px 3px rgba(15,23,42,0.04)",
  },
  cardTitle: { fontWeight:700, fontSize:14, color:"#0f172a", marginBottom:10 },
  sectionTitle: { fontWeight:700, fontSize:17, color:"#0f172a", marginBottom:12 },
  muted: { color:"#64748b", fontSize:13 },
  hitTag: {
    fontSize:11, fontWeight:700, color:"#4f46e5", background:"#eef2ff",
    border:"1px solid #c7d2fe", borderRadius:999, padding:"1px 7px",
  },
  kpi: { background:"#fff", border:"1px solid #e2e8f0", borderRadius:12, padding:"14px 14px", boxShadow:"0 1px 3px rgba(15,23,42,0.04)", minWidth:0 },
  checksSub: { fontSize:9.5, fontWeight:500, color:"#64748b", marginTop:2, whiteSpace:"nowrap" },
  avatar: {
    flex:"0 0 auto", width:24, height:24, borderRadius:999, display:"inline-flex", alignItems:"center", justifyContent:"center",
    background:"#e0f2fe", color:"#0369a1", fontWeight:800, fontSize:11, border:"1px solid #bae6fd",
  },
  legend: {
    flex:"1 1 480px", display:"grid", gap:6, fontSize:12, color:"#334155", lineHeight:1.5,
    background:"#fff", border:"1px solid #e2e8f0", borderRadius:10, padding:"10px 12px",
  },
  verify: { flex:"0 1 280px", minWidth:220, background:"#fff", border:"1px solid #e2e8f0", borderRadius:10, padding:"10px 14px" },
  input: { width:"100%", border:"1px solid #c7d2fe", borderRadius:6, padding:"4px 6px", boxSizing:"border-box", fontFamily:"inherit" },
};

const RLV_CSS = `
.rlv19-head { display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap; margin-bottom:14px; }
.rlv19-grid { display:grid; grid-template-columns: 250px minmax(0,1fr); gap:16px; align-items:start; }
@media (max-width: 1000px) { .rlv19-grid { grid-template-columns: 1fr; } }
.rlv19-kpis { display:grid; grid-template-columns: repeat(5, minmax(0,1fr)); gap:12px; margin-bottom:16px; }
@media (max-width: 1200px) { .rlv19-kpis { grid-template-columns: repeat(3, minmax(0,1fr)); } }
@media (max-width: 700px) { .rlv19-kpis { grid-template-columns: repeat(2, minmax(0,1fr)); } }
.rlv19-meta { display:grid; grid-template-columns: repeat(auto-fit, minmax(150px,1fr)); border:1px solid #e2e8f0; border-radius:10px; background:#f8fafc; margin-bottom:14px; }
.rlv19-meta-cell { padding:10px 14px; border-inline-end:1px solid #e2e8f0; min-width:0; }
.rlv19-meta-cell:last-child { border-inline-end:none; }
.rlv19-scroll { overflow-x:auto; -webkit-overflow-scrolling:touch; }
.rlv19-table { width:100%; border-collapse:collapse; font-size:12.5px; }
.rlv19-table th { background:#f1f5f9; color:#334155; font-weight:700; text-align:start; padding:10px 8px; border-bottom:1px solid #e2e8f0; vertical-align:bottom; }
.rlv19-table td { padding:9px 8px; border-bottom:1px solid #eef2f7; vertical-align:middle; color:#334155; }
.rlv19-table tbody tr:hover td { background:#f8fbff; }
.rlv19-table tbody tr.is-nc td { background:#fff7f7; }
.rlv19-table tbody tr.is-nc td:first-child { box-shadow: inset 3px 0 0 #ef4444; }
.rlv19-edit tbody tr.rlv19-match td { background:#fef9c3; }
.rlv19-mark { background:#fde68a; color:inherit; padding:0 1px; border-radius:3px; }
.rlv19-foot { display:flex; gap:12px; flex-wrap:wrap; margin-top:14px; align-items:stretch; }
.rlv19-hit { display:block; width:100%; text-align:start; padding:8px 10px; border:none; border-bottom:1px solid #eef2f7; background:transparent; cursor:pointer; font-size:13px; font-family:inherit; }
.rlv19-hit:hover { background:#f0f9ff; }
.rlv19-hit.is-active { background:#e0f2fe; }
.rlv19-chip { border:1px solid #cbd5e1; background:#fff; color:#334155; border-radius:999px; padding:4px 11px; font-size:12px; font-weight:600; cursor:pointer; font-family:inherit; }
.rlv19-chip.is-on { background:#e0f2fe; border-color:#7dd3fc; color:#075985; }
.rlv19-chip.is-bad:not(.is-on) { color:#b91c1c; border-color:#fca5a5; }
.rlv19-mi { display:block; width:100%; text-align:start; padding:10px 14px; border:none; background:#fff; cursor:pointer; font-size:13px; font-weight:600; color:#0f172a; font-family:inherit; }
.rlv19-mi:hover { background:#f1f5f9; }
.rlv19 button:disabled, .rlv19-mi:disabled { opacity:.5; cursor:not-allowed; }
`;
