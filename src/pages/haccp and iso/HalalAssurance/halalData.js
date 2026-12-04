// src/pages/haccp and iso/HalalAssurance/halalData.js
// Seed data for the Halal Assurance (HAMS) module — EN + AR.
//
//   HALAL_TEAM_TYPE        one record holding the team, the leader's appointment
//                          and the team meetings (server is the source of truth;
//                          DEFAULT_TEAM only fills an empty record the first time)
//   HALAL_AUDIT_CHECKLIST  the 29-item halal internal audit checklist
//                          (INTERNAL AUDIT-HALAL.docx, FS-QA/INA-QCS-W/01)
//   HALAL_RISKS            the 22 halal risks (FSMS Halal Risk Assessment annex),
//                          shaped for the FSMS Risk Register (category "halal")
//
// Fixed against the source files: members are numbered in order with the leader
// first (the register read 1,4,3,2…), "TRAN EMIRATES" → TRANS, and the
// appointment date sits BEFORE the first halal audit (it was dated after it).

export const HALAL_TEAM_TYPE = "halal_assurance_team";

/* ── Team ──────────────────────────────────────────────────────────────── */
const R = (en, ar) => ({ en, ar });

export const DEFAULT_MEMBERS = [
  {
    id: "m-jaseem", leader: true, name: "Mr. Jaseem P",
    designation: R("Quality Coordinator / Halal Assurance Team Leader", "منسق الجودة / قائد فريق ضمان الحلال"),
    qualification: R("Master's degree", "ماجستير"),
    experience: R(
      "Practising Muslim who understands halal control points of materials and processes; ISO internal auditor, HACCP, PIC; 6 years in food manufacturing.",
      "مسلم ملتزم بأحكام الشريعة ويفهم نقاط ضبط الحلال في المواد والعمليات؛ مدقق داخلي ISO، HACCP، PIC؛ 6 سنوات خبرة في تصنيع الأغذية."
    ),
    duties: R([
      "Lead the planning, establishment, implementation, monitoring and maintenance of HAMS.",
      "Coordinate the team and follow up halal actions with departments.",
      "Identify and assess halal risks and make sure control measures are in place.",
      "Monitor supplier halal documents, material approval, identification, traceability and operational controls.",
      "Prepare and maintain halal procedures, plans, registers, checklists and controlled documents.",
      "Plan and coordinate halal internal audits; report results and HAMS performance to Top Management.",
      "Coordinate corrective actions for halal non-conformities and verify them.",
      "Organise halal awareness and competency activities.",
      "Review HAMS documents when suppliers, materials, products, processes, equipment or facilities change.",
      "Escalate suspected loss of halal integrity to Top Management and coordinate containment, including holding affected product.",
    ], [
      "قيادة تخطيط النظام وإنشائه وتطبيقه ومراقبته وصيانته.",
      "تنسيق عمل الفريق ومتابعة إجراءات الحلال مع الأقسام.",
      "تحديد مخاطر الحلال وتقييمها والتأكد من وجود إجراءات الضبط.",
      "مراقبة وثائق الحلال للموردين واعتماد المواد والتمييز والتتبع والضوابط التشغيلية.",
      "إعداد إجراءات الحلال وخططه وسجلاته وقوائم الفحص والوثائق المضبوطة والمحافظة عليها.",
      "تخطيط التدقيقات الداخلية للحلال وتنسيقها ورفع النتائج وأداء النظام إلى الإدارة العليا.",
      "تنسيق الإجراءات التصحيحية لحالات عدم المطابقة والتحقق منها.",
      "تنظيم أنشطة الوعي والكفاءة في الحلال.",
      "مراجعة وثائق النظام عند تغيّر الموردين أو المواد أو المنتجات أو العمليات أو المعدات أو المرافق.",
      "تصعيد أي اشتباه بفقدان سلامة الحلال إلى الإدارة العليا وتنسيق الاحتواء بما فيه حجز المنتج المتأثر.",
    ]),
    authority: R(
      "Request records, raise halal non-conformities, recommend product/material hold and corrective action, and report directly to Top Management on HAMS matters.",
      "طلب السجلات، وإصدار حالات عدم المطابقة للحلال، والتوصية بحجز المنتج/المادة والإجراء التصحيحي، والرفع مباشرة إلى الإدارة العليا في شؤون النظام."
    ),
  },
  {
    id: "m-alifarah", name: "Mr. Ali Farah",
    designation: R("Operation Head", "رئيس العمليات"),
    qualification: R("Bachelor's degree", "بكالوريوس"),
    experience: R("10 years in the food industry and operations.", "10 سنوات خبرة في الصناعة الغذائية والعمليات."),
    duties: R([
      "Provide the resources and support operational departments need to implement HAMS.",
      "Build halal requirements into operational planning and daily work.",
      "Coordinate with the Team Leader on operational changes that may affect halal integrity.",
      "Support corrective actions and make sure operational staff follow halal controls.",
      "Review significant halal issues and support escalation to Top Management.",
    ], [
      "توفير الموارد والدعم اللازمين للأقسام التشغيلية لتطبيق النظام.",
      "إدماج متطلبات الحلال في التخطيط التشغيلي والعمل اليومي.",
      "التنسيق مع قائد الفريق في التغييرات التشغيلية التي قد تؤثر على سلامة الحلال.",
      "دعم الإجراءات التصحيحية والتأكد من التزام الموظفين بضوابط الحلال.",
      "مراجعة قضايا الحلال الجوهرية ودعم تصعيدها إلى الإدارة العليا.",
    ]),
    authority: R("Coordinate operational resources and require personnel to apply approved halal controls.", "تنسيق الموارد التشغيلية وإلزام الموظفين بتطبيق ضوابط الحلال المعتمدة."),
  },
  {
    id: "m-mohamed", name: "Mr. Mohamed",
    designation: R("Quality In-charge (Food Safety Team Leader)", "مسؤول الجودة (قائد فريق سلامة الغذاء)"),
    qualification: R("Bachelor's degree", "بكالوريوس"),
    experience: R("ISO internal auditor, HACCP, PIC; 6 years in food manufacturing.", "مدقق داخلي ISO، HACCP، PIC؛ 6 سنوات خبرة في تصنيع الأغذية."),
    duties: R([
      "Support the Team Leader in monitoring HAMS implementation and compliance.",
      "Verify incoming material documents and halal certificates with Procurement and Stores.",
      "Conduct or support halal inspections, internal audits, record reviews and verification.",
      "Monitor specifications, batch traceability, labelling and release controls relevant to halal status.",
      "Record non-conformities, investigate causes and follow up corrective actions.",
      "Keep quality and halal verification records and report deviations to the Team Leader.",
    ], [
      "دعم قائد الفريق في مراقبة تطبيق النظام والامتثال.",
      "التحقق من وثائق المواد الواردة وشهادات الحلال مع المشتريات والمستودع.",
      "إجراء تفتيشات الحلال والتدقيقات الداخلية ومراجعة السجلات والتحقق أو دعمها.",
      "مراقبة المواصفات وتتبع الدفعات والوسم وضوابط الإفراج المتعلقة بالحلال.",
      "تسجيل حالات عدم المطابقة والتحقيق في أسبابها ومتابعة الإجراءات التصحيحية.",
      "الاحتفاظ بسجلات التحقق للجودة والحلال وإبلاغ قائد الفريق بالانحرافات.",
    ]),
    authority: R("Raise quality/halal non-conformities, request corrective action and recommend withholding affected product pending verification.", "إصدار حالات عدم المطابقة للجودة/الحلال، وطلب الإجراء التصحيحي، والتوصية بحجز المنتج المتأثر حتى التحقق."),
  },
  {
    id: "m-said", name: "Mr. Said El Bacha",
    designation: R("Production In-charge", "مسؤول الإنتاج"),
    qualification: R("Bachelor's degree", "بكالوريوس"),
    experience: R("Trained in halal internal audits; 7 years in the food industry.", "مدرَّب على تدقيقات الحلال الداخلية؛ 7 سنوات خبرة في الصناعة الغذائية."),
    duties: R([
      "Make sure production, cutting, processing, marination and packing follow halal procedures and specifications.",
      "Verify production uses approved raw materials and keeps product identity and batch details.",
      "Prevent mixing, substitution or cross-contact that could compromise halal status.",
      "Make sure equipment, utensils and work areas are cleaned and inspected before use.",
      "Keep production, batch, cleaning and process monitoring records.",
      "Report suspected non-halal material, deviations or halal incidents to the Team Leader at once.",
    ], [
      "التأكد من اتباع الإنتاج والتقطيع والتصنيع والتتبيل والتعبئة لإجراءات الحلال والمواصفات.",
      "التحقق من استخدام المواد الخام المعتمدة والحفاظ على هوية المنتج وبيانات الدفعة.",
      "منع الاختلاط أو الاستبدال أو التلامس الخلطي الذي قد يمس حالة الحلال.",
      "التأكد من تنظيف المعدات والأدوات ومناطق العمل وفحصها قبل الاستخدام.",
      "الاحتفاظ بسجلات الإنتاج والدفعات والتنظيف ومراقبة العمليات.",
      "الإبلاغ الفوري لقائد الفريق عن أي مادة يُشتبه بأنها غير حلال أو انحراف أو حادثة.",
    ]),
    authority: R("Stop or suspend affected production and segregate affected product when a halal control failure is suspected; notify the Team Leader.", "إيقاف الإنتاج المتأثر أو تعليقه وفصل المنتج المتأثر عند الاشتباه بفشل ضابط حلال، وإبلاغ قائد الفريق."),
  },
  {
    id: "m-arslan", name: "Mr. Arslan Ahmed",
    designation: R("Store Supervisor", "مشرف المستودع"),
    qualification: R("Degree", "شهادة جامعية"),
    experience: R("10 years in the food industry and operations.", "10 سنوات خبرة في الصناعة الغذائية والعمليات."),
    duties: R([
      "Receive and store materials only with the required approval and halal documents.",
      "Check delivery identification, packaging condition, batch/lot details and documents.",
      "Keep approved halal materials and products clearly identified and segregated.",
      "Maintain storage conditions, stock rotation and traceability records.",
      "Prevent unauthorised substitution, mixing or use of unapproved materials.",
      "Inform the Team Leader and QA about damaged, unidentified, expired, undocumented or doubtful materials.",
    ], [
      "استلام المواد وتخزينها فقط مع الاعتماد ووثائق الحلال المطلوبة.",
      "فحص تمييز التوريد وحالة العبوات وبيانات الدفعة والوثائق المرافقة.",
      "الحفاظ على تمييز وفصل المواد والمنتجات المعتمدة حلالاً بوضوح.",
      "الحفاظ على ظروف التخزين وتدوير المخزون وسجلات التتبع.",
      "منع الاستبدال أو الاختلاط أو استخدام مواد غير معتمدة دون تفويض.",
      "إبلاغ قائد الفريق والجودة عن المواد التالفة أو غير المميزة أو المنتهية أو غير الموثقة أو المشكوك فيها.",
    ]),
    authority: R("Place questionable or undocumented stock on hold, label it and stop its issue until disposition is authorised.", "حجز المخزون المشكوك فيه أو غير الموثق ووسمه ومنع صرفه حتى اعتماد القرار."),
  },
  {
    id: "m-ali", name: "Mr. Ali",
    designation: R("Procurement", "المشتريات"),
    qualification: R("Degree", "شهادة جامعية"),
    experience: R("5 years in the food industry.", "5 سنوات خبرة في الصناعة الغذائية."),
    duties: R([
      "Buy meat, ingredients, additives and other materials only from approved suppliers against approved specifications.",
      "Obtain and keep valid halal certificates, declarations and supplier documents.",
      "Track certificate validity and report expiry, suspension or changes to the Team Leader before further buying.",
      "Inform the Team Leader before introducing a new supplier, material, ingredient, additive or source.",
      "Obtain updated specifications, country-of-origin and consignment documents where required.",
      "Keep purchasing and supplier communication records and support supplier re-evaluation.",
    ], [
      "شراء اللحوم والمكونات والإضافات وغيرها من الموردين المعتمدين فقط ووفق المواصفات المعتمدة.",
      "الحصول على شهادات الحلال السارية والإقرارات ووثائق الموردين والاحتفاظ بها.",
      "متابعة سريان الشهادات وإبلاغ قائد الفريق بأي انتهاء أو تعليق أو تغيير قبل أي شراء لاحق.",
      "إبلاغ قائد الفريق قبل إدخال مورد أو مادة أو مكوّن أو إضافة أو مصدر جديد.",
      "الحصول على المواصفات المحدّثة ووثائق بلد المنشأ والشحنة عند الطلب.",
      "الاحتفاظ بسجلات الشراء والتواصل مع الموردين ودعم إعادة تقييمهم.",
    ]),
    authority: R("Hold or suspend buying where halal approval or documents are missing, expired or under review, with QA and the Team Leader.", "إيقاف الشراء أو تعليقه عند نقص اعتماد الحلال أو وثائقه أو انتهائها أو خضوعها للمراجعة، بالتنسيق مع الجودة وقائد الفريق."),
  },
  {
    id: "m-aziz", name: "Mr. Aziz",
    designation: R("Maintenance In-charge", "مسؤول الصيانة"),
    qualification: R("Degree", "شهادة جامعية"),
    experience: R("10 years in the food industry and operations.", "10 سنوات خبرة في الصناعة الغذائية والعمليات."),
    duties: R([
      "Keep equipment, machinery, tools and infrastructure hygienic and in suitable condition.",
      "Use approved maintenance materials and lubricants where they may touch product or contact surfaces.",
      "Make sure maintenance work introduces no contamination.",
      "Coordinate cleaning and release of equipment after maintenance before production resumes.",
      "Report damage, breakdowns, unsuitable materials or facility defects that may affect halal controls.",
      "Keep preventive maintenance, breakdown and repair records for audit.",
    ], [
      "الحفاظ على نظافة المعدات والآلات والأدوات والبنية التحتية وصلاحيتها.",
      "استخدام مواد الصيانة والزيوت المعتمدة حيث قد تلامس المنتج أو الأسطح الملامسة له.",
      "التأكد من أن أعمال الصيانة لا تُدخل أي تلوث.",
      "تنسيق تنظيف المعدات والإفراج عنها بعد الصيانة قبل استئناف الإنتاج.",
      "الإبلاغ عن الأعطال أو المواد غير المناسبة أو عيوب المرافق التي قد تؤثر على ضوابط الحلال.",
      "الاحتفاظ بسجلات الصيانة الوقائية والأعطال والإصلاحات للتدقيق.",
    ]),
    authority: R("Restrict use of defective or unsuitable equipment and notify Production and QA before it returns to service.", "تقييد استخدام المعدات المعيبة أو غير المناسبة وإبلاغ الإنتاج والجودة قبل إعادتها للخدمة."),
  },
];

