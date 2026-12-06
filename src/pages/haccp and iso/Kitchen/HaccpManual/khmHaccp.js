// src/pages/haccp and iso/Kitchen/HaccpManual/khmHaccp.js
// Kitchen HACCP Manual — Annexes: product descriptions, process flows,
// hazard analysis, HACCP plan (CCPs), OPRP plan and CCP validation.
//
// The hazard analysis is data: every row carries likelihood (l) and severity
// (s); the score and its significance are computed, and khmHaccp.test.js
// checks that each decision agrees with the score and the decision-tree
// answers, so a later edit cannot make the analysis contradict itself.

import { L, LIMITS } from "./khmBase";

/* ═════════════════════════ product descriptions ═════════════════════════ */

export const PRODUCTS = {
  main: {
    title: L("Cooked Main Course", "الأطباق الرئيسية المطبوخة"),
    rows: [
      [L("Product name", "اسم المنتج"), L("Cooked main-course dishes (hot food)", "أطباق رئيسية مطبوخة (طعام ساخن)")],
      [L("Product range", "تشكيلة المنتجات"), L("Biryani and rice dishes, curries and gravies, grilled and roasted meat and poultry, cooked vegetables — as listed in the current menu register", "البرياني وأطباق الأرز، الكاري والصلصات، اللحوم والدواجن المشوية والمحمّرة، الخضار المطبوخة — حسب سجل المنيو الحالي")],
      [L("Main ingredients", "المكونات الرئيسية"), L("Lamb, beef, chicken, rice, vegetables, onion, garlic, spices, vegetable oil; dairy, nuts or sesame where the recipe requires", "لحم ضأن، لحم بقري، دجاج، أرز، خضار، بصل، ثوم، بهارات، زيت نباتي؛ ومنتجات ألبان أو مكسرات أو سمسم حسب الوصفة")],
      [L("Characteristics", "الخصائص"), L("Cooked, high moisture, pH above 4.6 — supports pathogen growth (high-risk food)", "مطبوخ، رطوبة عالية، pH أعلى من 4.6 — يدعم نمو الممرضات (غذاء عالي الخطورة)")],
      [L("Key process steps", "خطوات العملية الرئيسية"), L("Receiving → storage → thawing → preparation → cooking → hot holding or blast chilling → packing & labelling → transport / delivery", "الاستلام ← التخزين ← إذابة التجميد ← التحضير ← الطبخ ← الحفظ الساخن أو التبريد السريع ← التعبئة ووضع الملصقات ← النقل / التوصيل")],
      [L("Significant hazards", "المخاطر الجوهرية"), L("Biological: Salmonella, Campylobacter, E. coli, S. aureus, Bacillus cereus, Clostridium perfringens. Chemical: allergens, cleaning residues, degraded frying oil. Physical: bone, packaging, metal", "بيولوجية: السالمونيلا، الكامبيلوباكتر، E. coli، المكورات العنقودية الذهبية، Bacillus cereus، Clostridium perfringens. كيميائية: مسببات الحساسية، بقايا التنظيف، زيت القلي المتحلل. فيزيائية: عظم، تغليف، معدن")],
      [L("Control measures", "إجراءات التحكم"), L("Approved suppliers, receiving and storage temperature (OPRP-1/2), chiller thawing (OPRP-3), cooking (CCP-2), blast chilling (CCP-3), reheating (CCP-4), hot holding (CCP-5), chilled holding (CCP-6), transport (CCP-7), PRPs", "موردون معتمدون، حرارة الاستلام والتخزين (OPRP-1/2)، الإذابة في المبرد (OPRP-3)، الطبخ (CCP-2)، التبريد السريع (CCP-3)، إعادة التسخين (CCP-4)، الحفظ الساخن (CCP-5)، الحفظ المبرّد (CCP-6)، النقل (CCP-7)، البرامج الأولية")],
      [L("Packaging — inner", "التغليف — الداخلي"), L("Food-grade disposable containers with lids (aluminium / PP); lidded gastronorm pans for branch supply", "حاويات غذائية تُستعمل مرة واحدة بأغطية (ألمنيوم / بولي بروبيلين)؛ وأوعية جاسترونورم بأغطية لتوريد الفروع")],
      [L("Packaging — outer", "التغليف — الخارجي"), L("Pre-heated insulated hot boxes; closed food-grade crates for chilled food; sealed delivery bags", "صناديق حرارية معزولة مسخّنة مسبقاً؛ صناديق غذائية مغلقة للطعام المبرّد؛ حقائب توصيل مختومة")],
      [L("Storage", "الحفظ"), L(`Hot ${LIMITS.hotHold} or chilled 0 – 5°C after blast chilling`, `ساخن ${LIMITS.hotHold} أو مبرّد 0 – 5°م بعد التبريد السريع`)],
      [L("Shelf life", "مدة الصلاحية"), L("Hot held: same day within the service period · Blast chilled: 72 hours at 0 – 5°C", "محفوظ ساخناً: اليوم نفسه ضمن فترة الخدمة · مبرّد سريعاً: 72 ساعة عند 0 – 5°م")],
      [L("Labelling", "الملصق"), L("Product, production date / time and batch, use-by, storage and reheating instruction, allergens (see 3.15)", "المنتج، تاريخ / وقت الإنتاج والدفعة، تاريخ الاستخدام، تعليمات الحفظ وإعادة التسخين، مسببات الحساسية (انظر 3.15)")],
      [L("Distribution", "التوزيع"), L("Company temperature-controlled vehicles to branches (Dubai & Abu Dhabi); company drivers for home delivery", "مركبات الشركة المضبوطة الحرارة إلى الفروع (دبي وأبوظبي)؛ وسائقو الشركة للتوصيل المنزلي")],
      [L("Microbiological criteria", "المعايير الميكروبيولوجية"), L("Within UAE.S GSO 1016 limits for ready-to-eat cooked foods; verified monthly", "ضمن حدود UAE.S GSO 1016 للأغذية المطبوخة الجاهزة للأكل؛ ويُتحقق منها شهرياً")],
      [L("Intended use & consumer", "الاستخدام المقصود والمستهلك"), L("Ready to eat hot. General public. Not suitable for people allergic to an allergen declared on the label", "جاهز للأكل ساخناً. لعامة الناس. غير مناسب لمن لديه حساسية من مسبب معلن على الملصق")],
      [L("Customer preparation", "تحضير العميل"), L("Eat immediately. Chilled product: reheat once to ≥ 75°C at the point of use", "يؤكل فوراً. المنتج المبرّد: يُعاد تسخينه مرة واحدة إلى ≥ 75°م عند الاستخدام")],
    ],
  },
  salad: {
    title: L("Salads & Cold Mezze", "السلطات والمقبلات الباردة"),
    rows: [
      [L("Product name", "اسم المنتج"), L("Ready-to-eat salads and cold mezze (chilled food)", "سلطات ومقبلات باردة جاهزة للأكل (طعام مبرّد)")],
      [L("Product range", "تشكيلة المنتجات"), L("Green and vegetable salads, chicken salads, hummus, muttabal and cold mezze — as listed in the current menu register", "السلطات الخضراء وسلطات الخضار، سلطات الدجاج، الحمص، المتبل والمقبلات الباردة — حسب سجل المنيو الحالي")],
      [L("Main ingredients", "المكونات الرئيسية"), L("Fresh vegetables and herbs, cooked chickpeas and aubergine, tahini, olive oil, lemon juice, garlic, salt, spices; cooked chicken (from the main-course flow); yoghurt, cheese or mustard where the recipe requires", "خضار وأعشاب طازجة، حمص وباذنجان مطبوخ، طحينة، زيت زيتون، عصير ليمون، ثوم، ملح، بهارات؛ دجاج مطبوخ (من مسار الأطباق الرئيسية)؛ ولبن أو جبن أو خردل حسب الوصفة")],
      [L("Characteristics", "الخصائص"), L("Raw and cooked ingredients, no kill step after assembly, high moisture — high-risk ready-to-eat food", "مكونات نيئة ومطبوخة، لا خطوة قتل بعد التجميع، رطوبة عالية — غذاء جاهز للأكل عالي الخطورة")],
      [L("Key process steps", "خطوات العملية الرئيسية"), L("Receiving → storage → washing & sanitising → cutting → mixing / assembling → packing & labelling → chilled holding → transport / delivery", "الاستلام ← التخزين ← الغسل والتعقيم ← التقطيع ← الخلط / التجميع ← التعبئة ووضع الملصقات ← الحفظ المبرّد ← النقل / التوصيل")],
      [L("Significant hazards", "المخاطر الجوهرية"), L("Biological: E. coli (incl. STEC), Salmonella, Listeria monocytogenes, S. aureus, norovirus. Chemical: sesame and other allergens, sanitizer residue, pesticides. Physical: soil, stones, insects, packaging", "بيولوجية: E. coli (ومنها STEC)، السالمونيلا، الليستيريا، المكورات العنقودية الذهبية، النوروفيروس. كيميائية: السمسم وغيره من مسببات الحساسية، بقايا المعقّم، المبيدات. فيزيائية: أتربة، حصى، حشرات، تغليف")],
      [L("Control measures", "إجراءات التحكم"), L("Approved suppliers, storage temperature (OPRP-2), washing & sanitising (CCP-1), separate cold preparation area, chilled holding (CCP-6), transport (CCP-7), allergen management, PRPs", "موردون معتمدون، حرارة التخزين (OPRP-2)، الغسل والتعقيم (CCP-1)، منطقة تحضير بارد منفصلة، الحفظ المبرّد (CCP-6)، النقل (CCP-7)، إدارة مسببات الحساسية، البرامج الأولية")],
      [L("Packaging — inner", "التغليف — الداخلي"), L("Food-grade sealed containers / trays with lids", "حاويات / صوانٍ غذائية محكمة بأغطية")],
      [L("Packaging — outer", "التغليف — الخارجي"), L("Closed food-grade crates in chilled vehicles; sealed delivery bags with cold compartment", "صناديق غذائية مغلقة في مركبات مبردة؛ حقائب توصيل مختومة بقسم بارد")],
      [L("Storage", "الحفظ"), L("Chilled 0 – 5°C", "مبرّد 0 – 5°م")],
      [L("Shelf life", "مدة الصلاحية"), L("72 hours at 0 – 5°C from production", "72 ساعة عند 0 – 5°م من الإنتاج")],
      [L("Labelling", "الملصق"), L("Product, production date / time and batch, use-by, “keep chilled ≤ 5°C”, allergens (see 3.15)", "المنتج، تاريخ / وقت الإنتاج والدفعة، تاريخ الاستخدام، “يُحفظ مبرداً ≤ 5°م”، مسببات الحساسية (انظر 3.15)")],
      [L("Distribution", "التوزيع"), L("Company refrigerated vehicles to branches (Dubai & Abu Dhabi); company drivers for home delivery", "مركبات الشركة المبردة إلى الفروع (دبي وأبوظبي)؛ وسائقو الشركة للتوصيل المنزلي")],
      [L("Microbiological criteria", "المعايير الميكروبيولوجية"), L("Within UAE.S GSO 1016 limits for ready-to-eat salads; verified monthly", "ضمن حدود UAE.S GSO 1016 للسلطات الجاهزة للأكل؛ ويُتحقق منها شهرياً")],
      [L("Intended use & consumer", "الاستخدام المقصود والمستهلك"), L("Ready to eat cold, no further preparation. General public. Not suitable for people allergic to a declared allergen", "جاهز للأكل بارداً دون تحضير إضافي. لعامة الناس. غير مناسب لمن لديه حساسية من مسبب معلن")],
      [L("Customer preparation", "تحضير العميل"), L("Keep chilled and eat before the use-by date", "يُحفظ مبرداً ويؤكل قبل تاريخ الاستخدام")],
    ],
  },
};

