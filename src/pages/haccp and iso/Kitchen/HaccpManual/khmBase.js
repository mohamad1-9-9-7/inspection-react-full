// src/pages/haccp and iso/Kitchen/HaccpManual/khmBase.js
// Kitchen HACCP Manual — shared vocabulary: document identity, chapters, the
// records the manual cites (each one a live form in the system) and the
// helpers every content file uses.
//
// Every piece of text is bilingual: { en, ar }. A table cell may also be a
// plain string when it reads the same in both languages (a temperature, a code).

/** Bilingual text. */
export const L = (en, ar) => ({ en, ar });

/** Resolve a bilingual value (or a plain string) for the current language. */
export function tx(v, lang) {
  if (v == null) return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map((x) => tx(x, lang));
  return lang === "ar" ? v.ar ?? v.en ?? "" : v.en ?? v.ar ?? "";
}

/* ───────────────────────── document identity ───────────────────────── */

export const KHM_META = {
  docNo: "FSM-CCP01",
  title: L("HACCP Manual — Central Kitchen", "دليل نظام HACCP — المطبخ المركزي"),
  site: L("Al Warqa Central (Cloud) Kitchen — POS 19", "مطبخ الورقاء المركزي (السحابي) — POS 19"),
  brand: "AL MAWASHI",
  company: L(
    "Al Mawashi Braai Restaurant L.L.C. — Trans Emirates Livestock Trading L.L.C. (Al Mawashi)",
    "مطعم المواشي براي ذ.م.م — ترانس إميريتس لتجارة المواشي ذ.م.م (المواشي)"
  ),
  standard: L(
    "Codex HACCP (CXC 1-1969, Rev. 2022) · Dubai Municipality Food Code",
    "نظام HACCP وفق الدستور الغذائي (CXC 1-1969، مراجعة 2022) · الكود الغذائي لبلدية دبي"
  ),
  supersedes: L(
    "Issue 01 / Rev 00 (05.05.2022) — Jebel Ali central kitchen",
    "الإصدار 01 / المراجعة 00 (05.05.2022) — المطبخ المركزي في جبل علي"
  ),
};

/* ───────────────────────── chapters ───────────────────────── */

export const KHM_CHAPTERS = [
  { id: "doc", icon: "📋", title: L("Document Control", "ضبط الوثيقة"), prefix: "0" },
  { id: "gen", icon: "🏢", title: L("1. General", "1. عام"), prefix: "1" },
  { id: "prp", icon: "🏗️", title: L("2. Premises & Facilities", "2. المنشأة والمرافق"), prefix: "2" },
  { id: "ops", icon: "🍳", title: L("3. Control of Operations", "3. ضبط العمليات"), prefix: "3" },
  { id: "hyg", icon: "🧽", title: L("4. Cleaning, Maintenance & Pests", "4. التنظيف والصيانة والآفات"), prefix: "4" },
  { id: "ppl", icon: "👷", title: L("5. Personnel", "5. العاملون"), prefix: "5" },
  { id: "sys", icon: "⚙️", title: L("6. Management Procedures", "6. الإجراءات الإدارية"), prefix: "6" },
  { id: "annex", icon: "📑", title: L("Annexes — HACCP Plan", "الملاحق — خطة HACCP"), prefix: "A" },
];

/* ───────────────────────── system records ─────────────────────────
   Each entry is a live form in the app. `tab` opens the POS 19 entry page
   on that form; `route` points at a module page. */

const POS19 = (tab) => `/monitor/pos19?tab=${tab}`;

