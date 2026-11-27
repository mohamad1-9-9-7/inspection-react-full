// Professional .xlsx export of the supplier gap dashboard
// (/haccp-iso/supplier-evaluation/results → Gap dashboard).
// Same look as src/pages/ohc/exportOhcExcel.js:
//   Sheet 1 "Overview"  — title block, KPI strip, one row per supplier
//                          (scores vs pass mark, completion, colour-coded status)
//   Sheet 2 "Gap List"  — every open item per supplier (severity colour, filter)
//   Sheet 3 "Documents" — have / missing matrix of every document per supplier
import { CATEGORY, GAP_STATUS, SEVERITY_STYLE, SUPPLIER_STATUS, summarizeGaps } from "./supplierGaps";

const ARGB = {
  navy: "FF1E3A5F",
  title: "FF0F2A47",
  muted: "FF64748B",
  white: "FFFFFFFF",
  zebra: "FFF5F8FC",
  border: "FFCBD5E1",
  total: "FFE2E8F0",
  band: "FFEFF6FF",
  good: { fill: "FFDCFCE7", font: "FF15803D" },
  warn: { fill: "FFFEF3C7", font: "FFA16207" },
  bad: { fill: "FFFEE2E2", font: "FFB91C1C" },
  na: { fill: "FFF1F5F9", font: "FF64748B" },
};

const hex = (c) => "FF" + String(c || "").replace("#", "").toUpperCase();
const solid = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const thin = { style: "thin", color: { argb: ARGB.border } };
const box = { top: thin, left: thin, bottom: thin, right: thin };

const T = {
  en: {
    title: "Supplier Evaluation — Gap Report",
    overview: "Overview",
    gapList: "Gap List",
    documents: "Documents",
    generated: "Generated",
    suppliersN: "Suppliers",
    filters: "Filters",
    none: "None (all suppliers)",
    k: ["Suppliers", "Complete", "Has gaps", "Critical", "Avg completion", "Avg compliance"],
    cols: [
      "#", "Supplier", "Category", "Submitted", "Compliance %", "Performance", "Pass mark", "Result",
      "Completion %", "Yes", "No", "N/A", "Docs on file", "Docs required", "Self-assessment decl.", "Halal decl.",
      "Next evaluation", "Critical", "Major", "Minor", "Status",
    ],
    gcols: ["#", "Supplier", "Category", "Area", "Item", "Severity", "Status", "Detail"],
    dcols: ["Supplier", "Category"],
    pass: "Pass",
    fail: "Below pass",
    noData: "No data",
    decl: { signed: "Signed copy", online: "Online only", none: "None" },
    halal: { notRequired: "Not required", received: "Received", expired: "Expired", requested: "Requested", missing: "Missing" },
    have: "✓ On file",
    miss: "✗ Missing",
    opt: "– Optional",
    notApplicable: "",
    total: "Total",
    rule:
      "Completion % = items provided ÷ items owed (questionnaire controls answered YES/NO, required fields, required documents, signed declaration, Halal where required). " +
      "Optional documents are listed but not counted. Pass mark = 80 for questionnaire compliance and performance score.",
    footer: "Supplier Gap Report",
    file: "Supplier_Gap_Report",
  },
  ar: {
    title: "تقييم المورّدين — تقرير النواقص",
    overview: "نظرة عامة",
    gapList: "قائمة النواقص",
    documents: "المستندات",
    generated: "تاريخ الإنشاء",
    suppliersN: "المورّدون",
    filters: "الفلاتر",
    none: "لا يوجد (جميع المورّدين)",
    k: ["المورّدون", "مكتمل", "به نواقص", "حرج", "متوسط الاكتمال", "متوسط المطابقة"],
    cols: [
      "#", "المورّد", "الفئة", "تاريخ الإرسال", "المطابقة %", "الأداء", "درجة النجاح", "النتيجة",
      "الاكتمال %", "نعم", "لا", "غير متاح", "مستندات مرفقة", "مستندات مطلوبة", "إقرار التقييم", "إقرار الحلال",
      "التقييم القادم", "حرج", "رئيسي", "ثانوي", "الحالة",
    ],
    gcols: ["#", "المورّد", "الفئة", "المجال", "البند", "الخطورة", "الحالة", "تفاصيل"],
    dcols: ["المورّد", "الفئة"],
    pass: "ناجح",
    fail: "أقل من النجاح",
    noData: "لا توجد بيانات",
    decl: { signed: "نسخة موقّعة", online: "إلكتروني فقط", none: "لا يوجد" },
    halal: { notRequired: "غير مطلوب", received: "مستلم", expired: "منتهي", requested: "مطلوب", missing: "ناقص" },
    have: "✓ مرفق",
    miss: "✗ ناقص",
    opt: "– اختياري",
    notApplicable: "",
    total: "الإجمالي",
    rule:
      "الاكتمال % = البنود المقدَّمة ÷ البنود المطلوبة (أسئلة الاستبيان المجاب عنها بنعم/لا، الحقول الإلزامية، المستندات المطلوبة، الإقرار الموقّع، الحلال عند الحاجة). " +
      "المستندات الاختيارية تظهر ولا تُحتسب. درجة النجاح = 80 للمطابقة ودرجة الأداء.",
    footer: "Supplier Gap Report",
    file: "Supplier_Gap_Report",
  },
};