/* ═════════════════════════ process flows ═════════════════════════
   A flow is a list of stages; each stage holds one to four parallel steps.
   `code` marks a CCP / OPRP; `temp` is the limit chip. */

const S = (en, ar, extra) => ({ label: L(en, ar), ...extra });

export const FLOWS = {
  main: {
    title: L("Process Flow — Cooked Main Course", "مخطط العملية — الأطباق الرئيسية المطبوخة"),
    stages: [
      [
        S("Receiving chilled food", "استلام الغذاء المبرّد", { code: "OPRP-1", temp: "≤ 5°C" }),
        S("Receiving frozen food", "استلام الغذاء المجمّد", { code: "OPRP-1", temp: LIMITS.frozenProduct }),
        S("Receiving fruit & vegetables", "استلام الخضار والفواكه"),
        S("Receiving dry goods", "استلام المواد الجافة"),
      ],
      [
        S("Chilled storage", "التخزين المبرّد", { code: "OPRP-2", temp: LIMITS.chilled }),
        S("Frozen storage", "التخزين المجمّد", { code: "OPRP-2", temp: LIMITS.frozenProduct }),
        S("Chilled storage — produce", "التخزين المبرّد — الخضار", { code: "OPRP-2", temp: LIMITS.chilled }),
        S("Dry store", "المخزن الجاف", { temp: LIMITS.dryStore }),
      ],
      [
        S("Thawing in chiller", "الإذابة في المبرد", { code: "OPRP-3", temp: LIMITS.thaw }),
        S("Washing — vegetables", "غسل الخضار"),
        S("Picking & washing — rice, pulses", "تنقية وغسل الأرز والبقوليات"),
      ],
      [S("Preparation & cutting (raw meat / poultry separate from vegetables)", "التحضير والتقطيع (اللحوم / الدواجن النيئة منفصلة عن الخضار)")],
      [S("Marination / mixing", "التتبيل / الخلط")],
      [S("Cooking", "الطبخ", { code: "CCP-2", temp: `${LIMITS.cookCore} · ${LIMITS.cookPoultry}` })],
      [
        S("Hot holding", "الحفظ الساخن", { code: "CCP-5", temp: LIMITS.hotHold }),
        S("Blast chilling", "التبريد السريع", { code: "CCP-3", temp: LIMITS.blastChill }),
      ],
      [
        S("Portioning, packing & labelling — hot", "التقسيم والتعبئة ووضع الملصقات — ساخن"),
        S("Packing & labelling — chilled", "التعبئة ووضع الملصقات — مبرّد"),
      ],
      [S("Chilled holding of finished food", "الحفظ المبرّد للمنتج النهائي", { code: "CCP-6", temp: "≤ 5°C" })],
      [S("Transport to branches / home delivery", "النقل إلى الفروع / التوصيل للمنازل", { code: "CCP-7", temp: `${LIMITS.hotHold} · ≤ 5°C` })],
      [S("Reheating at point of use (chilled product)", "إعادة التسخين عند الاستخدام (المنتج المبرّد)", { code: "CCP-4", temp: LIMITS.reheat })],
    ],
    side: L("Waste, rejected and returned food → recorded → disposal (4.5)", "النفايات والطعام المرفوض والمرتجع ← التسجيل ← التخلص (4.5)"),
  },
  salad: {
    title: L("Process Flow — Salads & Cold Mezze", "مخطط العملية — السلطات والمقبلات الباردة"),
    stages: [
      [
        S("Receiving fruit & vegetables", "استلام الخضار والفواكه"),
        S("Receiving chilled ingredients", "استلام المكونات المبرّدة", { code: "OPRP-1", temp: "≤ 5°C" }),
        S("Receiving dry goods (tahini, oils, spices)", "استلام المواد الجافة (طحينة، زيوت، بهارات)"),
      ],
      [
        S("Chilled storage — produce", "التخزين المبرّد — الخضار", { code: "OPRP-2", temp: LIMITS.chilled }),
        S("Chilled storage — ingredients", "التخزين المبرّد — المكونات", { code: "OPRP-2", temp: LIMITS.chilled }),
        S("Dry store", "المخزن الجاف", { temp: LIMITS.dryStore }),
      ],
      [S("Washing & sanitising (Peratek; chlorine back-up)", "الغسل والتعقيم (Peratek؛ الكلور بديل)", { code: "CCP-1", temp: LIMITS.paa })],
      [S("Cutting — cold preparation area", "التقطيع — منطقة التحضير البارد")],
      [S("Mixing, dressing & assembling (+ cooked chicken after CCP-3)", "الخلط والتتبيل والتجميع (+ الدجاج المطبوخ بعد CCP-3)")],
      [S("Packing & labelling", "التعبئة ووضع الملصقات")],
      [S("Chilled holding of finished food", "الحفظ المبرّد للمنتج النهائي", { code: "CCP-6", temp: "≤ 5°C" })],
      [S("Transport to branches / home delivery", "النقل إلى الفروع / التوصيل للمنازل", { code: "CCP-7", temp: "≤ 5°C" })],
    ],
    side: L("Waste, rejected and returned food → recorded → disposal (4.5)", "النفايات والطعام المرفوض والمرتجع ← التسجيل ← التخلص (4.5)"),
  },
};

/* ═════════════════════════ hazard analysis ═════════════════════════
   h(type, hazard, l, s, measure, decision, q, why)
   type: "B" biological · "C" chemical · "A" allergen · "P" physical
   q:    decision-tree answers [Q1, Q2, Q3, Q4] — "-" when the tree is not
         applied (score below 4) or the question is not reached.
   decision: "PRP" | "OPRP-n" | "CCP-n" */

const h = (type, hazard, l, s, measure, decision, q, why) => ({ type, hazard, l, s, measure, decision, q, why });
const NA = ["-", "-", "-", "-"];

/* Recurring low-risk rows (score ≤ 3, controlled by PRPs). */
const P_PACK = h("P", L("Foreign bodies — packaging, hair, plastic, glass", "أجسام غريبة — تغليف، شعر، بلاستيك، زجاج"), 1, 2,
  L("Covered food, GMP, glass & brittle-plastic control", "طعام مغطى، ممارسات التصنيع الجيدة، ضبط الزجاج والبلاستيك القابل للكسر"), "PRP", NA,
  L("Not significant — controlled by PRPs (2.4, 5.5)", "غير جوهري — تضبطه البرامج الأولية (2.4، 5.5)"));
