// src/companies/exaltis/reports/cardLogSchemas.js
// EXALTIS-only log sheets for the cards that have no report of their own yet:
// HSE, Maintenance work orders, Product returns, Stock count and the incoming
// raw-material inspections (ingredients, packaging). Written fresh
// for the confectionery company — no meat data, lists or branches are reused.
//
// They use the same engine as the daily sheets (SweetsDailyLog.jsx), so each
// card is a pair card: Add (entry sheet) and View (saved sheets + exports).
// One sheet per (type, day), as for every daily log. Adding a card = one
// schema here + one entry in CARD_LOG_CARDS (manifest.js).
//
// Column/check conventions match dailyLogSchemas.js: check(row, header) →
// null | { level: "ok" | "warn" | "fail", text }.

import { addArabic } from "./bilingual";

const num = (v) => {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const ok = (text = "OK") => ({ level: "ok", text });
const warn = (text) => ({ level: "warn", text });
const fail = (text) => ({ level: "fail", text });
const firstIssue = (issues) =>
  issues.find((i) => i.level === "fail") || issues.find((i) => i.level === "warn") || ok();

const YES_NO = ["Yes", "No"];
const YES_NO_NA = ["Yes", "No", "N/A"];
const UNITS = ["pcs", "kg", "g", "L", "box", "tray", "carton"];
const COMMON_HEADER = [
  { key: "shift", label: "Shift", type: "select", options: ["Morning", "Evening", "Night"] },
  { key: "checkedBy", label: "Checked By" },
  { key: "verifiedBy", label: "Verified By (QA)" },
];

/* ───────────────────────────── 1. HSE ───────────────────────────── */
export const HSE_CHECKS = [
  "Emergency exit clear & lit",
  "Fire extinguisher in place & tagged",
  "First-aid kit stocked",
  "Floor dry, no slip hazard",
  "Electrical panels closed",
  "Chemicals locked & labelled",
  "Gas cylinders secured",
  "PPE worn by staff",
  "Machine guards in place",
  "Waste bins covered",
];

const hse = {
  type: "sweets_hse_log",
  icon: "🦺",
  label: "HSE Log",
  desc: "Safety walk-through and incidents",
  title: "HSE Daily Walk-Through & Incident Log",
  header: COMMON_HEADER,
  tables: [
    {
      key: "walk",
      title: "Safety walk-through",
      defaultRows: 10,
      carry: ["area", "item"],
      columns: [
        { key: "area", label: "Area", width: 170 },
        { key: "item", label: "Check", options: HSE_CHECKS, width: 260 },
        { key: "result", label: "Result", type: "select", options: ["OK", "Not OK", "N/A"], width: 95 },
        { key: "action", label: "Corrective Action", width: 220 },
      ],
      check(r) {
        if (!r.result) return warn("Result missing");
        if (r.result === "OK") return ok();
        if (r.result === "N/A") return ok("N/A");
        return r.action ? warn("Not OK — action taken") : fail("Not OK — no action recorded");
      },
    },
    {
      key: "incidents",
      title: "Incidents & near misses",
      defaultRows: 3,
      columns: [
        { key: "time", label: "Time", type: "time", autoNow: true, width: 90 },
        {
          key: "kind", label: "Type", type: "select", width: 160,
          options: ["Near miss", "First aid", "Medical treatment", "Property damage", "Spill / fire"],
        },
        { key: "place", label: "Location", width: 150 },
        { key: "desc", label: "What happened", width: 260 },
        { key: "person", label: "Person(s) involved", width: 150 },
        { key: "immediate", label: "Immediate Action", width: 200 },
        { key: "investigated", label: "Investigated", type: "select", options: YES_NO, width: 100 },
        { key: "status", label: "Status", type: "select", options: ["Open", "Closed"], width: 100 },
      ],
      check(r) {
        const issues = [];
        if (r.kind === "Medical treatment" || r.kind === "Spill / fire") issues.push(fail(`${r.kind} — management review`));
        if (r.investigated === "No") issues.push(warn("Not investigated"));
        if (r.status === "Open") issues.push(warn("Still open"));
        return firstIssue(issues);
      },
    },
  ],
};

/* ─────────────────────── 2. Maintenance work orders ─────────────────────── */
const maintenance = {
  type: "sweets_maintenance_log",
  icon: "🔧",
  label: "Maintenance Work Orders",
  desc: "Breakdowns, repairs and restart clearance",
  title: "Maintenance Work Order Log",
  header: COMMON_HEADER,
  tables: [
    {
      key: "orders",
      title: "Work orders (unplanned)",
      defaultRows: 5,
      columns: [
        { key: "time", label: "Time", type: "time", autoNow: true, width: 90 },
        { key: "equipment", label: "Equipment", width: 160 },
        { key: "issue", label: "Problem", width: 240 },
        { key: "kind", label: "Type", type: "select", options: ["Breakdown", "Repair", "Adjustment", "Calibration"], width: 120 },
        { key: "hygieneRisk", label: "Food-Contact / Hygiene Risk", type: "select", options: YES_NO, width: 130 },
        { key: "downtime", label: "Downtime (min)", type: "number", width: 95, hint: "> 120 flagged" },
        { key: "parts", label: "Parts Used", width: 160 },
        { key: "doneBy", label: "Technician", width: 130 },
        { key: "cleared", label: "Hygiene Clearance Before Restart", type: "select", options: YES_NO_NA, width: 130 },
        { key: "status", label: "Status", type: "select", options: ["Open", "In progress", "Closed"], width: 110 },
        { key: "verified", label: "QA Verified", type: "select", options: YES_NO, width: 95 },
      ],
      check(r) {
        const issues = [];
        if (r.hygieneRisk === "Yes" && r.status === "Closed" && r.cleared !== "Yes") {
          issues.push(fail("Restarted without hygiene clearance"));
        }
        if (r.status === "Open") issues.push(warn("Open"));
        if (r.status === "Closed" && r.verified !== "Yes") issues.push(warn("Closed, not QA verified"));
        const d = num(r.downtime);
        if (d !== null && d > 120) issues.push(warn(`Downtime ${d} min (> 120)`));
        return firstIssue(issues);
      },
    },
  ],
};

/* ─────────────────────────── 3. Product returns ─────────────────────────── */
export const RETURN_REASONS = [
  "Damaged packaging",
  "Foreign body",
  "Expired / near expiry",
  "Wrong item",
  "Quality complaint",
  "Temperature abuse",
  "Other",
];

const returns = {
  type: "sweets_product_returns",
  icon: "↩️",
  label: "Product Returns",
  desc: "Customer returns and what happened to them",
  title: "Customer Product Returns Log",
  header: COMMON_HEADER,
  tables: [
    {
      key: "returns",
      title: "Returned products",
      defaultRows: 5,
      columns: [
        { key: "time", label: "Time", type: "time", autoNow: true, width: 90 },
        { key: "customer", label: "Customer", width: 150 },
        { key: "product", label: "Product", width: 170, catalog: true },
        { key: "lot", label: "Lot / Batch", width: 110, hint: "as printed on pack" },
        { key: "qty", label: "Qty", type: "number", width: 70 },
        { key: "unit", label: "Unit", type: "select", options: UNITS, width: 80 },
        { key: "reason", label: "Reason", type: "select", options: RETURN_REASONS, width: 170 },
        { key: "foodSafety", label: "Food-Safety Risk?", type: "select", options: YES_NO, width: 110 },
        { key: "decision", label: "Decision", type: "select", options: ["Destroyed", "Reworked", "Credit note", "Pending"], width: 125 },
        { key: "disposal", label: "Disposal / Credit Ref.", width: 140 },
        { key: "action", label: "Root Cause / Action", width: 200 },
      ],
      check(r) {
        const issues = [];
        if (r.foodSafety === "Yes" && r.decision !== "Destroyed") issues.push(fail("Food-safety risk not destroyed"));
        if (r.reason === "Foreign body" && r.decision === "Reworked") issues.push(fail("Foreign body — cannot rework"));
        if (r.decision === "Pending") issues.push(warn("Decision pending"));
        if (r.decision === "Destroyed" && !r.disposal) issues.push(warn("No disposal reference"));
        if (!r.lot) issues.push(warn("Lot missing — cannot trace"));
        if (!r.action) issues.push(warn("No root cause / action"));
        return firstIssue(issues);
      },
    },
  ],
};

/* ───────────────────────────── 4. Stock count ───────────────────────────── */
// Expected stock = opening + received − used. null when nothing was entered.
const expectedOf = (r) => {
  const o = num(r.opening);
  const rec = num(r.received);
  const u = num(r.used);
  if (o === null && rec === null && u === null) return null;
  return (o ?? 0) + (rec ?? 0) - (u ?? 0);
};

const stockCount = {
  type: "sweets_stock_count",
  icon: "📊",
  label: "Stock Count",
  desc: "Opening, in, out and counted stock per item",
  title: "Daily Stock Count",
  header: COMMON_HEADER,
  tables: [
    {
      key: "items",
      title: "Items",
      defaultRows: 12,
      carry: ["item", "category", "unit"],
      columns: [
        { key: "item", label: "Item", width: 200, catalog: true },
        { key: "category", label: "Category", type: "select", options: ["Finished product", "Raw material", "Packaging", "Chemical"], width: 140 },
        { key: "unit", label: "Unit", type: "select", options: UNITS, width: 80 },
        { key: "opening", label: "Opening", type: "number", width: 85 },
        { key: "received", label: "Received", type: "number", width: 85 },
        { key: "used", label: "Used / Sold", type: "number", width: 90 },
        {
          key: "expected", label: "Expected", type: "computed", width: 90,
          compute: (r) => { const e = expectedOf(r); return e === null ? "" : String(e); },
        },
        { key: "counted", label: "Counted", type: "number", width: 90 },
        {
          key: "variance", label: "Variance", type: "computed", width: 90,
          compute: (r) => { const e = expectedOf(r); const c = num(r.counted); return e === null || c === null ? "" : String(c - e); },
        },
      ],
      check(r) {
        const e = expectedOf(r);
        const c = num(r.counted);
        if (c === null) return warn("Count missing");
        if (e === null) return warn("Opening / received / used missing");
        const v = c - e;
        if (v === 0) return ok("Match");
        const pct = Math.abs(v) / Math.max(Math.abs(e), 1);
        return pct > 0.02 ? fail(`Variance ${v} (${Math.round(pct * 100)}%)`) : warn(`Variance ${v}`);
      },
    },
  ],
};

/* ───────── 5. Raw material — incoming ingredients and packaging ───────── */
const localToday = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Checks shared by the two incoming raw-material sheets.
const RM_CHECK_COLUMNS = [
  { key: "pest", label: "Pest Activity", ar: "نشاط حشرات", type: "select", options: YES_NO, width: 110 },
  { key: "broken", label: "Broken / Damaged", ar: "مكسور / تالف", type: "select", options: YES_NO, width: 120 },
  { key: "physical", label: "Physical Contamination", ar: "تلوث فيزيائي", type: "select", options: YES_NO, width: 135 },
  { key: "action", label: "Corrective Action", ar: "الإجراء التصحيحي", width: 200 },
  { key: "remarks", label: "Remarks", ar: "ملاحظات", width: 180 },
];
const rmIssues = (r) => {
  const issues = [];
  if (r.pest === "Yes") issues.push(fail("Pest activity — reject or quarantine"));
  if (r.physical === "Yes") issues.push(fail("Physical contamination — reject"));
  if (r.broken === "Yes") issues.push(warn("Broken / damaged — count and record"));
  return issues;
};

const rmIngredients = {
  type: "sweets_rm_ingredients_inspection",
  icon: "🧪",
  label: "RM Ingredients Inspection",
  desc: "Incoming ingredients: dates, invoice, pests, damage, contamination",
  title: "Raw Material Inspection — Ingredients",
  header: COMMON_HEADER,
  tables: [
    {
      key: "items",
      title: "Ingredients received",
      defaultRows: 8,
      columns: [
        { key: "item", label: "Item Name", ar: "اسم الصنف", width: 190, catalog: true },
        { key: "supplier", label: "Supplier", ar: "المورد", width: 170 },
        { key: "prodDate", label: "Prod. Date", ar: "تاريخ الإنتاج", type: "date", width: 130 },
        { key: "expDate", label: "Exp. Date", ar: "تاريخ الانتهاء", type: "date", width: 130 },
        { key: "invoiceNo", label: "Invoice No", ar: "رقم الفاتورة", width: 120 },
        ...RM_CHECK_COLUMNS,
      ],
      check(r) {
        const issues = rmIssues(r);
        if (r.expDate && r.expDate < localToday()) issues.push(fail("Expired"));
        if (!r.item) issues.push(warn("Item missing"));
        if (!r.supplier) issues.push(warn("Supplier missing"));
        if (!r.invoiceNo) issues.push(warn("Invoice missing — cannot trace"));
        return firstIssue(issues);
      },
    },
  ],
};

const rmPackaging = {
  type: "sweets_rm_packaging_inspection",
  icon: "📦",
  label: "RM Packaging Inspection",
  desc: "Incoming packaging: specification, invoice, pests, damage, contamination",
  title: "Raw Material Inspection — Packaging",
  header: COMMON_HEADER,
  tables: [
    {
      key: "items",
      title: "Packaging received",
      defaultRows: 8,
      columns: [
        { key: "item", label: "Item Name", ar: "اسم الصنف", width: 190, catalog: true },
        { key: "supplier", label: "Supplier", ar: "المورد", width: 170 },
        { key: "spec", label: "Specification", ar: "المواصفات", width: 170 },
        { key: "invoiceNo", label: "Invoice No", ar: "رقم الفاتورة", width: 120 },
        ...RM_CHECK_COLUMNS,
      ],
      check(r) {
        const issues = rmIssues(r);
        if (!r.item) issues.push(warn("Item missing"));
        if (!r.spec) issues.push(warn("Specification not recorded"));
        if (!r.supplier) issues.push(warn("Supplier missing"));
        if (!r.invoiceNo) issues.push(warn("Invoice missing — cannot trace"));
        return firstIssue(issues);
      },
    },
  ],
};

// Arabic for the two raw-material cards. The shell and the sheets look these up
// by their English text; addArabic keeps any entry that already exists.
addArabic({
  "RM Ingredients Inspection": "فحص المكونات الخام",
  "Incoming ingredients: dates, invoice, pests, damage, contamination": "المكونات الواردة: التواريخ والفاتورة والحشرات والتلف والتلوث",
  "New Ingredient Inspection": "فحص مكونات جديد",
  "Inspect ingredients as they arrive": "افحص المكونات عند وصولها",
  "View Ingredient Inspections": "عرض فحوصات المكونات",
  "Browse saved ingredient inspections": "تصفح فحوصات المكونات المحفوظة",
  "Raw Material Inspection — Ingredients": "فحص المواد الخام — المكونات",
  "Ingredients received": "المكونات المستلمة",
  "RM Packaging Inspection": "فحص مواد التعبئة",
  "Incoming packaging: specification, invoice, pests, damage, contamination": "مواد التعبئة الواردة: المواصفات والفاتورة والحشرات والتلف والتلوث",
  "New Packaging Inspection": "فحص تعبئة جديد",
  "Inspect packaging as it arrives": "افحص مواد التعبئة عند وصولها",
  "View Packaging Inspections": "عرض فحوصات التعبئة",
  "Browse saved packaging inspections": "تصفح فحوصات التعبئة المحفوظة",
  "Raw Material Inspection — Packaging": "فحص المواد الخام — التعبئة",
  "Packaging received": "مواد التعبئة المستلمة",
  "Checked By": "فحص بواسطة",
  "Verified By (QA)": "تحقق بواسطة (الجودة)",
});

export const CARD_LOG_SCHEMAS = [hse, maintenance, returns, stockCount, rmIngredients, rmPackaging];

export const cardSchemaByType = (type) => CARD_LOG_SCHEMAS.find((s) => s.type === type) || null;
