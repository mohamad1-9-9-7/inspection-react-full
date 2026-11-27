// src/pages/ohc/exportOhcExcel.js
// Professional .xlsx export for the OHC certificates register (/ohc/view).
// Sheet 1 "Certificates": title block, KPI strip, styled table (real dates,
// colour-coded status / days left, frozen header, auto-filter, print setup).
// Sheet 2 "Summary": status counts + compliance % per branch, job, nationality.

const ARGB = {
  navy: "FF1E3A5F",
  title: "FF0F2A47",
  muted: "FF64748B",
  white: "FFFFFFFF",
  zebra: "FFF5F8FC",
  border: "FFCBD5E1",
  total: "FFE2E8F0",
  band: "FFEFF6FF",
};

const STATUS = {
  expired: { label: "Expired", fill: "FFFEE2E2", font: "FFB91C1C" },
  expiring_soon: { label: "≤ 30 Days", fill: "FFFFEDD5", font: "FFC2410C" },
  expiring: { label: "≤ 90 Days", fill: "FFFEF9C3", font: "FFA16207" },
  valid: { label: "Valid", fill: "FFDCFCE7", font: "FF15803D" },
  no_expiry: { label: "No Expiry", fill: "FFF1F5F9", font: "FF475569" },
  outside: { label: "Outside Dubai", fill: "FFE0F2FE", font: "FF0369A1" },
  left: { label: "Left Company", fill: "FFF1F5F9", font: "FF64748B" },
};
const STATUS_ORDER = ["expired", "expiring_soon", "expiring", "valid", "no_expiry", "outside", "left"];

const solid = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const thin = { style: "thin", color: { argb: ARGB.border } };
const box = { top: thin, left: thin, bottom: thin, right: thin };

const statusKeyOf = (r) => (r.leftCompany ? "left" : r.outsideDubai ? "outside" : r.status?.key || "no_expiry");
const statusText = (r) =>
  r.leftCompany ? "Left Company" : r.outsideDubai ? "Outside Dubai (Exempt)" : r.status?.label || "";

function toExcelDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
}

const COLUMNS = [
  { label: "#", width: 6, align: "center", value: (r, i) => i + 1 },
  { label: "Employee No.", width: 14, align: "center", value: (r) => r.appNo || "" },
  { label: "Employee Name", width: 32, value: (r) => r.name || "" },
  { label: "Nationality", width: 16, value: (r) => r.nationality || "" },
  { label: "Occupation", width: 22, value: (r) => r.job || "" },
  { label: "Branch", width: 20, value: (r) => r.branch || "" },
  { label: "Issue Date", width: 13, type: "date", value: (r) => r.issueDate },
  { label: "Expiry Date", width: 13, type: "date", value: (r) => r.expiryDate, statusTint: true },
  { label: "Days Left", width: 11, type: "number", value: (r) => r.status?.days, statusTint: true },
  { label: "Status", width: 22, type: "status", value: statusText },
  { label: "Result", width: 13, align: "center", value: (r) => r.result || "" },
  { label: "Outside Dubai", width: 13, align: "center", value: (r) => (r.outsideDubai ? "Yes" : "No") },
  { label: "Left Company", width: 13, align: "center", value: (r) => (r.leftCompany ? "Yes" : "No") },
];

function writeTitle(ws, ncols, title, subtitle, filtersText) {
  ws.mergeCells(1, 1, 1, ncols);
  const t = ws.getCell(1, 1);
  t.value = title;
  t.font = { bold: true, size: 16, color: { argb: ARGB.white } };
  t.fill = solid(ARGB.navy);
  t.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 30;

  ws.mergeCells(2, 1, 2, ncols);
  const s = ws.getCell(2, 1);
  s.value = subtitle;
  s.font = { size: 10, color: { argb: ARGB.muted } };
  s.alignment = { indent: 1 };

  ws.mergeCells(3, 1, 3, ncols);
  const f = ws.getCell(3, 1);
  f.value = `Filters: ${filtersText || "None (all records)"}`;
  f.font = { size: 10, italic: true, color: { argb: ARGB.muted } };
  f.alignment = { indent: 1, wrapText: true };
}

function styleHeader(ws, rowNo, ncols) {
  const row = ws.getRow(rowNo);
  row.height = 26;
  for (let c = 1; c <= ncols; c++) {
    const cell = row.getCell(c);
    cell.fill = solid(ARGB.navy);
    cell.font = { bold: true, color: { argb: ARGB.white }, size: 11 };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = box;
  }
}

