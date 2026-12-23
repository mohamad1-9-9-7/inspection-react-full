// src/pages/monitor/branches/production/prdFreezing.js
// Freezing of chilled products (Production) — the rules shared by the input
// sheet and its viewer, so both judge a line the same way.
//
// A chilled product may be frozen only while it is still inside its CHILLED
// shelf life, and only if it is still cold (core ≤ 5 °C) when it goes in.
// Freezing is complete when the core reaches −18 °C or colder; it then gets a
// new frozen expiry date and a new label before it is stored.

export const TYPE = "prod_freezing_record";
export const DOC_NO = "TELT/PROD/FR";
export const LIMITS = { startMaxC: 5, coreMaxC: -18, freezerMaxC: -18 };
export const METHODS = ["Blast Freezer", "Freezer Room"];

export const EMPTY_ROW = () => ({
  itemCode: "",
  productName: "",
  batchNo: "",
  quantity: "",
  productionDate: "",
  chilledExpiry: "",
  freezeDate: "",
  freezeTime: "",
  startTemp: "",
  method: "",
  freezerTemp: "",
  endDate: "",
  endTime: "",
  endTemp: "",
  frozenExpiry: "",
  relabelled: "",
  remarks: "",
  rawLotNo: "",   // set by "Link from RAW" — the QCS lot this line came from
  shipmentNo: "",
});

const num = (v) => {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export const isFilled = (r = {}) =>
  Object.values(r).some((v) => String(v ?? "").trim() !== "");

/**
 * Problems on one line. `block` problems stop the save whatever the remarks
 * say (they are data errors or a product that must not be frozen); `ca`
 * problems need a corrective action written in Remarks.
 */
export function rowIssues(r = {}) {
  const block = [];
  const ca = [];
  const start = num(r.startTemp);
  const core = num(r.endTemp);
  const air = num(r.freezerTemp);

  if (r.freezeDate && r.chilledExpiry && r.freezeDate > r.chilledExpiry) {
    block.push({ en: "Chilled shelf life already ended — an expired product cannot be frozen", ar: "انتهت صلاحية المبرّد — لا يجوز تجميد منتج منتهي" });
  }
  if (r.frozenExpiry && r.freezeDate && r.frozenExpiry <= r.freezeDate) {
    block.push({ en: "Frozen expiry must be after the freezing date", ar: "تاريخ انتهاء المجمّد يجب أن يكون بعد تاريخ التجميد" });
  }
  if (r.endDate && r.freezeDate && r.endDate < r.freezeDate) {
    block.push({ en: "Freezing end date is before the start date", ar: "تاريخ نهاية التجميد قبل تاريخ البداية" });
  }
  if (start != null && start > LIMITS.startMaxC) {
    ca.push({ en: `Product above ${LIMITS.startMaxC} °C when put in to freeze`, ar: `حرارة المنتج أعلى من ${LIMITS.startMaxC} °م عند إدخاله للتجميد` });
  }
  if (air != null && air > LIMITS.freezerMaxC) {
    ca.push({ en: `Freezer warmer than ${LIMITS.freezerMaxC} °C`, ar: `الفريزر أدفأ من ${LIMITS.freezerMaxC} °م` });
  }
  if (core != null && core > LIMITS.coreMaxC) {
    ca.push({ en: `Core not at ${LIMITS.coreMaxC} °C at the end`, ar: `حرارة اللب لم تصل ${LIMITS.coreMaxC} °م عند النهاية` });
  }
  if (r.relabelled === "No") {
    ca.push({ en: "Not relabelled with the frozen expiry", ar: "لم يُعَد لصق ملصق بتاريخ المجمّد" });
  }
  return { block, ca };
}

/** "ok" | "fail" | "progress" | "" — the status chip of a line. */
export function rowStatus(r = {}) {
  if (!isFilled(r)) return "";
  const { block, ca } = rowIssues(r);
  if (block.length || ca.length) return "fail";
  if (num(r.endTemp) == null) return "progress";
  return "ok";
}

export const STATUS_LABEL = {
  ok: { en: "Frozen ✓", ar: "تم التجميد ✓", fg: "#166534", bg: "#dcfce7" },
  progress: { en: "Freezing…", ar: "قيد التجميد…", fg: "#075985", bg: "#e0f2fe" },
  fail: { en: "Needs action", ar: "يحتاج إجراء", fg: "#991b1b", bg: "#fee2e2" },
};

export const GUIDANCE = [
  { kind: "warn", en: "Freeze only products still inside their chilled shelf life — never on or after the chilled expiry date.", ar: "جمّد فقط المنتجات ضمن صلاحية المبرّد — أبداً ليس في يوم انتهاء الصلاحية أو بعده." },
  { kind: "warn", en: `The product must be ${LIMITS.startMaxC} °C or colder when it goes in; above that, write the corrective action.`, ar: `يجب أن تكون حرارة المنتج ${LIMITS.startMaxC} °م أو أقل عند إدخاله؛ إذا كانت أعلى اكتب الإجراء التصحيحي.` },
  { kind: "tip", en: `Freezing is complete when the core reads ${LIMITS.coreMaxC} °C or colder — fill the end date, time and core temperature then (the same sheet can be finished the next day).`, ar: `يكتمل التجميد عندما تصل حرارة اللب إلى ${LIMITS.coreMaxC} °م أو أقل — عبّئ تاريخ ووقت وحرارة النهاية عندها (يمكن إكمال نفس الورقة في اليوم التالي).` },
  { kind: "tip", en: "Give every line a new frozen expiry date and relabel the product before it goes into frozen storage; keep the original batch number for traceability.", ar: "أعطِ كل سطر تاريخ انتهاء جديد للمجمّد وأعد لصق الملصق قبل التخزين المجمّد؛ واحتفظ برقم الدفعة الأصلي للتتبع." },
];
