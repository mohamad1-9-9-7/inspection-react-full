// Supplier gap engine — what each evaluated supplier HAS and what it still OWES.
//
// Pure functions: the results page extracts the raw pieces from each
// supplier_self_assessment_form record (answers, fields, uploads, declaration,
// Halal, next evaluation date) and the latest supplier_performance score, and
// this file turns them into one checklist per supplier plus an overview.
//
// Checklist items (each one is either "have" or a gap):
//   • every questionnaire control shown to that supplier type
//       YES → compliant · NO → failed (major) · N/A / skipped → to confirm (minor)
//   • required company / contact fields              (missing → major)
//   • required documents for that type               (missing → major)
//   • optional / conditional documents               (missing → minor, NOT counted in completion)
//   • signed & stamped declaration                   (none → critical, ticked online only → major)
//   • Halal declaration where it applies             (missing → critical, expired → critical, requested → major)
//   • re-evaluation date                             (overdue → critical)
//   • questionnaire compliance vs pass mark (80%)    (below 60 → critical, below 80 → major)
//   • performance score vs pass mark (80)            (below → major)
import { attachmentFieldsForSupplierType } from "./supplierAttachmentFields";

export const PASS_MARK = 80;

/* Documents the questionnaire marks optional or "if available / if applicable" —
   still listed, never counted against completion. */
const OPTIONAL_DOCS = new Set([
  "att_hygiene_training",
  "att_lab_tests",
  "att_labels",
  "att_migration",
  "att_srv_insurance",
  "att_srv_report",
  "att_srv_sds",
  "att_vehicle_dm_card",
  "att_msds",
  "att_coc_packaging",
]);

export const REQUIRED_FIELDS = [
  { key: "company_name", en: "Company name", ar: "اسم الشركة" },
  { key: "company_address", en: "Company address", ar: "عنوان الشركة" },
  { key: "tqm_contact_name", en: "Quality contact — name", ar: "اسم مسؤول الجودة" },
  { key: "tqm_position_held", en: "Quality contact — position", ar: "منصب مسؤول الجودة" },
  { key: "tqm_telephone", en: "Quality contact — telephone", ar: "هاتف مسؤول الجودة" },
];

export const SEVERITY_ORDER = { critical: 0, major: 1, minor: 2 };

export const CATEGORY = {
  control: { en: "Questionnaire", ar: "الاستبيان" },
  field: { en: "Company details", ar: "بيانات الشركة" },
  document: { en: "Documents", ar: "المستندات" },
  declaration: { en: "Self-assessment declaration", ar: "إقرار التقييم الذاتي" },
  halal: { en: "Halal", ar: "الحلال" },
  evaluation: { en: "Re-evaluation", ar: "إعادة التقييم" },
  score: { en: "Score", ar: "الدرجة" },
};

export const GAP_STATUS = {
  failed: { en: "Failed (NO)", ar: "غير مطابق (لا)" },
  unanswered: { en: "N/A or skipped", ar: "غير متاح / لم يُجب" },
  missing: { en: "Missing", ar: "ناقص" },
  optional: { en: "Optional — not provided", ar: "اختياري — غير مرفق" },
  expired: { en: "Expired", ar: "منتهي" },
  requested: { en: "Requested — awaiting", ar: "مطلوب — بانتظار الرد" },
  overdue: { en: "Overdue", ar: "متأخر" },
  online: { en: "Signed copy missing", ar: "النسخة الموقّعة ناقصة" },
  below: { en: "Below pass mark", ar: "أقل من درجة النجاح" },
};

/** Overall standing of one supplier. */
export const SUPPLIER_STATUS = {
  complete: { en: "Complete", ar: "مكتمل", bg: "#dcfce7", fg: "#166534", border: "#86efac" },
  gaps: { en: "Has gaps", ar: "به نواقص", bg: "#fef3c7", fg: "#92400e", border: "#fcd34d" },
  critical: { en: "Critical", ar: "حرج", bg: "#fee2e2", fg: "#991b1b", border: "#fca5a5" },
};

export const SEVERITY_STYLE = {
  critical: { en: "Critical", ar: "حرج", bg: "#fee2e2", fg: "#991b1b", border: "#fca5a5" },
  major: { en: "Major", ar: "رئيسي", bg: "#ffedd5", fg: "#9a3412", border: "#fdba74" },
  minor: { en: "Minor", ar: "ثانوي", bg: "#f1f5f9", fg: "#475569", border: "#cbd5e1" },
};