export const DEFAULT_APPOINTMENT = {
  // Dated BEFORE the first halal internal audit (27/10/2026) — the source letter
  // read 10.11.2026, which made the leader audit before being appointed.
  date: "2026-10-01",
  memberId: "m-jaseem",
  signedBy: "Hussam O. Sarhan",
  signedRole: R("Executive Director", "المدير التنفيذي"),
};

export const DEFAULT_TEAM = {
  members: DEFAULT_MEMBERS,
  appointment: DEFAULT_APPOINTMENT,
  meetingFrequency: R(
    "At least twice per year, and whenever changes, incidents or halal concerns arise.",
    "مرتان سنوياً على الأقل، وكلما طرأت تغييرات أو حوادث أو مخاوف تتعلق بالحلال."
  ),
  meetings: [],
};

/** The leader's duties as written in the appointment letter. */
export const APPOINTMENT_DUTIES = R([
  "Plan and set up the Halal Assurance Management System (HAMS).",
  "Report to Top Management on the effectiveness of HAMS.",
  "Coordinate and monitor the implementation of HAMS.",
  "Conduct internal audits of HAMS.",
  "Assist the Food Safety Team Leader in reviewing and updating HAMS.",
], [
  "تخطيط نظام إدارة ضمان الحلال (HAMS) وإنشاؤه.",
  "رفع التقارير إلى الإدارة العليا عن فعالية النظام.",
  "تنسيق تطبيق النظام ومراقبته.",
  "إجراء التدقيقات الداخلية للنظام.",
  "مساعدة قائد فريق سلامة الغذاء في مراجعة النظام وتحديثه.",
]);

