// src/pages/monitor/branches/pos19/_shared/quickI18n.js
// ───────────────────────────────────────────────────────────────────────────
// Arabic for the Al Warqa Kitchen phone (QR) screens — Pos19QuickForms,
// Pos19KitchenQuick, the signer bar. The screens follow the account language
// (useKitchenLang), one language at a time.
//
// The specs keep their English labels (they are also the saved values / the
// desk sheet's words); `tq(text, ar)` swaps a known label for its Arabic and
// leaves anything unknown in English. Values saved on a row never change.
// ───────────────────────────────────────────────────────────────────────────
import { useKitchenLang } from "./ReportHeader";

export const QUICK_AR = {
  // sheet titles
  "Dry Store Temp & Humidity": "حرارة ورطوبة المخزن الجاف",
  "Sanitizer Concentration": "تركيز المطهر",
  "Fruit & Veg Sanitation (CCP)": "تعقيم الخضار والفواكه (نقطة تحكم حرجة)",
  "Finished Product Monitoring": "مراقبة المنتج النهائي",
  "Oil Quality (Test Strips)": "جودة الزيت (شرائح الفحص)",
  "Cooling Temperature Log": "سجل حرارة التبريد",
  "Reheating Temperature Log": "سجل حرارة إعادة التسخين",
  "Defrosting Record": "سجل إذابة التجميد",
  "Blast Freezer / Chiller Log": "سجل التجميد والتبريد السريع",
  "Glass Items Condition": "حالة الأدوات الزجاجية",
  "Wooden Items Condition": "حالة الأدوات الخشبية",
  "Thermometer Calibration": "معايرة موازين الحرارة",
  "Equipment Inspection & Sanitizing": "فحص وتعقيم المعدات",
  "Hot Holding": "الحفظ الساخن",
  "Cooking Record": "سجل الطبخ",

  // field labels
  "8:00 AM · Temp °C": "8:00 صباحاً · الحرارة °C",
  "8:00 AM · Humidity %": "8:00 صباحاً · الرطوبة %",
  "Items stacked on shelves": "المواد مرتبة على الرفوف",
  "Proper labelling": "الملصقات صحيحة",
  "Clean": "نظيف",
  "2:00 PM reading": "قراءة 2:00 ظهراً",
  "2:00 PM · Temp °C": "2:00 ظهراً · الحرارة °C",
  "2:00 PM · Humidity %": "2:00 ظهراً · الرطوبة %",
  "Location / sink / bucket": "الموقع / المغسلة / الدلو",
  "Reading (ppm) — 200–400": "القراءة (ppm) — 200–400",
  "Sanitizer": "المطهر",
  "Fruit / vegetable": "الفاكهة / الخضار",
  "Quantity sanitized (kg)": "الكمية المعقمة (كغ)",
  "Contact time": "مدة التلامس",
  "Rinsed with potable water after": "شطف بماء صالح للشرب بعد التعقيم",
  "Customer": "العميل",
  "Production date": "تاريخ الإنتاج",
  "Expiry date": "تاريخ الانتهاء",
  "Delivery date": "تاريخ التوصيل",
  "Temperature °C": "الحرارة °C",
  "Quantity": "الكمية",
  "Overall condition": "الحالة العامة",
  "Fryer": "القلاية",
  "Strip colour (%FFA)": "لون الشريحة (%FFA)",
  "Batch (optional)": "الدفعة (اختياري)",
  "Start temp °C (out of cooking)": "حرارة البداية °C (بعد الطبخ)",
  "2-hour check (≤ 21°C)": "فحص الساعتين (≤ 21°C)",
  "6-hour check (≤ 5°C)": "فحص الست ساعات (≤ 5°C)",
  "Temp °C": "الحرارة °C",
  "Stored in (chiller …)": "مكان التخزين (البراد …)",
  "Method": "الطريقة",
  "Start temp °C": "حرارة البداية °C",
  "End (≥ 75°C)": "النهاية (≥ 75°C)",
  "Final core temp °C": "الحرارة الداخلية النهائية °C",
  "Served / hot holding …": "قُدّم / حفظ ساخن …",
  "Defrost place temp °C (chiller ≤ 5)": "حرارة مكان الإذابة °C (البراد ≤ 5)",
  "Product start temp °C": "حرارة المنتج بالبداية °C",
  "End of defrosting": "نهاية الإذابة",
  "Product end temp °C (≤ 5)": "حرارة المنتج بالنهاية °C (≤ 5)",
  "Cycle": "الدورة",
  "Cabinet temp °C": "حرارة الخزانة °C",
  "End of cycle": "نهاية الدورة",
  "End core temp °C": "الحرارة الداخلية بالنهاية °C",
  "Glass item": "الأداة الزجاجية",
  "Wooden item": "الأداة الخشبية",
  "Section / location": "القسم / الموقع",
  "In good repair and condition": "بحالة جيدة وسليمة",
  "No signs of glass breakage": "لا توجد علامات كسر",
  "Visibly clean and dry": "نظيفة وجافة",
  "Free from splinters / cracks": "خالية من الشظايا / الشقوق",
  "No discolouration / mould": "لا تغيّر لون / لا عفن",
  "Structurally sound": "سليمة إنشائياً",
  "Thermometer ID / serial": "رقم / تسلسل ميزان الحرارة",
  "Type": "النوع",
  "Test method": "طريقة الفحص",
  "Reference °C": "المرجع °C",
  "Thermometer reading °C (pass = within ±1°C)": "قراءة الميزان °C (ناجح = ضمن ±1°C)",
  "Next check due": "موعد الفحص القادم",
  "Photos": "الصور",

  // options
  "Yes": "نعم",
  "No": "لا",
  "✓ OK": "✓ سليم",
  "✗ Not OK": "✗ غير سليم",
  "Acceptable": "مقبول",
  "Not Acceptable": "غير مقبول",
  "Internal": "داخلي",
  "External Delivery": "توصيل خارجي",
  "✓ Rinsed after": "✓ تم الشطف",
  "Oven": "فرن",
  "Stovetop": "موقد",
  "Steamer": "بخّار",
  "Microwave": "مايكرويف",
  "Bain-marie": "بان ماري",
  "Other": "أخرى",
  "Blast Chill": "تبريد سريع",
  "Blast Freeze": "تجميد سريع",
  "Digital probe": "مجس رقمي",
  "Infrared (IR)": "أشعة تحت الحمراء (IR)",
  "Dial / bimetal": "مؤشر / ثنائي المعدن",
  "Data logger": "مسجّل بيانات",
  "Ice bath": "حمام ثلج",
  "Boiling water": "ماء مغلي",
  "Reference thermometer": "ميزان مرجعي",
  "90 sec (hard-skin)": "90 ثانية (قشرة قاسية)",
  "60 sec (soft-skin)": "60 ثانية (قشرة طرية)",
  "3 min (leafy)": "3 دقائق (ورقيات)",
  "Red meat — whole cuts": "لحم أحمر — قطع كاملة",
  "Poultry": "دواجن",
  "Minced / burger / kebab": "مفروم / برغر / كباب",
  "Fish / seafood": "سمك / مأكولات بحرية",
  "Rice / grains / veg": "رز / حبوب / خضار",
  "Grill": "شوي",
  "Deep fry": "قلي عميق",
  "Pan fry": "قلي بالمقلاة",
  "Steam": "بخار",

  // "＋ Add another …" words
  "location": "موقع",
  "item": "صنف",
  "product": "منتج",
  "fryer": "قلاية",
  "glass item": "أداة زجاجية",
  "wooden item": "أداة خشبية",
  "thermometer": "ميزان حرارة",
  "entry": "إدخال",

  // out-of-limit reasons (spec.problem, joined with ", ")
  "temperature above 25°C": "الحرارة فوق 25°C",
  "humidity above 60%": "الرطوبة فوق 60%",
  "storage condition = No": "أحد شروط التخزين = لا",
  "reading outside 200–400 ppm": "القراءة خارج 200–400 ppm",
  "condition Not Acceptable": "الحالة غير مقبولة",
  "BAD — discard & change the oil": "سيئ — تخلّص من الزيت وبدّله",
  "above 21°C at 2 h": "فوق 21°C بعد ساعتين",
  "above 5°C at 6 h": "فوق 5°C بعد 6 ساعات",
  "final temperature below 75°C": "الحرارة النهائية تحت 75°C",
  "end temperature above 5°C": "حرارة النهاية فوق 5°C",
  "defrost place above 5°C": "مكان الإذابة فوق 5°C",
  "a check is ✗": "أحد البنود ✗",
  "CCP not met": "نقطة التحكم الحرجة غير محققة",
};

/** Arabic of a known English label (or the label itself). */
export function tq(text, ar) {
  if (!ar) return text;
  const s = String(text ?? "");
  return QUICK_AR[s] || QUICK_AR[s.trim()] || s;
}

/** An out-of-limit reason: each ", " part on its own. */
export function tqProblem(text, ar) {
  if (!ar || !text) return text;
  return String(text).split(", ").map((p) => tq(p, true)).join("، ");
}

/** { ar, T(en, arText), tq(label) } for a phone screen. */
export function useQuickLang() {
  const ar = useKitchenLang() === "ar";
  return {
    ar,
    dir: ar ? "rtl" : "ltr",
    T: (en, arText) => (ar && arText ? arText : en),
    tq: (s) => tq(s, ar),
    tqProblem: (s) => tqProblem(s, ar),
  };
}
