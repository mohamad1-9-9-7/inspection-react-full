// src/pages/haccp and iso/Kitchen/HaccpManual/khmSectionsOps.js
// Kitchen HACCP Manual — 3. Control of operations.
// Limits come from LIMITS (khmBase.js) so they always match the HACCP plan
// and the POS 19 entry forms.

import { L, LIMITS } from "./khmBase";

export const SECTIONS_OPS = [
  {
    id: "3.1", chapter: "ops",
    title: L("Person in Charge & Food Safety Programme", "الشخص المسؤول وبرنامج سلامة الغذاء"),
    blocks: [
      {
        type: "list",
        items: [
          L("A certified Person in Charge (PIC) is on site during all operating hours. If the PIC leaves, a replacement is appointed within 30 days and certified within 45 days, as required by Dubai Municipality.", "يتواجد شخص مسؤول (PIC) معتمد في الموقع طوال ساعات التشغيل. إذا غادر، يُعيَّن بديل خلال 30 يوماً ويُعتمد خلال 45 يوماً حسب متطلبات بلدية دبي."),
          L("The PIC makes sure that no one starts work before induction, that monitoring is done and recorded, and that corrections are applied immediately.", "يتأكد الشخص المسؤول ألا يبدأ أحد العمل قبل التدريب التعريفي، وأن المراقبة تُنفَّذ وتُسجَّل، وأن التصحيحات تُطبَّق فوراً."),
          L("The food safety programme (this manual and its records) is kept on site in this system and is reviewed at least once a year (6.8).", "يُحفظ برنامج سلامة الغذاء (هذا الدليل وسجلاته) في الموقع ضمن هذا النظام ويُراجَع مرة سنوياً على الأقل (6.8)."),
          L("The programme is audited yearly by a third-party food safety auditor approved by Dubai Municipality. Audit reports are kept for at least four years and shown to authorised officers on request.", "يُدقَّق البرنامج سنوياً من مدقق سلامة غذاء طرف ثالث معتمد من بلدية دبي. تُحفظ تقارير التدقيق أربع سنوات على الأقل وتُعرض على المفتشين المخوّلين عند الطلب."),
        ],
      },
      { type: "records", keys: ["certificates", "internalAudit"] },
    ],
  },
  {
    id: "3.2", chapter: "ops",
    title: L("Approved Suppliers", "الموردون المعتمدون"),
    blocks: [
      {
        type: "p",
        text: L(
          "Food, ingredients and food-contact packaging are bought only from suppliers on the approved supplier list. All suppliers must be licensed by the competent authority; all meat, poultry and animal-derived ingredients must carry valid halal certification.",
          "تُشترى الأغذية والمكونات ومواد التغليف الملامسة للطعام من الموردين المدرجين في قائمة الموردين المعتمدين فقط. يجب أن يكون كل مورد مرخصاً من الجهة المختصة، وأن تحمل كل اللحوم والدواجن والمكونات ذات الأصل الحيواني شهادة حلال سارية."
        ),
      },
      {
        type: "table",
        head: [L("Supplier situation", "حالة المورد"), L("Approval route", "طريقة الاعتماد")],
        rows: [
          [L("Holds a recognised certificate (ISO 22000, FSSC 22000, BRCGS, HACCP)", "يحمل شهادة معترف بها (ISO 22000، FSSC 22000، BRCGS، HACCP)"), L("Approved on certificate + questionnaire; first preference", "يُعتمد بناءً على الشهادة + الاستبيان؛ الأفضلية الأولى")],
          [L("Licensed but not certified, no equivalent certified supplier", "مرخّص وغير حاصل على شهادة، ولا يوجد بديل معتمد"), L("Approved after a satisfactory supplier audit", "يُعتمد بعد تدقيق مورد مُرضٍ")],
          [L("Overseas supplier without certification", "مورد خارجي دون شهادة"), L("Supplier evaluation form + import documents; approved by the HACCP Team Leader", "نموذج تقييم المورد + وثائق الاستيراد؛ يعتمده قائد فريق HACCP")],
        ],
      },
      {
        type: "p",
        text: L(
          "Supplier performance (rejections, complaints, documentation) is reviewed at least yearly and at every HACCP review. A supplier with repeated failures is suspended until corrective action is verified.",
          "يُراجَع أداء الموردين (الرفض، الشكاوى، الوثائق) سنوياً على الأقل وفي كل مراجعة HACCP. المورد الذي تتكرر إخفاقاته يُعلَّق حتى يُتحقق من إجرائه التصحيحي."
        ),
      },
      { type: "records", keys: ["suppliers"] },
    ],
  },
  {
    id: "3.3", chapter: "ops",
    title: L("Receiving (OPRP-1)", "الاستلام (OPRP-1)"),
    blocks: [
      {
        type: "p",
        text: L(
          "Every delivery is checked before it is accepted. Deliveries are scheduled so that the receiving staff can check them immediately, and accepted food is moved into storage within 15 minutes.",
          "تُفحص كل شحنة قبل قبولها. تُجدول الشحنات بحيث يتمكن موظفو الاستلام من فحصها فوراً، ويُنقل الطعام المقبول إلى التخزين خلال 15 دقيقة."
        ),
      },
      {
        type: "table",
        head: [L("Check", "الفحص"), L("Acceptance criterion", "معيار القبول"), L("If not met", "عند عدم الاستيفاء")],
        rows: [
          [L("Chilled food — product core", "الغذاء المبرّد — حرارة المنتج"), LIMITS.chilled, L("Reject", "رفض")],
          [L("Frozen food — product", "الغذاء المجمّد — حرارة المنتج"), L(`${LIMITS.frozenProduct}, frozen hard, no thaw / refreeze signs`, `${LIMITS.frozenProduct}، متجمد صلب، دون علامات ذوبان / إعادة تجميد`), L("Reject if softened or above -15°C; between -15°C and -18°C hold and decide with QC", "رفض إذا كان طرياً أو أعلى من -15°م؛ بين -15°م و-18°م يُحجز ويُقرر مع الجودة")],
          [L("Vehicle", "المركبة"), L("Clean, refrigerated, approved; no non-food items with food", "نظيفة، مبردة، معتمدة؛ لا مواد غير غذائية مع الطعام"), L("Reject", "رفض")],
          [L("Packaging & label", "التغليف والملصق"), L("Intact, clean, labelled per GSO 9, within shelf life, halal mark where required", "سليم، نظيف، موسوم وفق GSO 9، ضمن الصلاحية، علامة حلال عند اللزوم"), L("Reject", "رفض")],
          [L("Fresh produce", "المنتجات الطازجة"), L("Fresh, no decay, mould, pests or soil excess", "طازجة، دون تلف أو عفن أو آفات أو أتربة زائدة"), L("Reject", "رفض")],
          [L("Documents", "الوثائق"), L("Invoice / delivery note; halal & health certificates for meat and poultry", "فاتورة / إشعار تسليم؛ شهادات الحلال والصحة للحوم والدواجن"), L("Hold until received, or reject", "حجز حتى الاستلام أو رفض")],
        ],
      },
      {
        type: "p",
        text: L(
          "Rejected items are returned to the supplier immediately, recorded on the receiving log with the reason, and reported to Purchasing. A food delivery that presents a health hazard is reported to Dubai Municipality and disposed of under DM supervision (see 4.5).",
          "تُعاد الأصناف المرفوضة إلى المورد فوراً، وتُسجَّل في سجل الاستلام مع السبب، ويُبلَّغ قسم المشتريات. الشحنة التي تشكّل خطراً صحياً يُبلَّغ عنها لبلدية دبي ويُتخلّص منها تحت إشرافها (انظر 4.5)."
        ),
      },
      { type: "records", keys: ["receiving", "calibration"] },
    ],
  },
  {
    id: "3.4", chapter: "ops",
    title: L("Storage (OPRP-2)", "التخزين (OPRP-2)"),
    blocks: [
      {
        type: "limits",
        items: [
          { label: L("Chilled raw materials", "المواد الخام المبرّدة"), value: LIMITS.chilled },
          { label: L("Frozen raw materials", "المواد الخام المجمّدة"), value: LIMITS.frozenProduct },
          { label: L("Dry goods", "المواد الجافة"), value: LIMITS.dryStore },
        ],
      },
      {
        type: "p",
        text: L(
          "Storage rules are set out in 2.7. If a chiller reads above 5°C: re-check the product with a probe; if the product is ≤ 5°C fix the unit and move stock to another chiller; if the product has been above 5°C for less than 2 hours, use it immediately or cool it back; if more than 2 hours or the time is unknown, discard high-risk food. Every excursion is recorded with the action taken.",
          "قواعد التخزين مذكورة في 2.7. إذا سجّل المبرد أعلى من 5°م: يُعاد قياس المنتج بالمجس؛ إن كان المنتج ≤ 5°م يُصلَح الجهاز ويُنقل المخزون إلى مبرد آخر؛ إن بقي المنتج أعلى من 5°م أقل من ساعتين يُستخدم فوراً أو يُعاد تبريده؛ إن تجاوز ساعتين أو كان الزمن غير معروف يُتلف الغذاء عالي الخطورة. يُسجَّل كل تجاوز مع الإجراء المتخذ."
        ),
      },
      { type: "records", keys: ["storageTemp", "dryStore"] },
    ],
  },
  {
    id: "3.5", chapter: "ops",
    title: L("Thawing (OPRP-3)", "إذابة التجميد (OPRP-3)"),
    blocks: [
      {
        type: "limits",
        items: [{ label: L("Thaw in a chiller", "الإذابة داخل المبرد"), value: LIMITS.thaw, sub: L("Product core ≤ 5°C at the end", "حرارة المنتج ≤ 5°م في النهاية") }],
      },
      {
        type: "list",
        items: [
          L("Frozen food is thawed only in a chiller at ≤ 5°C, on trays on the bottom shelf, covered and labelled with the start date and time.", "يُذاب الطعام المجمّد داخل مبرد عند ≤ 5°م فقط، في صوانٍ على الرف السفلي، مغطى وعليه تاريخ ووقت البدء."),
          L("Thawing at room temperature or in standing water is not allowed. Small portions needed urgently may be thawed under cold running potable water if the product stays ≤ 5°C and is cooked immediately.", "لا يُسمح بالإذابة في حرارة الغرفة أو في ماء راكد. يجوز إذابة الكميات الصغيرة المستعجلة تحت ماء جارٍ بارد صالح للشرب إذا بقي المنتج ≤ 5°م وطُبخ فوراً."),
          L("Thawed food is cooked within 24 hours of the end of thawing and is never refrozen raw.", "يُطبخ الطعام المذاب خلال 24 ساعة من انتهاء الإذابة ولا يُعاد تجميده نيئاً أبداً."),
        ],
      },
      { type: "records", keys: ["defrosting"] },
    ],
  },
  {
    id: "3.6", chapter: "ops",
    title: L("Washing & Sanitising Fruit and Vegetables (CCP-1)", "غسل وتعقيم الخضار والفواكه (CCP-1)"),
    blocks: [
      {
        type: "limits", tone: "ccp",
        items: [
          { label: L("Peratek (peracetic acid)", "Peratek (حمض البيرأسيتيك)"), value: LIMITS.paa, sub: L("Checked with a PAA test strip", "يُفحص بشريط PAA") },
          { label: L("Contact time", "زمن التلامس"), value: L("Hard skin 90 s · soft skin 60 s · leafy 3 min", "قشرة صلبة 90 ث · قشرة طرية 60 ث · ورقيات 3 د") },
          {
            label: L("Back-up: chlorine tablets", "البديل: أقراص الكلور"),
            value: LIMITS.chlorine,
            sub: L(
              `${LIMITS.chlorineDose} · contact ${LIMITS.chlorineContact} · chlorine strip · rinse before and after`,
              `قرص واحد لكل 20 لتر · تلامس دقيقتان · شريط كلور · شطف قبل وبعد`
            ),
          },
        ],
      },
      {
        type: "list", ordered: true,
        items: [
          L("Remove outer packaging and damaged leaves in the vegetable area; wash under running potable water to remove soil.", "إزالة التغليف الخارجي والأوراق التالفة في منطقة الخضار؛ والغسل تحت ماء جارٍ صالح للشرب لإزالة الأتربة."),
          L("Prepare a fresh Peratek solution at 60–80 ppm and confirm it with a test strip before use.", "تحضير محلول Peratek جديد بتركيز 60–80 جزء في المليون والتأكد منه بشريط الفحص قبل الاستخدام."),
          L("Immerse fully for the contact time of the produce type; drain. No rinsing is required at this concentration (manufacturer instruction).", "الغمر الكامل حسب زمن التلامس لنوع المنتج، ثم التصفية. لا يلزم الشطف عند هذا التركيز (تعليمات المصنّع)."),
          L("Move sanitised produce in clean, dedicated (green) containers to the salad / cold preparation area. Sanitised and unsanitised produce never share containers or surfaces.", "نقل المنتج المعقّم في حاويات نظيفة مخصصة (خضراء) إلى منطقة تحضير السلطات / البارد. لا يشترك المنتج المعقّم وغير المعقّم في حاوية أو سطح أبداً."),
          L("Replace the solution at least every 4 hours or when visibly dirty, and re-test.", "تغيير المحلول كل 4 ساعات على الأقل أو عند اتساخه الظاهر، وإعادة الفحص."),
          L("If Peratek is out of stock, sanitise with the back-up chlorine tablets as described below — never skip sanitising.", "إذا نفد Peratek يُعقَّم بأقراص الكلور البديلة كما هو موضح أدناه — ولا يُترك التعقيم أبداً."),
        ],
      },
      {
        type: "note", tone: "bad",
        text: L(
          "Below 60 ppm: correct the solution and re-sanitise the batch. Above 80 ppm: discard the solution, re-make it, and re-wash the batch in potable water before re-sanitising. Record the action.",
          "أقل من 60 جزء في المليون: تصحيح المحلول وإعادة تعقيم الدفعة. أعلى من 80: التخلص من المحلول وتحضيره من جديد وغسل الدفعة بماء صالح للشرب قبل إعادة التعقيم. يُسجَّل الإجراء."
        ),
      },
      { type: "records", keys: ["vegSanitation"] },
      {
        type: "note", tone: "warn",
        text: L(
          `Back-up sanitiser — chlorine tablets (only when Peratek is out of stock): (1) rinse the produce under running potable water; (2) dissolve ${LIMITS.chlorineDose} of potable water and confirm free chlorine ${LIMITS.chlorine} with a chlorine test strip; (3) immerse fully for ${LIMITS.chlorineContact}; (4) rinse again with potable water to remove chlorine residue, then drain. Below 50 ppm: add a tablet or re-make the solution and re-sanitise; above 200 ppm: dilute with potable water and re-test. On the sanitation record choose "Chlorine", record the strip reading and tick the final rinse.`,
          `المعقّم البديل — أقراص الكلور (فقط عند نفاد Peratek): (1) شطف المنتج تحت ماء جارٍ صالح للشرب؛ (2) إذابة قرص واحد في 20 لتر ماء صالح للشرب والتأكد أن الكلور الحر ${LIMITS.chlorine} بشريط فحص الكلور؛ (3) الغمر الكامل لمدة دقيقتين؛ (4) الشطف مرة أخرى بماء صالح للشرب لإزالة بقايا الكلور ثم التصفية. أقل من 50 جزء في المليون: إضافة قرص أو تحضير المحلول من جديد وإعادة التعقيم؛ أعلى من 200: التخفيف بماء صالح للشرب وإعادة الفحص. في سجل التعقيم يُختار «كلور» وتُسجَّل قراءة الشريط ويُؤشَّر على الشطف النهائي.`
        ),
      },
    ],
  },
  {
    id: "3.7", chapter: "ops",
    title: L("Preparation & Cross-Contamination Control", "التحضير ومنع التلوث المتبادل"),
    blocks: [
      {
        type: "list",
        items: [
          L("Raw meat and poultry are prepared only in the raw preparation area with red / yellow boards; ready-to-eat food only in the cold preparation area.", "تُحضَّر اللحوم والدواجن النيئة في منطقة تحضير النيء فقط بألواح حمراء / صفراء، والطعام الجاهز للأكل في منطقة التحضير البارد فقط."),
          L("Food is prepared in small batches and returned to the chiller as soon as it is prepared; high-risk food spends no more than 30 minutes at room temperature during preparation.", "يُحضَّر الطعام على دفعات صغيرة ويُعاد إلى المبرد فور تحضيره؛ ولا يبقى الغذاء عالي الخطورة أكثر من 30 دقيقة في حرارة الغرفة أثناء التحضير."),
          L("Surfaces and utensils are cleaned and sanitised between raw and ready-to-eat use and after each task (sanitizer 200–400 ppm).", "تُنظَّف الأسطح والأدوات وتُعقَّم بين استخدام النيء والجاهز للأكل وبعد كل مهمة (معقّم 200–400 جزء في المليون)."),
          L("Ready-to-eat food is handled with clean utensils or single-use gloves, changed after each task or when torn.", "يُتداول الطعام الجاهز للأكل بأدوات نظيفة أو قفازات تُستعمل مرة واحدة وتُغيَّر بعد كل مهمة أو عند تمزقها."),
          L("Tasting is done with a clean disposable spoon, used once.", "التذوق بملعقة نظيفة تُستعمل مرة واحدة."),
          L("Food additives are used only if permitted, at the dose in the recipe or the relevant standard, by trained staff.", "تُستخدم المضافات الغذائية المسموح بها فقط، وبالجرعة المذكورة في الوصفة أو المواصفة، بواسطة موظفين مدرّبين."),
        ],
      },
    ],
  },
  {
    id: "3.8", chapter: "ops",
    title: L("Cooking (CCP-2)", "الطبخ (CCP-2)"),
    blocks: [
      {
        type: "limits", tone: "ccp",
        items: [
          { label: L("Red meat, rice, grains, vegetables, fish", "اللحوم الحمراء، الأرز، الحبوب، الخضار، السمك"), value: LIMITS.cookCore, sub: L("Core, held ≥ 15 s", "حرارة المركز، لمدة ≥ 15 ث") },
          { label: L("Poultry & minced meat (kebab, kofta, burger)", "الدواجن واللحم المفروم (كباب، كفتة، برجر)"), value: LIMITS.cookPoultry, sub: L("Core, held ≥ 15 s", "حرارة المركز، لمدة ≥ 15 ث") },
        ],
      },
      {
        type: "list",
        items: [
          L("The core temperature of every batch is measured with a calibrated, sanitised probe at the thickest part, and recorded with the time.", "تُقاس حرارة مركز كل دفعة بمجس معاير ومعقّم في أسمك جزء، وتُسجَّل مع الوقت."),
          L("If the limit is not reached, cooking continues and the batch is re-checked; the re-check is recorded. Food is never released below the limit.", "إذا لم يُبلغ الحد يستمر الطبخ وتُعاد قياس الدفعة ويُسجَّل القياس الثاني. لا يُفرج عن الطعام أبداً دون الحد."),
          L("Repeated failures trigger a review of the recipe batch size, cooking time and equipment performance.", "تكرار الإخفاق يستدعي مراجعة حجم دفعة الوصفة وزمن الطبخ وأداء المعدات."),
        ],
      },
      { type: "records", keys: ["cooking", "calibration"] },
    ],
  },
  {
    id: "3.9", chapter: "ops",
    title: L("Frying Oil Management", "إدارة زيت القلي"),
    blocks: [
      {
        type: "p",
        text: L(
          "Frying oil is tested daily before the first use with FFA test strips (%FFA in mg KOH/g). The strip is dipped in oil at no more than 70°C, left 90 seconds, wiped and compared with the colour chart on the bottle.",
          "يُفحص زيت القلي يومياً قبل أول استخدام بشرائح FFA (نسبة الأحماض الدهنية الحرة mg KOH/g). يُغمس الشريط في زيت لا تتجاوز حرارته 70°م، ويُترك 90 ثانية، ثم يُمسح ويُقارن بجدول الألوان على العبوة."
        ),
      },
      {
        type: "table",
        head: [L("Strip reading (%FFA)", "قراءة الشريط (%FFA)"), L("Status", "الحالة"), L("Action", "الإجراء")],
        rows: [
          ["0 · 0.3 · 0.5", L("Ideal", "مثالي"), L("Continue use", "استمرار الاستخدام")],
          ["1.5 · 2.5 · 3.0", L("Caution", "تحذير"), L("Filter the oil and re-test", "تصفية الزيت وإعادة الفحص")],
          ["5.0", L("Bad", "سيئ"), L("Discard and change the oil — topping up is not allowed", "التخلص من الزيت وتغييره — لا يُسمح بالإضافة فوقه")],
        ],
      },
      {
        type: "p",
        text: L(
          "Oil is also changed when it smokes, foams, darkens or smells rancid. Used oil is stored in closed containers and collected by an approved used-oil contractor.",
          "يُغيَّر الزيت أيضاً عند تصاعد الدخان أو الرغوة أو اسوداده أو ظهور رائحة زناخة. يُخزَّن الزيت المستعمل في حاويات مغلقة ويجمعه مقاول معتمد."
        ),
      },
      { type: "records", keys: ["oil"] },
    ],
  },
  {
    id: "3.10", chapter: "ops",
    title: L("Hot Holding (CCP-5)", "الحفظ الساخن (CCP-5)"),
    blocks: [
      {
        type: "limits", tone: "ccp",
        items: [{ label: L("Hot-held food — core", "الطعام المحفوظ ساخناً — حرارة المركز"), value: LIMITS.hotHold, sub: L("Checked at least every 2 hours", "يُفحص كل ساعتين على الأقل") }],
      },
      {
        type: "list",
        items: [
          L("Food goes into pre-heated hot-holding equipment straight from cooking; equipment is not used to heat food up.", "يدخل الطعام إلى معدات الحفظ الساخن المسخّنة مسبقاً مباشرة من الطبخ، ولا تُستخدم المعدات لتسخين الطعام."),
          L("Below 60°C for less than 2 hours: reheat to ≥ 75°C once and return to hot holding, or use immediately.", "أقل من 60°م لأقل من ساعتين: إعادة التسخين مرة واحدة إلى ≥ 75°م والعودة للحفظ الساخن، أو الاستخدام فوراً."),
          L("Below 60°C for 2 hours or more, or time unknown: discard.", "أقل من 60°م لساعتين أو أكثر، أو الزمن غير معروف: إتلاف."),
        ],
      },
      { type: "records", keys: ["hotHolding"] },
    ],
  },
  {
    id: "3.11", chapter: "ops",
    title: L("Blast Chilling & Cooling (CCP-3)", "التبريد السريع والتبريد (CCP-3)"),
    blocks: [
      {
        type: "limits", tone: "ccp",
        items: [
          { label: L("Blast chiller — standard method", "المبرّد السريع — الطريقة المعتمدة"), value: LIMITS.blastChill, sub: L("Core temperature", "حرارة المركز") },
          { label: L("Back-up (blast chiller out of service)", "البديل (المبرّد السريع معطّل)"), value: L(`${LIMITS.coolStage1} · ${LIMITS.coolStage2}`, `${LIMITS.coolStage1} · ${LIMITS.coolStage2}`), sub: L("Shallow trays ≤ 5 cm, ice bath, uncovered until cold", "صوانٍ ضحلة ≤ 5 سم، حمام ثلج، دون غطاء حتى يبرد") },
        ],
      },
      {
        type: "list",
        items: [
          L("Cooked food to be chilled is loaded into the blast chiller within 30 minutes of cooking, in shallow containers, not stacked, with the probe in the largest piece.", "يُحمَّل الطعام المطبوخ المراد تبريده في المبرّد السريع خلال 30 دقيقة من الطبخ، في أوعية ضحلة، دون تكديس، والمجس في أكبر قطعة."),
          L("Start time / temperature and end time / temperature are recorded for each cycle.", "يُسجَّل وقت وحرارة البداية ووقت وحرارة النهاية لكل دورة."),
          L("Rice is cooled with particular care (Bacillus cereus): spread thinly and chilled at once.", "يُبرَّد الأرز بعناية خاصة (بكتيريا Bacillus cereus): يُفرد بطبقة رقيقة ويُبرَّد فوراً."),
          L("Chilled food is covered, labelled (product, production date/time, use-by) and stored at 0–5°C; used within 72 hours.", "يُغطى الطعام المبرَّد ويوسم (المنتج، تاريخ/وقت الإنتاج، تاريخ الاستخدام) ويُخزن عند 0–5°م، ويُستخدم خلال 72 ساعة."),
        ],
      },
      {
        type: "note", tone: "bad",
        text: L(
          "Not ≤ 5°C at 90 minutes: continue chilling and check the unit. If the back-up 2-hour / 6-hour limits cannot be met, discard the batch. Record the deviation and call maintenance.",
          "لم يصل إلى ≤ 5°م خلال 90 دقيقة: الاستمرار في التبريد وفحص الجهاز. إذا تعذّر تحقيق حدود البديل (ساعتان / 6 ساعات) تُتلف الدفعة. يُسجَّل الانحراف وتُطلب الصيانة."
        ),
      },
      { type: "records", keys: ["blastChill", "cooling"] },
    ],
  },
  {
    id: "3.12", chapter: "ops",
    title: L("Reheating (CCP-4)", "إعادة التسخين (CCP-4)"),
    blocks: [
      {
        type: "limits", tone: "ccp",
        items: [{ label: L("Reheated food — core", "الطعام المعاد تسخينه — حرارة المركز"), value: LIMITS.reheat, sub: L("Held ≥ 15 s, single rapid pass ≤ 2 h, once only", "لمدة ≥ 15 ث، دفعة واحدة سريعة ≤ ساعتين، مرة واحدة فقط") }],
      },
      {
        type: "list",
        items: [
          L("Only food that was chilled correctly (CCP-3) is reheated, and only once.", "لا يُعاد تسخين إلا الطعام المبرّد بشكل صحيح (CCP-3)، ومرة واحدة فقط."),
          L("Reheated food is served or hot-held at ≥ 60°C and is never cooled again.", "يُقدَّم الطعام المعاد تسخينه أو يُحفظ ساخناً عند ≥ 60°م ولا يُبرَّد مرة أخرى أبداً."),
          L("Not ≥ 75°C: continue reheating; if it cannot be reached within 2 hours, discard.", "لم يصل إلى ≥ 75°م: استمرار التسخين؛ إن تعذّر خلال ساعتين يُتلف."),
        ],
      },
      { type: "records", keys: ["reheating"] },
    ],
  },
  {
    id: "3.13", chapter: "ops",
    title: L("Time as a Control", "الزمن كوسيلة تحكم"),
    blocks: [
      {
        type: "p",
        text: L(
          "High-risk food is kept under temperature control at all times. Time may be used instead only in exceptional situations, and only as follows:",
          "يُحفظ الغذاء عالي الخطورة تحت ضبط الحرارة في كل الأوقات. لا يُستخدم الزمن بديلاً إلا في الحالات الاستثنائية، وعلى النحو التالي فقط:"
        ),
      },
      {
        type: "table",
        head: [L("Food", "الغذاء"), L("Maximum time between 5°C and 60°C", "أقصى زمن بين 5°م و60°م"), L("Then", "بعدها")],
        rows: [
          [L("Hot food for immediate consumption", "طعام ساخن للاستهلاك الفوري"), L("2 hours", "ساعتان"), L("Discard", "إتلاف")],
          [L("Cold food for immediate consumption (incl. preparation time)", "طعام بارد للاستهلاك الفوري (شاملاً زمن التحضير)"), L("4 hours", "4 ساعات"), L("Discard", "إتلاف")],
        ],
      },
      {
        type: "p",
        text: L(
          "Food held under time control is labelled with the time it must be discarded and is never returned to temperature control.",
          "يوسم الطعام المحفوظ بضبط الزمن بوقت وجوب إتلافه، ولا يُعاد أبداً إلى ضبط الحرارة."
        ),
      },
    ],
  },
  {
    id: "3.14", chapter: "ops",
    title: L("Chilled Holding of Finished Food (CCP-6)", "الحفظ المبرّد للمنتج النهائي (CCP-6)"),
    blocks: [
      {
        type: "limits", tone: "ccp",
        items: [{ label: L("Salads, mezze and chilled cooked food", "السلطات والمقبلات والطعام المطبوخ المبرّد"), value: "≤ 5°C", sub: L("Product temperature, checked each batch", "حرارة المنتج، تُفحص لكل دفعة") }],
      },
      {
        type: "list",
        items: [
          L("Finished salads and mezze are packed in the cold preparation area and put into a chiller immediately.", "تُعبأ السلطات والمقبلات الجاهزة في منطقة التحضير البارد وتوضع في المبرد فوراً."),
          L("Product above 5°C for less than 2 hours: chill immediately to ≤ 5°C and use first. Above 5°C for 2 hours or more, or time unknown: discard.", "منتج أعلى من 5°م لأقل من ساعتين: تبريده فوراً إلى ≤ 5°م واستخدامه أولاً. أعلى من 5°م لساعتين أو أكثر أو الزمن غير معروف: إتلاف."),
        ],
      },
      { type: "records", keys: ["finishedProduct", "storageTemp"] },
    ],
  },
  {
    id: "3.15", chapter: "ops",
    title: L("Packing & Labelling", "التعبئة ووضع الملصقات"),
    blocks: [
      {
        type: "p",
        text: L(
          "Food is packed in clean, food-grade, sealed containers by trained staff in the area for that product. Packaging is stored covered, off the floor, in the dry store. Every pack or crate leaving the kitchen carries a label:",
          "يُعبأ الطعام في حاويات نظيفة غذائية محكمة بواسطة موظفين مدرّبين في المنطقة المخصصة للمنتج. تُخزَّن مواد التغليف مغطاة ومرفوعة عن الأرض في المخزن الجاف. تحمل كل عبوة أو صندوق يغادر المطبخ ملصقاً يتضمن:"
        ),
      },
      {
        type: "table",
        head: [L("Label field", "حقل الملصق"), L("Branch supply", "توريد الفروع"), L("Home delivery", "التوصيل للمنازل")],
        rows: [
          [L("Product name", "اسم المنتج"), "✓", "✓"],
          [L("Production date & time / batch", "تاريخ ووقت الإنتاج / الدفعة"), "✓", "✓"],
          [L("Use-by date (and time for hot food)", "تاريخ الاستخدام (والوقت للطعام الساخن)"), "✓", "✓"],
          [L("Storage instruction (keep hot ≥ 60°C / keep chilled ≤ 5°C)", "تعليمات الحفظ (يُحفظ ساخناً ≥ 60°م / مبرداً ≤ 5°م)"), "✓", "✓"],
          [L("Allergens contained (bold)", "مسببات الحساسية الموجودة (بخط عريض)"), "✓", "✓"],
          [L("Reheating instruction where relevant", "تعليمات إعادة التسخين عند اللزوم"), "✓", "✓"],
          [L("Tamper-evident seal on the bag / container", "ختم يمنع العبث على الكيس / الحاوية"), "—", "✓"],
          [L("Kitchen name & address", "اسم المطبخ وعنوانه"), "—", "✓"],
        ],
      },
      { type: "records", keys: ["traceability", "menu"] },
    ],
  },
  {
    id: "3.16", chapter: "ops",
    title: L("Transport to Branches & Home Delivery (CCP-7)", "النقل إلى الفروع والتوصيل للمنازل (CCP-7)"),
    blocks: [
      {
        type: "limits", tone: "ccp",
        items: [
          { label: L("Hot food", "الطعام الساخن"), value: LIMITS.hotHold, sub: L("At loading and at arrival", "عند التحميل والوصول") },
          { label: L("Chilled food", "الطعام المبرّد"), value: "≤ 5°C", sub: L("At loading and at arrival", "عند التحميل والوصول") },
        ],
      },
      {
        type: "list",
        items: [
          L("Branch supply uses company temperature-controlled vehicles, cleaned daily and pre-chilled to ≤ 5°C before loading. Hot food travels in insulated, pre-heated hot boxes.", "يتم توريد الفروع بمركبات الشركة المضبوطة الحرارة، تُنظَّف يومياً وتُبرَّد مسبقاً إلى ≤ 5°م قبل التحميل. ينتقل الطعام الساخن في صناديق حرارية معزولة مسخّنة مسبقاً."),
          L("Home delivery is made by company drivers in clean, insulated delivery bags with separate hot and cold compartments; bags are cleaned and sanitised daily.", "يتم التوصيل للمنازل بواسطة سائقي الشركة في حقائب توصيل نظيفة ومعزولة بأقسام منفصلة للساخن والبارد، وتُنظَّف الحقائب وتُعقَّم يومياً."),
          L("The driver records product temperature at loading and the receiving branch records it at arrival (driver trip record). Raw and cooked food, and food and non-food items, never travel together unsegregated.", "يسجّل السائق حرارة المنتج عند التحميل ويسجّلها الفرع المستلم عند الوصول (سجل رحلة السائق). لا ينتقل النيء مع المطبوخ، ولا الغذاء مع غير الغذاء، دون فصل."),
          L("Drivers hold a valid OHC, are trained in food hygiene and do not enter food rooms.", "يحمل السائقون بطاقة صحية مهنية سارية، ومدرّبون على نظافة الغذاء، ولا يدخلون غرف الطعام."),
        ],
      },
      {
        type: "note", tone: "bad",
        text: L(
          "At arrival, hot food below 60°C or chilled food above 5°C: the branch rejects or reheats / chills according to the 2-hour rule (3.10, 3.14) and informs the kitchen; QC investigates the vehicle or box.",
          "عند الوصول، إذا كان الطعام الساخن أقل من 60°م أو المبرّد أعلى من 5°م: يرفض الفرع أو يعيد التسخين / التبريد وفق قاعدة الساعتين (3.10، 3.14) ويبلّغ المطبخ، وتحقق الجودة في المركبة أو الصندوق."
        ),
      },
      { type: "records", keys: ["transport"] },
    ],
  },
  {
    id: "3.17", chapter: "ops",
    title: L("Shelf Life", "مدة الصلاحية"),
    blocks: [
      {
        type: "table",
        head: [L("Product", "المنتج"), L("Storage", "الحفظ"), L("Shelf life", "مدة الصلاحية")],
        rows: [
          [L("Cooked main course — hot held", "طبق رئيسي مطبوخ — محفوظ ساخناً"), LIMITS.hotHold, L("Same day — within the service period", "اليوم نفسه — ضمن فترة الخدمة")],
          [L("Cooked main course — blast chilled", "طبق رئيسي مطبوخ — مبرّد سريعاً"), "0 – 5°C", L("72 hours from production", "72 ساعة من الإنتاج")],
          [L("Salads, hummus, muttabal, cold mezze", "السلطات والحمص والمتبل والمقبلات الباردة"), "0 – 5°C", L("72 hours from production", "72 ساعة من الإنتاج")],
          [L("Home-delivery orders", "طلبات التوصيل للمنازل"), L("As labelled", "حسب الملصق"), L("For immediate consumption", "للاستهلاك الفوري")],
        ],
      },
      {
        type: "p",
        text: L(
          "Shelf lives of 3 days or less for food made under the controls in this manual follow the Dubai Municipality allowance. The HACCP team verifies them by end-of-shelf-life laboratory testing at least once a year per product group and whenever a recipe or process changes.",
          "مدد الصلاحية 3 أيام أو أقل للطعام المنتج وفق ضوابط هذا الدليل تتبع ما تسمح به بلدية دبي. يتحقق منها فريق HACCP بفحص مخبري في نهاية الصلاحية مرة سنوياً على الأقل لكل مجموعة منتجات وعند أي تغيير في وصفة أو عملية."
        ),
      },
    ],
  },
  {
    id: "3.18", chapter: "ops",
    title: L("Allergen Management", "إدارة مسببات الحساسية"),
    blocks: [
      {
        type: "p",
        text: L(
          "An allergen matrix is kept for every menu item and every sub-recipe (sauces, marinades, dressings) in the menu register. It is updated before any recipe or supplier change goes live.",
          "تُحفظ مصفوفة لمسببات الحساسية لكل صنف في المنيو ولكل وصفة فرعية (الصلصات، التتبيلات، الصوصات) في سجل المنيو، وتُحدَّث قبل تطبيق أي تغيير في الوصفة أو المورد."
        ),
      },
      { type: "allergens" },
      {
        type: "list",
        items: [
          L("Allergenic ingredients are stored in closed, labelled containers on the lowest shelf, away from other ingredients.", "تُخزَّن المكونات المسببة للحساسية في حاويات مغلقة وموسومة على الرف الأسفل بعيداً عن المكونات الأخرى."),
          L("Allergen-containing items are prepared after allergen-free items, or with cleaned equipment in between; dedicated utensils for nuts and sesame pastes.", "تُحضَّر الأصناف المحتوية على مسببات حساسية بعد الأصناف الخالية منها، أو مع تنظيف المعدات بينها؛ وأدوات مخصصة لعجائن المكسرات والسمسم."),
          L("Labels and delivery-platform listings declare the allergens of each item; staff answer customer questions only from the matrix.", "تُعلن الملصقات وقوائم منصات التوصيل مسببات الحساسية لكل صنف، ويجيب الموظفون على أسئلة العملاء من المصفوفة فقط."),
          L("A wrongly labelled or undeclared allergen is treated as a recall incident (6.1).", "الملصق الخاطئ أو مسبب الحساسية غير المعلن يُعامل كحالة استدعاء (6.1)."),
        ],
      },
      { type: "records", keys: ["menu"] },
    ],
  },
  {
    id: "3.19", chapter: "ops",
    title: L("Halal Assurance", "ضمان الحلال"),
    blocks: [
      {
        type: "list",
        items: [
          L("All food and ingredients are halal. Meat and poultry come only from approved halal sources with valid halal certificates checked at receiving.", "جميع الأغذية والمكونات حلال. تأتي اللحوم والدواجن من مصادر حلال معتمدة فقط بشهادات حلال سارية تُفحص عند الاستلام."),
          L("Non-halal items (pork, alcohol, ingredients of doubtful origin) are not allowed on the premises.", "لا يُسمح بدخول المواد غير الحلال (لحم الخنزير، الكحول، المكونات مشكوك المصدر) إلى المنشأة."),
          L("Flavourings, gelatine, emulsifiers and enzymes are accepted only with halal evidence from the supplier.", "لا تُقبل المنكهات والجيلاتين والمستحلبات والإنزيمات إلا بإثبات حلال من المورد."),
        ],
      },
      { type: "records", keys: ["halal"] },
    ],
  },
  {
    id: "3.20", chapter: "ops",
    title: L("Disposal of Food & Returns", "التخلص من الطعام والمرتجعات"),
    blocks: [
      {
        type: "list",
        items: [
          L("Unsafe, expired, out-of-limit or returned food is marked “DO NOT USE”, separated at once and disposed of as waste.", "يوسم الطعام غير الآمن أو المنتهي أو الخارج عن الحدود أو المرتجع بعبارة “ممنوع الاستخدام”، ويُفصل فوراً ويُتخلص منه كنفايات."),
          L("Food returned from branches or customers is never re-used or re-sold.", "الطعام المرتجع من الفروع أو العملاء لا يُعاد استخدامه أو بيعه أبداً."),
          L("Every disposal is recorded (product, quantity, reason); see 4.5 for waste handling.", "يُسجَّل كل إتلاف (المنتج، الكمية، السبب)؛ انظر 4.5 لتداول النفايات."),
        ],
      },
      { type: "records", keys: ["ncr"] },
    ],
  },
];