/** KPI strip: label row + value row, each KPI spanning a pair of columns. */
function writeKpis(ws, startRow, ncols, rows) {
  const count = (k) => rows.filter((r) => statusKeyOf(r) === k).length;
  const active = rows.filter((r) => !r.leftCompany && !r.outsideDubai && r.status?.key !== "no_expiry").length;
  const expired = count("expired");
  const kpis = [
    { label: "Total", value: rows.length, font: ARGB.title, fill: ARGB.band },
    { label: "Valid", value: count("valid"), ...STATUS.valid },
    { label: "≤ 90 Days", value: count("expiring"), ...STATUS.expiring },
    { label: "≤ 30 Days", value: count("expiring_soon"), ...STATUS.expiring_soon },
    { label: "Expired", value: expired, ...STATUS.expired },
    { label: "Compliance", value: active ? (active - expired) / active : "", pct: true, font: ARGB.title, fill: ARGB.band },
  ];
  const span = Math.max(1, Math.floor(ncols / kpis.length));
  kpis.forEach((k, i) => {
    const c1 = 1 + i * span;
    const c2 = i === kpis.length - 1 ? ncols : c1 + span - 1;
    ws.mergeCells(startRow, c1, startRow, c2);
    ws.mergeCells(startRow + 1, c1, startRow + 1, c2);
    const l = ws.getCell(startRow, c1);
    l.value = k.label.toUpperCase();
    l.font = { bold: true, size: 9, color: { argb: ARGB.muted } };
    l.alignment = { horizontal: "center", vertical: "middle" };
    l.fill = solid(k.fill);
    const v = ws.getCell(startRow + 1, c1);
    v.value = k.value;
    if (k.pct) v.numFmt = "0%";
    v.font = { bold: true, size: 16, color: { argb: k.font } };
    v.alignment = { horizontal: "center", vertical: "middle" };
    v.fill = solid(k.fill);
    for (let c = c1; c <= c2; c++) {
      ws.getCell(startRow, c).border = { top: thin, left: c === c1 ? thin : undefined, right: c === c2 ? thin : undefined };
      ws.getCell(startRow + 1, c).border = { bottom: thin, left: c === c1 ? thin : undefined, right: c === c2 ? thin : undefined };
    }
  });
  ws.getRow(startRow).height = 16;
  ws.getRow(startRow + 1).height = 28;
}

function writeListSheet(ws, rows, meta) {
  const ncols = COLUMNS.length;
  ws.columns = COLUMNS.map((c) => ({ width: c.width }));
  writeTitle(ws, ncols, meta.title, meta.subtitle, meta.filtersText);
  writeKpis(ws, 5, ncols, rows);

  const headerRow = 8;
  const hr = ws.getRow(headerRow);
  COLUMNS.forEach((c, i) => (hr.getCell(i + 1).value = c.label));
  styleHeader(ws, headerRow, ncols);

  rows.forEach((row, idx) => {
    const xr = ws.getRow(headerRow + 1 + idx);
    xr.height = 18;
    const sk = statusKeyOf(row);
    const st = STATUS[sk];
    const zebra = idx % 2 === 1;
    COLUMNS.forEach((col, i) => {
      const cell = xr.getCell(i + 1);
      const v = col.value(row, idx);
      if (col.type === "date") {
        const dt = toExcelDate(v);
        cell.value = dt || v || "";
        if (dt) cell.numFmt = "dd/mm/yyyy";
        cell.alignment = { horizontal: "center", vertical: "middle" };
      } else if (col.type === "number") {
        cell.value = v === null || v === undefined || v === "" ? "" : Number(v);
        cell.alignment = { horizontal: "center", vertical: "middle" };
      } else {
        cell.value = v ?? "";
        cell.alignment = { horizontal: col.align || (col.type === "status" ? "center" : "left"), vertical: "middle" };
      }
      cell.border = box;
      if (zebra) cell.fill = solid(ARGB.zebra);
      if (col.type === "status" && st) {
        cell.fill = solid(st.fill);
        cell.font = { bold: true, color: { argb: st.font } };
      } else if (col.statusTint && st && ["expired", "expiring_soon", "expiring"].includes(sk)) {
        cell.font = { bold: true, color: { argb: st.font } };
      } else if (row.leftCompany) {
        cell.font = { color: { argb: ARGB.muted } };
      }
    });
  });

  const tr = headerRow + 1 + rows.length;
  ws.mergeCells(tr, 1, tr, 3);
  ws.getCell(tr, 1).value = `Total records: ${rows.length}`;
  for (let c = 1; c <= ncols; c++) {
    const cell = ws.getCell(tr, c);
    cell.font = { bold: true, color: { argb: ARGB.title } };
    cell.fill = solid(ARGB.total);
    cell.border = box;
  }

  ws.views = [{ state: "frozen", ySplit: headerRow, xSplit: 3, showGridLines: false }];
  if (rows.length) {
    ws.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: headerRow + rows.length, column: ncols } };
  }
  ws.pageSetup = {
    orientation: "landscape",
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: `${headerRow}:${headerRow}`,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.3, footer: 0.3 },
  };
  ws.headerFooter = { oddFooter: "&LOHC Certificates Register&CPrinted &D&RPage &P of &N" };
}

