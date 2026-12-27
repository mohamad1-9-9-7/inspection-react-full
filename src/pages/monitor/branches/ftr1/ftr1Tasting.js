// src/pages/monitor/branches/ftr1/ftr1Tasting.js
// Food Tasting Record — shared rules + texts (EN / AR) for the FTR 1 input,
// the phone page and the viewer.
//
// • The sheet (TASTING_TYPE, one per day): the products tasted that day, each
//   with the lead taster's five checks (OK / Not OK). One Not OK = rejected.
// • Taster ratings (VOTE_TYPE): every taster scans the sheet's QR, enters
//   name + employee number and scores each product 1–5 per sense. Each taster
//   is ONE record per day — payload.reportDate = "<date>#<empNo>", so the
//   server's one-per-(type, reportDate) rule gives every taster their own row
//   (no two phones ever write the same record) and a second send from the
//   same taster updates their row instead of adding a copy. payload.date
//   carries the plain day, which is what the server's date filter reads.

export const TASTING_TYPE = "ftr1_food_tasting";
export const VOTE_TYPE = "ftr1_food_tasting_vote";
export const TASTING_BRANCH = "FTR 1 Food Truck";
export const TASTING_DOC_NO = "FS-QM/REC/FTR"; // Food Tasting Record
export const TASTING_TITLE = "Food Tasting Record";

/* Only products received at the truck in the last RECEIVED_DAYS days (the
   tasting day and the days before it) may be tasted. */
export const RECEIVING_TYPE = "ftr1_receiving_log_butchery";
export const RECEIVED_DAYS = 3;

/* Photos a product row may carry (the input and the saved-report edit share it). */
export const MAX_TASTING_PHOTOS = 5;

/* Every food-truck branch that keeps a tasting record. Each one has its own
   report types (sheets + taster ratings never mix between trucks), its own
   receiving log for the "received in the last 3 days" rule, and its own QR
   phone route (/monitor/<key>-tasting/:date, registered in App.jsx). */
export const TASTING_SITES = {
  ftr1: {
    key: "ftr1", code: "FTR 1", branchName: "FTR 1 Food Truck",
    type: "ftr1_food_tasting", voteType: "ftr1_food_tasting_vote",
    receivingType: "ftr1_receiving_log_butchery", draftKey: "ftr1_food_tasting_draft_v1",
  },
  ftr2: {
    key: "ftr2", code: "FTR 2", branchName: "FTR 2 Food Truck",
    type: "ftr2_food_tasting", voteType: "ftr2_food_tasting_vote",
    receivingType: "ftr2_receiving_log_butchery", draftKey: "ftr2_food_tasting_draft_v1",
  },
};
export const tastingSite = (key) => TASTING_SITES[key] || TASTING_SITES.ftr1;

/** Phone page a sheet's QR opens. */
export const tastingPhonePath = (date, site = "ftr1") =>
  `/monitor/${tastingSite(site).key}-tasting/${encodeURIComponent(date)}`;
/** One taster's record key for one day. */
export const voteReportDate = (date, empNo) => `${date}#${String(empNo || "").trim()}`;