const C_CLEAN = h("C", L("Cleaning-chemical residues", "بقايا مواد التنظيف"), 1, 2,
  L("Approved chemicals, correct dilution, rinsing, separate chemical store", "مواد معتمدة، تخفيف صحيح، شطف، مخزن كيماويات منفصل"), "PRP", NA,
  L("Not significant — controlled by PRPs (4.2, 4.3)", "غير جوهري — تضبطه البرامج الأولية (4.2، 4.3)"));
const A_CROSS = h("A", L("Allergen cross-contact / wrong declaration", "تلامس مسببات الحساسية / إعلان خاطئ"), 1, 3,
  L("Allergen matrix, segregation, dedicated utensils, label check", "مصفوفة الحساسية، الفصل، أدوات مخصصة، فحص الملصق"), "PRP", NA,
  L("Not significant with allergen management in place (3.18)", "غير جوهري مع تطبيق إدارة مسببات الحساسية (3.18)"));

const RECEIVING_CHILLED = (label) => ({
  step: label,
  hazards: [
    h("B", L("Pathogens present; growth after temperature abuse in transit (Salmonella, Campylobacter, E. coli, S. aureus toxin)", "وجود ممرضات؛ ونموها بعد إساءة الحرارة أثناء النقل (السالمونيلا، الكامبيلوباكتر، E. coli، سم المكورات العنقودية)"), 2, 3,
      L(`Approved suppliers; product ${LIMITS.chilled} checked on every delivery; reject`, `موردون معتمدون؛ فحص حرارة المنتج ${LIMITS.chilled} في كل شحنة؛ الرفض`), "OPRP-1", ["Y", "N", "Y", "Y"],
      L("Significant. Cooking (CCP-2) eliminates vegetative pathogens, so not a CCP; temperature acceptance is kept as OPRP-1 because heat-stable toxins can form before cooking", "جوهري. الطبخ (CCP-2) يقضي على الممرضات الخضرية فليست نقطة حرجة؛ ويبقى قبول الحرارة OPRP-1 لأن السموم المقاومة للحرارة قد تتكون قبل الطبخ")),
    h("C", L("Veterinary residues, undeclared additives", "بقايا أدوية بيطرية، مضافات غير معلنة"), 1, 2,
      L("Approved, licensed suppliers; certificates; label check", "موردون معتمدون ومرخصون؛ شهادات؛ فحص الملصق"), "PRP", NA,
      L("Not significant — supplier approval (3.2)", "غير جوهري — اعتماد الموردين (3.2)")),
    h("P", L("Bone fragments, packaging pieces", "شظايا عظم، قطع تغليف"), 1, 2,
      L("Supplier specification; visual check at receiving and preparation", "مواصفات المورد؛ فحص بصري عند الاستلام والتحضير"), "PRP", NA,
      L("Not significant — controlled by PRPs", "غير جوهري — تضبطه البرامج الأولية")),
  ],
});

