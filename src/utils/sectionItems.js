// src/utils/sectionItems.js
// 🔐 Shared registry of "items" that can be restricted inside each top-level section.
//
// Each top-level icon on the dashboard is a "section" (e.g. "daily", "admin", "returns", "ohc").
// Inside each section, there are either:
//   - BRANCHES (physical locations like "POS 15", "FTR 1") — used by daily / admin
//   - PAGES    (cards on the hub page like "Browse Meat Daily")
//   - NONE     (the section is a single page — no inner restriction)
//
// Items can have a `subItems` array — shown as a popup modal when clicked in the BranchSelector.
// The stored allowedBranches values are always the sub-item IDs (leaf nodes), never the parent.

export const SECTION_ITEMS = {
  // ── branch-based ──
  daily: { kind: "branches" },
  admin: { kind: "branches" },

  // ── page-based ──
  returns: {
    kind: "pages",
    items: [
      { id: "returns",         icon: "📂", label: "Returns Reports", subItems: [
        { id: "returns.browse",  icon: "📂", label: "Browse" },
        { id: "returns.create",  icon: "📝", label: "Create" },
      ]},
      { id: "meatDaily",       icon: "📊", label: "Meat Daily", subItems: [
        { id: "meatDaily.browse",  icon: "📊", label: "Browse" },
        { id: "meatDaily.create",  icon: "🧾", label: "Create" },
      ]},
      { id: "customerReturns", icon: "👤", label: "Customer Returns", subItems: [
        { id: "customerReturns.browse",  icon: "👤", label: "Browse" },
        { id: "customerReturns.create",  icon: "✍️", label: "Create" },
      ]},
      { id: "qaComplaints", icon: "📨", label: "Quality Complaints", subItems: [
        { id: "qaComplaints.browse", icon: "📨", label: "Browse" },
        { id: "qaComplaints.create", icon: "📨", label: "Create" },
      ]},
      { id: "inventory",       icon: "📦", label: "Inventory Daily", subItems: [
        { id: "inventory.browse",  icon: "📦", label: "Browse" },
        { id: "inventory.create",  icon: "🧮", label: "Create" },
      ]},
      { id: "enoc",            icon: "⛽", label: "ENOC Returns", subItems: [
        { id: "enoc.browse",  icon: "⛽", label: "Browse" },
        { id: "enoc.create",  icon: "⛽", label: "Create" },
      ]},
      { id: "destruction",     icon: "🗑️", label: "Condemnation & Disposal", subItems: [
        { id: "destruction.browse",  icon: "🗑️", label: "Browse" },
        { id: "destruction.create",  icon: "📝", label: "Create" },
      ]},
      { id: "disposalLog",     icon: "⚖️", label: "Disposal Reconciliation (Odoo)", subItems: [
        { id: "disposalLog.compare", icon: "⚖️", label: "Disposal vs Returns comparison" },
        { id: "disposalLog.import",  icon: "📥", label: "Import Odoo disposal file" },
        { id: "disposalLog.approve", icon: "✅", label: "Approve / reopen a reconciled month" },
      ]},
    ],
  },

  ohc: {
    kind: "pages",
    items: [
      { id: "ohc", icon: "🩺", label: "OHC Certificates", subItems: [
        { id: "ohc.upload", icon: "📥", label: "Upload New Certificate" },
        { id: "ohc.view",   icon: "📋", label: "View / Browse Certificates" },
      ]},
    ],
  },

  // ── system-wide sections — no inner restriction (full access if section is granted) ──
  inspector:        { kind: "none" },
  calendar:         { kind: "none" },
  kpi:              { kind: "none" },
  cars:             { kind: "none" },
  maintenance:      { kind: "none" },
  qcsView:          { kind: "none" },

  // 🏷️ المنتج النهائي — إدخال التقارير وتصفّح المحفوظ منها
  finalProduct: {
    kind: "pages",
    items: [
      { id: "finalProduct.entry",   icon: "📝", label: "Report Entry" },
      { id: "finalProduct.reports", icon: "📋", label: "Saved Reports" },
    ],
  },

  training: {
    kind: "pages",
    items: [
      { id: "training", icon: "🎓", label: "Training Certificates", subItems: [
        { id: "training.upload", icon: "📥", label: "Upload / Add Certificate" },
        { id: "training.view",   icon: "📋", label: "View / Browse Certificates" },
      ]},
    ],
  },

  internalTraining: { kind: "none" },

  iso: {
    kind: "pages",
    items: [
      { id: "haccp-manual",          icon: "📕", label: "HACCP Manual" },
      { id: "food-safety-policy",    icon: "📜", label: "Food Safety & Halal Policy" },
      { id: "halal-assurance",       icon: "🕌", label: "Halal Assurance (HAMS)" },
      { id: "risk-register",         icon: "🎯", label: "FSMS Risk Register" },
      { id: "opportunity-register",  icon: "💡", label: "Opportunity Register" },
      { id: "change-management",     icon: "🔄", label: "Change Management Log" },
      { id: "food-defense",          icon: "🛡️", label: "Food Defense Plan (TACCP/VACCP)" },
      { id: "haccp-dashboard",       icon: "📊", label: "HACCP Dashboard" },
      { id: "product-details",       icon: "📦", label: "Product Details", subItems: [
        { id: "product-details.entry", icon: "📝", label: "Product Entry" },
        { id: "product-details.view",  icon: "📋", label: "View Products" },
      ]},
      { id: "kitchen",               icon: "🍽️", label: "Kitchen (المطبخ)", subItems: [
        { id: "kitchen.menu-nutrition", icon: "🔥", label: "Menu Calories & Nutrition" },
        { id: "kitchen.haccp-manual",   icon: "📕", label: "Kitchen HACCP Manual" },
        { id: "kitchen.recipes",        icon: "🍲", label: "Kitchen Recipes (BOMs)" },
      ]},
      { id: "licenses-contracts",    icon: "📋", label: "Licenses & Contracts" },
      { id: "site-certificates",     icon: "📜", label: "Site Certificates" },
      { id: "dm-inspection",         icon: "🔍", label: "DM Inspection" },
      { id: "supplier-evaluation",   icon: "✅", label: "Supplier Evaluation" },
      { id: "sop-ssop",              icon: "📘", label: "SOP & sSOP" },
      { id: "document-register",     icon: "📚", label: "Document Register" },
      { id: "legal-register",        icon: "🏛️", label: "Legal Register" },
      { id: "external-documents",    icon: "🌐", label: "External Documents" },
      { id: "glass-register",        icon: "🪟", label: "Glass & Brittle Register" },
      { id: "mock-recall",           icon: "🔄", label: "Mock Recall" },
      { id: "real-recall",           icon: "🚨", label: "Real Product Recall" },
      { id: "product-withdrawal",    icon: "📦", label: "Product Withdrawal" },
      { id: "water-testing",         icon: "💧", label: "Water & Ice Testing Log" },
      { id: "ccp-monitoring",        icon: "🎯", label: "CCP Monitoring" },
      { id: "objectives",            icon: "🎯", label: "FSMS Objectives" },
      { id: "customer-complaints",   icon: "📞", label: "Customer Complaints" },
      { id: "communication-log",      icon: "📢", label: "FSMS Communication Log" },
      { id: "continual-improvement", icon: "🌱", label: "Continual Improvement" },
      { id: "mrm",                   icon: "📋", label: "Management Review (MRM)" },
      { id: "calibration",           icon: "🌡️", label: "Calibration Log" },
      { id: "internal-calibration",  icon: "🌡",  label: "Internal Calibration" },
    ],
  },

  hse: {
    kind: "pages",
    items: [
      { id: "company-profile",       icon: "🏛️", label: "Company Profile" },
      { id: "policies",              icon: "📜", label: "Policies" },
      { id: "sops",                  icon: "📘", label: "SOPs" },
      { id: "risk-register",         icon: "⚠️", label: "Risk Register" },
      { id: "incident-report",       icon: "🚨", label: "Incident Report" },
      { id: "ncr",                   icon: "🚫", label: "NCR (Non-Conformance)" },
      { id: "fire-equipment",        icon: "🧯", label: "Fire Equipment" },
      { id: "emergency-contacts",    icon: "📞", label: "Emergency Contacts" },
      { id: "welfare",               icon: "🏠", label: "Worker Welfare" },
      { id: "forklift-inspection",   icon: "🚜", label: "Forklift Inspection" },
      { id: "toolbox-meeting",       icon: "🗣️", label: "Toolbox Meeting" },
      { id: "monthly-safety",        icon: "📊", label: "Monthly Safety Report" },
      { id: "kpis",                  icon: "📈", label: "KPI Dashboard" },
      { id: "work-permit",           icon: "📋", label: "Work Permits" },
      { id: "cleaning-log",          icon: "🧼", label: "Cleaning & Sanitation" },
      { id: "swabs-log",             icon: "🧫", label: "Microbiological Swabs" },
      { id: "pest-control",          icon: "🪳", label: "Pest Control" },
      { id: "equipment-maintenance", icon: "🔧", label: "Equipment Maintenance" },
      { id: "evacuation-drills",     icon: "🚨", label: "Evacuation Drills" },
      { id: "ppe-log",               icon: "🧤", label: "PPE Issue Log" },
      { id: "waste-log",             icon: "🗑️", label: "Waste Disposal" },
      { id: "capa-tracker",          icon: "📌", label: "CAPA Tracker" },
      { id: "licenses",              icon: "🪪", label: "Licenses & Certifications" },
    ],
  },

  butcher: {
    kind: "pages",
    items: [
      { id: "butcher.entry",      icon: "🔪", label: "Record Cut Weights" },
      { id: "butcher.mywork",     icon: "👤", label: "My Work" },
      { id: "butcher.view",       icon: "📋", label: "Butcher Reports" },
      { id: "butcher.supervisor", icon: "🧑‍🍳", label: "Supervisor Board" },
    ],
  },

  // 👥 القوى العاملة — الملاحم والجزارون والمشرفون (وحدة مستقلّة عن butcher)
  workforce: {
    kind: "pages",
    items: [
      { id: "workforce.people", icon: "👥", label: "People (butchers & supervisors)" },
      { id: "workforce.sites",  icon: "🏪", label: "Butcheries (sites)" },
      { id: "workforce.gate",   icon: "🚪", label: "Gate simulator" },
      { id: "workforce.log",    icon: "🕰️", label: "Movement log" },
      { id: "workforce.rules",  icon: "⚙️", label: "Access rules" },
    ],
  },

  // 🏭 التصنيع — الأصناف وقوائم التقطيع (BOM) فقط
  mrp: {
    kind: "pages",
    items: [
      { id: "mrp.items",   icon: "📦", label: "Items & Materials" },
      { id: "mrp.bom",     icon: "🧾", label: "Cutting BOMs" },
      { id: "mrp.audit",   icon: "🕰️", label: "Change log" },
    ],
  },

  // ⚙️ الإعدادات — كل أداة صلاحية لحالها.
  //
  // سبب التفصيل: «كتالوج المنتجات» بيتطلب موظف يضيف منتجات وباركودات، وهاد
  // شغل يومي ما إله علاقة بالنسخ الاحتياطي ولا بشجرة التواريخ. فبدل ما نعطيه
  // الإعدادات كلها، منعطيه بندها لحاله.
  //
  // المعرّفات هنّ نفس `item.id` بـSECTIONS داخل SettingsPage مسبوقة بـ"settings."،
  // فالربط سطر واحد هناك ولا في جدول ترجمة بينساه حدا.
  //
  // ⚠️ أقسام الحسابات/الفوترة/الأمان/أدوات المدير مش مذكورة هون عن قصد:
  // SettingsPage أصلاً ما بيعرضها لغير الأدمن مهما كانت القائمة.
  settings: {
    kind: "pages",
    items: [
      { id: "settings.products",        icon: "🏷️", label: "Products Catalog" },
      { id: "settings.employees",       icon: "👥", label: "Employees" },
      { id: "settings.staff-directory", icon: "🧑‍🍳", label: "Staff Directory" },
      { id: "settings.inventory",       icon: "🗃️", label: "Data Inventory" },
      { id: "settings.date-tree",       icon: "📆", label: "Date Tree Explorer" },
      { id: "settings.export",          icon: "📤", label: "Bulk Export" },
      { id: "settings.backup",          icon: "💾", label: "Backup & Restore" },
      { id: "settings.excel-backup",    icon: "🗂️", label: "Excel Backup" },
      { id: "settings.appearance",      icon: "🎨", label: "Appearance & Language" },
      { id: "settings.notifications",   icon: "🔔", label: "Notifications" },
    ],
  },
};

/**
 * Check whether a specific page id is visible to the current user under a given section.
 *  - Admin / Full Access → always true
 *  - No restriction list configured for that section → true
 *  - Restriction list non-empty and id is in it → true
 *  - Restriction list non-empty and id is NOT in it → false
 */
export function isItemAllowed(section, itemId) {
  let user = {};
  try { user = JSON.parse(localStorage.getItem("currentUser") || "{}"); } catch (err) { console.warn("sectionItems.js: ignored error", err); /* ignore */  }
  if (user.isAdmin || user.isSuperAdmin) return true;  // الأدمن الشامل متل الأدمن
  if (Array.isArray(user.permissions) && user.permissions.includes("*")) return true;

  const ab = user.allowedBranches;
  // Legacy array format applied only to daily/admin historically — ignore for page-based sections.
  if (Array.isArray(ab)) return true;

  const list = ab && Array.isArray(ab[section]) ? ab[section] : null;
  if (!list || list.length === 0) return true; // no restriction set
  return list.includes(itemId);
}