const filled = (v) => String(v ?? "").trim() !== "";
const hasFiles = (fa, key) => {
  const list = fa?.[key];
  return Array.isArray(list) && list.some((f) => f && (f.url || typeof f === "string"));
};
const pick = (o, lang) => (lang === "ar" ? o.ar : o.en);

/** Normalised name used to match a questionnaire to its performance scorecard. */
export function supplierKey(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/\b(l\.?l\.?c|co|company|trading|est|establishment|fze|fzco|ltd|limited)\b\.?/g, " ")
    .replace(/[^a-z0-9؀-ۿ]+/g, " ")
    .trim();
}

/** Latest quarterly score per supplier from the supplier_performance payload. */
export function performanceIndex(...perfMaps) {
  const idx = new Map();
  perfMaps.forEach((m) => {
    Object.entries(m && typeof m === "object" ? m : {}).forEach(([name, rec]) => {
      const scores = (rec?.scores || []).map(Number).filter((n) => !Number.isNaN(n));
      if (!scores.length) return;
      idx.set(supplierKey(name), Math.round(scores[scores.length - 1]));
    });
  });
  return idx;
}

/**
 * input: {
 *   id, name, type, typeLabel, submittedAt, recordDate,
 *   expectedKeys: string[]          — yes/no controls shown to this type
 *   answers, fields, fieldAttachments,
 *   declState: "signed" | "online" | "none",
 *   halal: "notRequired" | "received" | "expired" | "requested" | "missing",
 *   halalUntil: Date | null,
 *   nextEval: Date | null, dueDays: number | null,
 *   perfScore: number | null,
 *   questionLabel: (key) => string,
 * }
 */