export const HAZARDS = {
  main: {
    title: L("Hazard Analysis — Cooked Main Course", "تحليل المخاطر — الأطباق الرئيسية المطبوخة"),
    steps: [
      RECEIVING_CHILLED(L("Receiving chilled food (meat, poultry, dairy)", "استلام الغذاء المبرّد (لحوم، دواجن، ألبان)")),
      {
        step: L("Receiving frozen food", "استلام الغذاء المجمّد"),
        hazards: [
          h("B", L("Growth of pathogens after partial thawing in transit", "نمو الممرضات بعد ذوبان جزئي أثناء النقل"), 2, 2,
            L(`Product ${LIMITS.frozenProduct}, frozen hard; reject softened product`, `المنتج ${LIMITS.frozenProduct}، متجمد صلب؛ رفض المنتج الطري`), "OPRP-1", ["Y", "N", "Y", "Y"],
            L("Significant; eliminated later by cooking (CCP-2) — temperature acceptance kept as OPRP-1", "جوهري؛ يقضي عليه الطبخ لاحقاً (CCP-2) — ويبقى قبول الحرارة OPRP-1")),
          h("C", L("Veterinary residues", "بقايا أدوية بيطرية"), 1, 2,
            L("Approved suppliers; health and halal certificates", "موردون معتمدون؛ شهادات صحية وحلال"), "PRP", NA,
            L("Not significant — supplier approval (3.2)", "غير جوهري — اعتماد الموردين (3.2)")),
          P_PACK,
        ],
      },
      {
        step: L("Receiving fresh fruit & vegetables", "استلام الخضار والفواكه الطازجة"),
        hazards: [
          h("B", L("Pathogens on produce (E. coli, Salmonella, Listeria)", "ممرضات على الخضار (E. coli، السالمونيلا، الليستيريا)"), 2, 2,
            L("Approved suppliers; visual check; chilled storage", "موردون معتمدون؛ فحص بصري؛ تخزين مبرّد"), "PRP", ["Y", "N", "Y", "Y"],
            L("Significant, but eliminated at a later step — cooking (CCP-2)", "جوهري، لكن يُقضى عليه في خطوة لاحقة — الطبخ (CCP-2)")),
          h("C", L("Pesticide residues", "بقايا المبيدات"), 1, 2,
            L("Approved suppliers; washing", "موردون معتمدون؛ الغسل"), "PRP", NA,
            L("Not significant — supplier approval and washing", "غير جوهري — اعتماد الموردين والغسل")),
          h("P", L("Soil, stones, insects", "أتربة، حصى، حشرات"), 1, 2,
            L("De-boxing, sorting and washing", "إزالة الكراتين والفرز والغسل"), "PRP", NA,
            L("Not significant — removed by washing", "غير جوهري — يُزال بالغسل")),
        ],
      },
      {
        step: L("Receiving dry goods (rice, pulses, spices, oils)", "استلام المواد الجافة (أرز، بقوليات، بهارات، زيوت)"),
        hazards: [
          h("B", L("Salmonella in spices; pest contamination", "السالمونيلا في البهارات؛ تلوث بالآفات"), 1, 2,
            L("Approved suppliers; intact packaging; spices added before cooking", "موردون معتمدون؛ تغليف سليم؛ إضافة البهارات قبل الطبخ"), "PRP", NA,
            L("Not significant — supplier approval; cooking follows", "غير جوهري — اعتماد الموردين؛ ويليه الطبخ")),
          h("C", L("Mycotoxins, heavy metals", "السموم الفطرية، المعادن الثقيلة"), 1, 3,
            L("Approved suppliers; certificates of analysis on request", "موردون معتمدون؛ شهادات تحليل عند الطلب"), "PRP", NA,
            L("Not significant — supplier approval (3.2)", "غير جوهري — اعتماد الموردين (3.2)")),
          A_CROSS,
          P_PACK,
        ],
      },
      {
        step: L("Chilled storage", "التخزين المبرّد"),
        hazards: [
          h("B", L("Growth of pathogens if above 5°C", "نمو الممرضات إذا تجاوزت الحرارة 5°م"), 2, 3,
            L(`Chillers ${LIMITS.chilled}, monitored every 3 h; FEFO; raw below ready-to-eat; covered`, `المبردات ${LIMITS.chilled}، مراقبة كل 3 ساعات؛ FEFO؛ النيء أسفل الجاهز للأكل؛ مغطى`), "OPRP-2", ["Y", "N", "Y", "Y"],
            L("Significant; raw materials are cooked later (CCP-2) — storage temperature kept as OPRP-2; finished food is covered by CCP-6", "جوهري؛ المواد الخام تُطبخ لاحقاً (CCP-2) — وتبقى حرارة التخزين OPRP-2؛ والمنتج النهائي تغطيه CCP-6")),
          A_CROSS,
          P_PACK,
        ],
      },
      {
        step: L("Frozen storage", "التخزين المجمّد"),
        hazards: [
          h("B", L("Thawing and growth after freezer failure", "الذوبان والنمو بعد عطل الفريزر"), 2, 2,
            L(`Product ${LIMITS.frozenProduct}; freezer air ${LIMITS.freezerAir}, monitored every 3 h`, `المنتج ${LIMITS.frozenProduct}؛ هواء الفريزر ${LIMITS.freezerAir}، مراقبة كل 3 ساعات`), "OPRP-2", ["Y", "N", "Y", "Y"],
            L("Significant; eliminated later by cooking (CCP-2) — kept as OPRP-2", "جوهري؛ يقضي عليه الطبخ لاحقاً (CCP-2) — ويبقى OPRP-2")),
          P_PACK,
        ],
      },
      {
        step: L("Dry storage", "التخزين الجاف"),
        hazards: [
          h("B", L("Mould growth from moisture; pest contamination", "نمو العفن بسبب الرطوبة؛ تلوث بالآفات"), 1, 2,
            L(`Dry store ${LIMITS.dryStore}; off the floor; pest control`, `المخزن الجاف ${LIMITS.dryStore}؛ مرفوع عن الأرض؛ مكافحة الآفات`), "PRP", NA,
            L("Not significant — controlled by PRPs (2.7, 4.4)", "غير جوهري — تضبطه البرامج الأولية (2.7، 4.4)")),
          h("C", L("Contamination by cleaning chemicals", "تلوث بمواد التنظيف"), 1, 2,
            L("Chemicals in a separate locked store", "الكيماويات في مخزن منفصل مقفل"), "PRP", NA,
            L("Not significant — chemical control (4.3)", "غير جوهري — ضبط الكيماويات (4.3)")),
          P_PACK,
        ],
      },
      {
        step: L("Thawing", "إذابة التجميد"),
        hazards: [
          h("B", L("Growth of pathogens on the surface during thawing", "نمو الممرضات على السطح أثناء الإذابة"), 2, 3,
            L(`Thaw only in a chiller ${LIMITS.thaw}; bottom shelf; labelled`, `الإذابة في المبرد فقط ${LIMITS.thaw}؛ الرف السفلي؛ موسوم`), "OPRP-3", ["Y", "N", "Y", "Y"],
            L("Significant; cooking (CCP-2) eliminates vegetative pathogens — thawing conditions kept as OPRP-3", "جوهري؛ الطبخ (CCP-2) يقضي على الممرضات الخضرية — وتبقى ظروف الإذابة OPRP-3")),
          h("B", L("Cross-contamination from thaw drip", "تلوث متبادل من سائل الإذابة"), 1, 3,
            L("Trays with lips on the bottom shelf, away from ready-to-eat food", "صوانٍ بحواف على الرف السفلي بعيداً عن الجاهز للأكل"), "PRP", NA,
            L("Not significant — storage rules (2.7)", "غير جوهري — قواعد التخزين (2.7)")),
        ],
      },
      {
        step: L("Washing — vegetables, rice & pulses", "الغسل — الخضار والأرز والبقوليات"),
        hazards: [
          h("B", L("Pathogens remaining on produce", "ممرضات متبقية على الخضار"), 1, 2,
            L("Washing under running potable water", "الغسل تحت ماء جارٍ صالح للشرب"), "PRP", NA,
            L("Not significant — cooking (CCP-2) follows", "غير جوهري — يليه الطبخ (CCP-2)")),
          h("C", L("Pesticide residues", "بقايا المبيدات"), 1, 2,
            L("Washing under running water", "الغسل تحت الماء الجاري"), "PRP", NA,
            L("Not significant — reduced by washing", "غير جوهري — يقلّه الغسل")),
          h("P", L("Stones and grit in rice / pulses", "حصى ورمل في الأرز / البقوليات"), 1, 2,
            L("Picking and washing before cooking", "التنقية والغسل قبل الطبخ"), "PRP", NA,
            L("Not significant — removed by picking", "غير جوهري — يُزال بالتنقية")),
        ],
      },
      {
        step: L("Preparation & cutting", "التحضير والتقطيع"),
        hazards: [
          h("B", L("Cross-contamination raw → ready-to-eat; growth at room temperature", "تلوث متبادل من النيء إلى الجاهز للأكل؛ نمو في حرارة الغرفة"), 2, 3,
            L("Separate raw area, colour-coded boards, sanitising, max 30 min at room temperature", "منطقة نيء منفصلة، ألواح ملوّنة، تعقيم، 30 دقيقة كحد أقصى في حرارة الغرفة"), "PRP", ["Y", "N", "Y", "Y"],
            L("Significant, but eliminated at a later step — cooking (CCP-2); transfer to ready-to-eat food is prevented by PRPs (2.5, 3.7)", "جوهري، لكن يُقضى عليه لاحقاً — الطبخ (CCP-2)؛ ويُمنع انتقاله إلى الجاهز للأكل بالبرامج الأولية (2.5، 3.7)")),
          C_CLEAN,
          A_CROSS,
          h("P", L("Bone splinters, metal from knives / equipment", "شظايا عظم، معدن من السكاكين / المعدات"), 1, 2,
            L("Equipment inspection; damaged knives withdrawn; visual check", "فحص المعدات؛ سحب السكاكين التالفة؛ فحص بصري"), "PRP", NA,
            L("Not significant — controlled by PRPs (2.5, 4.1)", "غير جوهري — تضبطه البرامج الأولية (2.5، 4.1)")),
        ],
      },
      {
        step: L("Marination / mixing", "التتبيل / الخلط"),
        hazards: [
          h("B", L("Growth while marinating outside the chiller", "النمو أثناء التتبيل خارج المبرد"), 1, 3,
            L("Marinate in the chiller at ≤ 5°C; small batches", "التتبيل في المبرد عند ≤ 5°م؛ دفعات صغيرة"), "PRP", NA,
            L("Not significant — cooking (CCP-2) follows", "غير جوهري — يليه الطبخ (CCP-2)")),
          A_CROSS,
        ],
      },
      {
        step: L("Cooking", "الطبخ"),
        hazards: [
          h("B", L("Survival of vegetative pathogens (Salmonella, Campylobacter, E. coli)", "بقاء الممرضات الخضرية (السالمونيلا، الكامبيلوباكتر، E. coli)"), 2, 3,
            L(`Core ${LIMITS.cookCore} (poultry & minced ${LIMITS.cookPoultry}) for ≥ 15 s, every batch`, `حرارة المركز ${LIMITS.cookCore} (الدواجن والمفروم ${LIMITS.cookPoultry}) لمدة ≥ 15 ث، لكل دفعة`), "CCP-2", ["Y", "Y", "-", "-"],
            L("This step is designed to eliminate the hazard — CCP", "هذه الخطوة مصممة للقضاء على الخطر — نقطة تحكم حرجة")),
          h("C", L("Polar compounds from degraded frying oil", "مركبات قطبية من زيت القلي المتحلل"), 1, 2,
            L("Daily FFA strip test; oil changed per 3.9", "فحص يومي بشرائح FFA؛ تغيير الزيت حسب 3.9"), "PRP", NA,
            L("Not significant — oil management (3.9)", "غير جوهري — إدارة الزيت (3.9)")),
          P_PACK,
        ],
      },
      {
        step: L("Hot holding", "الحفظ الساخن"),
        hazards: [
          h("B", L("Growth of spore-formers (B. cereus, C. perfringens) below 60°C", "نمو البكتيريا المتجرثمة (B. cereus، C. perfringens) تحت 60°م"), 2, 3,
            L(`Hold ${LIMITS.hotHold}; check every 2 h`, `الحفظ ${LIMITS.hotHold}؛ الفحص كل ساعتين`), "CCP-5", ["Y", "N", "Y", "N"],
            L("No later step removes the hazard (food is eaten hot as supplied) — CCP", "لا توجد خطوة لاحقة تزيل الخطر (يؤكل الطعام ساخناً كما وُرّد) — نقطة تحكم حرجة")),
          P_PACK,
        ],
      },
      {
        step: L("Blast chilling", "التبريد السريع"),
        hazards: [
          h("B", L("Germination and growth of spore-formers during slow cooling (B. cereus, C. perfringens)", "إنبات ونمو البكتيريا المتجرثمة أثناء التبريد البطيء (B. cereus، C. perfringens)"), 2, 3,
            L(`${LIMITS.blastChill}; back-up ${LIMITS.coolStage1}, ${LIMITS.coolStage2}`, `${LIMITS.blastChill}؛ البديل ${LIMITS.coolStage1}، ${LIMITS.coolStage2}`), "CCP-3", ["Y", "Y", "-", "-"],
            L("This step is designed to prevent growth to an unacceptable level — CCP", "هذه الخطوة مصممة لمنع النمو إلى مستوى غير مقبول — نقطة تحكم حرجة")),
          P_PACK,
        ],
      },
      {
        step: L("Packing & labelling", "التعبئة ووضع الملصقات"),
        hazards: [
          h("B", L("Recontamination from hands, surfaces or packaging", "إعادة التلوث من الأيدي أو الأسطح أو التغليف"), 1, 3,
            L("GMP, gloves / utensils, clean food-grade packaging", "ممارسات التصنيع الجيدة، قفازات / أدوات، تغليف غذائي نظيف"), "PRP", NA,
            L("Not significant — controlled by PRPs (3.7, 5.5)", "غير جوهري — تضبطه البرامج الأولية (3.7، 5.5)")),
          h("A", L("Wrong label or undeclared allergen", "ملصق خاطئ أو مسبب حساسية غير معلن"), 1, 3,
            L("Labels printed from the menu register; label check before dispatch", "الملصقات تُطبع من سجل المنيو؛ فحص الملصق قبل الإرسال"), "PRP", NA,
            L("Not significant with label control in place (3.15, 3.18)", "غير جوهري مع ضبط الملصقات (3.15، 3.18)")),
          P_PACK,
        ],
      },
      {
        step: L("Chilled holding of finished food", "الحفظ المبرّد للمنتج النهائي"),
        hazards: [
          h("B", L("Growth of pathogens and toxin formation above 5°C", "نمو الممرضات وتكوّن السموم فوق 5°م"), 2, 3,
            L("Product ≤ 5°C checked each batch; chillers monitored every 3 h", "المنتج ≤ 5°م يُفحص لكل دفعة؛ مراقبة المبردات كل 3 ساعات"), "CCP-6", ["Y", "N", "Y", "N"],
            L("Reheating does not destroy heat-stable toxins — no later step removes the hazard: CCP", "إعادة التسخين لا تقضي على السموم المقاومة للحرارة — لا خطوة لاحقة تزيل الخطر: نقطة تحكم حرجة")),
          P_PACK,
        ],
      },
      {
        step: L("Transport to branches / home delivery", "النقل إلى الفروع / التوصيل للمنازل"),
        hazards: [
          h("B", L("Growth of pathogens if hot food falls below 60°C or chilled food rises above 5°C", "نمو الممرضات إذا انخفض الطعام الساخن عن 60°م أو ارتفع المبرّد عن 5°م"), 2, 3,
            L("Pre-chilled vehicle / pre-heated hot boxes; product temperature at loading and arrival", "مركبة مبردة مسبقاً / صناديق حرارية مسخّنة؛ حرارة المنتج عند التحميل والوصول"), "CCP-7", ["Y", "N", "Y", "N"],
            L("Last control before the consumer; no later step removes the hazard — CCP", "آخر ضابط قبل المستهلك؛ لا خطوة لاحقة تزيل الخطر — نقطة تحكم حرجة")),
          h("C", L("Contamination from non-food items in the vehicle", "تلوث من مواد غير غذائية في المركبة"), 1, 2,
            L("Dedicated, clean food vehicles; food segregated", "مركبات غذائية مخصصة ونظيفة؛ فصل الطعام"), "PRP", NA,
            L("Not significant — vehicle rules (3.16)", "غير جوهري — قواعد المركبات (3.16)")),
          h("P", L("Tampering or foreign bodies after packing", "العبث أو أجسام غريبة بعد التعبئة"), 1, 2,
            L("Sealed containers, crates and delivery bags", "حاويات وصناديق وحقائب توصيل مختومة"), "PRP", NA,
            L("Not significant — sealing and food defence (6.10)", "غير جوهري — الختم والدفاع الغذائي (6.10)")),
        ],
      },
      {
        step: L("Reheating (chilled product, at point of use)", "إعادة التسخين (المنتج المبرّد، عند الاستخدام)"),
        hazards: [
          h("B", L("Survival of vegetative pathogens that grew during chilled storage", "بقاء الممرضات الخضرية التي نمت خلال التخزين المبرّد"), 2, 3,
            L(`Core ${LIMITS.reheat} for ≥ 15 s within 2 h; once only`, `حرارة المركز ${LIMITS.reheat} لمدة ≥ 15 ث خلال ساعتين؛ مرة واحدة فقط`), "CCP-4", ["Y", "Y", "-", "-"],
            L("This step is designed to eliminate the hazard — CCP", "هذه الخطوة مصممة للقضاء على الخطر — نقطة تحكم حرجة")),
        ],
      },
    ],
  },
  salad: {
    title: L("Hazard Analysis — Salads & Cold Mezze", "تحليل المخاطر — السلطات والمقبلات الباردة"),
    steps: [
      {
        step: L("Receiving fresh fruit & vegetables (eaten raw)", "استلام الخضار والفواكه الطازجة (تؤكل نيئة)"),
        hazards: [
          h("B", L("Pathogens on produce (E. coli incl. STEC, Salmonella, Listeria)", "ممرضات على الخضار (E. coli ومنها STEC، السالمونيلا، الليستيريا)"), 2, 3,
            L("Approved suppliers; visual check; chilled storage", "موردون معتمدون؛ فحص بصري؛ تخزين مبرّد"), "PRP", ["Y", "N", "Y", "Y"],
            L("Significant, but reduced to an acceptable level at a later step — washing & sanitising (CCP-1)", "جوهري، لكن يُخفض إلى مستوى مقبول في خطوة لاحقة — الغسل والتعقيم (CCP-1)")),
          h("C", L("Pesticide residues", "بقايا المبيدات"), 1, 2,
            L("Approved suppliers; washing", "موردون معتمدون؛ الغسل"), "PRP", NA,
            L("Not significant — supplier approval and washing", "غير جوهري — اعتماد الموردين والغسل")),
          h("P", L("Soil, stones, insects", "أتربة، حصى، حشرات"), 1, 2,
            L("De-boxing, sorting and washing", "إزالة الكراتين والفرز والغسل"), "PRP", NA,
            L("Not significant — removed by washing", "غير جوهري — يُزال بالغسل")),
        ],
      },
      {
        step: L("Receiving chilled ingredients (yoghurt, cheese, ready ingredients)", "استلام المكونات المبرّدة (لبن، جبن، مكونات جاهزة)"),
        hazards: [
          h("B", L("Growth of pathogens after temperature abuse in transit (Listeria, S. aureus)", "نمو الممرضات بعد إساءة الحرارة أثناء النقل (الليستيريا، المكورات العنقودية)"), 1, 3,
            L(`Sealed products from certified suppliers; OPRP-1 temperature acceptance ${LIMITS.chilled}`, `منتجات مختومة من موردين معتمدين بشهادات؛ قبول الحرارة OPRP-1 ${LIMITS.chilled}`), "PRP", NA,
            L("Low likelihood — sealed, short-life products from certified suppliers; every chilled delivery still passes the OPRP-1 check", "احتمالية منخفضة — منتجات مختومة قصيرة الصلاحية من موردين معتمدين؛ وتمر كل شحنة مبردة بفحص OPRP-1")),
          A_CROSS,
          P_PACK,
        ],
      },
      {
        step: L("Receiving dry goods (tahini, olive oil, spices, pulses)", "استلام المواد الجافة (طحينة، زيت زيتون، بهارات، بقوليات)"),
        hazards: [
          h("B", L("Salmonella in tahini and spices", "السالمونيلا في الطحينة والبهارات"), 1, 3,
            L("Certified suppliers only; certificate of analysis per lot where available", "موردون معتمدون بشهادات فقط؛ شهادة تحليل لكل دفعة عند توفرها"), "PRP", NA,
            L("Not significant with certified suppliers (3.2)", "غير جوهري مع الموردين المعتمدين (3.2)")),
          h("C", L("Mycotoxins (sesame, spices, pulses)", "السموم الفطرية (السمسم، البهارات، البقوليات)"), 1, 3,
            L("Approved suppliers; intact packaging; dry storage", "موردون معتمدون؛ تغليف سليم؛ تخزين جاف"), "PRP", NA,
            L("Not significant — supplier approval (3.2)", "غير جوهري — اعتماد الموردين (3.2)")),
          A_CROSS,
          P_PACK,
        ],
      },
      {
        step: L("Chilled storage", "التخزين المبرّد"),
        hazards: [
          h("B", L("Growth of pathogens if above 5°C (no kill step follows)", "نمو الممرضات إذا تجاوزت الحرارة 5°م (لا تليها خطوة قتل)"), 2, 3,
            L(`Chillers ${LIMITS.chilled}, monitored every 3 h; ready-to-eat above raw; covered`, `المبردات ${LIMITS.chilled}، مراقبة كل 3 ساعات؛ الجاهز للأكل فوق النيء؛ مغطى`), "OPRP-2", ["Y", "N", "Y", "N"],
            L("Categorised as OPRP-2 (ISO 22000 8.5.2.4): storage temperature changes slowly, monitoring every 3 h detects a deviation before growth is hazardous, and stock is evaluated before use", "صُنّف OPRP-2 (ISO 22000 بند 8.5.2.4): حرارة التخزين تتغير ببطء، والمراقبة كل 3 ساعات تكشف الانحراف قبل أن يصبح النمو خطراً، ويُقيَّم المخزون قبل الاستخدام")),
          A_CROSS,
          P_PACK,
        ],
      },
      {
        step: L("Dry storage", "التخزين الجاف"),
        hazards: [
          h("B", L("Mould growth from moisture; pest contamination", "نمو العفن بسبب الرطوبة؛ تلوث بالآفات"), 1, 2,
            L(`Dry store ${LIMITS.dryStore}; off the floor; pest control`, `المخزن الجاف ${LIMITS.dryStore}؛ مرفوع عن الأرض؛ مكافحة الآفات`), "PRP", NA,
            L("Not significant — controlled by PRPs (2.7, 4.4)", "غير جوهري — تضبطه البرامج الأولية (2.7، 4.4)")),
          h("C", L("Contamination by cleaning chemicals", "تلوث بمواد التنظيف"), 1, 2,
            L("Chemicals in a separate locked store", "الكيماويات في مخزن منفصل مقفل"), "PRP", NA,
            L("Not significant — chemical control (4.3)", "غير جوهري — ضبط الكيماويات (4.3)")),
          P_PACK,
        ],
      },
      {
        step: L("Washing & sanitising fruit & vegetables", "غسل وتعقيم الخضار والفواكه"),
        hazards: [
          h("B", L("Survival of pathogens on produce eaten raw", "بقاء الممرضات على خضار تؤكل نيئة"), 2, 3,
            L(`Peratek ${LIMITS.paa}; contact 90 s hard / 60 s soft / 3 min leafy. Back-up: chlorine tablets ${LIMITS.chlorine}, ${LIMITS.chlorineContact}, rinse before and after`, `Peratek ${LIMITS.paa}؛ تلامس 90 ث صلبة / 60 ث طرية / 3 د ورقيات. البديل: أقراص كلور ${LIMITS.chlorine}، دقيقتان، شطف قبل وبعد`), "CCP-1", ["Y", "Y", "-", "-"],
            L("This step is designed to reduce the pathogen load to a safe level — CCP", "هذه الخطوة مصممة لخفض الحمل الميكروبي إلى مستوى آمن — نقطة تحكم حرجة")),
          h("C", L("Excess sanitizer residue", "بقايا معقّم زائدة"), 1, 2,
            L("Upper limit 80 ppm (Peratek) / 200 ppm (chlorine) checked with the CCP-1 strip test; chlorine is rinsed off with potable water", "الحد الأعلى 80 (Peratek) / 200 (كلور) جزء في المليون يُفحص بشريط CCP-1؛ ويُشطف الكلور بماء صالح للشرب"), "PRP", NA,
            L("Not significant — upper limit monitored within CCP-1", "غير جوهري — الحد الأعلى مراقب ضمن CCP-1")),
          h("B", L("Recontamination of sanitised produce", "إعادة تلوث الخضار المعقّمة"), 1, 3,
            L("Dedicated green containers; sanitised and unsanitised produce kept apart", "حاويات خضراء مخصصة؛ فصل المعقّم عن غير المعقّم"), "PRP", NA,
            L("Not significant — controlled by PRPs (2.5, 3.6)", "غير جوهري — تضبطه البرامج الأولية (2.5، 3.6)")),
        ],
      },
      {
        step: L("Cutting — cold preparation area", "التقطيع — منطقة التحضير البارد"),
        hazards: [
          h("B", L("Contamination from hands, boards or raw food; growth at room temperature", "تلوث من الأيدي أو الألواح أو الطعام النيء؛ نمو في حرارة الغرفة"), 1, 3,
            L("Separate cold area, green boards, sanitising, gloves, max 30 min at room temperature", "منطقة باردة منفصلة، ألواح خضراء، تعقيم، قفازات، 30 دقيقة كحد أقصى في حرارة الغرفة"), "PRP", NA,
            L("Not significant with the cold-area PRPs in place (2.3, 2.5, 3.7)", "غير جوهري مع تطبيق برامج المنطقة الباردة (2.3، 2.5، 3.7)")),
          C_CLEAN,
          h("P", L("Metal from knives / equipment", "معدن من السكاكين / المعدات"), 1, 2,
            L("Equipment inspection; damaged items withdrawn", "فحص المعدات؛ سحب الأدوات التالفة"), "PRP", NA,
            L("Not significant — controlled by PRPs (2.5, 4.1)", "غير جوهري — تضبطه البرامج الأولية (2.5، 4.1)")),
        ],
      },
      {
        step: L("Mixing, dressing & assembling", "الخلط والتتبيل والتجميع"),
        hazards: [
          h("B", L("Contamination and growth during assembly (incl. cooked chicken)", "التلوث والنمو أثناء التجميع (ومنه الدجاج المطبوخ)"), 1, 3,
            L("Chilled ingredients; cooked chicken only after CCP-3; small batches; max 30 min out of chiller", "مكونات مبردة؛ الدجاج المطبوخ بعد CCP-3 فقط؛ دفعات صغيرة؛ 30 دقيقة كحد أقصى خارج المبرد"), "PRP", NA,
            L("Not significant — controlled by PRPs (3.7)", "غير جوهري — تضبطه البرامج الأولية (3.7)")),
          h("A", L("Sesame (tahini), milk, mustard, nuts — cross-contact or wrong recipe", "السمسم (طحينة)، الحليب، الخردل، المكسرات — تلامس أو وصفة خاطئة"), 1, 3,
            L("Allergen matrix, dedicated utensils, allergen-free items prepared first", "مصفوفة الحساسية، أدوات مخصصة، تحضير الأصناف الخالية أولاً"), "PRP", NA,
            L("Not significant with allergen management in place (3.18)", "غير جوهري مع تطبيق إدارة مسببات الحساسية (3.18)")),
          C_CLEAN,
        ],
      },
      {
        step: L("Packing & labelling", "التعبئة ووضع الملصقات"),
        hazards: [
          h("B", L("Recontamination from hands, surfaces or packaging", "إعادة التلوث من الأيدي أو الأسطح أو التغليف"), 1, 3,
            L("GMP, gloves / utensils, clean food-grade packaging", "ممارسات التصنيع الجيدة، قفازات / أدوات، تغليف غذائي نظيف"), "PRP", NA,
            L("Not significant — controlled by PRPs (3.7, 5.5)", "غير جوهري — تضبطه البرامج الأولية (3.7، 5.5)")),
          h("A", L("Wrong label or undeclared allergen", "ملصق خاطئ أو مسبب حساسية غير معلن"), 1, 3,
            L("Labels printed from the menu register; label check before dispatch", "الملصقات تُطبع من سجل المنيو؛ فحص الملصق قبل الإرسال"), "PRP", NA,
            L("Not significant with label control in place (3.15, 3.18)", "غير جوهري مع ضبط الملصقات (3.15، 3.18)")),
          P_PACK,
        ],
      },
      {
        step: L("Chilled holding of finished food", "الحفظ المبرّد للمنتج النهائي"),
        hazards: [
          h("B", L("Growth of Listeria, S. aureus and other pathogens above 5°C", "نمو الليستيريا والمكورات العنقودية وغيرها فوق 5°م"), 2, 3,
            L("Product ≤ 5°C checked each batch; chillers monitored every 3 h", "المنتج ≤ 5°م يُفحص لكل دفعة؛ مراقبة المبردات كل 3 ساعات"), "CCP-6", ["Y", "N", "Y", "N"],
            L("Ready-to-eat with no later kill step — CCP", "جاهز للأكل دون خطوة قتل لاحقة — نقطة تحكم حرجة")),
          P_PACK,
        ],
      },
      {
        step: L("Transport to branches / home delivery", "النقل إلى الفروع / التوصيل للمنازل"),
        hazards: [
          h("B", L("Growth of pathogens if the product rises above 5°C", "نمو الممرضات إذا ارتفعت حرارة المنتج عن 5°م"), 2, 3,
            L("Pre-chilled vehicle; product temperature at loading and arrival", "مركبة مبردة مسبقاً؛ حرارة المنتج عند التحميل والوصول"), "CCP-7", ["Y", "N", "Y", "N"],
            L("Last control before the consumer; no later step removes the hazard — CCP", "آخر ضابط قبل المستهلك؛ لا خطوة لاحقة تزيل الخطر — نقطة تحكم حرجة")),
          h("P", L("Tampering or foreign bodies after packing", "العبث أو أجسام غريبة بعد التعبئة"), 1, 2,
            L("Sealed containers, crates and delivery bags", "حاويات وصناديق وحقائب توصيل مختومة"), "PRP", NA,
            L("Not significant — sealing and food defence (6.10)", "غير جوهري — الختم والدفاع الغذائي (6.10)")),
        ],
      },
    ],
  },
};

