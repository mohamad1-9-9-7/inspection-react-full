module.exports = {
  "Time & Temperature / CCP": {
    color: "#dc2626",
    sections: {
      A: ["cards", "The danger zone", "منطقة الخطر", [
        ["❄️", "Keep cold food cold", "أبقِ البارد بارداً", "≤ 5°C"],
        ["🦠", "Germs double every 20 min", "الجراثيم تتضاعف كل 20 دقيقة", "5–60°C"],
        ["🔥", "Keep hot food hot", "أبقِ الساخن ساخناً", "≥ 60°C"],
      ]],
      B: ["cards", "Chilled holding", "الحفظ المبرد", [
        ["🥩", "Fresh / chilled meat", "اللحم الطازج / المبرد", "≤ 5°C"],
        ["🥗", "Ready-to-eat", "الجاهز للأكل", "≤ 4°C"],
        ["⏰", "Check & log", "افحص وسجّل", "every 2 h"],
        ["🌡️", "Probe the product, not the air", "قِس المنتج لا الهواء", "✓"],
      ]],
      C: ["cards", "Hot holding", "الحفظ الساخن", [
        ["🔥", "Always at or above", "دائماً عند أو فوق", "60°C"],
        ["🥄", "Stir before measuring", "حرّك قبل القياس", "✓"],
        ["⏰", "Check", "افحص", "every 2 h"],
        ["🗑️", "Below 60°C over 4 h → discard", "تحت 60°C أكثر من 4 ساعات ← أتلف", "4 h"],
      ]],
      D: ["cards", "CCP monitoring", "مراقبة نقطة التحكم الحرجة", [
        ["🎯", "Critical limit", "الحد الحرج", "≤ 5°C"],
        ["👤", "Who: named person", "من: شخص محدد"],
        ["⏰", "When: set frequency", "متى: تكرار محدد"],
        ["🌡️", "How: calibrated probe", "كيف: مجس معاير"],
      ]],
      E: ["steps", "CCP limit exceeded", "تجاوز الحد الحرج", [
        ["🔍", "Find affected product", "حدّد المنتج المتأثر"],
        ["✋", "HOLD it", "احجزه"],
        ["🌡️", "Measure core temp", "قِس الحرارة الداخلية"],
        ["📣", "Tell QA now", "أبلغ الجودة فوراً"],
        ["⚖️", "Assess & decide", "قيّم وقرّر"],
        ["📝", "Record it", "سجّله"],
      ]],
      F: ["steps", "Ice-point check (daily)", "فحص نقطة الجليد (يومياً)", [
        ["🧊", "Glass of crushed ice", "كوب جليد مجروش"],
        ["💧", "Add cold water", "أضف ماءً بارداً"],
        ["🌡️", "Insert the probe", "أدخل المجس"],
        ["🎯", "Reads 0°C ± 1", "يقرأ 0°C ± 1"],
        ["📝", "Record result", "سجّل النتيجة"],
      ]],
      G: ["do", "Display counters", "ثلاجات العرض", [
        ["🌡️", "Check air AND product", "افحص الهواء والمنتج"],
        ["❄️", "Air at or below 4°C", "الهواء عند 4°C أو أقل"],
        ["📦", "Load below the line", "حمّل تحت خط التحميل"],
      ], [
        ["🙈", "Trust the display only", "الاعتماد على الشاشة فقط"],
        ["📈", "Overloading the counter", "تحميل العرض فوق طاقته"],
        ["☀️", "Sun or heat near it", "الشمس أو الحرارة قربه"],
      ]],
      H: ["cards", "Transport temperatures", "حرارة النقل", [
        ["🚚", "Chilled truck", "شاحنة مبردة", "≤ 5°C"],
        ["🧊", "Frozen truck", "شاحنة مجمدة", "≤ -18°C"],
        ["⏳", "Pre-cool before loading", "تبريد مسبق قبل التحميل", "30 min"],
        ["📝", "Record at departure & arrival", "سجّل عند المغادرة والوصول", "✓"],
      ]],
      I: ["do", "Thawing & cooling", "إذابة التجميد والتبريد", [
        ["❄️", "Thaw in the chiller", "أذِب داخل المبرد"],
        ["⏱️", "Cool fast: 60→20°C in 2 h", "برّد بسرعة: 60←20°C خلال ساعتين"],
        ["🏷️", "Label thaw date", "اكتب تاريخ الإذابة"],
      ], [
        ["🌞", "Thawing on the bench", "الإذابة على الطاولة"],
        ["🔁", "Refreezing thawed meat", "إعادة تجميد المذاب"],
        ["🚰", "Thawing in warm water", "الإذابة بماء دافئ"],
      ]],
      J: ["steps", "Chiller breakdown", "عطل المبرد", [
        ["🕒", "Note the time", "دوّن الوقت"],
        ["🌡️", "Measure product temp", "قِس حرارة المنتج"],
        ["📣", "Call supervisor + maintenance", "اتصل بالمشرف + الصيانة"],
        ["🚚", "Move stock to a working unit", "انقل المخزون لوحدة تعمل"],
        ["📝", "Record everything", "سجّل كل شيء"],
      ]],
      K: ["cards", "2-hour / 4-hour rule", "قاعدة الساعتين / الأربع ساعات", [
        ["✅", "Safe — use or re-chill", "آمن — استخدم أو أعد التبريد", "0–2 h"],
        ["⚠️", "Use now, never re-store", "استخدم فوراً ولا تُعِد تخزينه", "2–4 h"],
        ["🗑️", "Discard", "أتلف", "> 4 h"],
      ]],
      L: ["cards", "Temperature records", "سجلات الحرارة", [
        ["📋", "CCP monitoring forms", "نماذج مراقبة CCP"],
        ["🌡️", "Chiller & display logs", "سجلات المبرد والعرض"],
        ["🎯", "Calibration log", "سجل المعايرة"],
        ["📈", "QA reviews trends", "الجودة تراجع الاتجاهات"],
      ]],
    },
  },

  "HACCP Basics": {
    color: "#4338ca",
    sections: {
      A: ["cards", "HACCP = prevent, don't just inspect", "الهاسب = الوقاية لا الفحص فقط", [
        ["🔍", "Find the hazards", "اكتشف المخاطر"],
        ["🎯", "Control the critical points", "تحكّم في النقاط الحرجة"],
        ["📊", "Monitor & record", "راقب وسجّل"],
        ["🛡️", "Safe food every time", "غذاء آمن في كل مرة"],
      ]],
      B: ["cards", "Three types of hazard", "ثلاثة أنواع من المخاطر", [
        ["🦠", "Biological — bacteria, viruses", "بيولوجية — بكتيريا وفيروسات"],
        ["⚗️", "Chemical — cleaners, allergens", "كيميائية — منظفات ومسببات حساسية"],
        ["🔩", "Physical — glass, metal, bone", "فيزيائية — زجاج ومعدن وعظم"],
      ]],
      C: ["cards", "Three levels of control", "ثلاثة مستويات للتحكم", [
        ["🏗️", "PRP — basics: cleaning, pests, hygiene", "البرامج الأساسية — نظافة وآفات وصحة شخصية", "PRP"],
        ["🔧", "OPRP — specific control", "تحكم تشغيلي محدد", "OPRP"],
        ["🎯", "CCP — critical point with a limit", "نقطة حرجة لها حد", "CCP"],
      ]],
      D: ["cards", "Critical limit", "الحد الحرج", [
        ["📏", "A measurable value", "قيمة قابلة للقياس"],
        ["✅", "Inside = safe", "داخل الحد = آمن"],
        ["❌", "Outside = act now", "خارج الحد = تصرّف فوراً"],
        ["🌡️", "e.g. chilled meat", "مثال: اللحم المبرد", "≤ 5°C"],
      ]],
      E: ["cards", "Monitoring a CCP", "مراقبة نقطة التحكم الحرجة", [
        ["👤", "WHO checks", "من يفحص"],
        ["📏", "WHAT is measured", "ماذا يُقاس"],
        ["🌡️", "HOW it is measured", "كيف يُقاس"],
        ["⏰", "WHEN / how often", "متى / كم مرة"],
      ]],
      F: ["steps", "Corrective action", "الإجراء التصحيحي", [
        ["⛔", "Stop & isolate", "أوقف واعزل"],
        ["🔢", "Identify batch", "حدّد الدفعة"],
        ["✋", "HOLD", "احجز"],
        ["🔎", "Find the cause", "ابحث عن السبب"],
        ["🛠️", "Fix it", "أصلحه"],
        ["⚖️", "Decide on product", "قرّر بشأن المنتج"],
        ["📝", "Record", "سجّل"],
      ]],
      G: ["cards", "Verification", "التحقق", [
        ["🎯", "Calibrate instruments", "معايرة الأجهزة"],
        ["📋", "Review records", "مراجعة السجلات"],
        ["🔬", "Lab tests & swabs", "فحوص مخبرية ومسحات"],
        ["🕵️", "Internal audits", "التدقيق الداخلي"],
      ]],
      H: ["cards", "HACCP records", "سجلات الهاسب", [
        ["📊", "CCP monitoring", "مراقبة CCP"],
        ["🛠️", "Corrective actions", "الإجراءات التصحيحية"],
        ["🎓", "Training", "التدريب"],
        ["🗄️", "Keep at least", "الاحتفاظ لمدة لا تقل عن", "2 yrs"],
      ]],
      I: ["steps", "Traceability chain", "سلسلة التتبع", [
        ["🏭", "Supplier", "المورد"],
        ["🚚", "Receiving", "الاستلام"],
        ["❄️", "Storage", "التخزين"],
        ["🔪", "Processing", "التصنيع"],
        ["🛒", "Customer", "العميل"],
      ]],
      J: ["steps", "Customer complaint", "شكوى العميل", [
        ["👂", "Listen & record", "استمع وسجّل"],
        ["📦", "Keep the sample", "احتفظ بالعينة"],
        ["📣", "QA within 1 hour", "الجودة خلال ساعة"],
        ["🔎", "Investigate", "تحقق"],
        ["✅", "Act & reply", "تصرّف وردّ"],
      ]],
      K: ["cards", "Everyone has a role", "لكل شخص دور", [
        ["🧑‍🍳", "Food handler: follow & report", "متداول الغذاء: يلتزم ويبلّغ"],
        ["🧑‍💼", "Supervisor: verify & correct", "المشرف: يتحقق ويصحح"],
        ["👩‍🔬", "QA: review & improve", "الجودة: تراجع وتحسّن"],
        ["🏢", "Management: resources", "الإدارة: توفير الموارد"],
      ]],
      L: ["steps", "Continuous improvement", "التحسين المستمر", [
        ["📝", "Plan", "خطّط"],
        ["⚙️", "Do", "نفّذ"],
        ["🔍", "Check", "افحص"],
        ["🔄", "Improve", "حسّن"],
      ]],
    },
  },

  "Allergen Control": {
    color: "#ea580c",
    sections: {
      A: ["cards", "Allergens can kill", "الحساسية قد تقتل", [
        ["🥜", "Even a trace can react", "حتى الأثر البسيط يسبب رد فعل", "1 mg"],
        ["🫁", "Anaphylaxis — can't breathe", "صدمة تحسسية — صعوبة تنفس"],
        ["💉", "Needs an EpiPen + call 998", "تحتاج حقنة إبينفرين + اتصال بـ 998"],
      ]],
      B: ["cards", "The 14 major allergens", "مسببات الحساسية الرئيسية الـ 14", [
        ["🥛", "Milk", "الحليب"], ["🥚", "Eggs", "البيض"], ["🌾", "Gluten", "الغلوتين"],
        ["🥜", "Peanuts & nuts", "الفول السوداني والمكسرات"], ["🫘", "Soy & sesame", "الصويا والسمسم"],
        ["🐟", "Fish & shellfish", "الأسماك والقشريات"], ["🌭", "Mustard & celery", "الخردل والكرفس"],
        ["🍷", "Sulphites & lupin", "الكبريتيت والترمس"],
      ]],
      C: ["do", "Stop allergen cross-contact", "امنع انتقال مسببات الحساسية", [
        ["🔪", "Dedicated tools", "أدوات مخصصة"],
        ["🧽", "Full clean between products", "تنظيف كامل بين المنتجات"],
        ["🧤", "Change gloves & apron", "بدّل القفازات والمريول"],
      ], [
        ["🔁", "Same knife for everything", "نفس السكين لكل شيء"],
        ["🧻", "Quick wipe only", "مسح سريع فقط"],
        ["🌫️", "Open powders near other food", "مساحيق مفتوحة قرب أطعمة أخرى"],
      ]],
      D: ["do", "Labels must be right", "الملصق يجب أن يكون صحيحاً", [
        ["🏷️", "Declare every allergen", "اذكر كل مسببات الحساسية"],
        ["🔄", "Recipe changes → label changes", "تغيّر الوصفة ← تغيّر الملصق"],
        ["✅", "Check label before each batch", "افحص الملصق قبل كل دفعة"],
      ], [
        ["🙈", "Covering or removing a label", "تغطية أو إزالة الملصق"],
        ["✏️", "Writing labels by hand", "كتابة الملصق باليد"],
        ["❓", "Guessing ingredients", "تخمين المكونات"],
      ]],
      E: ["cards", "Storing allergens", "تخزين مسببات الحساسية", [
        ["📦", "Sealed containers", "عبوات محكمة الإغلاق"],
        ["🏷️", "Clearly labelled", "ملصقة بوضوح"],
        ["🗄️", "Own shelf or section", "رف أو قسم خاص"],
        ["⬇️", "Below allergen-free food", "أسفل الأطعمة الخالية منها"],
      ]],
      F: ["steps", "Allergen clean-down", "التنظيف بعد مسببات الحساسية", [
        ["🧽", "Detergent clean", "تنظيف بالمنظف"],
        ["💦", "Rinse", "شطف"],
        ["🧪", "Sanitize", "تعقيم"],
        ["🔬", "Swab test", "اختبار المسحة"],
        ["✍️", "Supervisor signs", "المشرف يوقّع"],
      ]],
      G: ["steps", "Label missing or wrong", "ملصق مفقود أو خاطئ", [
        ["✋", "HOLD the product", "احجز المنتج"],
        ["📣", "Tell QA", "أبلغ الجودة"],
        ["🚫", "Don't relabel yourself", "لا تُعِد الملصق بنفسك"],
        ["🔎", "Was it sold? → recall", "هل بِيع؟ ← استدعاء"],
      ]],
      H: ["steps", "Allergic reaction — act fast", "رد فعل تحسسي — تصرّف بسرعة", [
        ["👀", "Swelling, rash, can't breathe", "تورّم وطفح وصعوبة تنفس"],
        ["📞", "Call 998 (ambulance)", "اتصل بـ 998 (الإسعاف)"],
        ["💉", "Help with their EpiPen", "ساعد في حقنة الإبينفرين"],
        ["🪑", "Keep them still", "أبقِه ثابتاً"],
        ["📝", "Report the incident", "بلّغ عن الحادث"],
      ]],
      I: ["do", "Rework", "إعادة التصنيع", [
        ["🟰", "Only into same-allergen product", "فقط في منتج بنفس مسببات الحساسية"],
        ["🏷️", "Label rework clearly", "ضع ملصقاً واضحاً على المعاد"],
      ], [
        ["⛔", "Into an allergen-free product", "في منتج خالٍ من مسببات الحساسية"],
        ["❓", "Unlabelled rework", "إعادة تصنيع بلا ملصق"],
      ]],
      J: ["steps", "Allergen spill", "انسكاب مسبب حساسية", [
        ["🚧", "Isolate the area", "اعزل المنطقة"],
        ["🧻", "Absorb — don't spread", "امتص — لا تنشره"],
        ["🔪", "Remove all tools", "أخرج كل الأدوات"],
        ["🧽", "Full clean + sanitize", "تنظيف كامل + تعقيم"],
        ["🔬", "Verify before restart", "تحقق قبل الاستئناف"],
      ]],
      K: ["cards", "Allergen records", "سجلات مسببات الحساسية", [
        ["📋", "Risk assessment per product", "تقييم المخاطر لكل منتج"],
        ["🧽", "Cleaning verification", "التحقق من التنظيف"],
        ["🏷️", "Label check log", "سجل فحص الملصقات"],
        ["⚠️", "NC forms", "نماذج عدم المطابقة"],
      ]],
      L: ["cards", "Allergen NC = high severity", "عدم مطابقة الحساسية = خطورة عالية", [
        ["🚨", "Straight to QA", "مباشرة إلى الجودة", "!"],
        ["🏛️", "Authority notified if sold", "إبلاغ الجهات إذا بِيع"],
        ["⏱️", "Corrective action", "الإجراء التصحيحي", "24 h"],
      ]],
    },
  },
};