/** "YYYY-MM-DD" shifted by whole days (calendar maths, no time zone drift). */
export function shiftISO(iso, days) {
  const [y, m, d] = String(iso).split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** Same product = same item code; without a code, the same name. */
export const productKey = (code, name) =>
  String(code || "").trim()
    ? `c:${String(code).trim().toUpperCase()}`
    : `n:${String(name || "").trim().toLowerCase()}`;

export const dmy = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");

export const SENSES = [
  { key: "appearance", en: "Appearance", ar: "الشكل" },
  { key: "colour",     en: "Colour",     ar: "اللون" },
  { key: "odour",      en: "Odour",      ar: "الرائحة" },
  { key: "taste",      en: "Taste",      ar: "الطعم" },
  { key: "texture",    en: "Texture",    ar: "القوام" },
];
export const senseName = (s, ar) => (ar ? s.ar : s.en);

export const senseOptions = (ar) => [
  { v: "",    label: "—" },
  { v: "ok",  label: ar ? "✓ سليم" : "✓ OK" },
  { v: "nok", label: ar ? "✗ غير سليم" : "✗ Not OK" },
];

export const senseLabel = (v) => (v === "ok" ? "✓" : v === "nok" ? "✗" : "");

/* Taster scores: 1–5 per sense. */
export const SCORES = [
  { v: 1, en: "Very poor", ar: "سيئ جداً" },
  { v: 2, en: "Poor",      ar: "سيئ" },
  { v: 3, en: "Fair",      ar: "مقبول" },
  { v: 4, en: "Good",      ar: "جيد" },
  { v: 5, en: "Excellent", ar: "ممتاز" },
];
/** Average of the filled scores (null when none). */
export function avgScore(scores) {
  const vals = SENSES.map((s) => Number(scores?.[s.key])).filter((n) => n >= 1 && n <= 5);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}
export const scoreColor = (n) =>
  n == null ? "#64748b" : n >= 4 ? "#166534" : n >= 3 ? "#92400e" : "#991b1b";

export const emptyTastingRow = () => ({
  time: "",
  itemCode: "",
  productName: "",
  temp: "",
  appearance: "",
  colour: "",
  odour: "",
  taste: "",
  texture: "",
  remarks: "",
  correctiveAction: "",
  photos: [],
});

/** "" until all five senses are marked; then accept / reject. */
export function tastingResult(r, ar = false) {
  const vals = SENSES.map((s) => r?.[s.key] || "");
  if (vals.some((v) => v === "nok")) return { key: "reject", label: ar ? "مرفوض" : "Rejected", color: "#991b1b", bg: "#fee2e2" };
  if (vals.every((v) => v === "ok")) return { key: "accept", label: ar ? "مقبول" : "Accepted", color: "#166534", bg: "#dcfce7" };
  return { key: "", label: "—", color: "#64748b", bg: "#f1f5f9" };
}

/* Screen texts. t(ar)("key") → the text in the screen's language. */
const TEXT = {
  title:          ["Food Tasting Record", "سجل تذوق الطعام"],
  reportDate:     ["Report Date", "تاريخ التقرير"],
  accepted:       ["Accepted", "مقبول"],
  rejected:       ["Rejected", "مرفوض"],
  time:           ["Time", "الوقت"],
  product:        ["Product", "الصنف"],
  receivedLast:   ["received last {n} days", "مستلم آخر {n} أيام"],
  receivedOn:     ["Received on", "تاريخ الاستلام"],
  temp:           ["Temp (°C)", "الحرارة (°م)"],
  result:         ["Result", "النتيجة"],
  remarks:        ["Remarks", "ملاحظات"],
  corrective:     ["Corrective action", "الإجراء التصحيحي"],
  ifRejected:     ["(if rejected)", "(عند الرفض)"],
  required:       ["Required", "إجباري"],
  remarksHint:    ["e.g. a bit salty", "مثلاً: مالح قليلاً"],
  choose:         ["— choose —", "— اختر —"],
  loading:        ["Loading…", "جاري التحميل…"],
  notReceived:    ["not received", "غير مستلم"],
  allOk:          ["✓ All", "✓ الكل"],
  allOkTip:       ["Mark all five checks OK", "اجعل الفحوصات الخمسة سليمة"],
  removeRow:      ["Remove row", "حذف السطر"],
  photos:         ["Photos", "الصور"],
  addRow:         ["➕ Add Row", "➕ إضافة سطر"],
  save:           ["💾 Save to Server", "💾 حفظ على السيرفر"],
  saving:         ["Saving…", "جاري الحفظ…"],
  recvLoading:    ["⏳ Loading products received at {b}…", "⏳ جاري تحميل الأصناف المستلمة في {b}…"],
  recvError:      ["Could not load the {b} Receiving Log.", "تعذّر تحميل سجل استلام {b}."],
  recvCount:      ["📦 {n} product(s) received {from} – {to} can be tasted.", "📦 {n} صنف مستلم بين {from} و{to} يمكن تذوقه."],
  recvNone:       ["⚠️ Nothing was received at {b} between {from} and {to} — file the Receiving Log first.", "⚠️ لا يوجد استلام في {b} بين {from} و{to} — سجّل الاستلام أولاً."],
  direction:      ["Direction", "التوجيه"],
  directionBody:  [
    "Taste every dish before it is served. Only products received at {b} in the last {n} days can be chosen. Record the time, the product and its temperature, then check appearance, colour, odour, taste and texture. Use a clean disposable spoon once only — never put a used spoon back into the food. Every other taster scans the QR code and adds a 1–5 score.",
    "تذوّق كل طبق قبل تقديمه. لا يُختار إلا صنف استُلم في {b} خلال آخر {n} أيام. سجّل الوقت والصنف ودرجة حرارته، ثم افحص الشكل واللون والرائحة والطعم والقوام. استعمل ملعقة نظيفة تُستعمل مرة واحدة فقط — ولا ترجع ملعقة مستعملة للأكل. باقي المتذوقين يمسحون رمز QR ويضيفون تقييماً من 1 إلى 5.",
  ],
  limit:          ["Limit", "الحد"],
  limitBody:      [
    "All five checks must be OK. One Not OK = the dish is rejected: do not serve it, discard or re-prepare, and write the corrective action.",
    "لازم الفحوصات الخمسة تكون سليمة. فحص واحد غير سليم = الطبق مرفوض: لا يُقدَّم، يُتلف أو يُعاد تحضيره، ويُكتب الإجراء التصحيحي.",
  ],
  qrTitle:        ["📱 Tasters — scan to rate", "📱 المتذوقون — امسح للتقييم"],
  qrHint:         [
    "Each taster scans this code with their phone, enters name + employee number and scores every product. The sheet for this day must be saved first.",
    "كل متذوق يمسح الرمز بجواله، يكتب اسمه ورقمه الوظيفي ويقيّم كل صنف. لازم يكون تقرير هذا اليوم محفوظاً أولاً.",
  ],
  qrPrint:        ["🖨️ Print QR", "🖨️ طباعة الرمز"],
  qrOpen:         ["Open", "فتح"],
  tasters:        ["Tasters' ratings", "تقييمات المتذوقين"],
  noTasters:      ["No taster has rated this day yet.", "لم يقيّم أي متذوق هذا اليوم بعد."],
  taster:         ["Taster", "المتذوق"],
  empNo:          ["Employee No.", "الرقم الوظيفي"],
  name:           ["Name", "الاسم"],
  average:        ["Average", "المتوسط"],
  comment:        ["Comment", "تعليق"],
  ratedAt:        ["Rated at", "وقت التقييم"],
  panelAvg:       ["Tasters' average", "متوسط المتذوقين"],
  // phone page
  phoneTitle:     ["👅 Food Tasting — rate", "👅 تذوق الطعام — التقييم"],
  noSheet:        ["The tasting sheet for {d} is not saved yet. Ask the supervisor to save it, then scan again.", "تقرير التذوق ليوم {d} لم يُحفظ بعد. اطلب من المشرف حفظه ثم امسح الرمز مرة ثانية."],
  noProducts:     ["The sheet for {d} has no products.", "تقرير يوم {d} لا يحتوي أصنافاً."],
  you:            ["Your details", "بياناتك"],
  empNoHint:      ["Employee number", "الرقم الوظيفي"],
  nameHint:       ["Your full name", "اسمك الكامل"],
  nameFromDir:    ["Name from the Staff Directory", "الاسم من دليل الموظفين"],
  previous:       ["You already rated this day — your scores are loaded; sending again updates them.", "قيّمت هذا اليوم مسبقاً — تقييمك محمّل، والإرسال مرة ثانية يحدّثه."],
  send:           ["📨 Send my rating", "📨 أرسل تقييمي"],
  sending:        ["Sending…", "جاري الإرسال…"],
  sent:           ["✅ Thank you — your rating is saved.", "✅ شكراً — تم حفظ تقييمك."],
  sendFail:       ["❌ Not saved — check the connection and try again.", "❌ لم يُحفظ — تحقق من الاتصال وحاول مرة ثانية."],
  needEmp:        ["Enter your employee number.", "أدخل رقمك الوظيفي."],
  needName:       ["Enter your name.", "أدخل اسمك."],
  needScores:     ["Score every sense of every product ({p}).", "قيّم كل خاصية لكل صنف ({p})."],
  commentHint:    ["Optional comment", "تعليق (اختياري)"],
};

export const t = (ar, base = {}) => (key, vars = {}) => {
  const pair = TEXT[key];
  let s = pair ? pair[ar ? 1 : 0] : key;
  Object.entries({ ...base, ...vars }).forEach(([k, v]) => { s = s.split(`{${k}}`).join(String(v)); });
  return s;
};