/** Score → significance used across the manual. */
export function significance(score) {
  if (score >= 4) return "significant";
  return "low";
}

/* ═════════════════════════ HACCP plan — CCPs ═════════════════════════ */

const c = (en, ar) => L(en, ar);

export const CCP_PLAN = [
  {
    code: "CCP-1", step: c("Washing & sanitising fruit and vegetables (salads)", "غسل وتعقيم الخضار والفواكه (السلطات)"),
    hazard: c("Survival of pathogens on produce eaten raw; excess sanitizer residue", "بقاء الممرضات على الخضار التي تؤكل نيئة؛ بقايا معقّم زائدة"),
    limit: c(`Peratek ${LIMITS.paa}; contact time hard skin 90 s, soft skin 60 s, leafy 3 min; no rinse. Back-up when Peratek is out — chlorine tablets (${LIMITS.chlorineDose}): free chlorine ${LIMITS.chlorine}, contact ${LIMITS.chlorineContact}, potable-water rinse before and after`, `Peratek ${LIMITS.paa}؛ زمن التلامس قشرة صلبة 90 ث، طرية 60 ث، ورقيات 3 د؛ دون شطف. البديل عند نفاد Peratek — أقراص الكلور (قرص لكل 20 لتر): كلور حر ${LIMITS.chlorine}، تلامس دقيقتان، شطف بماء صالح للشرب قبل وبعد`),
    what: c("Sanitizer concentration and contact time", "تركيز المعقّم وزمن التلامس"),
    how: c("PAA test strip (Peratek) / chlorine test strip (back-up); timer", "شريط فحص PAA (Peratek) / شريط فحص الكلور (البديل)؛ مؤقت"),
    freq: c("Every fresh solution and every batch (solution changed at least every 4 h)", "كل محلول جديد وكل دفعة (يُغيَّر المحلول كل 4 ساعات على الأقل)"),
    who: c("Salad cook", "طاهي السلطات"),
    action: c("< 60 ppm: correct solution and re-sanitise the batch. > 80 ppm: re-make solution, re-wash batch in potable water, re-sanitise. Short contact: repeat immersion. Chlorine < 50 ppm: add a tablet / re-make and re-sanitise; > 200 ppm: dilute and re-test; final rinse missed: rinse before release. Retrain staff; review dosing.", "< 60: تصحيح المحلول وإعادة تعقيم الدفعة. > 80: تحضير محلول جديد وغسل الدفعة بماء صالح للشرب وإعادة التعقيم. تلامس قصير: إعادة الغمر. الكلور < 50: إضافة قرص / تحضير جديد وإعادة التعقيم؛ > 200: التخفيف وإعادة الفحص؛ إذا لم يتم الشطف النهائي: الشطف قبل الإفراج. إعادة تدريب الموظف ومراجعة الجرعة."),
    verify: c("PIC daily record review; QC weekly check; monthly microbiological testing of salads; strip batch expiry checked", "مراجعة يومية للسجل من الشخص المسؤول؛ فحص أسبوعي من الجودة؛ فحص ميكروبيولوجي شهري للسلطات؛ فحص صلاحية الشرائط"),
    records: ["vegSanitation", "ncr"],
  },
  {
    code: "CCP-2", step: c("Cooking", "الطبخ"),
    hazard: c("Survival of vegetative pathogens", "بقاء الممرضات الخضرية"),
    limit: c(`Core ${LIMITS.cookCore} for ≥ 15 s; poultry and minced meat ${LIMITS.cookPoultry}`, `حرارة المركز ${LIMITS.cookCore} لمدة ≥ 15 ث؛ الدواجن واللحم المفروم ${LIMITS.cookPoultry}`),
    what: c("Core temperature", "حرارة المركز"),
    how: c("Calibrated, sanitised probe in the thickest part", "مجس معاير ومعقّم في أسمك جزء"),
    freq: c("Every batch", "كل دفعة"),
    who: c("Cook", "الطاهي"),
    action: c("Continue cooking and re-check; never release below the limit. Repeated failure: review batch size, cooking time, equipment; maintenance.", "الاستمرار في الطبخ وإعادة القياس؛ عدم الإفراج دون الحد أبداً. تكرار الإخفاق: مراجعة حجم الدفعة وزمن الطبخ والمعدات؛ الصيانة."),
    verify: c("PIC daily record review; weekly thermometer calibration; monthly microbiological testing; quarterly internal audit", "مراجعة يومية من الشخص المسؤول؛ معايرة أسبوعية لموازين الحرارة؛ فحص ميكروبيولوجي شهري؛ تدقيق داخلي ربع سنوي"),
    records: ["cooking", "calibration"],
  },
  {
    code: "CCP-3", step: c("Blast chilling (cooling of cooked food)", "التبريد السريع (تبريد الطعام المطبوخ)"),
    hazard: c("Germination and growth of spore-forming bacteria during cooling", "إنبات ونمو البكتيريا المتجرثمة أثناء التبريد"),
    limit: c(`${LIMITS.blastChill}. Back-up when the blast chiller is out of service: ${LIMITS.coolStage1} and ${LIMITS.coolStage2}`, `${LIMITS.blastChill}. البديل عند تعطل المبرّد السريع: ${LIMITS.coolStage1} و${LIMITS.coolStage2}`),
    what: c("Core temperature and time", "حرارة المركز والزمن"),
    how: c("Calibrated probe; start and end time", "مجس معاير؛ وقت البداية والنهاية"),
    freq: c("Every cycle (start and end; 2 h and 6 h checks for back-up)", "كل دورة (البداية والنهاية؛ وفحص الساعتين والست ساعات للبديل)"),
    who: c("Cook", "الطاهي"),
    action: c("Not ≤ 5°C at 90 min: keep chilling and apply the back-up limits; back-up limits missed: discard. Check unit, reduce load, call maintenance.", "لم يصل إلى ≤ 5°م خلال 90 د: الاستمرار وتطبيق حدود البديل؛ عدم تحقيق حدود البديل: إتلاف. فحص الجهاز وتقليل الحمولة وطلب الصيانة."),
    verify: c("PIC daily record review; QC weekly; blast-chiller service per plan; monthly microbiological testing", "مراجعة يومية من الشخص المسؤول؛ أسبوعية من الجودة؛ صيانة المبرّد السريع حسب الخطة؛ فحص ميكروبيولوجي شهري"),
    records: ["blastChill", "cooling"],
  },
  {
    code: "CCP-4", step: c("Reheating", "إعادة التسخين"),
    hazard: c("Survival of vegetative pathogens", "بقاء الممرضات الخضرية"),
    limit: c(`Core ${LIMITS.reheat} for ≥ 15 s, reached within 2 h; reheated once only`, `حرارة المركز ${LIMITS.reheat} لمدة ≥ 15 ث خلال ساعتين؛ مرة واحدة فقط`),
    what: c("Core temperature and time", "حرارة المركز والزمن"),
    how: c("Calibrated, sanitised probe", "مجس معاير ومعقّم"),
    freq: c("Every batch", "كل دفعة"),
    who: c("Cook", "الطاهي"),
    action: c("Continue reheating; not reached within 2 h: discard. Food already reheated once is never reheated again.", "الاستمرار في التسخين؛ إن لم يصل خلال ساعتين: إتلاف. الطعام المعاد تسخينه مرة لا يُسخَّن مجدداً أبداً."),
    verify: c("PIC daily record review; weekly thermometer calibration", "مراجعة يومية من الشخص المسؤول؛ معايرة أسبوعية لموازين الحرارة"),
    records: ["reheating"],
  },
  {
    code: "CCP-5", step: c("Hot holding", "الحفظ الساخن"),
    hazard: c("Growth of spore-formers and toxin formation", "نمو البكتيريا المتجرثمة وتكوّن السموم"),
    limit: c(`Product ${LIMITS.hotHold}`, `المنتج ${LIMITS.hotHold}`),
    what: c("Product temperature", "حرارة المنتج"),
    how: c("Calibrated probe; unit display", "مجس معاير؛ شاشة الوحدة"),
    freq: c("At least every 2 hours", "كل ساعتين على الأقل"),
    who: c("Cook", "الطاهي"),
    action: c("< 60°C for < 2 h: reheat once to ≥ 75°C or use immediately. ≥ 2 h or unknown: discard. Check equipment.", "< 60°م لأقل من ساعتين: إعادة التسخين مرة واحدة إلى ≥ 75°م أو الاستخدام فوراً. ساعتان أو أكثر أو غير معروف: إتلاف. فحص المعدات."),
    verify: c("PIC daily record review; monthly display check; monthly microbiological testing", "مراجعة يومية من الشخص المسؤول؛ فحص شهري للشاشة؛ فحص ميكروبيولوجي شهري"),
    records: ["hotHolding"],
  },
  {
    code: "CCP-6", step: c("Chilled holding of finished food", "الحفظ المبرّد للمنتج النهائي"),
    hazard: c("Growth of pathogens and toxin formation in ready-to-eat food", "نمو الممرضات وتكوّن السموم في الطعام الجاهز للأكل"),
    limit: c("Product ≤ 5°C", "المنتج ≤ 5°م"),
    what: c("Product temperature", "حرارة المنتج"),
    how: c("Calibrated probe; chiller display", "مجس معاير؛ شاشة المبرد"),
    freq: c("Every batch at packing; chillers every 3 h", "كل دفعة عند التعبئة؛ والمبردات كل 3 ساعات"),
    who: c("Salad cook / cook", "طاهي السلطات / الطاهي"),
    action: c("> 5°C for < 2 h: chill at once to ≤ 5°C and use first. ≥ 2 h or unknown: discard. Fix or empty the chiller.", "> 5°م لأقل من ساعتين: التبريد فوراً إلى ≤ 5°م والاستخدام أولاً. ساعتان أو أكثر أو غير معروف: إتلاف. إصلاح المبرد أو إفراغه."),
    verify: c("PIC daily record review; QC weekly; monthly microbiological testing; end-of-shelf-life testing yearly", "مراجعة يومية من الشخص المسؤول؛ أسبوعية من الجودة؛ فحص ميكروبيولوجي شهري؛ فحص نهاية الصلاحية سنوياً"),
    records: ["finishedProduct", "storageTemp"],
  },
  {
    code: "CCP-7", step: c("Transport to branches & home delivery", "النقل إلى الفروع والتوصيل للمنازل"),
    hazard: c("Growth of pathogens during transport", "نمو الممرضات أثناء النقل"),
    limit: c(`Hot food ${LIMITS.hotHold}; chilled food ≤ 5°C — at loading and at arrival`, `الطعام الساخن ${LIMITS.hotHold}؛ المبرّد ≤ 5°م — عند التحميل والوصول`),
    what: c("Product temperature; vehicle pre-chilled to ≤ 5°C", "حرارة المنتج؛ تبريد المركبة مسبقاً إلى ≤ 5°م"),
    how: c("Calibrated probe; vehicle display", "مجس معاير؛ شاشة المركبة"),
    freq: c("Every trip — at loading and at arrival", "كل رحلة — عند التحميل والوصول"),
    who: c("Driver (loading); receiving branch (arrival)", "السائق (التحميل)؛ الفرع المستلم (الوصول)"),
    action: c("At loading: do not load; return product for correction. At arrival: apply the 2-hour rule (reheat / chill) or reject and inform the kitchen. Investigate vehicle / box; maintenance; retrain driver.", "عند التحميل: عدم التحميل وإعادة المنتج للتصحيح. عند الوصول: تطبيق قاعدة الساعتين (تسخين / تبريد) أو الرفض وإبلاغ المطبخ. التحقيق في المركبة / الصندوق؛ الصيانة؛ إعادة تدريب السائق."),
    verify: c("QC weekly review of trip records; vehicle temperature display checked monthly; vehicle cleaning records", "مراجعة أسبوعية لسجلات الرحلات من الجودة؛ فحص شهري لشاشة حرارة المركبة؛ سجلات تنظيف المركبات"),
    records: ["transport"],
  },
];