/* ── Halal internal audit checklist (29 items) ─────────────────────────── */
export const HALAL_AUDIT_CRITERIA = "UAE.S 2055-1:2015 + Halal Manual TELT-HAMS-MN-01";

export const HALAL_AUDIT_SECTIONS = [
  { id: "1", en: "Halal procedures", ar: "إجراءات الحلال" },
  { id: "2", en: "Pre-requisites", ar: "البرامج الأساسية" },
];

export const HALAL_AUDIT_CHECKLIST = [
  { id: "1.1", sec: "1", en: "Management commitment", ar: "التزام الإدارة" },
  { id: "1.2", sec: "1", en: "Scope of halal procedures and requirements", ar: "نطاق إجراءات الحلال ومتطلباته" },
  { id: "1.3", sec: "1", en: "Halal team established with appropriate job functions", ar: "تشكيل فريق الحلال بوظائف مناسبة" },
  { id: "1.4", sec: "1", en: "Product description and intended use", ar: "وصف المنتج والاستخدام المقصود" },
  { id: "1.5", sec: "1", en: "Factory floor layout", ar: "مخطط أرضية المنشأة" },
  { id: "1.6", sec: "1", en: "Process flow chart", ar: "مخطط سير العملية" },
  { id: "1.7", sec: "1", en: "Application of halal procedures and requirements", ar: "تطبيق إجراءات الحلال ومتطلباته" },
  { id: "1.8", sec: "1", en: "Selection of halal critical control points (Halal CCPs)", ar: "تحديد نقاط التحكم الحرجة للحلال" },
  { id: "1.9", sec: "1", en: "Monitoring procedures, corrective action, validation and verification", ar: "إجراءات المراقبة والإجراء التصحيحي والمصادقة والتحقق" },
  { id: "1.10", sec: "1", en: "Documentation and record keeping", ar: "التوثيق وحفظ السجلات" },
  { id: "1.11", sec: "1", en: "Regulatory requirements on halal, health and safety addressed", ar: "تلبية المتطلبات التنظيمية للحلال والصحة والسلامة" },
  { id: "1.12", sec: "1", en: "Internal audit report", ar: "تقرير التدقيق الداخلي" },
  { id: "1.13", sec: "1", en: "Evidence of management review", ar: "دليل مراجعة الإدارة" },
  { id: "1.14", sec: "1", en: "Effective pre-requisite programmes identified", ar: "تحديد البرامج الأساسية الفعّالة" },
  { id: "1.15", sec: "1", en: "On-site observation", ar: "الملاحظة الميدانية" },
  { id: "2.1", sec: "2", en: "Premises — location, design, construction, maintenance, lighting, ventilation, product flow, waste disposal, grounds, staff facilities", ar: "المبنى — الموقع والتصميم والإنشاء والصيانة والإضاءة والتهوية وسير المنتج والتخلص من النفايات والمحيط ومرافق الموظفين" },
  { id: "2.2", sec: "2", en: "Supplier control and specification — supplier guarantee, written specification", ar: "ضبط الموردين والمواصفات — ضمان المورد والمواصفة المكتوبة" },
  { id: "2.3", sec: "2", en: "Halal status of ingredients — halal certificates or specifications for critical ingredients", ar: "حالة الحلال للمكونات — شهادات الحلال أو مواصفات المكونات الحرجة" },
  { id: "2.4", sec: "2", en: "Type of packaging material", ar: "نوع مواد التعبئة" },
  { id: "2.5", sec: "2", en: "Water — quality and records", ar: "المياه — الجودة والسجلات" },
  { id: "2.6", sec: "2", en: "Receiving, storage, distribution, vehicles — food, non-food and finished products", ar: "الاستلام والتخزين والتوزيع والمركبات — الغذائية وغير الغذائية والمنتجات النهائية" },
  { id: "2.7", sec: "2", en: "Production equipment — design, installation, maintenance, calibration records", ar: "معدات الإنتاج — التصميم والتركيب والصيانة وسجلات المعايرة" },
  { id: "2.8", sec: "2", en: "Cleaning and sanitation — programme, equipment, facilities, records", ar: "التنظيف والتعقيم — البرنامج والمعدات والمرافق والسجلات" },
  { id: "2.9", sec: "2", en: "Personnel — cleanliness, conduct, communicable diseases and injuries", ar: "الموظفون — النظافة والسلوك والأمراض المعدية والإصابات" },
  { id: "2.10", sec: "2", en: "Training — halal principles, hygiene, GMP, HACCP, technical", ar: "التدريب — مبادئ الحلال والنظافة وGMP وHACCP والتقني" },
  { id: "2.11", sec: "2", en: "Chemical control — procedure, storage, records", ar: "ضبط المواد الكيميائية — الإجراء والتخزين والسجلات" },
  { id: "2.12", sec: "2", en: "Pest control — programme and records", ar: "مكافحة الآفات — البرنامج والسجلات" },
  { id: "2.13", sec: "2", en: "Recalls — procedure and records", ar: "الاستدعاء — الإجراء والسجلات" },
  { id: "2.14", sec: "2", en: "Customer complaints", ar: "شكاوى العملاء" },
];

