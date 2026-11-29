// src/pages/training/trainingSeed.js
// 🌱 Starting material for the built-in trainings — SEED DATA ONLY.
// Nothing reads this to run a training: Training Admin's "convert to data"
// copies it into training_config / training_questions / training_reference,
// and from then on every page reads the server (see trainingCatalog.js).
// Until that conversion is done, trainingCatalog falls back to it so a fresh
// install still works.

export const SEED_MODULES = [
  "Personnel Hygiene",
  "GHP / Cleaning & Sanitation",
  "Receiving",
  "Storage",
  "Time & Temperature / CCP",
  "HACCP Basics",
  "Allergen Control",
  "Cross Contamination Control",
  "Chemical Safety (Food + OHS)",
  "Pest Control Awareness",
  "Waste Management",
  "OHS: PPE & Safe Work",
  "OHS: Knife Safety",
  "OHS: Manual Handling",
  "OHS: Loading & Unloading",
  "OHS: Fire Safety & Emergency",
  "OHS: First Aid & Incident Reporting",
  "TESTO OIL — Oil Quality Test",
  "Quality System Usage",
];

/* Older session-sheet bank ({ en, ar } packs). QUIZ_BANK in
   TrainingSessionsList.helpers.js is the richer seed and wins when both exist. */
export const SEED_QUESTION_BANK = {
  "Personnel Hygiene": {
    en: [
      { q: "What is the ideal water temperature for effective handwashing?", options: ["Any temperature is fine", "Cold water only (below 15°C)", "Warm water (38–45°C)"], correct: 2 },
      { q: "Why are BLUE plasters used in food production?", options: ["They are cheaper", "Blue is rare in food — easy to detect if it falls off", "Blue kills bacteria"], correct: 1 },
      { q: "How long must a food handler wait after illness symptoms stop before returning to work?", options: ["24 hours", "At least 48 hours + medical clearance", "Only until they feel better"], correct: 1 },
      { q: "Hand sanitizer should be used:", options: ["Instead of handwashing to save time", "After proper handwashing as an additional step", "Only when soap is unavailable"], correct: 1 },
      { q: "After sneezing while handling food, you must:", options: ["Continue working after wiping with glove", "Step away → change mask → full handwash → change gloves", "Just change gloves"], correct: 1 },
      { q: "Gloves must be replaced:", options: ["Only when visibly torn", "Every hour or when torn/task changes — with handwash before wearing", "At the end of the shift only"], correct: 1 },
      { q: "A food handler with diarrhea must:", options: ["Continue working with extra gloves", "Report to supervisor and be excluded for ≥48 hrs after symptoms stop", "Just avoid handling ready-to-eat food"], correct: 1 },
      { q: "Nail polish is NOT allowed for food handlers because:", options: ["It is against fashion rules", "It can flake off into food and harbour bacteria", "It is expensive"], correct: 1 },
      { q: "Personal mobile phones in production areas are:", options: ["Allowed if kept in pocket", "Strictly forbidden — must be kept in lockers outside", "Allowed only for supervisors"], correct: 1 },
      { q: "Before entering the toilet, a food handler must:", options: ["Remove apron and discard gloves", "Keep apron on but wash hands inside", "Take off only gloves"], correct: 0 },
    ],
    ar: [
      { q: "ما هي درجة حرارة الماء المثالية لغسل اليدين الفعّال؟", options: ["أي درجة حرارة تكفي", "ماء بارد فقط (أقل من 15°C)", "ماء دافئ (38–45°C)"], correct: 2 },
      { q: "لماذا يُستخدم الضماد الأزرق في مناطق إنتاج الغذاء؟", options: ["أرخص ثمناً", "الأزرق نادر في الطعام — سهل الكشف إذا سقط", "اللون الأزرق يقتل البكتيريا"], correct: 1 },
      { q: "كم يجب أن ينتظر متداول الغذاء بعد توقف أعراض المرض قبل العودة؟", options: ["24 ساعة", "48 ساعة على الأقل + شهادة طبية", "فقط حتى يشعر بتحسن"], correct: 1 },
      { q: "معقم اليدين يُستخدم:", options: ["بدلاً عن الغسل لتوفير الوقت", "بعد الغسل الكامل كخطوة إضافية", "فقط عند عدم توفر الصابون"], correct: 1 },
      { q: "بعد العطاس أثناء العمل بالغذاء يجب:", options: ["الاستمرار بعد مسح القفاز", "ابتعد ← غيّر الكمامة ← اغسل اليدين ← غيّر القفازات", "تغيير القفازات فقط"], correct: 1 },
      { q: "يجب استبدال القفازات:", options: ["فقط عند التلف الظاهر", "كل ساعة أو عند التلف/تغيير المهمة مع غسل اليدين", "في نهاية الشفت فقط"], correct: 1 },
      { q: "متداول الغذاء الذي يعاني من إسهال يجب أن:", options: ["يستمر بالعمل مع قفازات إضافية", "يُبلّغ المشرف ويُستبعد ≥48 ساعة بعد التوقف", "يتجنب فقط الأطعمة الجاهزة"], correct: 1 },
      { q: "ممنوع طلاء الأظافر لمتداولي الغذاء لأنه:", options: ["يخالف قواعد المظهر", "قد يتقشر في الطعام ويحجب البكتيريا", "مكلف"], correct: 1 },
      { q: "الموبايل الشخصي في مناطق الإنتاج:", options: ["مسموح في الجيب", "ممنوع تماماً — يُحفظ في الخزانة خارجاً", "مسموح فقط للمشرفين"], correct: 1 },
      { q: "قبل دخول الحمام على متداول الغذاء:", options: ["خلع المريول ورمي القفازات", "الإبقاء على المريول وغسل اليدين داخلاً", "خلع القفازات فقط"], correct: 0 },
    ],
  },
  "GHP / Cleaning & Sanitation": {
    en: [
      { q: "What is the correct order for cleaning?", options: ["Rinse → detergent → scrub → rinse → sanitize", "Sanitize first", "Only rinse with water"], correct: 0 },
      { q: "Sanitizer contact time means:", options: ["Time needed on surface to work", "Time to dry hands", "Time to store chemical"], correct: 0 },
      { q: "Why is color coding used?", options: ["Decoration", "Reduce cross contamination", "Save money"], correct: 1 },
      { q: "What should be done after a spill of raw meat juices?", options: ["Ignore", "Clean + sanitize immediately", "Cover with paper only"], correct: 1 },
      { q: "Tools must be stored:", options: ["On the floor", "Clean, dry, and off the floor", "Inside chemical cabinet"], correct: 1 },
    ],
    ar: [
      { q: "ما هو التسلسل الصحيح للتنظيف؟", options: ["شطف→منظف→فرك→شطف→تعقيم", "تعقيم أولاً", "شطف بالماء فقط"], correct: 0 },
      { q: "زمن التماس للمعقم يعني:", options: ["الوقت اللازم ليعمل المعقم على السطح", "وقت تجفيف اليد", "وقت تخزين الكيميائي"], correct: 0 },
      { q: "لماذا نستخدم نظام الألوان للأدوات؟", options: ["للزينة", "لتقليل التلوث المتبادل", "لتقليل التكلفة"], correct: 1 },
      { q: "ماذا نفعل بعد انسكاب عصارة لحم نيء؟", options: ["لا شيء", "تنظيف وتعقيم فوراً", "تغطية بورق فقط"], correct: 1 },
      { q: "يجب حفظ الأدوات:", options: ["على الأرض", "نظيفة وجافة وبعيدة عن الأرض", "داخل خزانة المواد الكيميائية"], correct: 1 },
    ],
  },
  Receiving: {
    en: [
      { q: "Most important checks during receiving:", options: ["Color only", "Temperature + dates + condition", "Packaging only"], correct: 1 },
      { q: "If temperature is out of spec:", options: ["Accept", "Reject/hold & inform QA", "Sell quickly"], correct: 1 },
      { q: "Product label verification is:", options: ["Optional", "Mandatory", "Monthly only"], correct: 1 },
      { q: "If packaging is damaged:", options: ["Accept normally", "Hold/reject depending on risk", "Open and smell"], correct: 1 },
      { q: "FEFO means:", options: ["First Expire First Out", "First Enter First Out", "Freeze Everything For Output"], correct: 0 },
    ],
    ar: [
      { q: "أهم شيء عند الاستلام:", options: ["اللون فقط", "الحرارة + الصلاحية + الحالة", "التغليف فقط"], correct: 1 },
      { q: "إذا كانت الحرارة غير مطابقة:", options: ["نقبلها", "نرفض/نعزل ونبلغ QA", "نبيع بسرعة"], correct: 1 },
      { q: "التحقق من اللابل:", options: ["اختياري", "ضروري", "مرة بالشهر"], correct: 1 },
      { q: "عند وجود تلف في التغليف:", options: ["نستلم عادي", "نعزل/نرفض حسب الخطورة", "نفتح ونشم"], correct: 1 },
      { q: "معنى FEFO:", options: ["الأقرب انتهاء يُستخدم أولاً", "الأقدم دخولًا يُستخدم أولاً", "جمّد كل شيء"], correct: 0 },
    ],
  },
  Storage: {
    en: [
      { q: "FEFO system means:", options: ["Nearest expiry used first", "Oldest production used last", "No order"], correct: 0 },
      { q: "Expired products must be:", options: ["Kept on display", "Segregated/identified then disposed", "Moved to freezer"], correct: 1 },
      { q: "Chemicals can be stored with food:", options: ["Yes", "No", "Depends on quantity"], correct: 1 },
      { q: "Products inside chiller should be:", options: ["Uncovered", "Covered/protected", "Only covered in summer"], correct: 1 },
      { q: "Typical chilled storage temperature:", options: ["0–5°C", "10–15°C", "25°C"], correct: 0 },
    ],
    ar: [
      { q: "ما هو نظام FEFO؟", options: ["الأقرب انتهاء يُستخدم أولاً", "الأقدم إنتاجًا يُستخدم أخيراً", "لا يوجد ترتيب"], correct: 0 },
      { q: "المنتجات المنتهية يجب أن:", options: ["تبقى بالعرض", "تعزل وتحدد ثم إعدام", "تنقل للتجميد"], correct: 1 },
      { q: "هل يجوز تخزين الكيميائيات مع الأغذية؟", options: ["نعم", "لا", "حسب الكمية"], correct: 1 },
      { q: "يجب تغطية المنتجات داخل البراد:", options: ["لا داعي", "نعم لتجنب التلوث", "فقط في الصيف"], correct: 1 },
      { q: "درجة حرارة التخزين البارد عادة:", options: ["0-5°C", "10-15°C", "25°C"], correct: 0 },
    ],
  },
  "Time & Temperature / CCP": {
    en: [
      { q: "Danger Zone is approximately:", options: ["5–60°C", "0–2°C", "70–90°C"], correct: 0 },
      { q: "Chiller temperature must be monitored:", options: ["Only when complaint happens", "As per schedule (daily/shift)", "Once per month"], correct: 1 },
      { q: "Hot holding should be kept:", options: ["Below 40°C", "Above 60°C", "At room temperature"], correct: 1 },
      { q: "If CCP monitoring shows deviation:", options: ["Ignore", "Take corrective action + record", "Hide the record"], correct: 1 },
      { q: "Calibration of thermometer is:", options: ["Not needed", "Required & documented", "Optional"], correct: 1 },
    ],
    ar: [
      { q: "منطقة الخطر (Danger Zone) تقريبا:", options: ["5-60°C", "0-2°C", "70-90°C"], correct: 0 },
      { q: "مراقبة حرارة الثلاجة تكون:", options: ["فقط عند الشكوى", "حسب الجدول (يومي/شفت)", "مرة بالشهر"], correct: 1 },
      { q: "حفظ الطعام الساخن يجب أن يكون:", options: ["أقل من 40°C", "أعلى من 60°C", "حرارة الغرفة"], correct: 1 },
      { q: "عند وجود انحراف في CCP:", options: ["لا شيء", "تصحيح + توثيق", "إخفاء التسجيل"], correct: 1 },
      { q: "معايرة الترمومتر:", options: ["غير ضرورية", "ضرورية وموثقة", "اختيارية"], correct: 1 },
    ],
  },
  "HACCP Basics": {
    en: [
      { q: "HACCP is mainly about:", options: ["Reacting after incidents", "Preventing hazards proactively", "Only paperwork"], correct: 1 },
      { q: "CCP stands for:", options: ["Critical Control Point", "Cold Chain Procedure", "Customer Complaint Policy"], correct: 0 },
      { q: "Corrective action is taken when:", options: ["Limit is met", "Critical limit is exceeded", "No monitoring exists"], correct: 1 },
      { q: "Verification means:", options: ["Checking the system works", "Skipping records", "Only training"], correct: 0 },
      { q: "Records are important because:", options: ["No reason", "Evidence of control & compliance", "To fill storage"], correct: 1 },
    ],
    ar: [
      { q: "الهاسب يركز على:", options: ["ردة فعل بعد الحوادث", "الوقاية من المخاطر مسبقاً", "أوراق فقط"], correct: 1 },
      { q: "معنى CCP:", options: ["نقطة تحكم حرجة", "إجراء سلسلة تبريد", "سياسة شكاوى"], correct: 0 },
      { q: "الإجراء التصحيحي يُتخذ عندما:", options: ["الحد محقق", "تم تجاوز الحد الحرج", "لا يوجد مراقبة"], correct: 1 },
      { q: "التحقق (Verification) يعني:", options: ["تأكيد أن النظام يعمل", "تجاهل السجلات", "فقط تدريب"], correct: 0 },
      { q: "السجلات مهمة لأنها:", options: ["غير مهمة", "دليل على التحكم والالتزام", "لتعبئة الملفات"], correct: 1 },
    ],
  },
  "Allergen Control": {
    en: [
      { q: "Allergens must be:", options: ["Ignored", "Identified, labeled, and controlled", "Mixed with all foods"], correct: 1 },
      { q: "Best way to prevent allergen cross contact:", options: ["Same utensils", "Dedicated tools + cleaning", "Only gloves"], correct: 1 },
      { q: "If label is missing allergen info:", options: ["Sell anyway", "Hold product & inform QA", "Write by pen and continue"], correct: 1 },
      { q: "Cleaning between allergen/non-allergen runs is:", options: ["Not needed", "Mandatory", "Optional"], correct: 1 },
      { q: "Allergen training helps to prevent:", options: ["Only complaints", "Severe consumer reactions", "Temperature deviation"], correct: 1 },
    ],
    ar: [
      { q: "المسببات التحسسية يجب أن:", options: ["تُهمل", "تُحدد وتُوضع على لابل ويتم التحكم بها", "تُخلط مع كل الطعام"], correct: 1 },
      { q: "أفضل طريقة لمنع تلامس مسببات الحساسية:", options: ["نفس الأدوات", "أدوات مخصصة + تنظيف", "قفازات فقط"], correct: 1 },
      { q: "إذا كان اللابل ناقص معلومات الحساسية:", options: ["نبيع", "نعزل ونبلغ QA", "نكتب بالقلم ونكمل"], correct: 1 },
      { q: "التنظيف بين منتجات فيها حساسية وبدون:", options: ["غير ضروري", "ضروري", "اختياري"], correct: 1 },
      { q: "تدريب الحساسية يمنع:", options: ["فقط الشكاوى", "تفاعلات خطيرة للمستهلك", "انحراف الحرارة"], correct: 1 },
    ],
  },
  "Chemical Safety (Food + OHS)": {
    en: [
      { q: "Chemical containers must be:", options: ["Unlabeled", "Labeled and stored in designated area", "Stored above food"], correct: 1 },
      { q: "Mixing chemicals is:", options: ["Allowed anytime", "Not allowed unless instructed", "Recommended"], correct: 1 },
      { q: "What should you do after preparing chemical solution?", options: ["No record", "Follow dilution + record if required", "Increase dosage always"], correct: 1 },
      { q: "SDS stands for:", options: ["Safety Data Sheet", "Storage Daily System", "Sanitation Design Standard"], correct: 0 },
      { q: "PPE when handling chemicals:", options: ["No need", "Gloves/eye protection as per SDS", "Only apron"], correct: 1 },
    ],
    ar: [
      { q: "يجب أن تكون عبوات المواد الكيميائية:", options: ["بدون لابل", "موسومة ومخزنة في مكان مخصص", "فوق الغذاء"], correct: 1 },
      { q: "خلط المواد الكيميائية:", options: ["مسموح دائمًا", "ممنوع إلا حسب التعليمات", "مفضل"], correct: 1 },
      { q: "بعد تجهيز محلول كيميائي:", options: ["بدون سجل", "اتباع التخفيف وتوثيق إذا مطلوب", "زيادة الجرعة دائمًا"], correct: 1 },
      { q: "معنى SDS:", options: ["نشرة بيانات السلامة", "نظام تخزين يومي", "معيار تصميم التعقيم"], correct: 0 },
      { q: "معدات الوقاية عند التعامل مع الكيميائيات:", options: ["غير ضروري", "قفازات/نظارات حسب SDS", "مريول فقط"], correct: 1 },
    ],
  },
  "OHS: PPE & Safe Work": {
    en: [
      { q: "PPE should be:", options: ["Optional", "Worn as required and kept clean", "Shared without cleaning"], correct: 1 },
      { q: "Slips and trips are prevented by:", options: ["Wet floors", "Good housekeeping and dry floors", "Running"], correct: 1 },
      { q: "Near-miss must be:", options: ["Ignored", "Reported", "Hidden"], correct: 1 },
      { q: "Working with sharp tools requires:", options: ["No training", "Training + PPE", "Only speed"], correct: 1 },
      { q: "Emergency exits must be:", options: ["Blocked", "Clear at all times", "Used for storage"], correct: 1 },
    ],
    ar: [
      { q: "معدات الوقاية الشخصية يجب أن:", options: ["اختيارية", "تُلبس حسب المطلوب وتبقى نظيفة", "تُشارك بدون تنظيف"], correct: 1 },
      { q: "منع الانزلاق والسقوط يكون عبر:", options: ["أرضية مبللة", "نظافة المكان وتجفيف الأرضية", "الركض"], correct: 1 },
      { q: "الحوادث القريبة (Near-miss):", options: ["تُهمل", "تُبلّغ", "تُخفى"], correct: 1 },
      { q: "استخدام أدوات حادة يحتاج:", options: ["بدون تدريب", "تدريب + PPE", "سرعة فقط"], correct: 1 },
      { q: "مخارج الطوارئ يجب أن تكون:", options: ["مغلقة", "مفتوحة وخالية دائمًا", "تستخدم للتخزين"], correct: 1 },
    ],
  },
  "OHS: Manual Handling": {
    en: [
      { q: "Correct lifting technique includes:", options: ["Bend back", "Bend knees and keep load close", "Twist quickly"], correct: 1 },
      { q: "If load is too heavy:", options: ["Lift alone", "Ask for help / use equipment", "Throw it"], correct: 1 },
      { q: "Repetitive lifting risk can be reduced by:", options: ["No breaks", "Job rotation and breaks", "More speed"], correct: 1 },
      { q: "Manual handling injuries often affect:", options: ["Hair", "Back/shoulders", "Eyes"], correct: 1 },
      { q: "Before lifting, you should:", options: ["Check path and plan", "Close eyes", "Run"], correct: 0 },
    ],
    ar: [
      { q: "الطريقة الصحيحة للرفع تشمل:", options: ["ثني الظهر", "ثني الركب وحمل الحمولة قريبة", "لف بسرعة"], correct: 1 },
      { q: "إذا كانت الحمولة ثقيلة:", options: ["نرفع لوحدنا", "نطلب مساعدة/نستخدم معدات", "نرميها"], correct: 1 },
      { q: "تقليل مخاطر الرفع المتكرر يكون عبر:", options: ["بدون استراحة", "تدوير مهام واستراحات", "زيادة السرعة"], correct: 1 },
      { q: "إصابات المناولة اليدوية غالباً تصيب:", options: ["الشعر", "الظهر/الكتف", "العين"], correct: 1 },
      { q: "قبل الرفع يجب:", options: ["تحديد المسار والتخطيط", "إغماض العين", "الركض"], correct: 0 },
    ],
  },

  "OHS: Loading & Unloading": {
    en: [
      { q: "Before any handling starts, the vehicle must be:", options: ["Left with the engine running for a quick departure", "Engine off, parking brake on, wheel chocks fitted, key held by the supervisor", "Parked wherever is convenient"], correct: 1 },
      { q: "Who may stand in the exclusion zone behind a reversing vehicle?", options: ["The banksman only", "No one", "Anyone wearing a high-visibility vest"], correct: 1 },
      { q: "The maximum single-person lifting weight in the loading bay is:", options: ["40 kg", "25 kg — above that a two-person lift is required", "There is no limit"], correct: 1 },
      { q: "To get down from the truck bed you must:", options: ["Jump down carefully", "Use the fixed steps or an approved access platform", "Climb down over the stacked load"], correct: 1 },
      { q: "A banksman is required:", options: ["Only at night", "For every reversing manoeuvre", "Only when the driver asks for one"], correct: 1 },
      { q: "The minimum lighting level in the loading area is:", options: ["50 lux", "200 lux, verified by a documented monthly check", "Any light level is acceptable"], correct: 1 },
      { q: "A damaged securement strap must be:", options: ["Used only for light loads", "Withdrawn from service immediately", "Repaired with tape and reused"], correct: 1 },
      { q: "The pre-departure load-securement checklist is signed by:", options: ["The driver only", "The driver and the supervisor", "Nobody — it is an informal check"], correct: 1 },
      { q: "During heavy rain or on an iced floor, the shift supervisor:", options: ["Must continue in order to keep the schedule", "Has the authority to suspend the operation until it is safe", "Must obtain head-office approval first"], correct: 1 },
      { q: "A near-miss in the loading bay where nobody was injured must be:", options: ["Ignored, since there was no injury", "Reported and investigated like any other incident", "Mentioned verbally to the supervisor only"], correct: 1 },
    ],
    ar: [
      { q: "قبل بدء أي مناولة يجب أن تكون المركبة:", options: ["محركها يعمل استعداداً للمغادرة السريعة", "المحرك مطفأ، فرامل الوقوف مفعّلة، الأوتاد مركّبة، والمفتاح لدى المشرف", "متوقفة في أي مكان مناسب"], correct: 1 },
      { q: "من يُسمح له بالوقوف في منطقة الاستبعاد خلف مركبة ترجع للخلف؟", options: ["المراقب فقط", "لا أحد", "أي شخص يرتدي سترة عاكسة"], correct: 1 },
      { q: "الحد الأقصى للرفع اليدوي للفرد الواحد في منطقة التحميل هو:", options: ["40 كجم", "25 كجم — وما فوقها يتطلب رفعاً ثنائياً", "لا يوجد حد"], correct: 1 },
      { q: "للنزول من صندوق الشاحنة يجب:", options: ["القفز بحذر", "استخدام السلالم الثابتة أو منصة وصول معتمدة", "النزول فوق الأحمال المستيفة"], correct: 1 },
      { q: "وجود المراقب (Banksman) مطلوب:", options: ["ليلاً فقط", "عند كل مناورة رجوع للخلف", "فقط إذا طلبه السائق"], correct: 1 },
      { q: "الحد الأدنى للإضاءة في منطقة التحميل هو:", options: ["50 لكس", "200 لكس مع فحص شهري موثّق", "أي مستوى إضاءة مقبول"], correct: 1 },
      { q: "حزام التثبيت التالف يجب:", options: ["استخدامه للأحمال الخفيفة فقط", "سحبه من الخدمة فوراً", "إصلاحه بشريط لاصق وإعادة استخدامه"], correct: 1 },
      { q: "قائمة فحص تثبيت الحمولة قبل المغادرة يوقّعها:", options: ["السائق فقط", "السائق والمشرف معاً", "لا أحد — فحص غير رسمي"], correct: 1 },
      { q: "عند الأمطار الغزيرة أو الأرضية المتجمّدة، مشرف المناوبة:", options: ["يجب أن يستمر للحفاظ على الجدول", "له صلاحية تعليق العملية حتى تصبح آمنة", "يجب أن يأخذ موافقة الإدارة أولاً"], correct: 1 },
      { q: "شبه الحادث في منطقة التحميل الذي لم يُصب فيه أحد يجب:", options: ["تجاهله لعدم وجود إصابة", "الإبلاغ عنه والتحقيق فيه كأي حادث", "ذكره شفهياً للمشرف فقط"], correct: 1 },
    ],
  },
  "TESTO OIL — Oil Quality Test": {
    en: [
      { q: "When should you test oil quality with TESTO 270?", options: ["Once a week", "Before service + every 2–3 hrs during frying", "Only when oil looks dark"], correct: 1 },
      { q: "What TPM% level requires IMMEDIATE oil discard?", options: [">15%", ">24%", ">27%"], correct: 2 },
      { q: "A RED reading on TESTO 270 means:", options: ["Oil is perfect", "Monitor more frequently", "Discard oil immediately — do NOT use"], correct: 2 },
      { q: "After using the TESTO probe you must:", options: ["Rinse in water and leave wet", "Wipe dry and store in its protective case", "Leave it resting in the fryer"], correct: 1 },
      { q: "TPM stands for:", options: ["Total Polar Material", "Temperature Per Minute", "Testo Product Manual"], correct: 0 },
    ],
    ar: [
      { q: "متى يجب قياس جودة الزيت بجهاز TESTO 270؟", options: ["مرة بالأسبوع", "قبل الخدمة + كل 2-3 ساعات أثناء القلي", "فقط عندما يبدو الزيت داكناً"], correct: 1 },
      { q: "أي نسبة TPM% تستوجب إعدام الزيت فوراً؟", options: [">15%", ">24%", ">27%"], correct: 2 },
      { q: "القراءة الحمراء على TESTO 270 تعني:", options: ["الزيت ممتاز", "يحتاج مراقبة بتكرار أكبر", "أعدم الزيت فوراً — ممنوع الاستخدام"], correct: 2 },
      { q: "بعد استخدام مجس TESTO يجب:", options: ["شطفه بالماء وتركه مبللاً", "تجفيفه وحفظه في حقيبته الواقية", "تركه في المقلاة"], correct: 1 },
      { q: "معنى TPM:", options: ["المواد القطبية الكلية", "درجة حرارة في الدقيقة", "دليل منتج Testo"], correct: 0 },
    ],
  },

  "Quality System Usage": {
    en: [
      { q: "Where do you view health certificates in the system?", options: ["Returns module", "Health Certificates section", "Meat Status page"], correct: 1 },
      { q: "A RED alert in the system means:", options: ["Everything is fine", "Immediate action required", "Monthly check due"], correct: 1 },
      { q: "Before navigating away from a data entry page you must:", options: ["Close the browser", "Save the data", "Print the page"], correct: 1 },
      { q: "Current stock, hold items, and near-expiry alerts are found in:", options: ["Meat Status section", "Certificates section", "Returns section"], correct: 0 },
      { q: "If you see a system error you should:", options: ["Fix system data manually", "Screenshot + contact QA/IT", "Ignore it and continue"], correct: 1 },
    ],
    ar: [
      { q: "أين تجد الشهادات الصحية في النظام؟", options: ["وحدة المرتجعات", "قسم الشهادات الصحية", "صفحة حالة اللحم"], correct: 1 },
      { q: "التنبيه الأحمر في النظام يعني:", options: ["كل شيء بخير", "إجراء فوري مطلوب", "فحص شهري مطلوب"], correct: 1 },
      { q: "قبل مغادرة صفحة إدخال البيانات يجب:", options: ["إغلاق المتصفح", "حفظ البيانات", "طباعة الصفحة"], correct: 1 },
      { q: "المخزون الحالي والمعزول وتنبيهات انتهاء الصلاحية تُشاهد في:", options: ["قسم حالة اللحم", "قسم الشهادات", "قسم المرتجعات"], correct: 0 },
      { q: "عند ظهور خطأ في النظام:", options: ["تعديل بيانات النظام يدوياً", "لقطة شاشة + تواصل مع QA/IT", "تجاهله والاستمرار"], correct: 1 },
    ],
  },
};