/* ═════════════════════════ OPRP plan ═════════════════════════ */

export const OPRP_PLAN = [
  {
    code: "OPRP-1", step: c("Receiving chilled & frozen food", "استلام الغذاء المبرّد والمجمّد"),
    criterion: c(`Chilled ${LIMITS.chilled}; frozen ${LIMITS.frozenProduct}, frozen hard`, `مبرّد ${LIMITS.chilled}؛ مجمّد ${LIMITS.frozenProduct}، متجمد صلب`),
    monitoring: c("Probe each delivery; receiving staff", "قياس كل شحنة؛ موظف الاستلام"),
    action: c("Reject and record; frozen between -15°C and -18°C held for QC decision", "الرفض والتسجيل؛ المجمّد بين -15°م و-18°م يُحجز لقرار الجودة"),
    records: ["receiving"],
  },
  {
    code: "OPRP-2", step: c("Chilled & frozen storage", "التخزين المبرّد والمجمّد"),
    criterion: c(`Chillers ${LIMITS.chilled}; frozen product ${LIMITS.frozenProduct} (freezer air ${LIMITS.freezerAir})`, `المبردات ${LIMITS.chilled}؛ المنتج المجمّد ${LIMITS.frozenProduct} (هواء الفريزر ${LIMITS.freezerAir})`),
    monitoring: c("Every 3 h from 08:00 and at closing; products probed daily; QC", "كل 3 ساعات من 08:00 وعند الإغلاق؛ قياس المنتجات يومياً؛ الجودة"),
    action: c("Re-check product; move stock; apply the 2-hour rule (3.4); repair unit", "إعادة قياس المنتج؛ نقل المخزون؛ تطبيق قاعدة الساعتين (3.4)؛ إصلاح الجهاز"),
    records: ["storageTemp"],
  },
  {
    code: "OPRP-3", step: c("Thawing", "إذابة التجميد"),
    criterion: c(`In a chiller ${LIMITS.thaw}; product ≤ 5°C at the end`, `داخل المبرد ${LIMITS.thaw}؛ المنتج ≤ 5°م في النهاية`),
    monitoring: c("Start / end time and temperature for each batch; cook", "وقت وحرارة البداية / النهاية لكل دفعة؛ الطاهي"),
    action: c("Thawed above 5°C or over 24 h: discard (or cook at once if within 2 h at > 5°C)", "إذا ذاب فوق 5°م أو تجاوز 24 ساعة: إتلاف (أو الطبخ فوراً إن كان أقل من ساعتين فوق 5°م)"),
    records: ["defrosting"],
  },
];

