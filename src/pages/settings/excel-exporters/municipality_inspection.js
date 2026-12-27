// src/pages/settings/excel-exporters/municipality_inspection.js
// Mirrors src/pages/haccp-iso/MunicipalityInspectionView.jsx (each record = one sheet).

import {
  COLORS, BORDER_BLACK, fillSolid, center, left,
  addDocHeader, addFooter, formatDMY, extractDate,
  pageSetupPortrait, display, rowsOf } from "./_lib";
import { docMetaNow } from "../../monitor/branches/_shared/reportRules";

const TYPE = "municipality_inspection";
/* The sheet's own header. Settings → Report rules replaces any of these (form number,
   revision, issue date, issued by, name); a saved record keeps the identity it was saved under. */
const HEADER_DEFAULTS = {
  documentTitle: "Municipality Inspection Record",
  documentNo:    "FS-HACCP/REC/MI",
  issueDate:     "01/01/2026",
  revisionNo:    "0",
  issuedBy:      "MOHAMAD ABDULLAH",
};

/* The header of one visit's sheet (exported so it can be checked without a workbook). */
export function municipalityHeader(record) {
  const p = record?.payload || {};
  const meta = docMetaNow(TYPE, p, HEADER_DEFAULTS);
  return {
    documentTitle: meta.documentTitle,
    documentNo:    meta.documentNo,
    issueDate:     meta.issueDate,
    revisionNo:    meta.revisionNo,
    area:          "QA",
    issuedBy:      meta.issuedBy,
    controllingOfficer: "Quality Manager",
    approvedBy:    "Hussam O. Sarhan",
    company:       "TRANS EMIRATES LIVESTOCK MEAT TRADING LLC",
    reportTitle:   String(meta.documentTitle || "").toUpperCase(),
    reportDate:    formatDMY(p.inspectionDate || extractDate(record)),
  };
}

