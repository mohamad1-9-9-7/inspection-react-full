// D:\inspection-react-full\src\pages\haccp and iso\Supplier Approval\SupplierEvaluationResults.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./SupplierApproval.css";
import { getPublicOrigin } from "../../../config/publicOrigin";
import { useLangState, hideSectionLangToggle } from "../../../utils/appLang";
import { HaccpPage } from "../_shared/pageKit";
import { getActiveCompanyName } from "../../../utils/companyContext";
import HalalDeclarationPanel from "./HalalDeclarationPanel";
import SupplierDocRequest from "./SupplierDocRequest";
import SupplierReceivingPanel from "./SupplierReceivingPanel";
import SupplierHistory from "./SupplierHistory";
import { printApprovedSupplierList, aslStatus } from "./supplierAsl";
import { supplierRisk, nextEvaluationDate, daysUntil, RISK_STYLE, RISK_LABEL, RISK_LEVELS } from "./supplierRisk";
import { fetchReceivingSuppliers, fetchReceivingConfig, saveReceivingConfig, matchReceiving } from "./supplierReceiving";
import { buildPublicUrl } from "../../../config/publicOrigin";
import { halalApplies, halalStatus, findHalalFilesInSubmission, HALAL_STATUS_STYLE, getHalal, halalValidUntil } from "./halalDeclaration";
import { collectKeysForType } from "./SupplierEvaluationPublic";
import { buildSupplierGap, performanceIndex, supplierKey, summarizeGaps } from "./supplierGaps";
import SupplierGapDashboard from "./SupplierGapDashboard";

/* ===================== API base (NORMALIZED) ===================== */
const API_ROOT_DEFAULT = "https://inspection-server-4nvj.onrender.com";

function normalizeApiRoot(raw) {
  let s = String(raw || "").trim();
  if (!s) return API_ROOT_DEFAULT;
  s = s.replace(/\/+$/, "");
  s = s.replace(/\/api\/reports.*$/i, "");
  s = s.replace(/\/api\/?$/i, "");
  return s || API_ROOT_DEFAULT;
}

const API_BASE = normalizeApiRoot(
  (typeof window !== "undefined" && window.__QCS_API__) ||
    (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) ||
    (typeof process !== "undefined" && process.env?.REACT_APP_API_URL) ||
    API_ROOT_DEFAULT
);

const REPORTS_URL = `${API_BASE}/api/reports`;
const TYPE = "supplier_self_assessment_form";

/* ===================== i18n ===================== */
const UI = {
  en: {
    title: "Submitted Supplier Results",
    sub: "Suppliers who opened the public link and submitted the self-assessment form.",
    back: "↩ Back to Hub",
    refresh: "↻ Refresh",
    refreshing: "Refreshing...",
    search: "Search",
    searchPh: "Search by supplier name / date / token...",
    total: "Total submitted",
    supplier: "Supplier",
    recordDate: "Record Date",
    submittedAt: "Submitted At",
    lastUpdate: "Last Update",
    yesNoNa: "YES / NO / N/A",
    action: "Action",
    view: "View Answers",
    del: "Delete",
    deleting: "Deleting...",
    none: "No submitted results yet.",
    loading: "Loading...",
    token: "Token",
    copy: "Copy",
    copied: "Copied ✅",
    copyFail: "Copy failed",
    detailsTitle: "Answers",
    close: "✖ Close",
    copyLink: "Copy Public Link",
    openLink: "Open Public Link",
    summary: "Summary",
    yes: "Yes",
    no: "No",
    na: "N/A",
    totalQ: "Total",
    supplierDetails: "Supplier Details (from PDF fields)",
    attachments: "Attachments",
    attachmentsGeneral: "General Attachments",
    attachmentsByField: "Attachments (by field)",
    noAttachments: "No attachments found for this submission.",
    preview: "Preview",
    qList: "YES/NO Questions (PDF order)",
    answer: "Answer",
    internalNotes: "Internal Notes",
    deleteConfirmTitle: "Delete this submitted result?",
    deleteWarn: "This cannot be undone.",
    deleted: "Deleted ✅",
    lang: "Language",
    enBtn: "EN",
    arBtn: "AR",
    modalDownload: "⬇ Download",
    modalClose: "✖ Close",
    modalNoUrl: "No file URL found.",
    modalUnsupported: "Preview is not supported for this file type inside the app.",
    modalDownloadFile: "⬇ Download File",
    type: "Type",
    ext: "Ext",
    supplierType: "Supplier Type",
    filterType: "Filter by Type",
    allTypes: "All Types",
    filterHalal: "Halal declaration",
    halalShort: "Halal",
    tabOverview: "Overview",
    tabQuestions: "Questions",
    tabDocs: "Documents",
    tabNotes: "Notes",
    kpiTotal: "Suppliers",
    viewResults: "Evaluation results",
    viewGaps: "Gap dashboard",
    kpiOpenGaps: "Open gaps",
    kpiCompliance: "Avg. compliance",
    kpiHalalMissing: "Halal missing / expired",
    kpiDeclMissing: "Self-assessment declaration copy missing",
    declTitle: "Self-assessment declaration (accuracy of the information)",
    declNotHalal: "This is the supplier's declaration that the questionnaire answers are true — a separate document from the Halal declaration below. A Halal file does not replace it.",
    compliance: "Compliance",
    declShortOk: "Self-assessment decl. ✓",
    declShortNo: "No self-assessment decl.",
    declShortOnline: "Self-assessment decl.: copy missing",
    declStateSigned: "Signed & stamped copy on file",
    declStateOnline: "Confirmed online only — the signed & stamped copy of the self-assessment declaration is not uploaded yet",
    declStateNone: "Declaration not confirmed by the supplier",
    halal_notRequired: "Not required",
    halal_attention: "Missing or expired",
    kpiRecv: "In receiving, not evaluated",
    asl: "🖨 Approved Supplier List",
    requestDocs: "📤 Request documents",
    tabHistory: "History",
    riskTitle: "Risk",
    riskComputed: "Calculated",
    riskOverridden: "set by QA",
    riskAuto: "Risk: automatic",
    riskAll: "Risk: All",
    nextEval: "Next evaluation",
    overdueBy: "overdue by",
    dueIn: "due in",
    days: "days",
    months: "months",
    every: "every",
    reason: "Reason",
    reasonPrompt: "Reason for changing the risk level:",
    recvTitle: "Goods receiving (12 months)",
    recvNone: "No deliveries recorded in the last 12 months.",
    recvDeliveries: "deliveries",
    recvLast: "Last delivery",
    recvBranches: "Branches",
    recvNames: "Written as",
    drTitle: "Document upload link",
    drReceived: "received",
    drSent: "created",
    drValid: "valid until",
    drExpired: "expired",
    drRevoked: "closed",
    drCopy: "📋 Copy link",
    drRevoke: "Close link",
    reevalOverdue: "Re-evaluation overdue",
    fDecl: "Self-assessment declaration",
    declAll: "Self-assessment decl.: All",
    declSigned: "Self-assessment decl.: signed copy",
    declOnline: "Self-assessment decl.: online only",
    declNone: "Self-assessment decl.: none",
    compAll: "Compliance: All",
    compPass: "Compliance: 80%+ (pass)",
    compWatch: "Compliance: 60–79%",
    compFail: "Compliance: below 60%",
    compHasNo: "Has NO answers",
    periodAll: "Submitted: any time",
    p30: "Submitted: last 30 days",
    p90: "Submitted: last 90 days",
    p365: "Submitted: last 12 months",
    pDue: "Re-evaluation due (≤ 30 days / overdue)",
    sNewest: "Sort: last update",
    sOldest: "Sort: oldest submission",
    sName: "Sort: name A–Z",
    sCompLow: "Sort: compliance low → high",
    sCompHigh: "Sort: compliance high → low",
    exportExcel: "⬇ Excel",
    exporting: "Exporting...",
    reevalDue: "Re-evaluation due",
    noAnswers: "NO",
    clearAll: "Clear filters",
    keysHint: "↑ ↓ to move between suppliers",
    qFilterAll: "All",
    qFilterNo: "NO only",
    qFilterNa: "N/A only",
    qFilterYes: "YES only",
    qSearchPh: "Search questions...",
    qNone: "No questions match.",
    pickSupplier: "Select a supplier from the list to see the evaluation.",
    searchShortPh: "Search supplier...",
    typeAll: "All types",
    halalAll: "All",
    halal_missing: "Not received",
    halal_requested: "Requested",
    halal_received: "Received",
    halal_expired: "Expired",
    allergenDeclaration: "Allergens declared",
    serviceScope: "Service Scope",
    downloadPdf: "⬇ Download PDF",
    allFields: "All Submitted Fields",
    noDeclaration: "Declaration not signed / not received from supplier",
    notProvided: "— not provided",
    editNotes: "✏ Edit Notes",
    addNotes: "➕ Add Notes",
    saveNotes: "💾 Save",
    cancelEdit: "✖ Cancel",
    savingNotes: "Saving...",
    notesSaved: "Notes saved ✅",
    notesPlaceholder: "Internal notes for QA / Admin (not visible to supplier)...",
    noNotes: "No internal notes yet.",
    lastEdited: "Last edited",
    editEvaluation: "✏ Edit Evaluation",
    saveEvaluation: "💾 Save All Changes",
    savingEvaluation: "Saving...",
    editSaved: "Changes saved ✅",
    editConfirmCancel: "Discard your changes?",
    editingBanner: "✏ Editing mode — change fields and answers then press Save.",
    ansYes: "YES",
    ansNo: "NO",
    ansNa: "N/A",
    editedByAdminBadge: "Edited by admin",
    declAgreedToggle: "Declaration confirmed",
    declSignerName: "Signer Name",
    declSignerPosition: "Position Held",
    declAgreedAt: "Agreed at",
    declAttachment: "Signed declaration file",
    declUpload: "⬆ Upload signed declaration",
    declReplace: "🔁 Replace file",
    declRemove: "🗑 Remove file",
    declNoFile: "No signed self-assessment declaration file uploaded yet.",
    declUploading: "Uploading...",
    declView: "👁 View",
    declDownload: "⬇ Download",
  },
  ar: {
    title: "نتائج تقييم الموردين (المرسلة)",
    sub: "الموردون الذين فتحوا الرابط العام وأرسلوا نموذج التقييم الذاتي.",
    back: "↩ رجوع للصفحة الرئيسية",
    refresh: "↻ تحديث",
    refreshing: "جاري التحديث...",
    search: "بحث",
    searchPh: "ابحث باسم المورد / التاريخ / التوكن...",
    total: "إجمالي المرسَل",
    supplier: "المورد",
    recordDate: "تاريخ السجل",
    submittedAt: "تاريخ الإرسال",
    lastUpdate: "آخر تعديل",
    yesNoNa: "نعم / لا / غير متاح",
    action: "إجراء",
    view: "عرض الإجابات",
    del: "حذف",
    deleting: "جاري الحذف...",
    none: "لا توجد نتائج مرسلة بعد.",
    loading: "جاري التحميل...",
    token: "التوكن",
    copy: "نسخ",
    copied: "تم النسخ ✅",
    copyFail: "فشل النسخ",
    detailsTitle: "الإجابات",
    close: "✖ إغلاق",
    copyLink: "نسخ الرابط العام",
    openLink: "فتح الرابط العام",
    summary: "الملخص",
    yes: "نعم",
    no: "لا",
    na: "غير متاح",
    totalQ: "الإجمالي",
    supplierDetails: "بيانات المورد (من خانات النموذج)",
    attachments: "المرفقات",
    attachmentsGeneral: "مرفقات عامة",
    attachmentsByField: "مرفقات حسب الحقل",
    noAttachments: "لا يوجد مرفقات لهذه النتيجة.",
    preview: "معاينة",
    qList: "أسئلة نعم/لا (حسب ترتيب الـPDF)",
    answer: "الإجابة",
    internalNotes: "ملاحظات داخلية",
    deleteConfirmTitle: "هل تريد حذف هذه النتيجة المرسلة؟",
    deleteWarn: "لا يمكن التراجع عن هذا الإجراء.",
    deleted: "تم الحذف ✅",
    lang: "اللغة",
    enBtn: "EN",
    arBtn: "AR",
    modalDownload: "⬇ تنزيل",
    modalClose: "✖ إغلاق",
    modalNoUrl: "لم يتم العثور على رابط الملف.",
    modalUnsupported: "المعاينة غير مدعومة لهذا النوع داخل النظام.",
    modalDownloadFile: "⬇ تنزيل الملف",
    type: "النوع",
    ext: "الامتداد",
    supplierType: "نوع المورد",
    filterType: "تصفية حسب النوع",
    allTypes: "جميع الأنواع",
    filterHalal: "إقرار الحلال",
    halalShort: "حلال",
    tabOverview: "نظرة عامة",
    tabQuestions: "الأسئلة",
    tabDocs: "المستندات",
    tabNotes: "الملاحظات",
    kpiTotal: "الموردون",
    viewResults: "نتائج التقييم",
    viewGaps: "لوحة النواقص",
    kpiOpenGaps: "نواقص مفتوحة",
    kpiCompliance: "متوسط المطابقة",
    kpiHalalMissing: "حلال ناقص / منتهي",
    kpiDeclMissing: "نسخة إقرار التقييم الذاتي ناقصة",
    declTitle: "إقرار التقييم الذاتي (صحة البيانات)",
    declNotHalal: "هذا إقرار المورّد بصحة إجابات الاستبيان — مستند منفصل عن إقرار الحلال أدناه، ورفع ملف الحلال لا يُغني عنه.",
    compliance: "المطابقة",
    declShortOk: "إقرار التقييم ✓",
    declShortNo: "لا يوجد إقرار تقييم",
    declShortOnline: "إقرار التقييم: النسخة ناقصة",
    declStateSigned: "النسخة الموقّعة والمختومة مرفوعة",
    declStateOnline: "تم التأكيد إلكترونياً فقط — لم تُرفع النسخة الموقّعة والمختومة من إقرار التقييم الذاتي بعد",
    declStateNone: "لم يؤكد المورد الإقرار",
    halal_notRequired: "غير مطلوب",
    halal_attention: "ناقص أو منتهي",
    kpiRecv: "في الاستلام بدون تقييم",
    asl: "🖨 قائمة الموردين المعتمدين",
    requestDocs: "📤 طلب المستندات",
    tabHistory: "السجل",
    riskTitle: "الخطر",
    riskComputed: "المحسوب",
    riskOverridden: "حدّده ضبط الجودة",
    riskAuto: "الخطر: تلقائي",
    riskAll: "الخطر: الكل",
    nextEval: "التقييم القادم",
    overdueBy: "متأخر",
    dueIn: "بعد",
    days: "يوم",
    months: "شهر",
    every: "كل",
    reason: "السبب",
    reasonPrompt: "سبب تغيير مستوى الخطر:",
    recvTitle: "استلام الشحنات (12 شهر)",
    recvNone: "لا يوجد استلام مسجّل في آخر 12 شهر.",
    recvDeliveries: "استلام",
    recvLast: "آخر استلام",
    recvBranches: "الفروع",
    recvNames: "مكتوب باسم",
    drTitle: "رابط رفع المستندات",
    drReceived: "مستلم",
    drSent: "أُنشئ",
    drValid: "صالح حتى",
    drExpired: "منتهي",
    drRevoked: "مغلق",
    drCopy: "📋 نسخ الرابط",
    drRevoke: "إغلاق الرابط",
    reevalOverdue: "إعادة التقييم متأخرة",
    fDecl: "إقرار التقييم الذاتي",
    declAll: "إقرار التقييم: الكل",
    declSigned: "إقرار التقييم: نسخة موقّعة",
    declOnline: "إقرار التقييم: إلكتروني فقط",
    declNone: "إقرار التقييم: لا يوجد",
    compAll: "المطابقة: الكل",
    compPass: "المطابقة: 80% فأكثر (ناجح)",
    compWatch: "المطابقة: 60–79%",
    compFail: "المطابقة: أقل من 60%",
    compHasNo: "فيه إجابات «لا»",
    periodAll: "الإرسال: أي وقت",
    p30: "الإرسال: آخر 30 يوم",
    p90: "الإرسال: آخر 90 يوم",
    p365: "الإرسال: آخر 12 شهر",
    pDue: "إعادة التقييم مستحقة (≤ 30 يوم / متأخرة)",
    sNewest: "الترتيب: آخر تحديث",
    sOldest: "الترتيب: الأقدم إرسالاً",
    sName: "الترتيب: الاسم أ–ي",
    sCompLow: "الترتيب: المطابقة من الأقل",
    sCompHigh: "الترتيب: المطابقة من الأعلى",
    exportExcel: "⬇ Excel",
    exporting: "جاري التصدير...",
    reevalDue: "يحتاج إعادة تقييم",
    noAnswers: "لا",
    clearAll: "مسح الفلاتر",
    keysHint: "↑ ↓ للتنقل بين الموردين",
    qFilterAll: "الكل",
    qFilterNo: "«لا» فقط",
    qFilterNa: "غير متاح فقط",
    qFilterYes: "«نعم» فقط",
    qSearchPh: "ابحث في الأسئلة...",
    qNone: "لا توجد أسئلة مطابقة.",
    pickSupplier: "اختر مورداً من القائمة لعرض التقييم.",
    searchShortPh: "ابحث عن مورد...",
    typeAll: "كل الأنواع",
    halalAll: "الكل",
    halal_missing: "لم يصل",
    halal_requested: "تم الطلب",
    halal_received: "تم الاستلام",
    halal_expired: "منتهي",
    allergenDeclaration: "مسببات الحساسية المصرَّح بها",
    serviceScope: "نطاق الخدمة",
    downloadPdf: "⬇ تنزيل PDF",
    allFields: "جميع الحقول المُرسَلة",
    noDeclaration: "الإقرار غير موقَّع / لم يصل من المورد",
    notProvided: "— غير متوفر",
    editNotes: "✏ تعديل الملاحظات",
    addNotes: "➕ إضافة ملاحظة",
    saveNotes: "💾 حفظ",
    cancelEdit: "✖ إلغاء",
    savingNotes: "جاري الحفظ...",
    notesSaved: "تم حفظ الملاحظات ✅",
    notesPlaceholder: "ملاحظات داخلية لقسم الجودة / الإدارة (لا تظهر للمورد)...",
    noNotes: "لا توجد ملاحظات داخلية بعد.",
    lastEdited: "آخر تعديل",
    editEvaluation: "✏ تعديل التقييم",
    saveEvaluation: "💾 حفظ جميع التغييرات",
    savingEvaluation: "جاري الحفظ...",
    editSaved: "تم حفظ التغييرات ✅",
    editConfirmCancel: "هل تريد تجاهل التغييرات؟",
    editingBanner: "✏ وضع التعديل — عدّل الحقول والإجابات ثم اضغط حفظ.",
    ansYes: "نعم",
    ansNo: "لا",
    ansNa: "غير متاح",
    editedByAdminBadge: "تم التعديل بواسطة الإدارة",
    declAgreedToggle: "تم تأكيد الإقرار",
    declSignerName: "اسم الموقِّع",
    declSignerPosition: "المنصب",
    declAgreedAt: "وقت الإقرار",
    declAttachment: "ملف الإقرار الموقَّع",
    declUpload: "⬆ رفع الإقرار الموقَّع",
    declReplace: "🔁 استبدال الملف",
    declRemove: "🗑 حذف الملف",
    declNoFile: "لم يتم رفع ملف إقرار التقييم الذاتي الموقَّع بعد.",
    declUploading: "جاري الرفع...",
    declView: "👁 عرض",
    declDownload: "⬇ تنزيل",
  },
};

/* ===================== Supplier Type Labels ===================== */
const SUPPLIER_TYPE_LABELS = {
  food: { en: "Food / Raw Materials", ar: "مواد غذائية / مواد خام" },
  cleaning_chemicals: { en: "Cleaning Materials / Chemicals", ar: "مواد تنظيف / كيماويات" },
  packaging: { en: "Packaging Materials", ar: "مواد تعبئة وتغليف" },
  services: { en: "Services (Pest Control / Calibration / Transport / Waste)", ar: "خدمات (مكافحة آفات / معايرة / نقل / نفايات)" },
  other: { en: "Other / Equipment / Uniforms", ar: "أخرى / معدات / ملابس" },
};

function getSupplierType(payload) {
  const p = payload || {};
  return String(
    p?.public?.supplierType ||
      p?.meta?.supplierType ||
      p?.supplierType ||
      p?.fields?.supplier_type ||
      p?.public?.submission?.fields?.supplier_type ||
      ""
  ).toLowerCase();
}

function getSupplierTypeLabel(type, lang) {
  const norm = String(type || "").toLowerCase();
  const m = SUPPLIER_TYPE_LABELS[norm];
  if (!m) return lang === "ar" ? "—" : "—";
  return lang === "ar" ? m.ar : m.en;
}

function getSupplierTypeBadgeColor(type) {
  switch (String(type || "").toLowerCase()) {
    case "food":
      return { bg: "rgba(34,197,94,0.12)", fg: "#14532d", border: "rgba(34,197,94,0.35)" };
    case "cleaning_chemicals":
      return { bg: "rgba(14,165,233,0.12)", fg: "#0c4a6e", border: "rgba(14,165,233,0.35)" };
    case "packaging":
      return { bg: "rgba(168,85,247,0.12)", fg: "#581c87", border: "rgba(168,85,247,0.35)" };
    case "services":
      return { bg: "rgba(249,115,22,0.12)", fg: "#7c2d12", border: "rgba(249,115,22,0.35)" };
    case "other":
      return { bg: "rgba(148,163,184,0.14)", fg: "#334155", border: "rgba(148,163,184,0.35)" };
    default:
      return { bg: "rgba(148,163,184,0.10)", fg: "#64748b", border: "rgba(148,163,184,0.25)" };
  }
}