/* ═════════════════════════ CCP validation ═════════════════════════ */

export const VALIDATION = [
  [ "CCP-1", c(`Peratek ${LIMITS.paa}, 60 s – 3 min · back-up chlorine ${LIMITS.chlorine}, ${LIMITS.chlorineContact}`, `Peratek ${LIMITS.paa}، 60 ث – 3 د · البديل كلور ${LIMITS.chlorine}، دقيقتان`), c("Manufacturer's efficacy data for peracetic acid on produce; for the chlorine back-up, the tablet label dose (1 tablet / 20 L) with the commonly used produce-wash range and a potable-water rinse; both confirmed by monthly microbiological results of salads", "بيانات فعالية المصنّع لحمض البيرأسيتيك على الخضار؛ وللكلور البديل جرعة ملصق الأقراص (قرص لكل 20 لتر) ضمن المدى المعتمد لغسل الخضار مع الشطف بماء صالح للشرب؛ وتؤكد الاثنين النتائج الميكروبيولوجية الشهرية للسلطات") ],
  [ "CCP-2", c(`${LIMITS.cookCore} ≥ 15 s; poultry / minced ${LIMITS.cookPoultry}`, `${LIMITS.cookCore} ≥ 15 ث؛ الدواجن / المفروم ${LIMITS.cookPoultry}`), c("Dubai Municipality Food Code cooking requirement (75°C core or equivalent) and Codex CXC 1-1969 Rev. 2022; 82°C for poultry and minced meat is a stricter company standard", "متطلب الطبخ في الكود الغذائي لبلدية دبي (75°م في المركز أو ما يعادلها) والدستور الغذائي CXC 1-1969 مراجعة 2022؛ و82°م للدواجن والمفروم معيار أشد للشركة") ],
  [ "CCP-3", c(LIMITS.blastChill, LIMITS.blastChill), c("Cook-chill practice (chill within 90 minutes of cooking) and blast-chiller specification; back-up limits from the DM Food Code two-stage cooling rule; confirmed by monthly testing", "ممارسة الطبخ والتبريد (التبريد خلال 90 دقيقة من الطبخ) ومواصفات المبرّد السريع؛ وحدود البديل من قاعدة التبريد على مرحلتين في الكود الغذائي للبلدية؛ وتؤكدها الفحوصات الشهرية") ],
  [ "CCP-4", c(`${LIMITS.reheat} ≥ 15 s within 2 h, once`, `${LIMITS.reheat} ≥ 15 ث خلال ساعتين، مرة واحدة`), c("Dubai Municipality Food Code reheating requirement; Codex CXC 1-1969 Rev. 2022", "متطلب إعادة التسخين في الكود الغذائي لبلدية دبي؛ الدستور الغذائي CXC 1-1969 مراجعة 2022") ],
  [ "CCP-5", c(LIMITS.hotHold, LIMITS.hotHold), c("Dubai Municipality Food Code hot-holding requirement", "متطلب الحفظ الساخن في الكود الغذائي لبلدية دبي") ],
  [ "CCP-6", "≤ 5°C", c("Dubai Municipality Food Code cold-holding requirement; end-of-shelf-life testing of salads and chilled dishes", "متطلب الحفظ البارد في الكود الغذائي لبلدية دبي؛ وفحص نهاية الصلاحية للسلطات والأطباق المبردة") ],
  [ "CCP-7", c(`${LIMITS.hotHold} / ≤ 5°C`, `${LIMITS.hotHold} / ≤ 5°م`), c("Dubai Municipality food transport and delivery requirements; trip temperature records reviewed weekly", "متطلبات بلدية دبي لنقل الغذاء والتوصيل؛ ومراجعة أسبوعية لسجلات حرارة الرحلات") ],
];

