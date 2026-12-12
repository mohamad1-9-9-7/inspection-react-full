// src/pages/haccp and iso/HalalAssurance/ihcChecklist.js
// The certification body's document list ("06_ IHC List of Documents for Halal
// Certification") mapped onto where each item already lives in the app.
//
//   src: "system"   — kept as live records in the app (open and export)
//   src: "manual"   — written in the Halal Manual / controlled documents
//   src: "external" — a certificate or report issued by someone else: collect it
//                     and attach it to the page the link opens
//
// `to` is an app route; several items may point to the same page.
// `upload: "lab"` — no other page holds it: the file is uploaded on this tab
// (LabReportsPanel), and the row's button scrolls to that panel.

const R = (en, ar) => ({ en, ar });

export const IHC_SOURCE = "IHC — List of Documents for Halal Certification (06)";

export const IHC_DOCS = [
  { n: 1, src: "manual", title: R("Halal Policy", "سياسة الحلال"),
    where: R("Food Safety & Halal Policy FS-QM/ANX-01 + manual §4", "سياسة سلامة الغذاء والحلال FS-QM/ANX-01 + الدليل §4"),
    to: "/haccp-iso/food-safety-policy" },
  { n: 2, src: "manual", title: R("Halal Objectives", "أهداف الحلال"),
    where: R("Manual §5 + Objectives register (measured progress)", "الدليل §5 + سجل الأهداف (متابعة القياس)"),
    to: "/haccp-iso/objectives/view" },
  { n: 3, src: "external", title: R("Halal certificates / declarations of raw materials", "شهادات أو إقرارات الحلال للمواد الخام"),
    where: R("Supplier evaluation — documents + halal declarations per supplier", "تقييم الموردين — المستندات وإقرارات الحلال لكل مورد"),
    to: "/haccp-iso/supplier-evaluation" },
  { n: 4, src: "manual", title: R("Supplier selection & approval procedure for halal", "إجراء اختيار واعتماد الموردين للحلال"),
    where: R("Manual §8 + Approved Supplier List", "الدليل §8 + قائمة الموردين المعتمدين"),
    to: "/haccp-iso/supplier-approval" },
  { n: 5, src: "external", title: R("Primary packaging specification / halal certificate or declaration", "مواصفة مواد التغليف الأولية / شهادة أو إقرار حلال"),
    where: R("Packaging supplier's file in Supplier evaluation", "ملف مورد التغليف في تقييم الموردين"),
    to: "/haccp-iso/supplier-evaluation" },
  { n: 6, src: "external", title: R("Halal certificate / declaration / TDS of cleaning chemicals", "شهادة أو إقرار حلال / نشرة فنية لمواد التنظيف"),
    where: R("Chemical supplier's file in Supplier evaluation", "ملف مورد المواد الكيميائية في تقييم الموردين"),
    to: "/haccp-iso/supplier-evaluation" },
  { n: 7, src: "system", title: R("Halal control points, risk assessment and plan", "نقاط التحكم بالحلال وتقييم المخاطر والخطة"),
    where: R("Risk register, Halal category (22 risks) + manual §12", "سجل المخاطر، فئة الحلال (22 خطراً) + الدليل §12"),
    to: "/haccp-iso/risk-register/view?cat=halal" },
  { n: 8, src: "external", title: R("Pest control service report", "تقرير خدمة مكافحة الآفات"),
    where: R("HSE — Pest control (contractor visit reports)", "السلامة — مكافحة الآفات (تقارير زيارات المقاول)"),
    to: "/hse/pest-control" },
  { n: 9, src: "manual", title: R("Recall & emergency preparedness procedure", "إجراء الاستدعاء والاستعداد للطوارئ"),
    where: R("Manual §18 + Emergency preparedness register", "الدليل §18 + سجل الاستعداد للطوارئ"),
    to: "/haccp-iso/emergency-preparedness/view" },
  { n: 10, src: "system", title: R("Internal audit report", "تقرير التدقيق الداخلي"),
    where: R("Halal internal audits (29-item checklist)", "التدقيقات الداخلية للحلال (29 بنداً)"),
    to: "/haccp-iso/internal-audit/view?type=halal" },
  { n: 11, src: "system", title: R("MRM procedure and minutes of meeting", "إجراء مراجعة الإدارة ومحضر الاجتماع"),
    where: R("Management review (input 11 = halal summary) + manual §19", "مراجعة الإدارة (المدخل 11 = ملخص الحلال) + الدليل §19"),
    to: "/haccp-iso/mrm/view" },
  { n: 12, src: "system", title: R("Corrective & preventive action procedure with CPAR forms", "إجراء الإجراءات التصحيحية والوقائية مع نماذج CPAR"),
    where: R("Manual §17 + CAPA tracker", "الدليل §17 + متابعة CAPA"),
    to: "/hse/capa-tracker" },
  { n: 13, src: "system", title: R("Training records on halal standard", "سجلات التدريب على معيار الحلال"),
    where: R("Training sessions + training certificates", "جلسات التدريب + شهادات التدريب"),
    to: "/training" },
  { n: 14, src: "system", title: R("Personal hygiene checklist", "قائمة فحص النظافة الشخصية"),
    where: R("Branch daily reports — personal hygiene", "التقارير اليومية للفروع — النظافة الشخصية"),
    to: "/monitor" },
  { n: 15, src: "external", title: R("Calibration certificates", "شهادات المعايرة"),
    where: R("Calibration register (external certificates attached)", "سجل المعايرة (الشهادات الخارجية مرفقة)"),
    to: "/haccp-iso/calibration/view" },
  { n: 16, src: "system", title: R("Mock recall report", "تقرير الاستدعاء الوهمي"),
    where: R("Mock recall drills", "تمارين الاستدعاء الوهمي"),
    to: "/haccp-iso/mock-recall/view" },
  { n: 17, src: "external", title: R("Occupational health certificates", "شهادات الصحة المهنية"),
    where: R("OHC — employee health cards", "الصحة المهنية — بطاقات الموظفين"),
    to: "/ohc" },
  { n: 18, src: "external", title: R("Vehicle food distribution permit", "تصريح مركبات توزيع الغذاء"),
    where: R("Licenses & contracts", "التراخيص والعقود"),
    to: "/haccp-iso/licenses-contracts/view" },
  { n: 19, src: "external", title: R("Product test report from an accredited lab", "تقرير فحص المنتج من مختبر معتمد"),
    where: R("Uploaded below — Accredited lab test reports (ISO/IEC 17025, e.g. pork DNA / species)", "يُرفع في الأسفل — تقارير الفحص من مختبر معتمد (ISO/IEC 17025، مثل DNA الخنزير / نوع اللحم)"),
    upload: "lab" },
  { n: 20, src: "external", title: R("Industrial license", "الرخصة الصناعية"),
    where: R("Licenses & contracts", "التراخيص والعقود"),
    to: "/haccp-iso/licenses-contracts/view" },
  { n: 21, src: "system", title: R("Cleaning checklist", "قائمة فحص التنظيف"),
    where: R("Branch daily reports — cleaning + HSE cleaning log", "التقارير اليومية للفروع — التنظيف + سجل التنظيف"),
    to: "/monitor" },
  { n: 22, src: "system", title: R("Store temperature & humidity record", "سجل حرارة ورطوبة المخازن"),
    where: R("Branch daily reports — cooler temperatures", "التقارير اليومية للفروع — حرارة البرادات"),
    to: "/monitor" },
  { n: 23, src: "system", title: R("Halal team & team leader job description", "فريق الحلال والوصف الوظيفي لقائده"),
    where: R("This page — Team tab (register, duties, appointment letter)", "هذه الصفحة — تبويب الفريق (السجل والمسؤوليات وكتاب التعيين)"),
    to: "/haccp-iso/halal-assurance?tab=team" },
];

