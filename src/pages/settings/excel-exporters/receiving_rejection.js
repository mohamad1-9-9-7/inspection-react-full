// src/pages/settings/excel-exporters/receiving_rejection.js
// Receiving Rejection report (every branch: ${prefix}_receiving_rejection).
// Mirrors src/pages/monitor/branches/_shared/ReceivingRejectionView.jsx — one
// record = one day's sheet = one worksheet, one row per refused product, the
// details/notes line under it, photos as links.

import {
  COLORS, BORDER_BLACK, fillSolid, center, left,
  addDocHeader, addFooter, formatDMY, extractDate, pageSetupLandscape, display,
} from "./_lib";

const COLS = [
  { key: "no",       label: "#",                      width: 5 },
  { key: "supplier", label: "Supplier / invoice",     width: 26 },
  { key: "product",  label: "Product",                width: 32 },
  { key: "qty",      label: "Qty",                    width: 11 },
  { key: "pt",       label: "Product °C",             width: 10 },
  { key: "vt",       label: "Vehicle °C",             width: 10 },
  { key: "dates",    label: "Production / expiry",    width: 22 },
  { key: "reason",   label: "Reason",                 width: 28 },
  { key: "action",   label: "Action",                 width: 26 },
  { key: "informed", label: "Supplier informed",      width: 16 },
  { key: "photos",   label: "Photos",                 width: 40 },
];

const rowsOf = (p = {}) =>
  (Array.isArray(p.rejections) && p.rejections.length ? p.rejections : Array.isArray(p.entries) ? p.entries : [])
    .filter((r) => r && typeof r === "object");

export default async function build(wb, record, ctx) {
  const { sheetName } = ctx;
  const p = record?.payload || {};
  const rows = rowsOf(p);
  const NC = COLS.length;

  const ws = wb.addWorksheet(sheetName, { views: [{ showGridLines: false }] });
  pageSetupLandscape(ws);
  ws.columns = COLS.map((c) => ({ width: c.width }));

  addDocHeader(ws, {
    documentTitle: "Receiving Rejection Report",
    documentNo:    p.formRef || p.documentNo || "FSMS/BR/F01B",
    issueDate:     "05/02/2020",
    revisionNo:    "0",
    area:          p.branch || "",
    issuedBy:      "QA",
    controllingOfficer: "Quality Controller",
    reportTitle:   `PRODUCTS REJECTED ON RECEIVING — ${p.branch || ""}`,
    reportDate:    formatDMY(p.reportDate || extractDate(record)),
    totalCols:     NC,
  });

  let r = ws.lastRow.number + 1;
  COLS.forEach((c, ci) => {
    const cell = ws.getCell(r, ci + 1);
    cell.value = c.label;
    cell.font = { bold: true, size: 10, color: { argb: COLORS.WHITE } };
    cell.fill = fillSolid("DC2626");
    cell.alignment = center;
    cell.border = BORDER_BLACK;
  });
  ws.getRow(r).height = 26;
  r++;

  if (!rows.length) {
    ws.mergeCells(r, 1, r, NC);
    const c = ws.getCell(r, 1);
    c.value = "— No rejections —";
    c.alignment = center; c.border = BORDER_BLACK;
    r++;
  }

  rows.forEach((x, i) => {
    const photos = (Array.isArray(x.photos) ? x.photos : []).filter((u) => typeof u === "string" && u);
    const vals = {
      no: i + 1,
      supplier: [x.supplier, x.invoiceNo && `#${x.invoiceNo}`, [x.vehicleNo, x.driverName].filter(Boolean).join(" · ")].filter(Boolean).join("\n"),
      product: [x.itemCode, x.productName].filter(Boolean).join(" · "),
      qty: x.quantity ? `${x.quantity} ${x.unit || ""}`.trim() : "",
      pt: x.productTemp ?? "",
      vt: x.vehicleTemp ?? "",
      dates: `${formatDMY(x.productionDate) || "—"} / ${formatDMY(x.expiryDate) || "—"}`,
      reason: x.reason || x.reasonKey || "",
      action: x.action || x.actionKey || "",
      informed: [x.supplierInformed === "yes" ? "Yes" : x.supplierInformed === "no" ? "No" : "", x.informedWho].filter(Boolean).join(" — "),
      photos: photos.join("\n"),
    };
    const bg = i % 2 ? "FFF7F7" : COLORS.WHITE;
    COLS.forEach((c, ci) => {
      const cell = ws.getCell(r, ci + 1);
      const v = vals[c.key];
      cell.value = c.key === "photos" && photos.length ? { text: vals.photos, hyperlink: photos[0] } : display(v);
      cell.alignment = ["supplier", "product", "reason", "action", "photos"].includes(c.key) ? left : center;
      cell.font = c.key === "reason" ? { bold: true, size: 10, color: { argb: COLORS.RED } } : { size: 10 };
      cell.fill = fillSolid(bg);
      cell.border = BORDER_BLACK;
    });
    ws.getRow(r).height = Math.max(22, 15 * Math.max(String(vals.supplier).split("\n").length, photos.length || 1));
    r++;

    const detail = [x.reasonDetail && `Reason details: ${x.reasonDetail}`, x.notes && `Notes: ${x.notes}`].filter(Boolean).join("\n");
    if (detail) {
      ws.mergeCells(r, 2, r, NC);
      const c = ws.getCell(r, 2);
      c.value = detail;
      c.alignment = { ...left, wrapText: true };
      c.font = { size: 10, color: { argb: COLORS.NAVY } };
      c.fill = fillSolid(bg);
      c.border = BORDER_BLACK;
      ws.getCell(r, 1).border = BORDER_BLACK;
      ws.getCell(r, 1).fill = fillSolid(bg);
      ws.getRow(r).height = Math.max(20, detail.split("\n").length * 16);
      r++;
    }
  });

  addFooter(ws, { checkedBy: p.checkedBy || "", verifiedBy: p.verifiedBy || "" }, NC);
  return ws;
}