/* ═════════════════════════ records index ═════════════════════════ */

export const RECORDS_INDEX = [
  ["receiving", c("Each delivery", "كل شحنة"), c("Receiving staff", "موظف الاستلام")],
  ["storageTemp", c("Every 3 h + closing", "كل 3 ساعات + الإغلاق"), c("QC officer", "مسؤول الجودة")],
  ["dryStore", c("Twice daily", "مرتين يومياً"), c("QC officer", "مسؤول الجودة")],
  ["defrosting", c("Each batch", "كل دفعة"), c("Cook", "الطاهي")],
  ["vegSanitation", c("Each solution / batch", "كل محلول / دفعة"), c("Salad cook", "طاهي السلطات")],
  ["cooking", c("Each batch", "كل دفعة"), c("Cook", "الطاهي")],
  ["oil", c("Daily", "يومياً"), c("Cook", "الطاهي")],
  ["hotHolding", c("Every 2 h", "كل ساعتين"), c("Cook", "الطاهي")],
  ["blastChill", c("Each cycle", "كل دورة"), c("Cook", "الطاهي")],
  ["cooling", c("Each batch (back-up)", "كل دفعة (البديل)"), c("Cook", "الطاهي")],
  ["reheating", c("Each batch", "كل دفعة"), c("Cook", "الطاهي")],
  ["finishedProduct", c("Each batch", "كل دفعة"), c("Salad cook / cook", "طاهي السلطات / الطاهي")],
  ["transport", c("Each trip", "كل رحلة"), c("Driver / branch", "السائق / الفرع")],
  ["traceability", c("Each batch", "كل دفعة"), c("PIC", "الشخص المسؤول")],
  ["calibration", c("Weekly", "أسبوعياً"), c("QC officer", "مسؤول الجودة")],
  ["hygiene", c("Each shift", "كل وردية"), c("Shift leader", "قائد الوردية")],
  ["cleaning", c("Daily", "يومياً"), c("Shift leader", "قائد الوردية")],
  ["cleaningProgramme", c("Monthly", "شهرياً"), c("PIC", "الشخص المسؤول")],
  ["sanitizer", c("Daily", "يومياً"), c("QC officer", "مسؤول الجودة")],
  ["equipment", c("Every 4 h", "كل 4 ساعات"), c("Cook", "الطاهي")],
  ["glass", c("Weekly", "أسبوعياً"), c("QC officer", "مسؤول الجودة")],
  ["wooden", c("Weekly", "أسبوعياً"), c("QC officer", "مسؤول الجودة")],
  ["ncr", c("As needed", "عند الحاجة"), c("HACCP Team Leader", "قائد فريق HACCP")],
  ["sickness", c("As needed", "عند الحاجة"), c("PIC", "الشخص المسؤول")],
  ["returnToWork", c("As needed", "عند الحاجة"), c("PIC", "الشخص المسؤول")],
];
