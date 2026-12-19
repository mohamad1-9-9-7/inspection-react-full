// src/pages/monitor/branches/pos19/view pos 19/ReceivingLogView.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import kitchenLogo from "../../../../../assets/almawashi-logo.jpg";
import ReportHeader from "../_shared/ReportHeader";
import API_BASE from "../../../../../config/api";
import { listReportDates, getReportByDate, invalidateReportDates } from "../_shared/reportsApi";
import SignatureName from "../../../../shared/SignatureName";
import { canEdit, canDelete } from "../../../../../utils/perms";
import { colorBtn } from "../_shared/viewUi";
import { vehicleTempSummary, vehicleTempValue, applyVehicleTemp } from "../../_shared/vehicleTemp";
import RemarkPhotos from "../../_shared/RemarkPhotos";
import { DateTreeSidebar } from "../../_shared/branchViewKit";
import { listReports, payloadOf } from "../../_shared/reportApi";



const TYPE   = "pos19_receiving_log_butchery";
const BRANCH = "POS 19";

const TICK_COLS = [
  { key: "vehicleClean",   label: "Vehicle clean" },
  { key: "handlerHygiene", label: "Food handler hygiene" },
  { key: "appearanceOK",   label: "Appearance" },
  { key: "firmnessOK",     label: "Firmness" },
  { key: "smellOK",        label: "Smell" },
  { key: "packagingGood",  label: "Packaging good/undamaged/clean/no pests" },
];

