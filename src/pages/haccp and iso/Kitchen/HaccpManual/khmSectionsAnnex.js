// src/pages/haccp and iso/Kitchen/HaccpManual/khmSectionsAnnex.js
// Kitchen HACCP Manual — Annexes A–E (rendered from khmHaccp.js data).

import { L } from "./khmBase";

export const SECTIONS_ANNEX = [
  {
    id: "A.1", chapter: "annex",
    title: L("Annex A1 — Product Description: Cooked Main Course", "الملحق أ1 — وصف المنتج: الأطباق الرئيسية المطبوخة"),
    blocks: [{ type: "product", id: "main" }],
  },
  {
    id: "A.2", chapter: "annex",
    title: L("Annex A2 — Product Description: Salads & Cold Mezze", "الملحق أ2 — وصف المنتج: السلطات والمقبلات الباردة"),
    blocks: [{ type: "product", id: "salad" }],
  },
  {
    id: "B.1", chapter: "annex",
    title: L("Annex B1 — Process Flow: Cooked Main Course", "الملحق ب1 — مخطط العملية: الأطباق الرئيسية"),
    blocks: [{ type: "flow", id: "main" }],
  },
  {
    id: "B.2", chapter: "annex",
    title: L("Annex B2 — Process Flow: Salads & Cold Mezze", "الملحق ب2 — مخطط العملية: السلطات والمقبلات"),
    blocks: [{ type: "flow", id: "salad" }],
  },
  {
    id: "B.3", chapter: "annex",
    title: L("Annex B3 — On-Site Verification of the Flow Diagrams", "الملحق ب3 — التحقق الميداني من مخططات العملية"),
    blocks: [
      {
        type: "p",
        text: L(
          "The HACCP team walks each flow diagram on site at Al Warqa, during production, and confirms that it matches the real operation at every step and hour of operation. The walk is repeated after any change to the process, equipment or layout.",
          "يتتبع فريق HACCP كل مخطط عملية ميدانياً في موقع الورقاء أثناء الإنتاج، ويؤكد مطابقته للتشغيل الفعلي في كل خطوة وكل ساعات التشغيل. يُعاد التتبع بعد أي تغيير في العملية أو المعدات أو المخطط."
        ),
      },
      { type: "register", key: "verification" },
    ],
  },
  {
    id: "C.1", chapter: "annex",
    title: L("Annex C1 — Hazard Analysis: Cooked Main Course", "الملحق ج1 — تحليل المخاطر: الأطباق الرئيسية"),
    blocks: [{ type: "hazardKey" }, { type: "hazards", id: "main" }],
  },
  {
    id: "C.2", chapter: "annex",
    title: L("Annex C2 — Hazard Analysis: Salads & Cold Mezze", "الملحق ج2 — تحليل المخاطر: السلطات والمقبلات"),
    blocks: [{ type: "hazardKey" }, { type: "hazards", id: "salad" }],
  },
  {
    id: "D.1", chapter: "annex",
    title: L("Annex D1 — HACCP Plan (Critical Control Points)", "الملحق د1 — خطة HACCP (نقاط التحكم الحرجة)"),
    blocks: [
      {
        type: "p",
        text: L(
          "Seven CCPs were identified. CCP-1 applies to salads; CCP-2 to CCP-5 to the main course; CCP-6 and CCP-7 to both product groups.",
          "حُددت سبع نقاط تحكم حرجة. تنطبق CCP-1 على السلطات، وCCP-2 حتى CCP-5 على الأطباق الرئيسية، وCCP-6 وCCP-7 على المجموعتين."
        ),
      },
      { type: "ccpPlan" },
    ],
  },
  {
    id: "D.2", chapter: "annex",
    title: L("Annex D2 — OPRP Plan", "الملحق د2 — خطة البرامج الأولية التشغيلية"),
    blocks: [{ type: "oprpPlan" }],
  },
  {
    id: "E.1", chapter: "annex",
    title: L("Annex E — Validation of Critical Limits", "الملحق هـ — المصادقة على الحدود الحرجة"),
    blocks: [
      { type: "validation" },
      {
        type: "note", tone: "info",
        text: L(
          "Validation is repeated when a recipe, batch size, equipment or supplier changes, and reviewed at every annual HACCP review.",
          "تُعاد المصادقة عند تغيير وصفة أو حجم دفعة أو معدات أو مورد، وتُراجع في كل مراجعة HACCP سنوية."
        ),
      },
    ],
  },
];