function writeSummarySheet(ws, rows, meta) {
  const keys = STATUS_ORDER;
  const ncols = keys.length + 3;
  ws.columns = [{ width: 30 }, ...keys.map(() => ({ width: 13 })), { width: 10 }, { width: 14 }];
  writeTitle(ws, ncols, `${meta.title} — Summary`, meta.subtitle, meta.filtersText);

  let r = 5;
  const block = (title, keyFn) => {
    const groups = new Map();
    rows.forEach((x) => {
      const g = String(keyFn(x) || "").trim() || "—";
      const cur = groups.get(g) || Object.fromEntries(keys.map((k) => [k, 0]));
      cur[statusKeyOf(x)] += 1;
      groups.set(g, cur);
    });
    const hr = ws.getRow(r);
    [title, ...keys.map((k) => STATUS[k].label), "Total", "Compliance %"].forEach((h, i) => (hr.getCell(i + 1).value = h));
    styleHeader(ws, r, ncols);
    hr.getCell(1).alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    r++;

    const totals = Object.fromEntries(keys.map((k) => [k, 0]));
    const writeLine = (label, v, isTotal, zebra) => {
      const xr = ws.getRow(r);
      xr.getCell(1).value = label;
      xr.getCell(1).alignment = { indent: 1 };
      keys.forEach((k, i) => {
        const cell = xr.getCell(i + 2);
        cell.value = v[k] || 0;
        cell.alignment = { horizontal: "center" };
        if (!isTotal && v[k]) {
          cell.fill = solid(STATUS[k].fill);
          cell.font = { bold: true, color: { argb: STATUS[k].font } };
        }
      });
      const total = keys.reduce((s, k) => s + (v[k] || 0), 0);
      const measured = (v.expired || 0) + (v.expiring_soon || 0) + (v.expiring || 0) + (v.valid || 0);
      xr.getCell(keys.length + 2).value = total;
      xr.getCell(keys.length + 2).alignment = { horizontal: "center" };
      const pc = xr.getCell(keys.length + 3);
      pc.value = measured ? (measured - (v.expired || 0)) / measured : "";
      pc.numFmt = "0%";
      pc.alignment = { horizontal: "center" };
      for (let c = 1; c <= ncols; c++) {
        const cell = xr.getCell(c);
        cell.border = box;
        if (isTotal) {
          cell.font = { bold: true, color: { argb: ARGB.title } };
          cell.fill = solid(ARGB.total);
        } else if (zebra && !cell.fill) {
          cell.fill = solid(ARGB.zebra);
        }
      }
      r++;
    };

    Array.from(groups.keys())
      .sort((a, b) => a.localeCompare(b))
      .forEach((g, i) => {
        const v = groups.get(g);
        keys.forEach((k) => (totals[k] += v[k] || 0));
        writeLine(g, v, false, i % 2 === 1);
      });
    writeLine("Total", totals, true, false);
    r += 2;
  };

  block("Branch", (x) => x.branch);
  block("Occupation", (x) => x.job);
  block("Nationality", (x) => x.nationality);

  ws.getCell(r, 1).value =
    "Compliance % = certificates not expired ÷ certificates with an expiry date (Outside Dubai, Left Company and No Expiry are excluded).";
  ws.getCell(r, 1).font = { size: 9, italic: true, color: { argb: ARGB.muted } };
  ws.views = [{ showGridLines: false }];
  ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
}

/**
 * rows: the enriched, filtered rows shown on /ohc/view (in their on-screen order).
 * meta: { filtersText }
 */
export async function exportOhcExcel(rows, meta = {}) {
  const mod = await import("exceljs");
  const ExcelJS = mod.default || mod;
  const wb = new ExcelJS.Workbook();
  wb.creator = "OHC Certificates Register";
  wb.created = new Date();

  const full = {
    title: "OHC — Occupational Health Certificates Register",
    subtitle: `Generated: ${new Date().toLocaleString("en-GB")}   ·   Records: ${rows.length}`,
    filtersText: meta.filtersText || "",
  };
  writeListSheet(wb.addWorksheet("Certificates", { properties: { tabColor: { argb: ARGB.navy } } }), rows, full);
  writeSummarySheet(wb.addWorksheet("Summary", { properties: { tabColor: { argb: "FF10B981" } } }), rows, full);

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `OHC_Certificates_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