/* ===== Helpers & styles ===== */
const safe = (v) => (v ?? "");
const getId = (r) => r?.id || r?._id || r?.payload?.id || r?.payload?._id;
const btn = (bg) => colorBtn(bg);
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
        out.push({ key: `m-${p.reportDate}`, date: p.reportDate, tag: "Header", label: "Header match (branch / verified by / vehicle °C)" });
      }
      (Array.isArray(p.entries) ? p.entries : []).filter(isFilledRow).forEach((r, i) => {
        if (rowHaystack(r).includes(q)) {
          out.push({
            key: `r-${p.reportDate}-${i}`,
            date: p.reportDate,
            tag: r.itemCode || "Row",
            label: `${safe(r.supplier) || "—"} — ${safe(r.foodItem) || "—"}${r.expiryDate ? ` (Exp: ${formatDMY(r.expiryDate)})` : ""}`,
          });
        }
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allPayloads, q]);

  const filledRows = useMemo(
    () => (record?.payload?.entries || []).filter(isFilledRow),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [record]
  );

  const headerHit = !!q && metaHaystack(record?.payload || {}).includes(q);
  const rowMatches = (r) => !q || headerHit || rowHaystack(r).includes(q);
  const viewRows = filledRows.filter(rowMatches);

  /* ====== Day summary ====== */
  const stats = useMemo(() => {
    const suppliers = new Set(filledRows.map((r) => norm(r.supplier)).filter(Boolean));
    let nc = 0;
    filledRows.forEach((r) => TICK_COLS.forEach((c) => { if (isNC(r[c.key])) nc++; }));
    const reportDate = record?.payload?.reportDate || "";
    const expired = filledRows.filter((r) => r.expiryDate && reportDate && String(r.expiryDate) < reportDate).length;
    return { items: filledRows.length, suppliers: suppliers.size, nc, expired };
  }, [filledRows, record]);

  const reportDateISO = record?.payload?.reportDate || date;

  /* ====== UI ====== */
  return (
    <div className="rlv19" style={S.shell}>
      <style>{RLV_CSS}</style>

      {/* Top bar */}
      <div style={S.topBar}>
        <div style={{ display:"flex", alignItems:"center", gap:12, minWidth:0 }}>
          <img src={kitchenLogo} alt="Al Mawashi" style={{ width:52, height:52, objectFit:"contain", borderRadius:12, background:"#fff", border:"1px solid #dbeafe" }} />
          <div style={{ minWidth:0 }}>
            <div style={S.title}>📦 Receiving Log (Butchery)</div>
            <div style={S.subtitle}>Al Warqa Kitchen · POS 19 · {formatDMY(reportDateISO) || "—"}</div>
          </div>
        </div>

        <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
          {canEdit("daily") && (
            <button onClick={toggleEdit} disabled={!record} style={btn(editing ? "#6b7280" : "#7c3aed")}>
              {editing ? "✖ Cancel Edit" : "✏️ Edit"}
            </button>
          )}
          {editing && (
            <button onClick={saveEdit} style={btn("#10b981")}>💾 Save Changes</button>
          )}
          {canDelete("daily") && (
            <button onClick={handleDelete} disabled={!record} style={btn("#dc2626")} data-delete-action="true">🗑️ Delete</button>
          )}
          <span style={S.divider} />
          <button onClick={exportXLSX} disabled={!record} style={btn("#0ea5e9")}>XLSX</button>
          <button onClick={exportPDF} disabled={!record} style={btn("#374151")}>PDF</button>
          <button onClick={exportJSON} disabled={!record} style={btn("#0284c7")}>JSON</button>
          <label style={{ ...btn("#059669"), display:"inline-flex", alignItems:"center" }}>
            Import
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={(e)=>importJSON(e.target.files?.[0])}
              style={{ display:"none" }}
            />
          </label>
        </div>
      </div>

      {/* Search */}
      <div style={S.searchCard}>
        <span style={{ fontSize:18 }}>🔎</span>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search all days: supplier, item code, food item, invoice, lot, origin, remarks, received by…"
          style={S.searchInput}
          aria-label="Search receiving log"
        />
        {search && (
          <button onClick={() => setSearch("")} style={S.clearBtn} title="Clear search">✕</button>
        )}
        <div style={S.searchCount}>
          {!q ? "Type to search every saved day"
            : payloadsLoading ? "Searching…"
            : <>
                <b style={{ color:"#0369a1" }}>{globalResults.length}</b> match{globalResults.length === 1 ? "" : "es"} in all days
                {record && <> · <b style={{ color:"#0369a1" }}>{headerHit ? filledRows.length : viewRows.length}</b> in this day</>}
              </>}
        </div>
      </div>

      {/* Layout */}
      <div className="rlv19-grid">
        {/* Sidebar: search results + date tree */}
        <div style={{ minWidth:0, display:"flex", flexDirection:"column", gap:12 }}>
          {q && (
            <div style={S.card}>
              <div style={S.cardTitle}>🧭 Results in all days</div>
              {payloadsLoading ? (
                <div style={S.muted}>Loading saved days…</div>
              ) : globalResults.length === 0 ? (
                <div style={{ ...S.muted, color:"#b91c1c" }}>No matches across all days.</div>
              ) : (
                <div style={{ maxHeight:300, overflowY:"auto", margin:"0 -6px" }}>
                  {globalResults.slice(0, 200).map((g) => (
                    <button
                      key={g.key}
                      onClick={() => setDate(g.date)}
                      className={`rlv19-hit${g.date === date ? " is-active" : ""}`}
                      title="Open this day"
                    >
                      <div style={{ display:"flex", alignItems:"center", gap:6, fontWeight:800, color:"#0b1f4d" }}>
                        {formatDMY(g.date)}
                        <span style={S.hitTag}>{g.tag}</span>
                      </div>
                      <div style={{ color:"#475569", marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                        <Hi text={g.label} q={search} />
                      </div>
                    </button>
                  ))}
                  {globalResults.length > 200 && (
                    <div style={{ ...S.muted, padding:"6px 10px" }}>Showing first 200 — refine the search.</div>
                  )}
                </div>
              )}
            </div>
          )}

          <DateTreeSidebar
            items={allDates.map((d) => ({ key: d, dateISO: d, label: formatDMY(d) }))}
            activeKey={date}
            onPick={(it) => setDate(it.dateISO)}
            title="📅 Report dates"
            emptyText="No saved reports yet."
            maxHeight={520}
          />
        </div>

        {/* Report content */}
        <div style={{ minWidth: 0 }}>
          {loading && <div style={{ ...S.card, ...S.muted, textAlign:"center" }}>Loading…</div>}
          {err && <div style={{ ...S.card, color:"#b91c1c", fontWeight:700 }}>{err}</div>}

          {!loading && !err && !record && (
            <div style={{ ...S.card, textAlign:"center", padding:28, color:"#64748b", borderStyle:"dashed" }}>
              <div style={{ fontSize:30 }}>📭</div>
              <div style={{ fontWeight:800, marginTop:6 }}>No report for {formatDMY(date)}.</div>
              <div style={{ fontSize:13, marginTop:4 }}>Pick another day from the date tree.</div>
            </div>
          )}

          {record && !loading && (
            <>
              {/* Summary chips */}
              <div className="rlv19-kpis">
                <Kpi label="Items received" value={stats.items} color="#0369a1" />
                <Kpi label="Suppliers" value={stats.suppliers} color="#7c3aed" />
                <Kpi label="NC checks" value={stats.nc} color={stats.nc ? "#dc2626" : "#16a34a"} />
                <Kpi label="Expired on arrival" value={stats.expired} color={stats.expired ? "#dc2626" : "#16a34a"} />
                <Kpi label="Vehicle °C" value={vehicleTempSummary(record.payload || {}) || "—"} color="#0f766e" small />
              </div>

              <div style={{ ...S.card, padding:12 }}>
                <div className="rlv19-scroll">
                  <div ref={reportRef} style={{ width: "max-content", minWidth: "100%", boxSizing: "border-box", background:"#fff", padding:4 }}>
                    {/* Info band */}
                    <ReportHeader
                      title="Receiving Log (Butchery)"
                      fields={[
                        { label: "Report Date",    value: safe(record.payload?.reportDate) },
                        { label: "Branch",         value: safe(record.payload?.branch) },
                        { label: "Form Ref",       value: safe(record.payload?.formRef || "FS-HACCP/Al Warqa Kitchen/RCV/06") },
                        { label: "Classification", value: safe(record.payload?.classification || "Official") },
                        editing
                          ? { label: "Vehicle Temp (°C)", type: "number", value: editVehicleTemp, onChange: setEditVehicleTemp }
                          : { label: "Vehicle Temp (°C)", value: vehicleTempSummary(record.payload || {}) || "—" },
                      ]}
                    />

                    {/* Table */}
                    <table style={gridStyle} className="rlv19-table">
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
                        {!editing ? (
                          viewRows.length === 0 ? (
                            <tr>
                              <td colSpan={17} style={{ ...tdCell, padding:18, color:"#64748b" }}>
                                {q ? <>No rows in this day match <b>“{search}”</b>.</> : "No rows saved."}
                              </td>
                            </tr>
                          ) : viewRows.map((r, idx) => {
                            const expired = r.expiryDate && reportDateISO && String(r.expiryDate) < reportDateISO;
                            return (
                              <tr key={idx}>
                                <td style={{ ...tdCell, textAlign:"left" }}><Hi text={safe(r.supplier)} q={search} /></td>
                                <td style={{ ...tdCell, fontWeight: 800, color: "#4f46e5" }}><Hi text={safe(r.itemCode)} q={search} /></td>
                                <td style={{ ...tdCell, textAlign:"left", fontWeight:600 }}><Hi text={safe(r.foodItem)} q={search} /></td>
                                <td style={{ ...tdCell, fontWeight:700 }}>{safe(r.foodTemp) !== "" ? r.foodTemp : "—"}</td>
                                {TICK_COLS.map((c) => (
                                  <td key={c.key} style={tdCell}><Tick v={r[c.key]} /></td>
                                ))}
                                <td style={tdCell}><Hi text={safe(r.countryOfOrigin)} q={search} /></td>
                                <td style={tdCell}>{formatDMY(safe(r.productionDate))}</td>
                                <td style={{ ...tdCell, ...(expired ? { color:"#b91c1c", fontWeight:800, background:"#fef2f2" } : null) }} title={expired ? "Expired before the receiving date" : ""}>
                                  {formatDMY(safe(r.expiryDate))}{expired && " ⚠️"}
                                </td>
                                <td style={{ ...tdCell, fontWeight: 800, color: "#312e81", whiteSpace: "nowrap" }}><Hi text={safe(r.lotNo) || "—"} q={search} /></td>
                                <td style={tdCell}><Hi text={safe(r.invoiceNo)} q={search} /></td>
                                <td style={{ ...tdCell, textAlign:"left" }}><Hi text={safe(r.remarks)} q={search} /><RemarkPhotos row={r} /></td>
                                <td style={tdCell}><Hi text={safe(r.receivedBy)} q={search} /></td>
                              </tr>
                            );
                          })
                        ) : (
                          editRows.map((r, idx) => (
                            <tr key={idx} className={q && isFilledRow(r) && rowMatches(r) ? "rlv19-match" : undefined}>
                              <td style={tdCell}>
                                <input type="text" value={r.supplier || ""}
                                  onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], supplier:e.target.value}; return n; })}
                                  style={S.input}
                                />
                              </td>
                              <td style={tdCell}>
                                <input type="text" value={r.itemCode || ""}
                                  onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], itemCode:e.target.value}; return n; })}
                                  style={S.input}
                                />
                              </td>
                              <td style={tdCell}>
                                <input type="text" value={r.foodItem || ""}
                                  onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], foodItem:e.target.value}; return n; })}
                                  style={S.input}
                                />
                              </td>
                              <td style={tdCell}>
                                <input type="number" step="0.1" value={r.foodTemp || ""}
                                  onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], foodTemp:e.target.value}; return n; })}
                                  style={S.input}
                                />
                              </td>
                              {TICK_COLS.map((c) => (
                                <td key={c.key} style={tdCell}>
                                  <select value={r[c.key] || ""}
                                    onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], [c.key]:e.target.value}; return n; })}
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
                                <input type="text" value={r.countryOfOrigin || ""}
                                  onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], countryOfOrigin:e.target.value}; return n; })}
                                  style={S.input}
                                />
                              </td>
                              <td style={tdCell}>
                                <input type="date" value={r.productionDate || ""}
                                  onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], productionDate:e.target.value}; return n; })}
                                  style={S.input}
                                />
                              </td>
                              <td style={tdCell}>
                                <input type="date" value={r.expiryDate || ""}
                                  onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], expiryDate:e.target.value}; return n; })}
                                  style={S.input}
                                />
                              </td>
                              <td style={{ ...tdCell, fontWeight: 800, color: "#312e81", whiteSpace: "nowrap" }} title="🔒">{r.lotNo || "—"}</td>
                              <td style={tdCell}>
                                <input type="text" value={r.invoiceNo || ""}
                                  onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], invoiceNo:e.target.value}; return n; })}
                                  style={S.input}
                                />
                              </td>
                              <td style={tdCell}>
                                <input type="text" value={r.remarks || ""}
                                  onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], remarks:e.target.value}; return n; })}
                                  style={S.input}
                                />
                              </td>
                              <td style={tdCell}>
                                <input type="text" value={r.receivedBy || ""}
                                  onChange={(e)=>setEditRows((prev)=>{ const n=[...prev]; n[idx]={...n[idx], receivedBy:e.target.value}; return n; })}
                                  style={S.input}
                                />
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>

                    {/* Legend */}
                    <div style={{ marginTop:10, fontSize:12, fontWeight:700, display:"flex", gap:12, alignItems:"center" }}>
                      Legend: <Tick v="C" /> Satisfactory <Tick v="NC" /> Needs Improvement
                    </div>

                    {/* Notes */}
                    <div style={S.notes}>
                      <div style={{ fontWeight:800, marginBottom:4 }}>Organoleptic Checks*</div>
                      <div>Appearance: Normal colour (Free from discoloration)</div>
                      <div>Firmness: Firm rather than soft.</div>
                      <div>Smell: Normal smell (No rancid or strange smell)</div>
                      <div style={{ marginTop:8 }}>
                        <strong>Note:</strong> For Chilled Food: Target ≤ 5°C; Critical Limit: 5°C (short deviations ≤ 15 minutes during transfer).&nbsp;
                        For Frozen Food: Target ≤ -18°C (RTE ≤ -18°C, Raw Frozen ≤ -10°C).&nbsp;
                        For Hot Food: Target ≥ 60°C; Critical Limit: 60°C.&nbsp;
                        Dry food, Low Risk: Receive cool/dry or ≤ 25°C, or as per product requirement.
                      </div>
                    </div>

                    {/* Footer */}
                    <div style={{ marginTop:14, display:"flex", alignItems:"center", gap:8, fontSize:12 }}>
                      <strong>Verified by:</strong>
                      {!editing ? (
                        <span style={{ display:"inline-block", minWidth:260, borderBottom:"2px solid #1e3a8a", lineHeight:"1.8" }}>
                          <SignatureName name={safe(record.payload?.verifiedBy)} underline={false} />
                        </span>
                      ) : (
                        <input value={editVerifiedBy} onChange={(e)=>setEditVerifiedBy(e.target.value)}
                          style={{ flex:"0 1 360px", border:"none", borderBottom:"2px solid #1e3a8a", padding:"4px 6px", outline:"none", fontSize:12, color:"#0b1f4d" }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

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
  return norm([p.branch, p.verifiedBy, p.reportDate, formatDMY(p.reportDate || ""), vehicleTempSummary(p)].join(" | "));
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

/** C / NC as a coloured pill (older sheets: √ / ✗). */
function Tick({ v }) {
  if (!v) return <span style={{ color:"#cbd5e1" }}>—</span>;
  const bad = isNC(v);
  return (
    <span style={{
      display:"inline-block", minWidth:30, padding:"2px 8px", borderRadius:999,
      fontWeight:800, fontSize:12,
      background: bad ? "#fee2e2" : "#dcfce7",
      color: bad ? "#b91c1c" : "#15803d",
      border: `1px solid ${bad ? "#fecaca" : "#bbf7d0"}`,
    }}>{v}</span>
  );
}

function Kpi({ label, value, color, small = false }) {
  return (
    <div style={S.kpi}>
      <div style={{ fontSize:11, fontWeight:800, color:"#64748b", textTransform:"uppercase", letterSpacing:0.4 }}>{label}</div>
      <div style={{ fontSize: small ? 15 : 24, fontWeight:900, color, marginTop:4, lineHeight:1.2, wordBreak:"break-word" }}>{value}</div>
    </div>
  );
}

/* ===== Soft Sky look ===== */
const S = {
  shell: {
    background: "linear-gradient(160deg,#f0f9ff 0%,#ffffff 45%,#f5f3ff 100%)",
    border: "1px solid #dbeafe", borderRadius: 16, padding: 16,
    color: "#0b1f4d", direction: "ltr",
  },
  topBar: {
    display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, flexWrap:"wrap",
    padding:"12px 14px", marginBottom:12, borderRadius:14, background:"#fff",
    border:"1px solid #dbeafe", boxShadow:"0 8px 24px rgba(14,165,233,0.08)",
  },
  title: { fontWeight:900, fontSize:20, lineHeight:1.2 },
  subtitle: { fontSize:13, fontWeight:600, color:"#64748b", marginTop:2 },
  divider: { width:1, height:26, background:"#e2e8f0", margin:"0 2px" },
  searchCard: {
    display:"flex", alignItems:"center", gap:10, flexWrap:"wrap",
    padding:"10px 14px", marginBottom:12, borderRadius:14, background:"#fff",
    border:"1px solid #bae6fd", boxShadow:"0 4px 16px rgba(14,165,233,0.07)",
  },
  searchInput: {
    flex:"1 1 360px", minWidth:200, border:"1px solid #bae6fd", borderRadius:10,
    padding:"10px 12px", outline:"none", fontSize:15, background:"#f8fafc", color:"#0b1f4d",
  },
  clearBtn: {
    border:"1px solid #cbd5e1", background:"#fff", color:"#475569", borderRadius:999,
    width:32, height:32, cursor:"pointer", fontWeight:800,
  },
  searchCount: { marginInlineStart:"auto", fontSize:13, fontWeight:700, color:"#475569" },
  card: {
    background:"#fff", border:"1px solid #dbeafe", borderRadius:14, padding:12,
    boxShadow:"0 4px 16px rgba(15,23,42,0.05)",
  },
  cardTitle: { fontWeight:900, color:"#075985", marginBottom:8 },
  muted: { color:"#64748b", fontSize:13 },
  hitTag: {
    fontSize:11, fontWeight:800, color:"#4f46e5", background:"#eef2ff",
    border:"1px solid #c7d2fe", borderRadius:999, padding:"1px 7px",
  },
  kpi: {
    background:"#fff", border:"1px solid #dbeafe", borderRadius:12, padding:"10px 12px",
    textAlign:"center", boxShadow:"0 2px 10px rgba(15,23,42,0.04)",
  },
  input: { width:"100%", border:"1px solid #c7d2fe", borderRadius:6, padding:"4px 6px", boxSizing:"border-box" },
  notes: {
    marginTop:10, fontSize:11, color:"#0b1f4d", maxWidth:1100,
    background:"#f8fafc", border:"1px solid #e2e8f0", borderRadius:10, padding:"10px 12px",
  },
};

const RLV_CSS = `
.rlv19-grid { display:grid; grid-template-columns: 260px minmax(0,1fr); gap:12px; align-items:start; }
@media (max-width: 980px) { .rlv19-grid { grid-template-columns: 1fr; } }
.rlv19-kpis { display:grid; grid-template-columns: repeat(auto-fit, minmax(140px,1fr)); gap:10px; margin-bottom:12px; }
.rlv19-scroll { overflow-x:auto; overflow-y:hidden; -webkit-overflow-scrolling:touch; }
.rlv19-table tbody tr:nth-child(even) td { background:#f8fbff; }
.rlv19-table tbody tr:hover td { background:#eef6ff; }
.rlv19-table tbody tr.rlv19-match td { background:#fef9c3; }
.rlv19-mark { background:#fde68a; color:inherit; padding:0 1px; border-radius:3px; }
.rlv19-hit { display:block; width:100%; text-align:left; padding:8px 10px; border:none; border-bottom:1px solid #eef2f7; background:transparent; cursor:pointer; font-size:13px; font-family:inherit; }
.rlv19-hit:hover { background:#f0f9ff; }
.rlv19-hit.is-active { background:linear-gradient(90deg,#e0f2fe,#ede9fe); }
.rlv19 button:disabled { opacity:.5; cursor:not-allowed; }
`;
