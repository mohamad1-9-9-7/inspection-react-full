module.exports = {
  "Cross Contamination Control": {
    color: "#be123c",
    sections: {
      A: ["steps", "How cross contamination happens", "كيف يحدث التلوث المتبادل", [
        ["🥩", "Raw meat carries germs", "اللحم النيء يحمل جراثيم"],
        ["🔪", "Hands, tools, surfaces", "الأيدي والأدوات والأسطح"],
        ["🥗", "Ready-to-eat food", "الغذاء الجاهز للأكل"],
        ["🤒", "Customer gets sick", "العميل يمرض"],
      ]],
      B: ["do", "Keep raw and ready-to-eat apart", "افصل النيء عن الجاهز للأكل", [
        ["🚪", "Separate areas or zones", "مناطق أو أقسام منفصلة"],
        ["🔪", "Own boards, knives, trays", "ألواح وسكاكين وصواني خاصة"],
        ["🧼", "Wash & change when moving", "اغسل وبدّل عند التنقل"],
      ], [
        ["🔀", "Same board for both", "نفس اللوح للاثنين"],
        ["🚶", "Walking raw → RTE directly", "الانتقال من النيء للجاهز مباشرة"],
        ["📦", "Shared containers", "حاويات مشتركة"],
      ]],
      C: ["cards", "Colour-coding", "نظام الألوان", [
        ["🟥", "Raw meat", "اللحم النيء", "RED"],
        ["🟦", "Fish / seafood", "السمك / المأكولات البحرية", "BLUE"],
        ["🟨", "Cooked / RTE", "المطبوخ / الجاهز", "YELLOW"],
        ["🟩", "Vegetables", "الخضار", "GREEN"],
        ["⬜", "Dairy / bakery", "الألبان / المخبوزات", "WHITE"],
        ["🟪", "Allergens", "مسببات الحساسية", "PURPLE"],
      ]],
      D: ["cards", "Chiller shelf rule", "قاعدة رفوف المبرد", [
        ["🥗", "RTE & cooked — TOP", "الجاهز والمطبوخ — الأعلى", "⬆"],
        ["🥩", "Raw meat — BOTTOM", "اللحم النيء — الأسفل", "⬇"],
        ["🎞️", "Always covered", "مغطى دائماً", "✓"],
      ]],
      E: ["cards", "Wash hands between tasks", "اغسل يديك بين المهام", [
        ["🥩", "After raw meat", "بعد اللحم النيء"],
        ["🗑️", "After waste", "بعد النفايات"],
        ["🧽", "After cleaning", "بعد التنظيف"],
        ["🔄", "Before a new task", "قبل مهمة جديدة"],
      ]],
      F: ["steps", "Touched phone or money?", "لمست هاتفاً أو نقوداً؟", [
        ["📱", "Phone / money / keys", "هاتف / نقود / مفاتيح"],
        ["🧤", "Remove gloves", "اخلع القفازات"],
        ["🧼", "Full hand wash", "اغسل يديك كاملاً"],
        ["✨", "New gloves", "قفازات جديدة"],
      ]],
      G: ["do", "Cover products", "غطِّ المنتجات", [
        ["🎞️", "Cling film or lid in storage", "غلاف أو غطاء في التخزين"],
        ["⏸️", "Cover when not working on it", "غطِّه عندما لا تعمل عليه"],
        ["🚚", "Covered in transport", "مغطى أثناء النقل"],
      ], [
        ["🍖", "Open trays in the chiller", "صواني مكشوفة في المبرد"],
        ["🌬️", "Product near fans/doors", "منتج قرب المراوح/الأبواب"],
      ]],
      H: ["do", "Handling waste", "التعامل مع النفايات", [
        ["🗑️", "Lids closed", "الأغطية مغلقة"],
        ["🛣️", "Use the waste route", "استخدم مسار النفايات"],
        ["🧼", "Wash after waste", "اغسل بعد النفايات"],
      ], [
        ["🥗", "Carrying waste past food", "حمل النفايات بجانب الغذاء"],
        ["📈", "Overflowing bins", "حاويات ممتلئة"],
      ]],
      I: ["steps", "One-way workflow", "مسار عمل باتجاه واحد", [
        ["🚚", "Raw / receiving zone", "منطقة النيء / الاستلام"],
        ["🧼", "Hand-wash transition", "منطقة انتقال وغسل"],
        ["🔪", "Processing", "التصنيع"],
        ["✨", "Clean / RTE zone", "المنطقة النظيفة / الجاهز"],
      ]],
      J: ["steps", "After raw meat — clean the machine", "بعد اللحم النيء — نظّف الآلة", [
        ["🔌", "Switch off & unplug", "أطفئ وافصل الكهرباء"],
        ["🔧", "Take apart", "فكّ الأجزاء"],
        ["🧽", "Wash & rinse", "اغسل واشطف"],
        ["🧪", "Sanitize", "عقّم"],
        ["✅", "Then next product", "ثم المنتج التالي"],
      ]],
      K: ["cards", "Checking it works", "التحقق من الفعالية", [
        ["👀", "Visual inspection", "فحص بصري"],
        ["🔬", "ATP swabs", "مسحات ATP"],
        ["🧫", "Lab environment tests", "فحوص بيئية مخبرية"],
        ["📋", "Audits", "التدقيق"],
      ]],
      L: ["cards", "Records & actions", "السجلات والإجراءات", [
        ["📋", "Daily hygiene log", "سجل النظافة اليومي"],
        ["🔧", "Equipment cleaning", "تنظيف المعدات"],
        ["🔬", "Swab results", "نتائج المسحات"],
        ["⚠️", "NC & corrective action", "عدم المطابقة والتصحيح"],
      ]],
    },
  },

  "Chemical Safety (Food + OHS)": {
    color: "#9333ea",
    sections: {
      A: ["cards", "A double danger", "خطر مزدوج", [
        ["🍽️", "Residue in food → customer harm", "بقايا في الغذاء ← ضرر للعميل"],
        ["🧑‍🏭", "Burns & fumes → worker harm", "حروق وأبخرة ← ضرر للعامل"],
        ["🛡️", "Right use protects both", "الاستخدام الصحيح يحمي الاثنين"],
      ]],
      B: ["cards", "Every container labelled", "كل عبوة عليها ملصق", [
        ["🏷️", "Product name", "اسم المنتج"],
        ["⚠️", "Hazard symbols", "رموز الخطر"],
        ["📏", "Dilution rate", "نسبة التخفيف"],
        ["🩹", "First aid", "الإسعافات الأولية"],
      ]],
      C: ["do", "Chemical storage", "تخزين المواد الكيميائية", [
        ["🔐", "Locked, ventilated cabinet", "خزانة مقفلة وجيدة التهوية"],
        ["↔️", "Acids apart from chlorine", "الأحماض بعيداً عن الكلور"],
        ["⬇️", "Liquids on low shelves", "السوائل على الرفوف السفلية"],
      ], [
        ["🥩", "In food stores or above food", "في مخازن الغذاء أو فوقه"],
        ["🏭", "In production areas", "في مناطق الإنتاج"],
        ["❓", "Unlabelled containers", "عبوات بلا ملصق"],
      ]],
      D: ["cards", "Safety Data Sheet (SDS)", "صحيفة بيانات السلامة", [
        ["⚠️", "Hazards", "المخاطر"],
        ["🧤", "PPE needed", "معدات الوقاية المطلوبة"],
        ["🩹", "First aid", "الإسعافات الأولية"],
        ["🧯", "Spill & fire", "الانسكاب والحريق"],
      ]],
      E: ["cards", "PPE for chemicals", "معدات الوقاية للكيماويات", [
        ["🧤", "Chemical-resistant gloves", "قفازات مقاومة للكيماويات"],
        ["🥽", "Safety goggles", "نظارات واقية"],
        ["🥼", "Chemical apron", "مريول مقاوم"],
        ["🥾", "Closed shoes", "حذاء مغلق"],
      ]],
      F: ["cards", "Dilution — get it right", "التخفيف — اضبطه", [
        ["💧", "Too weak — germs survive", "ضعيف جداً — الجراثيم تبقى", "✗"],
        ["🎯", "As per label / SOP", "حسب الملصق / الإجراء", "✓"],
        ["☠️", "Too strong — residue & harm", "قوي جداً — بقايا وضرر", "✗"],
        ["📏", "Measure, don't guess", "قِس ولا تخمّن", "📏"],
      ]],
      G: ["cards", "NEVER mix chemicals", "لا تخلط المواد الكيميائية أبداً", [
        ["☠️", "Bleach + acid = chlorine gas", "مبيض + حمض = غاز الكلور"],
        ["☠️", "Bleach + ammonia = toxic gas", "مبيض + أمونيا = غاز سام"],
        ["🚫", "One chemical at a time", "مادة واحدة في كل مرة"],
      ]],
      H: ["steps", "Chemical spill", "انسكاب مادة كيميائية", [
        ["📣", "Alert & ventilate", "نبّه وهوِّ المكان"],
        ["🧤", "PPE on", "ارتدِ معدات الوقاية"],
        ["🧱", "Contain with absorbent", "احتوِه بمادة ماصة"],
        ["🗑️", "Collect for disposal", "اجمعه للتخلص منه"],
        ["📝", "Report it", "بلّغ عنه"],
      ]],
      I: ["do", "Keep chemicals out of food", "أبعد الكيماويات عن الغذاء", [
        ["⏱️", "Respect contact time", "التزم بزمن التماس"],
        ["💦", "Rinse if the label says so", "اشطف إذا طلب الملصق"],
        ["🎞️", "Cover food before cleaning nearby", "غطِّ الغذاء قبل التنظيف قربه"],
      ], [
        ["💨", "Spraying near open food", "الرش قرب غذاء مكشوف"],
        ["🏭", "Chemicals in food areas during work", "كيماويات في مناطق الغذاء أثناء العمل"],
      ]],
      J: ["cards", "Approved chemicals only", "المواد المعتمدة فقط", [
        ["📋", "On QA's approved list", "ضمن قائمة الجودة المعتمدة"],
        ["📄", "SDS on file", "صحيفة السلامة متوفرة"],
        ["🎓", "Staff trained first", "تدريب العاملين أولاً"],
      ]],
      K: ["do", "Disposal", "التخلص", [
        ["💦", "Triple-rinse empty containers", "اشطف العبوات الفارغة ثلاث مرات"],
        ["☣️", "Hazardous waste route", "مسار النفايات الخطرة"],
      ], [
        ["🚰", "Pouring down the drain", "السكب في المصرف"],
        ["🔁", "Reusing chemical containers for food", "إعادة استخدام العبوات للغذاء"],
      ]],
      L: ["cards", "Chemical records", "سجلات المواد الكيميائية", [
        ["📦", "Inventory", "الجرد"],
        ["📏", "Dilution checks", "فحوص التخفيف"],
        ["📄", "SDS register", "سجل صحائف السلامة"],
        ["⚠️", "Spill / incident reports", "تقارير الانسكاب / الحوادث"],
      ]],
    },
  },

  "Pest Control Awareness": {
    color: "#65a30d",
    sections: {
      A: ["cards", "Pests spread disease", "الآفات تنشر الأمراض", [
        ["🐀", "Rats & mice", "الجرذان والفئران"],
        ["🪳", "Cockroaches", "الصراصير"],
        ["🪰", "Flies", "الذباب"],
        ["🐦", "Birds", "الطيور"],
      ]],
      B: ["cards", "Signs of pests", "علامات وجود الآفات", [
        ["💩", "Droppings", "فضلات"],
        ["🦷", "Gnaw marks", "آثار قرض"],
        ["〰️", "Grease marks on walls", "آثار دهنية على الجدران"],
        ["🪲", "Dead or live insects", "حشرات ميتة أو حية"],
      ]],
      C: ["do", "Keep pests out", "امنع دخول الآفات", [
        ["🚪", "Doors closed", "الأبواب مغلقة"],
        ["🧱", "Seal gaps & holes", "سدّ الفتحات والثقوب"],
        ["🕸️", "Screens & strip curtains", "شبك وستائر شرائح"],
      ], [
        ["🔓", "Doors propped open", "أبواب مفتوحة مسنودة"],
        ["🕳️", "Gaps around pipes", "فتحات حول الأنابيب"],
      ]],
      D: ["cards", "Take away food, water, shelter", "احرمها من الطعام والماء والمأوى", [
        ["🧹", "Clean crumbs & spills", "نظّف الفتات والانسكابات"],
        ["💧", "No standing water", "لا مياه راكدة"],
        ["🗑️", "Bins closed", "الحاويات مغلقة"],
        ["📦", "No clutter", "لا فوضى"],
      ]],
      E: ["cards", "Storage discipline", "الانضباط في التخزين", [
        ["⬆️", "Off the floor", "بعيداً عن الأرض", "15 cm"],
        ["↔️", "Away from walls", "بعيداً عن الجدران", "5 cm"],
        ["📦", "No long-term cardboard", "لا كرتون لفترة طويلة", "✗"],
      ]],
      F: ["steps", "You saw a pest", "رأيت آفة", [
        ["🚫", "Don't chase or kill it", "لا تطاردها أو تقتلها"],
        ["📍", "Note where & when", "دوّن المكان والوقت"],
        ["📣", "Tell supervisor / QA", "أبلغ المشرف / الجودة"],
        ["📝", "Pest sighting log", "سجل مشاهدة الآفات"],
      ]],
      G: ["do", "Bait stations — hands off", "محطات الطُعم — لا تلمسها", [
        ["👀", "Report damaged stations", "بلّغ عن المحطات التالفة"],
        ["🧹", "Keep the area around clear", "أبقِ المكان حولها نظيفاً"],
      ], [
        ["✋", "Moving or opening them", "تحريكها أو فتحها"],
        ["☠️", "Touching the bait", "لمس الطُعم"],
      ]],
      H: ["cards", "Licensed contractor only", "مقاول مرخّص فقط", [
        ["🪪", "Licensed & trained", "مرخّص ومدرّب"],
        ["🧪", "Approved pesticides", "مبيدات معتمدة"],
        ["📄", "Report every visit", "تقرير بعد كل زيارة"],
        ["🚫", "Staff never spray", "العاملون لا يرشّون أبداً"],
      ]],
      I: ["cards", "Your role in monitoring", "دورك في المراقبة", [
        ["🔦", "Walk the area each shift", "تفقّد المنطقة كل شفت", "Daily"],
        ["📋", "Review sighting reports", "مراجعة تقارير المشاهدة", "Weekly"],
        ["🧑‍🔧", "Contractor visit", "زيارة المقاول", "Monthly"],
      ]],
      J: ["steps", "Pest activity found", "اكتُشف نشاط آفات", [
        ["✋", "HOLD affected product", "احجز المنتج المتأثر"],
        ["📸", "Photograph", "التقط صوراً"],
        ["📣", "Tell QA", "أبلغ الجودة"],
        ["🧑‍🔧", "Call contractor", "اتصل بالمقاول"],
        ["🧽", "Deep clean", "تنظيف عميق"],
      ]],
      K: ["steps", "During a treatment", "أثناء المعالجة", [
        ["🎞️", "Cover or remove food", "غطِّ الغذاء أو أخرجه"],
        ["📣", "Brief the staff", "أبلغ العاملين"],
        ["🧪", "Contractor treats", "المقاول يعالج"],
        ["🧽", "Clean surfaces after", "نظّف الأسطح بعدها"],
      ]],
      L: ["cards", "Pest records", "سجلات الآفات", [
        ["📝", "Sighting log", "سجل المشاهدات"],
        ["📄", "Contractor reports", "تقارير المقاول"],
        ["🗺️", "Bait station map", "خريطة محطات الطُعم"],
        ["🛠️", "Corrective actions", "الإجراءات التصحيحية"],
      ]],
    },
  },
};
