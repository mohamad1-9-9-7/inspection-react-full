import {
  COLORS, BORDER_BLACK, fillSolid, center, left,
  addDocHeader, addFooter, formatDMY, extractDate,
  pageSetupLandscape, rowsOf } from "./_lib";
import { vehicleTempSummary } from "../../monitor/branches/_shared/vehicleTemp";

export const FTR_RECEIVING_COLS = [
  { key: "supplier",        label: "Name of the Supplier",   width: 22, align: "left" },
  { key: "itemCode",        label: "Item Code",              width: 12, align: "left" },
  { key: "foodItem",        label: "Food Item",              width: 20, align: "left" },
  { key: "dmApprovalNo",    label: "DM approval No. of vehicle", width: 18, align: "left" },
  { key: "vehicleTemp",     label: "Vehicle Temp (°C)",      width: 12 },
  { key: "foodTemp",        label: "Food Temp (°C)",         width: 12 },
  { key: "vehicleClean",    label: "Vehicle clean",          width: 12 },
  { key: "handlerHygiene",  label: "Handler hygiene",        width: 12 },
  { key: "appearanceOK",    label: "Appearance",             width: 12 },
  { key: "smellOK",         label: "Smell",                  width: 10 },
  { key: "packagingGood",   label: "Packaging OK",           width: 14 },
  { key: "countryOfOrigin", label: "Country of origin",      width: 14 },
  { key: "productionDate",  label: "Production Date",        width: 13 },
  { key: "expiryDate",      label: "Expiry Date",            width: 13 },
  { key: "lotNo",           label: "Lot No.",           width: 20 }, // 🔒 from the QCS shipments
  { key: "remarks",         label: "Remarks (if any)",       width: 22, align: "left" },
  { key: "receivedBy",      label: "Received by",            width: 14 },
];

/**
 * @param {string} branchLabel  e.g. "FTR 1", "POS 10"
 * @param {object} [opts]
 *   cols       — column list for a branch whose sheet differs from the FTR one
 *                (POS 10 has Quantity and Firmness and no DM approval number);
 *                a backup has to mirror the branch's own View, not a cousin's.
 *   documentNo — document-control number printed in the header: a string, or a
 *                function of the payload for a branch whose form ref is typed
 *                on the form itself (POS 10).
 */
export function makeFtrReceivingBuilder(branchLabel, opts = {}) {
  // Vehicle Temp is one per delivery: the views print it once above the table,
  // so the backup puts it on the header line instead of a column.
  const COLUMNS = (opts.cols || FTR_RECEIVING_COLS).filter((c) => c.key !== "vehicleTemp");

  return async function build(wb, record, ctx) {
    const { sheetName } = ctx;
    const p = record?.payload || {};
    const entries = rowsOf(p.entries);

    const NC = 1 + COLUMNS.length; // + S.No
    const ws = wb.addWorksheet(sheetName, { views: [{ showGridLines: false }] });
    pageSetupLandscape(ws);
    ws.columns = [{ width: 6 }, ...COLUMNS.map((c) => ({ width: c.width }))];

    addDocHeader(ws, {
      documentTitle: `${branchLabel} Receiving Log`,
      documentNo:    (typeof opts.documentNo === "function"
                       ? opts.documentNo(p)
                       : opts.documentNo) || "FS-QM/REC/REL",
      issueDate:     "05/02/2020",
      revisionNo:    "0",
      area:          "QA",
      issuedBy:      "MOHAMAD ABDULLAH",
      controllingOfficer: "Quality Controller",
      approvedBy:    "Hussam O. Sarhan",
      company:       "TRANS EMIRATES LIVESTOCK MEAT TRADING LLC",
      reportTitle:   `${branchLabel.toUpperCase()} — RECEIVING LOG`,
      // The invoice number rides along on the date row: the View prints it in
      // its meta strip, and a receiving backup without it cannot be tied back
      // to the delivery it records.
      reportDate:    [
        formatDMY(p.reportDate || extractDate(record)),
        p.invoiceNo ? `Invoice No: ${p.invoiceNo}` : "",
        vehicleTempSummary(p) ? `Vehicle Temp (°C): ${vehicleTempSummary(p)}` : "",
      ].filter(Boolean).join("      |      "),
      totalCols:     NC,
    });

    let r = ws.lastRow.number + 1;

    const head = ["S.No", ...COLUMNS.map((c) => c.label)];
    head.forEach((h, ci) => {
      const c = ws.getCell(r, ci + 1);
      c.value = h;
      c.font = { bold: true, size: 9, color: { argb: COLORS.TEXT } };
      c.fill = fillSolid(COLORS.GRAY_HEAD);
      c.alignment = { ...center, wrapText: true };
      c.border = BORDER_BLACK;
    });
    ws.getRow(r).height = 32;
    r++;

    if (!entries.length) {
      ws.mergeCells(r, 1, r, NC);
      const c = ws.getCell(r, 1);
      c.value = "No entries.";
      c.font = { italic: true, color: { argb: COLORS.TEXT_MUTED } };
      c.alignment = center;
      c.border = BORDER_BLACK;
      ws.getRow(r).height = 20;
      r++;
    } else {
      entries.forEach((row, i) => {
        const bg = i % 2 === 0 ? COLORS.WHITE : "FAFBFF";
        const c0 = ws.getCell(r, 1);
        c0.value = i + 1;
        c0.font = { bold: true, size: 9 };
        c0.fill = fillSolid(bg);
        c0.alignment = center;
        c0.border = BORDER_BLACK;
        COLUMNS.forEach((col, ci) => {
          let v = row[col.key];
          // `isDate` marks any other column that holds a date (POS 15's
          // per-line received date), so it prints the same way as the rest.
          if (col.isDate || col.key === "productionDate" || col.key === "expiryDate") v = formatDMY(v);
          const cell = ws.getCell(r, ci + 2);
          cell.value = v ?? "";
          cell.font = { size: 9 };
          cell.fill = fillSolid(bg);
          cell.alignment = col.align === "left"
            ? { ...left, wrapText: true }
            : { ...center, wrapText: true };
          cell.border = BORDER_BLACK;
        });
        ws.getRow(r).height = 22;
        r++;
      });
    }

    // POS 10 signs the sheet with receivedBy / verifiedBy at the top level of
    // the payload; the FTR sheets nest theirs under `footer`. Read both, or the
    // backup prints an unsigned form for a report that was signed.
    addFooter(ws, {
      checkedBy:  p?.footer?.checkedBy || p.checkedBy || p.receivedBy || "",
      verifiedBy: p?.footer?.verifiedBy || p.verifiedBy || "",
      createdBy:  p.createdBy || "",
    }, NC);
    return ws;
  };
}
