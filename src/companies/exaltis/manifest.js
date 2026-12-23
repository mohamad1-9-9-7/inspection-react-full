// src/companies/exaltis/manifest.js
// Sweets (Confectionery) industry template.
//
// Each report reuses the EXACT QCS report design (copied into
// src/companies/exaltis/reports/, English, with sweets_* report types so
// data never mixes with any other company). Company data is additionally
// isolated by company_id at the API layer.
//
// Two dashboard cards:
//   "daily" (entry) → open a report's INPUT page.
//   "view"  (viewer) → open a report's VIEW page (browse/read).
//
// Add a report: create/copy its Input + View components, then add one entry
// to REPORTS below. Nothing else changes.
import { lazy } from "react";
import { DAILY_LOG_SCHEMAS } from "./reports/dailyLogSchemas";
import { guideFor } from "./reports/sweetsReportGuides";
import { CARD_LOG_SCHEMAS } from "./reports/cardLogSchemas";
import { arOf } from "./reports/bilingual";
import { DM_CHECKED_URL } from "../../config/externalLinks";

const REPORT_PAGES = [
  {
    type: "sweets-ph",
    icon: "🧼",
    label: "Personal Hygiene",
    desc: "Personal hygiene checklist",
    Input: lazy(() => import("./reports/PersonalHygieneTab")),
    View: lazy(() => import("./reports/PersonalHygieneView")),
  },
  {
    type: "sweets-clean",
    icon: "🧽",
    label: "Daily Cleanliness",
    desc: "Daily cleaning checklist",
    Input: lazy(() => import("./reports/DailyCleanlinessTab")),
    View: lazy(() => import("./reports/DailyCleanlinessView")),
  },
  {
    type: "sweets-coolers",
    icon: "🌡️",
    label: "Cooler Temperatures",
    desc: "5 coolers + freezer temperature log",
    Input: lazy(() => import("./reports/CoolersTab")),
    View: lazy(() => import("./reports/CoolersView")),
  },
  {
    type: "sweets_visitor_checklist",
    icon: "🚶",
    label: "Visitor Checklist",
    desc: "Visitor log & hygiene compliance",
    Input: lazy(() => import("./reports/VisitorChecklistInput")),
    View: lazy(() => import("./reports/VisitorChecklistView")),
  },
  {
    type: "sweets_non_conformance",
    icon: "⚠️",
    label: "Non-Conformance",
    desc: "Non-conformance reports (NCR)",
    Input: lazy(() => import("./reports/NonConformanceReportInput")),
    View: lazy(() => import("./reports/NonConformanceReportsView")),
  },
  {
    type: "sweets_product_rejection",
    icon: "🚫",
    label: "Product Rejection",
    desc: "Rejected products & decisions",
    Input: lazy(() => import("./reports/ProductRejectionInput")),
    View: lazy(() => import("./reports/ProductRejectionView")),
  },
  {
    type: "sweets_pest_control",
    icon: "🐜",
    label: "Pest Control",
    desc: "Pest control visits & findings",
    Input: lazy(() => import("./reports/PestControlInput")),
    View: lazy(() => import("./reports/PestControlView")),
  },
  {
    type: "sweets_staff_sickness",
    icon: "🤒",
    label: "Sick Employee",
    desc: "Staff sickness / fitness to work",
    Input: lazy(() => import("./reports/StaffSicknessInput")),
    View: lazy(() => import("./reports/StaffSicknessView")),
  },
  // Schema-driven daily log sheets (Dubai Municipality / HACCP records).
  // Fields + compliance limits live in sweets/dailyLogSchemas.js; one engine
  // (SweetsDailyLog.jsx) renders entry, view and exports for all of them.
  ...DAILY_LOG_SCHEMAS.map((s) => ({
    type: s.type,
    icon: s.icon,
    label: s.label,
    desc: s.desc,
    Input: lazy(() => import("./reports/SweetsDailyLog").then((m) => ({ default: m.inputFor(s.type) }))),
    View: lazy(() => import("./reports/SweetsDailyLog").then((m) => ({ default: m.viewFor(s.type) }))),
  })),
];