export function buildSupplierGap(input, lang = "en") {
  const ans = input.answers && typeof input.answers === "object" ? input.answers : {};
  const fields = input.fields && typeof input.fields === "object" ? input.fields : {};
  const fa = input.fieldAttachments && typeof input.fieldAttachments === "object" ? input.fieldAttachments : {};
  const qLabel = input.questionLabel || ((k) => k);

  /* Expected controls — fall back to whatever was answered when the type is unknown */
  const expected = input.expectedKeys && input.expectedKeys.length ? input.expectedKeys : Object.keys(ans);
  const expectedSet = new Set(expected);
  const extra = Object.keys(ans).filter((k) => !expectedSet.has(k));
  const controlKeys = [...expected, ...extra];

  const gaps = [];
  const add = (category, severity, item, status, detail = "", key = "") =>
    gaps.push({ category, severity, item, status, detail, key });

  let yes = 0;
  let no = 0;
  let na = 0;
  controlKeys.forEach((k) => {
    const v = ans[k];
    if (v === true) yes += 1;
    else if (v === false) {
      no += 1;
      add("control", "major", qLabel(k), "failed", "", k);
    } else {
      na += 1;
      add("control", "minor", qLabel(k), "unanswered", "", k);
    }
  });
  const totalControls = controlKeys.length;
  const compliance = yes + no ? Math.round((yes * 100) / (yes + no)) : null;

  /* Required fields */
  let fieldsHave = 0;
  REQUIRED_FIELDS.forEach((f) => {
    if (filled(fields[f.key])) fieldsHave += 1;
    else add("field", "major", pick(f, lang), "missing", "", f.key);
  });

  /* Documents */
  const docDefs = attachmentFieldsForSupplierType(input.type || "other");
  const docs = docDefs.map((d) => ({
    key: d.key,
    label: lang === "ar" ? d.labelAr : d.label,
    required: !OPTIONAL_DOCS.has(d.key),
    have: hasFiles(fa, d.key),
  }));
  docs.forEach((d) => {
    if (d.have) return;
    add("document", d.required ? "major" : "minor", d.label, d.required ? "missing" : "optional", "", d.key);
  });
  const docsRequired = docs.filter((d) => d.required);
  const docsHave = docsRequired.filter((d) => d.have).length;

  /* Declaration */
  const declLabel = lang === "ar" ? "إقرار التقييم الذاتي — النسخة الموقّعة والمختومة" : "Self-assessment declaration — signed & stamped copy";
  if (input.declState === "none") add("declaration", "critical", declLabel, "missing");
  else if (input.declState === "online") add("declaration", "major", declLabel, "online");

  /* Halal */
  const halalLabel = lang === "ar" ? "إقرار / شهادة الحلال" : "Halal declaration / certificate";
  const untilTxt = input.halalUntil ? fmtDay(input.halalUntil) : "";
  if (input.halal === "missing") add("halal", "critical", halalLabel, "missing");
  else if (input.halal === "expired") add("halal", "critical", halalLabel, "expired", untilTxt);
  else if (input.halal === "requested") add("halal", "major", halalLabel, "requested");

  /* Re-evaluation */
  const overdue = input.dueDays != null && input.dueDays < 0;
  if (overdue) {
    add(
      "evaluation",
      "critical",
      lang === "ar" ? "إعادة تقييم المورد" : "Supplier re-evaluation",
      "overdue",
      `${input.nextEval ? fmtDay(input.nextEval) : ""} (${Math.abs(input.dueDays)} ${lang === "ar" ? "يوم" : "days"})`
    );
  }

  /* Scores vs pass mark */
  if (compliance != null && compliance < PASS_MARK) {
    add(
      "score",
      compliance < 60 ? "critical" : "major",
      lang === "ar" ? "نسبة المطابقة في الاستبيان" : "Questionnaire compliance",
      "below",
      `${compliance}% / ${PASS_MARK}%`
    );
  }
  if (input.perfScore != null && input.perfScore < PASS_MARK) {
    add(
      "score",
      "major",
      lang === "ar" ? "درجة أداء المورد" : "Supplier performance score",
      "below",
      `${input.perfScore} / ${PASS_MARK}`
    );
  }

  gaps.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  /* Completion = items provided ÷ items owed (optional docs excluded).
     A NO answer is "provided" here — it shows up in compliance instead. */
  const owed =
    totalControls + REQUIRED_FIELDS.length + docsRequired.length + 1 + (input.halal && input.halal !== "notRequired" ? 1 : 0);
  const provided =
    yes + no + fieldsHave + docsHave + (input.declState === "signed" ? 1 : 0) + (input.halal === "received" ? 1 : 0);
  const completion = owed ? Math.round((provided * 100) / owed) : null;

  const critical = gaps.filter((g) => g.severity === "critical").length;
  const major = gaps.filter((g) => g.severity === "major").length;
  const minor = gaps.filter((g) => g.severity === "minor").length;
  const expiredCount = gaps.filter((g) => g.status === "expired" || g.status === "overdue").length;
  const status = critical ? "critical" : major ? "gaps" : "complete";

  return {
    id: input.id,
    name: input.name || "—",
    type: input.type || "",
    typeLabel: input.typeLabel || "—",
    submittedAt: input.submittedAt || "",
    recordDate: input.recordDate || "",
    controls: { total: totalControls, yes, no, na },
    compliance,
    perfScore: input.perfScore ?? null,
    passMark: PASS_MARK,
    passed: compliance != null && compliance >= PASS_MARK && (input.perfScore == null || input.perfScore >= PASS_MARK),
    fields: { total: REQUIRED_FIELDS.length, have: fieldsHave },
    docs,
    docsRequired: docsRequired.length,
    docsHave,
    declState: input.declState,
    halal: input.halal || "notRequired",
    halalUntil: input.halalUntil || null,
    nextEval: input.nextEval || null,
    dueDays: input.dueDays,
    overdue,
    gaps,
    critical,
    major,
    minor,
    expiredCount,
    completion,
    status,
  };
}

/** Overview counts across every supplier row. */
export function summarizeGaps(rows) {
  const list = rows || [];
  const n = list.length;
  const sum = (fn) => list.reduce((s, r) => s + (fn(r) || 0), 0);
  const avgOf = (fn) => {
    const vals = list.map(fn).filter((v) => v != null);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  return {
    suppliers: n,
    complete: list.filter((r) => r.status === "complete").length,
    withGaps: list.filter((r) => r.status === "gaps").length,
    critical: list.filter((r) => r.status === "critical").length,
    passed: list.filter((r) => r.passed).length,
    avgCompletion: avgOf((r) => r.completion),
    avgCompliance: avgOf((r) => r.compliance),
    failedControls: sum((r) => r.controls.no),
    unansweredControls: sum((r) => r.controls.na),
    missingDocs: sum((r) => r.docsRequired - r.docsHave),
    declMissing: list.filter((r) => r.declState !== "signed").length,
    halalIssues: list.filter((r) => ["missing", "expired", "requested"].includes(r.halal)).length,
    expired: sum((r) => r.expiredCount),
    totalGaps: sum((r) => r.critical + r.major),
  };
}

export function fmtDay(d) {
  const x = d instanceof Date ? d : new Date(d);
  if (isNaN(x)) return "";
  return `${String(x.getDate()).padStart(2, "0")}/${String(x.getMonth() + 1).padStart(2, "0")}/${x.getFullYear()}`;
}
