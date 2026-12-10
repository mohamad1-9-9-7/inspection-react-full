// src/pages/monitor/branches/_shared/receivingRejection.js
// Receiving Rejection report — the lists and type slugs every branch shares.
//
// One report type per branch: `${prefix}_receiving_rejection` (pos6, pos10,
// pos11, pos15, pos19, ftr1, ftr2). The server keeps one record per
// (company, type, reportDate), so a record is the DAY's sheet and each refused
// product is one entry of `payload.rejections` (and the flat `entries` copy).
//
// Reasons / actions are stored as a stable `key` plus the English text, so
// exports read plain English and each screen shows its own language.

export const REJECTION_BRANCHES = [
  { branch: "POS 6",  prefix: "pos6" },
  { branch: "POS 10", prefix: "pos10" },
  { branch: "POS 11", prefix: "pos11" },
  { branch: "POS 15", prefix: "pos15" },
  { branch: "POS 19", prefix: "pos19" },
  { branch: "FTR 1",  prefix: "ftr1" },
  { branch: "FTR 2",  prefix: "ftr2" },
];

export const rejectionType = (prefix) => `${prefix}_receiving_rejection`;

export const REJECTION_REASONS = [
  { key: "temp",       en: "Temperature out of limit",          ar: "حرارة خارج الحد المسموح" },
  { key: "expired",    en: "Expired",                           ar: "منتهي الصلاحية" },
  { key: "shortLife",  en: "Short shelf life remaining",        ar: "صلاحية متبقية قصيرة" },
  { key: "packaging",  en: "Damaged / open packaging",          ar: "تغليف تالف أو مفتوح" },
  { key: "label",      en: "Missing / wrong label",             ar: "ملصق ناقص أو خاطئ" },
  { key: "sensory",    en: "Abnormal smell / colour / texture", ar: "رائحة أو لون أو قوام غير طبيعي" },
  { key: "contam",     en: "Contamination / foreign matter",    ar: "تلوث أو أجسام غريبة" },
  { key: "pest",       en: "Pest activity",                     ar: "وجود آفات" },
  { key: "vehicle",    en: "Vehicle not clean / not chilled",   ar: "المركبة غير نظيفة أو غير مبردة" },
  { key: "documents",  en: "Missing documents (halal / health)", ar: "مستندات ناقصة (حلال / صحية)" },
  { key: "spec",       en: "Wrong product / specification",     ar: "منتج أو مواصفات خاطئة" },
  { key: "quantity",   en: "Short weight / wrong quantity",     ar: "وزن ناقص أو كمية خاطئة" },
  { key: "other",      en: "Other",                             ar: "أخرى" },
];

export const REJECTION_ACTIONS = [
  { key: "returnedDriver",  en: "Returned with the driver",        ar: "أُرجع مع السائق" },
  { key: "returnSupplier",  en: "Held for supplier collection",    ar: "محجوز لحين استلام المورد" },
  { key: "quarantine",      en: "Quarantined pending decision",    ar: "معزول لحين القرار" },
  { key: "destroyed",       en: "Destroyed",                       ar: "أُتلف" },
];

export const REJECTION_UNITS = ["kg", "pcs", "box", "carton", "bag", "tray"];

export const reasonLabel = (key, isAr, fallback = "") => {
  const r = REJECTION_REASONS.find((x) => x.key === key);
  return r ? (isAr ? r.ar : r.en) : fallback;
};
export const actionLabel = (key, isAr, fallback = "") => {
  const a = REJECTION_ACTIONS.find((x) => x.key === key);
  return a ? (isAr ? a.ar : a.en) : fallback;
};

export const REJECTION_GUIDANCE = [
  { kind: "warn", en: "Do not accept the product into the store — record the refusal while the vehicle is still at the branch.", ar: "لا تُدخل المنتج للمخزن — سجّل الرفض والمركبة لسا بالفرع." },
  { kind: "tip",  en: "Write the product temperature and the vehicle temperature for every temperature refusal.", ar: "اكتب حرارة المنتج وحرارة المركبة لكل رفض بسبب الحرارة." },
  { kind: "tip",  en: "Take at least one clear photo of the product and its label.", ar: "صوّر المنتج وملصقه صورة واضحة على الأقل." },
  { kind: "warn", en: "Inform the supplier and QA the same day; quarantined stock must be labelled “REJECTED — DO NOT USE”.", ar: "بلّغ المورد والجودة بنفس اليوم؛ البضاعة المعزولة لازم يلزق عليها «مرفوض — لا يُستخدم»." },
];