// Every report carries its bilingual fill-in guide (sweetsReportGuides.js);
// the shell shows it above the input page and, limits only, above the view.
// labelAr/descAr come from the shared EN→AR dictionary (sweets/bilingual.jsx);
// `group` places the report under a heading in the card's sidebar.
const GROUP_OF = {
  "sweets-ph": "hygiene", "sweets-clean": "hygiene", sweets_sanitizer_chemicals: "hygiene",
  sweets_raw_receiving: "receiving", "sweets-coolers": "receiving", sweets_thawing: "receiving",
  sweets_baking_cooking: "production", sweets_cooling_display: "production", sweets_production_batch: "production",
  sweets_visitor_checklist: "people", sweets_staff_sickness: "people",
  sweets_non_conformance: "quality", sweets_product_rejection: "quality", sweets_pest_control: "quality",
  sweets_preventive_maintenance: "quality",
};
const REPORT_GROUPS = [
  { id: "hygiene", icon: "🧼", label: "Hygiene & Cleaning" },
  { id: "receiving", icon: "📦", label: "Receiving & Storage" },
  { id: "production", icon: "🏭", label: "Production" },
  { id: "people", icon: "👥", label: "People" },
  { id: "quality", icon: "✅", label: "Quality & Maintenance" },
].map((g) => ({ ...g, labelAr: arOf(g.label) }));

const REPORTS = REPORT_PAGES.map((r) => ({
  ...r,
  labelAr: arOf(r.label),
  descAr: arOf(r.desc),
  group: GROUP_OF[r.type] || null,
  guide: guideFor(r.type),
}));

// Arabic twins for every card text the shell shows.
const withAr = (c) => ({
  ...c,
  labelAr: arOf(c.label),
  descAr: arOf(c.desc),
  ...(c.inputLabel ? { inputLabelAr: arOf(c.inputLabel), inputDescAr: arOf(c.inputDesc) } : {}),
  ...(c.viewLabel ? { viewLabelAr: arOf(c.viewLabel), viewDescAr: arOf(c.viewDesc) } : {}),
  ...(c.reports ? { groups: REPORT_GROUPS } : {}),
});