export const KHM_RECORDS = {
  receiving: { route: POS19("receivingLog"), ref: "FSM-QM/REC/RL", title: L("Receiving Log", "سجل الاستلام") },
  storageTemp: { route: POS19("temperatureMonitoring"), ref: "FSM-QM/REC/TM", title: L("Coolers & Freezer Temperature Log", "سجل حرارة المبردات والفريزر") },
  dryStore: { route: POS19("dryStore"), ref: "FSM-QM/REC/DS", title: L("Dry Store Temperature & Humidity", "سجل حرارة ورطوبة المخزن الجاف") },
  defrosting: { route: POS19("defrosting"), ref: "FSM-QM/REC/DF", title: L("Defrosting Record", "سجل إذابة التجميد") },
  vegSanitation: { route: POS19("vegSanitation"), ref: "FSM-QM/REC/VS", title: L("Fruit & Vegetable Sanitation Record (CCP-1)", "سجل تعقيم الخضار والفواكه (CCP-1)") },
  cooking: { route: POS19("cookingTemperature"), ref: "FSM-QM/REC/CR", title: L("Cooking Temperature Record (CCP-2)", "سجل حرارة الطبخ (CCP-2)") },
  blastChill: { route: POS19("blastFreezer"), ref: "TELT/CK/QA/BF/1", title: L("Blast Chiller Monitoring Log (CCP-3)", "سجل مراقبة المبرّد السريع (CCP-3)") },
  cooling: { route: POS19("cooling"), ref: "FSM-QM/REC/CL", title: L("Cooling Temperature Log (CCP-3 back-up)", "سجل التبريد (بديل CCP-3)") },
  reheating: { route: POS19("reheating"), ref: "FSM-QM/REC/RH", title: L("Reheating Temperature Log (CCP-4)", "سجل إعادة التسخين (CCP-4)") },
  hotHolding: { route: POS19("hotHoldingTemp"), ref: "FSM-QM/REC/HH", title: L("Hot Holding Temperature Log (CCP-5)", "سجل الحفظ الساخن (CCP-5)") },
  finishedProduct: { route: POS19("finishedProduct"), ref: "FSM-QM/REC/FP", title: L("Finished Product Monitoring (CCP-6)", "مراقبة المنتج النهائي (CCP-6)") },
  transport: { route: "/car/loading-reports", ref: "CARS/DT", title: L("Driver Trip & Loading Temperature Record (CCP-7)", "سجل رحلة السائق وحرارة التحميل (CCP-7)") },
  oil: { route: POS19("oilQuality"), ref: "FS-HACCP/AWK/OIL/04", title: L("Frying Oil Quality — FFA Test Strips", "جودة زيت القلي — شرائح FFA") },
  traceability: { route: POS19("traceability"), ref: "FSM-QM/REC/TR", title: L("Traceability Log", "سجل التتبع") },
  calibration: { route: POS19("calibration"), ref: "FSM-QM/REC/CAL", title: L("Thermometer Calibration Log", "سجل معايرة موازين الحرارة") },
  hygiene: { route: POS19("personalHygiene"), ref: "FSM-QM/REC/PH", title: L("Personal Hygiene Checklist", "قائمة النظافة الشخصية") },
  cleaning: { route: POS19("dailyCleaningButchery"), ref: "FSM-QM/REC/DC", title: L("Daily Cleaning Checklist", "قائمة التنظيف اليومي") },
  cleaningProgramme: { route: POS19("cleaningProgramme"), ref: "FSM-QM/REC/CP", title: L("Cleaning Programme Schedule", "جدول برنامج التنظيف") },
  sanitizer: { route: POS19("sanitizerConcentration"), ref: "FSM-QM/REC/SC", title: L("Sanitizer Concentration Verification", "التحقق من تركيز المعقّم") },
  equipment: { route: POS19("equipmentInspection"), ref: "FSM-QM/REC/EI", title: L("Equipment Inspection & Sanitizing Log", "سجل فحص وتعقيم المعدات") },
  glass: { route: POS19("glassItemsCondition"), ref: "FSM-QM/REC/GL", title: L("Glass Items Condition Checklist", "قائمة حالة الأدوات الزجاجية") },
  wooden: { route: POS19("woodenItemsCondition"), ref: "FSM-QM/REC/WD", title: L("Wooden Items Condition Checklist", "قائمة حالة الأدوات الخشبية") },
  ncr: { route: POS19("nonConformance"), ref: "FSM-QM/REC/NCR", title: L("Non-Conformance Report", "تقرير عدم المطابقة") },
  sickness: { route: POS19("staffSickness"), ref: "FSM-QM/REC/SS", title: L("Staff Sickness / Injury Report", "تقرير مرض / إصابة موظف") },
  returnToWork: { route: POS19("employeeReturnToWork"), ref: "FSM-QM/REC/RW", title: L("Return-to-Work Clearance", "إذن العودة إلى العمل") },

  // Company-wide modules
  suppliers: { route: "/haccp-iso/supplier-evaluation", title: L("Supplier Approval & Evaluation", "اعتماد الموردين وتقييمهم") },
  calibrationExternal: { route: "/haccp-iso/calibration/view", title: L("External Calibration Certificates", "شهادات المعايرة الخارجية") },
  licenses: { route: "/haccp-iso/licenses-contracts/view", title: L("Licences & Contracts", "التراخيص والعقود") },
  water: { route: "/haccp-iso/water-testing/view", title: L("Water Testing", "فحوصات المياه") },
  glassRegister: { route: "/haccp-iso/glass-register/view", title: L("Glass & Brittle Plastic Register", "سجل الزجاج والبلاستيك القابل للكسر") },
  pest: { route: "/hse/pest-control", title: L("Pest Control", "مكافحة الآفات") },
  training: { route: "/training", title: L("Training Sessions & Assessments", "جلسات التدريب والاختبارات") },
  certificates: { route: "/training-certificates/view", title: L("EFST / PIC Certificates", "شهادات EFST / PIC") },
  ohc: { route: "/ohc", title: L("Occupational Health Cards (OHC)", "البطاقات الصحية المهنية (OHC)") },
  mockRecall: { route: "/haccp-iso/mock-recall/view", title: L("Mock Recall", "الاستدعاء التجريبي") },
  realRecall: { route: "/haccp-iso/real-recall/view", title: L("Product Recall", "استدعاء المنتج") },
  complaints: { route: "/haccp-iso/customer-complaints/view", title: L("Customer Complaints", "شكاوى العملاء") },
  internalAudit: { route: "/haccp-iso/internal-audit/view", title: L("Internal Audit", "التدقيق الداخلي") },
  mrm: { route: "/haccp-iso/mrm/view", title: L("Management / HACCP Review", "مراجعة الإدارة / HACCP") },
  documents: { route: "/haccp-iso/document-register/view", title: L("Document Register", "سجل الوثائق") },
  changes: { route: "/haccp-iso/change-management/view", title: L("Change Management Log", "سجل إدارة التغيير") },
  policy: { route: "/haccp-iso/food-safety-policy", title: L("Food Safety & Halal Policy", "سياسة سلامة الغذاء والحلال") },
  halal: { route: "/haccp-iso/halal-assurance", title: L("Halal Assurance (HAMS)", "ضمان الحلال (HAMS)") },
  menu: { route: "/haccp-iso/kitchen/menu-nutrition/view", title: L("Menu Register — Nutrition & Allergens", "سجل المنيو — القيم الغذائية والحساسية") },
  foodDefense: { route: "/haccp-iso/food-defense", title: L("Food Defence Plan (TACCP / VACCP)", "خطة الدفاع الغذائي (TACCP / VACCP)") },
  dmInspection: { route: "/haccp-iso/dm-inspection/view", title: L("DM Inspections", "تفتيشات البلدية") },
};