const bandOf = (pct, pass) => (pct == null ? ARGB.na : pct >= pass ? ARGB.good : pct >= 60 ? ARGB.warn : ARGB.bad);
const dayOnly = (v) => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return isNaN(d) ? null : new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};

function writeTitle(ws, ncols, title, subtitle, filtersText, tx) {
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
  f.value = `${tx.filters}: ${filtersText || tx.none}`;
  f.font = { size: 10, italic: true, color: { argb: ARGB.muted } };
  f.alignment = { indent: 1, wrapText: true };
}

function styleHeader(ws, rowNo, ncols) {
  const row = ws.getRow(rowNo);
  row.height = 30;
  for (let c = 1; c <= ncols; c++) {
    const cell = row.getCell(c);
    cell.fill = solid(ARGB.navy);
    cell.font = { bold: true, color: { argb: ARGB.white }, size: 11 };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = box;
  }
}

function writeKpis(ws, startRow, ncols, sum, tx) {
  const kpis = [
    { value: sum.suppliers, font: ARGB.title, fill: ARGB.band },
    { value: sum.complete, font: ARGB.good.font, fill: ARGB.good.fill },
    { value: sum.withGaps, font: ARGB.warn.font, fill: ARGB.warn.fill },
    { value: sum.critical, font: ARGB.bad.font, fill: ARGB.bad.fill },
    { value: sum.avgCompletion == null ? "" : sum.avgCompletion / 100, pct: true, font: ARGB.title, fill: ARGB.band },
    { value: sum.avgCompliance == null ? "" : sum.avgCompliance / 100, pct: true, font: ARGB.title, fill: ARGB.band },
  ];
  const span = Math.max(1, Math.floor(ncols / kpis.length));
  kpis.forEach((k, i) => {
    const c1 = 1 + i * span;
    const c2 = i === kpis.length - 1 ? ncols : c1 + span - 1;
    ws.mergeCells(startRow, c1, startRow, c2);
    ws.mergeCells(startRow + 1, c1, startRow + 1, c2);
    const l = ws.getCell(startRow, c1);
    l.value = tx.k[i].toUpperCase();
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

function finishTable(ws, headerRow, lastRow, ncols, xSplit, footer) {
  ws.views = [{ state: "frozen", ySplit: headerRow, xSplit, showGridLines: false, rightToLeft: ws.__rtl }];
  if (lastRow > headerRow) {
    ws.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: lastRow, column: ncols } };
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
  ws.headerFooter = { oddFooter: `&L${footer}&CPrinted &D&RPage &P of &N` };
}

function paint(cell, band) {
  cell.fill = solid(band.fill);
  cell.font = { bold: true, color: { argb: band.font } };
}

function writeOverview(ws, rows, meta, tx, lang) {
  const widths = [5, 34, 24, 12, 12, 12, 10, 13, 12, 7, 7, 7, 11, 11, 15, 13, 14, 9, 9, 9, 14];
  const ncols = widths.length;
  ws.columns = widths.map((w) => ({ width: w }));
  writeTitle(ws, ncols, meta.title, meta.subtitle, meta.filtersText, tx);
  writeKpis(ws, 5, ncols, summarizeGaps(rows), tx);

  const headerRow = 8;
  const hr = ws.getRow(headerRow);
  tx.cols.forEach((c, i) => (hr.getCell(i + 1).value = c));
  styleHeader(ws, headerRow, ncols);

  rows.forEach((r, idx) => {
    const xr = ws.getRow(headerRow + 1 + idx);
    xr.height = 18;
    const st = SUPPLIER_STATUS[r.status];
    const submitted = dayOnly(r.submittedAt || r.recordDate);
    const next = dayOnly(r.nextEval);
    const values = [
      idx + 1,
      r.name,
      r.typeLabel,
      submitted || "",
      r.compliance == null ? "" : r.compliance / 100,
      r.perfScore == null ? "" : r.perfScore,
      r.passMark,
      r.compliance == null ? tx.noData : r.passed ? tx.pass : tx.fail,
      r.completion == null ? "" : r.completion / 100,
      r.controls.yes,
      r.controls.no,
      r.controls.na,
      r.docsHave,
      r.docsRequired,
      tx.decl[r.declState] || "",
      tx.halal[r.halal] || "",
      next || "",
      r.critical,
      r.major,
      r.minor,
      lang === "ar" ? st.ar : st.en,
    ];
    values.forEach((v, i) => {
      const cell = xr.getCell(i + 1);
      cell.value = v;
      cell.border = box;
      cell.alignment = { horizontal: i === 1 || i === 2 ? "left" : "center", vertical: "middle", wrapText: i === 1 };
      if (idx % 2 === 1) cell.fill = solid(ARGB.zebra);
    });
    if (submitted) xr.getCell(4).numFmt = "dd/mm/yyyy";
    if (next) xr.getCell(17).numFmt = "dd/mm/yyyy";
    xr.getCell(5).numFmt = "0%";
    xr.getCell(9).numFmt = "0%";
    xr.getCell(2).font = { bold: true, color: { argb: ARGB.title } };

    paint(xr.getCell(5), bandOf(r.compliance, r.passMark));
    if (r.perfScore != null) paint(xr.getCell(6), bandOf(r.perfScore, r.passMark));
    paint(xr.getCell(8), r.compliance == null ? ARGB.na : r.passed ? ARGB.good : ARGB.bad);
    paint(xr.getCell(9), bandOf(r.completion, 100));
    if (r.controls.no) paint(xr.getCell(11), ARGB.bad);
    if (r.docsHave < r.docsRequired) paint(xr.getCell(13), ARGB.warn);
    paint(xr.getCell(15), r.declState === "signed" ? ARGB.good : r.declState === "online" ? ARGB.warn : ARGB.bad);
    paint(
      xr.getCell(16),
      r.halal === "received" ? ARGB.good : r.halal === "notRequired" ? ARGB.na : r.halal === "requested" ? ARGB.warn : ARGB.bad
    );
    if (r.overdue) paint(xr.getCell(17), ARGB.bad);
    if (r.critical) paint(xr.getCell(18), ARGB.bad);
    if (r.major) paint(xr.getCell(19), ARGB.warn);
    xr.getCell(21).fill = solid(hex(st.bg));
    xr.getCell(21).font = { bold: true, color: { argb: hex(st.fg) } };
  });

  const lastRow = headerRow + rows.length;
  const tr = lastRow + 1;
  ws.mergeCells(tr, 1, tr, 3);
  ws.getCell(tr, 1).value = `${tx.total}: ${rows.length}`;
  const sumCol = (fn) => rows.reduce((s, r) => s + (fn(r) || 0), 0);
  [
    [10, (r) => r.controls.yes],
    [11, (r) => r.controls.no],
    [12, (r) => r.controls.na],
    [13, (r) => r.docsHave],
    [14, (r) => r.docsRequired],
    [18, (r) => r.critical],
    [19, (r) => r.major],
    [20, (r) => r.minor],
  ].forEach(([c, fn]) => (ws.getCell(tr, c).value = sumCol(fn)));
  for (let c = 1; c <= ncols; c++) {
    const cell = ws.getCell(tr, c);
    cell.font = { bold: true, color: { argb: ARGB.title } };
    cell.fill = solid(ARGB.total);
    cell.border = box;
    if (c > 3) cell.alignment = { horizontal: "center" };
  }
  ws.mergeCells(tr + 2, 1, tr + 2, ncols);
  const note = ws.getCell(tr + 2, 1);
  note.value = tx.rule;
  note.font = { size: 9, italic: true, color: { argb: ARGB.muted } };
  note.alignment = { wrapText: true, vertical: "top" };
  ws.getRow(tr + 2).height = 30;

  finishTable(ws, headerRow, lastRow, ncols, 2, tx.footer);
}

function writeGapList(ws, rows, meta, tx, lang) {
  const widths = [6, 32, 22, 18, 62, 12, 22, 22];
  const ncols = widths.length;
  ws.columns = widths.map((w) => ({ width: w }));
  const all = [];
  rows.forEach((r) => r.gaps.forEach((g) => all.push({ r, g })));
  writeTitle(ws, ncols, `${meta.title} — ${tx.gapList}`, `${meta.subtitle}   ·   ${all.length}`, meta.filtersText, tx);

  const headerRow = 5;
  const hr = ws.getRow(headerRow);
  tx.gcols.forEach((c, i) => (hr.getCell(i + 1).value = c));
  styleHeader(ws, headerRow, ncols);

  all.forEach(({ r, g }, idx) => {
    const xr = ws.getRow(headerRow + 1 + idx);
    const sev = SEVERITY_STYLE[g.severity];
    const vals = [
      idx + 1,
      r.name,
      r.typeLabel,
      lang === "ar" ? CATEGORY[g.category].ar : CATEGORY[g.category].en,
      g.item,
      lang === "ar" ? sev.ar : sev.en,
      lang === "ar" ? GAP_STATUS[g.status].ar : GAP_STATUS[g.status].en,
      g.detail || "",
    ];
    vals.forEach((v, i) => {
      const cell = xr.getCell(i + 1);
      cell.value = v;
      cell.border = box;
      cell.alignment = { vertical: "middle", horizontal: i === 0 || i === 5 ? "center" : "left", wrapText: i === 4 };
      if (idx % 2 === 1) cell.fill = solid(ARGB.zebra);
    });
    xr.getCell(2).font = { bold: true, color: { argb: ARGB.title } };
    xr.getCell(6).fill = solid(hex(sev.bg));
    xr.getCell(6).font = { bold: true, color: { argb: hex(sev.fg) } };
    if (g.status === "expired" || g.status === "overdue" || g.status === "failed") {
      xr.getCell(7).font = { bold: true, color: { argb: ARGB.bad.font } };
    }
  });

  finishTable(ws, headerRow, headerRow + all.length, ncols, 2, tx.footer);
}

function writeDocuments(ws, rows, meta, tx) {
  /* union of every document shown to any supplier, in first-seen order */
  const cols = [];
  const seen = new Set();
  rows.forEach((r) =>
    r.docs.forEach((d) => {
      if (seen.has(d.key)) return;
      seen.add(d.key);
      cols.push({ key: d.key, label: d.label });
    })
  );
  const ncols = 2 + cols.length;
  ws.columns = [{ width: 32 }, { width: 22 }, ...cols.map(() => ({ width: 16 }))];
  writeTitle(ws, Math.max(ncols, 4), `${meta.title} — ${tx.documents}`, meta.subtitle, meta.filtersText, tx);

  const headerRow = 5;
  const hr = ws.getRow(headerRow);
  [...tx.dcols, ...cols.map((c) => c.label)].forEach((c, i) => (hr.getCell(i + 1).value = c));
  styleHeader(ws, headerRow, ncols);
  hr.height = 64;

  rows.forEach((r, idx) => {
    const xr = ws.getRow(headerRow + 1 + idx);
    const byKey = new Map(r.docs.map((d) => [d.key, d]));
    xr.getCell(1).value = r.name;
    xr.getCell(1).font = { bold: true, color: { argb: ARGB.title } };
    xr.getCell(2).value = r.typeLabel;
    cols.forEach((c, i) => {
      const cell = xr.getCell(3 + i);
      const d = byKey.get(c.key);
      if (!d) cell.value = tx.notApplicable;
      else if (d.have) {
        cell.value = tx.have;
        paint(cell, ARGB.good);
      } else if (d.required) {
        cell.value = tx.miss;
        paint(cell, ARGB.bad);
      } else {
        cell.value = tx.opt;
        cell.font = { color: { argb: ARGB.muted } };
      }
      cell.alignment = { horizontal: "center", vertical: "middle" };
    });
    for (let c = 1; c <= ncols; c++) {
      const cell = xr.getCell(c);
      cell.border = box;
      if (idx % 2 === 1 && !cell.fill) cell.fill = solid(ARGB.zebra);
    }
  });

  finishTable(ws, headerRow, headerRow + rows.length, ncols, 1, tx.footer);
}

/**
 * rows: gap rows from buildSupplierGap (on-screen order).
 * meta: { lang, filtersText }
 */
export async function exportSupplierGapsExcel(rows, meta = {}) {
  const lang = meta.lang === "ar" ? "ar" : "en";
  const tx = T[lang];
  const mod = await import("exceljs");
  const ExcelJS = mod.default || mod;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Supplier Evaluation";
  wb.created = new Date();

  const full = {
    title: tx.title,
    subtitle: `${tx.generated}: ${new Date().toLocaleString("en-GB")}   ·   ${tx.suppliersN}: ${rows.length}`,
    filtersText: meta.filtersText || "",
  };
  const sheet = (name, color) => {
    const ws = wb.addWorksheet(name, { properties: { tabColor: { argb: color } } });
    ws.__rtl = lang === "ar";
    return ws;
  };
  writeOverview(sheet(tx.overview, ARGB.navy), rows, full, tx, lang);
  writeGapList(sheet(tx.gapList, "FFF59E0B"), rows, full, tx, lang);
  writeDocuments(sheet(tx.documents, "FF10B981"), rows, full, tx);

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${tx.file}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