// One pair card per log: card id, Arabic-ready copy, icon, colour, schema type.
const CARD_LOG_META = {
  sweets_hse_log: { id: "hse", icon: "🦺", grad: "linear-gradient(135deg,#eab308,#ca8a04)", label: "HSE", desc: "Safety walk-through and incidents", addLabel: "New HSE Log", addDesc: "Safety walk and incidents", viewLabel: "View HSE Logs", viewDesc: "Browse saved HSE logs" },
  sweets_maintenance_log: { id: "maintenance", icon: "🔧", grad: "linear-gradient(135deg,#ef4444,#dc2626)", label: "Maintenance", desc: "Breakdowns, repairs and restart clearance", addLabel: "New Work Order", addDesc: "Log a breakdown or repair", viewLabel: "View Work Orders", viewDesc: "Browse saved work orders" },
  sweets_product_returns: { id: "returns", icon: "↩️", grad: "linear-gradient(135deg,#f97316,#ea580c)", label: "Product Returns", desc: "Customer returns and what happened to them", addLabel: "New Return", addDesc: "Record returned products", viewLabel: "View Returns", viewDesc: "Browse saved returns" },
  sweets_stock_count: { id: "stock", icon: "📊", grad: "linear-gradient(135deg,#b45309,#92400e)", label: "Stock Count", desc: "Opening, in, out and counted stock", addLabel: "New Count", addDesc: "Count today's stock", viewLabel: "View Counts", viewDesc: "Browse saved stock counts" },
  sweets_rm_ingredients_inspection: { id: "rm-ingredients", icon: "🧪", grad: "linear-gradient(135deg,#a855f7,#7e22ce)", label: "RM Ingredients Inspection", desc: "Incoming ingredients: dates, invoice, pests, damage, contamination", addLabel: "New Ingredient Inspection", addDesc: "Inspect ingredients as they arrive", viewLabel: "View Ingredient Inspections", viewDesc: "Browse saved ingredient inspections" },
  sweets_rm_packaging_inspection: { id: "rm-packaging", icon: "📦", grad: "linear-gradient(135deg,#8b5cf6,#6d28d9)", label: "RM Packaging Inspection", desc: "Incoming packaging: specification, invoice, pests, damage, contamination", addLabel: "New Packaging Inspection", addDesc: "Inspect packaging as it arrives", viewLabel: "View Packaging Inspections", viewDesc: "Browse saved packaging inspections" },
};
const CARD_LOG_CARDS = CARD_LOG_SCHEMAS.map((s) => {
  const m = CARD_LOG_META[s.type];
  return {
    id: m.id,
    kind: "pair",
    label: m.label,
    desc: m.desc,
    icon: m.icon,
    grad: m.grad,
    inputLabel: m.addLabel,
    inputDesc: m.addDesc,
    inputIcon: "➕",
    viewLabel: m.viewLabel,
    viewDesc: m.viewDesc,
    viewIcon: "🗂️",
    Input: lazy(() => import("./reports/SweetsDailyLog").then((mod) => ({ default: mod.inputFor(s.type) }))),
    View: lazy(() => import("./reports/SweetsDailyLog").then((mod) => ({ default: mod.viewFor(s.type) }))),
  };
});

