// src/pages/haccp and iso/Kitchen/HaccpManual/khmSectionsSystem.js
// Kitchen HACCP Manual — 4. Cleaning, maintenance & pests · 5. Personnel ·
// 6. Management procedures.

import { L, LIMITS } from "./khmBase";

export const SECTIONS_SYSTEM = [
  /* ═════════════════════════ 4. CLEANING, MAINTENANCE & PESTS ═════════════════════════ */
  {
    id: "4.1", chapter: "hyg",
    title: L("Maintenance", "الصيانة"),
    blocks: [
      {
        type: "list",
        items: [
          L("Premises, fixtures and equipment are kept in good repair so they can be cleaned, do not contaminate food (flaking paint, broken glass, leaks) and give pests no entry.", "تُصان المنشأة والتجهيزات والمعدات بحالة جيدة لتكون قابلة للتنظيف، ولا تلوث الطعام (طلاء متقشر، زجاج مكسور، تسربات)، ولا تتيح دخول الآفات."),
          L("Refrigeration, the blast chiller, hot-holding and cooking equipment are on a preventive maintenance plan; breakdowns of temperature-control equipment are repaired with priority.", "تخضع معدات التبريد والمبرّد السريع والحفظ الساخن والطبخ لخطة صيانة وقائية، وتُصلح أعطال معدات ضبط الحرارة بأولوية."),
          L("Maintenance work in food rooms is done outside production or with food removed or covered; tools and parts are counted in and out; the area is cleaned and released by the PIC before use.", "تُنفَّذ أعمال الصيانة في غرف الطعام خارج أوقات الإنتاج أو بعد إزالة الطعام أو تغطيته، وتُحصى الأدوات والقطع عند الدخول والخروج، وتُنظَّف المنطقة ويُفرج عنها الشخص المسؤول قبل الاستخدام."),
          L("Equipment out of order is tagged “OUT OF ORDER”; idle equipment is cleaned, covered and tagged “NOT IN USE”. Only food-grade lubricants are used near food.", "توسم المعدات المعطلة بعبارة “معطّل”، والمعدات غير المستخدمة تُنظَّف وتُغطى وتوسم “غير مستخدم”. لا تُستخدم قرب الطعام إلا مواد تشحيم غذائية."),
        ],
      },
      { type: "records", keys: ["equipment"] },
    ],
  },
  {
    id: "4.2", chapter: "hyg",
    title: L("Cleaning & Disinfection", "التنظيف والتعقيم"),
    blocks: [
      {
        type: "p",
        text: L(
          "Cleaning follows the cleaning programme schedule, which states for each area and item what is cleaned, how, with which chemical and how often, and who is responsible. The standard method is:",
          "يتبع التنظيف جدول برنامج التنظيف، الذي يحدد لكل منطقة وأداة ما يُنظَّف وكيف وبأي مادة وبأي تكرار ومن المسؤول. الطريقة المعتمدة هي:"
        ),
      },
      {
        type: "list", ordered: true,
        items: [
          L("Pre-clean — remove food debris.", "التنظيف الأولي — إزالة بقايا الطعام."),
          L("Wash with detergent at the stated dilution.", "الغسل بالمنظف بالتخفيف المحدد."),
          L("Rinse with potable water.", "الشطف بماء صالح للشرب."),
          L(`Sanitise food-contact surfaces with PH 30 at ${LIMITS.surfaceSanitizer} (verified with a test strip) for the contact time on the label.`, `تعقيم الأسطح الملامسة للطعام بمادة PH 30 بتركيز ${LIMITS.surfaceSanitizer} (يُتحقق منه بشريط فحص) لزمن التلامس المذكور على العبوة.`),
          L("Air-dry or use single-use paper towels.", "التجفيف بالهواء أو بمناشف ورقية تُستعمل مرة واحدة."),
        ],
      },
      {
        type: "table",
        head: [L("Area / item", "المنطقة / الأداة"), L("Frequency", "التكرار")],
        rows: [
          [L("Food-contact surfaces, boards, utensils", "الأسطح الملامسة للطعام، الألواح، الأدوات"), L("After each task and between raw and ready-to-eat use", "بعد كل مهمة وبين استخدام النيء والجاهز للأكل")],
          [L("Floors, sinks, bins", "الأرضيات، المغاسل، السلال"), L("Daily at close and as needed", "يومياً عند الإغلاق وعند الحاجة")],
          [L("Chillers, blast chiller, hot-holding units", "المبردات، المبرّد السريع، وحدات الحفظ الساخن"), L("Weekly deep clean; spills at once", "تنظيف عميق أسبوعي؛ والانسكابات فوراً")],
          [L("Walls, ceilings, hoods & filters", "الجدران، الأسقف، الشفاطات والفلاتر"), L("Per schedule (at least twice a month for walls; hoods per contractor plan)", "حسب الجدول (مرتين شهرياً على الأقل للجدران؛ والشفاطات حسب خطة المقاول)")],
          [L("Receiving and dispatch areas", "منطقتا الاستلام والإرسال"), L("Before and after each operation", "قبل كل عملية وبعدها")],
          [L("Vehicles, hot boxes, delivery bags", "المركبات، الصناديق الحرارية، حقائب التوصيل"), L("Daily", "يومياً")],
        ],
      },
      {
        type: "p",
        text: L(
          "Cleaning effectiveness is verified by visual inspection at each shift and by environmental swabs (6.5).",
          "يُتحقق من فعالية التنظيف بالفحص البصري في كل وردية وبالمسحات البيئية (6.5)."
        ),
      },
      { type: "records", keys: ["cleaning", "cleaningProgramme", "sanitizer"] },
    ],
  },
  {
    id: "4.3", chapter: "hyg",
    title: L("Chemical Control", "ضبط المواد الكيميائية"),
    blocks: [
      {
        type: "list",
        items: [
          L("Only approved, food-safe cleaning and sanitising chemicals are used, bought from approved suppliers with a current Safety Data Sheet (SDS) on file.", "لا تُستخدم إلا مواد تنظيف وتعقيم معتمدة وآمنة غذائياً، تُشترى من موردين معتمدين مع صحيفة بيانات سلامة (SDS) سارية في الملف."),
          L("Chemicals are kept in their original labelled containers, or in labelled dispensing bottles, in the locked chemical store away from food, packaging and food-contact surfaces.", "تُحفظ الكيماويات في عبواتها الأصلية الموسومة أو في عبوات صرف موسومة، في مخزن الكيماويات المقفل بعيداً عن الطعام والتغليف والأسطح الملامسة للطعام."),
          L("Staff are trained in dilution, use and safe handling before using any chemical.", "يُدرَّب الموظفون على التخفيف والاستخدام والتداول الآمن قبل استخدام أي مادة كيميائية."),
        ],
      },
    ],
  },
  {
    id: "4.4", chapter: "hyg",
    title: L("Pest Control", "مكافحة الآفات"),
    blocks: [
      {
        type: "list",
        items: [
          L("The kitchen has its own contract with a Dubai Municipality-approved pest control company: a routine visit at least monthly and call-out within 24 hours of any sighting.", "للمطبخ عقد خاص مع شركة مكافحة آفات معتمدة من بلدية دبي: زيارة دورية شهرية على الأقل واستجابة خلال 24 ساعة لأي مشاهدة."),
          L("The pest control file holds the contract, the company's trade licence and DM approval, operator certificates, the numbered bait/trap layout map, the list of approved pesticides with SDS, and every service report.", "يضم ملف مكافحة الآفات العقد والرخصة التجارية للشركة وموافقة البلدية وشهادات الفنيين وخريطة مواقع الطعوم/المصائد المرقّمة وقائمة المبيدات المعتمدة مع صحائف السلامة وكل تقارير الخدمة."),
          L("No rodenticide bait stations inside food rooms; insect light traps are placed away from open food and serviced as scheduled.", "لا توضع محطات طعوم القوارض داخل غرف الطعام؛ وتوضع مصائد الحشرات الضوئية بعيداً عن الطعام المكشوف وتُخدم حسب الجدول."),
          L("Service reports state the pesticide, concentration, quantity and application method; findings are trended and actions closed.", "تذكر تقارير الخدمة المبيد والتركيز والكمية وطريقة الاستخدام، وتُتابع النتائج اتجاهياً وتُغلق الإجراءات."),
          L("Staff report any pest activity to the PIC at once. The kitchen coordinates with the building's pest contractor and keeps copies of building service reports.", "يبلّغ الموظفون الشخص المسؤول فوراً عن أي نشاط للآفات. ينسّق المطبخ مع مقاول آفات المبنى ويحتفظ بنسخ من تقارير خدمته."),
          L("Live animals, birds and pets are not allowed on the premises.", "لا يُسمح بالحيوانات الحية والطيور والحيوانات الأليفة في المنشأة."),
        ],
      },
      { type: "records", keys: ["pest"] },
    ],
  },
  {
    id: "4.5", chapter: "hyg",
    title: L("Waste Management", "إدارة النفايات"),
    blocks: [
      {
        type: "list",
        items: [
          L("Bins in food rooms are foot-operated, lidded and lined with thick bags; they are emptied when full and at the end of every day — no waste bag stays inside overnight.", "السلال في غرف الطعام تُفتح بالقدم، ومغطاة، ومبطّنة بأكياس سميكة، وتُفرغ عند امتلائها وفي نهاية كل يوم — لا يبقى كيس نفايات داخلاً خلال الليل."),
          L("Bags are sealed and taken to the building's municipal bin by the waste route; municipal bins are kept closed.", "تُغلق الأكياس وتُنقل إلى حاوية البلدية في المبنى عبر مسار النفايات، وتبقى حاويات البلدية مغلقة."),
          L("Used cooking oil goes to an approved used-oil collector; grease traps are emptied by an approved contractor.", "يذهب زيت الطبخ المستعمل إلى جامع زيوت معتمد، وتُفرَّغ مصائد الدهون بواسطة مقاول معتمد."),
          L("All food disposals are recorded with the reason. QC analyses waste records monthly and brings trends to the HACCP review.", "تُسجَّل كل عمليات إتلاف الطعام مع السبب. تحلّل الجودة سجلات الهدر شهرياً وتعرض الاتجاهات في مراجعة HACCP."),
          L("Disposal caused by a health hazard is reported to the QC Manager and Operations at once. Non-conforming supplier product with a health hazard is notified to Dubai Municipality, disposed of per the DM procedure and the destruction certificate is kept.", "الإتلاف الناتج عن خطر صحي يُبلَّغ عنه مدير الجودة والعمليات فوراً. المنتج غير المطابق من المورد الذي يشكل خطراً صحياً يُبلَّغ لبلدية دبي ويُتلف وفق إجرائها وتُحفظ شهادة الإتلاف."),
        ],
      },
    ],
  },

  /* ═════════════════════════ 5. PERSONNEL ═════════════════════════ */
  {
    id: "5.1", chapter: "ppl",
    title: L("Health & Occupational Health Cards", "الصحة والبطاقات الصحية المهنية"),
    blocks: [
      {
        type: "list",
        items: [
          L("Every food handler, cleaner and driver holds a valid Occupational Health Card (OHC) before starting work; expiry dates are tracked in the system.", "يحمل كل متداول للغذاء وعامل نظافة وسائق بطاقة صحية مهنية سارية قبل بدء العمل، وتُتابع تواريخ انتهائها في النظام."),
          L("Personal hygiene is checked by the shift leader at the start of every shift and recorded.", "يفحص قائد الوردية النظافة الشخصية في بداية كل وردية ويُسجّلها."),
        ],
      },
      { type: "records", keys: ["ohc", "hygiene"] },
    ],
  },
  {
    id: "5.2", chapter: "ppl",
    title: L("Illness Exclusion & Return to Work", "الاستبعاد بسبب المرض والعودة للعمل"),
    blocks: [
      {
        type: "p",
        text: L(
          "Staff must tell the PIC before starting work if they have, or have had in the last 48 hours, any of the following. They are excluded from food handling:",
          "يجب على الموظف إبلاغ الشخص المسؤول قبل بدء العمل إذا كان مصاباً، أو أُصيب خلال آخر 48 ساعة، بأي مما يلي، ويُستبعد من تداول الغذاء:"
        ),
      },
      {
        type: "table",
        head: [L("Condition", "الحالة"), L("Return to food handling", "العودة لتداول الغذاء")],
        rows: [
          [L("Diarrhoea and/or vomiting", "إسهال و/أو استفراغ"), L("48 hours symptom-free", "48 ساعة دون أعراض")],
          [L("Fever with sore throat", "حرارة مع التهاب الحلق"), L("Symptom-free and fit for work", "دون أعراض ولائق للعمل")],
          [L("Jaundice, or diagnosed hepatitis A, typhoid, Salmonella, Shigella, E. coli O157 or norovirus", "يرقان، أو تشخيص التهاب الكبد A أو التيفوئيد أو السالمونيلا أو الشيغيلا أو E. coli O157 أو النوروفيروس"), L("Only with written medical clearance; Dubai Municipality notified where required", "فقط بإذن طبي خطي، مع إبلاغ بلدية دبي عند اللزوم")],
          [L("Infected skin lesions, boils, discharge from eyes, ears or nose", "التهابات جلدية، دمامل، إفرازات من العين أو الأذن أو الأنف"), L("Healed, or moved to non-food duties", "بعد الشفاء، أو النقل لمهام غير غذائية")],
        ],
      },
      {
        type: "p",
        text: L(
          "The PIC records the exclusion and, before the person returns, the return-to-work clearance.",
          "يسجّل الشخص المسؤول الاستبعاد، ويسجّل إذن العودة للعمل قبل عودة الموظف."
        ),
      },
      { type: "records", keys: ["sickness", "returnToWork"] },
    ],
  },
  {
    id: "5.3", chapter: "ppl",
    title: L("Cuts & Wounds", "الجروح"),
    blocks: [
      {
        type: "p",
        text: L(
          "Food handlers with infected cuts or wounds do not handle food or food-contact items. Clean cuts are covered with a brightly coloured (blue), waterproof, detectable dressing and a glove; a lost dressing is reported immediately and the food it may have fallen into is discarded.",
          "لا يتداول العاملون ذوو الجروح الملتهبة الطعام أو الأدوات الملامسة له. تُغطى الجروح النظيفة بضماد ملوّن زاهٍ (أزرق) مقاوم للماء وقابل للكشف مع قفاز، ويُبلَّغ فوراً عن فقدان الضماد ويُتلف الطعام الذي قد يكون سقط فيه."
        ),
      },
    ],
  },
  {
    id: "5.4", chapter: "ppl",
    title: L("Hand-Washing", "غسل اليدين"),
    blocks: [
      {
        type: "p",
        text: L(
          "Hands are washed with soap and warm water for at least 20 seconds and dried with a paper towel:",
          "تُغسل اليدان بالصابون والماء الدافئ لمدة 20 ثانية على الأقل وتُجففان بمنشفة ورقية:"
        ),
      },
      {
        type: "list", columns: 2,
        items: [
          L("Before starting work and after every break", "قبل بدء العمل وبعد كل استراحة"),
          L("Before handling ready-to-eat food", "قبل تداول الطعام الجاهز للأكل"),
          L("After handling raw meat, poultry, eggs or unwashed produce", "بعد تداول اللحوم أو الدواجن النيئة أو البيض أو الخضار غير المغسولة"),
          L("After using the toilet", "بعد استخدام دورة المياه"),
          L("After touching hair, face, nose or mouth; after coughing or sneezing", "بعد لمس الشعر أو الوجه أو الأنف أو الفم؛ وبعد السعال أو العطس"),
          L("After eating, drinking or smoking", "بعد الأكل أو الشرب أو التدخين"),
          L("After handling waste, cleaning chemicals or dirty equipment", "بعد تداول النفايات أو مواد التنظيف أو المعدات المتسخة"),
          L("After handling money, phones or delivery packaging", "بعد لمس النقود أو الهواتف أو تغليف التوصيل"),
          L("After changing a dressing or touching a wound", "بعد تغيير ضماد أو لمس جرح"),
          L("Before putting on and after removing gloves", "قبل لبس القفازات وبعد خلعها"),
        ],
      },
    ],
  },
  {
    id: "5.5", chapter: "ppl",
    title: L("Good Manufacturing Practice Rules", "قواعد ممارسات التصنيع الجيدة"),
    blocks: [
      { type: "h", text: L("Food handlers", "متداولو الغذاء") },
      {
        type: "list",
        items: [
          L("Clean uniform and apron changed daily; hair fully covered with a hairnet; beard covered with a beard net.", "زي نظيف ومريلة تُغيَّر يومياً؛ الشعر مغطى بالكامل بشبكة؛ واللحية مغطاة بشبكة لحية."),
          L("No jewellery except a plain wedding band, no watches, no false nails, nail polish or strong perfume; nails short and clean.", "لا مجوهرات باستثناء خاتم زواج أملس، ولا ساعات، ولا أظافر صناعية أو طلاء أظافر أو عطور قوية؛ والأظافر قصيرة ونظيفة."),
          L("No eating, drinking, smoking, chewing gum, spitting or mobile phone use in food rooms; personal items stay in lockers.", "لا أكل ولا شرب ولا تدخين ولا علكة ولا بصق ولا استخدام للهاتف في غرف الطعام؛ وتبقى المتعلقات الشخصية في الخزائن."),
          L("Do not lick fingers to open bags or separate wrapping; do not touch nose, hair or face while working.", "عدم لعق الأصابع لفتح الأكياس أو فصل أوراق التغليف؛ وعدم لمس الأنف أو الشعر أو الوجه أثناء العمل."),
          L("Gloves are changed after touching anything other than the food being prepared (doors, trolleys, phones).", "تُغيَّر القفازات بعد لمس أي شيء غير الطعام المحضّر (الأبواب، العربات، الهواتف)."),
          L("No food, crates or bags on the floor; racks are loaded top to bottom and unloaded bottom to top; bins and drains are kept covered.", "لا طعام ولا صناديق ولا أكياس على الأرض؛ تُحمَّل الرفوف من الأعلى للأسفل وتُفرغ من الأسفل للأعلى؛ وتبقى السلال والمصارف مغطاة."),
          L("Equipment is checked before use to confirm it was cleaned.", "تُفحص المعدات قبل الاستخدام للتأكد من تنظيفها."),
        ],
      },
      { type: "h", text: L("Maintenance staff, visitors and contractors", "موظفو الصيانة والزوار والمقاولون") },
      {
        type: "list",
        items: [
          L("Enter food rooms only with the PIC's permission, after signing the visitor log and health questionnaire.", "يدخلون غرف الطعام بإذن الشخص المسؤول فقط، بعد التوقيع في سجل الزوار واستبيان الصحة."),
          L("Wear a clean coat or overall, hairnet, beard net and overshoes; wash hands on entry.", "يرتدون معطفاً أو بدلة نظيفة وشبكة شعر وشبكة لحية وأغطية أحذية، ويغسلون أيديهم عند الدخول."),
          L("Follow the same rules on jewellery, eating, drinking and smoking as food handlers.", "يلتزمون بقواعد المجوهرات والأكل والشرب والتدخين نفسها المطبقة على متداولي الغذاء."),
        ],
      },
    ],
  },
  {
    id: "5.6", chapter: "ppl",
    title: L("Training & Competence", "التدريب والكفاءة"),
    blocks: [
      {
        type: "table",
        head: [L("Who", "من"), L("Training", "التدريب"), L("When", "متى")],
        rows: [
          [L("All new staff (incl. drivers & cleaners)", "كل الموظفين الجدد (بما فيهم السائقون وعمال النظافة)"), L("Induction: hygiene rules, hand-washing, illness reporting, allergens, their station's CCPs and records", "تدريب تعريفي: قواعد النظافة، غسل اليدين، الإبلاغ عن المرض، مسببات الحساسية، نقاط التحكم الحرجة والسجلات في محطتهم"), L("Before starting work", "قبل بدء العمل")],
          [L("All food handlers", "كل متداولي الغذاء"), L("EFST (Dubai Municipality Essential Food Safety Training)", "تدريب EFST (التدريب الأساسي على سلامة الغذاء من بلدية دبي)"), L("Within the period set by DM; renewed before expiry", "خلال المدة التي تحددها البلدية؛ ويُجدد قبل الانتهاء")],
          [L("PIC and shift leaders", "الشخص المسؤول وقادة الورديات"), L("PIC certification", "شهادة PIC"), L("Before acting as PIC", "قبل القيام بدور الشخص المسؤول")],
          [L("HACCP team", "فريق HACCP"), L("HACCP principles (team leader: advanced level)", "مبادئ HACCP (قائد الفريق: مستوى متقدم)"), L("On appointment; refresher every 3 years", "عند التعيين؛ وتجديد كل 3 سنوات")],
          [L("All staff", "كل الموظفين"), L("Refresher on GMP, cleaning chemicals, CCP monitoring and corrective actions", "تحديث في ممارسات التصنيع الجيدة، مواد التنظيف، مراقبة نقاط التحكم الحرجة والإجراءات التصحيحية"), L("Every 6 months and after any change or audit finding", "كل 6 أشهر وبعد أي تغيير أو ملاحظة تدقيق")],
        ],
      },
      {
        type: "p",
        text: L(
          "Effectiveness is checked with a short test after each session and by observation at work. Training records (date, topic, trainer, attendees, result) are kept in the system.",
          "تُقاس الفاعلية باختبار قصير بعد كل جلسة وبالملاحظة أثناء العمل. تُحفظ سجلات التدريب (التاريخ، الموضوع، المدرب، الحضور، النتيجة) في النظام."
        ),
      },
      { type: "records", keys: ["training", "certificates"] },
    ],
  },

  /* ═════════════════════════ 6. MANAGEMENT PROCEDURES ═════════════════════════ */
  {
    id: "6.1", chapter: "sys",
    title: L("Traceability & Recall", "التتبع والاستدعاء"),
    blocks: [
      {
        type: "p",
        text: L(
          "Every batch produced is traceable one step back and one step forward: raw material lots and suppliers (receiving log) → production batch (traceability log: product, date, time, batch) → branch or order (driver trip record). Distribution records are kept longer than the shelf life of the product and for at least 2 years.",
          "كل دفعة منتجة قابلة للتتبع خطوة للخلف وخطوة للأمام: دفعات المواد الخام والموردون (سجل الاستلام) ← دفعة الإنتاج (سجل التتبع: المنتج، التاريخ، الوقت، الدفعة) ← الفرع أو الطلب (سجل رحلة السائق). تُحفظ سجلات التوزيع مدة أطول من صلاحية المنتج ولمدة سنتين على الأقل."
        ),
      },
      { type: "h", text: L("Recall team", "فريق الاستدعاء") },
      { type: "register", key: "recallTeam" },
      { type: "h", text: L("Recall procedure", "إجراء الاستدعاء") },
      {
        type: "list", ordered: true,
        items: [
          L("Anyone who suspects unsafe product informs the Recall Coordinator (HACCP Team Leader) at once.", "كل من يشتبه بوجود منتج غير آمن يبلّغ منسق الاستدعاء (قائد فريق HACCP) فوراً."),
          L("The team meets within 1 hour, identifies the product, batches and quantities, and decides the class and depth (branch level or consumer level).", "يجتمع الفريق خلال ساعة، ويحدد المنتج والدفعات والكميات، ويقرر الفئة والعمق (مستوى الفروع أو مستوى المستهلك)."),
          L("Branches holding the product are told by phone and in writing to stop sale and isolate it; delivery customers are contacted where the hazard requires.", "تُبلَّغ الفروع التي لديها المنتج هاتفياً وخطياً بإيقاف البيع وعزله، ويُتواصل مع عملاء التوصيل عندما يتطلب الخطر ذلك."),
          L("Dubai Municipality (and the Abu Dhabi authority for Abu Dhabi branches) is notified when the product is a risk to consumers.", "تُبلَّغ بلدية دبي (والجهة المختصة في أبوظبي لفروع أبوظبي) عندما يشكّل المنتج خطراً على المستهلكين."),
          L("Recovered and remaining stock is quarantined, reconciled against production quantities and disposed of under the authority's instructions.", "يُعزل المخزون المسترجع والمتبقي، ويُطابق مع كميات الإنتاج، ويُتلف وفق تعليمات الجهة المختصة."),
          L("The root cause is found, corrective action taken, and the recall reviewed for effectiveness (target: 100% of affected stock accounted for).", "يُحدد السبب الجذري ويُتخذ الإجراء التصحيحي وتُراجع فعالية الاستدعاء (الهدف: حصر 100% من المخزون المتأثر)."),
        ],
      },
      {
        type: "p",
        text: L(
          "A mock recall on one production batch is run at least once a year; the target is to trace and account for 100% of the batch within 4 hours.",
          "يُجرى استدعاء تجريبي على دفعة إنتاج مرة سنوياً على الأقل، والهدف تتبع الدفعة وحصرها بنسبة 100% خلال 4 ساعات."
        ),
      },
      { type: "records", keys: ["traceability", "mockRecall", "realRecall"] },
    ],
  },
  {
    id: "6.2", chapter: "sys",
    title: L("Complaint Handling", "معالجة الشكاوى"),
    blocks: [
      {
        type: "list",
        items: [
          L("Complaints from branches, delivery customers and platforms are logged the same day with product, batch, date and details.", "تُسجَّل الشكاوى الواردة من الفروع وعملاء التوصيل والمنصات في اليوم نفسه مع المنتج والدفعة والتاريخ والتفاصيل."),
          L("Food-safety complaints (illness, foreign body, allergen) are escalated to the QC Manager at once; retained samples and records for the batch are checked.", "تُصعَّد شكاوى سلامة الغذاء (مرض، جسم غريب، حساسية) إلى مدير الجودة فوراً، وتُفحص العينات المحفوظة وسجلات الدفعة."),
          L("Each complaint is investigated, answered and closed with a corrective action where needed; trends are reviewed at the HACCP review.", "يُحقق في كل شكوى ويُرد عليها وتُغلق بإجراء تصحيحي عند اللزوم، وتُراجع الاتجاهات في مراجعة HACCP."),
        ],
      },
      { type: "records", keys: ["complaints"] },
    ],
  },
  {
    id: "6.3", chapter: "sys",
    title: L("Corrections & Corrective Actions", "التصحيحات والإجراءات التصحيحية"),
    blocks: [
      {
        type: "table",
        head: [L("Step", "الخطوة"), L("What happens", "ما يحدث"), L("Who", "من")],
        rows: [
          [L("1. Correction", "1. التصحيح"), L("Apply the pre-set action in the HACCP plan at once: re-cook, re-chill, re-sanitise, hold or discard the affected product.", "تطبيق الإجراء المحدد مسبقاً في خطة HACCP فوراً: إعادة الطبخ، إعادة التبريد، إعادة التعقيم، حجز المنتج المتأثر أو إتلافه."), L("Cook / PIC", "الطاهي / الشخص المسؤول")],
          [L("2. Record", "2. التسجيل"), L("Write the deviation and the action on the monitoring record.", "كتابة الانحراف والإجراء على سجل المراقبة."), L("Person monitoring", "القائم بالمراقبة")],
          [L("3. Product decision", "3. قرار المنتج"), L("Held product is released only by the QC Manager / PIC after evaluation.", "لا يُفرج عن المنتج المحجوز إلا مدير الجودة / الشخص المسؤول بعد التقييم."), L("QC Manager", "مدير الجودة")],
          [L("4. Corrective action", "4. الإجراء التصحيحي"), L("For a CCP deviation, a repeated OPRP deviation, an audit finding or a complaint, raise a Non-Conformance Report: root cause, action, owner, due date.", "عند انحراف نقطة حرجة أو تكرار انحراف OPRP أو ملاحظة تدقيق أو شكوى، يُفتح تقرير عدم مطابقة: السبب الجذري، الإجراء، المسؤول، الموعد."), L("HACCP Team Leader", "قائد فريق HACCP")],
          [L("5. Verify & close", "5. التحقق والإغلاق"), L("Confirm the action worked before closing the NCR; review the HACCP plan if needed.", "التأكد من فعالية الإجراء قبل إغلاق التقرير، ومراجعة خطة HACCP عند اللزوم."), L("HACCP Team Leader", "قائد فريق HACCP")],
        ],
      },
      { type: "records", keys: ["ncr"] },
    ],
  },
  {
    id: "6.4", chapter: "sys",
    title: L("Verification Schedule", "جدول التحقق"),
    blocks: [
      {
        type: "table",
        head: [L("Activity", "النشاط"), L("Frequency", "التكرار"), L("Responsible", "المسؤول")],
        rows: [
          [L("Review and sign CCP / OPRP monitoring records", "مراجعة سجلات مراقبة CCP / OPRP وتوقيعها"), L("Daily", "يومياً"), L("PIC", "الشخص المسؤول")],
          [L("Verification of records and on-the-spot checks of CCPs", "التحقق من السجلات وفحص نقاط التحكم الحرجة ميدانياً"), L("Weekly", "أسبوعياً"), L("QC officer / QC Manager", "مسؤول الجودة / مدير الجودة")],
          [L("Thermometer calibration check", "فحص معايرة موازين الحرارة"), L("Weekly", "أسبوعياً"), L("QC officer", "مسؤول الجودة")],
          [L("Microbiological testing of finished products", "الفحص الميكروبيولوجي للمنتجات النهائية"), L("Monthly", "شهرياً"), L("QC Manager (accredited lab)", "مدير الجودة (مختبر معتمد)")],
          [L("Environmental swabs of food-contact surfaces and hands", "مسحات بيئية للأسطح الملامسة للطعام والأيدي"), L("Monthly", "شهرياً"), L("QC Manager", "مدير الجودة")],
          [L("Internal audit of the HACCP system", "التدقيق الداخلي لنظام HACCP"), L("Every 3 months and after any change", "كل 3 أشهر وبعد أي تغيير"), L("HACCP Team Leader", "قائد فريق HACCP")],
          [L("Third-party audit (DM-approved auditor)", "تدقيق طرف ثالث (مدقق معتمد من البلدية)"), L("Yearly", "سنوياً"), L("Top Management", "الإدارة العليا")],
          [L("HACCP / management review", "مراجعة HACCP / الإدارة"), L("Yearly and after changes or CCP failures", "سنوياً وبعد التغييرات أو إخفاقات نقاط التحكم الحرجة"), L("Executive Manager", "المدير التنفيذي")],
        ],
      },
    ],
  },
  {
    id: "6.5", chapter: "sys",
    title: L("Product & Environmental Testing Plan", "خطة فحص المنتجات والبيئة"),
    blocks: [
      {
        type: "table",
        head: [L("Sample", "العينة"), L("Tests", "الفحوصات"), L("Frequency", "التكرار"), L("Acceptance", "القبول")],
        rows: [
          [L("Cooked main course (rotating products)", "طبق رئيسي مطبوخ (منتجات بالتناوب)"), L("TPC, Enterobacteriaceae / coliforms, E. coli, S. aureus, B. cereus, Salmonella", "العد الكلي، البكتيريا المعوية / القولونيات، E. coli، S. aureus، B. cereus، السالمونيلا"), L("Monthly", "شهرياً"), "GSO 1016"],
          [L("Salads and mezze (rotating products)", "سلطات ومقبلات (منتجات بالتناوب)"), L("TPC, coliforms, E. coli, S. aureus, Salmonella, Listeria monocytogenes", "العد الكلي، القولونيات، E. coli، S. aureus، السالمونيلا، الليستيريا"), L("Monthly", "شهرياً"), "GSO 1016"],
          [L("End-of-shelf-life samples", "عينات نهاية الصلاحية"), L("As for the product group", "حسب مجموعة المنتج"), L("Yearly per product group and on recipe change", "سنوياً لكل مجموعة وعند تغيير الوصفة"), "GSO 1016"],
          [L("Food-contact surfaces, boards, hands", "الأسطح الملامسة للطعام، الألواح، الأيدي"), L("TPC / coliforms swabs (or ATP)", "مسحات العد الكلي / القولونيات (أو ATP)"), L("Monthly", "شهرياً"), L("Lab / internal limits", "حدود المختبر / الحدود الداخلية")],
          [L("Kitchen tap water", "مياه صنبور المطبخ"), L("Coliforms, E. coli, TPC", "القولونيات، E. coli، العد الكلي"), L("Every 6 months", "كل 6 أشهر"), L("Drinking-water standard", "مواصفة مياه الشرب")],
        ],
      },
      {
        type: "p",
        text: L(
          "An unsatisfactory result triggers a re-sample, review of the batch records and process, and a Non-Conformance Report.",
          "النتيجة غير المرضية تستدعي إعادة أخذ العينة ومراجعة سجلات الدفعة والعملية وفتح تقرير عدم مطابقة."
        ),
      },
      { type: "records", keys: ["water"] },
    ],
  },
  {
    id: "6.6", chapter: "sys",
    title: L("Internal Audit", "التدقيق الداخلي"),
    blocks: [
      {
        type: "list",
        items: [
          L("The HACCP Team Leader audits the whole system every 3 months against an internal audit checklist and the audit plan, and also after any change to process or procedures.", "يدقق قائد فريق HACCP النظام كاملاً كل 3 أشهر وفق قائمة تدقيق داخلي وخطة التدقيق، وكذلك بعد أي تغيير في العملية أو الإجراءات."),
          L("An external consultant carries out an independent internal audit once a year.", "يُجري مستشار خارجي تدقيقاً داخلياً مستقلاً مرة سنوياً."),
          L("Findings are reported to the Executive Manager; each one gets a corrective action, owner and due date, and is verified before closing.", "تُرفع النتائج إلى المدير التنفيذي، ولكل ملاحظة إجراء تصحيحي ومسؤول وموعد، ويُتحقق منها قبل الإغلاق."),
        ],
      },
      { type: "records", keys: ["internalAudit"] },
    ],
  },
  {
    id: "6.7", chapter: "sys",
    title: L("Control of Documents & Records", "ضبط الوثائق والسجلات"),
    blocks: [
      {
        type: "list",
        items: [
          L("Records are made at the time of the activity, legible, complete, and signed by the person who did the check; corrections are struck through and initialled — never erased.", "تُنشأ السجلات وقت تنفيذ النشاط، وتكون مقروءة ومكتملة وموقعة من منفّذ الفحص؛ وتُصحّح بالشطب والتوقيع — لا بالمسح أبداً."),
          L("Electronic records in this system carry the user, date and time of entry; access is controlled by user permissions.", "تحمل السجلات الإلكترونية في هذا النظام اسم المستخدم وتاريخ ووقت الإدخال، والوصول إليها مضبوط بصلاحيات المستخدمين."),
          L("Retention: monitoring and verification records at least 2 years (and longer than the product shelf life); audit reports at least 4 years; training records for the duration of employment plus 2 years.", "مدة الحفظ: سجلات المراقبة والتحقق سنتان على الأقل (وأطول من صلاحية المنتج)؛ تقارير التدقيق 4 سنوات على الأقل؛ سجلات التدريب طوال مدة الخدمة وسنتين بعدها."),
          L("Auditors and authorised officers have full access to records; customers only with the Executive Manager's approval.", "للمدققين والمفتشين المخوّلين اطلاع كامل على السجلات، وللعملاء فقط بموافقة المدير التنفيذي."),
        ],
      },
      { type: "recordsIndex" },
    ],
  },
  {
    id: "6.8", chapter: "sys",
    title: L("HACCP / Management Review", "مراجعة HACCP / الإدارة"),
    blocks: [
      {
        type: "p",
        text: L(
          "The HACCP team and Top Management review the system at least once a year, after any CCP failure, and before any significant change (new product, recipe, equipment, supplier or site). Minutes are signed by all attendees. The agenda covers at least:",
          "يراجع فريق HACCP والإدارة العليا النظام مرة سنوياً على الأقل، وبعد أي إخفاق في نقطة تحكم حرجة، وقبل أي تغيير جوهري (منتج أو وصفة أو معدات أو مورد أو موقع جديد). يوقع جميع الحضور على المحضر. يغطي جدول الأعمال على الأقل:"
        ),
      },
      {
        type: "list", columns: 2,
        items: [
          L("Actions from the last review", "إجراءات المراجعة السابقة"),
          L("CCP / OPRP deviations and trends", "انحرافات CCP / OPRP واتجاهاتها"),
          L("Verification and laboratory results", "نتائج التحقق والمختبر"),
          L("Internal, external and DM audit / inspection results", "نتائج التدقيق الداخلي والخارجي وتفتيش البلدية"),
          L("Complaints and recalls", "الشكاوى وحالات الاستدعاء"),
          L("Supplier performance", "أداء الموردين"),
          L("Training and competence", "التدريب والكفاءة"),
          L("Changes in law, products, process or site", "التغييرات في القوانين أو المنتجات أو العملية أو الموقع"),
          L("Resources needed", "الموارد المطلوبة"),
          L("Improvement actions and next review date", "إجراءات التحسين وموعد المراجعة القادمة"),
        ],
      },
      { type: "records", keys: ["mrm", "changes"] },
    ],
  },
  {
    id: "6.9", chapter: "sys",
    title: L("Food Safety Culture", "ثقافة سلامة الغذاء"),
    blocks: [
      {
        type: "list",
        items: [
          L("Management shows commitment by being present on the floor, acting on concerns and providing resources.", "تُظهر الإدارة التزامها بالتواجد في موقع العمل، والتصرف بناءً على الملاحظات، وتوفير الموارد."),
          L("Every employee is told they may stop production when food safety is at risk, and is protected when they report a problem.", "يُبلَّغ كل موظف أن من حقه إيقاف الإنتاج عند وجود خطر على سلامة الغذاء، وأنه محمي عند إبلاغه عن مشكلة."),
          L("Food safety is discussed in shift briefings; good practice is recognised.", "تُناقش سلامة الغذاء في اجتماعات بداية الوردية، وتُقدَّر الممارسات الجيدة."),
          L("Culture is measured yearly (staff survey, audit observations, near-miss reports) and discussed at the HACCP review.", "تُقاس الثقافة سنوياً (استبيان الموظفين، ملاحظات التدقيق، تقارير الحوادث الوشيكة) وتُناقش في مراجعة HACCP."),
        ],
      },
    ],
  },
  {
    id: "6.10", chapter: "sys",
    title: L("Food Defence & Food Fraud", "الدفاع الغذائي والغش الغذائي"),
    blocks: [
      {
        type: "list",
        items: [
          L("Access to the kitchen is limited to authorised staff; visitors and contractors are signed in and accompanied.", "يقتصر دخول المطبخ على الموظفين المخوّلين، ويُسجَّل الزوار والمقاولون ويُرافَقون."),
          L("Stores, chemicals and the dispatch area are locked when unattended; delivery bags and branch crates are sealed.", "تُقفل المخازن والكيماويات ومنطقة الإرسال عند عدم وجود أحد، وتُختم حقائب التوصيل وصناديق الفروع."),
          L("High-risk ingredients for fraud (spices, oils, meat species, halal status) are bought only from approved suppliers with certificates and checked at receiving.", "المكونات المعرضة للغش (البهارات، الزيوت، نوع اللحم، حالة الحلال) تُشترى من موردين معتمدين بشهادات فقط وتُفحص عند الاستلام."),
          L("The company Food Defence Plan (TACCP / VACCP) applies to this site.", "تنطبق خطة الدفاع الغذائي للشركة (TACCP / VACCP) على هذا الموقع."),
        ],
      },
      { type: "records", keys: ["foodDefense"] },
    ],
  },
  {
    id: "6.11", chapter: "sys",
    title: L("Emergency Preparedness", "الاستعداد للطوارئ"),
    blocks: [
      {
        type: "table",
        head: [L("Situation", "الحالة"), L("Immediate action", "الإجراء الفوري")],
        rows: [
          [L("Power failure", "انقطاع الكهرباء"), L("Keep chiller and freezer doors closed; record temperatures every 30 minutes; stop cooking for chilling; after 2 hours above 5°C apply 3.4; inform the landlord and Operations.", "إبقاء أبواب المبردات والفريزر مغلقة؛ تسجيل الحرارة كل 30 دقيقة؛ إيقاف الطبخ المعدّ للتبريد؛ بعد ساعتين فوق 5°م يُطبّق البند 3.4؛ إبلاغ المالك والعمليات.")],
          [L("Blast chiller breakdown", "عطل المبرّد السريع"), L("Switch to the back-up cooling method (3.11) and reduce batch sizes; call maintenance.", "التحول إلى طريقة التبريد البديلة (3.11) وتقليل حجم الدفعات؛ وطلب الصيانة.")],
          [L("Water interruption or contamination", "انقطاع المياه أو تلوثها"), L("Stop production and washing; use bottled water for drinking only; restart after supply is restored and, if contaminated, after a satisfactory test.", "إيقاف الإنتاج والغسيل؛ استخدام المياه المعبأة للشرب فقط؛ الاستئناف بعد عودة الإمداد، وبعد فحص مُرضٍ إن كانت ملوثة.")],
          [L("Pest infestation", "انتشار الآفات"), L("Stop production in the affected area, discard exposed food, call the pest contractor, clean and disinfect before restart.", "إيقاف الإنتاج في المنطقة المتأثرة، وإتلاف الطعام المكشوف، واستدعاء مقاول الآفات، والتنظيف والتعقيم قبل الاستئناف.")],
          [L("Suspected food-poisoning complaint", "شكوى اشتباه تسمم غذائي"), L("Retain samples and records, inform the QC Manager, follow 6.2 and notify the authority as required.", "حفظ العينات والسجلات، وإبلاغ مدير الجودة، واتباع البند 6.2، وإبلاغ الجهة المختصة حسب الحاجة.")],
          [L("Fire, flood or building emergency", "حريق أو فيضان أو طارئ في المبنى"), L("Evacuate per the building plan; afterwards assess all food and equipment, discard anything exposed, clean before restart.", "الإخلاء وفق خطة المبنى؛ وبعدها تقييم كل الطعام والمعدات وإتلاف أي شيء تعرّض، والتنظيف قبل الاستئناف.")],
        ],
      },
    ],
  },
];