/* ───────────────────────── storage limits (single source) ─────────────────────────
   The same numbers appear in the PRP text, the hazard analysis and the HACCP
   plan. Keeping them here means one edit changes the whole manual. They match
   the POS 19 entry forms. */

export const LIMITS = {
  chilled: "0 – 5°C",
  frozenProduct: "≤ -18°C",
  freezerAir: "-25°C … -12°C",
  dryStore: "≤ 25°C · ≤ 60% RH",
  cookCore: "≥ 75°C",
  cookPoultry: "≥ 82°C",
  hotHold: "≥ 60°C",
  reheat: "≥ 75°C",
  blastChill: "60°C → ≤ 5°C ≤ 90 min",
  coolStage1: "60°C → ≤ 21°C ≤ 2 h",
  coolStage2: "21°C → ≤ 5°C ≤ 4 h",
  paa: "60 – 80 ppm",
  // Back-up sanitiser when Peratek is out: chlorine tablets, 1 tablet / 20 L,
  // rinse before and after. Range + contact time to confirm against the label.
  chlorine: "50 – 200 ppm",
  chlorineDose: "1 tablet / 20 L",
  chlorineContact: "2 min",
  surfaceSanitizer: "200 – 400 ppm",
  thaw: "≤ 5°C · ≤ 24 h",
};
