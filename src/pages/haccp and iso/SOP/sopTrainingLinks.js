// src/pages/haccp and iso/SOP/sopTrainingLinks.js
// The ONE map between controlled documents (SOP / sSOP / Policy) and the
// internal trainings (Training Admin module keys).
//
// Internal training is the source of truth for training evidence: an SOP never
// stores its own training records — it reads the training sessions of the
// trainings linked here. Both sides read this file: the SOP viewer shows the
// linked trainings, the training reference shows the linked documents.
//
// Changing a link changes the document → add a revision in sopRevisions.js.

/** New trainings written to close SOP gaps (docs/training-imports/sop-gap-trainings.json). */
export const GAP_TRAININGS = {
  TRACE: "Traceability, Recall & Withdrawal",
  DEFENSE: "Food Defense & Food Fraud",
  SUPPLIERS: "Supplier & Service Provider Control",
  COMPLAINTS: "Customer Complaint Handling",
  PRODUCT: "Rework & New Product Approval",
  GLASS: "Glass, Brittle Plastic & Foreign Bodies",
  VISITORS: "Visitors & Contractors Rules",
  MAINT: "Maintenance & Hygienic Equipment",
};
const G = GAP_TRAININGS;

/** Arabic names of the gap trainings (until Training Admin's meta is loaded). */
export const GAP_TRAININGS_AR = {
  [G.TRACE]: "التتبع والاسترجاع والسحب",
  [G.DEFENSE]: "الدفاع الغذائي والغش الغذائي",
  [G.SUPPLIERS]: "ضبط الموردين ومزودي الخدمات",
  [G.COMPLAINTS]: "التعامل مع شكاوى العملاء",
  [G.PRODUCT]: "إعادة التصنيع واعتماد المنتجات الجديدة",
  [G.GLASS]: "الزجاج والبلاستيك القابل للكسر والأجسام الغريبة",
  [G.VISITORS]: "قواعد الزوار والمقاولين",
  [G.MAINT]: "الصيانة والمعدات الصحية",
};

const HYG = "Personnel Hygiene";
const GHP = "GHP / Cleaning & Sanitation";
const TEMP = "Time & Temperature / CCP";
const CHEM = "Chemical Safety (Food + OHS)";

/** document id → training module keys (direct links only). */
export const SOP_TRAININGS = {
  "sop-01": [HYG],
  "sop-02": [GHP],
  "sop-03": [GHP],
  "sop-04": [GHP],
  "sop-05": ["Pest Control Awareness"],
  "sop-06": ["Receiving"],
  "sop-07": [TEMP],
  "sop-08": [TEMP],
  "sop-09": [G.TRACE],
  "sop-10": [G.TRACE],
  "sop-11": [GHP, CHEM],
  "sop-12": ["Allergen Control"],
  "sop-13": [G.SUPPLIERS],
  "sop-14": [TEMP],
  "sop-15": [HYG],
  "sop-16": ["Receiving"],
  "sop-17": ["Waste Management"],
  "sop-18": [TEMP, "Storage"],
  "sop-19": [G.PRODUCT],
  "sop-20": [],                       // governs the training programme itself
  "sop-21": [CHEM],
  "sop-22": [G.DEFENSE],
  "sop-23": [G.DEFENSE],
  "sop-24": ["Waste Management"],
  "sop-25": [G.PRODUCT],
  "sop-26": [G.COMPLAINTS],
  "sop-27": [G.SUPPLIERS],
  "sop-28": [G.SUPPLIERS],
  "sop-29": ["OHS: Fire Safety & Emergency"],
  "sop-30": [G.TRACE],
  // New SOPs written to cover trainings that had no procedure
  "sop-31": ["HACCP Basics"],
  "sop-32": ["Storage"],
  "sop-33": ["Cross Contamination Control", "Halal Awareness"],
  "sop-34": ["TESTO OIL — Oil Quality Test"],
  "sop-35": ["Quality System Usage"],
  "ssop-01": [GHP],
  "ssop-02": [GHP],
  "ssop-03": [G.MAINT],
  "ssop-04": [GHP],
  "ssop-05": [GHP],
  "ssop-06": [GHP],
  "ssop-07": [G.MAINT],
  "policy-01": [G.VISITORS],
  "policy-02": [G.GLASS],
};

/** The SOP that governs the training programme (shown instead of a link list). */
export const TRAINING_GOVERNING_SOP = "sop-20";

/** Occupational-safety trainings are covered by the HSE SOP register (/hse/sops). */
export const HSE_SOP_LINKS = {
  "OHS: PPE & Safe Work": [{ code: "SOP-OHS-02", en: "PPE usage", ar: "استخدام معدات الوقاية الشخصية" }],
  "OHS: Knife Safety": [{ code: "SOP-OHS-05", en: "Safe knife & slicer handling", ar: "التعامل الآمن مع السكاكين وآلات التقطيع" }],
  "OHS: Manual Handling": [{ code: "SOP-OHS-06", en: "Safe manual lifting & trolley handling", ar: "الرفع اليدوي الآمن للأحمال والتعامل مع العربات" }],
  "OHS: Loading & Unloading": [{ code: "SOP-OHS-11", en: "Safe vehicle loading & unloading", ar: "التحميل والتفريغ الآمن للمركبات" }],
  "OHS: Fire Safety & Emergency": [{ code: "SOP-EM-01", en: "Fire & evacuation response plan", ar: "خطة الاستجابة للحرائق والإخلاء" }],
  "OHS: First Aid & Incident Reporting": [
    { code: "SOP-EM-04", en: "Major injury & first aid response", ar: "الاستجابة للإصابات الجسيمة والإسعافات الأولية" },
    { code: "SOP-OHS-09", en: "Incident & near-miss reporting + investigation", ar: "الإبلاغ عن الحوادث وشبه الحوادث والتحقيق" },
  ],
  [CHEM]: [{ code: "SOP-OHS-12", en: "Chemical storage, handling & safety data sheets", ar: "تخزين وتداول المواد الكيميائية وأوراق بيانات السلامة" }],
  "Halal Awareness": [{ code: "SOP-FS-08", en: "Halal/Non-Halal segregation", ar: "فصل اللحوم الحلال وغير الحلال" }],
};

const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();

/** Training module keys linked to a document. */
export function trainingsForSop(sopId) {
  return SOP_TRAININGS[sopId] || [];
}

/** Document ids linked to a training (module name compared case-insensitively). */
export function sopIdsForTraining(moduleName) {
  const m = norm(moduleName);
  if (!m) return [];
  return Object.keys(SOP_TRAININGS).filter((id) => SOP_TRAININGS[id].some((k) => norm(k) === m));
}

/** HSE SOPs linked to a training. */
export function hseSopsForTraining(moduleName) {
  const m = norm(moduleName);
  const key = Object.keys(HSE_SOP_LINKS).find((k) => norm(k) === m);
  return key ? HSE_SOP_LINKS[key] : [];
}
