// src/pages/haccp and iso/Kitchen/HaccpManual/khmSectionsGeneral.js
// Kitchen HACCP Manual — Document control, 1. General, 2. Premises & facilities.
// Block types are rendered by KitchenHaccpManual.jsx (see the BLOCKS map there).

import { L, LIMITS } from "./khmBase";

export const SECTIONS_GENERAL = [
  /* ═════════════════════════ DOCUMENT CONTROL ═════════════════════════ */
  {
    id: "0.1", chapter: "doc",
    title: L("Cover & Approval", "الغلاف والاعتماد"),
    blocks: [
      { type: "cover" },
      { type: "h", text: L("Approval of this issue", "اعتماد هذا الإصدار") },
      { type: "approval" },
      {
        type: "note", tone: "info",
        text: L(
          "This issue replaces the Jebel Ali central-kitchen manual in full. The kitchen moved to the Al Warqa cloud kitchen; every PRP, the hazard analysis and the HACCP plan were re-assessed for the new site before this issue was written.",
          "يحلّ هذا الإصدار محلّ دليل المطبخ المركزي في جبل علي بالكامل. انتقل المطبخ إلى المطبخ السحابي في الورقاء، وأُعيد تقييم كل البرامج الأولية وتحليل المخاطر وخطة HACCP للموقع الجديد قبل كتابة هذا الإصدار."
        ),
      },
    ],
  },
  {
    id: "0.2", chapter: "doc",
    title: L("Manual Control & Distribution", "ضبط الدليل وتوزيعه"),
    blocks: [
      {
        type: "p",
        text: L(
          "This manual is a controlled document. The master copy is the electronic version held in this system and maintained by the HACCP Team Leader. Printed copies are numbered and listed below; any printed copy not on this list is UNCONTROLLED and is for information only.\n\nOnly the issue shown on the cover is valid. Changes are proposed to the HACCP Team Leader, reviewed by the HACCP team, approved by Top Management and recorded in the amendment record (0.3) before the new issue is released. Superseded issues are withdrawn and archived.\n\nThe manual is the property of Al Mawashi and must not be copied or passed to outside persons without written permission of the Executive Manager. Auditors and the competent authority are given full access on request.",
          "هذا الدليل وثيقة مضبوطة. النسخة الرئيسية هي النسخة الإلكترونية المحفوظة في هذا النظام، ويتولّى قائد فريق HACCP تحديثها. النسخ المطبوعة مرقّمة ومدرجة في الجدول أدناه، وأي نسخة مطبوعة غير مدرجة فيه تعتبر نسخة غير مضبوطة وللاطلاع فقط.\n\nالإصدار الظاهر على الغلاف هو وحده الساري. تُقدَّم التعديلات إلى قائد فريق HACCP، ويراجعها الفريق، وتعتمدها الإدارة العليا، وتُسجَّل في سجل التعديلات (0.3) قبل نشر الإصدار الجديد. تُسحب الإصدارات الملغاة وتُؤرشف.\n\nالدليل ملك لشركة المواشي، ولا يجوز نسخه أو تسليمه لأشخاص من خارج الشركة إلا بإذن خطي من المدير التنفيذي. يُمنح المدققون والجهة الرقابية اطلاعاً كاملاً عند الطلب."
        ),
      },
      { type: "h", text: L("Distribution list", "قائمة التوزيع") },
      { type: "register", key: "distribution" },
    ],
  },
  {
    id: "0.3", chapter: "doc",
    title: L("Amendment Record", "سجل التعديلات"),
    blocks: [
      {
        type: "p",
        text: L(
          "Every change to this manual is recorded here with the affected section, the reason and the person who authorised it. The issue/revision number on the cover is raised at the same time.",
          "يُسجَّل هنا كل تعديل على الدليل مع القسم المعني والسبب ومن اعتمده، ويُرفع رقم الإصدار/المراجعة على الغلاف في الوقت نفسه."
        ),
      },
      { type: "register", key: "amendments" },
      { type: "records", keys: ["changes", "documents"] },
    ],
  },
  {
    id: "0.4", chapter: "doc",
    title: L("Contents", "المحتويات"),
    blocks: [{ type: "toc" }],
  },
  {
    id: "0.5", chapter: "doc",
    title: L("Reference Documents", "الوثائق المرجعية"),
    blocks: [
      {
        type: "table",
        head: [L("Reference", "المرجع"), L("Use in this manual", "الاستخدام في هذا الدليل")],
        rows: [
          [L("Codex CXC 1-1969 (Rev. 2022) — General Principles of Food Hygiene, incl. HACCP annex", "الدستور الغذائي CXC 1-1969 (مراجعة 2022) — المبادئ العامة لصحة الغذاء وملحق HACCP"), L("Good hygiene practices, the 7 principles, 12 steps and decision tree", "ممارسات النظافة الجيدة، المبادئ السبعة، الخطوات الاثنتا عشرة وشجرة القرار")],
          [L("UAE Federal Law No. 10 of 2015 on Food Safety and its executive regulation", "القانون الاتحادي رقم 10 لسنة 2015 بشأن سلامة الغذاء ولائحته التنفيذية"), L("Legal duties of the food business operator", "الواجبات القانونية لمشغّل المنشأة الغذائية")],
          [L("Dubai Municipality Food Code and Food Safety Department guidelines (latest editions)", "الكود الغذائي لبلدية دبي وأدلة إدارة سلامة الغذاء (أحدث الإصدارات)"), L("Temperature limits, PIC, EFST, premises and operating requirements", "حدود الحرارة، الشخص المسؤول PIC، تدريب EFST، متطلبات المنشأة والتشغيل")],
          [L("Dubai Municipality guidelines for food transport vehicles and food delivery", "أدلة بلدية دبي لمركبات نقل الغذاء وتوصيل الطلبات"), L("Transport to branches and home delivery (CCP-7)", "النقل إلى الفروع والتوصيل للمنازل (CCP-7)")],
          [L("UAE.S GSO 9 — Labelling of prepackaged foods", "المواصفة UAE.S GSO 9 — بطاقات المواد الغذائية المعبأة"), L("Label content and allergen declaration", "محتوى الملصق وإعلان مسببات الحساسية")],
          [L("UAE.S GSO 2055-1 — Halal food requirements", "المواصفة UAE.S GSO 2055-1 — اشتراطات الأغذية الحلال"), L("Halal assurance of all ingredients", "ضمان حلال جميع المكونات")],
          [L("UAE.S GSO 1016 — Microbiological criteria for foodstuffs", "المواصفة UAE.S GSO 1016 — الحدود الميكروبيولوجية للمواد الغذائية"), L("Acceptance limits for product testing", "حدود القبول لفحص المنتجات")],
          [L("ISO 22000:2018 (company FSMS, TELT-FSMS-MN-01)", "ISO 22000:2018 (نظام الشركة، TELT-FSMS-MN-01)"), L("PRP / OPRP / CCP terminology and management-system links", "مصطلحات PRP / OPRP / CCP والربط مع نظام الإدارة")],
          [L("Manufacturer instructions — Peratek (peracetic acid) and PH 30 sanitizers, FFA oil test strips", "تعليمات المصنّع — معقّمات Peratek (حمض البيرأسيتيك) وPH 30، وشرائح فحص الزيت FFA"), L("Concentrations, contact times, test methods", "التراكيز وأزمنة التلامس وطرق الفحص")],
        ],
      },
      {
        type: "note", tone: "info",
        text: L(
          "Controlled copies of the external documents are kept in the External Documents register; the HACCP Team Leader checks for new editions at every annual review.",
          "تُحفظ النسخ المضبوطة من الوثائق الخارجية في سجل الوثائق الخارجية، ويتحقق قائد فريق HACCP من صدور إصدارات جديدة في كل مراجعة سنوية."
        ),
      },
    ],
  },

  /* ═════════════════════════ 1. GENERAL ═════════════════════════ */
  {
    id: "1.1", chapter: "gen",
    title: L("Scope & Purpose", "النطاق والغرض"),
    blocks: [
      {
        type: "p",
        text: L(
          "This manual describes the HACCP-based food safety programme of the Al Warqa central (cloud) kitchen. It sets out the prerequisite programmes (PRPs), the hazard analysis and the HACCP plan that keep the food prepared here safe, and it names the records that prove each control is working.",
          "يصف هذا الدليل برنامج سلامة الغذاء المبني على نظام HACCP في مطبخ الورقاء المركزي (السحابي). يحدد البرامج الأولية (PRPs) وتحليل المخاطر وخطة HACCP التي تضمن سلامة الطعام المحضّر هنا، ويسمّي السجلات التي تثبت أن كل ضابط يعمل."
        ),
      },
      {
        type: "table",
        head: [L("Scope element", "عنصر النطاق"), L("Description", "الوصف")],
        rows: [
          [L("Scope statement", "بيان النطاق"), L("Receiving, storage, preparation, cooking, blast chilling, packing and temperature-controlled dispatch of cooked main-course dishes and ready-to-eat salads and cold mezze.", "استلام وتخزين وتحضير وطبخ وتبريد سريع وتعبئة وإرسال تحت ضبط الحرارة لأطباق رئيسية مطبوخة وسلطات ومقبلات باردة جاهزة للأكل.")],
          [L("Products", "المنتجات"), L("Cooked main courses (rice dishes, biryani, curries, grills, gravies, cooked vegetables) and ready-to-eat salads, hummus, muttabal and cold mezze — see Annex A.", "أطباق رئيسية مطبوخة (أرز، برياني، كاري، مشاوي، صلصات، خضار مطبوخة) وسلطات وحمص ومتبل ومقبلات باردة جاهزة للأكل — انظر الملحق أ.")],
          [L("Customers / distribution", "العملاء / التوزيع"), L("Al Mawashi branches in Dubai and Abu Dhabi (supplied in company temperature-controlled vehicles) and home-delivery orders delivered by company drivers.", "فروع المواشي في دبي وأبوظبي (تُورَّد بمركبات الشركة المضبوطة الحرارة) وطلبات التوصيل للمنازل بواسطة سائقي الشركة.")],
          [L("Site", "الموقع"), L("Al Warqa central (cloud) kitchen, located within the Al Warqa Co-operative premises, Dubai (POS 19).", "مطبخ الورقاء المركزي (السحابي)، داخل مبنى جمعية الورقاء التعاونية، دبي (POS 19).")],
          [L("Position in the food chain", "الموقع في السلسلة الغذائية"), L("Food service — central production kitchen. Raw materials come from approved suppliers; finished food is consumed after delivery, either hot or chilled, without further kill step except where a branch reheats.", "خدمات الطعام — مطبخ إنتاج مركزي. المواد الخام من موردين معتمدين، ويُستهلك الطعام النهائي بعد التوصيل ساخناً أو مبرداً دون خطوة قتل إضافية إلا إذا أعاد الفرع تسخينه.")],
          [L("Exclusions", "الاستثناءات"), L("No on-site dining, no buffet service, no slaughtering, no blast freezing (the site has a blast chiller only). Branch-level reheating and service are controlled by each branch's own programme.", "لا يوجد تناول طعام في الموقع، ولا بوفيه، ولا ذبح، ولا تجميد سريع (يوجد في الموقع مبرّد سريع فقط). إعادة التسخين والتقديم في الفروع يضبطها برنامج كل فرع.")],
        ],
      },
    ],
  },
  {
    id: "1.2", chapter: "gen",
    title: L("Company & Site Profile", "ملف الشركة والموقع"),
    blocks: [
      { type: "siteInfo" },
      {
        type: "p",
        text: L(
          "Al Mawashi (Trans Emirates Livestock Trading L.L.C. and its restaurant company Al Mawashi Braai Restaurant L.L.C.) operates the central kitchen to produce cooked food and salads for its own branches and for home delivery. The kitchen previously operated in Jebel Ali Industrial Area; it now operates as a cloud kitchen inside the Al Warqa Co-operative building.\n\nBecause the kitchen shares a building with the co-operative, some services — water storage tanks, building drainage, common toilets, the waste collection point and building-level pest control — are provided by the landlord. Section 2.2 sets out who is responsible for each one and what evidence Al Mawashi keeps.",
          "تُشغّل المواشي (ترانس إميريتس لتجارة المواشي ذ.م.م وشركتها مطعم المواشي براي ذ.م.م) المطبخ المركزي لإنتاج الطعام المطبوخ والسلطات لفروعها وللتوصيل المنزلي. كان المطبخ سابقاً في منطقة جبل علي الصناعية، وهو يعمل الآن مطبخاً سحابياً داخل مبنى جمعية الورقاء التعاونية.\n\nلأن المطبخ يشارك المبنى مع الجمعية، يوفّر المالك بعض الخدمات — خزانات المياه، وتصريف المبنى، ودورات المياه المشتركة، ونقطة جمع النفايات، ومكافحة الآفات على مستوى المبنى. يحدد القسم 2.2 المسؤول عن كل خدمة والأدلة التي تحتفظ بها المواشي."
        ),
      },
    ],
  },
  {
    id: "1.3", chapter: "gen",
    title: L("Definitions & Abbreviations", "التعاريف والاختصارات"),
    blocks: [
      {
        type: "defs",
        items: [
          [L("CCP — Critical Control Point", "CCP — نقطة تحكم حرجة"), L("A step at which a control measure is essential to prevent or eliminate a significant hazard or reduce it to an acceptable level, monitored against a critical limit.", "خطوة يكون عندها إجراء التحكم ضرورياً لمنع خطر جوهري أو إزالته أو خفضه إلى مستوى مقبول، وتُراقب مقابل حد حرج.")],
          [L("Critical limit", "الحد الحرج"), L("A measurable value that separates acceptable from unacceptable food at a CCP.", "قيمة قابلة للقياس تفصل بين الطعام المقبول وغير المقبول عند نقطة التحكم الحرجة.")],
          [L("OPRP — Operational Prerequisite Programme", "OPRP — برنامج أولي تشغيلي"), L("A control measure applied to a significant hazard that is not a CCP; it has an action criterion and is monitored and recorded.", "إجراء تحكم يُطبَّق على خطر جوهري ليس نقطة تحكم حرجة، له معيار إجراء ويُراقب ويُسجَّل.")],
          [L("PRP — Prerequisite Programme", "PRP — برنامج أولي"), L("Basic conditions and activities (premises, cleaning, pest control, hygiene, training…) that maintain a hygienic environment.", "الشروط والأنشطة الأساسية (المنشأة، التنظيف، مكافحة الآفات، النظافة، التدريب…) التي تحافظ على بيئة صحية.")],
          [L("Hazard", "الخطر"), L("A biological, chemical (including allergens) or physical agent in food with the potential to cause an adverse health effect.", "عامل بيولوجي أو كيميائي (ومنه مسببات الحساسية) أو فيزيائي في الغذاء يمكن أن يسبب ضرراً صحياً.")],
          [L("Hazard analysis", "تحليل المخاطر"), L("Collecting and evaluating information on hazards to decide which are significant and must be addressed in the HACCP plan.", "جمع المعلومات عن المخاطر وتقييمها لتحديد الجوهري منها الذي يجب معالجته في خطة HACCP.")],
          [L("High-risk / ready-to-eat food", "غذاء عالي الخطورة / جاهز للأكل"), L("Food that supports the growth of pathogens and is eaten without further cooking — e.g. cooked rice and meat dishes, salads, hummus, muttabal, dairy-based items.", "غذاء يدعم نمو الممرضات ويؤكل دون طبخ إضافي — مثل أطباق الأرز واللحم المطبوخة والسلطات والحمص والمتبل والأصناف المعتمدة على الألبان.")],
          [L("Danger zone", "منطقة الخطر"), L("5°C – 60°C, the range in which bacteria multiply fastest.", "من 5°م إلى 60°م، المدى الذي تتكاثر فيه البكتيريا بأسرع شكل.")],
          [L("Blast chilling", "التبريد السريع"), L("Rapid cooling of cooked food in a blast chiller to bring it through the danger zone quickly.", "تبريد الطعام المطبوخ بسرعة في المبرّد السريع لإخراجه من منطقة الخطر بسرعة.")],
          [L("Monitoring", "المراقبة"), L("A planned sequence of observations or measurements to assess whether a control is working.", "سلسلة مخططة من الملاحظات أو القياسات لتقييم ما إذا كان الضابط يعمل.")],
          [L("Correction / corrective action", "التصحيح / الإجراء التصحيحي"), L("Correction deals with the affected product; corrective action removes the cause so the deviation does not recur.", "التصحيح يعالج المنتج المتأثر، والإجراء التصحيحي يزيل السبب حتى لا يتكرر الانحراف.")],
          [L("Validation", "المصادقة"), L("Obtaining evidence that a control measure, properly applied, can control the hazard.", "الحصول على دليل أن إجراء التحكم، إذا طُبّق بشكل صحيح، قادر على ضبط الخطر.")],
          [L("Verification", "التحقق"), L("Methods other than monitoring (record review, calibration, testing, audit) that show the system is working as intended.", "طرق غير المراقبة (مراجعة السجلات، المعايرة، الفحص، التدقيق) تثبت أن النظام يعمل كما خُطط له.")],
          [L("Traceability", "التتبع"), L("The ability to follow a food one step back (supplier, batch) and one step forward (branch, order) through production and distribution.", "القدرة على تتبع الغذاء خطوة للخلف (المورد، الدفعة) وخطوة للأمام (الفرع، الطلب) عبر الإنتاج والتوزيع.")],
          [L("PIC — Person in Charge", "PIC — الشخص المسؤول"), L("The certified person on site with direct authority over food handling operations during a shift.", "الشخص المعتمد في الموقع صاحب السلطة المباشرة على عمليات تداول الغذاء خلال الوردية.")],
          [L("EFST · OHC · FFA · PAA · RH", "EFST · OHC · FFA · PAA · RH"), L("Essential Food Safety Training · Occupational Health Card · Free Fatty Acids · Peracetic Acid · Relative Humidity.", "التدريب الأساسي على سلامة الغذاء · البطاقة الصحية المهنية · الأحماض الدهنية الحرة · حمض البيرأسيتيك · الرطوبة النسبية.")],
        ],
      },
    ],
  },
  {
    id: "1.4", chapter: "gen",
    title: L("Food Safety & Halal Policy", "سياسة سلامة الغذاء والحلال"),
    blocks: [
      {
        type: "quote",
        text: L(
          "Al Mawashi is committed to supplying its branches and customers with cooked food and salads that are safe, halal and of consistent quality. To achieve this we:\n• comply with UAE federal law, Dubai Municipality requirements and the regulations of every emirate we supply;\n• buy only from approved suppliers and accept only halal ingredients;\n• control every significant hazard through PRPs, OPRPs and CCPs, and keep the records that prove it;\n• declare allergens accurately on every product and label;\n• train every employee before they handle food and keep them competent;\n• maintain the premises and equipment, and calibrate measuring devices;\n• investigate every complaint and deviation and act on the root cause;\n• review this policy, our objectives and the HACCP system at least once a year and whenever something changes.\n\nThis policy is communicated to all staff and displayed in the kitchen.",
          "تلتزم المواشي بتزويد فروعها وعملائها بطعام مطبوخ وسلطات آمنة وحلال وبجودة ثابتة. ولتحقيق ذلك:\n• نلتزم بالقانون الاتحادي ومتطلبات بلدية دبي وأنظمة كل إمارة نورّد إليها؛\n• نشتري من موردين معتمدين فقط ولا نقبل إلا المكونات الحلال؛\n• نضبط كل خطر جوهري عبر البرامج الأولية والبرامج الأولية التشغيلية ونقاط التحكم الحرجة، ونحتفظ بالسجلات التي تثبت ذلك؛\n• نعلن عن مسببات الحساسية بدقة على كل منتج وملصق؛\n• ندرّب كل موظف قبل أن يتداول الطعام ونحافظ على كفاءته؛\n• نصون المنشأة والمعدات ونعاير أجهزة القياس؛\n• نحقق في كل شكوى وانحراف ونعالج السبب الجذري؛\n• نراجع هذه السياسة وأهدافنا ونظام HACCP مرة سنوياً على الأقل وعند أي تغيير.\n\nتُبلَّغ هذه السياسة لجميع العاملين وتُعرض في المطبخ."
        ),
      },
      { type: "approvalLine", who: "approved" },
      { type: "records", keys: ["policy", "halal"] },
    ],
  },
  {
    id: "1.5", chapter: "gen",
    title: L("Organisation & Responsibilities", "الهيكل التنظيمي والمسؤوليات"),
    blocks: [
      { type: "orgChart" },
      {
        type: "table",
        head: [L("Role", "الدور"), L("Food safety responsibilities", "مسؤوليات سلامة الغذاء")],
        rows: [
          [L("Executive Manager (Top Management)", "المدير التنفيذي (الإدارة العليا)"), L("Approves the policy and this manual, provides resources, chairs the HACCP / management review.", "يعتمد السياسة وهذا الدليل، ويوفر الموارد، ويرأس مراجعة HACCP / الإدارة.")],
          [L("QC Manager — HACCP Team Leader", "مدير الجودة — قائد فريق HACCP"), L("Maintains the HACCP system and this manual, verifies records, leads internal audits, recall coordinator, signs off releases after deviations.", "يدير نظام HACCP وهذا الدليل، ويتحقق من السجلات، ويقود التدقيق الداخلي، ومنسق الاستدعاء، ويعتمد الإفراج بعد الانحرافات.")],
          [L("Head Chef — Person in Charge (PIC)", "رئيس الطهاة — الشخص المسؤول (PIC)"), L("Runs daily production to this manual, makes sure CCP monitoring is done and recorded, applies corrections at once, trains the team on the job.", "يدير الإنتاج اليومي وفق هذا الدليل، ويتأكد من مراقبة نقاط التحكم الحرجة وتسجيلها، ويطبّق التصحيحات فوراً، ويدرّب الفريق أثناء العمل.")],
          [L("Kitchen supervisor / shift leader", "مشرف المطبخ / قائد الوردية"), L("Acts as PIC in the Head Chef's absence; checks hygiene at shift start; reviews the day's records before sign-off.", "يقوم بدور الشخص المسؤول في غياب رئيس الطهاة، ويفحص النظافة في بداية الوردية، ويراجع سجلات اليوم قبل التوقيع.")],
          [L("QC officer", "مسؤول الجودة"), L("Daily verification walk, sanitizer and oil checks, calibration checks, sampling for laboratory tests.", "جولة تحقق يومية، فحوصات المعقّم والزيت، فحوصات المعايرة، أخذ العينات للمختبر.")],
          [L("Cooks & food handlers", "الطهاة ومتداولو الغذاء"), L("Follow the PRPs and work instructions; monitor and record the CCPs at their station; report illness and any deviation immediately.", "يتبعون البرامج الأولية وتعليمات العمل، ويراقبون ويسجّلون نقاط التحكم الحرجة في محطتهم، ويبلّغون فوراً عن المرض وأي انحراف.")],
          [L("Logistics in-charge & drivers", "مسؤول النقل والسائقون"), L("Pre-chill and clean vehicles, record loading and arrival temperatures, keep the cold/hot chain during transport and delivery.", "تبريد المركبات مسبقاً وتنظيفها، وتسجيل حرارة التحميل والوصول، والمحافظة على السلسلة الباردة/الساخنة أثناء النقل والتوصيل.")],
          [L("Maintenance in-charge", "مسؤول الصيانة"), L("Preventive maintenance of refrigeration, blast chiller and cooking equipment; repairs without contaminating food.", "الصيانة الوقائية للتبريد والمبرّد السريع ومعدات الطبخ، والإصلاح دون تلويث الطعام.")],
          [L("Purchasing", "المشتريات"), L("Buys only from approved suppliers and passes specifications and halal requirements to them.", "يشتري من الموردين المعتمدين فقط وينقل إليهم المواصفات ومتطلبات الحلال.")],
        ],
      },
    ],
  },
  {
    id: "1.6", chapter: "gen",
    title: L("HACCP Team", "فريق HACCP"),
    blocks: [
      {
        type: "p",
        text: L(
          "Top Management has appointed a multidisciplinary HACCP team with knowledge of the products, the process, the equipment and food safety hazards. The team develops, implements, verifies and updates the HACCP plan. Every member holds at least EFST and has been trained in HACCP principles; the Team Leader holds an advanced HACCP qualification.",
          "عيّنت الإدارة العليا فريق HACCP متعدد التخصصات لديه معرفة بالمنتجات والعملية والمعدات ومخاطر سلامة الغذاء. يتولّى الفريق إعداد خطة HACCP وتطبيقها والتحقق منها وتحديثها. يحمل كل عضو شهادة EFST على الأقل وتدرّب على مبادئ HACCP، ويحمل قائد الفريق مؤهلاً متقدماً في HACCP."
        ),
      },
      { type: "register", key: "haccpTeam" },
      { type: "records", keys: ["certificates", "training"] },
    ],
  },
  {
    id: "1.7", chapter: "gen",
    title: L("HACCP Principles & Logic Sequence", "مبادئ HACCP وتسلسل التطبيق"),
    blocks: [
      { type: "h", text: L("The seven principles", "المبادئ السبعة") },
      {
        type: "list", ordered: true,
        items: [
          L("Conduct a hazard analysis and identify control measures.", "إجراء تحليل المخاطر وتحديد إجراءات التحكم."),
          L("Determine the critical control points (CCPs).", "تحديد نقاط التحكم الحرجة (CCPs)."),
          L("Establish validated critical limits.", "وضع حدود حرجة مصادق عليها."),
          L("Establish a system to monitor control of each CCP.", "وضع نظام لمراقبة التحكم في كل نقطة حرجة."),
          L("Establish the corrective actions to take when monitoring shows a deviation.", "تحديد الإجراءات التصحيحية عند ظهور انحراف في المراقبة."),
          L("Validate the plan and establish verification procedures.", "المصادقة على الخطة ووضع إجراءات التحقق."),
          L("Establish documentation and record keeping.", "وضع التوثيق وحفظ السجلات."),
        ],
      },
      { type: "h", text: L("The twelve steps applied in this manual", "الخطوات الاثنتا عشرة المطبّقة في هذا الدليل") },
      { type: "steps" },
    ],
  },
  {
    id: "1.8", chapter: "gen",
    title: L("CCP Decision Tree", "شجرة قرار نقاط التحكم الحرجة"),
    blocks: [
      {
        type: "p",
        text: L(
          "Every hazard found significant in the risk assessment (score 4 or more, see 1.9) is taken through the decision tree below. A hazard that is significant but does not reach CCP status is controlled as an OPRP. Hazards scoring 1–3 are controlled by the PRPs.",
          "يُمرَّر كل خطر جوهري في تقييم المخاطر (الدرجة 4 أو أكثر، انظر 1.9) عبر شجرة القرار أدناه. الخطر الجوهري الذي لا يصل إلى نقطة تحكم حرجة يُضبط كبرنامج أولي تشغيلي OPRP. المخاطر ذات الدرجة 1–3 تضبطها البرامج الأولية."
        ),
      },
      { type: "decisionTree" },
    ],
  },
  {
    id: "1.9", chapter: "gen",
    title: L("Risk Assessment Matrix", "مصفوفة تقييم المخاطر"),
    blocks: [
      {
        type: "p",
        text: L(
          "Risk score = Likelihood × Severity. Likelihood is judged with the PRPs in place; severity is the worst credible health effect.",
          "درجة الخطر = الاحتمالية × الشدة. تُقدَّر الاحتمالية مع وجود البرامج الأولية، والشدة هي أسوأ أثر صحي معقول."
        ),
      },
      { type: "matrix" },
      {
        type: "table",
        head: [L("Score", "الدرجة"), L("Significance", "الأهمية"), L("Control route", "طريقة التحكم")],
        rows: [
          ["1 – 3", L("Not significant", "غير جوهري"), L("PRPs (good hygiene practice)", "البرامج الأولية (ممارسات النظافة الجيدة)")],
          ["4 – 6", L("Significant", "جوهري"), L("Decision tree → OPRP or CCP", "شجرة القرار ← OPRP أو CCP")],
          ["9", L("Significant — high", "جوهري — مرتفع"), L("Decision tree → CCP expected; process change if no control step exists", "شجرة القرار ← يُتوقع CCP؛ تعديل العملية إن لم توجد خطوة تحكم")],
        ],
      },
      {
        type: "table",
        head: [L("Level", "المستوى"), L("Likelihood", "الاحتمالية"), L("Severity", "الشدة")],
        rows: [
          [L("Low (1)", "منخفض (1)"), L("Not expected; has not happened at this type of operation", "غير متوقع؛ لم يحدث في هذا النوع من التشغيل"), L("Mild, short illness or quality complaint", "مرض خفيف قصير أو شكوى جودة")],
          [L("Medium (2)", "متوسط (2)"), L("Could happen if a control slips", "قد يحدث إذا تراخى أحد الضوابط"), L("Illness needing treatment; injury from a foreign body", "مرض يحتاج علاجاً؛ إصابة من جسم غريب")],
          [L("High (3)", "مرتفع (3)"), L("Expected without a specific control", "متوقع دون ضابط محدد"), L("Severe illness, hospitalisation, anaphylaxis or death", "مرض شديد أو دخول المستشفى أو صدمة تحسسية أو وفاة")],
        ],
      },
    ],
  },

  /* ═════════════════════════ 2. PREMISES & FACILITIES ═════════════════════════ */
  {
    id: "2.1", chapter: "prp",
    title: L("Licensing & Approvals", "التراخيص والموافقات"),
    blocks: [
      {
        type: "list",
        items: [
          L("Valid trade licence covering central-kitchen / catering activity at the Al Warqa address.", "رخصة تجارية سارية تغطي نشاط المطبخ المركزي / التموين في عنوان الورقاء."),
          L("Dubai Municipality food establishment permit and approved kitchen layout for the Al Warqa premises.", "تصريح منشأة غذائية من بلدية دبي ومخطط مطبخ معتمد لموقع الورقاء."),
          L("Approval for food transport vehicles used to supply branches and deliver orders.", "موافقة مركبات نقل الغذاء المستخدمة لتوريد الفروع وتوصيل الطلبات."),
          L("Supply to Abu Dhabi branches meets the receiving requirements of the Abu Dhabi authority.", "التوريد لفروع أبوظبي يستوفي متطلبات الاستلام لدى الجهة المختصة في أبوظبي."),
          L("Valid contracts: pest control, waste and used-oil collection, external calibration, laboratory testing.", "عقود سارية: مكافحة الآفات، جمع النفايات والزيت المستعمل، المعايرة الخارجية، الفحوصات المخبرية."),
        ],
      },
      {
        type: "note", tone: "warn",
        text: L(
          "Any change to the layout, equipment or activities is approved by Dubai Municipality before use and logged in the Change Management Log.",
          "أي تغيير في المخطط أو المعدات أو الأنشطة يُعتمد من بلدية دبي قبل استخدامه ويُسجَّل في سجل إدارة التغيير."
        ),
      },
      { type: "records", keys: ["licenses", "changes", "dmInspection"] },
    ],
  },
  {
    id: "2.2", chapter: "prp",
    title: L("Site & Shared-Building Interface", "الموقع وواجهة المبنى المشترك"),
    blocks: [
      {
        type: "p",
        text: L(
          "The kitchen occupies its own enclosed unit inside the Al Warqa Co-operative building. Food rooms do not open onto public or retail areas, and raw materials and finished products move through the kitchen's own receiving and dispatch doors. Services shared with the building are controlled as follows:",
          "يشغل المطبخ وحدة مغلقة خاصة به داخل مبنى جمعية الورقاء التعاونية. لا تنفتح غرف الطعام على المناطق العامة أو مناطق البيع، وتمرّ المواد الخام والمنتجات النهائية عبر أبواب الاستلام والإرسال الخاصة بالمطبخ. تُضبط الخدمات المشتركة مع المبنى كما يلي:"
        ),
      },
      {
        type: "table",
        head: [L("Service", "الخدمة"), L("Responsible", "المسؤول"), L("Al Mawashi control / evidence kept", "ضابط المواشي / الدليل المحفوظ")],
        rows: [
          [L("Water storage tanks", "خزانات المياه"), L("Landlord", "المالك"), L("Copy of tank cleaning & disinfection certificate (DM-approved company); kitchen water tested by an accredited laboratory", "نسخة شهادة تنظيف وتعقيم الخزانات (شركة معتمدة من البلدية)؛ فحص مياه المطبخ في مختبر معتمد")],
          [L("Building drainage & grease trap", "تصريف المبنى ومصيدة الدهون"), L("Landlord / Al Mawashi (kitchen trap)", "المالك / المواشي (مصيدة المطبخ)"), L("Kitchen grease-trap emptying receipts; blockages reported to landlord in writing", "إيصالات تفريغ مصيدة الدهون؛ إبلاغ المالك خطياً عن الانسداد")],
          [L("Common toilets", "دورات المياه المشتركة"), L("Landlord", "المالك"), L("Staff use designated toilets that do not open into food rooms; hand-wash station at kitchen entry is used on return", "يستخدم الموظفون دورات مياه مخصصة لا تنفتح على غرف الطعام؛ ومغسلة اليدين عند مدخل المطبخ تُستخدم عند العودة")],
          [L("Waste collection point", "نقطة جمع النفايات"), L("Landlord (collection) / Al Mawashi (bagging & transfer)", "المالك (الجمع) / المواشي (التكييس والنقل)"), L("Sealed bags removed daily; route does not cross clean food flow", "إخراج الأكياس مغلقة يومياً؛ والمسار لا يتقاطع مع مسار الطعام النظيف")],
          [L("Pest control — building", "مكافحة الآفات — المبنى"), L("Landlord's contractor", "مقاول المالك"), L("Copy of building service reports; kitchen has its own contract (4.4)", "نسخة تقارير خدمة المبنى؛ وللمطبخ عقد خاص (4.4)")],
          [L("Electricity / emergency power", "الكهرباء / الطاقة الاحتياطية"), L("Landlord", "المالك"), L("Power-failure procedure for refrigeration (6.11)", "إجراء انقطاع الكهرباء للتبريد (6.11)")],
        ],
      },
      { type: "records", keys: ["water", "licenses"] },
    ],
  },
  {
    id: "2.3", chapter: "prp",
    title: L("Layout & Product Flow", "المخطط ومسار المنتج"),
    blocks: [
      {
        type: "p",
        text: L(
          "The approved layout separates the kitchen into zones so that food moves in one direction, from dirty to clean, without crossing back:",
          "يقسم المخطط المعتمد المطبخ إلى مناطق بحيث يتحرك الطعام في اتجاه واحد، من غير النظيف إلى النظيف، دون الرجوع للخلف:"
        ),
      },
      { type: "zones" },
      {
        type: "list",
        items: [
          L("Raw meat/poultry preparation and the salad / cold (high-risk) preparation area are physically separated, with their own sinks, boards and utensils.", "منطقة تحضير اللحوم/الدواجن النيئة ومنطقة تحضير السلطات / البارد (عالي الخطورة) مفصولتان فعلياً، ولكل منهما مغاسله وألواحه وأدواته."),
          L("Cooked food leaves the cooking line directly to hot holding or the blast chiller and is never returned to the raw area.", "يخرج الطعام المطبوخ من خط الطبخ مباشرة إلى الحفظ الساخن أو المبرّد السريع ولا يعود أبداً إلى منطقة النيء."),
          L("Drivers collect finished orders at the dispatch point and do not enter food rooms.", "يستلم السائقون الطلبات الجاهزة عند نقطة الإرسال ولا يدخلون غرف الطعام."),
          L("Waste leaves through a route that does not cross clean product.", "تخرج النفايات عبر مسار لا يتقاطع مع المنتج النظيف."),
        ],
      },
    ],
  },
  {
    id: "2.4", chapter: "prp",
    title: L("Design & Construction", "التصميم والإنشاء"),
    blocks: [
      {
        type: "list",
        items: [
          L("Floors: impervious, non-slip, easy to clean, coved at wall junctions, sloped to drains.", "الأرضيات: غير منفذة، مانعة للانزلاق، سهلة التنظيف، مقوّسة عند التقاء الجدران، ومائلة نحو المصارف."),
          L("Walls: smooth, light-coloured, washable (tiles or food-grade panels) to a height that protects food.", "الجدران: ملساء، فاتحة اللون، قابلة للغسل (بلاط أو ألواح غذائية) حتى ارتفاع يحمي الطعام."),
          L("Ceilings: sealed, easy to clean, no flaking paint, condensation or open voids.", "الأسقف: محكمة، سهلة التنظيف، دون طلاء متقشر أو تكاثف أو فراغات مفتوحة."),
          L("Space: enough for every activity, equipment and cleaning access; incompatible activities (chemicals, cleaning equipment, waste) kept away from food.", "المساحة: كافية لكل نشاط ومعدة وللوصول للتنظيف؛ والأنشطة غير المتوافقة (الكيماويات، أدوات التنظيف، النفايات) بعيدة عن الطعام."),
          L("Lighting: sufficient for safe work and inspection; fittings shatter-proof or covered.", "الإضاءة: كافية للعمل الآمن والفحص؛ والوحدات مقاومة للكسر أو مغطاة."),
          L("Ventilation: mechanical extraction over cooking equipment designed to DM requirements; hoods and filters cleaned to schedule.", "التهوية: شفط ميكانيكي فوق معدات الطبخ مصمم وفق متطلبات البلدية؛ وتُنظَّف الشفاطات والفلاتر حسب الجدول."),
          L("Exterior openings: doors self-closing and close-fitting, air curtain / strip curtain at receiving and dispatch, no gaps for pests.", "الفتحات الخارجية: أبواب ذاتية الإغلاق ومحكمة، وستارة هوائية / شريطية عند الاستلام والإرسال، ولا فجوات للآفات."),
        ],
      },
      { type: "records", keys: ["glassRegister", "glass"] },
    ],
  },
  {
    id: "2.5", chapter: "prp",
    title: L("Equipment, Utensils & Colour Coding", "المعدات والأدوات ونظام الألوان"),
    blocks: [
      {
        type: "p",
        text: L(
          "Food-contact equipment and utensils are made of non-toxic, smooth, durable and easy-to-clean materials (stainless steel or food-grade plastic). Damaged items are removed from use. Wooden items are limited to those listed on the wooden-items checklist and are inspected weekly. Equipment is installed so it can be cleaned behind and underneath.",
          "تُصنع المعدات والأدوات الملامسة للطعام من مواد غير سامة وملساء ومتينة وسهلة التنظيف (ستانلس ستيل أو بلاستيك غذائي). تُسحب الأدوات التالفة من الاستخدام. تقتصر الأدوات الخشبية على المدرجة في قائمة الأدوات الخشبية وتُفحص أسبوعياً. تُركَّب المعدات بحيث يمكن تنظيف ما خلفها وتحتها."
        ),
      },
      { type: "h", text: L("Chopping board & utensil colour code", "نظام ألوان ألواح التقطيع والأدوات") },
      { type: "colorCode" },
      { type: "records", keys: ["equipment", "wooden"] },
    ],
  },
  {
    id: "2.6", chapter: "prp",
    title: L("Calibration of Measuring Devices", "معايرة أجهزة القياس"),
    blocks: [
      {
        type: "table",
        head: [L("Device", "الجهاز"), L("Check", "الفحص"), L("Frequency", "التكرار"), L("Tolerance / action", "السماحية / الإجراء")],
        rows: [
          [L("Probe thermometers", "موازين الحرارة ذات المجس"), L("Ice-point (0°C) and boiling-point (100°C) check", "فحص نقطة الجليد (0°م) ونقطة الغليان (100°م)"), L("Weekly, and after any drop or repair", "أسبوعياً، وبعد أي سقوط أو إصلاح"), L("± 1°C — outside: withdraw, re-check last readings, replace", "± 1°م — خارجها: سحب الجهاز، وإعادة فحص آخر القراءات، والاستبدال")],
          [L("Probe thermometers (reference)", "موازين الحرارة (المرجعية)"), L("External calibration by an ISO/IEC 17025 accredited laboratory", "معايرة خارجية لدى مختبر معتمد وفق ISO/IEC 17025"), L("Yearly", "سنوياً"), L("Certificate kept; reference used to check working thermometers", "حفظ الشهادة؛ واستخدام المرجعي لفحص موازين العمل")],
          [L("Chiller, freezer & blast-chiller displays", "شاشات المبردات والفريزر والمبرّد السريع"), L("Compared with a calibrated probe", "مقارنة مع مجس معاير"), L("Monthly", "شهرياً"), L("± 2°C — outside: maintenance call, rely on probe readings", "± 2°م — خارجها: طلب صيانة والاعتماد على قراءات المجس")],
          [L("Hot-holding unit displays", "شاشات وحدات الحفظ الساخن"), L("Compared with a calibrated probe", "مقارنة مع مجس معاير"), L("Monthly", "شهرياً"), L("± 2°C", "± 2°م")],
          [L("Scales (where used for recipes / labels)", "الموازين (المستخدمة للوصفات / الملصقات)"), L("Test weight check; external verification", "فحص بوزن قياسي؛ تحقق خارجي"), L("Monthly / yearly", "شهرياً / سنوياً"), L("Per scale class", "حسب فئة الميزان")],
        ],
      },
      { type: "records", keys: ["calibration", "calibrationExternal"] },
    ],
  },
  {
    id: "2.7", chapter: "prp",
    title: L("Storage Facilities", "مرافق التخزين"),
    blocks: [
      {
        type: "limits",
        items: [
          { label: L("Chillers", "المبردات"), value: LIMITS.chilled, sub: L("Above 5°C = corrective action", "أعلى من 5°م = إجراء تصحيحي") },
          { label: L("Frozen product", "المنتج المجمّد"), value: LIMITS.frozenProduct, sub: L(`Freezer air ${LIMITS.freezerAir}`, `هواء الفريزر ${LIMITS.freezerAir}`) },
          { label: L("Dry store", "المخزن الجاف"), value: LIMITS.dryStore, sub: L("Cool, dry, ventilated", "بارد، جاف، مهوّى") },
        ],
      },
      {
        type: "list",
        items: [
          L("Temperatures are recorded every 3 hours from 08:00 and at closing (19:00); at least the required number of stored products are probed each day.", "تُسجَّل درجات الحرارة كل 3 ساعات من الساعة 08:00 وعند الإغلاق (19:00)، ويُقاس العدد المطلوب من المنتجات المخزنة يومياً على الأقل."),
          L("Everything is stored at least 15 cm off the floor on racks, shelves or pallets, away from walls, with clear space under the bottom shelf for cleaning.", "يُخزَّن كل شيء على ارتفاع 15 سم على الأقل عن الأرض على رفوف أو منصات، بعيداً عن الجدران، مع مسافة تحت الرف السفلي للتنظيف."),
          L("Cooked and ready-to-eat food is stored above raw food, or in a separate unit; all food is covered and labelled.", "يُخزَّن الطعام المطبوخ والجاهز للأكل فوق الطعام النيء أو في وحدة منفصلة، وكل الطعام مغطى وعليه ملصق."),
          L("Stock is rotated first-expired-first-out (FEFO); expired or unlabelled food is removed and recorded as waste.", "يُدوَّر المخزون بنظام الأقرب انتهاءً يخرج أولاً (FEFO)؛ ويُسحب الطعام المنتهي أو غير الموسوم ويُسجَّل كهدر."),
          L("Cooking oil, dry goods and packaging are stored in the dry store; chemicals and cleaning tools in the separate, locked chemical store.", "يُخزَّن زيت الطبخ والمواد الجافة ومواد التغليف في المخزن الجاف، والكيماويات وأدوات التنظيف في مخزن الكيماويات المنفصل والمقفل."),
        ],
      },
      { type: "records", keys: ["storageTemp", "dryStore"] },
    ],
  },
  {
    id: "2.8", chapter: "prp",
    title: L("Water Supply", "إمدادات المياه"),
    blocks: [
      {
        type: "list",
        items: [
          L("Potable water from the public network (DEWA) supplied through the building's covered storage tanks.", "مياه صالحة للشرب من الشبكة العامة (هيئة كهرباء ومياه دبي) عبر خزانات المبنى المغطاة."),
          L("Tank cleaning and disinfection is done by a DM-approved company on the landlord's schedule; Al Mawashi keeps a copy of each certificate.", "تنظيف الخزانات وتعقيمها تقوم به شركة معتمدة من البلدية وفق جدول المالك، وتحتفظ المواشي بنسخة من كل شهادة."),
          L("Water at the kitchen tap is tested by an accredited laboratory at least every six months (microbiological) and after any tank work or complaint.", "تُفحص المياه من صنبور المطبخ في مختبر معتمد مرة كل ستة أشهر على الأقل (ميكروبيولوجياً) وبعد أي أعمال على الخزانات أو شكوى."),
          L("Ice, if used, is made from potable water in a cleaned machine and handled with a scoop.", "الثلج، إن استُخدم، يُصنع من مياه صالحة للشرب في آلة نظيفة ويُتداول بمغرفة."),
          L("Hot water is available at every hand-wash and pot-wash sink.", "تتوفر المياه الساخنة في كل مغسلة يدين وحوض غسل أوانٍ."),
        ],
      },
      { type: "records", keys: ["water"] },
    ],
  },
  {
    id: "2.9", chapter: "prp",
    title: L("Hand-Washing, Toilets & Changing", "غسل اليدين ودورات المياه وغرف التبديل"),
    blocks: [
      {
        type: "list",
        items: [
          L("Dedicated hand-wash basins at the kitchen entry and in every preparation area, with hot and cold water, liquid soap, paper towels, a foot-operated bin and a hand-washing sign. They are used for hand-washing only.", "مغاسل يدين مخصصة عند مدخل المطبخ وفي كل منطقة تحضير، بمياه ساخنة وباردة وصابون سائل ومناشف ورقية وسلة تُفتح بالقدم ولافتة غسل اليدين، وتُستخدم لغسل اليدين فقط."),
          L("Toilets do not open directly into any room where food is handled or stored.", "لا تنفتح دورات المياه مباشرة على أي غرفة يُتداول أو يُخزَّن فيها الطعام."),
          L("A changing area with lockers keeps personal belongings and outdoor clothes out of food rooms.", "منطقة تبديل بخزائن تُبقي المتعلقات الشخصية والملابس الخارجية خارج غرف الطعام."),
        ],
      },
    ],
  },
];