export default async function build(wb, record, ctx) {
  const { sheetName } = ctx;
  const p = record?.payload || {};
  const images = rowsOf(p.images);
  const pdfs = rowsOf(p.pdfs);

  const NC = 4;
  const ws = wb.addWorksheet(sheetName, { views: [{ showGridLines: false }] });
  pageSetupPortrait(ws);
  ws.columns = [{ width: 24 }, { width: 26 }, { width: 24 }, { width: 26 }];

  addDocHeader(ws, { ...municipalityHeader(record), totalCols: NC });

  let r = ws.lastRow.number + 1;
  const lblFont = { bold: true, size: 10, color: { argb: COLORS.NAVY } };
  const lblFill = fillSolid(COLORS.GRAY_LIGHT);

  const section = (title) => {
    ws.mergeCells(r, 1, r, NC);
    const c = ws.getCell(r, 1);
    c.value = title;
    c.font = { bold: true, size: 11, color: { argb: COLORS.WHITE } };
    c.fill = fillSolid(COLORS.NAVY); c.alignment = center; c.border = BORDER_BLACK;
    ws.getRow(r).height = 22; r++;
  };
  const pair = (l1, v1, l2, v2) => {
    [[1, 2, l1, v1], [3, 4, l2, v2]].forEach(([lc, vc, lbl, v]) => {
      if (lbl == null) return;
      ws.getCell(r, lc).value = lbl;
      ws.getCell(r, lc).font = lblFont; ws.getCell(r, lc).fill = lblFill;
      ws.getCell(r, lc).alignment = left; ws.getCell(r, lc).border = BORDER_BLACK;
      ws.getCell(r, vc).value = display(v);
      ws.getCell(r, vc).font = { size: 10 }; ws.getCell(r, vc).alignment = left;
      ws.getCell(r, vc).border = BORDER_BLACK;
    });
    ws.getRow(r).height = 20; r++;
  };
  const wide = (label, val) => {
    ws.getCell(r, 1).value = label;
    ws.getCell(r, 1).font = lblFont; ws.getCell(r, 1).fill = lblFill;
    ws.getCell(r, 1).alignment = left; ws.getCell(r, 1).border = BORDER_BLACK;
    ws.mergeCells(r, 2, r, NC);
    const v = ws.getCell(r, 2);
    v.value = display(val); v.font = { size: 10 };
    v.alignment = { ...left, wrapText: true }; v.border = BORDER_BLACK;
    const lines = String(val ?? "").split("\n").length;
    ws.getRow(r).height = Math.max(22, lines * 16); r++;
  };
  /* Al Mawashi backup: ctx.images (url → bytes) puts the picture itself in
     the row, clickable to the original; otherwise the row is the link. */
  const images_ = ctx?.images instanceof Map ? ctx.images : null;
  /* Backup photo mode: how a non-embedded file is written (online link,
     local copy, or no link), and whether pictures open the original. */
  const photoLink = typeof ctx?.photoLink === "function" ? ctx.photoLink : (u) => ({ text: u, href: u });
  const imageLinks = ctx?.imageLinks !== false;
  const photoRow = (label, url) => {
    const img = url && images_ ? images_.get(url) : null;
    if (!img) { linkRow(label, url); return; }
    ws.getCell(r, 1).value = imageLinks ? { text: label, hyperlink: url } : label;
    ws.getCell(r, 1).font = imageLinks ? { ...lblFont, underline: true } : lblFont;
    ws.getCell(r, 1).fill = lblFill;
    ws.getCell(r, 1).alignment = { ...left, vertical: "top" };
    ws.getCell(r, 1).border = BORDER_BLACK;
    ws.mergeCells(r, 2, r, NC);
    ws.getCell(r, 2).border = BORDER_BLACK;
    const id = wb.addImage({ buffer: img.buffer, extension: img.extension || "jpeg" });
    ws.addImage(id, {
      tl: { nativeCol: 1, nativeColOff: 6 * 9525, nativeRow: r - 1, nativeRowOff: 6 * 9525 },
      ext: { width: 320, height: 240 },
      editAs: "oneCell",
      ...(imageLinks ? { hyperlinks: { hyperlink: url, tooltip: "Open the original photo" } } : {}),
    });
    ws.getRow(r).height = 189; // 252px = 240 + padding
    r++;
  };
  const linkRow = (label, url) => {
    ws.getCell(r, 1).value = label;
    ws.getCell(r, 1).font = lblFont; ws.getCell(r, 1).fill = lblFill;
    ws.getCell(r, 1).alignment = left; ws.getCell(r, 1).border = BORDER_BLACK;
    ws.mergeCells(r, 2, r, NC);
    const v = ws.getCell(r, 2);
    const lk = url ? photoLink(url) : null;
    v.value = lk ? (lk.href ? { text: lk.text, hyperlink: lk.href } : lk.text) : "";
    v.font = { color: { argb: "2563EB" }, underline: true, size: 10 };
    v.alignment = left; v.border = BORDER_BLACK;
    ws.getRow(r).height = 18; r++;
  };

  section("Inspection Details");
  pair("Municipality", p.municipality, "Branch", p.branchName);
  pair("Inspection Date", formatDMY(p.inspectionDate), "Grade", p.inspectionGrade);
  /* Fields added with the findings tracker — printed only when the record has them. */
  const cap = (v) => (v ? String(v).charAt(0).toUpperCase() + String(v).slice(1) : "");
  if (p.visitType || p.outcome) pair("Visit Type", cap(p.visitType), "Outcome", cap(p.outcome));
  if (p.inspectorName || p.referenceNo) pair("Inspector", p.inspectorName, "Reference No.", p.referenceNo);
  if (p.fineAmount) pair("Fine Amount (AED)", p.fineAmount, null, null);

  if (p.notes) { section("Notes"); wide("Notes", p.notes); }

  const findings = rowsOf(p.findings);
  if (findings.length) {
    section("Findings & Corrective Actions");
    findings.forEach((f, i) => {
      wide(`Finding ${i + 1}`, f?.text);
      wide("Corrective Action", f?.action);
      pair("Responsible", f?.owner, "Due", f?.due ? formatDMY(f.due) : "");
      pair("Status", f?.status === "closed" ? "Closed" : "Open", "Closed On", f?.closedAt ? formatDMY(f.closedAt) : "");
    });
  }

  if (images.length || pdfs.length) {
    section("Attachments");
    images.forEach((im, i) => photoRow(`Image ${i + 1}${im?.name ? ` — ${im.name}` : ""}`, typeof im === "string" ? im : im?.url));
    pdfs.forEach((pf, i) => linkRow(`PDF ${i + 1}${pf?.name ? ` — ${pf.name}` : ""}`, typeof pf === "string" ? pf : pf?.url));
  }

  addFooter(ws, { verifiedBy: "", checkedBy: "" }, NC);
  return ws;
}