const sweets = {
  id: "sweets",
  // One language per page: each page shows English or Arabic alone, with its
  // own switch (utils/pageLang.js). The shell reads this flag.
  singleLanguage: true,
  label: "Confectionery",
  labelAr: arOf("Confectionery"),
  branchAr: arOf("Main Branch"),
  labelEn: "Confectionery",
  icon: "🍰",
  branch: "Main Branch", // single branch; stamped where relevant

  cards: [
    {
      id: "daily",
      kind: "entry",
      label: "Daily Reports",
      desc: "Fill in the daily operation reports",
      icon: "📋",
      grad: "linear-gradient(135deg,#0f766e,#14b8a6)",
      reports: REPORTS,
    },
    {
      id: "view",
      kind: "viewer",
      label: "View Reports",
      desc: "Browse all saved reports",
      icon: "🗂️",
      grad: "linear-gradient(135deg,#0891b2,#0e7490)",
      reports: REPORTS,
    },
    {
      // A card that opens to TWO inner cards: add + view (OHC design reused).
      id: "ohc",
      kind: "pair",
      label: "OHC Certificates",
      desc: "Occupational Health Cards",
      icon: "🩺",
      grad: "linear-gradient(135deg,#7c3aed,#6d28d9)",
      inputLabel: "Add Certificate",
      inputDesc: "Upload a new OHC certificate",
      inputIcon: "➕",
      viewLabel: "View Certificates",
      viewDesc: "Browse saved OHC certificates",
      viewIcon: "🗂️",
      Input: lazy(() => import("./ohc/OHCUpload")),
      View: lazy(() => import("./ohc/OHCView")),
    },
    {
      // Inspection (Internal Audit) — its own Add / View pages, isolated
      // under the sweets_internal_audit report type.
      id: "inspection",
      kind: "pair",
      label: "Inspection",
      desc: "Internal audit & inspection",
      icon: "📋",
      grad: "linear-gradient(135deg,#0891b2,#0e7490)",
      inputLabel: "New Audit",
      inputDesc: "Fill a new internal audit",
      inputIcon: "➕",
      viewLabel: "View Audits",
      viewDesc: "Browse saved audits",
      viewIcon: "🗂️",
      Input: lazy(() => import("./reports/InternalAuditInput")),
      View: lazy(() => import("./reports/InternalAuditView")),
    },
    {
      // Training Certificates (BFS / PIC / EFST / HACCP) — Add / View pages,
      // isolated under the sweets_training_certificate report type.
      id: "certificates",
      kind: "pair",
      label: "Training Certificates",
      desc: "BFS / PIC / EFST / HACCP certificates",
      icon: "🎓",
      grad: "linear-gradient(135deg,#f59e0b,#d97706)",
      inputLabel: "Add Certificate",
      inputDesc: "Upload a training certificate",
      inputIcon: "➕",
      viewLabel: "View Certificates",
      viewDesc: "Browse training certificates",
      viewIcon: "🗂️",
      Input: lazy(() => import("./certs/CertUpload")),
      View: lazy(() => import("./certs/CertView")),
    },
    {
      // Internal Training — the full training system (sessions, quiz links,
      // certificates, annual plan & yearly summary, gap analysis, settings),
      // copied from the other company's structure into companies/exaltis/training
      // with its own sweets_training_* types and confectionery modules.
      // (The earlier single-record sweets_training_record stays in backups.)
      id: "training",
      kind: "hub",
      label: "Internal Training",
      desc: "Sessions, quizzes, certificates & annual plan",
      icon: "🎓",
      grad: "linear-gradient(135deg,#16a34a,#15803d)",
      Hub: lazy(() => import("./training/SweetsTrainingHub")),
    },
    {
      // Vehicles hub — loading checks (truck temp ≤ 5 °C) + daily truck
      // cleaning, entry and reports. Same design as the fleet hub, but its own
      // companies/exaltis/cars copies and sweets_* report types.
      id: "cars",
      kind: "hub",
      label: "Vehicles",
      desc: "Loading checks & truck cleaning",
      icon: "🚚",
      grad: "linear-gradient(135deg,#2563eb,#7c3aed)",
      Hub: lazy(() => import("./cars/SweetsCarsHub")),
    },
    {
      // HACCP hub — placeholder module grid only (Supplier Evaluation, SOP,
      // CCP Monitoring, Dubai Municipality Inspection, Mock Recall). No real
      // report data yet; wire real Input/View pages in later.
      id: "haccp",
      kind: "hub",
      label: "HACCP",
      desc: "Food safety modules",
      icon: "🛡️",
      grad: "linear-gradient(135deg,#0f766e,#0891b2)",
      Hub: lazy(() => import("./reports/HaccpHub")),
    },
    {
      // Dubai Municipality portal — external link only: the card opens
      // dmchecked.dm.gov.ae in a new tab (GenericIndustryApp honours `href`).
      // Granted like any card ("sweets:dmChecked").
      id: "dmChecked",
      kind: "link",
      href: DM_CHECKED_URL,
      label: "Dubai Municipality",
      desc: "DM Checked — inspection reports portal",
      icon: "🏛️",
      grad: "linear-gradient(135deg,#b91c1c,#7f1d1d)",
    },
    // EXALTIS-only cards: HSE, maintenance work orders, product returns,
    // stock count — each a pair card (Add / View) on the shared log engine.
    ...CARD_LOG_CARDS,
    {
      // Company settings — admins only (GenericIndustryApp hides adminOnly
      // cards from everyone else). First tool: Excel export of every sweets
      // report, the same exporter Al Mawashi's Settings uses, scoped to the
      // catalog's "sweets" card.
      id: "settings",
      kind: "hub",
      adminOnly: true,
      label: "Settings",
      desc: "Products catalogue, employee reference and Excel export",
      icon: "⚙️",
      grad: "linear-gradient(135deg,#475569,#0f766e)",
      Hub: lazy(() => import("./settings/SweetsSettingsHub")),
    },
  ],
};

sweets.cards = sweets.cards.map(withAr);

export default sweets;