const AR_QUESTIONS = {
  ph_01: "هل لديكم معايير موثّقة للنظافة الشخصية وإجراءات متابعة/مراقبة؟",
  ph_02: "هل جميع العاملين في تداول الغذاء لديهم بطاقات صحية سارية؟",
  ph_03: "هل توجد إجراءات للإبلاغ عن المرض؟",
  ph_04: "هل يوجد للموظفين غرفة تبديل ودورات مياه منفصلة وبعيدة عن منطقة تداول الغذاء؟",

  fbc_01: "هل توجد سياسة للتحكم بالزجاج واستبعاد الزجاج من مناطق الإنتاج؟",
  fbc_02: "هل توجد إجراءات لكسر الزجاج/المواد الهشة؟",
  fbc_03: "هل توجد سياسة للتحكم بالخشب واستبعاد الخشب من مناطق الإنتاج؟",
  fbc_04: "هل توجد سياسة للتحكم بالمعادن واستبعاد الملوثات المعدنية المحتملة من مناطق الإنتاج؟",
  fbc_05: "هل توجد سياسة للتحكم بالسكاكين ومنع السكاكين غير المصرح بها في منطقة الإنتاج؟",

  cln_01: "هل لديكم جداول تنظيف موثّقة تشمل التكرار والمواد الكيميائية وخطوات العمل والمعيار المطلوب؟",
  cln_02: "هل تراقبون معايير/نتائج التنظيف؟",
  cln_03: "هل توجد منطقة منفصلة بعيداً عن تحضير/تخزين الغذاء لتخزين مواد ومعدات التنظيف؟",
  cln_04: "هل تستخدمون مواد تعقيم مخصصة لتعقيم/تطهير جميع الأسطح الملامسة للغذاء؟",
  cln_05: "هل لديكم نظام فعّال للتخلص من النفايات؟",

  pst_01: "هل لديكم عقد مع شركة مكافحة آفات معتمدة؟",
  pst_02: "هل يتم تخزين المواد الخام ومواد التعبئة والمنتجات النهائية بطريقة تقلل خطر الإصابة بالآفات؟",
  pst_03: "هل جميع المباني محكمة لمنع دخول الآفات؟",
  pst_04: "هل يوجد سجل/جرد كامل للمبيدات يوضح المواقع والاستخدام الآمن وتطبيق الطعوم ومواد مثل الرش أو التبخير؟",
  pst_05: "هل توجد وسائل للتحكم بالحشرات الطائرة؟",

  fsq_01: "هل لديكم سياسة وأهداف موثّقة للجودة وسلامة الغذاء (مثل HACCP/ISO/HALAL/GMP)؟",
  fsq_02: "هل لديكم دليل موثّق لضمان الجودة وسلامة الغذاء يتضمن إجراءات لـ:",
  fsq_02a: "الموارد والتدريب؟",
  fsq_02b: "الشراء والتحقق من المواد المشتراة؟",
  fsq_02c: "التعريف والتتبع؟",
  fsq_02d: "التدقيق الداخلي؟",
  fsq_02e: "إجراءات شكاوى الغذاء مع خطة إجراءات تصحيحية؟",
  fsq_02f: "الإجراءات التصحيحية والوقائية؟",
  fsq_02g: "استدعاء المنتج؟",
  fsq_03: "هل توجد برامج صيانة للمعدات والمباني؟",
  fsq_04: "هل يوجد نظام تدريب للموظفين بحيث يتم تدريب جميع الأشخاص الرئيسيين وتتوفر سجلات تدريب؟",
  fsq_05: "هل لديكم مرافق وأنظمة للنقل تحمي المنتجات وتمنع التلوث؟",
  fsq_06: "هل لديكم مختبرات في الموقع وهل هي معتمدة؟",

  rm_01: "هل تراقبون جودة/سلامة المواد الخام وتطلبون شهادات تحليل/مطابقة من الموردين؟",
  rm_02: "هل لديكم نظام تتبع وتحتفظون بسجلات أكواد الدُفعات للمواد المستخدمة؟",
  rm_03: "هل لديكم مواصفات لجميع المواد الخام؟",
  rm_04: "هل لديكم إجراءات للتعامل مع المواد الخام/المنتجات غير المطابقة للمواصفات؟",
  rm_05: "هل لديكم مواصفات للمنتجات النهائية؟",
  rm_06: "هل تفحصون جميع المنتجات النهائية مقابل المواصفات؟",
  rm_07: "هل لديكم إجراءات للتعامل مع المواد الخام والمنتجات غير المطابقة؟",

  proc_01: "هل تم تحديد نقاط التحكم الحرجة (السلامة والجودة) لعملية الإنتاج؟",
  proc_02: "هل يوجد نظام مراقبة درجات الحرارة أثناء التخزين المبرد/المجمد أو المعالجة الحرارية/الباردة…؟",

  trn_01: "هل يتم مراقبة درجة حرارة المركبة أثناء النقل؟",
  trn_02: "هل توجد جداول تنظيف للمركبات ونظام تحقق متاح؟",
  trn_03: "هل جميع المركبات لديها موافقات رقابية سارية لنقل الغذاء؟",

  prd_01: "هل طرق الإنتاج موثّقة ومتاحة على أرض المصنع؟",
  prd_02: "هل تتم معايرة أجهزة القياس الحرجة وفق معيار وطني؟",
  prd_03: "هل تستخدمون جهاز كشف المعادن للمنتج النهائي؟",
  prd_04: "هل جميع نقاط الدخول والتهوية محمية لمنع دخول الطيور/الحشرات/القوارض/الغبار/المخلفات؟",
  prd_05: "هل تطبقون برنامج صيانة مخطط؟",

  eqp_01: "هل معدات الإنتاج مناسبة للغرض وسهلة التنظيف وبحالة جيدة؟",

  /* ─── Allergens ─── */
  alg_01: "هل تحتفظون بسجل لمسببات الحساسية لجميع المواد الخام والمنتجات النهائية؟",
  alg_02: "هل يتم الفصل المادي للمنتجات المحتوية على مسببات الحساسية أثناء التخزين والإنتاج؟",
  alg_03: "هل لديكم إجراءات تنظيف مُتحقق منها لمنع التلوث المتبادل لمسببات الحساسية بين المنتجات؟",
  alg_04: "هل يتم تصريح جميع مسببات الحساسية بوضوح على ملصقات المنتجات وفق لوائح الدولة المحلية/المستوردة؟",
  alg_05: "هل لديكم سياسة موثّقة لإدارة التلامس المتبادل لمسببات الحساسية وتدريب الموظفين عليها؟",

  /* ─── Chemicals ─── */
  chem_01: "هل تقدمون بطاقات السلامة (SDS / MSDS) بالعربية/الإنجليزية لكل منتج يتم توريده؟",
  chem_02: "هل ملصقات المنتجات متوافقة مع نظام GHS العالمي للتصنيف والوسم وتوصيل الأخطار؟",
  chem_03: "هل رموز الخطر وكلمات الإنذار وبيانات H/P مطبوعة على العبوة الأساسية؟",
  chem_04: "هل فترة الصلاحية / تاريخ الانتهاء مطبوعة بوضوح على كل عبوة؟",
  chem_05: "هل تُصدرون شهادة تحليل (COA) لكل دُفعة عند الطلب؟",
  chem_06: "هل تحتفظون بنظام تتبع للدُفعات من المادة الخام حتى المنتج النهائي المسلَّم؟",
  chem_07: "هل تعملون وفق نظام إدارة جودة موثّق (مثل ISO 9001)؟",
  chem_08: "هل لديكم إجراء لاستدعاء المنتج؟",
  chem_09: "هل مواد التعقيم/التطهير لديكم معتمدة للأسطح الملامسة للغذاء (EPA / ECHA / FDA / ESMA)؟",
  chem_10: "هل تقدمون نسب التخفيف ومدة التلامس ومتطلبات الشطف مكتوبة؟",
  chem_11: "هل منتجاتكم متوافقة مع متطلبات الحلال عند الاستخدام في قطاع الأغذية؟",
  chem_12: "هل يتم تخزين الكيماويات بمعزل عن المواد الغذائية والخام في المستودع؟",
  chem_13: "هل سائقو النقل مدربون على التعامل مع المواد الخطرة (ADR) أثناء توصيل الكيماويات؟",
  chem_14: "هل يوجد إجراء موثّق للاستجابة للطوارئ / الانسكابات؟",

  /* ─── Packaging ─── */
  pkg_01: "هل جميع المواد المورّدة مطابقة للوائح ملامسة الغذاء (EU 10/2011 / FDA 21 CFR / GSO / ESMA)؟",
  pkg_02: "هل ترفقون بيان المطابقة (DOC) مع كل شحنة؟",
  pkg_03: "هل تم إجراء اختبارات الهجرة (العامة والنوعية) وهل التقارير متاحة؟",
  pkg_04: "هل الأحبار والمواد اللاصقة والطلاءات المستخدمة معتمدة للاستخدام الغذائي؟",
  pkg_05: "هل منشأة الإنتاج معتمدة BRC Packaging / ISO 22000 / 15378 أو ما يعادلها؟",
  pkg_06: "هل مناطق الإنتاج معزولة عن مصادر التلوث (خشب/زجاج/كيماويات)؟",
  pkg_07: "هل تحتفظون بتتبع الدُفعات للمواد الخام والإنتاج والشحن؟",
  pkg_08: "هل لديكم إجراءات موثّقة لمكافحة الآفات والنظافة العامة؟",
  pkg_09: "هل لديكم إجراء لعدم المطابقة / الاستدعاء؟",
  pkg_10: "هل يتم تخزين التعبئة النهائية بعيداً عن الأرض في بيئة نظيفة جافة خالية من الآفات؟",
  pkg_11: "هل يتم حماية التعبئة بالتغليف الانكماشي / البليت أثناء النقل؟",

  /* ─── Services ─── */
  srv_01: "هل تمتلكون جميع التراخيص / التصاريح التنظيمية للعمل (البلدية / الدفاع المدني / PCO بلدية دبي)؟",
  srv_02: "هل جميع الفنيين/المشغّلين مدربون ومعتمدون للخدمات التي يقدمونها؟",
  srv_03: "هل لديكم تأمين مسؤولية عامة ساري لتغطية عمليات الخدمة؟",
  srv_04: "هل الموظفون لائقون طبياً (بطاقات صحية سارية حيثما يتطلب الأمر)؟",
  srv_05: "هل تُصدرون تقرير/شهادة خدمة بعد كل زيارة موقعة من الفني والعميل؟",
  srv_06: "هل تحتفظون بسجلات الخدمة والتتبع ومعايرة المعدات لمدة سنتين على الأقل؟",
  srv_07: "هل تتبعون نطاق عمل وبيان طريقة موثّق لكل خدمة؟",
  srv_08: "هل جميع الكيماويات/المواد المستخدمة معتمدة للاستخدام الغذائي ومرفقة ببطاقات SDS؟",
  srv_09: "هل المعدات والأدوات المستخدمة تخضع للصيانة والمعايرة وبحالة جيدة؟",

  /* ─── Other ─── */
  oth_01: "هل تعملون وفق نظام إدارة جودة موثّق (ISO 9001 أو ما يعادله)؟",
  oth_02: "هل المنتجات مطابقة للوائح المحلية/الخليجية ذات الصلة (SASO / ESMA / هيئة الإمارات)؟",
  oth_03: "هل تزوّدون بمواصفات/بطاقات بيانات المنتج مع كل شحنة؟",
  oth_04: "هل تقدمون ضماناً/دعماً لما بعد البيع للمنتجات المورّدة؟",
  oth_05: "هل تحتفظون بنظام تتبع للدُفعات؟",
  oth_06: "هل لديكم إجراء موثّق لعدم المطابقة والإرجاع؟",
};

/* ===================== helpers ===================== */
async function safeJson(res) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text || null;
  }
}