export function blankHalalChecklist() {
  return HALAL_AUDIT_CHECKLIST.map((q) => ({ id: q.id, result: "", comment: "" }));
}

/* ── 22 halal risks for the FSMS Risk Register ─────────────────────────── */
const AREA = {
  supply: "Supply Chain — International Suppliers",
  receiving: "Receiving & Carcass Handling",
  cold: "Cold Chain — Storage & Transport",
  transport: "Transport — Road Logistics",
  cutting: "Cutting & Processing",
  packing: "Packaging & Labeling",
  maint: "Maintenance & Engineering",
  waste: "Waste Management",
  qa: "FSMS / QA Department",
  hr: "Workforce / HR",
  halal: "Halal / ESMA",
  top: "HQ — Top Management",
};

const risk = (n, area, l, s, owner, hazard, consequence, controls, evidence) => ({
  id: `halal-r${n}`, area: AREA[area], category: "halal", likelihood: l, severity: s, owner,
  hazard, consequence, controls, evidence, source: "HAMS-RA",
});

export const HALAL_RISKS = [
  risk(1, "supply", 3, 5, "Procurement / QA / HAT Leader",
    R("Supplier or slaughterhouse not approved for the halal scheme; approval not checked before purchase", "مورد أو مسلخ غير معتمد ضمن نظام الحلال؛ عدم التحقق من الاعتماد قبل الشراء"),
    R("Non-compliant meat enters the facility; loss of halal assurance", "دخول لحوم غير مطابقة إلى المنشأة؛ فقدان ضمان الحلال"),
    R("Buy only from approved suppliers and slaughterhouses; verify scope, issuing body, authenticity and validity before approval and renewal", "الشراء من الموردين والمسالخ المعتمدة فقط؛ التحقق من النطاق والجهة المصدرة والأصالة والسريان قبل الاعتماد والتجديد"),
    R("Approved supplier register; supplier evaluation; current halal certificates; verification record", "سجل الموردين المعتمدين؛ تقييم الموردين؛ شهادات الحلال السارية؛ سجل التحقق")),
  risk(2, "supply", 3, 5, "Procurement / QA",
    R("Halal certificate expired, suspended, withdrawn, out of scope or not covering the actual product/site", "شهادة حلال منتهية أو معلّقة أو مسحوبة أو خارج النطاق أو لا تغطي المنتج/الموقع الفعلي"),
    R("Halal status cannot be demonstrated", "عدم إمكانية إثبات حالة الحلال"),
    R("Certificate validity register with expiry alerts; verify scope and status before orders and receipt; suspend approval if unclear", "سجل سريان الشهادات مع تنبيهات الانتهاء؛ التحقق من النطاق والحالة قبل الطلب والاستلام؛ تعليق الاعتماد عند الغموض"),
    R("Certificate register; supplier correspondence; periodic validity checks", "سجل الشهادات؛ مراسلات الموردين؛ فحوص السريان الدورية")),
  risk(3, "receiving", 3, 5, "Stores / QA",
    R("Consignment lacks halal slaughter certificate, establishment details, consignment link or origin evidence", "شحنة تفتقر إلى شهادة ذبح حلال أو بيانات المنشأة أو ربط بالشحنة أو دليل المنشأ"),
    R("Halal status unverified; regulatory/certification non-compliance", "حالة حلال غير مُتحقق منها؛ عدم امتثال تنظيمي أو للشهادة"),
    R("Match shipment documents to supplier, establishment, species, product, batch and consignment; accept only documents required by the authority and certifier", "مطابقة وثائق الشحنة مع المورد والمنشأة والنوع والمنتج والدفعة والشحنة؛ قبول الوثائق المطلوبة من الجهة المختصة وجهة الشهادة فقط"),
    R("Receiving checklist; halal certificate; health/consignment documents; batch records", "قائمة فحص الاستلام؛ شهادة الحلال؛ الوثائق الصحية ووثائق الشحنة؛ سجلات الدفعات")),
  risk(4, "receiving", 2, 5, "Procurement / Stores / QA",
    R("Species substitution, mixed species, unidentified meat, wrong description or fraudulent declaration", "استبدال النوع أو خلط الأنواع أو لحوم غير مميزة أو وصف خاطئ أو إقرار مزوّر"),
    R("Prohibited or unapproved species/materials received or used", "استلام أو استخدام أنواع أو مواد محرّمة أو غير معتمدة"),
    R("Approved species and specifications; inspect labels and documents; batch identity; investigate discrepancies; risk-based testing", "أنواع ومواصفات معتمدة؛ فحص الملصقات والوثائق؛ هوية الدفعة؛ التحقيق في الفروقات؛ فحوص مخبرية حسب الخطر"),
    R("Specifications; receiving inspection; supplier approval; test reports if applicable", "المواصفات؛ فحص الاستلام؛ اعتماد المورد؛ تقارير الفحص إن وجدت")),
  risk(5, "cutting", 3, 5, "QA / Procurement / Production",
    R("Ingredient, additive, processing aid, flavour, enzyme, gelatin, emulsifier or carrier of uncertain origin; alcohol-derived or prohibited ingredient", "مكوّن أو إضافة أو مساعد تصنيع أو نكهة أو إنزيم أو جيلاتين أو مستحلب أو مادة حاملة مجهولة المصدر؛ مكوّن مشتق من الكحول أو محرّم"),
    R("Products or batch become non-compliant", "عدم مطابقة المنتجات أو الدفعة للحلال"),
    R("Controlled ingredient list; specifications and halal evidence; review origin and processing aids; approve formulation changes", "قائمة مكونات مضبوطة؛ مواصفات وأدلة حلال؛ مراجعة المصدر ومساعدات التصنيع؛ اعتماد تغييرات التركيبة"),
    R("Approved ingredient list; specifications; certificates/declarations; formulation approval", "قائمة المكونات المعتمدة؛ المواصفات؛ الشهادات والإقرارات؛ اعتماد التركيبة")),
  risk(6, "halal", 3, 5, "HAT Leader / Procurement / QA",
    R("Supplier, origin, material, formulation or source changed without halal review", "تغيير المورد أو المنشأ أو المادة أو التركيبة أو المصدر دون مراجعة حلال"),
    R("Unverified material or process enters HAMS", "دخول مادة أو عملية غير مُتحقق منها إلى النظام"),
    R("Change-control approval before purchase/use; reassess halal risk; update registers and HAMS documents; notify the certifier where required", "اعتماد التغيير قبل الشراء/الاستخدام؛ إعادة تقييم الخطر؛ تحديث السجلات ووثائق النظام؛ إبلاغ جهة الشهادة عند الحاجة"),
    R("Change request; risk review; approval; updated registers; notification", "طلب التغيير؛ مراجعة الخطر؛ الاعتماد؛ السجلات المحدّثة؛ الإشعار")),
  risk(7, "receiving", 3, 5, "Stores / QA",
    R("Incoming meat damaged, unlabelled, mixed, unidentified or with documents not matching the batch", "لحوم واردة تالفة أو بلا ملصق أو مختلطة أو غير مميزة أو وثائقها لا تطابق الدفعة"),
    R("Loss of identity; halal status or traceability cannot be confirmed", "فقدان الهوية؛ تعذّر تأكيد حالة الحلال أو التتبع"),
    R("Verify supplier, product, species, batch, seals/labels and documents before acceptance; segregate and hold discrepancies", "التحقق من المورد والمنتج والنوع والدفعة والأختام والملصقات والوثائق قبل القبول؛ فصل الفروقات وحجزها"),
    R("Halal receiving checklist; delivery note; batch details; hold/release record", "قائمة فحص استلام الحلال؛ إشعار التسليم؛ بيانات الدفعة؛ سجل الحجز والإفراج")),
  risk(8, "cold", 2, 5, "Stores / QA",
    R("Halal stock mixed with non-halal, doubtful, unapproved or unidentified materials; poor identification or segregation", "اختلاط مخزون الحلال بمواد غير حلال أو مشكوك فيها أو غير معتمدة أو غير مميزة؛ ضعف التمييز أو الفصل"),
    R("Cross-contact, mix-up or loss of halal integrity", "تلامس خلطي أو اختلاط أو فقدان سلامة الحلال"),
    R("Identified controlled areas; segregate held items; status labels and stock controls; no non-halal materials unless permitted by the scheme", "مناطق مضبوطة ومميزة؛ فصل المحجوز؛ ملصقات حالة وضبط المخزون؛ منع المواد غير الحلال ما لم يسمح بها النظام"),
    R("Storage inspection checklist; stock records; area identification; hold register", "قائمة فحص التخزين؛ سجلات المخزون؛ تمييز المناطق؛ سجل الحجز")),
  risk(9, "transport", 2, 5, "Logistics / Stores / QA",
    R("Vehicle/container previously used for non-halal cargo; poor cleaning, separation, seals or transport controls", "مركبة أو حاوية استُخدمت لحمولة غير حلال؛ ضعف التنظيف أو الفصل أو الأختام أو ضوابط النقل"),
    R("Contamination or loss of halal integrity in transport", "تلوث أو فقدان سلامة الحلال أثناء النقل"),
    R("Approved transport; inspect vehicle cleanliness and load; verify separation, packaging and seals; reject or hold unsuitable loads", "نقل معتمد؛ فحص نظافة المركبة والحمولة؛ التحقق من الفصل والتعبئة والأختام؛ رفض الحمولات غير المناسبة أو حجزها"),
    R("Vehicle hygiene inspection; delivery checklist; transport records", "فحص نظافة المركبة؛ قائمة فحص التسليم؛ سجلات النقل")),
  risk(10, "cutting", 2, 5, "Production / QA",
    R("Shared equipment, tools, tables or surfaces used for incompatible materials without cleaning/segregation controls", "استخدام معدات أو أدوات أو طاولات أو أسطح مشتركة لمواد غير متوافقة دون ضوابط تنظيف أو فصل"),
    R("Transfer of non-halal or doubtful material", "انتقال مواد غير حلال أو مشكوك فيها"),
    R("Dedicated or controlled equipment and utensils; cleaning and changeover rules; pre-operational checks; prevent unauthorised use", "معدات وأدوات مخصصة أو مضبوطة؛ قواعد التنظيف والتبديل؛ فحص ما قبل التشغيل؛ منع الاستخدام غير المصرّح"),
    R("Cleaning records; pre-operational checklist; equipment identification", "سجلات التنظيف؛ قائمة فحص ما قبل التشغيل؛ تمييز المعدات")),
  risk(11, "maint", 2, 5, "QA / Maintenance / Production",
    R("Cleaning chemical, detergent, lubricant or method unsuitable or containing an ingredient of concern; cleaning incomplete after maintenance", "مادة تنظيف أو منظف أو زيت أو طريقة غير مناسبة أو تحتوي مكوّناً مثيراً للقلق؛ تنظيف غير مكتمل بعد الصيانة"),
    R("Residues or contamination compromise halal integrity", "بقايا أو تلوث يمس سلامة الحلال"),
    R("Approve chemicals and food-grade lubricants against the scheme; validated cleaning instructions; verify rinsing/cleanliness", "اعتماد المواد الكيميائية والزيوت الغذائية وفق النظام؛ تعليمات تنظيف مصادق عليها؛ التحقق من الشطف والنظافة"),
    R("Approved chemical list; SDS/specifications; sanitation schedule; verification records", "قائمة المواد الكيميائية المعتمدة؛ صحائف البيانات والمواصفات؛ جدول التعقيم؛ سجلات التحقق")),
  risk(12, "cutting", 2, 5, "Production / QA",
    R("Unapproved rework, returned product, processing aid or unidentified batch added to production", "إضافة إعادة تصنيع غير معتمدة أو منتج مرتجع أو مساعد تصنيع أو دفعة غير مميزة إلى الإنتاج"),
    R("Halal status and batch identity become uncertain", "عدم يقين حالة الحلال وهوية الدفعة"),
    R("Rework only under an approved procedure with verified halal status, traceability and authorisation; otherwise segregate and dispose/return", "إعادة التصنيع وفق إجراء معتمد فقط مع حالة حلال مُتحقق منها وتتبع وتفويض؛ وإلا الفصل والإتلاف أو الإرجاع"),
    R("Rework approval; batch records; disposition records", "اعتماد إعادة التصنيع؛ سجلات الدفعات؛ سجلات التصرف")),
  risk(13, "packing", 3, 5, "QA / Production",
    R("Wrong halal claim, logo, certification mark, product name, species, batch code or unapproved artwork", "ادعاء حلال أو شعار أو علامة شهادة أو اسم منتج أو نوع أو رمز دفعة خاطئ أو تصميم غير معتمد"),
    R("Misrepresentation; regulatory/certification non-compliance; traceability failure", "تضليل؛ عدم امتثال تنظيمي أو للشهادة؛ فشل التتبع"),
    R("Approve artwork and label content; halal mark only when authorised and in scope; reconcile labels at line start/changeover", "اعتماد التصميم ومحتوى الملصق؛ علامة الحلال فقط بتفويض وضمن النطاق؛ مطابقة الملصقات عند بدء الخط والتبديل"),
    R("Approved artwork; label verification; packaging reconciliation; batch records", "التصاميم المعتمدة؛ التحقق من الملصقات؛ مطابقة مواد التعبئة؛ سجلات الدفعات")),
  risk(14, "qa", 3, 5, "QA / Stores / Production",
    R("Halal certificate, supplier lot, production batch and dispatch cannot be linked; recall ignores halal status", "تعذّر ربط شهادة الحلال ودفعة المورد ودفعة الإنتاج والإرسال؛ الاستدعاء لا يراعي حالة الحلال"),
    R("Affected product cannot be identified, isolated or recalled promptly", "تعذّر تحديد المنتج المتأثر أو عزله أو استدعائه بسرعة"),
    R("One-step-back/one-step-forward traceability linking documents, lots, batches and dispatch; mock recall including halal documents", "تتبع خطوة للخلف وخطوة للأمام يربط الوثائق والدفعات والإرسال؛ استدعاء وهمي يشمل وثائق الحلال"),
    R("Traceability exercise; mock recall report; receiving, production and dispatch records", "تمرين التتبع؛ تقرير الاستدعاء الوهمي؛ سجلات الاستلام والإنتاج والإرسال")),
  risk(15, "qa", 2, 5, "QA / Stores",
    R("Product released before halal documents, supplier status, batch identity or checks are verified", "الإفراج عن المنتج قبل التحقق من وثائق الحلال أو حالة المورد أو هوية الدفعة أو الفحوص"),
    R("Unverified product dispatched as halal", "إرسال منتج غير مُتحقق منه على أنه حلال"),
    R("Defined release authority; hold until halal and quality checks are complete; release restricted to designated staff", "صلاحية إفراج محددة؛ الحجز حتى اكتمال فحوص الحلال والجودة؛ قصر الإفراج على موظفين محددين"),
    R("Release checklist; hold/release register; dispatch approval", "قائمة فحص الإفراج؛ سجل الحجز والإفراج؛ اعتماد الإرسال")),
  risk(16, "hr", 3, 4, "HAT Leader / HR / Department Heads",
    R("Staff lack halal awareness or do not understand segregation, material approval, incident reporting or prohibited materials", "نقص وعي الموظفين بالحلال أو عدم فهمهم للفصل واعتماد المواد والإبلاغ والمواد المحرّمة"),
    R("Human error, mix-up or unreported halal deviation", "خطأ بشري أو اختلاط أو انحراف حلال غير مُبلَّغ عنه"),
    R("Induction and periodic role-based training; assess understanding; communicate escalation and responsibilities", "تدريب عند التعيين ودوري حسب الدور؛ تقييم الفهم؛ إيضاح التصعيد والمسؤوليات"),
    R("Training plan; attendance; materials; competency evaluation", "خطة التدريب؛ الحضور؛ المواد؛ تقييم الكفاءة")),
  risk(17, "maint", 2, 5, "Maintenance / QA / Production",
    R("Maintenance parts, lubricants, contractor materials or tools contaminate product-contact equipment; equipment returned without cleaning/release", "قطع صيانة أو زيوت أو مواد مقاولين أو أدوات تلوّث المعدات الملامسة للمنتج؛ إعادة المعدات دون تنظيف أو إفراج"),
    R("Contamination or compromised halal integrity", "تلوث أو مساس بسلامة الحلال"),
    R("Control maintenance materials; supervise contractors; protect product; clean and inspect after work; QA/Production release before reuse", "ضبط مواد الصيانة؛ الإشراف على المقاولين؛ حماية المنتج؛ التنظيف والفحص بعد العمل؛ إفراج الجودة والإنتاج قبل إعادة الاستخدام"),
    R("Work orders; material specifications; post-maintenance inspection and release", "أوامر العمل؛ مواصفات المواد؛ فحص وإفراج ما بعد الصيانة")),
  risk(18, "waste", 2, 4, "QA / Housekeeping / Contractor",
    R("Pest-control chemicals, waste or pest activity contaminate exposed product/packaging; uncontrolled waste", "مبيدات أو نفايات أو نشاط آفات تلوّث المنتج أو العبوات المكشوفة؛ نفايات غير مضبوطة"),
    R("Product contamination; possible loss of halal integrity", "تلوث المنتج؛ احتمال فقدان سلامة الحلال"),
    R("Approved chemicals and trained contractors; protect products; segregate waste; investigate and hold affected product", "مواد معتمدة ومقاولون مدرَّبون؛ حماية المنتجات؛ فصل النفايات؛ التحقيق وحجز المنتج المتأثر"),
    R("Pest-control reports; chemical approvals; waste records; incident/CAPA records", "تقارير مكافحة الآفات؛ اعتماد المواد؛ سجلات النفايات؛ سجلات الحوادث والإجراءات التصحيحية")),
  risk(19, "halal", 2, 5, "All departments / HAT Leader",
    R("Suspected non-halal material, certificate discrepancy, contamination or deviation not reported, contained or investigated promptly", "عدم الإبلاغ عن مادة يُشتبه بأنها غير حلال أو تعارض في الشهادة أو تلوث أو انحراف، أو عدم احتوائه أو التحقيق فيه بسرعة"),
    R("Affected product used or dispatched; certification breach unresolved", "استخدام المنتج المتأثر أو إرساله؛ بقاء مخالفة الشهادة دون حل"),
    R("Immediate stop/hold/segregation and escalation; root cause; documented disposition and CAPA; notify certifier/authority where required", "إيقاف وحجز وفصل فوري وتصعيد؛ تحديد السبب الجذري؛ قرار موثق وإجراء تصحيحي؛ إبلاغ جهة الشهادة أو السلطة عند الحاجة"),
    R("Halal incident report; NC/CAPA; hold and disposition records; notification evidence", "تقرير حادثة الحلال؛ عدم المطابقة والإجراء التصحيحي؛ سجلات الحجز والتصرف؛ دليل الإشعار")),
  risk(20, "top", 2, 5, "HAT Leader / Top Management",
    R("Products, activities, site, storage or subcontracted process outside the certificate scope; certificate displayed or used incorrectly", "منتجات أو أنشطة أو موقع أو تخزين أو عملية مسندة خارج نطاق الشهادة؛ عرض الشهادة أو استخدامها بشكل خاطئ"),
    R("Unauthorised halal claim or certification non-compliance", "ادعاء حلال غير مصرّح أو عدم امتثال للشهادة"),
    R("Keep current certificate and scope; compare products/sites/processes with scope; approval before adding; control certificate/logo use", "الاحتفاظ بالشهادة ونطاقها الحالي؛ مقارنة المنتجات والمواقع والعمليات بالنطاق؛ الاعتماد قبل الإضافة؛ ضبط استخدام الشهادة والشعار"),
    R("Current certificate; approved scope; change approvals; label/artwork control", "الشهادة الحالية؛ النطاق المعتمد؛ اعتمادات التغيير؛ ضبط الملصقات والتصاميم")),
  risk(21, "supply", 2, 5, "Procurement / QA / Operations",
    R("Third-party cold storage, transport, processing or cleaning used without evaluating halal controls", "استخدام تخزين مبرد أو نقل أو تصنيع أو تنظيف لدى طرف ثالث دون تقييم ضوابط الحلال"),
    R("Loss of control over halal integrity outside the facility", "فقدان السيطرة على سلامة الحلال خارج المنشأة"),
    R("Evaluate outsourced providers; define halal handling, segregation, cleaning, traceability and incident notice in agreements; review evidence", "تقييم مقدمي الخدمات؛ تحديد متطلبات المناولة والفصل والتنظيف والتتبع والإبلاغ في الاتفاقيات؛ مراجعة الأدلة"),
    R("Approved provider list; evaluation; agreements; service records", "قائمة مقدمي الخدمات المعتمدين؛ التقييم؛ الاتفاقيات؛ سجلات الخدمة")),
  risk(22, "qa", 3, 4, "HAT Leader / Document Controller",
    R("Halal certificates, declarations, approvals, procedures or records missing, outdated, altered or inaccessible", "شهادات أو إقرارات أو اعتمادات أو إجراءات أو سجلات حلال مفقودة أو قديمة أو معدّلة أو يتعذّر الوصول إليها"),
    R("Compliance cannot be shown in an audit or investigation", "تعذّر إثبات الامتثال في التدقيق أو التحقيق"),
    R("Controlled document register; document owners; revision review; protected records and backups; retention and retrieval rules", "سجل وثائق مضبوط؛ مالكو الوثائق؛ مراجعة التعديلات؛ حماية السجلات والنسخ الاحتياطية؛ قواعد الحفظ والاسترجاع"),
    R("Document register; revision history; backup checks; record review", "سجل الوثائق؛ سجل التعديلات؛ فحص النسخ الاحتياطية؛ مراجعة السجلات")),
];