async function listReportsByType(type) {
  const url = `${REPORTS_URL}?type=${encodeURIComponent(type)}`;
  const res = await fetch(url, { method: "GET", headers: { Accept: "application/json" } });
  if (!res.ok) {
    const data = await safeJson(res);
    throw new Error(data?.message || data?.error || `Failed to list reports (${res.status})`);
  }
  const data = await safeJson(res);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

/* ✅ UPDATE report (PUT full payload) */
async function updateReportPayload(id, payload) {
  if (!id) throw new Error("Missing report id");
  const res = await fetch(`${REPORTS_URL}/${encodeURIComponent(String(id))}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ payload }),
  });
  const data = await safeJson(res);
  if (!res.ok || data?.ok === false) {
    throw new Error(data?.message || data?.error || `Failed to update report (${res.status})`);
  }
  return data;
}

/* ✅ Upload a file via server /api/images (returns URL) */
const MAX_DECL_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
async function uploadViaServer(file) {
  if (!file || typeof file.size !== "number") throw new Error("Invalid file");
  if (file.size <= 0) throw new Error(`File "${file.name}" is empty`);
  if (file.size > MAX_DECL_FILE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(`File "${file.name}" is too large (${mb} MB). Max allowed is 15 MB.`);
  }
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${API_BASE}/api/images`, { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok || !(data.optimized_url || data.url)) {
    throw new Error(data?.error || "Upload failed");
  }
  return {
    url: data.optimized_url || data.url,
    name: file.name,
    contentType: file.type || "",
  };
}

/* ✅ DELETE report */
async function deleteReportById(id) {
  if (!id) throw new Error("Missing report id");
  const res = await fetch(`${REPORTS_URL}/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    const data = await safeJson(res);
    throw new Error(data?.message || data?.error || `Failed to delete report (${res.status})`);
  }
  const data = await safeJson(res);
  return data;
}

/* ✅ JSON parsing helpers (fix payload_json / fieldAttachments stored as string JSON) */
function tryParseJSON(v) {
  if (typeof v !== "string") return v;
  const s = v.trim();
  if (!s) return v;
  try {
    return JSON.parse(s);
  } catch {
    return v;
  }
}
function asObject(v) {
  const x = tryParseJSON(v);
  return x && typeof x === "object" && !Array.isArray(x) ? x : null;
}
function asArray(v) {
  const x = tryParseJSON(v);
  return Array.isArray(x) ? x : null;
}

function pad2(n) {
  return String(n ?? "").padStart(2, "0");
}
function fmtDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function calcCounts(answers) {
  const a = answers || {};
  const keys = Object.keys(a);
  const yesCount = keys.filter((k) => a[k] === true).length;
  const noCount = keys.filter((k) => a[k] === false).length;
  const naCount = keys.filter((k) => a[k] === null || typeof a[k] === "undefined").length;
  return { total: keys.length, yesCount, noCount, naCount };
}

/* ===================== Questions Map (EN from PDF-literal form) ===================== */
const QUESTIONS = {
  ph_01: "Do you have documented Personal Hygiene standards & monitoring procedure?",
  ph_02: "Do all food handlers have valid health cards?",
  ph_03: "Is there an Illness reporting procedure available?",
  ph_04: "Do the staffs have separate changing facility & toilet away from the food handling area?",

  fbc_01: "Is there a policy for the control of glass and\nexclusion of glass from production areas?",
  fbc_02: "Is there a glass/brittle material breakage\nprocedure?",
  fbc_03: "Is there a policy for the control of wood and\nexclusion of wood from production areas?",
  fbc_04: "Is there a policy for the control of metal and\nexclusion of potential metal contaminants from\nproduction areas?",
  fbc_05: "Is there a policy for the control of knives and\nexclusion of unauthorized knives from the\nproduction area?",

  cln_01:
    "Do you have documented cleaning schedules that\ninclude frequency of clean, chemicals used step\nby step instructions and the standard required?",
  cln_02: "Do you monitor cleaning standards?",
  cln_03: "Is there a separate area away from food\npreparation & storage available for cleaning\nchemicals & equipment storage?",
  cln_04: "Do you use Sanitizing Chemicals specifically for\nSanitizing or Disinfecting all food contact\nsurfaces?",
  cln_05: "Do you have effective waste disposal system?",

  pst_01: "Do you have a Contract with Approved Pest\nControl Company?",
  pst_02:
    "Are raw materials, packaging and finished\nproducts stored so as to minimize the risk of\ninfestation?",
  pst_03: "Are all buildings adequately proofed?",
  pst_04:
    "Is there a complete inventory of pesticides\ndetailing the location and safe use and\napplication of baits and other materials such as\ninsecticide sprays or fumigants?",
  pst_05: "Are flying insect controls in place?",

  fsq_01:
    "Do you have a documented Quality and Food\nSafety Policy & Objectives (eg. HACCP,\nISO, HALAL, GMP)?",
  fsq_02: "Do you have a documented food safety & quality\nassurance manual that includes procedures for:",
  fsq_02a: "Resources and Training?",
  fsq_02b: "Purchasing and Verification of Purchased\nMaterials?",
  fsq_02c: "Identification and Traceability?",
  fsq_02d: "Internal Audit?",
  fsq_02e: "food complaint reporting procedure with\ncorrective action plan?",
  fsq_02f: "Corrective Action and Preventive Action?",
  fsq_02g: "Product Recall?",
  fsq_03: "Are there maintenance programs for equipment\nand buildings?",
  fsq_04:
    "Is there a system for staff training such that all\nkey personnel are trained and have training\nrecords?",
  fsq_05:
    "Do you have facilities and systems for the\ntransportation that protects products and prevent\ncontamination?",
  fsq_06: "Do you have laboratory facilities on site and are\nthey accredited?",

  rm_01:
    "Do you monitor the quality/safety of your raw\nmaterials and request certificates of\nanalysis/conformity from your suppliers?",
  rm_02: "Do you have a traceability system and maintain\nrecords of batch codes of materials used?",
  rm_03: "Do you hold specifications for all your raw\nmaterials?",
  rm_04:
    "Do you have procedure for dealing with out of\nspecification/non-conforming raw materials and\nfinished products?",
  rm_05: "Do you have specifications for your finished\nproducts?",
  rm_06: "Do you test all finished product against your\nspecification?",
  rm_07: "Do you have a procedure for dealing with non-conforming raw materials and finished products?",

  proc_01:
    "Have your critical control points (safety and\nquality) been identified for your production\nprocess?",
  proc_02:
    "Is there a temperature monitoring system in\nplace during chilled or frozen storage, heat\nprocessing, cold processing etc.?",

  trn_01: "Is the vehicle temperature monitored during\ntransportation?",
  trn_02: "Is there a cleaning schedule for the vehicles &\nverification system available?",
  trn_03: "Are all the vehicles holding valid food control\nregulatory approval?",

  prd_01: "Are your production methods documented and\navailable on the factory floor?",
  prd_02: "Are critical measurement devices calibrated to a\nNational Standard?",
  prd_03: "Do you metal detect your finished product?",
  prd_04:
    "Are all points of entry and ventilation protected\nfrom access by birds, insects, rodents, dust and\ndebris?",
  prd_05: "Do you operate a planned maintenance\nprogramme?",

  eqp_01:
    "Is the equipment used in production fit for\npurpose, easy to clean and in a good state of\nrepair?",

  /* ─── Allergens (food) ─── */
  alg_01: "Do you maintain an allergen register for all raw\nmaterials and finished products?",
  alg_02: "Are allergen-containing products physically\nsegregated during storage and production?",
  alg_03: "Do you have validated cleaning procedures to\nprevent allergen cross-contamination between\nproducts?",
  alg_04: "Are all allergens clearly declared on product\nlabels per local / destination country regulation?",
  alg_05: "Do you have a documented policy to manage\nallergen cross-contact and staff training?",

  /* ─── Chemicals ─── */
  chem_01: "Do you provide Safety Data Sheets (SDS / MSDS)\nin English/Arabic for every product supplied?",
  chem_02: "Are your product labels compliant with GHS\n(Globally Harmonized System) hazard\ncommunication?",
  chem_03: "Are hazard pictograms, signal words, H- and\nP-statements shown on primary packaging?",
  chem_04: "Is product shelf life / expiry date clearly printed\non every container?",
  chem_05: "Do you issue a Certificate of Analysis (COA) per\nbatch upon request?",
  chem_06: "Do you maintain batch traceability from raw\nchemical to finished product delivered?",
  chem_07: "Do you operate under a documented Quality\nManagement System (e.g. ISO 9001)?",
  chem_08: "Do you have a product recall procedure in place?",
  chem_09: "Are your sanitizers / disinfectants approved for\nfood-contact surfaces (e.g. EPA / ECHA / FDA /\nESMA approval)?",
  chem_10: "Do you provide recommended dilution rates,\ncontact time and rinse requirements in writing?",
  chem_11: "Are your products halal-compliant where required\nfor food industry use?",
  chem_12: "Are chemicals stored separately from food and\nraw materials in your warehouse?",
  chem_13: "Are transport drivers trained on ADR / hazardous\nmaterial handling for chemical deliveries?",
  chem_14: "Is there a documented emergency / spillage\nresponse procedure available?",

  /* ─── Packaging ─── */
  pkg_01: "Are all materials supplied compliant with\nfood-contact regulations (e.g. EU 10/2011, FDA\n21 CFR, GSO / ESMA)?",
  pkg_02: "Do you provide a Declaration of Compliance (DOC)\nwith every consignment?",
  pkg_03: "Have migration tests (overall & specific) been\nperformed and are reports available?",
  pkg_04: "Are inks, adhesives and coatings used certified\nfor food-contact use?",
  pkg_05: "Is your production facility certified to BRC\nPackaging, ISO 22000 / 15378 or equivalent?",
  pkg_06: "Are production areas segregated from sources of\ncontamination (wood, glass, chemicals)?",
  pkg_07: "Do you maintain batch traceability for raw\nmaterials, production and dispatch?",
  pkg_08: "Do you have documented pest control and\nhousekeeping procedures?",
  pkg_09: "Do you have a non-conformance / recall\nprocedure in place?",
  pkg_10: "Is finished packaging stored off the floor in a\nclean, dry, pest-free environment?",
  pkg_11: "Is packaging shrink-wrapped / pallet-protected\nduring transport?",

  /* ─── Services ─── */
  srv_01: "Do you hold all relevant regulatory licenses /\npermits to operate (e.g. municipality, civil\ndefense, Dubai Municipality PCO)?",
  srv_02: "Are all technicians/operators trained and\ncertified for the services they deliver?",
  srv_03: "Do you maintain valid public liability insurance\ncoverage for service operations?",
  srv_04: "Are staff medically fit (valid health cards where\nrequired)?",
  srv_05: "Do you issue a service report / certificate after\nevery visit, signed by the technician and client?",
  srv_06: "Do you maintain service records, traceability and\nequipment calibration for at least 2 years?",
  srv_07: "Do you follow a documented scope-of-work and\nmethod statement for each service?",
  srv_08: "Are all chemicals / materials used approved for\nfood-industry use and accompanied by SDS?",
  srv_09: "Are equipment and tools used maintained,\ncalibrated and in a good state of repair?",

  /* ─── Other ─── */
  oth_01: "Do you operate under a documented Quality\nManagement System (ISO 9001 or equivalent)?",
  oth_02: "Do products comply with relevant local / GCC\nregulations (SASO, ESMA, Emirates Authority)?",
  oth_03: "Do you provide product specifications / datasheets\nwith every shipment?",
  oth_04: "Do you offer warranty / after-sales support on\nproducts supplied?",
  oth_05: "Do you maintain batch / lot traceability?",
  oth_06: "Do you have a documented non-conformance and\nreturn procedure?",
};

/* ✅ PDF order (important) */
const QUESTION_ORDER = [
  "ph_01",
  "ph_02",
  "ph_03",
  "ph_04",
  "fbc_01",
  "fbc_02",
  "fbc_03",
  "fbc_04",
  "fbc_05",
  "cln_01",
  "cln_02",
  "cln_03",
  "cln_04",
  "cln_05",
  "pst_01",
  "pst_02",
  "pst_03",
  "pst_04",
  "pst_05",
  "fsq_01",
  "fsq_02",
  "fsq_02a",
  "fsq_02b",
  "fsq_02c",
  "fsq_02d",
  "fsq_02e",
  "fsq_02f",
  "fsq_02g",
  "fsq_03",
  "fsq_04",
  "fsq_05",
  "fsq_06",
  "rm_01",
  "rm_02",
  "rm_03",
  "rm_04",
  "rm_05",
  "rm_06",
  "rm_07",
  "proc_01",
  "proc_02",
  "trn_01",
  "trn_02",
  "trn_03",
  "prd_01",
  "prd_02",
  "prd_03",
  "prd_04",
  "prd_05",
  "eqp_01",
  "alg_01",
  "alg_02",
  "alg_03",
  "alg_04",
  "alg_05",

  /* Chemicals */
  "chem_01",
  "chem_02",
  "chem_03",
  "chem_04",
  "chem_05",
  "chem_06",
  "chem_07",
  "chem_08",
  "chem_09",
  "chem_10",
  "chem_11",
  "chem_12",
  "chem_13",
  "chem_14",

  /* Packaging */
  "pkg_01",
  "pkg_02",
  "pkg_03",
  "pkg_04",
  "pkg_05",
  "pkg_06",
  "pkg_07",
  "pkg_08",
  "pkg_09",
  "pkg_10",
  "pkg_11",

  /* Services */
  "srv_01",
  "srv_02",
  "srv_03",
  "srv_04",
  "srv_05",
  "srv_06",
  "srv_07",
  "srv_08",
  "srv_09",

  /* Other */
  "oth_01",
  "oth_02",
  "oth_03",
  "oth_04",
  "oth_05",
  "oth_06",
];

function answerLabel(v, lang) {
  if (v === true) return lang === "ar" ? "نعم" : "YES";
  if (v === false) return lang === "ar" ? "لا" : "NO";
  return lang === "ar" ? "غير متاح" : "N/A";
}

/* ✅ robust report/payload getters (support payload_json as string) */
function getReportObj(r) {
  return r?.report || r?.item || r?.data || r;
}
function getPayloadObj(r) {
  const x = getReportObj(r);
  const raw = x?.payload || x?.payload_json || x?.data?.payload || x?.item?.payload || {};
  return asObject(raw) || raw || {};
}
function getLastUpdateIso(r) {
  const x = getReportObj(r) || {};
  const p = getPayloadObj(r) || {};
  return (
    p?.meta?.updatedAt ||
    p?.meta?.modifiedAt ||
    p?.public?.submittedAt ||
    p?.meta?.savedAt ||
    p?.public?.savedAt ||
    p?.public?.submission?.submittedAt ||
    p?.public?.submission?.savedAt ||
    x?.updated_at ||
    x?.updatedAt ||
    x?.modified_at ||
    x?.modifiedAt ||
    x?.created_at ||
    x?.createdAt ||
    ""
  );
}
function getSubmittedAtIso(r) {
  const x = getReportObj(r) || {};
  const p = getPayloadObj(r) || {};
  return p?.public?.submittedAt || p?.meta?.submittedAt || p?.public?.submission?.submittedAt || x?.submittedAt || "";
}
/* A link the admin disabled is NOT an evaluation.
   Revoking writes meta.submitted=true so the public form refuses a late answer
   (see SupplierSentLinks.revokeLink), and that is exactly the flag this list
   reads — so without this check every revoked link showed up here as a blank
   assessment: supplier type "Unspecified", 0 Yes / 0 No / 0 N/A. */
function isRevokedLink(p) {
  const pub = p?.public || {};
  return !!(pub.disabled || pub.revokedAt || p?.meta?.disabledByAdmin);
}

/* A real submission carries answers, typed fields, products, files or a signed
   declaration. Anything with none of that is a placeholder row, not a supplier
   reply — the public submit endpoint used to mint one for any token string. */
function hasSubmissionContent(p) {
  const ans = p?.answers && typeof p.answers === "object" ? p.answers : {};
  if (Object.keys(ans).length > 0) return true;

  const fields = p?.fields && typeof p.fields === "object" ? p.fields : {};
  if (Object.values(fields).some((v) => String(v ?? "").trim() !== "")) return true;

  if (Array.isArray(p?.attachments) && p.attachments.length) return true;
  if (Array.isArray(p?.productsList) && p.productsList.some((x) => String(x?.name || "").trim())) return true;
  if (p?.declaration?.agreed) return true;

  const fa = p?.fieldAttachments && typeof p.fieldAttachments === "object" ? p.fieldAttachments : {};
  return Object.values(fa).some((list) => Array.isArray(list) && list.length > 0);
}

function getRecordDate(r) {
  const p = getPayloadObj(r) || {};
  return p?.recordDate || p?.meta?.recordDate || p?.public?.recordDate || p?.public?.submission?.recordDate || "—";
}

/* ✅ attachments getter (robust + parse if arrays stored as string) */
function getAttachmentsFromAny(where) {
  const candidates = [
    where?.attachments,
    where?.payload?.attachments,

    where?.meta?.attachments,
    where?.public?.attachments,

    // ✅ common submit nesting
    where?.public?.submission?.attachments,
    where?.submission?.attachments,

    // legacy weird nesting
    where?.fields?.attachments,
  ];

  for (const c of candidates) {
    const arr = asArray(c) || (Array.isArray(c) ? c : null);
    if (arr && arr.length) return arr;
  }
  return [];
}
function getAttachmentsFromReport(r) {
  const x = getReportObj(r) || {};
  const p = getPayloadObj(r) || {};
  const fromPayload = getAttachmentsFromAny(p);
  if (fromPayload.length) return fromPayload;
  const fromReport = getAttachmentsFromAny(x);
  if (fromReport.length) return fromReport;
  const fromLegacy = getAttachmentsFromAny(x?.data);
  if (fromLegacy.length) return fromLegacy;
  return [];
}

/* ✅ fieldAttachments getter (robust) — supports object OR stringified object */
function getFieldAttachmentsFromAny(where) {
  const candidates = [
    where?.fieldAttachments,
    where?.payload?.fieldAttachments,

    where?.meta?.fieldAttachments,
    where?.public?.fieldAttachments,

    // ✅ common submit nesting
    where?.public?.submission?.fieldAttachments,
    where?.submission?.fieldAttachments,
  ];

  for (const c of candidates) {
    const obj = asObject(c) || (c && typeof c === "object" && !Array.isArray(c) ? c : null);
    if (obj && Object.keys(obj).length) return obj;
  }
  return {};
}
function getFieldAttachmentsFromReport(r) {
  const x = getReportObj(r) || {};
  const p = getPayloadObj(r) || {};
  const fromPayload = getFieldAttachmentsFromAny(p);
  if (fromPayload && Object.keys(fromPayload).length) return fromPayload;
  const fromReport = getFieldAttachmentsFromAny(x);
  if (fromReport && Object.keys(fromReport).length) return fromReport;
  const fromLegacy = getFieldAttachmentsFromAny(x?.data);
  if (fromLegacy && Object.keys(fromLegacy).length) return fromLegacy;
  return {};
}

/* ✅ attachment helpers */
function normalizeUrl(u) {
  const s = String(u || "").trim();
  if (!s) return "";
  return s;
}
function getFileExtFromUrl(url) {
  try {
    const u = new URL(url);
    const path = u.pathname || "";
    const seg = path.split("/").pop() || "";
    const clean = seg.split("?")[0].split("#")[0];
    const parts = clean.split(".");
    if (parts.length >= 2) return parts.pop().toLowerCase();
    return "";
  } catch {
    const clean = String(url || "").split("?")[0].split("#")[0];
    const parts = clean.split(".");
    if (parts.length >= 2) return parts.pop().toLowerCase();
    return "";
  }
}
function guessType(file) {
  const ct = String(file?.contentType || file?.mimetype || file?.type || "").toLowerCase();
  const url = normalizeUrl(file?.url || file?.optimized_url || file?.secure_url || "");
  const ext = getFileExtFromUrl(url);

  const isPdf = ct.includes("pdf") || ext === "pdf";
  const isImage = ct.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"].includes(ext);
  const isText = ct.startsWith("text/") || ["txt", "csv", "log"].includes(ext);

  // office docs
  const isDoc =
    ["doc", "docx", "xls", "xlsx", "ppt", "pptx"].includes(ext) ||
    ct.includes("officedocument") ||
    ct.includes("msword") ||
    ct.includes("excel") ||
    ct.includes("powerpoint");

  return { isPdf, isImage, isText, isDoc, ext, ct, url };
}

/* ===================== Full Text-Field Labels (for ALL fields in the payload) ===================== */
const TEXT_FIELD_LABELS = {
  /* Company / Contact */
  company_name: { en: "Company Name", ar: "اسم الشركة" },
  company_address: { en: "Address", ar: "العنوان" },
  company_head_office_address: { en: "Head Office Address (if different)", ar: "عنوان المكتب الرئيسي (إن اختلف)" },
  tqm_contact_name: { en: "Technical / Quality Manager — Name", ar: "اسم مسؤول الجودة / الفني" },
  tqm_position_held: { en: "Position Held", ar: "المنصب الوظيفي" },
  tqm_telephone: { en: "Telephone No", ar: "رقم الهاتف" },
  total_employees: { en: "Total Number of Employees", ar: "إجمالي عدد الموظفين" },
  supplier_email: { en: "Supplier Email", ar: "بريد المورد الإلكتروني" },

  /* Certification & Hygiene */
  certified_question: { en: "Facilities/products certified?", ar: "هل المرافق/المنتجات معتمدة؟" },
  certified_if_yes: { en: "If yes, which scheme(s)?", ar: "إن نعم، أي نظام/شهادة؟" },
  certificates_copy: { en: "Certificates Copy / Notes", ar: "نسخة الشهادات / ملاحظات" },
  hygiene_training_question: { en: "Hygiene / Safety training received?", ar: "هل تم تدريب الموظفين على النظافة / السلامة؟" },

  /* Food-specific */
  haccp_copy_note: { en: "HACCP Plans Copy / Note", ar: "نسخة خطط HACCP / ملاحظة" },
  lab_tests_list: { en: "Lab Tests List", ar: "قائمة الفحوصات المخبرية" },
  outside_testing_details: { en: "Outside/Contract Testing Details", ar: "تفاصيل الفحص الخارجي/المتعاقد" },
  allergen_declaration: { en: "Allergens Declared", ar: "مسببات الحساسية المصرَّح بها" },

  /* Services */
  service_scope: { en: "Service Scope", ar: "نطاق الخدمة" },

  /* Supplier type (technical) */
  supplier_type: { en: "Supplier Type (tech)", ar: "نوع المورد (تقني)" },
};

function getTextFieldLabel(key, lang) {
  const m = TEXT_FIELD_LABELS[key];
  if (m) return lang === "ar" ? m.ar : m.en;
  // fallback — humanize the key
  return String(key || "")
    .replace(/^att_/i, "Attachment: ")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/* ✅ Field attachment labels (keys used in SupplierEvaluationPublic) */
const FIELD_ATTACHMENT_LABELS = {
  att_product_specs: { en: "Product specification / spec sheet", ar: "مواصفات المنتج / ورقة المواصفات" },
  att_certificates: { en: "Certificates copy", ar: "نسخة الشهادات" },
  att_hygiene_training: { en: "Hygiene training certificates", ar: "شهادات تدريب النظافة" },
  att_lab_tests: { en: "Lab test reports", ar: "تقارير الفحوصات المخبرية" },
  att_haccp: { en: "HACCP plans", ar: "خطط HACCP" },
  att_declaration: { en: "Signed declaration / company seal", ar: "الإقرار الموقّع / ختم الشركة" },

  /* Chemicals */
  att_sds: { en: "Safety Data Sheets (SDS / MSDS)", ar: "بطاقات السلامة (SDS / MSDS)" },
  att_labels: { en: "Sample product labels", ar: "عينة من ملصقات المنتجات" },
  att_coa: { en: "Certificate of Analysis (COA) sample", ar: "عينة من شهادة التحليل (COA)" },

  /* Packaging */
  att_doc: { en: "Declaration of Compliance (DOC)", ar: "بيان المطابقة (DOC)" },
  att_migration: { en: "Migration test reports", ar: "تقارير اختبارات الهجرة" },

  /* Services */
  att_srv_license: { en: "Trade license / municipal permit", ar: "الرخصة التجارية / تصريح البلدية" },
  att_srv_insurance: { en: "Liability insurance certificate", ar: "شهادة تأمين المسؤولية" },
  att_srv_report: { en: "Service report / certificate sample", ar: "عينة تقرير/شهادة خدمة" },
  att_srv_sds: { en: "SDS for chemicals used in services", ar: "بطاقات SDS للكيماويات المستخدمة" },

  /* Other */
  att_oth_specs: { en: "Product specifications / datasheets", ar: "مواصفات / بطاقات بيانات المنتج" },

  /* Required Documents (shared) */
  att_trade_license: { en: "Trade / Company License", ar: "رخصة الشركة / السجل التجاري" },
  att_vehicle_dm_card: { en: "Vehicle DM Card (Dubai Municipality)", ar: "تسجيل المركبة / بطاقة بلدية دبي (DM)" },
  att_msds: { en: "MSDS / Safety Data Sheets", ar: "بطاقات السلامة (MSDS / SDS)" },
  att_coc_packaging: { en: "Certificate of Conformity (Packaging — food contact)", ar: "شهادة المطابقة — مواد التعبئة والتغليف (الملامسة للغذاء)" },
};

/* ✅ EXTRA: build fieldAttachments from fields if server stored attachments inside fields.att_* */
function coerceFileObject(x, fallbackName) {
  // Accept {name,url} OR {url} OR url string
  if (!x) return null;
  if (typeof x === "string") {
    const url = normalizeUrl(x);
    if (!url) return null;
    return { name: fallbackName || "Attachment", url };
  }
  if (typeof x === "object") {
    const url = normalizeUrl(x.url || x.optimized_url || x.secure_url || x.href);
    if (!url) return null;
    return {
      name: x.name || x.filename || fallbackName || "Attachment",
      url,
      contentType: x.contentType || x.mimetype || x.type || "",
    };
  }
  return null;
}

function buildFieldAttachmentsFallbackFromFields(fieldsObj) {
  const f = fieldsObj && typeof fieldsObj === "object" ? fieldsObj : {};
  const out = {};
  for (const key of Object.keys(f)) {
    if (!/^att_/i.test(key)) continue;

    const raw = f[key];
    // array?
    const arr = asArray(raw) || (Array.isArray(raw) ? raw : null);
    if (arr && arr.length) {
      const files = arr
        .map((it, idx) => coerceFileObject(it, `${key} file ${idx + 1}`))
        .filter(Boolean);
      if (files.length) out[key] = files;
      continue;
    }

    // object?
    const obj = asObject(raw) || (raw && typeof raw === "object" ? raw : null);
    if (obj) {
      const file = coerceFileObject(obj, key);
      if (file) out[key] = [file];
      continue;
    }

    // string url?
    const file = coerceFileObject(raw, key);
    if (file) out[key] = [file];
  }
  return out;
}

/* ===================== Styles ===================== */
const shell = {
  minHeight: "100vh",
  padding: "28px 24px",
  background:
    "radial-gradient(circle at 12% 10%, rgba(34,211,238,0.22) 0, rgba(255,255,255,1) 42%, rgba(255,255,255,1) 100%)," +
    "radial-gradient(circle at 88% 12%, rgba(34,197,94,0.16) 0, rgba(255,255,255,0) 55%)," +
    "radial-gradient(circle at 50% 100%, rgba(59,130,246,0.16) 0, rgba(255,255,255,0) 58%)",
  fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  color: "#071b2d",
  boxSizing: "border-box",
};
const wrap = { maxWidth: "100%", width: "100%", margin: "0 auto" };
const panel = {
  background: "rgba(255,255,255,0.96)",
  border: "1px solid #dbeafe",
  borderRadius: 20,
  boxShadow: "0 1px 2px rgba(15,23,42,0.04), 0 12px 30px rgba(2, 132, 199, 0.08)",
  padding: 20,
};
const btn = {
  padding: "11px 16px",
  borderRadius: 12,
  border: "1px solid #cbd5e1",
  background: "#ffffff",
  color: "#0f172a",
  cursor: "pointer",
  fontWeight: 900,
  fontSize: 15,
  boxShadow: "0 1px 2px rgba(15,23,42,0.05)",
};
const btnPrimary = {
  ...btn,
  background: "linear-gradient(135deg, #38bdf8, #0284c7)",
  color: "#fff",
  border: "1px solid rgba(255,255,255,0.85)",
};
const btnDanger = {
  ...btn,
  background: "rgba(239,68,68,0.10)",
  border: "1px solid rgba(239,68,68,0.28)",
  color: "#7f1d1d",
};
const input = {
  width: "100%",
  padding: "13px 14px",
  borderRadius: 12,
  border: "1px solid #cbd5e1",
  outline: "none",
  background: "rgba(255,255,255,0.98)",
  fontWeight: 900,
  fontSize: 16,
};
const table = { width: "100%", borderCollapse: "separate", borderSpacing: "0 10px" };
const th = { textAlign: "left", fontSize: 14, color: "#64748b", fontWeight: 950, padding: "0 12px 8px" };
const rowCard = {
  background: "rgba(255,255,255,0.96)",
  border: "1px solid rgba(15, 23, 42, 0.14)",
  borderRadius: 16,
  boxShadow: "0 10px 22px rgba(2, 132, 199, 0.08)",
};
const td = { padding: "14px 12px", verticalAlign: "top", fontWeight: 850, color: "#0f172a", fontSize: 15 };
const muted = { color: "#64748b", fontWeight: 850, fontSize: 14 };

/* Days since the supplier submitted (record date as fallback) */
function rowAgeDays(r) {
  const iso = getSubmittedAtIso(r) || getRecordDate(r);
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d) ? Math.floor((Date.now() - d.getTime()) / 864e5) : null;
}
/* Risk level and when the next evaluation is due (supplierRisk.js) */
function rowRisk(r) {
  const p = getPayloadObj(r) || {};
  return supplierRisk(p, getSupplierType(p), compliancePct(rowCounts(p)));
}
function rowNextEval(r) {
  return nextEvaluationDate(getSubmittedAtIso(r) || getRecordDate(r), rowRisk(r).months);
}
function rowDueDays(r) {
  return daysUntil(rowNextEval(r));
}

/* Halal declaration status of a list row (received / requested / missing) */
function rowHalalStatus(r) {
  const files = findHalalFilesInSubmission(getAttachmentsFromReport(r), getFieldAttachmentsFromReport(r));
  return halalStatus(getPayloadObj(r) || {}, files, getSubmittedAtIso(r));
}

/* Compliance = YES out of answered (YES + NO); N/A is left out */
function compliancePct(c) {
  const y = c?.yesCount || 0;
  const n = c?.noCount || 0;
  return y + n ? Math.round((y * 100) / (y + n)) : null;
}
function pctStyle(pct) {
  if (pct == null) return { bg: "#f1f5f9", fg: "#475569", border: "#cbd5e1" };
  if (pct >= 80) return HALAL_STATUS_STYLE.received;
  if (pct >= 60) return HALAL_STATUS_STYLE.requested;
  return HALAL_STATUS_STYLE.missing;
}
function rowCounts(p) {
  return p?.meta?.counts || calcCounts(p?.answers || p?.public?.submission?.answers || {});
}
/* "signed" = signed & stamped file uploaded · "online" = ticked on the form only · "none" */
function declState(d) {
  const o = asObject(d) || (d && typeof d === "object" ? d : null);
  if (o?.file?.url) return "signed";
  if (o?.agreed) return "online";
  return "none";
}
/* Every place the supplier app has been seen to store the declaration */
function findDeclaration(r) {
  const p = getPayloadObj(r) || {};
  const rep = getReportObj(r) || {};
  const d =
    p?.declaration ||
    p?.public?.submission?.declaration ||
    p?.public?.declaration ||
    p?.submission?.declaration ||
    p?.meta?.declaration ||
    rep?.declaration ||
    rep?.data?.declaration ||
    null;
  return asObject(d) || (d && typeof d === "object" && !Array.isArray(d) ? d : null);
}
function rowDeclState(r) {
  return declState(findDeclaration(r));
}
const DECL_STYLE = {
  signed: HALAL_STATUS_STYLE.received,
  online: HALAL_STATUS_STYLE.requested,
  none: HALAL_STATUS_STYLE.missing,
};
const chip = (c, extra) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  padding: "3px 9px",
  borderRadius: 999,
  fontSize: 11.5,
  fontWeight: 900,
  background: c.bg,
  color: c.fg,
  border: `1px solid ${c.border}`,
  whiteSpace: "nowrap",
  ...extra,
});

function FieldLine({ label, value }) {
  if (!value) return null;
  return (
    <div style={{ display: "grid", gap: 4 }}>
      <div style={{ fontSize: 14, fontWeight: 950, color: "#64748b" }}>{label}</div>
      <div style={{ fontWeight: 900, color: "#0f172a", whiteSpace: "pre-wrap", fontSize: 16 }}>{String(value)}</div>
    </div>
  );
}

/* ✅ Attachment Preview Modal */
function AttachmentModal({ file, onClose, t }) {
  if (!file) return null;

  const url = normalizeUrl(file?.url || file?.optimized_url || file?.secure_url || "");
  const name = file?.name || file?.filename || "Attachment";
  const info = guessType(file);

  const headerBtn = {
    ...btn,
    padding: "8px 12px",
    borderRadius: 12,
    fontWeight: 950,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(2,6,23,0.62)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        padding: 18,
        overflowY: "auto",
        zIndex: 10000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "min(1400px, 100%)",
          marginTop: 20,
          background: "rgba(255,255,255,0.98)",
          border: "1px solid rgba(15,23,42,0.18)",
          borderRadius: 18,
          boxShadow: "0 24px 70px rgba(2,6,23,0.35)",
          padding: 16,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ minWidth: 200 }}>
            <div style={{ fontSize: 16, fontWeight: 990, color: "#0f172a" }}>📎 {name}</div>
            <div style={{ marginTop: 4, color: "#64748b", fontWeight: 850, fontSize: 12 }}>
              {info.ct ? `${t.type}: ${info.ct}` : info.ext ? `${t.ext}: .${info.ext}` : `${t.type}: —`}
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {url ? (
              <a href={url} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
                <span style={headerBtn}>{t.modalDownload}</span>
              </a>
            ) : null}
            <button style={btn} onClick={onClose}>
              {t.modalClose}
            </button>
          </div>
        </div>

        <div style={{ marginTop: 12, borderTop: "1px solid rgba(15,23,42,0.12)", paddingTop: 12 }}>
          {!url ? (
            <div style={{ color: "#64748b", fontWeight: 850, fontSize: 13 }}>{t.modalNoUrl}</div>
          ) : info.isImage ? (
            <div style={{ display: "grid", placeItems: "center" }}>
              <img
                src={url}
                alt={name}
                style={{
                  maxWidth: "100%",
                  maxHeight: "75vh",
                  borderRadius: 14,
                  border: "1px solid rgba(15,23,42,0.12)",
                  boxShadow: "0 12px 26px rgba(2, 132, 199, 0.10)",
                }}
              />
            </div>
          ) : info.isPdf || info.isText ? (
            <iframe
              title={name}
              src={url}
              style={{
                width: "100%",
                height: "75vh",
                border: "1px solid rgba(15,23,42,0.12)",
                borderRadius: 14,
                background: "#fff",
              }}
            />
          ) : (
            <div style={{ color: "#64748b", fontWeight: 850, fontSize: 13, lineHeight: 1.7 }}>
              {t.modalUnsupported}
              <div style={{ marginTop: 10 }}>
                <a href={url} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
                  <span style={btnPrimary}>{t.modalDownloadFile}</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SupplierEvaluationResults() {
  const nav = useNavigate();

  const [lang, setLang] = useLangState(() => {
    try {
      const saved = localStorage.getItem("qcs_results_lang");
      if (saved === "ar" || saved === "en") return saved;
    } catch {}
    return "en";
  });

  useEffect(() => {
    try {
      localStorage.setItem("qcs_results_lang", lang);
    } catch {}
  }, [lang]);

  const t = UI[lang] || UI.en;
  const isRTL = lang === "ar";

  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [halalFilter, setHalalFilter] = useState("all");
  const [declFilter, setDeclFilter] = useState("all");
  const [compFilter, setCompFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("all");
  const [sortBy, setSortBy] = useState("updated");
  const [riskFilter, setRiskFilter] = useState("all");
  const [exporting, setExporting] = useState(false);
  const [qFilter, setQFilter] = useState("all");
  const [qSearch, setQSearch] = useState("");
  const [detailTab, setDetailTab] = useState("overview");
  // Wide screens: list + detail side by side, each scrolling on its own.
  const [isWide, setIsWide] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 1100px)").matches);
  const bodyRef = useRef(null);
  const [bodyH, setBodyH] = useState(640);
  const [openId, setOpenId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [openAttachment, setOpenAttachment] = useState(null);
  const [rightView, setRightView] = useState("detail"); // "detail" | "receiving"
  const [mainView, setMainView] = useState("results"); // "results" | "gaps"
  const [perfIdx, setPerfIdx] = useState(() => new Map()); // supplierKey → latest performance score
  const [recv, setRecv] = useState({ loading: true, error: "", rows: [] });
  const [recvCfg, setRecvCfg] = useState({ ignored: [], aliases: {} });
  const [showDocRequest, setShowDocRequest] = useState(false);

  /* ===== Notes editing state ===== */
  const [editingNotes, setEditingNotes] = useState(false);
  const [notesDraft, setNotesDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesFlash, setNotesFlash] = useState("");

  /* ===== Full evaluation editing state (fields + answers + declaration) ===== */
  const [editMode, setEditMode] = useState(false);
  const [fieldsDraft, setFieldsDraft] = useState({});
  const [answersDraft, setAnswersDraft] = useState({});
  const [declarationDraft, setDeclarationDraft] = useState(null);
  const [uploadingDecl, setUploadingDecl] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editFlash, setEditFlash] = useState("");
  /* attachment editing state */
  const [attachmentsDraft, setAttachmentsDraft] = useState([]);            // general attachments
  const [fieldAttachmentsDraft, setFieldAttachmentsDraft] = useState({});  // { att_key: [files] }
  const [uploadingAtt, setUploadingAtt] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const list = await listReportsByType(TYPE);

      // ✅ only public + submitted + actually answered
      const onlySubmitted = (list || []).filter((r) => {
        const p = getPayloadObj(r) || {};
        const isPublic = !!p?.public?.token || p?.public?.mode === "PUBLIC";
        const isSubmitted = p?.meta?.submitted === true || !!p?.public?.submittedAt || !!p?.public?.submission?.submittedAt;
        if (!isPublic || !isSubmitted) return false;
        if (isRevokedLink(p)) return false;
        return hasSubmissionContent(p);
      });

      // ✅ sort by "last update" (latest change first)
      const sorted = [...onlySubmitted].sort((a, b) => {
        const da = getLastUpdateIso(a);
        const db = getLastUpdateIso(b);
        return String(db).localeCompare(String(da));
      });

      setItems(sorted);
    } catch (e) {
      console.error(e);
      alert(String(e?.message || e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = String(query || "").trim().toLowerCase();
    const tf = String(typeFilter || "all").toLowerCase();

    const out = (items || []).filter((r) => {
      const p = getPayloadObj(r) || {};

      if (declFilter !== "all" && rowDeclState(r) !== declFilter) return false;
      if (riskFilter !== "all" && rowRisk(r).level !== riskFilter) return false;

      if (compFilter !== "all") {
        const c = rowCounts(p);
        const pct = compliancePct(c);
        if (compFilter === "hasNo" ? !(c?.noCount > 0) : pct == null) return false;
        if (compFilter === "pass" && pct < 80) return false;
        if (compFilter === "watch" && (pct < 60 || pct >= 80)) return false;
        if (compFilter === "fail" && pct >= 60) return false;
      }

      if (periodFilter !== "all") {
        const age = rowAgeDays(r);
        if (age == null) return false;
        if (periodFilter === "due") {
          const dd = rowDueDays(r);
          if (dd == null || dd > 30) return false;
        } else if (age > Number(periodFilter)) return false;
      }

      // Type filter
      if (tf !== "all") {
        const st = getSupplierType(p);
        if (tf === "unspecified") {
          if (st) return false;
        } else if (st !== tf) {
          return false;
        }
      }

      // Halal declaration filter (food suppliers only)
      if (halalFilter !== "all") {
        if (!halalApplies(getSupplierType(p))) return false;
        const hs = rowHalalStatus(r);
        if (halalFilter === "attention" ? hs !== "missing" && hs !== "expired" : hs !== halalFilter) return false;
      }

      // Text query
      if (q) {
        const company = String(p?.fields?.company_name || "").toLowerCase();
        const recDate = String(getRecordDate(r) || "").toLowerCase();
        const token = String(p?.public?.token || "").toLowerCase();
        const lastUpd = String(getLastUpdateIso(r) || "").toLowerCase();
        const st = getSupplierType(p);
        const typeLabelEn = (SUPPLIER_TYPE_LABELS[st]?.en || "").toLowerCase();
        const typeLabelAr = (SUPPLIER_TYPE_LABELS[st]?.ar || "").toLowerCase();
        return (
          company.includes(q) ||
          recDate.includes(q) ||
          token.includes(q) ||
          lastUpd.includes(q) ||
          typeLabelEn.includes(q) ||
          typeLabelAr.includes(q)
        );
      }

      return true;
    });

    const name = (r) => String(getPayloadObj(r)?.fields?.company_name || "").toLowerCase();
    const pctOf = (r) => compliancePct(rowCounts(getPayloadObj(r) || {}));
    const sorters = {
      updated: null, // items already arrive newest-update first
      oldest: (a, b) => (rowAgeDays(b) ?? -1) - (rowAgeDays(a) ?? -1),
      name: (a, b) => name(a).localeCompare(name(b)),
      compLow: (a, b) => (pctOf(a) ?? 101) - (pctOf(b) ?? 101),
      compHigh: (a, b) => (pctOf(b) ?? -1) - (pctOf(a) ?? -1),
    };
    return sorters[sortBy] ? [...out].sort(sorters[sortBy]) : out;
  }, [items, query, typeFilter, halalFilter, declFilter, compFilter, periodFilter, riskFilter, sortBy]);

  const activeFilters =
    [typeFilter, halalFilter, declFilter, compFilter, periodFilter, riskFilter].filter((v) => v !== "all").length + (query ? 1 : 0);
  const clearFilters = () => {
    setQuery("");
    setTypeFilter("all");
    setHalalFilter("all");
    setDeclFilter("all");
    setCompFilter("all");
    setPeriodFilter("all");
    setRiskFilter("all");
  };

  /* Excel of exactly what the list shows (filters + sort) */
  const exportExcel = async () => {
    setExporting(true);
    try {
      const mod = await import("exceljs");
      const ExcelJS = mod.default || mod;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet(lang === "ar" ? "الموردون" : "Suppliers", { views: [{ state: "frozen", ySplit: 1, rightToLeft: isRTL }] });
      ws.columns = [
        { header: t.supplier, key: "name", width: 38 },
        { header: t.supplierType, key: "type", width: 26 },
        { header: t.recordDate, key: "rec", width: 13 },
        { header: t.submittedAt, key: "sub", width: 18 },
        { header: t.lastUpdate, key: "upd", width: 18 },
        { header: t.compliance + " %", key: "pct", width: 13 },
        { header: t.yes, key: "yes", width: 8 },
        { header: t.no, key: "no", width: 8 },
        { header: t.na, key: "na", width: 8 },
        { header: t.filterHalal, key: "halal", width: 20 },
        { header: t.fDecl, key: "decl", width: 24 },
        { header: t.riskTitle, key: "risk", width: 14 },
        { header: t.nextEval, key: "due", width: 16 },
      ];
      filtered.forEach((r) => {
        const p = getPayloadObj(r) || {};
        const c = rowCounts(p);
        const st = getSupplierType(p);
        const ds = rowDeclState(r);
        ws.addRow({
          name: p?.fields?.company_name || p?.public?.submission?.fields?.company_name || "—",
          type: st ? getSupplierTypeLabel(st, lang) : "—",
          rec: getRecordDate(r) || "",
          sub: fmtDateTime(getSubmittedAtIso(r)),
          upd: fmtDateTime(getLastUpdateIso(r)),
          pct: compliancePct(c),
          yes: c?.yesCount ?? 0,
          no: c?.noCount ?? 0,
          na: c?.naCount ?? 0,
          halal: halalApplies(st) ? t["halal_" + rowHalalStatus(r)] : t.halal_notRequired,
          decl: ds === "signed" ? t.declSigned : ds === "online" ? t.declOnline : t.declNone,
          risk: RISK_LABEL[rowRisk(r).level][lang],
          due: rowNextEval(r) ? rowNextEval(r).toLocaleDateString("en-GB") : "",
        });
      });
      const head = ws.getRow(1);
      head.font = { bold: true, color: { argb: "FFFFFFFF" } };
      head.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
      ws.autoFilter = { from: "A1", to: "M1" };
      const buf = await wb.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `Supplier_Evaluations_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      console.error(e);
      alert(String(e?.message || e));
    } finally {
      setExporting(false);
    }
  };

  const opened = useMemo(() => {
    return (items || []).find((x) => String(getReportObj(x)?.id ?? x?.id) === String(openId)) || null;
  }, [items, openId]);

  const openedPayload = getPayloadObj(opened);
  const openedAnswers = openedPayload?.answers || openedPayload?.public?.submission?.answers || openedPayload?.public?.answers || {};
  const openedFields = openedPayload?.fields || openedPayload?.public?.submission?.fields || openedPayload?.public?.fields || {};
  const openedCounts = calcCounts(openedAnswers);

  // ✅ dynamic products list
  const openedProductsList = useMemo(() => {
    const raw =
      openedPayload?.productsList ||
      openedPayload?.public?.submission?.productsList ||
      openedPayload?.public?.productsList ||
      null;
    if (Array.isArray(raw) && raw.length) return raw;
    // fallback: old string field
    const oldStr = openedFields?.products_to_be_supplied;
    if (typeof oldStr === "string" && oldStr.trim()) {
      return oldStr
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name, i) => ({ id: `p${i}`, name, files: [] }));
    }
    return [];
  }, [openedPayload, openedFields]);

  // ✅ declaration
  const openedDeclaration = useMemo(() => (opened ? findDeclaration(opened) : null), [opened]);

  // Resolve supplier type for the opened report (used in PDF + section)
  const openedSupplierType = useMemo(() => getSupplierType(openedPayload), [openedPayload]);

  // ✅ general attachments
  const openedAttachments = useMemo(() => getAttachmentsFromReport(opened), [opened]);

  // ✅ field attachments (with fallback from fields.att_*)
  const openedFieldAttachments = useMemo(() => {
    const fa = getFieldAttachmentsFromReport(opened);
    if (fa && Object.keys(fa).length) return fa;

    // fallback: server stored attachments inside fields (att_*)
    const fb = buildFieldAttachmentsFallbackFromFields(openedFields);
    return fb;
  }, [opened, openedFields]);

  const hasAnyAttachments = useMemo(() => {
    const generalOk = Array.isArray(openedAttachments) && openedAttachments.length > 0;
    const fa = openedFieldAttachments && typeof openedFieldAttachments === "object" ? openedFieldAttachments : {};
    const fieldOk = Object.values(fa).some((v) => Array.isArray(v) && v.length > 0);
    return generalOk || fieldOk;
  }, [openedAttachments, openedFieldAttachments]);

  const openedHalalFiles = useMemo(
    () => findHalalFilesInSubmission(openedAttachments, openedFieldAttachments),
    [openedAttachments, openedFieldAttachments]
  );

  // The printed form carries the Al Mawashi logo only for Al Mawashi; any other
  // company gets its own name in the logo cell instead of someone else's brand.
  const halalBuyer = getActiveCompanyName() || "Al Mawashi";
  const halalLogo = /mawashi|المواشي/i.test(halalBuyer) ? `${window.location.origin}/mawashi-logo.jpg` : "";

  const currentUserName = useMemo(() => {
    try {
      const u = JSON.parse(localStorage.getItem("currentUser") || "{}");
      return u.name || u.fullName || u.username || "";
    } catch {
      return "";
    }
  }, []);

  /* Save part of the opened payload (no edit mode needed); `log` adds a
     line to payload.changeLog for things the audit trail cannot describe. */
  const savePayload = async (mutate, log) => {
    const rep = getReportObj(opened) || {};
    const id = rep?.id ?? opened?.id;
    if (!id) throw new Error(lang === "ar" ? "معرّف التقرير مفقود" : "Report id is missing");
    const currentPayload = getPayloadObj(opened) || {};
    const nowIso = new Date().toISOString();
    const updatedPayload = {
      ...mutate(currentPayload),
      meta: { ...(currentPayload.meta || {}), updatedAt: nowIso },
    };
    if (log) {
      const prev = Array.isArray(currentPayload.changeLog) ? currentPayload.changeLog : [];
      updatedPayload.changeLog = [...prev, { at: nowIso, by: currentUserName || "QA", ...log }].slice(-300);
    }
    await updateReportPayload(id, updatedPayload);
    setItems((prev) =>
      (prev || []).map((r) => {
        const rid = getReportObj(r)?.id ?? r?.id;
        if (String(rid) !== String(id)) return r;
        const r2 = { ...r };
        if (r2.payload) r2.payload = updatedPayload;
        if (r2.payload_json) r2.payload_json = updatedPayload;
        if (r2.report) r2.report = { ...r2.report, payload: updatedPayload };
        if (r2.item) r2.item = { ...r2.item, payload: updatedPayload };
        if (r2.data) r2.data = { ...r2.data, payload: updatedPayload };
        if (!r2.payload && !r2.payload_json && !r2.report && !r2.item && !r2.data) {
          Object.assign(r2, { payload: updatedPayload });
        }
        return r2;
      })
    );
  };

  const saveHalal = (newHalal) => savePayload((p) => ({ ...p, halal: newHalal }));

  const setRiskOverride = async (level) => {
    let reason = "";
    if (level) {
      reason = window.prompt(t.reasonPrompt, openedPayload?.risk?.reason || "");
      if (reason === null) return; // cancelled
    }
    try {
      await savePayload(
        (p) => ({ ...p, risk: level ? { level, reason: reason.trim(), by: currentUserName, at: new Date().toISOString() } : null }),
        { action: "risk", detail: level ? `${level}${reason ? " — " + reason.trim() : ""}` : "automatic" }
      );
    } catch (e) {
      alert(String(e?.message || e));
    }
  };

  /* Goods receiving ↔ evaluations (server aggregates, page matches names) */
  useEffect(() => {
    let alive = true;
    Promise.all([fetchReceivingSuppliers(365), fetchReceivingConfig()])
      .then(([rows, cfg]) => {
        if (!alive) return;
        setRecv({ loading: false, error: "", rows });
        setRecvCfg(cfg);
      })
      .catch((e) => alive && setRecv({ loading: false, error: String(e?.message || e), rows: [] }));
    return () => {
      alive = false;
    };
  }, []);

  const evaluatedList = useMemo(
    () =>
      (items || [])
        .map((r) => ({ id: String(getReportObj(r)?.id ?? r?.id), name: String(getPayloadObj(r)?.fields?.company_name || "").trim() }))
        .filter((x) => x.name),
    [items]
  );
  const recvMatch = useMemo(
    () => matchReceiving(recv.rows, evaluatedList, recvCfg, [halalBuyer]),
    [recv.rows, evaluatedList, recvCfg, halalBuyer]
  );
  const saveRecvCfg = async (next) => setRecvCfg(await saveReceivingConfig(next, currentUserName));

  const printAsl = () => {
    const rows = (items || [])
      .map((r) => {
        const p = getPayloadObj(r) || {};
        const st = getSupplierType(p);
        const pct = compliancePct(rowCounts(p));
        const ds = rowDeclState(r);
        const hs = halalApplies(st) ? rowHalalStatus(r) : "notRequired";
        const next = rowNextEval(r);
        const dd = rowDueDays(r);
        const id = String(getReportObj(r)?.id ?? r?.id);
        // Halal expiry column: the certificate's own expiry date, or "Declaration"
        // (+ the date it stops counting) for suppliers who hold no certificate.
        const h = getHalal(p);
        const evalIso = getSubmittedAtIso(r) || getRecordDate(r);
        let halalExp = { kind: "none" };
        if (hs !== "notRequired") {
          const certDay = h.hasCertificate === true && h.certExpiry ? new Date(h.certExpiry) : null;
          if (certDay && !isNaN(certDay)) {
            halalExp = { kind: "cert", date: certDay.toLocaleDateString("en-GB"), expired: certDay < new Date(new Date().toDateString()) };
          } else if (h.hasCertificate === true) {
            halalExp = { kind: "certNoDate" };
          } else if (hs === "received" || hs === "expired") {
            const until = h.declarationFile?.url ? halalValidUntil(h) : halalValidUntil({}, evalIso);
            halalExp = { kind: "decl", date: until ? until.toLocaleDateString("en-GB") : "", expired: hs === "expired" };
          }
        }
        const evalDay = evalIso ? new Date(evalIso) : null;
        return {
          name: p?.fields?.company_name || "—",
          category: st ? getSupplierTypeLabel(st, lang) : "—",
          risk: RISK_LABEL[rowRisk(r).level][lang],
          pct,
          decl: ds === "signed" ? t.declShortOk : ds === "online" ? t.declShortOnline : t.declShortNo,
          halal: t["halal_" + hs],
          halalExp,
          evaluated: evalDay && !isNaN(evalDay) ? evalDay.toLocaleDateString("en-GB") : "—",
          next: next ? next.toLocaleDateString("en-GB") : "—",
          overdue: dd != null && dd < 0,
          deliveries: String(recvMatch.byEvaluated[id]?.deliveries ?? 0),
          status: aslStatus({ pct, declSigned: ds === "signed", halalOk: hs === "received" || hs === "notRequired", overdue: dd != null && dd < 0 }),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    printApprovedSupplierList({ lang, rows, buyer: halalBuyer, logoUrl: halalLogo });
  };

  const openedAnswerPairs = useMemo(() => {
    const ans = openedAnswers || {};
    const keys = Object.keys(ans);
    const ordered = QUESTION_ORDER.filter((k) => keys.includes(k));
    const unknown = keys.filter((k) => !QUESTION_ORDER.includes(k)).sort();
    const all = [...ordered, ...unknown];

    return all.map((k) => {
      const enQ = QUESTIONS[k] || k;
      const arQ = AR_QUESTIONS[k] || enQ;
      return { key: k, q: lang === "ar" ? arQ : enQ, v: ans[k] };
    });
  }, [openedAnswers, lang]);

  const visibleAnswerPairs = useMemo(() => {
    const q = qSearch.trim().toLowerCase();
    return openedAnswerPairs.filter((x) => {
      if (qFilter === "no" && x.v !== false) return false;
      if (qFilter === "yes" && x.v !== true) return false;
      if (qFilter === "na" && (x.v === true || x.v === false)) return false;
      return !q || String(x.q).toLowerCase().includes(q) || String(x.key).toLowerCase().includes(q);
    });
  }, [openedAnswerPairs, qFilter, qSearch]);

  const copyText = async (txt) => {
    try {
      if (!txt) return;
      await navigator.clipboard.writeText(String(txt));
      alert(t.copied);
    } catch {
      alert(t.copyFail);
    }
  };

  const buildPublicUrl = (token) => {
    if (!token) return "";
    const origin = getPublicOrigin();
    return `${origin}/supplier-approval/t/${encodeURIComponent(String(token))}`;
  };

  /* ===================== PDF Print (opens a new window with a clean printable layout) ===================== */
  const downloadPdf = () => {
    if (!opened) return;
    const p = getPayloadObj(opened) || {};
    const rep = getReportObj(opened) || {};
    const f = openedFields || {};
    const ans = openedAnswers || {};
    const decl = openedDeclaration || null;
    const prodList = openedProductsList || [];
    const fa = openedFieldAttachments || {};
    const generalAtts = openedAttachments || [];
    const supType = openedSupplierType || "";
    const supTypeLabel = supType ? getSupplierTypeLabel(supType, lang) : (lang === "ar" ? "غير محدَّد" : "Unspecified");
    const submittedAt = getSubmittedAtIso(opened) || p?.meta?.savedAt || "";
    const recDate = getRecordDate(opened) || "—";
    const counts = calcCounts(ans);
    const dir = isRTL ? "rtl" : "ltr";

    const esc = (s) =>
      String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

    /* Build text fields (only non-empty) */
    const textFieldKeys = Object.keys(f || {}).filter((k) => {
      if (/^att_/i.test(k)) return false;
      const v = f[k];
      if (v === null || v === undefined) return false;
      if (Array.isArray(v)) return v.length > 0;
      if (typeof v === "object") return false;
      return String(v).trim().length > 0;
    });
    const fieldsHtml = textFieldKeys
      .map((k) => {
        const label = esc(getTextFieldLabel(k, lang));
        const value = esc(f[k]);
        return `
          <div class="kv">
            <div class="k">${label}</div>
            <div class="v">${value.replace(/\n/g, "<br/>")}</div>
          </div>`;
      })
      .join("");

    /* Products */
    const productsHtml = prodList.length
      ? `<div class="section prods">
           <div class="section-title">🛒 ${esc(lang === "ar" ? "المنتجات / الخدمات المراد توريدها" : "Products / Services to be Supplied")}</div>
           <table class="tbl">
             <thead><tr><th style="width:60px">#</th><th>${esc(lang === "ar" ? "الاسم" : "Name")}</th><th>${esc(lang === "ar" ? "مرفقات" : "Attachments")}</th></tr></thead>
             <tbody>
               ${prodList
                 .map(
                   (pr, i) => `
                 <tr>
                   <td>${i + 1}</td>
                   <td>${esc(pr?.name || "—")}</td>
                   <td>${
                     Array.isArray(pr?.files) && pr.files.length
                       ? pr.files.map((ff) => `<div>📎 ${esc(ff?.name || "File")}</div>`).join("")
                       : `<span class="muted">—</span>`
                   }</td>
                 </tr>`
                 )
                 .join("")}
             </tbody>
           </table>
         </div>`
      : "";

    /* Attachments (general + by field) */
    const attachmentsHtml = (() => {
      const parts = [];
      if (generalAtts.length) {
        parts.push(`
          <div>
            <div class="sub-title">${esc(lang === "ar" ? "مرفقات عامة" : "General Attachments")}</div>
            <ul>${generalAtts.map((a) => `<li>📎 ${esc(a?.name || a?.filename || "File")}</li>`).join("")}</ul>
          </div>`);
      }
      Object.keys(fa || {}).forEach((k) => {
        const files = Array.isArray(fa[k]) ? fa[k] : [];
        if (!files.length) return;
        const lbl = (FIELD_ATTACHMENT_LABELS[k] && (lang === "ar" ? FIELD_ATTACHMENT_LABELS[k].ar : FIELD_ATTACHMENT_LABELS[k].en)) || k;
        parts.push(`
          <div>
            <div class="sub-title">${esc(lbl)}</div>
            <ul>${files.map((ff) => `<li>📎 ${esc(ff?.name || ff?.filename || "File")}</li>`).join("")}</ul>
          </div>`);
      });
      if (!parts.length) return "";
      return `<div class="section atts">
        <div class="section-title">📎 ${esc(lang === "ar" ? "المرفقات" : "Attachments")}</div>
        ${parts.join("")}
      </div>`;
    })();

    /* YES/NO answers (only those that exist) */
    const answerRows = QUESTION_ORDER.filter((k) => Object.prototype.hasOwnProperty.call(ans, k));
    const unknownAns = Object.keys(ans).filter((k) => !QUESTION_ORDER.includes(k));
    const allAnsKeys = [...answerRows, ...unknownAns];
    const answersHtml = allAnsKeys.length
      ? `<div class="section qs">
           <div class="section-title">❓ ${esc(lang === "ar" ? "الأسئلة (نعم / لا / غير متاح)" : "Questions (YES / NO / N/A)")}</div>
           <div class="summary">
             ✅ ${t.yes}: <b>${counts.yesCount}</b> &nbsp;•&nbsp;
             ❌ ${t.no}: <b>${counts.noCount}</b> &nbsp;•&nbsp;
             ➖ ${t.na}: <b>${counts.naCount}</b> &nbsp;•&nbsp;
             ${t.totalQ}: <b>${counts.total}</b>
           </div>
           <table class="tbl">
             <thead><tr><th style="width:70px">#</th><th>${esc(lang === "ar" ? "السؤال" : "Question")}</th><th style="width:110px">${esc(t.answer)}</th></tr></thead>
             <tbody>
               ${allAnsKeys
                 .map((k, i) => {
                   const qEn = QUESTIONS[k] || k;
                   const qAr = AR_QUESTIONS[k] || qEn;
                   const question = lang === "ar" ? qAr : qEn;
                   const v = ans[k];
                   const cls = v === true ? "a-yes" : v === false ? "a-no" : "a-na";
                   const label = answerLabel(v, lang);
                   return `<tr>
                     <td>${i + 1}</td>
                     <td class="q">${esc(question).replace(/\n/g, "<br/>")} <span class="tag">(${esc(k)})</span></td>
                     <td><span class="ans ${cls}">${esc(label)}</span></td>
                   </tr>`;
                 })
                 .join("")}
             </tbody>
           </table>
         </div>`
      : "";

    /* Halal declaration */
    const halal = p?.halal && typeof p.halal === "object" ? p.halal : {};
    const hs = halalApplies(getSupplierType(p)) ? halalStatus(p, openedHalalFiles, getSubmittedAtIso(opened)) : "notRequired";
    const halalHtml = `<div class="section decl ${hs === "received" || hs === "notRequired" ? "ok" : "bad"}">
         <div class="section-title">${hs === "received" ? "✅" : "⚠"} ${esc(lang === "ar" ? "إقرار الحلال" : "Halal Declaration")}</div>
         <div>${esc(t["halal_" + hs])}</div>
         <div class="kvs" style="margin-top:6px">
           ${halal.hasCertificate === true ? `<div class="kv"><div class="k">${esc(lang === "ar" ? "شهادة الحلال" : "Halal certificate")}</div><div class="v">${esc([halal.certNo, halal.certBody, halal.certExpiry].filter(Boolean).join(" — ") || (lang === "ar" ? "متوفرة" : "Available"))}</div></div>` : ""}
           ${halal.hasCertificate === false ? `<div class="kv"><div class="k">${esc(lang === "ar" ? "شهادة الحلال" : "Halal certificate")}</div><div class="v">${esc(lang === "ar" ? "غير متوفرة" : "Not available")}</div></div>` : ""}
         </div>
       </div>`;

    /* Declaration */
    const pdfDs = declState(decl);
    const declHtml = decl
      ? `<div class="section decl ${pdfDs === "signed" ? "ok" : "bad"}">
           <div class="section-title">${pdfDs === "signed" ? "✅" : "⚠"} ${esc(t.declTitle)}</div>
           <div>${esc(pdfDs === "signed" ? t.declStateSigned : pdfDs === "online" ? t.declStateOnline : t.declStateNone)}</div>
           <div class="kvs">
             ${decl.name ? `<div class="kv"><div class="k">${esc(lang === "ar" ? "الاسم" : "Name")}</div><div class="v">${esc(decl.name)}</div></div>` : ""}
             ${decl.position ? `<div class="kv"><div class="k">${esc(lang === "ar" ? "المنصب" : "Position")}</div><div class="v">${esc(decl.position)}</div></div>` : ""}
             ${decl.agreedAt ? `<div class="kv"><div class="k">${esc(lang === "ar" ? "وقت الإقرار" : "Agreed at")}</div><div class="v">${esc(fmtDateTime(decl.agreedAt))}</div></div>` : ""}
           </div>
         </div>`
      : `<div class="section decl bad">
           <div class="section-title">⚠ ${esc(t.declTitle)}</div>
           <div>${esc(t.noDeclaration)}</div>
         </div>`;

    const html = `<!DOCTYPE html>
<html dir="${dir}" lang="${lang}">
<head>
  <meta charset="utf-8"/>
  <title>${esc(f.company_name || "Supplier Evaluation")} — ${esc(lang === "ar" ? "نموذج التقييم" : "Evaluation Report")}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: "Cairo", "Segoe UI", Arial, sans-serif; font-size: 13px; color: #0f172a; padding: 28px; direction: ${dir}; background: #fff; line-height: 1.5; }
    h1 { font-size: 22px; margin-bottom: 6px; color: #071b2d; }
    .sub { font-size: 12px; color: #64748b; margin-bottom: 14px; }
    .topbar { display: flex; justify-content: space-between; gap: 14px; padding: 12px 16px; border-radius: 10px; background: #f1f5f9; margin-bottom: 16px; flex-wrap: wrap; }
    .topbar .pill { padding: 4px 12px; border-radius: 999px; font-weight: 800; font-size: 12px; background: #fff; border: 1px solid rgba(15,23,42,0.14); }
    .section { margin-top: 14px; padding: 14px 16px; border-radius: 10px; border: 1px solid rgba(15,23,42,0.10); page-break-inside: avoid; }
    .section.company { background: #eff6ff; }
    .section.prods   { background: #ecfccb; }
    .section.atts    { background: #fef3c7; }
    .section.qs      { background: #f5f3ff; }
    .section.decl.ok { background: #dcfce7; }
    .section.decl.bad{ background: #fee2e2; }
    .section-title { font-size: 14px; font-weight: 900; color: #071b2d; margin-bottom: 10px; padding-bottom: 6px; border-bottom: 2px dashed rgba(15,23,42,0.18); }
    .sub-title { font-size: 12px; font-weight: 800; color: #475569; margin: 8px 0 4px; }
    .kvs, .kv-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 18px; }
    .kv { background: rgba(255,255,255,0.85); border-radius: 8px; padding: 8px 10px; }
    .kv .k { font-size: 11px; color: #64748b; font-weight: 800; margin-bottom: 2px; }
    .kv .v { font-size: 13px; color: #0f172a; font-weight: 700; white-space: pre-wrap; }
    .tbl { width: 100%; border-collapse: collapse; margin-top: 6px; background: #fff; border-radius: 8px; overflow: hidden; }
    .tbl th, .tbl td { padding: 8px 10px; text-align: ${isRTL ? "right" : "left"}; vertical-align: top; border-bottom: 1px solid rgba(15,23,42,0.08); font-size: 12px; }
    .tbl th { background: rgba(15,23,42,0.04); font-weight: 800; color: #334155; }
    .tbl tr:last-child td { border-bottom: none; }
    .tbl .tag { font-size: 10px; color: #94a3b8; font-weight: 600; }
    .tbl .q { line-height: 1.4; }
    .summary { font-size: 12px; color: #334155; font-weight: 700; margin-bottom: 10px; padding: 8px 10px; background: rgba(255,255,255,0.8); border-radius: 6px; }
    .ans { display: inline-block; padding: 3px 10px; border-radius: 999px; font-weight: 800; font-size: 11px; }
    .a-yes { background: #86efac; color: #14532d; }
    .a-no { background: #fca5a5; color: #7f1d1d; }
    .a-na { background: #e2e8f0; color: #334155; }
    ul { margin: 4px 0 4px 22px; }
    ul li { font-size: 12px; padding: 2px 0; }
    .muted { color: #94a3b8; font-style: italic; }
    .footer { margin-top: 18px; text-align: center; font-size: 11px; color: #94a3b8; }
    @page { margin: 14mm; size: A4; }
    @media print {
      body { padding: 0; }
      .section { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <h1>${esc(lang === "ar" ? "نموذج التقييم الذاتي للمورد" : "Supplier Self-Assessment — Evaluation Report")}</h1>
  <div class="sub">Trans Emirates Livestock Trading L.L.C. — Al Mawashi</div>

  <div class="topbar">
    <div>
      <div style="font-size:16px;font-weight:900">${esc(f.company_name || "—")}</div>
      <div style="font-size:12px;color:#64748b;margin-top:4px">
        ${esc(lang === "ar" ? "نوع المورد" : "Supplier Type")}: <b>${esc(supTypeLabel)}</b>
      </div>
    </div>
    <div style="text-align:${isRTL ? "left" : "right"}">
      <div class="pill">${esc(lang === "ar" ? "تاريخ السجل" : "Record Date")}: ${esc(recDate)}</div>
      <div class="pill" style="margin-top:4px">${esc(lang === "ar" ? "تاريخ الإرسال" : "Submitted At")}: ${esc(fmtDateTime(submittedAt))}</div>
    </div>
  </div>

  <div class="section company">
    <div class="section-title">🏢 ${esc(lang === "ar" ? "بيانات الشركة والاتصال" : "Company & Contact Details")}</div>
    <div class="kvs">${fieldsHtml || `<div class="muted">${esc(t.notProvided)}</div>`}</div>
  </div>

  ${productsHtml}
  ${attachmentsHtml}
  ${declHtml}
  ${halalHtml}
  ${answersHtml}

  <div class="footer">© Al Mawashi — Quality &amp; Food Safety System</div>

  <script>
    window.addEventListener('load', function() {
      setTimeout(function() { window.print(); }, 300);
    });
  </script>
</body>
</html>`;

    const win = window.open("", "_blank", "width=900,height=800");
    if (!win) {
      alert(lang === "ar" ? "فشل فتح النافذة — يرجى السماح بالنوافذ المنبثقة" : "Could not open print window — please allow pop-ups.");
      return;
    }
    win.document.write(html);
    win.document.close();
    win.focus();
  };

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1100px)");
    const onChange = () => setIsWide(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // The two columns fill the screen below the top bar (page sticky is dead under #root overflow)
  useEffect(() => {
    const calc = () => {
      const el = bodyRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setBodyH(Math.max(480, window.innerHeight - top - 16));
    };
    calc();
    window.addEventListener("resize", calc);
    // the top bar grows with the Aa text size / wrapping KPIs without a window resize
    const top = bodyRef.current?.previousElementSibling;
    const ro = top && typeof ResizeObserver !== "undefined" ? new ResizeObserver(calc) : null;
    if (ro) ro.observe(top);
    return () => {
      window.removeEventListener("resize", calc);
      if (ro) ro.disconnect();
    };
  }, [isWide, lang]);

  useEffect(() => {
    setDetailTab("overview");
    setQFilter("all");
    setQSearch("");
  }, [openId]);

  // ↑ / ↓ walk the list (not while typing or editing)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || "") || e.target?.isContentEditable) return;
      if (editMode || editingNotes || !filtered.length) return;
      const ids = filtered.map((r) => String(getReportObj(r)?.id ?? r?.id));
      const i = ids.indexOf(String(openId));
      const next = ids[Math.min(ids.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))];
      if (!next || next === String(openId)) return;
      e.preventDefault();
      setOpenId(next);
      document.querySelector(`[data-card-id="${CSS.escape(next)}"]`)?.scrollIntoView({ block: "nearest" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, openId, editMode, editingNotes]);

  useEffect(() => {
    if (!isWide || !filtered.length || editMode || savingEdit || editingNotes || rightView !== "detail") return;
    const ids = filtered.map((r) => String(getReportObj(r)?.id ?? r?.id));
    if (!openId || !ids.includes(String(openId))) setOpenId(ids[0]);
  }, [isWide, filtered, openId, editMode, savingEdit, editingNotes, rightView]);

  const stats = useMemo(() => {
    let halalMissing = 0;
    let declMissing = 0;
    let sum = 0;
    let n = 0;
    (items || []).forEach((r) => {
      const p = getPayloadObj(r) || {};
      if (halalApplies(getSupplierType(p))) {
        const hs = rowHalalStatus(r);
        if (hs === "missing" || hs === "expired") halalMissing += 1;
      }
      if (rowDeclState(r) !== "signed") declMissing += 1;
      const pct = compliancePct(rowCounts(p));
      if (pct != null) {
        sum += pct;
        n += 1;
      }
    });
    return { total: (items || []).length, halalMissing, declMissing, avg: n ? Math.round(sum / n) : null };
  }, [items]);

  /* Latest performance scores (product suppliers + service providers) for the gap dashboard */
  useEffect(() => {
    let alive = true;
    const latestPayload = async (type) => {
      try {
        const list = await listReportsByType(type);
        const rec = list.length ? list[list.length - 1] : null;
        return getPayloadObj(rec)?.suppliers || {};
      } catch {
        return {};
      }
    };
    Promise.all([latestPayload("supplier_performance"), latestPayload("service_provider_performance")]).then(([a, b]) => {
      if (alive) setPerfIdx(performanceIndex(a, b));
    });
    return () => {
      alive = false;
    };
  }, []);

  /* One gap checklist per supplier — what is on file and what is still owed */
  const gapRows = useMemo(() => {
    const qLabel = (k) => (lang === "ar" ? AR_QUESTIONS[k] || QUESTIONS[k] || k : QUESTIONS[k] || k);
    return (items || []).map((r) => {
      const p = getPayloadObj(r) || {};
      const st = getSupplierType(p);
      const fields = p?.fields || p?.public?.submission?.fields || p?.public?.fields || {};
      const answers = p?.answers || p?.public?.submission?.answers || p?.public?.answers || {};
      const fa0 = getFieldAttachmentsFromReport(r);
      const fa = fa0 && Object.keys(fa0).length ? fa0 : buildFieldAttachmentsFallbackFromFields(fields);
      const submittedAt = getSubmittedAtIso(r);
      const hs = halalApplies(st) ? rowHalalStatus(r) : "notRequired";
      const h = getHalal(p);
      const halalUntil =
        hs === "notRequired" || hs === "missing" || hs === "requested"
          ? null
          : h.declarationFile?.url
          ? halalValidUntil(h)
          : halalValidUntil({ hasCertificate: h.hasCertificate, certExpiry: h.certExpiry }, submittedAt);
      const name = String(fields.company_name || "").trim() || "—";
      const perf = perfIdx.get(supplierKey(name));
      return buildSupplierGap(
        {
          id: String(getReportObj(r)?.id ?? r?.id),
          name,
          type: st,
          typeLabel: st ? getSupplierTypeLabel(st, lang) : lang === "ar" ? "غير محدَّد" : "Unspecified",
          submittedAt,
          recordDate: getRecordDate(r) === "—" ? "" : getRecordDate(r),
          expectedKeys: st ? collectKeysForType(st).answers : [],
          answers,
          fields,
          fieldAttachments: fa,
          declState: rowDeclState(r),
          halal: hs,
          halalUntil,
          nextEval: rowNextEval(r),
          dueDays: rowDueDays(r),
          perfScore: perf == null ? null : perf,
          questionLabel: qLabel,
        },
        lang
      );
    });
  }, [items, lang, perfIdx]);
  const gapSummary = useMemo(() => summarizeGaps(gapRows), [gapRows]);

  // Reset notes-editing state when the opened report changes (or modal closes)
  useEffect(() => {
    setEditingNotes(false);
    setNotesDraft("");
    setNotesFlash("");
    setEditMode(false);
    setFieldsDraft({});
    setAnswersDraft({});
    setDeclarationDraft(null);
    setEditFlash("");
  }, [openId]);

  /* ===== Full evaluation edit handlers ===== */
  const startEditMode = () => {
    const cleanFields = {};
    Object.keys(openedFields || {}).forEach((k) => {
      if (/^att_/i.test(k)) return;
      const v = openedFields[k];
      if (v === null || v === undefined) return;
      if (Array.isArray(v)) return;
      if (typeof v === "object") return;
      cleanFields[k] = String(v);
    });
    setFieldsDraft(cleanFields);
    setAnswersDraft({ ...(openedAnswers || {}) });

    // Seed declaration draft from current declaration (or a blank shell)
    const d = openedDeclaration || {};
    setDeclarationDraft({
      agreed: !!d.agreed,
      name: d.name || "",
      position: d.position || "",
      agreedAt: d.agreedAt || "",
      file: d.file && typeof d.file === "object" && d.file.url ? { ...d.file } : null,
    });

    // Seed attachment drafts from current attachments
    setAttachmentsDraft(Array.isArray(openedAttachments) ? [...openedAttachments] : []);
    const fa = openedFieldAttachments && typeof openedFieldAttachments === "object" ? openedFieldAttachments : {};
    const deepCloneFA = {};
    Object.keys(fa).forEach((k) => {
      deepCloneFA[k] = Array.isArray(fa[k]) ? [...fa[k]] : [];
    });
    setFieldAttachmentsDraft(deepCloneFA);

    setEditingNotes(false);
    setEditMode(true);
    setEditFlash("");
  };

  const cancelEditMode = () => {
    if (!window.confirm(t.editConfirmCancel)) return;
    setEditMode(false);
    setFieldsDraft({});
    setAnswersDraft({});
    setDeclarationDraft(null);
    setAttachmentsDraft([]);
    setFieldAttachmentsDraft({});
    setEditFlash("");
  };

  /* ===== Attachment editing handlers ===== */
  const handleAddGeneralAttachments = async (filesList) => {
    if (!filesList || filesList.length === 0) return;
    setUploadingAtt(true);
    try {
      const uploaded = [];
      for (const f of filesList) {
        const u = await uploadViaServer(f);
        uploaded.push(u);
      }
      setAttachmentsDraft((prev) => [...(prev || []), ...uploaded]);
    } catch (e) {
      console.error(e);
      alert(String(e?.message || e));
    } finally {
      setUploadingAtt(false);
    }
  };

  const handleRemoveGeneralAttachment = (index) => {
    setAttachmentsDraft((prev) => (prev || []).filter((_, i) => i !== index));
  };

  const handleAddFieldAttachments = async (fieldKey, filesList) => {
    if (!fieldKey || !filesList || filesList.length === 0) return;
    setUploadingAtt(true);
    try {
      const uploaded = [];
      for (const f of filesList) {
        const u = await uploadViaServer(f);
        uploaded.push(u);
      }
      setFieldAttachmentsDraft((prev) => ({
        ...(prev || {}),
        [fieldKey]: [...((prev || {})[fieldKey] || []), ...uploaded],
      }));
    } catch (e) {
      console.error(e);
      alert(String(e?.message || e));
    } finally {
      setUploadingAtt(false);
    }
  };

  const handleRemoveFieldAttachment = (fieldKey, index) => {
    setFieldAttachmentsDraft((prev) => {
      const arr = (prev || {})[fieldKey] || [];
      return { ...(prev || {}), [fieldKey]: arr.filter((_, i) => i !== index) };
    });
  };

  const handleUploadDeclarationFile = async (file) => {
    if (!file) return;
    setUploadingDecl(true);
    try {
      const uploaded = await uploadViaServer(file);
      setDeclarationDraft((prev) => ({
        ...(prev || {}),
        file: uploaded,
      }));
    } catch (e) {
      console.error(e);
      alert(String(e?.message || e));
    } finally {
      setUploadingDecl(false);
    }
  };

  const handleRemoveDeclarationFile = () => {
    setDeclarationDraft((prev) => ({ ...(prev || {}), file: null }));
  };

  const saveEditMode = async () => {
    if (!opened) return;
    const rep = getReportObj(opened);
    const id = rep?.id ?? opened?.id;
    if (!id) {
      alert(lang === "ar" ? "معرّف التقرير مفقود" : "Report id is missing");
      return;
    }

    setSavingEdit(true);
    try {
      const currentPayload = getPayloadObj(opened) || {};
      const nowIso = new Date().toISOString();

      // Merge drafts into existing data — preserves fields we don't edit (attachments, etc.)
      const newFields = { ...(currentPayload.fields || {}), ...fieldsDraft };
      const newAnswers = { ...(currentPayload.answers || {}), ...answersDraft };
      const newCounts = calcCounts(newAnswers);

      // Build updated declaration (merged with existing)
      let newDeclaration = currentPayload.declaration ?? openedDeclaration ?? null;
      if (declarationDraft) {
        const prevAgreed = !!newDeclaration?.agreed;
        const nowAgreed = !!declarationDraft.agreed;
        newDeclaration = {
          ...(newDeclaration || {}),
          agreed: nowAgreed,
          name: declarationDraft.name || "",
          position: declarationDraft.position || "",
          // Stamp agreedAt the moment admin flips it ON (preserve otherwise)
          agreedAt: nowAgreed
            ? (prevAgreed && newDeclaration?.agreedAt ? newDeclaration.agreedAt : (declarationDraft.agreedAt || nowIso))
            : "",
          file: declarationDraft.file && declarationDraft.file.url ? declarationDraft.file : null,
        };
      }

      const updatedPayload = {
        ...currentPayload,
        fields: newFields,
        answers: newAnswers,
        declaration: newDeclaration,
        attachments: Array.isArray(attachmentsDraft) ? attachmentsDraft : [],
        fieldAttachments: fieldAttachmentsDraft && typeof fieldAttachmentsDraft === "object" ? fieldAttachmentsDraft : {},
        meta: {
          ...(currentPayload.meta || {}),
          counts: newCounts,
          updatedAt: nowIso,
          editedByAdmin: true,
          adminEditedAt: nowIso,
        },
      };

      // Mirror into public.submission if present (supplier-side nesting variant)
      if (currentPayload?.public?.submission) {
        updatedPayload.public = {
          ...currentPayload.public,
          submission: {
            ...currentPayload.public.submission,
            fields: { ...(currentPayload.public.submission.fields || {}), ...fieldsDraft },
            answers: { ...(currentPayload.public.submission.answers || {}), ...answersDraft },
            declaration: newDeclaration,
            attachments: Array.isArray(attachmentsDraft) ? attachmentsDraft : [],
            fieldAttachments: fieldAttachmentsDraft && typeof fieldAttachmentsDraft === "object" ? fieldAttachmentsDraft : {},
          },
        };
      }

      await updateReportPayload(id, updatedPayload);

      // Update local items state so UI reflects changes without re-fetch
      setItems((prev) =>
        (prev || []).map((r) => {
          const rid = getReportObj(r)?.id ?? r?.id;
          if (String(rid) !== String(id)) return r;
          const r2 = { ...r };
          if (r2.payload) r2.payload = updatedPayload;
          if (r2.payload_json) r2.payload_json = updatedPayload;
          if (r2.report) r2.report = { ...r2.report, payload: updatedPayload };
          if (r2.item) r2.item = { ...r2.item, payload: updatedPayload };
          if (r2.data) r2.data = { ...r2.data, payload: updatedPayload };
          if (!r2.payload && !r2.payload_json && !r2.report && !r2.item && !r2.data) {
            Object.assign(r2, { payload: updatedPayload });
          }
          return r2;
        })
      );

      setEditMode(false);
      setFieldsDraft({});
      setAnswersDraft({});
      setDeclarationDraft(null);
      setAttachmentsDraft([]);
      setFieldAttachmentsDraft({});
      setEditFlash(t.editSaved);
      setTimeout(() => setEditFlash(""), 2500);
    } catch (e) {
      console.error(e);
      alert(String(e?.message || e));
    } finally {
      setSavingEdit(false);
    }
  };

  /* ===== Notes edit handlers ===== */
  const startEditNotes = () => {
    setNotesDraft(String(openedPayload?.notes || ""));
    setEditingNotes(true);
    setNotesFlash("");
  };

  const cancelEditNotes = () => {
    setEditingNotes(false);
    setNotesDraft("");
    setNotesFlash("");
  };

  const saveNotes = async () => {
    if (!opened) return;
    const rep = getReportObj(opened);
    const id = rep?.id ?? opened?.id;
    if (!id) {
      alert(lang === "ar" ? "معرّف التقرير مفقود" : "Report id is missing");
      return;
    }

    setSavingNotes(true);
    setNotesFlash("");
    try {
      const currentPayload = getPayloadObj(opened) || {};
      // Build updated payload preserving all existing data
      const nowIso = new Date().toISOString();
      const updatedPayload = {
        ...currentPayload,
        notes: notesDraft,
        meta: {
          ...(currentPayload.meta || {}),
          notesUpdatedAt: nowIso,
          updatedAt: nowIso,
        },
      };

      await updateReportPayload(id, updatedPayload);

      // Update local items state so UI reflects changes without re-fetch
      setItems((prev) =>
        (prev || []).map((r) => {
          const rid = getReportObj(r)?.id ?? r?.id;
          if (String(rid) !== String(id)) return r;
          const r2 = { ...r };
          // Merge new payload into the item — several server variants:
          if (r2.payload) r2.payload = updatedPayload;
          if (r2.payload_json) r2.payload_json = updatedPayload;
          if (r2.report) r2.report = { ...r2.report, payload: updatedPayload };
          if (r2.item) r2.item = { ...r2.item, payload: updatedPayload };
          if (r2.data) r2.data = { ...r2.data, payload: updatedPayload };
          // Root-level (if server returns flat)
          if (!r2.payload && !r2.payload_json && !r2.report && !r2.item && !r2.data) {
            Object.assign(r2, { payload: updatedPayload });
          }
          return r2;
        })
      );

      setEditingNotes(false);
      setNotesFlash(t.notesSaved);
      setTimeout(() => setNotesFlash(""), 2500);
    } catch (e) {
      console.error(e);
      alert(String(e?.message || e));
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDelete = async (report) => {
    const rep = getReportObj(report);
    const id = rep?.id ?? report?.id;
    const p = getPayloadObj(report) || {};
    const supplier = p?.fields?.company_name || "Supplier";
    const recDate = getRecordDate(report) || "";

    const ok = window.confirm(`${t.deleteConfirmTitle}\n\n${t.supplier}: ${supplier}\n${t.recordDate}: ${recDate || "—"}\n\n${t.deleteWarn}`);
    if (!ok) return;

    setDeletingId(String(id));
    try {
      await deleteReportById(id);
      setOpenId((prev) => (String(prev) === String(id) ? null : prev));
      await fetchData();
      alert(t.deleted);
    } catch (e) {
      console.error(e);
      alert(String(e?.message || e));
    } finally {
      setDeletingId(null);
    }
  };

  const pageStyle = useMemo(
    () => ({
      ...shell,
      direction: isRTL ? "rtl" : "ltr",
    }),
    [isRTL]
  );

  const thAlign = useMemo(() => ({ ...th, textAlign: isRTL ? "right" : "left" }), [isRTL]);
  const tdAlign = useMemo(() => ({ ...td, textAlign: isRTL ? "right" : "left" }), [isRTL]);

  const fieldAttEntries = useMemo(() => {
    const fa = openedFieldAttachments && typeof openedFieldAttachments === "object" ? openedFieldAttachments : {};
    const keys = Object.keys(fa || {}).sort();
    return keys
      .map((k) => ({ key: k, files: Array.isArray(fa[k]) ? fa[k] : asArray(fa[k]) || [] }))
      .filter((x) => x.files.length > 0);
  }, [openedFieldAttachments]);

  const getFieldAttachmentLabel = (fieldKey) => {
    const m = FIELD_ATTACHMENT_LABELS[fieldKey];
    if (!m) return fieldKey;
    return lang === "ar" ? m.ar : m.en;
  };

  return (
    <HaccpPage
      lang={lang}
      icon="📥"
      title={t.title}
      sub={t.sub}
      backTo="/haccp-iso/supplier-evaluation" backLabel={lang === "ar" ? "→ تقييم المورّدين" : "← Supplier Evaluation"}
    >
      <style>{`
        #root .ser-h1.ser-h1 { font-size: calc(21px * var(--app-fs, 1)) !important; }
        #root .ser-kv.ser-kv { font-size: calc(22px * var(--app-fs, 1)) !important; }
        #root .ser-sm.ser-sm, #root .ser-sm.ser-sm * { font-size: calc(12px * var(--app-fs, 1)) !important; }
        #root .ser-xs.ser-xs, #root .ser-xs.ser-xs * { font-size: calc(11.5px * var(--app-fs, 1)) !important; }
        #root .ser-name.ser-name { font-size: calc(14.5px * var(--app-fs, 1)) !important; }
        .ser-card:hover { border-color: #7dd3fc !important; }
        .ser-card { transition: box-shadow .15s ease, transform .15s ease; }
        .ser-card:hover { box-shadow: 0 8px 20px rgba(14,165,233,0.14) !important; }
        .ser-kpi { transition: transform .15s ease, box-shadow .15s ease; }
        .ser-kpi:hover { transform: translateY(-1px); box-shadow: 0 8px 18px rgba(2,132,199,0.12); }
        #root .ser-tab.ser-tab { font-size: calc(14.5px * var(--app-fs, 1)) !important; }
        #root .ser-ico.ser-ico { font-size: calc(19px * var(--app-fs, 1)) !important; }
        #root input:focus, #root select:focus { outline: none; border-color: #38bdf8 !important; box-shadow: 0 0 0 3px rgba(56,189,248,0.18); }
      `}</style>
      <div style={{ ...wrap, marginTop: 14 }}>
        {/* KPIs + actions (the title lives in the page header) */}
        <div style={{ ...panel, padding: 0, overflow: "hidden" }}>
          {/* view switch + actions */}
          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
              justifyContent: "space-between",
              padding: "12px 16px",
              background: "linear-gradient(90deg, #f0f9ff, #ffffff 55%, #f0fdf4)",
              borderBottom: "1px solid #e0f2fe",
            }}
          >
            <div role="tablist" style={{ display: "inline-flex", padding: 4, gap: 4, borderRadius: 14, background: "#e0f2fe", border: "1px solid #bae6fd" }}>
              {[
                { key: "results", label: "📋 " + t.viewResults, badge: stats.total },
                { key: "gaps", label: "🧩 " + t.viewGaps, badge: gapSummary.critical + gapSummary.withGaps, warn: gapSummary.critical > 0 },
              ].map((v) => {
                const on = mainView === v.key;
                return (
                  <button
                    key={v.key}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setMainView(v.key)}
                    className="ser-tab ser-tab"
                    style={{
                      border: "none",
                      borderRadius: 11,
                      padding: "8px 16px",
                      cursor: "pointer",
                      fontWeight: 950,
                      background: on ? "#ffffff" : "transparent",
                      color: on ? "#075985" : "#0c4a6e",
                      boxShadow: on ? "0 2px 8px rgba(2,132,199,0.18)" : "none",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    {v.label}
                    <span
                      className="ser-xs ser-xs"
                      style={{
                        minWidth: 22,
                        padding: "1px 7px",
                        borderRadius: 99,
                        background: v.warn ? "#fee2e2" : on ? "#e0f2fe" : "#f0f9ff",
                        color: v.warn ? "#991b1b" : "#075985",
                        fontWeight: 950,
                      }}
                    >
                      {v.badge}
                    </span>
                  </button>
                );
              })}
            </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            {!hideSectionLangToggle() && (
              <span style={{ ...btn, padding: "8px 12px", display: "inline-flex", gap: 8, cursor: "default" }}>
                <button onClick={() => setLang("en")} style={{ border: "none", background: "transparent", cursor: "pointer", fontWeight: 950, opacity: lang === "en" ? 1 : 0.5 }}>
                  {t.enBtn}
                </button>
                <span style={{ opacity: 0.35 }}>•</span>
                <button onClick={() => setLang("ar")} style={{ border: "none", background: "transparent", cursor: "pointer", fontWeight: 950, opacity: lang === "ar" ? 1 : 0.5 }}>
                  {t.arBtn}
                </button>
              </span>
            )}
            <button style={{ ...btn, padding: "9px 13px" }} onClick={printAsl} disabled={!items.length}>
              {t.asl}
            </button>
            <button style={{ ...btn, padding: "9px 13px" }} disabled={loading} onClick={fetchData}>
              {loading ? t.refreshing : t.refresh}
            </button>
          </div>
          </div>

          {mainView === "results" ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, padding: "14px 16px" }}>
              {[
                { key: "total", icon: "🏢", label: t.kpiTotal, value: stats.total, c: { bg: "#f0f9ff", fg: "#075985", border: "#bae6fd" }, onClick: () => { setTypeFilter("all"); setHalalFilter("all"); setQuery(""); } },
                { key: "avg", icon: "📈", label: t.kpiCompliance, value: stats.avg == null ? "—" : stats.avg + "%", c: pctStyle(stats.avg), bar: stats.avg },
                { key: "gaps", icon: "🧩", label: t.kpiOpenGaps, value: gapSummary.totalGaps, c: gapSummary.critical ? HALAL_STATUS_STYLE.missing : gapSummary.totalGaps ? HALAL_STATUS_STYLE.requested : HALAL_STATUS_STYLE.received, onClick: () => setMainView("gaps") },
                { key: "halal", icon: "☪", label: t.kpiHalalMissing, value: stats.halalMissing, c: stats.halalMissing ? HALAL_STATUS_STYLE.missing : HALAL_STATUS_STYLE.received, onClick: () => setHalalFilter("attention") },
                { key: "decl", icon: "✍", label: t.kpiDeclMissing, value: stats.declMissing, c: stats.declMissing ? HALAL_STATUS_STYLE.requested : HALAL_STATUS_STYLE.received, onClick: () => setDeclFilter("online") },
                {
                  key: "recv",
                  icon: "🚚",
                  label: t.kpiRecv,
                  value: recv.loading ? "…" : recv.error ? "!" : recvMatch.unevaluated.length,
                  c: recvMatch.unevaluated.length ? { bg: "#ffedd5", fg: "#9a3412", border: "#fdba74" } : HALAL_STATUS_STYLE.received,
                  onClick: () => setRightView("receiving"),
                },
              ].map((k) => (
                <button
                  key={k.key}
                  type="button"
                  onClick={k.onClick}
                  className="ser-kpi"
                  style={{
                    padding: "10px 14px",
                    borderRadius: 16,
                    border: "1px solid " + k.c.border,
                    background: `linear-gradient(160deg, #ffffff, ${k.c.bg})`,
                    color: k.c.fg,
                    cursor: k.onClick ? "pointer" : "default",
                    textAlign: "start",
                    display: "grid",
                    gridTemplateColumns: "auto minmax(0,1fr)",
                    columnGap: 12,
                    alignItems: "center",
                    minWidth: 0,
                  }}
                >
                  <span
                    className="ser-ico ser-ico"
                    style={{ gridRow: "1 / span 2", width: 40, height: 40, borderRadius: 12, display: "grid", placeItems: "center", background: k.c.bg, border: "1px solid " + k.c.border }}
                  >
                    {k.icon}
                  </span>
                  <span className="ser-kv ser-kv" style={{ fontWeight: 990, lineHeight: 1.1 }}>{k.value}</span>
                  <span className="ser-sm ser-sm" style={{ fontWeight: 900, opacity: 0.85, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={k.label}>
                    {k.label}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {mainView === "gaps" ? (
          <div style={{ marginTop: 14 }}>
            <SupplierGapDashboard
              rows={gapRows}
              lang={lang}
              loading={loading}
              onOpen={(id) => {
                setMainView("results");
                setRightView("detail");
                setOpenId(id);
              }}
            />
          </div>
        ) : null}

        {/* Body: supplier list + evaluation detail */}
        <div
          ref={bodyRef}
          style={{
            display: mainView === "gaps" ? "none" : isWide ? "grid" : "block",
            gridTemplateColumns: "minmax(440px, 540px) minmax(0, 1fr)",
            gap: 14,
            marginTop: 14,
            height: isWide ? bodyH : "auto",
          }}
        >
          <aside style={{ ...panel, padding: 12, display: "flex", flexDirection: "column", gap: 8, minHeight: 0, minWidth: 0, height: isWide ? "100%" : "auto" }}>
            <input value={query} onChange={(e) => setQuery(e.target.value)} style={{ ...input, padding: "10px 12px" }} placeholder={t.searchShortPh} title={t.keysHint} />

            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 8 }}>
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={{ ...input, padding: "8px 10px", minWidth: 0, cursor: "pointer" }} title={t.filterType}>
                <option value="all">{t.typeAll}</option>
                {Object.entries(SUPPLIER_TYPE_LABELS).map(([key, v]) => (
                  <option key={key} value={key}>
                    {lang === "ar" ? v.ar : v.en}
                  </option>
                ))}
              </select>
              <select value={halalFilter} onChange={(e) => setHalalFilter(e.target.value)} style={{ ...input, padding: "8px 10px", minWidth: 0, cursor: "pointer" }} title={t.filterHalal}>
                {["all", "attention", "missing", "requested", "received", "expired"].map((key) => (
                  <option key={key} value={key}>
                    {t.halalShort}: {key === "all" ? t.halalAll : t["halal_" + key]}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 8 }}>
              {[
                [declFilter, setDeclFilter, [["all", t.declAll], ["signed", t.declSigned], ["online", t.declOnline], ["none", t.declNone]]],
                [compFilter, setCompFilter, [["all", t.compAll], ["pass", t.compPass], ["watch", t.compWatch], ["fail", t.compFail], ["hasNo", t.compHasNo]]],
                [periodFilter, setPeriodFilter, [["all", t.periodAll], ["30", t.p30], ["90", t.p90], ["365", t.p365], ["due", t.pDue]]],
                [riskFilter, setRiskFilter, [["all", t.riskAll], ...RISK_LEVELS.slice().reverse().map((l) => [l, RISK_LABEL[l][lang]])]],
                [sortBy, setSortBy, [["updated", t.sNewest], ["oldest", t.sOldest], ["name", t.sName], ["compLow", t.sCompLow], ["compHigh", t.sCompHigh]]],
              ].map(([value, set, opts], i) => (
                <select
                  key={i}
                  value={value}
                  onChange={(e) => set(e.target.value)}
                  style={{
                    ...input,
                    padding: "8px 10px",
                    minWidth: 0,
                    cursor: "pointer",
                    borderColor: i < 4 && value !== "all" ? "#0ea5e9" : undefined,
                    background: i < 4 && value !== "all" ? "#f0f9ff" : input.background,
                  }}
                >
                  {opts.map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              ))}
            </div>

            <div className="ser-sm ser-sm" style={{ fontWeight: 900, color: "#64748b", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span>
                {t.total}: {filtered.length}
                {activeFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    style={{ border: "none", background: "transparent", color: "#0369a1", fontWeight: 900, cursor: "pointer", padding: 0, marginInlineStart: 10 }}
                  >
                    ✖ {t.clearAll} ({activeFilters})
                  </button>
                ) : null}
              </span>
              <button
                type="button"
                onClick={exportExcel}
                disabled={exporting || !filtered.length}
                style={{ ...btn, padding: "6px 12px", background: "#ecfdf5", borderColor: "#6ee7b7", color: "#065f46", opacity: exporting || !filtered.length ? 0.6 : 1 }}
              >
                {exporting ? t.exporting : `${t.exportExcel} (${filtered.length})`}
              </button>
            </div>

            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: isWide ? "auto" : "visible",
                overflowX: "hidden",
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr)",
                gap: 8,
                alignContent: "start",
                paddingInlineEnd: 4,
              }}
            >
              {filtered.length === 0 ? (
                <div style={{ fontWeight: 900, color: "#64748b", padding: 12 }}>{loading ? t.loading : t.none}</div>
              ) : (
                filtered.map((r) => {
                  const id = String(getReportObj(r)?.id ?? r?.id);
                  const p = getPayloadObj(r) || {};
                  const supplier = p?.fields?.company_name || p?.public?.submission?.fields?.company_name || "—";
                  const c = rowCounts(p);
                  const pct = compliancePct(c);
                  const pc = pctStyle(pct);
                  const supType = getSupplierType(p);
                  const typeC = getSupplierTypeBadgeColor(supType);
                  const typeLabel = supType ? getSupplierTypeLabel(supType, lang) : lang === "ar" ? "غير محدَّد" : "Unspecified";
                  const hs = halalApplies(supType) ? rowHalalStatus(r) : null;
                  const ds = rowDeclState(r);
                  const active = String(openId) === id;
                  const tot = (c?.yesCount || 0) + (c?.noCount || 0) + (c?.naCount || 0) || 1;
                  const dueDays = rowDueDays(r);
                  const risk = rowRisk(r);
                  const ellipsis = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
                  return (
                    <button
                      key={id}
                      type="button"
                      className="ser-card"
                      data-card-id={id}
                      onClick={() => {
                        setOpenId(id);
                        setRightView("detail");
                      }}
                      style={{
                        width: "100%",
                        minWidth: 0,
                        textAlign: "start",
                        padding: "12px 14px",
                        borderRadius: 12,
                        cursor: "pointer",
                        background: active ? "#eff8ff" : "#fff",
                        border: active ? "2px solid #0ea5e9" : "1px solid rgba(15,23,42,0.12)",
                        borderInlineStart: "5px solid " + (active ? "#0ea5e9" : typeC.border),
                        boxShadow: active ? "0 6px 16px rgba(14,165,233,0.16)" : "none",
                        display: "grid",
                        gridTemplateColumns: "minmax(0, 1fr) auto",
                        columnGap: 14,
                        rowGap: 6,
                        alignItems: "center",
                      }}
                    >
                      <div
                        className="ser-name ser-name"
                        style={{ minWidth: 0, fontWeight: 980, color: "#0f172a", lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
                        title={supplier}
                      >
                        {supplier}
                      </div>
                      <span
                        style={{
                          gridRow: "1 / span 2",
                          gridColumn: 2,
                          minWidth: 84,
                          minHeight: 58,
                          padding: "6px 10px",
                          whiteSpace: "nowrap",
                          borderRadius: 12,
                          display: "grid",
                          placeItems: "center",
                          background: pc.bg,
                          color: pc.fg,
                          border: "1px solid " + pc.border,
                          fontWeight: 990,
                        }}
                      >
                        <span style={{ display: "grid", placeItems: "center", lineHeight: 1.1 }}>
                          <span>{pct == null ? "—" : pct + "%"}</span>
                          <span className="ser-xs ser-xs" style={{ fontWeight: 800, opacity: 0.8 }}>{t.compliance}</span>
                        </span>
                      </span>
                      <div className="ser-sm ser-sm" style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0, color: "#64748b", fontWeight: 800 }}>
                        <span style={{ ...ellipsis, color: typeC.fg, fontWeight: 900 }} title={typeLabel}>
                          {typeLabel}
                        </span>
                        <span style={{ flexShrink: 0 }}>📅 {getRecordDate(r) || "—"}</span>
                      </div>
                      <div style={{ gridColumn: "1 / -1", display: "flex", height: 5, borderRadius: 99, overflow: "hidden", background: "#e2e8f0" }}>
                        <span style={{ width: ((c?.yesCount || 0) * 100) / tot + "%", background: "#22c55e" }} />
                        <span style={{ width: ((c?.noCount || 0) * 100) / tot + "%", background: "#ef4444" }} />
                        <span style={{ width: ((c?.naCount || 0) * 100) / tot + "%", background: "#94a3b8" }} />
                      </div>
                      <div className="ser-xs ser-xs" style={{ gridColumn: "1 / -1", display: "flex", gap: 6, flexWrap: "wrap", minWidth: 0 }}>
                        {hs ? <span style={chip(HALAL_STATUS_STYLE[hs], { maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis" })}>{t.halalShort}: {t["halal_" + hs]}</span> : null}
                        <span style={chip(DECL_STYLE[ds], { maxWidth: "100%" })}>{ds === "signed" ? t.declShortOk : ds === "online" ? t.declShortOnline : t.declShortNo}</span>
                        {c?.noCount > 0 ? <span style={chip(HALAL_STATUS_STYLE.missing)}>✖ {c.noCount} {t.noAnswers}</span> : null}
                        <span style={chip(RISK_STYLE[risk.level])}>⚖ {RISK_LABEL[risk.level][lang]}</span>
                        {dueDays != null && dueDays < 0 ? <span style={chip(HALAL_STATUS_STYLE.missing)}>🔁 {t.reevalOverdue}</span> : null}
                        {dueDays != null && dueDays >= 0 && dueDays <= 30 ? (
                          <span style={chip(HALAL_STATUS_STYLE.expired)}>
                            🔁 {t.reevalDue} · {t.dueIn} {dueDays} {t.days}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

        {/* Evaluation detail — side panel on wide screens, full-screen sheet on small ones */}
        {rightView === "receiving" ? (
          <div
            style={
              isWide
                ? { minHeight: 0, height: "100%" }
                : { position: "fixed", inset: 0, zIndex: 9999, background: "rgba(2,6,23,0.62)", padding: 10, direction: isRTL ? "rtl" : "ltr" }
            }
          >
            <div style={{ height: "100%", display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="button" style={{ ...btn, padding: "6px 12px" }} onClick={() => setRightView("detail")}>
                  {t.close}
                </button>
              </div>
              <div style={{ flex: 1, minHeight: 0 }}>
                <SupplierReceivingPanel
                  lang={lang}
                  match={recvMatch}
                  evaluated={evaluatedList}
                  cfg={recvCfg}
                  onSaveCfg={saveRecvCfg}
                  loading={recv.loading}
                  error={recv.error}
                  btn={btn}
                  input={input}
                  panel={panel}
                />
              </div>
            </div>
          </div>
        ) : opened ? (
          <div
            role={isWide ? undefined : "dialog"}
            aria-modal={isWide ? undefined : "true"}
            style={
              isWide
                ? { ...panel, padding: 0, minHeight: 0, height: "100%", overflowY: "auto", direction: isRTL ? "rtl" : "ltr" }
                : { position: "fixed", inset: 0, background: "rgba(2,6,23,0.62)", overflowY: "auto", zIndex: 9999, direction: isRTL ? "rtl" : "ltr" }
            }
            onClick={isWide ? undefined : () => setOpenId(null)}
          >
            <div
              style={{
                width: "100%",
                minHeight: isWide ? "auto" : "100vh",
                background: "linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)",
                padding: isWide ? "0 20px 32px" : "0 16px 40px",
                boxSizing: "border-box",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Sticky header: supplier, status chips, actions, tabs */}
              {(() => {
                const st = getSupplierType(openedPayload);
                const typeC = getSupplierTypeBadgeColor(st);
                const typeLabel = st ? getSupplierTypeLabel(st, lang) : lang === "ar" ? "غير محدَّد" : "Unspecified";
                const pct = compliancePct(openedCounts);
                const hs = halalApplies(st) ? halalStatus(openedPayload, openedHalalFiles, getSubmittedAtIso(opened)) : null;
                const ds = declState(openedDeclaration);
                const docsCount =
                  (openedAttachments?.length || 0) +
                  Object.values(openedFieldAttachments || {}).reduce((a, v) => a + (Array.isArray(v) ? v.length : 0), 0);
                const isDeletingOpened = String(deletingId) === String(getReportObj(opened)?.id ?? opened?.id);
                const small = { ...btn, padding: "8px 12px", fontSize: 13 };
                const tabs = [
                  ["overview", "🏢 " + t.tabOverview],
                  ["questions", "❓ " + t.tabQuestions + " (" + (openedCounts.total ?? openedAnswerPairs.length) + ")"],
                  ["docs", "📎 " + t.tabDocs + " (" + docsCount + ")"],
                  ["notes", "📝 " + t.tabNotes + (openedPayload?.notes ? " •" : "")],
                  ["history", "🕓 " + t.tabHistory],
                ];
                return (
                  <div
                    style={{
                      position: "sticky",
                      top: 0,
                      zIndex: 5,
                      background: "rgba(255,255,255,0.97)",
                      backdropFilter: "blur(6px)",
                      borderBottom: "1px solid rgba(15,23,42,0.10)",
                      margin: isWide ? "0 -20px" : "0 -16px",
                      padding: isWide ? "16px 20px 0" : "14px 16px 0",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                      <div style={{ minWidth: 0 }}>
                        <div className="ser-h1 ser-h1" style={{ fontWeight: 990, color: "#071b2d" }}>{openedFields.company_name || (lang === "ar" ? "مورد" : "Supplier")}</div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                          <span style={chip(typeC)}>{typeLabel}</span>
                          <span style={chip(pctStyle(pct))}>
                            {t.compliance}: {pct == null ? "—" : pct + "%"}
                          </span>
                          <span style={chip({ bg: "#f8fafc", fg: "#334155", border: "#cbd5e1" })}>
                            ✔ {openedCounts.yesCount} · ✖ {openedCounts.noCount} · — {openedCounts.naCount}
                          </span>
                          {hs ? <span style={chip(HALAL_STATUS_STYLE[hs])}>{t.filterHalal}: {t["halal_" + hs]}</span> : null}
                          <span style={chip(DECL_STYLE[ds])}>{ds === "signed" ? t.declShortOk : ds === "online" ? t.declShortOnline : t.declShortNo}</span>
                        </div>
                        <div style={{ marginTop: 6, color: "#64748b", fontWeight: 800, fontSize: 12.5 }}>
                          {t.recordDate}: <b>{getRecordDate(opened) || "—"}</b> · {t.submittedAt}:{" "}
                          <b>{fmtDateTime(getSubmittedAtIso(opened) || openedPayload?.meta?.savedAt || openedPayload?.public?.submission?.savedAt)}</b> · {t.lastUpdate}:{" "}
                          <b>{fmtDateTime(getLastUpdateIso(opened))}</b>
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {!editMode ? (
                          <button style={{ ...small, background: "#fff7ed", borderColor: "#fdba74", color: "#9a3412" }} onClick={startEditMode}>
                            {t.editEvaluation}
                          </button>
                        ) : (
                          <>
                            <button
                              style={{ ...small, background: savingEdit ? "#e2e8f0" : "#16a34a", color: savingEdit ? "#94a3b8" : "#fff", borderColor: "#16a34a" }}
                              disabled={savingEdit}
                              onClick={saveEditMode}
                            >
                              {savingEdit ? t.savingEvaluation : t.saveEvaluation}
                            </button>
                            <button style={small} disabled={savingEdit} onClick={cancelEditMode}>
                              {t.cancelEdit}
                            </button>
                          </>
                        )}
                        <button
                          style={{ ...small, background: "#f0fdfa", borderColor: "#5eead4", color: "#0f766e", opacity: editMode ? 0.5 : 1 }}
                          onClick={() => setShowDocRequest(true)}
                          disabled={editMode}
                        >
                          {t.requestDocs}
                        </button>
                        <button style={{ ...small, opacity: editMode ? 0.5 : 1 }} onClick={downloadPdf} disabled={editMode}>
                          {t.downloadPdf}
                        </button>
                        {openedPayload?.public?.token ? (
                          <>
                            <button style={small} onClick={() => copyText(buildPublicUrl(openedPayload.public.token))} disabled={editMode}>
                              🔗 {t.copyLink}
                            </button>
                            <button
                              style={small}
                              onClick={() => {
                                const u = buildPublicUrl(openedPayload.public.token);
                                if (u) window.open(u, "_blank", "noopener,noreferrer");
                              }}
                              disabled={editMode}
                            >
                              ↗ {t.openLink}
                            </button>
                          </>
                        ) : null}
                        <button style={{ ...btnDanger, padding: "8px 12px", fontSize: 13 }} disabled={editMode || isDeletingOpened} onClick={() => handleDelete(opened)} data-delete-action="true">
                          {isDeletingOpened ? t.deleting : t.del}
                        </button>
                        {!isWide ? (
                          <button style={small} onClick={() => setOpenId(null)} disabled={savingEdit}>
                            {t.close}
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div role="tablist" style={{ display: "flex", gap: 2, marginTop: 12, overflowX: "auto" }}>
                      {tabs.map(([key, label]) => {
                        const on = detailTab === key;
                        return (
                          <button
                            key={key}
                            role="tab"
                            aria-selected={on}
                            type="button"
                            onClick={() => setDetailTab(key)}
                            style={{
                              padding: "10px 16px",
                              border: "none",
                              borderBottom: on ? "3px solid #0ea5e9" : "3px solid transparent",
                              background: "transparent",
                              color: on ? "#0c4a6e" : "#64748b",
                              fontWeight: on ? 980 : 850,
                              fontSize: 14,
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* ✏ Edit-mode banner + flash */}
              {editFlash ? (
                <div
                  style={{
                    marginTop: 12,
                    padding: "12px 16px",
                    borderRadius: 12,
                    background: "rgba(34,197,94,0.12)",
                    border: "1px solid rgba(34,197,94,0.34)",
                    color: "#065f46",
                    fontWeight: 900,
                    fontSize: 15,
                  }}
                >
                  {editFlash}
                </div>
              ) : null}

              {editMode ? (
                <div
                  style={{
                    marginTop: 12,
                    padding: "12px 16px",
                    borderRadius: 12,
                    background: "linear-gradient(135deg, rgba(245,158,11,0.14), rgba(239,68,68,0.10))",
                    border: "1px solid rgba(245,158,11,0.38)",
                    color: "#7c2d12",
                    fontWeight: 900,
                    fontSize: 15,
                  }}
                >
                  {t.editingBanner}
                </div>
              ) : openedPayload?.meta?.editedByAdmin ? (
                <div
                  style={{
                    marginTop: 12,
                    padding: "8px 14px",
                    borderRadius: 999,
                    background: "rgba(245,158,11,0.12)",
                    border: "1px solid rgba(245,158,11,0.38)",
                    color: "#7c2d12",
                    fontWeight: 900,
                    fontSize: 13,
                    display: "inline-block",
                  }}
                >
                  ✏ {t.editedByAdminBadge}
                  {openedPayload?.meta?.adminEditedAt ? `: ${fmtDateTime(openedPayload.meta.adminEditedAt)}` : ""}
                </div>
              ) : null}

              {detailTab === "overview" && (
              <>
              {(() => {
                const st = getSupplierType(openedPayload);
                const rk = supplierRisk(openedPayload, st, compliancePct(openedCounts));
                const next = nextEvaluationDate(getSubmittedAtIso(opened) || getRecordDate(opened), rk.months);
                const dd = daysUntil(next);
                const rs = RISK_STYLE[rk.level];
                const rcv = recvMatch.byEvaluated[String(getReportObj(opened)?.id ?? opened?.id)];
                const line = { color: "#334155", fontWeight: 800, marginTop: 4 };
                return (
                  <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 12 }}>
                    <div style={{ padding: "14px 16px", borderRadius: 14, background: rs.bg, border: "1px solid " + rs.border }}>
                      <div style={{ fontWeight: 990, color: rs.fg }}>
                        ⚖ {t.riskTitle}: {RISK_LABEL[rk.level][lang]}
                      </div>
                      <div style={line}>
                        {t.riskComputed}: {RISK_LABEL[rk.computed][lang]}
                        {rk.overridden ? ` · ${t.riskOverridden}` : ""}
                      </div>
                      {rk.reason ? (
                        <div style={line}>
                          {t.reason}: {rk.reason}
                        </div>
                      ) : null}
                      <div style={line}>
                        {t.nextEval}: <b>{next ? next.toLocaleDateString("en-GB") : "—"}</b>{" "}
                        {dd != null ? (
                          <span style={{ color: dd < 0 ? "#b91c1c" : dd <= 30 ? "#b45309" : "#166534" }}>
                            ({dd < 0 ? `${t.overdueBy} ${-dd} ${t.days}` : `${t.dueIn} ${dd} ${t.days}`})
                          </span>
                        ) : null}{" "}
                        · {t.every} {rk.months} {t.months}
                      </div>
                      <select
                        value={openedPayload?.risk?.level || ""}
                        onChange={(e) => setRiskOverride(e.target.value)}
                        disabled={editMode}
                        style={{ ...input, marginTop: 8, padding: "6px 10px", width: "auto" }}
                      >
                        <option value="">{t.riskAuto}</option>
                        {RISK_LEVELS.slice().reverse().map((l) => (
                          <option key={l} value={l}>
                            {RISK_LABEL[l][lang]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{ padding: "14px 16px", borderRadius: 14, background: "#fff7ed", border: "1px solid #fed7aa" }}>
                      <div style={{ fontWeight: 990, color: "#9a3412" }}>🚚 {t.recvTitle}</div>
                      {recv.loading ? (
                        <div style={line}>⏳</div>
                      ) : rcv ? (
                        <>
                          <div style={line}>
                            <b>{rcv.deliveries}</b> {t.recvDeliveries} · {t.recvLast}: <b>{rcv.lastDate || "—"}</b>
                          </div>
                          <div style={line}>
                            {t.recvBranches}: {rcv.branches.join(", ") || "—"}
                          </div>
                          <div className="ser-sm ser-sm" style={{ ...line, color: "#94a3b8" }}>
                            {t.recvNames}: {rcv.names.join(" · ")}
                          </div>
                        </>
                      ) : (
                        <div style={line}>{t.recvNone}</div>
                      )}
                    </div>
                  </div>
                );
              })()}
              {/* ✅ ALL submitted fields — dynamic list, nothing gets missed */}
              <div
                style={{
                  marginTop: 16,
                  padding: "18px 20px",
                  borderRadius: 14,
                  background: "linear-gradient(135deg, #eff6ff 0%, #f0f9ff 100%)",
                  border: "1px solid rgba(14,165,233,0.25)",
                }}
              >
                <div
                  style={{
                    fontWeight: 980,
                    marginBottom: 14,
                    fontSize: 18,
                    color: "#0c4a6e",
                    paddingBottom: 8,
                    borderBottom: "2px dashed rgba(14,165,233,0.30)",
                  }}
                >
                  🏢 {t.supplierDetails}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12 }}>
                  {(() => {
                    // When editing, iterate over draft keys so user can clear text (and still see the input).
                    // When viewing, iterate over fields with non-empty values only.
                    const source = editMode ? fieldsDraft : openedFields || {};
                    const allKeys = Object.keys(source).filter((k) => {
                      if (/^att_/i.test(k)) return false; // attachments shown separately
                      const v = source[k];
                      if (v === null || v === undefined) return false;
                      if (Array.isArray(v)) return false;
                      if (typeof v === "object") return false;
                      if (editMode) return true; // keep all editable keys even if empty
                      return String(v).trim().length > 0;
                    });
                    if (!allKeys.length) {
                      return (
                        <div style={{ color: "#94a3b8", fontWeight: 700, fontStyle: "italic" }}>
                          {t.notProvided}
                        </div>
                      );
                    }
                    return allKeys.map((k) => {
                      const label = getTextFieldLabel(k, lang);
                      if (editMode) {
                        const val = fieldsDraft[k] ?? "";
                        const isLong = String(val).length > 80 || /address|note|scope|list|details|declaration|copy/i.test(k);
                        return (
                          <div key={k} style={{ display: "grid", gap: 6 }}>
                            <div style={{ fontSize: 14, fontWeight: 950, color: "#64748b" }}>{label}</div>
                            {isLong ? (
                              <textarea
                                value={val}
                                onChange={(e) => setFieldsDraft((prev) => ({ ...prev, [k]: e.target.value }))}
                                disabled={savingEdit}
                                style={{
                                  ...input,
                                  minHeight: 70,
                                  fontWeight: 700,
                                  fontSize: 15,
                                  resize: "vertical",
                                  fontFamily: "inherit",
                                }}
                              />
                            ) : (
                              <input
                                value={val}
                                onChange={(e) => setFieldsDraft((prev) => ({ ...prev, [k]: e.target.value }))}
                                disabled={savingEdit}
                                style={{ ...input, fontWeight: 700, fontSize: 15 }}
                              />
                            )}
                          </div>
                        );
                      }
                      return <FieldLine key={k} label={label} value={openedFields[k]} />;
                    });
                  })()}
                </div>
              </div>

              {/* Products List */}
              {openedProductsList.length > 0 && (
                <div
                  style={{
                    marginTop: 16,
                    padding: "18px 20px",
                    borderRadius: 14,
                    background: "linear-gradient(135deg, #ecfccb 0%, #f7fee7 100%)",
                    border: "1px solid rgba(132,204,22,0.30)",
                  }}
                >
                  <div
                    style={{
                      fontWeight: 980,
                      marginBottom: 14,
                      fontSize: 18,
                      color: "#3f6212",
                      paddingBottom: 8,
                      borderBottom: "2px dashed rgba(132,204,22,0.35)",
                    }}
                  >
                    🛒 {lang === "ar" ? "المنتجات / الخدمات المراد توريدها" : "Products / Services to be Supplied"}
                  </div>
                  <div style={{ display: "grid", gap: 10 }}>
                    {openedProductsList.map((prod, idx) => (
                      <div
                        key={prod.id || idx}
                        style={{
                          padding: "12px 14px",
                          borderRadius: 12,
                          border: "1px solid rgba(15,23,42,0.12)",
                          background: "rgba(255,255,255,0.97)",
                          display: "grid",
                          gap: 8,
                        }}
                      >
                        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                          <span style={{ fontSize: 11, fontWeight: 800, color: "#64748b", minWidth: 70 }}>
                            {lang === "ar" ? `منتج ${idx + 1}` : `Product ${idx + 1}`}
                          </span>
                          <span style={{ fontWeight: 900, color: "#0f172a", fontSize: 14 }}>
                            {prod.name || <span style={{ color: "#94a3b8", fontStyle: "italic" }}>—</span>}
                          </span>
                        </div>
                        {Array.isArray(prod.files) && prod.files.length > 0 && (
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 6, borderTop: "1px dashed rgba(15,23,42,0.10)" }}>
                            {prod.files.map((f, fi) => {
                              const url = normalizeUrl(f?.url || f?.optimized_url || "");
                              const name = f?.name || `File ${fi + 1}`;
                              return url ? (
                                <div key={fi} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                  <a
                                    href={url}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{ fontSize: 12, fontWeight: 700, color: "#0369a1", textDecoration: "none" }}
                                  >
                                    📄 {name}
                                  </a>
                                  <button
                                    style={{ ...btn, padding: "3px 8px", fontSize: 11 }}
                                    onClick={() => setOpenAttachment({ name, url })}
                                  >
                                    {t.preview}
                                  </button>
                                </div>
                              ) : null;
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              </>
              )}

              {detailTab === "docs" && (
              <>
              {(() => {
                const dr = openedPayload?.docRequest;
                return (
                  <div style={{ marginTop: 16, padding: "14px 16px", borderRadius: 14, background: "#f0fdfa", border: "1px solid #99f6e4" }}>
                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                      <div style={{ fontWeight: 990, color: "#0f766e", flex: 1 }}>📤 {t.drTitle}</div>
                      <button type="button" style={{ ...btn, padding: "6px 12px", background: "#0f766e", color: "#fff", borderColor: "#0f766e" }} disabled={editMode} onClick={() => setShowDocRequest(true)}>
                        {t.requestDocs}
                      </button>
                    </div>
                    {dr?.token
                      ? (() => {
                          const url = buildPublicUrl(`/supplier-approval/docs/${dr.token}`);
                          const expired = dr.expiresAt && new Date(dr.expiresAt) < new Date();
                          const items = Array.isArray(dr.items) ? dr.items : [];
                          const got = items.filter((it) => (dr.uploads?.[it.key] || []).length).length;
                          return (
                            <>
                              <div style={{ color: "#334155", fontWeight: 800, marginTop: 6 }}>
                                <b>
                                  {got}/{items.length}
                                </b>{" "}
                                {t.drReceived} · {t.drSent} {fmtDateTime(dr.createdAt)} ·{" "}
                                {dr.revokedAt ? t.drRevoked : expired ? t.drExpired : `${t.drValid} ${fmtDateTime(dr.expiresAt)}`}
                              </div>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                                {items.map((it) => {
                                  const n = (dr.uploads?.[it.key] || []).length;
                                  return (
                                    <span key={it.key} style={chip(n ? HALAL_STATUS_STYLE.received : HALAL_STATUS_STYLE.requested)}>
                                      {n ? "✅" : "⏳"} {lang === "ar" ? it.ar || it.en : it.en}
                                    </span>
                                  );
                                })}
                              </div>
                              {!dr.revokedAt && !expired ? (
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                                  <button type="button" style={{ ...btn, padding: "6px 12px" }} onClick={() => copyText(url)}>
                                    {t.drCopy}
                                  </button>
                                  <button
                                    type="button"
                                    style={{ ...btn, padding: "6px 12px" }}
                                    onClick={() =>
                                      savePayload((p) => ({ ...p, docRequest: { ...p.docRequest, revokedAt: new Date().toISOString() } }), {
                                        action: "docRequest",
                                        detail: "closed",
                                      }).catch((e) => alert(String(e?.message || e)))
                                    }
                                  >
                                    {t.drRevoke}
                                  </button>
                                </div>
                              ) : null}
                            </>
                          );
                        })()
                      : null}
                  </div>
                );
              })()}
              {/* Declaration — always shown, editable in edit mode */}
              {(() => {
                const displayDecl = editMode ? (declarationDraft || {}) : (openedDeclaration || {});
                const isAgreed = !!displayDecl.agreed;
                const hasFile = !!(displayDecl.file && displayDecl.file.url);
                const ds = declState(displayDecl);
                const dc = DECL_STYLE[ds];
                return (
                  <div
                    style={{
                      marginTop: 16,
                      padding: "18px 20px",
                      borderRadius: 14,
                      background: dc.bg,
                      border: "1px solid " + dc.border,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 980,
                        marginBottom: 14,
                        fontSize: 18,
                        color: dc.fg,
                        paddingBottom: 8,
                        borderBottom: "2px dashed " + dc.border,
                      }}
                    >
                      {ds === "signed" ? "✅" : ds === "online" ? "⏳" : "⚠"} {t.declTitle}
                    </div>
                    {ds !== "signed" ? (
                      <div
                        className="ser-sm ser-sm"
                        style={{ marginTop: -6, marginBottom: 12, fontWeight: 800, color: "#475569", background: "rgba(255,255,255,0.7)", borderRadius: 10, padding: "8px 10px", border: "1px dashed " + dc.border }}
                      >
                        ℹ {t.declNotHalal}
                      </div>
                    ) : null}

                    {editMode ? (
                      <div style={{ display: "grid", gap: 12 }}>
                        {/* Agreed toggle */}
                        <label
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            padding: "10px 12px",
                            borderRadius: 12,
                            background: "rgba(255,255,255,0.85)",
                            border: "1px solid rgba(15,23,42,0.14)",
                            cursor: savingEdit ? "not-allowed" : "pointer",
                            fontWeight: 900,
                            color: "#0f172a",
                            fontSize: 15,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isAgreed}
                            disabled={savingEdit}
                            onChange={(e) =>
                              setDeclarationDraft((prev) => ({
                                ...(prev || {}),
                                agreed: e.target.checked,
                              }))
                            }
                            style={{ width: 18, height: 18, cursor: savingEdit ? "not-allowed" : "pointer" }}
                          />
                          ✅ {t.declAgreedToggle}
                        </label>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                          <div style={{ display: "grid", gap: 6 }}>
                            <div style={{ fontSize: 14, fontWeight: 950, color: "#64748b" }}>{t.declSignerName}</div>
                            <input
                              value={declarationDraft?.name ?? ""}
                              disabled={savingEdit}
                              onChange={(e) =>
                                setDeclarationDraft((prev) => ({ ...(prev || {}), name: e.target.value }))
                              }
                              style={{ ...input, fontWeight: 700, fontSize: 15 }}
                            />
                          </div>
                          <div style={{ display: "grid", gap: 6 }}>
                            <div style={{ fontSize: 14, fontWeight: 950, color: "#64748b" }}>{t.declSignerPosition}</div>
                            <input
                              value={declarationDraft?.position ?? ""}
                              disabled={savingEdit}
                              onChange={(e) =>
                                setDeclarationDraft((prev) => ({ ...(prev || {}), position: e.target.value }))
                              }
                              style={{ ...input, fontWeight: 700, fontSize: 15 }}
                            />
                          </div>
                          <FieldLine
                            label={t.declAgreedAt}
                            value={displayDecl.agreedAt ? fmtDateTime(displayDecl.agreedAt) : ""}
                          />
                        </div>

                        {/* File upload */}
                        <div
                          style={{
                            padding: 12,
                            borderRadius: 12,
                            background: "rgba(255,255,255,0.85)",
                            border: "1px dashed rgba(15,23,42,0.22)",
                            display: "grid",
                            gap: 10,
                          }}
                        >
                          <div style={{ fontWeight: 980, color: "#0f172a", fontSize: 15 }}>📎 {t.declAttachment}</div>

                          {hasFile ? (
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 10,
                                padding: "10px 12px",
                                borderRadius: 10,
                                background: "rgba(14,165,233,0.10)",
                                border: "1px solid rgba(14,165,233,0.35)",
                                flexWrap: "wrap",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => setOpenAttachment(displayDecl.file)}
                                style={{
                                  ...btn,
                                  padding: "6px 10px",
                                  fontSize: 13,
                                  background: "rgba(255,255,255,0.95)",
                                }}
                              >
                                📎 {displayDecl.file.name || "declaration"}
                              </button>
                              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                <label
                                  style={{
                                    ...btn,
                                    padding: "6px 10px",
                                    fontSize: 13,
                                    cursor: uploadingDecl || savingEdit ? "not-allowed" : "pointer",
                                    opacity: uploadingDecl || savingEdit ? 0.6 : 1,
                                    background: "linear-gradient(135deg, #0ea5e9, #22c55e)",
                                    color: "#fff",
                                    border: "1px solid rgba(255,255,255,0.85)",
                                  }}
                                >
                                  {uploadingDecl ? t.declUploading : t.declReplace}
                                  <input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.bmp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                                    style={{ display: "none" }}
                                    disabled={uploadingDecl || savingEdit}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = "";
                                      if (f) handleUploadDeclarationFile(f);
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  disabled={uploadingDecl || savingEdit}
                                  onClick={handleRemoveDeclarationFile}
                                  style={{ ...btnDanger, padding: "6px 10px", fontSize: 13 }}
                                 data-delete-action="true">
                                  {t.declRemove}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <label
                              style={{
                                ...btn,
                                padding: "10px 14px",
                                fontSize: 14,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 8,
                                cursor: uploadingDecl || savingEdit ? "not-allowed" : "pointer",
                                opacity: uploadingDecl || savingEdit ? 0.6 : 1,
                                background: "linear-gradient(135deg, #0ea5e9, #22c55e)",
                                color: "#fff",
                                border: "1px solid rgba(255,255,255,0.85)",
                                width: "fit-content",
                              }}
                            >
                              {uploadingDecl ? t.declUploading : t.declUpload}
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.bmp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                                style={{ display: "none" }}
                                disabled={uploadingDecl || savingEdit}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = "";
                                  if (f) handleUploadDeclarationFile(f);
                                }}
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    ) : openedDeclaration || hasFile ? (
                      <div style={{ display: "grid", gap: 10 }}>
                        <div style={{ fontSize: 16, fontWeight: 900, color: dc.fg }}>
                          {ds === "signed" ? t.declStateSigned : ds === "online" ? t.declStateOnline : t.declStateNone}
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
                          <FieldLine label={t.declSignerName} value={openedDeclaration?.name} />
                          <FieldLine label={t.declSignerPosition} value={openedDeclaration?.position} />
                          <FieldLine
                            label={t.declAgreedAt}
                            value={openedDeclaration?.agreedAt ? fmtDateTime(openedDeclaration.agreedAt) : ""}
                          />
                        </div>

                        {/* Attached signed declaration file */}
                        {openedDeclaration?.file && openedDeclaration.file.url ? (
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: 10,
                              padding: "10px 12px",
                              borderRadius: 10,
                              background: "rgba(255,255,255,0.90)",
                              border: "1px solid rgba(15,23,42,0.14)",
                              flexWrap: "wrap",
                            }}
                          >
                            <div style={{ fontWeight: 900, color: "#0f172a", fontSize: 14 }}>
                              📎 {t.declAttachment}: {openedDeclaration.file.name || "declaration"}
                            </div>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                              <button
                                style={{ ...btn, padding: "6px 10px", fontSize: 13 }}
                                onClick={() => setOpenAttachment(openedDeclaration.file)}
                              >
                                {t.declView}
                              </button>
                              <a
                                href={normalizeUrl(openedDeclaration.file.url)}
                                target="_blank"
                                rel="noreferrer"
                                style={{ textDecoration: "none" }}
                              >
                                <span style={{ ...btn, padding: "6px 10px", fontSize: 13 }}>{t.declDownload}</span>
                              </a>
                            </div>
                          </div>
                        ) : ds === "none" ? (
                          <div style={{ color: "#78350f", fontStyle: "italic", fontWeight: 800, fontSize: 14 }}>
                            {t.declNoFile}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <div style={{ fontSize: 15, fontWeight: 800, color: "#991b1b" }}>
                        ❌ {t.noDeclaration}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Halal declaration — print for the supplier, attach the signed copy + certificate */}
              <HalalDeclarationPanel
                lang={lang}
                payload={openedPayload}
                supplierType={openedSupplierType}
                fields={openedFields}
                products={openedProductsList}
                buyer={halalBuyer}
                logoUrl={halalLogo}
                submittedAt={getSubmittedAtIso(opened)}
                submissionFiles={openedHalalFiles}
                uploadFile={uploadViaServer}
                onSave={saveHalal}
                onOpenFile={setOpenAttachment}
                btn={btn}
                input={input}
              />

              {/* Attachments */}
              <div
                style={{
                  marginTop: 16,
                  padding: "18px 20px",
                  borderRadius: 14,
                  background: "linear-gradient(135deg, #fef3c7 0%, #fffbeb 100%)",
                  border: "1px solid rgba(245,158,11,0.30)",
                }}
              >
                <div
                  style={{
                    fontWeight: 980,
                    marginBottom: 14,
                    fontSize: 18,
                    color: "#78350f",
                    paddingBottom: 8,
                    borderBottom: "2px dashed rgba(245,158,11,0.35)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <span>📎 {t.attachments}</span>
                  {editMode && (
                    <label style={{
                      padding: "7px 14px",
                      borderRadius: 999,
                      cursor: uploadingAtt ? "wait" : "pointer",
                      background: uploadingAtt ? "#fde68a" : "linear-gradient(135deg, #f59e0b, #d97706)",
                      color: "#fff",
                      fontSize: 12,
                      fontWeight: 900,
                      border: "none",
                      boxShadow: "0 4px 12px rgba(217,119,6,0.30)",
                      opacity: uploadingAtt ? 0.7 : 1,
                    }}>
                      {uploadingAtt
                        ? (lang === "ar" ? "⏳ جارٍ الرفع…" : "⏳ Uploading…")
                        : (lang === "ar" ? "➕ إضافة مرفق عام" : "➕ Add general attachment")}
                      <input
                        type="file"
                        multiple
                        accept="image/*,application/pdf"
                        disabled={uploadingAtt}
                        onChange={(e) => { handleAddGeneralAttachments(Array.from(e.target.files || [])); e.target.value = ""; }}
                        style={{ display: "none" }}
                      />
                    </label>
                  )}
                </div>

                {(() => {
                  // Source switches based on editMode
                  const generalSource = editMode ? (attachmentsDraft || []) : openedAttachments;
                  const fieldSource = editMode ? (fieldAttachmentsDraft || {}) : openedFieldAttachments;
                  const fieldEntries = editMode
                    ? Object.keys(fieldSource).map((k) => ({ key: k, files: Array.isArray(fieldSource[k]) ? fieldSource[k] : [] }))
                    : fieldAttEntries;
                  const empty = (!generalSource || generalSource.length === 0)
                    && (!fieldEntries || fieldEntries.every((g) => !g.files || g.files.length === 0));

                  if (empty && !editMode) {
                    return <div style={{ color: "#78350f", fontWeight: 800, fontSize: 14 }}>{t.noAttachments}</div>;
                  }
                  return (
                    <div style={{ display: "grid", gap: 14 }}>
                      {/* General attachments */}
                      {(generalSource && generalSource.length > 0) || editMode ? (
                        <div style={{ display: "grid", gap: 10 }}>
                          <div style={{ fontWeight: 950, color: "#0f172a" }}>{t.attachmentsGeneral}</div>
                          {(generalSource || []).length === 0 ? (
                            <div style={{ color: "#64748b", fontSize: 13, fontStyle: "italic", padding: 8 }}>
                              {lang === "ar" ? "لا توجد مرفقات عامة — اضغط على زر الإضافة أعلاه" : "No general attachments — click the add button above"}
                            </div>
                          ) : (
                            (generalSource || []).map((f, i) => {
                              const url = normalizeUrl(f?.url || f?.optimized_url || f?.secure_url || "");
                              const name = f?.name || f?.filename || `File ${i + 1}`;
                              return (
                                <div key={`g-${url}-${i}`} style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  gap: 10,
                                  alignItems: "center",
                                  padding: 12,
                                  borderRadius: 14,
                                  border: "1px solid rgba(15,23,42,0.12)",
                                  background: "rgba(255,255,255,0.96)",
                                  color: "#0f172a",
                                  fontWeight: 900,
                                  textAlign: isRTL ? "right" : "left",
                                }}>
                                  <button
                                    type="button"
                                    onClick={() => setOpenAttachment({ ...f, url, name })}
                                    style={{
                                      flex: 1,
                                      display: "flex",
                                      justifyContent: "space-between",
                                      gap: 10,
                                      alignItems: "center",
                                      background: "transparent",
                                      border: "none",
                                      cursor: "pointer",
                                      color: "inherit",
                                      fontWeight: 900,
                                      textAlign: "inherit",
                                      padding: 0,
                                    }}
                                  >
                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>📎 {name}</span>
                                    <span style={{ color: "#64748b", fontWeight: 850, fontSize: 12 }}>{t.preview}</span>
                                  </button>
                                  {editMode && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveGeneralAttachment(i)}
                                      title={lang === "ar" ? "حذف" : "Remove"}
                                      style={{
                                        marginInlineStart: 8,
                                        padding: "4px 10px",
                                        borderRadius: 999,
                                        background: "#fee2e2",
                                        color: "#991b1b",
                                        border: "1px solid #fecaca",
                                        fontWeight: 900,
                                        fontSize: 12,
                                        cursor: "pointer",
                                      }}
                                    >✕</button>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      ) : null}

                      {/* Field attachments */}
                      {(fieldEntries.length > 0) || editMode ? (
                        <div style={{ display: "grid", gap: 12 }}>
                          <div style={{ fontWeight: 950, color: "#0f172a" }}>{t.attachmentsByField}</div>

                          {fieldEntries.map((grp) => (
                            <div
                              key={grp.key}
                              style={{
                                border: "1px solid rgba(15,23,42,0.12)",
                                borderRadius: 14,
                                background: "rgba(248,250,252,0.85)",
                                padding: 12,
                              }}
                            >
                              <div style={{ fontWeight: 980, color: "#0f172a", marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                                <span>
                                  • {getFieldAttachmentLabel(grp.key)}
                                  <span style={{ color: "#64748b", fontWeight: 850, fontSize: 12 }}> ({grp.key})</span>
                                </span>
                                {editMode && (
                                  <label style={{
                                    padding: "5px 12px",
                                    borderRadius: 999,
                                    cursor: uploadingAtt ? "wait" : "pointer",
                                    background: uploadingAtt ? "#e5e7eb" : "#dbeafe",
                                    color: "#1e40af",
                                    fontSize: 11,
                                    fontWeight: 900,
                                    border: "1px solid #bfdbfe",
                                    opacity: uploadingAtt ? 0.7 : 1,
                                  }}>
                                    {lang === "ar" ? "➕ إضافة" : "➕ Add"}
                                    <input
                                      type="file"
                                      multiple
                                      accept="image/*,application/pdf"
                                      disabled={uploadingAtt}
                                      onChange={(e) => { handleAddFieldAttachments(grp.key, Array.from(e.target.files || [])); e.target.value = ""; }}
                                      style={{ display: "none" }}
                                    />
                                  </label>
                                )}
                              </div>

                              <div style={{ display: "grid", gap: 10 }}>
                                {grp.files.length === 0 ? (
                                  <div style={{ color: "#64748b", fontSize: 12, fontStyle: "italic", padding: 6 }}>
                                    {lang === "ar" ? "لا توجد ملفات لهذا الحقل" : "No files for this field"}
                                  </div>
                                ) : grp.files.map((f, i) => {
                                  const url = normalizeUrl(f?.url || f?.optimized_url || f?.secure_url || "");
                                  const name = f?.name || f?.filename || `File ${i + 1}`;
                                  return (
                                    <div key={`f-${grp.key}-${url}-${i}`} style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      gap: 10,
                                      alignItems: "center",
                                      padding: 12,
                                      borderRadius: 14,
                                      border: "1px solid rgba(15,23,42,0.12)",
                                      background: "rgba(255,255,255,0.96)",
                                      color: "#0f172a",
                                      fontWeight: 900,
                                      textAlign: isRTL ? "right" : "left",
                                    }}>
                                      <button
                                        type="button"
                                        onClick={() => setOpenAttachment({ ...f, url, name })}
                                        style={{
                                          flex: 1,
                                          display: "flex",
                                          justifyContent: "space-between",
                                          gap: 10,
                                          alignItems: "center",
                                          background: "transparent",
                                          border: "none",
                                          cursor: "pointer",
                                          color: "inherit",
                                          fontWeight: 900,
                                          textAlign: "inherit",
                                          padding: 0,
                                        }}
                                      >
                                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>📎 {name}</span>
                                        <span style={{ color: "#64748b", fontWeight: 850, fontSize: 12 }}>{t.preview}</span>
                                      </button>
                                      {editMode && (
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveFieldAttachment(grp.key, i)}
                                          title={lang === "ar" ? "حذف" : "Remove"}
                                          style={{
                                            marginInlineStart: 8,
                                            padding: "4px 10px",
                                            borderRadius: 999,
                                            background: "#fee2e2",
                                            color: "#991b1b",
                                            border: "1px solid #fecaca",
                                            fontWeight: 900,
                                            fontSize: 12,
                                            cursor: "pointer",
                                          }}
                                        >✕</button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })()}
              </div>

              </>
              )}

              {/* YES/NO questions */}
              {detailTab === "questions" && (
              <div
                style={{
                  marginTop: 16,
                  padding: "18px 20px",
                  borderRadius: 14,
                  background: "linear-gradient(135deg, #f5f3ff 0%, #faf5ff 100%)",
                  border: "1px solid rgba(139,92,246,0.25)",
                }}
              >
                <div
                  style={{
                    fontWeight: 980,
                    marginBottom: 14,
                    fontSize: 18,
                    color: "#581c87",
                    paddingBottom: 8,
                    borderBottom: "2px dashed rgba(139,92,246,0.30)",
                  }}
                >
                  ❓ {t.qList}
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
                  {[
                    ["all", t.qFilterAll, openedAnswerPairs.length],
                    ["no", "✖ " + t.qFilterNo, openedCounts.noCount],
                    ["na", "— " + t.qFilterNa, openedCounts.naCount],
                    ["yes", "✔ " + t.qFilterYes, openedCounts.yesCount],
                  ].map(([k, label, n]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setQFilter(k)}
                      style={{
                        ...btn,
                        padding: "6px 12px",
                        background: qFilter === k ? "#ede9fe" : "#fff",
                        borderColor: qFilter === k ? "#8b5cf6" : "rgba(15,23,42,0.16)",
                        color: qFilter === k ? "#5b21b6" : "#475569",
                      }}
                    >
                      {label} ({n ?? 0})
                    </button>
                  ))}
                  <input
                    value={qSearch}
                    onChange={(e) => setQSearch(e.target.value)}
                    placeholder={t.qSearchPh}
                    style={{ ...input, padding: "7px 10px", flex: "1 1 200px", minWidth: 160 }}
                  />
                </div>

                <div style={{ display: "grid", gap: 10 }}>
                  {visibleAnswerPairs.length === 0 ? <div style={{ ...muted, padding: 10 }}>{t.qNone}</div> : null}
                  {visibleAnswerPairs.map((x) => {
                    const currentV = editMode
                      ? (Object.prototype.hasOwnProperty.call(answersDraft, x.key)
                          ? answersDraft[x.key]
                          : x.v)
                      : x.v;

                    const pickAns = (v) =>
                      setAnswersDraft((prev) => ({ ...prev, [x.key]: v }));

                    const ansOptStyle = (v) => {
                      const selected = currentV === v
                        || (v === null && (currentV === null || typeof currentV === "undefined"));
                      const palette =
                        v === true
                          ? { bgOn: "rgba(34,197,94,0.20)", fgOn: "#14532d", brOn: "rgba(34,197,94,0.50)" }
                          : v === false
                          ? { bgOn: "rgba(239,68,68,0.18)", fgOn: "#7f1d1d", brOn: "rgba(239,68,68,0.50)" }
                          : { bgOn: "rgba(148,163,184,0.25)", fgOn: "#334155", brOn: "rgba(148,163,184,0.55)" };
                      return {
                        ...btn,
                        padding: "7px 14px",
                        fontSize: 13,
                        fontWeight: 950,
                        background: selected ? palette.bgOn : "rgba(255,255,255,0.95)",
                        color: selected ? palette.fgOn : "#64748b",
                        borderColor: selected ? palette.brOn : "rgba(15,23,42,0.14)",
                      };
                    };

                    return (
                      <div
                        key={x.key}
                        style={{
                          border: "1px solid rgba(139,92,246,0.18)",
                          borderRadius: 12,
                          padding: 14,
                          background: "rgba(255,255,255,0.85)",
                        }}
                      >
                        <div style={{ whiteSpace: "pre-wrap", fontWeight: 950, color: "#0f172a", lineHeight: 1.6, fontSize: 16 }}>{x.q}</div>
                        <div style={{ marginTop: 10, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                          <span style={{ fontWeight: 980, fontSize: 15 }}>{t.answer}:</span>

                          {editMode ? (
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button type="button" disabled={savingEdit} onClick={() => pickAns(true)} style={ansOptStyle(true)}>
                                ✔ {t.ansYes}
                              </button>
                              <button type="button" disabled={savingEdit} onClick={() => pickAns(false)} style={ansOptStyle(false)}>
                                ✖ {t.ansNo}
                              </button>
                              <button type="button" disabled={savingEdit} onClick={() => pickAns(null)} style={ansOptStyle(null)}>
                                — {t.ansNa}
                              </button>
                            </div>
                          ) : (
                            <span
                              style={{
                                padding: "7px 12px",
                                borderRadius: 999,
                                fontWeight: 980,
                                fontSize: 14,
                                border: "1px solid rgba(15,23,42,0.14)",
                                background: x.v === true ? "rgba(34,197,94,0.14)" : x.v === false ? "rgba(239,68,68,0.12)" : "rgba(148,163,184,0.16)",
                                color: x.v === true ? "#14532d" : x.v === false ? "#7f1d1d" : "#334155",
                              }}
                            >
                              {answerLabel(x.v, lang)}
                            </span>
                          )}

                          <span style={muted}>({x.key})</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              )}

                {/* ✏ Internal Notes — inline Edit/Save */}
                {detailTab === "notes" && (
                <div
                  style={{
                    marginTop: 16,
                    padding: "16px 18px",
                    borderRadius: 14,
                    background: "linear-gradient(135deg, #f1f5f9 0%, #f8fafc 100%)",
                    border: "1px solid rgba(100,116,139,0.25)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 10,
                      flexWrap: "wrap",
                      marginBottom: 12,
                      paddingBottom: 8,
                      borderBottom: "2px dashed rgba(100,116,139,0.25)",
                    }}
                  >
                    <div style={{ fontWeight: 980, fontSize: 17, color: "#334155" }}>
                      📝 {t.internalNotes}
                      {openedPayload?.meta?.notesUpdatedAt ? (
                        <span style={{ marginInlineStart: 10, fontSize: 12, color: "#64748b", fontWeight: 700 }}>
                          ({t.lastEdited}: {fmtDateTime(openedPayload.meta.notesUpdatedAt)})
                        </span>
                      ) : null}
                    </div>

                    {!editingNotes ? (
                      <button
                        type="button"
                        style={{
                          ...btn,
                          padding: "8px 14px",
                          fontSize: 13,
                          background: "linear-gradient(135deg, rgba(14,165,233,0.15), rgba(139,92,246,0.12))",
                          border: "1px solid rgba(14,165,233,0.35)",
                          color: "#0c4a6e",
                          opacity: editMode ? 0.5 : 1,
                          cursor: editMode ? "not-allowed" : "pointer",
                        }}
                        onClick={startEditNotes}
                        disabled={editMode}
                        title={editMode ? t.editingBanner : ""}
                      >
                        {openedPayload?.notes ? t.editNotes : t.addNotes}
                      </button>
                    ) : (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          disabled={savingNotes}
                          onClick={saveNotes}
                          style={{
                            ...btn,
                            padding: "8px 14px",
                            fontSize: 13,
                            background: savingNotes
                              ? "#e2e8f0"
                              : "linear-gradient(135deg, #22c55e, #16a34a)",
                            color: savingNotes ? "#94a3b8" : "#fff",
                            border: savingNotes
                              ? "1px solid rgba(15,23,42,0.16)"
                              : "1px solid rgba(34,197,94,0.45)",
                            cursor: savingNotes ? "not-allowed" : "pointer",
                            opacity: savingNotes ? 0.7 : 1,
                          }}
                        >
                          {savingNotes ? t.savingNotes : t.saveNotes}
                        </button>
                        <button
                          type="button"
                          disabled={savingNotes}
                          onClick={cancelEditNotes}
                          style={{ ...btn, padding: "8px 14px", fontSize: 13 }}
                        >
                          {t.cancelEdit}
                        </button>
                      </div>
                    )}
                  </div>

                  {notesFlash ? (
                    <div
                      style={{
                        padding: "8px 12px",
                        borderRadius: 10,
                        background: "rgba(34,197,94,0.10)",
                        border: "1px solid rgba(34,197,94,0.30)",
                        color: "#065f46",
                        fontWeight: 900,
                        fontSize: 14,
                        marginBottom: 10,
                      }}
                    >
                      {notesFlash}
                    </div>
                  ) : null}

                  {editingNotes ? (
                    <textarea
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder={t.notesPlaceholder}
                      disabled={savingNotes}
                      style={{
                        width: "100%",
                        minHeight: 140,
                        padding: "12px 14px",
                        borderRadius: 10,
                        border: "1px solid rgba(14,165,233,0.45)",
                        background: "#fff",
                        fontFamily: "inherit",
                        fontSize: 15,
                        fontWeight: 700,
                        lineHeight: 1.7,
                        color: "#0f172a",
                        outline: "none",
                        resize: "vertical",
                        boxSizing: "border-box",
                        boxShadow: "0 0 0 4px rgba(14,165,233,0.10)",
                      }}
                    />
                  ) : openedPayload?.notes ? (
                    <div
                      style={{
                        whiteSpace: "pre-wrap",
                        borderRadius: 10,
                        padding: 12,
                        background: "rgba(255,255,255,0.85)",
                        fontWeight: 800,
                        color: "#0f172a",
                        lineHeight: 1.7,
                        fontSize: 15,
                      }}
                    >
                      {openedPayload.notes}
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: "14px",
                        borderRadius: 10,
                        background: "rgba(255,255,255,0.5)",
                        border: "1px dashed rgba(100,116,139,0.30)",
                        color: "#94a3b8",
                        fontWeight: 700,
                        fontStyle: "italic",
                        textAlign: "center",
                        fontSize: 14,
                      }}
                    >
                      {t.noNotes}
                    </div>
                  )}
                </div>
                )}

              {detailTab === "history" && (
                <SupplierHistory lang={lang} reportId={String(getReportObj(opened)?.id ?? opened?.id)} payload={openedPayload} />
              )}
            </div>
          </div>
        ) : isWide ? (
          <section style={{ ...panel, height: "100%", display: "grid", placeItems: "center", color: "#64748b", fontWeight: 900, textAlign: "center" }}>
            <div>
              <div style={{ fontSize: 44, marginBottom: 8 }}>📋</div>
              {t.pickSupplier}
            </div>
          </section>
        ) : null}
        </div>

        {showDocRequest && opened ? (
          <SupplierDocRequest
            lang={lang}
            payload={openedPayload}
            supplierType={openedSupplierType}
            declarationState={declState(openedDeclaration)}
            halalStatusValue={halalStatus(openedPayload, openedHalalFiles, getSubmittedAtIso(opened))}
            buyer={halalBuyer}
            logoUrl={halalLogo}
            fields={openedFields}
            products={openedProductsList}
            userName={currentUserName}
            onSaveRequest={(dr) =>
              savePayload((p) => ({ ...p, docRequest: dr }), { action: "docRequest", detail: dr.items.map((x) => x.en).join(", ") })
            }
            onEmailSent={(info) =>
              savePayload((p) => p, {
                action: "email",
                detail: `Missing documents → ${[].concat(info?.to || info?.recipients || []).join(", ")}`,
              }).catch(() => {})
            }
            onClose={() => setShowDocRequest(false)}
            btn={btn}
            input={input}
          />
        ) : null}

        {/* attachment popup */}
        {openAttachment ? <AttachmentModal file={openAttachment} onClose={() => setOpenAttachment(null)} t={t} /> : null}

        <div style={{ marginTop: 18, fontSize: 12, color: "#64748b", fontWeight: 800, textAlign: "center", opacity: 0.95 }}>
          © Al Mawashi — Supplier Evaluation Results
        </div>
      </div>
    </HaccpPage>
  );
}