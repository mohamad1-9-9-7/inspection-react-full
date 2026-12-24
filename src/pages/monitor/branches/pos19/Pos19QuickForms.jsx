// src/pages/monitor/branches/pos19/Pos19QuickForms.jsx
// ───────────────────────────────────────────────────────────────────────────
// 📱 Al Warqa Kitchen — phone screens for the READING sheets, from one engine.
//
//   /monitor/pos19-quick/form/:formKey
//
// Each sheet is a short spec:
//   start  — the fields of a NEW row (one card on the phone)
//   steps  — later steps on the SAME row (Cooling: 2-hour check → 6-hour
//            check; Reheating / Defrosting / Blast: the end reading). An open
//            row shows the first step that is not done yet.
//   compute(row) — derived fields (result, status, minutes …)
//   problem(row) — "" or why the row is out of limit (then the corrective
//            action is required before saving)
// "now" fields are stamped with the Dubai time on save, "today" with the date.
// Every save = fresh read of the day's record → one change → save
// (pos19Quick.applyToDay); the desk sheet keeps phone rows when it saves.
// ───────────────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ProductCodeInput, LockedName, FoodItemInput, nowTime12, todayDubai, BRANCH_LABEL, TICK_OK, TICK_BAD, loadLastRows } from "./_shared/pos19EntryKit";
import { applyToDay, readDayFresh, newRowId } from "./_shared/pos19Quick";
import { usePhoneSigner, SignerBar } from "./_shared/phoneSigner";
import { useChainSuggestions } from "./_shared/cookChain";
import { OIL_STRIPS, OIL_BANDS } from "./pos19_inputs/OilQualityMonitoringInput";
import { diffMinutes, evaluateCCP } from "./pos19_inputs/BlastFreezerInput";
import { PAA_STRIPS } from "./pos19_inputs/VegSanitationInput";
import { CUSTOMER_TYPES } from "./pos19_inputs/FinishedProductMonitoringInput";
import { CHLORINE, CHLORINE_STRIPS, CONTACT_TIMES, SANITIZERS, concOf, concStatus, sanitizerOf } from "./pos19_inputs/vegSanitizers";
import { LEGEND_COLS as GLASS_COLS } from "./pos19_inputs/GlassItemsConditionChecklistInput";
import { CHECK_COLS as WOOD_COLS } from "./pos19_inputs/WoodenItemsConditionChecklistInput";
import { THERMO_TYPES, TEST_METHODS, autoStatus } from "./pos19_inputs/CalibrationLogInput";
import { EQUIP_SLOTS, DEFAULT_EQUIP } from "./pos19_inputs/EquipmentInspectionSanitizingLogInput";
import { RowPhotosInput, RowPhotoThumbs } from "./_shared/rowPhotos";
import { useQuickLang, tq } from "./_shared/quickI18n";

const isChlorine = (v) => v.sanitizer === "chlorine";
/** Up to 2 photos on a row (Cloudinary URLs in `photos`). */
const PHOTOS = { key: "photos", kind: "photos", optional: true };
const isPeratek = (v) => !isChlorine(v);

const norm = (s) => String(s ?? "").trim();
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const YES_NO = ["Yes", "No"];
/** √ / ✗ as the desk sheets store them. */
const TICKS = [{ value: TICK_OK, label: "✓ OK" }, { value: TICK_BAD, label: "✗ Not OK", bad: true }];
/** YYYY-MM-DD + n days. */
const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); if (Number.isNaN(d.getTime())) return ""; d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/* ═══════════════════════════════════════════════════════════════ specs */

export const QUICK_FORMS = {
  dryStore: {
    title: "Dry Store Temp & Humidity", icon: "📦", type: "pos19_dry_store_temp_humidity", tab: "dryStore",
    // the signed-in account goes in the sheet's "Monitored By" column
    stampUser: "monitoredBy",
    blank: { branch: "POS 19", formRef: "TELT/CK/QA/DR/1", limits: { tempMaxC: 25, humidityMaxPct: 60 }, entries: [] },
    rowTitle: (r, i) => `Check ${i + 1}`,
    start: [
      { key: "tempAM", label: "8:00 AM · Temp °C", kind: "temp", max: 25 },
      { key: "humidityAM", label: "8:00 AM · Humidity %", kind: "temp", max: 60, unit: "%" },
      { key: "stacked", label: "Items stacked on shelves", kind: "choice", options: YES_NO },
      { key: "properLabel", label: "Proper labelling", kind: "choice", options: YES_NO },
      { key: "clean", label: "Clean", kind: "choice", options: YES_NO },
      PHOTOS,
    ],
    steps: [{
      label: "2:00 PM reading",
      fields: [
        { key: "tempPM", label: "2:00 PM · Temp °C", kind: "temp", max: 25 },
        { key: "humidityPM", label: "2:00 PM · Humidity %", kind: "temp", max: 60, unit: "%" },
      ],
    }],
    problem: (r) => {
      const p = [];
      if ((num(r.tempAM) ?? -99) > 25 || (num(r.tempPM) ?? -99) > 25) p.push("temperature above 25°C");
      if ((num(r.humidityAM) ?? -99) > 60 || (num(r.humidityPM) ?? -99) > 60) p.push("humidity above 60%");
      if ([r.stacked, r.properLabel, r.clean].includes("No")) p.push("storage condition = No");
      return p.join(", ");
    },
    caKey: "correctiveAction",
    extraSlots: ["monitoredBy"],
    summary: (r) => [r.tempAM && `AM ${r.tempAM}°C / ${r.humidityAM || "—"}%`, r.tempPM && `PM ${r.tempPM}°C / ${r.humidityPM || "—"}%`].filter(Boolean).join(" · "),
  },

  sanitizer: {
    title: "Sanitizer Concentration", icon: "🧴", type: "pos19_sanitizer_concentration", tab: "sanitizerConcentration",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["location", "actualConc", "photos"], label: "location" },
    stampUser: "checkedBy",
    blank: { branch: "POS 19", formRef: "FS-HACCP/POS19/SAN/08", classification: "Official", section: "Kitchen", entries: [] },
    rowTitle: (r) => r.location || "Check",
    start: [
      { key: "location", label: "Location / sink / bucket", kind: "text" },
      { key: "actualConc", label: "Reading (ppm) — 200–400", kind: "temp", min: 200, max: 400, unit: "ppm" },
      PHOTOS,
    ],
    steps: [],
    compute: (r) => {
      const v = num(r.actualConc);
      return { ...r, sanitizerType: r.sanitizerType || "PH 30", targetConc: r.targetConc || "200 ppm", result: v == null ? "" : v >= 200 && v <= 400 ? "Pass" : "Fail" };
    },
    problem: (r) => (r.result === "Fail" ? "reading outside 200–400 ppm" : ""),
    caKey: "correctiveAction",
    summary: (r) => (r.actualConc ? `${r.actualConc} ppm · ${r.result}` : ""),
  },

  veg: {
    title: "Fruit & Veg Sanitation (CCP)", icon: "🥬", type: "pos19_veg_sanitation_ccp", tab: "vegSanitation",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["item", "quantitySanitized", "photos"], label: "item" },
    stampUser: "verifiedBy",
    blank: { branch: "POS 19", formRef: "TELT/CK/QA/SR/1", entries: [] },
    rowTitle: (r) => r.productDetails || "Batch",
    start: [
      { key: "sanitizer", label: "Sanitizer", kind: "choice", keep: true, initial: "chlorine",
        options: [{ value: "peratek", label: "🧪 Peratek", labelAr: "🧪 بيراتيك" }, { value: "chlorine", label: `💊 Chlorine (${CHLORINE.product})`, labelAr: `💊 كلور (${CHLORINE.product})` }] },
      { key: "item", kind: "item", label: "Fruit / vegetable", codeKey: "productDetailsCode", nameKey: "productDetails" },
      { key: "quantitySanitized", label: "Quantity sanitized (kg)", kind: "text" },
      { key: "contactTime", label: "Contact time", kind: "choice", show: isPeratek, options: CONTACT_TIMES.peratek },
      { key: "peratekConc", label: `PAA strip — ${SANITIZERS.peratek.min}–${SANITIZERS.peratek.max} ppm (read at 10 s)`, labelAr: `شريحة PAA — ${SANITIZERS.peratek.min}–${SANITIZERS.peratek.max} ppm (اقرأ بعد 10 ثوانٍ)`, kind: "strip", show: isPeratek, strips: PAA_STRIPS },
      { key: "chlorineConc", label: `Chlorine strip — ${CHLORINE.min}–${CHLORINE.max} ppm · soak ${CHLORINE.contact}`, labelAr: `شريحة الكلور — ${CHLORINE.min}–${CHLORINE.max} ppm · نقع ${String(CHLORINE.contact).replace("min", "دقائق")}`, kind: "strip", show: isChlorine, strips: CHLORINE_STRIPS.map((value) => ({ value })) },
      { key: "postRinse", label: "Rinsed with potable water after", kind: "choice", show: isChlorine, options: [{ value: "yes", label: "✓ Rinsed after" }] },
      PHOTOS,
      { key: "time", kind: "now" },
    ],
    steps: [],
    // Desk rows: sanitizer "" = Peratek; only the chosen sanitizer's reading is kept.
    compute: (r) => (isChlorine(r)
      ? { ...r, peratekConc: "", contactTime: CONTACT_TIMES.chlorine[0] }  // one fixed time (label: soak 10 min)
      : { ...r, sanitizer: "", chlorineConc: "", postRinse: "" }),
    problem: (r) => {
      const st = concStatus(sanitizerOf(r), concOf(r));
      return st && st.key !== "ok" ? `${SANITIZERS[sanitizerOf(r)].label}: ${concOf(r)} ppm — ${st.label}` : "";
    },
    caKey: "remarks",
    extraSlots: ["sanitizer"],
    summary: (r) => [r.time, sanitizerOf(r) === "chlorine" ? "Chlorine" : "Peratek", concOf(r) !== "" && `${concOf(r)} ppm`, r.quantitySanitized && `${r.quantitySanitized} kg`].filter(Boolean).join(" · "),
  },

  finished: {
    title: "Finished Product Monitoring", icon: "📦", type: "pos19_finished_product_monitoring", tab: "finishedProduct",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["product", "expDate", "temp", "quantity", "overallCondition"], label: "product" },
    blank: { branch: "POS 19", formRef: "TELT/QA/FP/1", entries: [] },
    // several people fill it at once, each from their own phone — every row
    // carries who saved it, and all rows land in the day's one checklist
    stampUser: true,
    rowTitle: (r) => r.productName || "Product",
    start: [
      { key: "product", kind: "product", codeKey: "productCode", nameKey: "productName" },
      { key: "customerName", label: "Customer", kind: "choice", options: CUSTOMER_TYPES.map((c) => ({ value: c.value, label: c.label, labelAr: c.labelAr })) },
      { key: "productionDate", label: "Production date", kind: "date", initial: () => todayDubai() },
      { key: "expDate", label: "Expiry date", kind: "date" },
      { key: "deliveryDate", label: "Delivery date", kind: "date", optional: true },
      { key: "temp", label: "Temperature °C", kind: "temp" },
      { key: "quantity", label: "Quantity", kind: "text" },
      { key: "overallCondition", label: "Overall condition", kind: "choice", options: ["Acceptable", { value: "Not Acceptable", label: "Not Acceptable", bad: true }] },
    ],
    steps: [],
    compute: (r) => ({ ...r, productNameCode: r.productCode }), // older viewers read the code here
    problem: (r) => (r.overallCondition === "Not Acceptable" ? "condition Not Acceptable" : ""),
    caKey: "remarks",
    extraSlots: ["productNameCode", "enteredBy"],
    summary: (r) => [r.quantity && `Qty ${r.quantity}`, r.temp !== "" && r.temp != null && `${r.temp}°C`, r.overallCondition, r.enteredBy && `by ${r.enteredBy}`].filter(Boolean).join(" · "),
  },

  oil: {
    title: "Oil Quality (Test Strips)", icon: "🍟", type: "pos19_oil_quality_monitoring", tab: "oilQuality",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["fryer", "ffa", "photos"], label: "fryer" },
    stampUser: "checkedBy",
    blank: { branch: "POS 19", formRef: "FS-HACCP/AWK/OIL/04", classification: "Official", method: "FFA test strips (%FFA in mg KOH/g)", section: "Kitchen", entries: [] },
    rowTitle: (r) => r.fryer || "Fryer",
    start: [
      { key: "fryer", label: "Fryer", kind: "text" },
      { key: "ffa", label: "Strip colour (%FFA)", kind: "strip" },
      PHOTOS,
      { key: "time", kind: "now" },
    ],
    steps: [],
    compute: (r) => {
      const band = OIL_STRIPS.find((s) => s.value === String(r.ffa))?.band || "";
      const b = OIL_BANDS[band];
      return {
        ...r, status: band, action: r.action || b?.action || "",
        result: [r.time, r.fryer, r.ffa !== "" ? `${r.ffa} %FFA${b ? ` — ${b.label}` : ""}` : "", r.remarks].filter((x) => norm(x)).join(" · "),
      };
    },
    problem: (r) => (r.status === "bad" ? "BAD — discard & change the oil" : ""),
    caKey: "remarks",
    summary: (r) => (r.ffa !== "" ? `${r.ffa} %FFA · ${OIL_BANDS[r.status]?.label || ""} · ${r.time || ""}` : ""),
  },

  cooling: {
    title: "Cooling Temperature Log", icon: "❄️", type: "pos19_cooling_log", tab: "cooling",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["product", "batchNo", "cookedTemp", "photos"], label: "product" },
    // no "who" column on this sheet: the phone account fills the footer's Verified by (when empty)
    stampUser: true, footerSign: true,
    blank: { branch: "POS 19", formRef: "FS-HACCP/POS19/CL/01", section: "Kitchen", entries: [] },
    rowTitle: (r) => r.foodItem || "Batch",
    suggest: [{ stage: "cooking" }],
    // a batch cooled overnight: its 6-hour check lands on the next day
    carryDays: 3,
    start: [
      { key: "product", kind: "product", codeKey: "foodItemCode", nameKey: "foodItem" },
      { key: "batchNo", label: "Batch (optional)", kind: "text", optional: true },
      { key: "cookedTemp", label: "Start temp °C (out of cooking)", kind: "temp" },
      PHOTOS,
      { key: "cookedTime", kind: "now" },
    ],
    steps: [
      { label: "2-hour check (≤ 21°C)", fields: [{ key: "check2hTemp", label: "Temp °C", kind: "temp", max: 21 }, { key: "check2hTime", kind: "now" }] },
      {
        label: "6-hour check (≤ 5°C)",
        fields: [
          { key: "check6hTemp", label: "Temp °C", kind: "temp", max: 5 },
          { key: "destination", label: "Stored in (chiller …)", kind: "text", optional: true },
          { key: "check6hTime", kind: "now" },
        ],
      },
    ],
    problem: (r) => [(num(r.check2hTemp) ?? -99) > 21 && "above 21°C at 2 h", (num(r.check6hTemp) ?? -99) > 5 && "above 5°C at 6 h"].filter(Boolean).join(", "),
    caKey: "correctiveAction",
    summary: (r) => [r.cookedTemp && `start ${r.cookedTemp}°C ${r.cookedTime || ""}`, r.check2hTemp && `2h ${r.check2hTemp}°C`, r.check6hTemp && `6h ${r.check6hTemp}°C`].filter(Boolean).join(" · "),
  },

  reheating: {
    title: "Reheating Temperature Log", icon: "🔁", type: "pos19_reheating_log", tab: "reheating",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["product", "batchNo", "initialTemp"], label: "product" },
    // no "who" column on this sheet: the phone account fills the footer's Verified by (when empty)
    stampUser: true, footerSign: true,
    blank: { branch: "POS 19", formRef: "FS-HACCP/POS19/RH/01", section: "Kitchen", entries: [] },
    rowTitle: (r) => r.foodItem || "Batch",
    suggest: [{ stage: "cooling", daysBack: 1 }],
    start: [
      { key: "product", kind: "product", codeKey: "foodItemCode", nameKey: "foodItem" },
      { key: "batchNo", label: "Batch (optional)", kind: "text", optional: true },
      { key: "method", label: "Method", kind: "choice", options: ["Oven", "Stovetop", "Steamer", "Microwave", "Bain-marie", "Other"] },
      { key: "initialTemp", label: "Start temp °C", kind: "temp" },
      { key: "startTime", kind: "now" },
    ],
    steps: [{
      label: "End (≥ 75°C)",
      fields: [
        { key: "finalTemp", label: "Final core temp °C", kind: "temp", min: 75 },
        { key: "destination", label: "Served / hot holding …", kind: "text", optional: true },
        { key: "endTime", kind: "now" },
      ],
    }],
    problem: (r) => ((num(r.finalTemp) ?? 999) < 75 ? "final temperature below 75°C" : ""),
    caKey: "correctiveAction",
    summary: (r) => [r.initialTemp && `start ${r.initialTemp}°C ${r.startTime || ""}`, r.finalTemp && `end ${r.finalTemp}°C ${r.endTime || ""}`].filter(Boolean).join(" · "),
  },

  defrosting: {
    title: "Defrosting Record", icon: "🧊", type: "pos19_defrosting_record", tab: "defrosting",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["product", "quantity", "startTemp"], label: "product" },
    // no "who" column on this sheet: the phone account fills the footer's Verified by (when empty)
    stampUser: true, footerSign: true,
    blank: { branch: "POS 19", formRef: "FS-HACCP/POS19/DFR/01", section: "Kitchen", entries: [] },
    rowTitle: (r) => r.rawMaterial || "Item",
    // defrosting in the chiller takes a day or two: rows started on earlier days stay open here
    carryDays: 3, overdueDays: 2,
    start: [
      { key: "product", kind: "product", codeKey: "rawMaterialCode", nameKey: "rawMaterial" },
      { key: "quantity", label: "Quantity", kind: "text", optional: true },
      { key: "defrostTemp", label: "Defrost place temp °C (chiller ≤ 5)", kind: "temp", max: 5, optional: true },
      { key: "startTemp", label: "Product start temp °C", kind: "temp" },
      { key: "defStartDate", kind: "today" },
      { key: "defStartTime", kind: "now" },
    ],
    steps: [{
      label: "End of defrosting",
      fields: [
        { key: "endTemp", label: "Product end temp °C (≤ 5)", kind: "temp", max: 5 },
        { key: "defEndDate", kind: "today" },
        { key: "defEndTime", kind: "now" },
      ],
    }],
    problem: (r) => [(num(r.endTemp) ?? -99) > 5 && "end temperature above 5°C", (num(r.defrostTemp) ?? -99) > 5 && "defrost place above 5°C"].filter(Boolean).join(", "),
    caKey: "remarks",
    summary: (r) => [r.startTemp && `start ${r.startTemp}°C ${r.defStartTime || ""}`, r.endTemp && `end ${r.endTemp}°C ${r.defEndDate || ""} ${r.defEndTime || ""}`].filter(Boolean).join(" · "),
  },

  blastFreezer: {
    title: "Blast Freezer / Chiller Log", icon: "🌬️", type: "pos19_blast_freezer_ccp", tab: "blastFreezer",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["product", "batchNo", "quantity", "startTemp"], label: "product" },
    stampUser: "operator",
    blank: { branch: "POS 19", formRef: "TELT/CK/QA/BF/1", entries: [] },
    rowTitle: (r) => r.productName || "Batch",
    suggest: [{ stage: "cooking" }],
    start: [
      { key: "cycleType", label: "Cycle", kind: "choice", options: ["Blast Chill", "Blast Freeze"], initial: "Blast Chill" },
      { key: "product", kind: "product", codeKey: "productCode", nameKey: "productName" },
      { key: "batchNo", label: "Batch (optional)", kind: "text", optional: true },
      { key: "quantity", label: "Quantity", kind: "text", optional: true },
      { key: "startTemp", label: "Start temp °C", kind: "temp" },
      { key: "cabinetTemp", label: "Cabinet temp °C", kind: "temp", optional: true },
      { key: "startTime", kind: "now" },
    ],
    steps: [{
      label: "End of cycle",
      fields: [{ key: "endTemp", label: "End core temp °C", kind: "temp" }, { key: "endTime", kind: "now" }],
    }],
    compute: (r) => {
      const d = diffMinutes(r.startTime, r.endTime);
      const next = { ...r, totalMinutes: d === "" ? "" : d };
      const { ok } = evaluateCCP(next);
      return { ...next, ccpMet: norm(r.endTemp) ? (ok === true ? "Yes" : ok === false ? "No" : "") : "" };
    },
    problem: (r) => (r.ccpMet === "No" ? evaluateCCP(r).reason || "CCP not met" : ""),
    caKey: "correctiveAction",
    summary: (r) => [r.cycleType, r.startTemp && `start ${r.startTemp}°C ${r.startTime || ""}`, r.endTemp && `end ${r.endTemp}°C (${r.totalMinutes} min) · CCP ${r.ccpMet || "—"}`].filter(Boolean).join(" · "),
  },
  glass: {
    title: "Glass Items Condition", icon: "🥛", type: "pos19_glass_items_condition", tab: "glassItemsCondition",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["glassItem", ...GLASS_COLS.map((c) => c.key)], label: "glass item" },
    blank: { branch: "POS 19", formRef: "FS-HACCP/POS19/GLS/03", classification: "Official", section: "Kitchen", entries: [] },
    stampUser: "checkedBy",
    recent: { key: "glassItem", also: ["section"] },
    rowTitle: (r) => r.glassItem || "Glass item",
    start: [
      { key: "glassItem", label: "Glass item", kind: "text" },
      { key: "section", label: "Section / location", kind: "text", optional: true },
      ...GLASS_COLS.map((c) => ({ key: c.key, label: c.label, kind: "choice", options: TICKS })),
    ],
    steps: [],
    problem: (r) => (GLASS_COLS.some((c) => r[c.key] === TICK_BAD) ? "a check is ✗" : ""),
    caKey: "correctiveAction",
    extraSlots: ["checkedBy"],
    summary: (r) => [r.section, GLASS_COLS.every((c) => r[c.key] === TICK_OK) ? "all ✓" : GLASS_COLS.filter((c) => r[c.key] === TICK_BAD).map((c) => `✗ ${c.label}`).join(", "), r.checkedBy && `by ${r.checkedBy}`].filter(Boolean).join(" · "),
  },

  wooden: {
    title: "Wooden Items Condition", icon: "🪵", type: "pos19_wooden_items_condition", tab: "woodenItemsCondition",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["woodenItem", ...WOOD_COLS.map((c) => c.key)], label: "wooden item" },
    blank: { branch: "POS 19", formRef: "FS-HACCP/POS19/WOD/11", classification: "Official", section: "Kitchen", entries: [] },
    stampUser: "checkedBy",
    recent: { key: "woodenItem", also: ["section"] },
    rowTitle: (r) => r.woodenItem || "Wooden item",
    start: [
      { key: "woodenItem", label: "Wooden item", kind: "text" },
      { key: "section", label: "Section / location", kind: "text", optional: true },
      ...WOOD_COLS.map((c) => ({ key: c.key, label: c.label, kind: "choice", options: TICKS })),
    ],
    steps: [],
    problem: (r) => (WOOD_COLS.some((c) => r[c.key] === TICK_BAD) ? "a check is ✗" : ""),
    caKey: "correctiveAction",
    extraSlots: ["checkedBy"],
    summary: (r) => [r.section, WOOD_COLS.every((c) => r[c.key] === TICK_OK) ? "all ✓" : WOOD_COLS.filter((c) => r[c.key] === TICK_BAD).map((c) => `✗ ${c.label}`).join(", "), r.checkedBy && `by ${r.checkedBy}`].filter(Boolean).join(" · "),
  },

  calibration: {
    title: "Thermometer Calibration", icon: "🌡️", type: "pos19_calibration_log", tab: "calibration",
    // "＋ Add another": these fields per entry, the rest shared with the first card
    perItem: { keys: ["thermometerId", "thermometerType", "reading"], label: "thermometer" },
    blank: { branch: "POS 19", formRef: "FS-HACCP/POS19/CAL/01", entries: [] },
    stampUser: "calibratedBy",
    recent: { key: "thermometerId", also: ["thermometerType", "testMethod"] },
    rowTitle: (r) => r.thermometerId || "Thermometer",
    start: [
      { key: "thermometerId", label: "Thermometer ID / serial", kind: "text" },
      { key: "thermometerType", label: "Type", kind: "choice", options: THERMO_TYPES },
      { key: "testMethod", label: "Test method", kind: "choice", keep: true, initial: "Ice bath", options: TEST_METHODS },
      { key: "referenceTemp", label: "Reference °C", kind: "temp", show: (v) => v.testMethod === "Reference thermometer" },
      { key: "reading", label: "Thermometer reading °C (pass = within ±1°C)", kind: "temp" },
      { key: "nextDueDate", label: "Next check due", kind: "date", optional: true, initial: () => addDays(todayDubai(), 7) },
    ],
    steps: [],
    compute: (r) => {
      const referenceTemp = r.testMethod === "Ice bath" ? "0" : r.testMethod === "Boiling water" ? "100" : r.referenceTemp;
      return { ...r, referenceTemp, status: autoStatus(r.reading, referenceTemp) };
    },
    problem: (r) => (r.status === "Fail" ? `reading ${r.reading}°C is more than 1°C from ${r.referenceTemp}°C` : ""),
    caKey: "correctiveAction",
    extraSlots: ["status", "calibratedBy"],
    summary: (r) => [r.thermometerType, r.reading !== "" && r.reading != null && `${r.reading}°C vs ${r.referenceTemp}°C`, r.status, r.calibratedBy && `by ${r.calibratedBy}`].filter(Boolean).join(" · "),
  },

  equipment: {
    title: "Equipment Inspection & Sanitizing", icon: "🔪", type: "pos19_equipment_inspection", tab: "equipmentInspection",
    blank: { branch: "POS 19", formRef: "FS-HACCP/KTCH/EQP/02", classification: "Official", section: "Kitchen", slots: EQUIP_SLOTS.map((s) => s.key), entries: [] },
    // one fixed list of equipment × time slots: the phone ticks one slot for every item
    grid: { nameKey: "equipment", names: DEFAULT_EQUIP, slots: EQUIP_SLOTS, byKey: "checkedByRow" },
    rowTitle: (r) => r.equipment || "Equipment",
    start: [],
    steps: [],
    problem: (r) => (EQUIP_SLOTS.some((s) => r[s.key] === TICK_BAD) ? "a check is ✗" : ""),
    caKey: "correctiveAction",
    extraSlots: [...EQUIP_SLOTS.map((s) => s.key), "equipment", "checkedByRow"],
    summary: () => "",
  },
};

/** Keys the phone writes on a row — the desk merge takes these from the server. */
export function quickSlots(key) {
  const f = QUICK_FORMS[key];
  if (!f) return [];
  const keys = [...f.start, ...f.steps.flatMap((s) => s.fields)].flatMap((x) => (isPair(x) ? [x.codeKey, x.nameKey] : [x.key]));
  // who saved the row (enteredBy / enteredByNo / the who column) is kept by mergeEntries for every sheet
  return [...new Set([...keys, f.caKey, ...(f.extraSlots || [])])];
}

/* ═══════════════════════════════════════════════════════════════ engine */

/** product = catalog only (name locked); item = catalog or free text. */
const isPair = (f) => f.kind === "product" || f.kind === "item";
/** A field with show(values) is only asked when it returns true. */
const shown = (f, v) => !f.show || f.show(v || {});
const optKey = (o) => (typeof o === "object" ? o.value : o);

const stepDone = (row, step) => step.fields
  .filter((f) => !f.optional && f.kind !== "now" && f.kind !== "today" && shown(f, row))
  .every((f) => norm(isPair(f) ? row[f.nameKey] : row[f.key]));
const nextStep = (spec, row) => spec.steps.findIndex((s) => !stepDone(row, s));

function valuesFor(fields) {
  const v = {};
  fields.forEach((f) => {
    const init = typeof f.initial === "function" ? f.initial() : f.initial;
    if (isPair(f)) { v[f.codeKey] = ""; v[f.nameKey] = ""; } else if (f.kind === "photos") v[f.key] = [];
    else if (!(f.key in v) || init) v[f.key] = init || "";
  });
  return v;
}

/** Fill "now"/"today" fields, run compute. */
function finish(spec, row, fields) {
  const r = { ...row };
  fields.forEach((f) => {
    if (f.kind === "now") r[f.key] = nowTime12();
    if (f.kind === "today") r[f.key] = todayDubai();
  });
  return spec.compute ? spec.compute(r) : r;
}

/** "" when the step can be saved, else what is missing. */
function missing(fields, v, ar = false) {
  const T = (en, a) => (ar ? a : en);
  for (const f of fields) {
    if (f.optional || f.kind === "now" || f.kind === "today" || !shown(f, v)) continue;
    if (isPair(f)) { if (!norm(v[f.nameKey])) return f.kind === "item" ? T("Type or pick the item", "اكتب أو اختر الصنف") : T("Pick the product (code or name)", "اختر المنتج (الكود أو الاسم)"); continue; }
    const label = fieldLabel(f, ar) || f.key;
    if (!norm(v[f.key])) return T(`${label}: required`, `${label}: مطلوب`);
    if (f.kind === "temp" && num(v[f.key]) == null) return T(`${label}: type a number`, `${label}: اكتب رقماً`);
  }
  return "";
}

/** A field's / option's label in the screen's language. */
const fieldLabel = (f, ar) => (ar && f.labelAr ? f.labelAr : tq(f.label, ar));
const optText = (o, ar) => (typeof o === "object" ? (ar && o.labelAr ? o.labelAr : tq(o.label, ar)) : tq(o, ar));

/** Row sheets add / complete one row; grid sheets (fixed list × time slots) tick one slot for every item. */
export function QuickFormScreen({ formKey }) {
  return QUICK_FORMS[formKey]?.grid ? <GridFormScreen formKey={formKey} /> : <RowFormScreen formKey={formKey} />;
}

function RowFormScreen({ formKey }) {
  const spec = QUICK_FORMS[formKey];
  const date = todayDubai();
  const [state, setState] = useState({ loading: true, entries: [], error: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [draft, setDraft] = useState(() => valuesFor(spec.start));
  // more entries saved together with the first card (same sanitizer / strip / customer …)
  const [extras, setExtras] = useState([]);
  const itemFields = spec.perItem ? spec.start.filter((f) => spec.perItem.keys.includes(f.key)) : [];
  const [stepVals, setStepVals] = useState({}); // rowId → values of its next step
  const chain = useChainSuggestions(spec.suggest || [], date);
  const signer = usePhoneSigner();
  const L = useQuickLang();
  const title = L.tq(spec.title);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const row = await readDayFresh(spec.type, date);
      // earlier days (carryDays): only their rows that are still open matter here
      const days = Array.from({ length: spec.carryDays || 0 }, (_, n) => addDays(date, -(n + 1)));
      const earlier = await Promise.all(days.map((d) => readDayFresh(spec.type, d)
        .then((r) => ({ date: d, entries: Array.isArray(r?.payload?.entries) ? r.payload.entries : [] }))
        .catch(() => ({ date: d, entries: [] }))));
      setState({ loading: false, entries: Array.isArray(row?.payload?.entries) ? row.payload.entries : [], earlier, error: "" });
    } catch (e) {
      setState({ loading: false, entries: [], earlier: [], error: String(e?.message || e) });
    }
  }, [spec.type, spec.carryDays, date]);
  useEffect(() => { load(); }, [load]);

  // names from the last saved sheet (glass / wooden items, thermometers) — one tap instead of typing
  const [recent, setRecent] = useState([]);
  useEffect(() => {
    if (!spec.recent) return undefined;
    let alive = true;
    loadLastRows(spec.type, date, [spec.recent.key, ...(spec.recent.also || [])])
      .then((r) => { if (alive) setRecent(r?.rows || []); })
      .catch((err) => { console.warn("Pos19QuickForms.jsx: ignored error", err); });
    return () => { alive = false; };
  }, [spec.type, spec.recent, date]);

  const save = async (label, mutate, day = date) => {
    const who = signer.error();
    if (who) { setMsg(who); return false; }
    setBusy(label); setMsg("");
    // sheets without a "who" column: the account signs the footer's Verified by (desk value wins)
    const signed = spec.footerSign
      ? (p) => { const n = mutate(p); return norm(n.verifiedBy) ? n : { ...n, verifiedBy: signer.label }; }
      : mutate;
    try {
      const r = await applyToDay({ type: spec.type, reportDate: day, blank: spec.blank, mutate: signed, label: `Al Warqa Kitchen ${spec.title} ${day} (phone)` });
      setMsg(r.queued ? r.message : day === date
        ? L.T(`✅ Saved to today's ${spec.title}`, `✅ انحفظ في ${title} لليوم`)
        : L.T(`✅ Saved to the ${spec.title} of ${day} (the day it started)`, `✅ انحفظ في ${title} تاريخ ${day} (يوم البداية)`));
      await load();
      return true;
    } catch (e) {
      setMsg("❌ " + (e?.message || e));
      return false;
    } finally { setBusy(""); }
  };

  /** One save = the first card + every "＋ Add another" card → one row each. */
  const addRow = () => {
    const many = extras.length > 0;
    const word = L.tq(spec.perItem?.label || "entry");
    const miss = missing(spec.start, draft, L.ar);
    if (miss) { setMsg(`⚠️ ${many ? `${word} 1: ` : ""}${miss}`); return; }
    for (let i = 0; i < extras.length; i += 1) {
      const m = missing(itemFields, extras[i], L.ar);
      if (m) { setMsg(`⚠️ ${word} ${i + 2}: ${m}`); return; }
    }
    const whoErr = signer.error();
    if (whoErr) { setMsg(whoErr); return; }
    // name = the signed-in account, + the employee number typed on the phone
    const stamp = signer.stamp(typeof spec.stampUser === "string" ? spec.stampUser : null);
    const first = finish(spec, { ...draft, _rowId: newRowId(), _src: "qr", ...stamp }, spec.start);
    const prob = spec.problem?.(first);
    if (prob && !norm(draft[spec.caKey])) { setMsg(`⚠️ ${many ? `${word} 1: ` : ""}${L.tqProblem(prob)} — ${L.T("write the corrective action", "اكتب الإجراء التصحيحي")}`); return; }
    const rows = [first];
    for (let i = 0; i < extras.length; i += 1) {
      const x = extras[i];
      const row = finish(spec, { ...draft, ...x, _rowId: newRowId(), _src: "qr", ...stamp }, spec.start);
      const p = spec.problem?.(row);
      // a problem coming from the shared fields uses the first card's corrective action
      row[spec.caKey] = norm(x[spec.caKey]) || (p ? norm(draft[spec.caKey]) : "");
      if (p && !norm(row[spec.caKey])) { setMsg(`⚠️ ${word} ${i + 2}: ${L.tqProblem(p)} — ${L.T("write the corrective action", "اكتب الإجراء التصحيحي")}`); return; }
      rows.push(row);
    }
    save("new", (p) => ({ ...p, entries: [...(p.entries || []), ...rows] })).then((ok) => {
      if (!ok) return;
      setDraft(valuesFor(spec.start));
      setExtras([]);
    });
  };

  const saveStep = (row, step, day = date) => {
    const id = row._rowId;
    const v = { ...valuesFor(step.fields), ...(stepVals[id] || {}) };
    const miss = missing(step.fields, v, L.ar);
    if (miss) { setMsg("⚠️ " + miss); return; }
    const preview = finish(spec, { ...row, ...v }, step.fields);
    const prob = spec.problem?.(preview);
    const ca = norm(v[spec.caKey]);
    if (prob && !ca && !norm(row[spec.caKey])) { setMsg(`⚠️ ${L.tqProblem(prob)} — ${L.T("write the corrective action", "اكتب الإجراء التصحيحي")}`); return; }
    save(id, (p) => ({
      ...p,
      entries: (p.entries || []).map((e) => {
        if (e._rowId !== id) return e;
        const merged = finish(spec, { ...e, ...v, [spec.caKey]: [norm(e[spec.caKey]), ca].filter(Boolean).join(" · ") }, step.fields);
        return merged;
      }),
    }), day).then((ok) => ok && setStepVals((s) => ({ ...s, [id]: {} })));
  };

  const rows = state.entries.map((r, i) => ({ r, i })).filter(({ r }) => r._rowId); // rows the phone can address
  const open = rows.filter(({ r }) => spec.steps.length && nextStep(spec, r) >= 0);
  // still open from earlier days — finished here, saved on the day they started
  const openEarlier = spec.steps.length ? (state.earlier || []).flatMap((d) => d.entries
    .map((r, i) => ({ r, i, day: d.date }))
    .filter(({ r }) => r._rowId && nextStep(spec, r) >= 0)) : [];
  const ageDays = (day) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 86400000);
  const closed = state.entries.filter((r) => !open.some(({ r: o }) => o === r) && Object.values(r).some((x) => norm(typeof x === "object" ? "" : x)));
  const draftProblem = spec.problem?.(finish(spec, draft, []));

  return (
    <Page title={`${spec.icon} ${title}`} subtitle={`${L.T(BRANCH_LABEL, "مطبخ الورقاء")} · ${date}`} sheet={`/monitor/pos19?tab=${spec.tab}`} L={L}>
      <SignerBar signer={signer} />
      {msg && <Note tone={/❌|⚠️/.test(msg) ? "bad" : "ok"}>{msg}</Note>}
      {state.error && <Note tone="bad">{L.T("Could not load today's sheet:", "تعذر تحميل سجل اليوم:")} {state.error}</Note>}
      {state.loading && <Note>{L.T("Loading…", "جارٍ التحميل…")}</Note>}

      {openEarlier.length > 0 && (
        <div style={{ fontWeight: 900, color: "#b45309", margin: "4px 2px 6px" }}>
          {L.T(`⏳ Still open from earlier days (${openEarlier.length})`, `⏳ مفتوح من أيام سابقة (${openEarlier.length})`)}
        </div>
      )}
      {[...openEarlier, ...open].map(({ r, i, day }) => {
        const k = nextStep(spec, r);
        const age = day ? ageDays(day) : 0;
        const overdue = day && spec.overdueDays && age >= spec.overdueDays;
        const step = spec.steps[k];
        const v = { ...valuesFor(step.fields), ...(stepVals[r._rowId] || {}) };
        const prob = spec.problem?.(finish(spec, { ...r, ...v }, []));
        return (
          <Card key={`${day || date}-${r._rowId}`} accent={overdue ? "#dc2626" : "#f59e0b"}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <b style={{ color: "#0b1f4d" }}>{spec.rowTitle(r, i)}</b>
              <span style={{ fontSize: 11, fontWeight: 900, color: "#b45309" }}>⏳ {L.tq(step.label)}</span>
            </div>
            {day && (
              <div style={{ fontSize: 12, fontWeight: 800, color: overdue ? "#b91c1c" : "#b45309", marginTop: 2 }}>
                {L.T(`📅 Started ${day} · ${age === 1 ? "1 day" : `${age} days`} ago`, `📅 بلّش ${day} · صار له ${age === 1 ? "يوم" : age === 2 ? "يومين" : `${age} أيام`}`)}
                {overdue ? L.T(" — check it", " — راجِعه") : ""}
              </div>
            )}
            <div style={{ fontSize: 12, color: "#64748b", margin: "2px 0 8px" }}>{spec.summary(r)}</div>
            <Fields L={L} fields={step.fields} values={v} onChange={(patch) => setStepVals((s) => ({ ...s, [r._rowId]: { ...v, ...patch } }))} />
            {prob && (
              <TextBox label={`${L.T("Corrective action", "الإجراء التصحيحي")} — ${L.tqProblem(prob)}`} value={v[spec.caKey] || ""} bad onChange={(t) => setStepVals((s) => ({ ...s, [r._rowId]: { ...v, [spec.caKey]: t } }))} />
            )}
            <button type="button" disabled={!!busy} onClick={() => saveStep(r, step, day || date)} style={{ ...BTN("#16a34a"), width: "100%", marginTop: 8 }}>
              {busy === r._rowId ? "⏳" : `💾 ${L.T("Save", "حفظ")} ${L.tq(step.label)}`}
            </button>
          </Card>
        );
      })}

      <Card accent="#2563eb">
        <b style={{ color: "#0b1f4d" }}>{L.T("＋ New entry", "＋ إدخال جديد")}</b>
        {spec.suggest && chain.items.length > 0 && (
          <div style={{ margin: "8px 0" }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#64748b", marginBottom: 4 }}>{L.T("💡 From earlier sheets", "💡 من السجلات السابقة")}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {chain.items.map((s, n) => {
                const pf = spec.start.find((f) => f.kind === "product");
                return (
                  <button key={`${s.code}-${s.name}-${n}`} type="button" style={CHIP}
                    onClick={() => setDraft((d) => ({ ...d, [pf.codeKey]: s.code, [pf.nameKey]: s.name, ...(s.batch && "batchNo" in d ? { batchNo: s.batch } : {}) }))}>
                    ＋ {s.name}{s.batch ? ` · ${s.batch}` : ""}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {spec.recent && (() => {
          const k = spec.recent.key;
          const done = new Set(state.entries.map((e) => norm(e[k]).toLowerCase()));
          const left = recent.filter((r) => norm(r[k]) && !done.has(norm(r[k]).toLowerCase()));
          if (!left.length) return null;
          return (
            <div style={{ margin: "8px 0" }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#64748b", marginBottom: 4 }}>{L.T("💡 Not checked yet today (from the last sheet)", "💡 لم يُفحص اليوم بعد (من آخر سجل)")}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {left.map((r, n) => (
                  <button key={`${r[k]}-${n}`} type="button" style={{ ...CHIP, ...(norm(draft[k]) === norm(r[k]) ? { background: "#1d4ed8", color: "#fff" } : {}) }}
                    onClick={() => setDraft((d) => ({ ...d, ...Object.fromEntries(Object.entries(r).filter(([, v]) => norm(v))) }))}>
                    ＋ {r[k]}
                  </button>
                ))}
              </div>
            </div>
          );
        })()}
        <div style={{ marginTop: 8 }}>
          <Fields L={L} fields={spec.start} values={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
        </div>
        {draftProblem && (
          <TextBox label={`${L.T("Corrective action", "الإجراء التصحيحي")} — ${L.tqProblem(draftProblem)}`} value={draft[spec.caKey] || ""} bad onChange={(t) => setDraft((d) => ({ ...d, [spec.caKey]: t }))} />
        )}
        {extras.map((x, i) => {
          const prob = spec.problem?.(finish(spec, { ...draft, ...x }, []));
          const word = L.tq(spec.perItem.label);
          return (
            <div key={i} style={{ marginTop: 10, padding: 10, borderRadius: 12, border: "1px dashed #93c5fd", background: "#f8fbff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <b style={{ color: "#0b1f4d" }}>{L.ar ? word : word.charAt(0).toUpperCase() + word.slice(1)} {i + 2}</b>
                <button type="button" onClick={() => setExtras((list) => list.filter((_, n) => n !== i))} title={L.T("Remove", "حذف")}
                  style={{ width: 34, height: 34, borderRadius: 999, border: "1px solid #fecaca", background: "#fff", color: "#dc2626", fontWeight: 900, cursor: "pointer" }}>✕</button>
              </div>
              <Fields L={L} fields={itemFields} values={x} onChange={(patch) => setExtras((list) => list.map((v, n) => (n === i ? { ...v, ...patch } : v)))} />
              {prob && prob !== draftProblem && (
                <TextBox label={`${L.T("Corrective action", "الإجراء التصحيحي")} — ${L.tqProblem(prob)}`} value={x[spec.caKey] || ""} bad onChange={(t) => setExtras((list) => list.map((v, n) => (n === i ? { ...v, [spec.caKey]: t } : v)))} />
              )}
            </div>
          );
        })}
        {spec.perItem && (
          <button type="button" onClick={() => setExtras((list) => [...list, valuesFor(itemFields)])}
            style={{ width: "100%", marginTop: 10, padding: "11px 12px", borderRadius: 10, border: "1.5px dashed #2563eb", background: "#fff", color: "#1d4ed8", fontWeight: 900, fontSize: 15, cursor: "pointer" }}>
            {L.T(`＋ Add another ${spec.perItem.label}`, `＋ إضافة ${L.tq(spec.perItem.label)} آخر`)}
          </button>
        )}
        <button type="button" disabled={!!busy} onClick={addRow} style={{ ...BTN("#2563eb"), width: "100%", marginTop: 8 }}>
          {busy === "new" ? "⏳" : extras.length ? L.T(`💾 Save all (${extras.length + 1})`, `💾 حفظ الكل (${extras.length + 1})`) : L.T("💾 Save", "💾 حفظ")}
        </button>
        {spec.start.some((f) => f.kind === "now") && <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>{L.T("The time is stamped when you save.", "الوقت بينسجل تلقائياً عند الحفظ.")}</div>}
      </Card>

      {closed.length > 0 && (
        <Card>
          <b style={{ color: "#0b1f4d" }}>{L.T("Done today", "المنجز اليوم")} ({closed.length})</b>
          {closed.slice().reverse().map((r, n) => {
            const prob = spec.problem?.(r);
            return (
              <div key={r._rowId || n} style={{ padding: "6px 0", borderTop: "1px solid #f1f5f9" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
                  <b>{spec.rowTitle(r, state.entries.indexOf(r))}</b>
                  <span style={{ fontWeight: 900, fontSize: 11, color: prob ? "#b91c1c" : "#15803d" }}>{prob ? L.T("✗ out of limit", "✗ خارج الحد") : "✓"}</span>
                </div>
                <div style={{ fontSize: 11, color: "#64748b" }}>{spec.summary(r)}</div>
                <RowPhotoThumbs photos={r.photos} />
              </div>
            );
          })}
        </Card>
      )}
    </Page>
  );
}

/* ═══════════════════════════════════════════════════════════════ grid */

/** Dubai hour (0-23). */
const dubaiHour = () => {
  try { return Number(new Date().toLocaleString("en-GB", { timeZone: "Asia/Dubai", hour: "2-digit", hour12: false })) % 24; }
  catch { return new Date().getHours(); }
};
/** First hour of a slot label such as "8-9 AM" / "12-1 AM" (24h). */
export function slotStartHour(label) {
  const m = String(label || "").match(/^(\d{1,2})\s*-\s*\d{1,2}\s*(AM|PM)$/i);
  if (!m) return null;
  let h = Number(m[1]) % 12;
  const pm = m[2].toUpperCase() === "PM";
  // "12-1 AM" starts at midnight; "12-1 PM" at noon
  if (pm) h += 12;
  return h;
}
/** The slot running now = the latest one that has started (wraps past midnight). */
export function currentSlot(slots, hour = dubaiHour()) {
  const list = slots.map((s) => ({ s, h: slotStartHour(s.label) })).filter((x) => x.h != null);
  if (!list.length) return slots[0]?.key || "";
  const started = list.filter((x) => x.h <= hour).sort((a, b) => b.h - a.h);
  return (started[0] || list.slice().sort((a, b) => b.h - a.h)[0]).s.key;
}

/**
 * Phone screen for a fixed list × time slots (Equipment Inspection):
 * pick the slot (the current one is chosen), tap ✓ / ✗ for every item, save.
 * A day with no record yet starts from the default list.
 */
function GridFormScreen({ formKey }) {
  const spec = QUICK_FORMS[formKey];
  const g = spec.grid;
  const date = todayDubai();
  const [state, setState] = useState({ loading: true, entries: [], error: "" });
  const [slot, setSlot] = useState(() => currentSlot(g.slots));
  const [ticks, setTicks] = useState({}); // name → √ / ✗ for the chosen slot
  const [cas, setCas] = useState({});     // name → corrective action
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const signer = usePhoneSigner();
  const L = useQuickLang();
  const title = L.tq(spec.title);

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const row = await readDayFresh(spec.type, date);
      setState({ loading: false, entries: Array.isArray(row?.payload?.entries) ? row.payload.entries : [], error: "" });
    } catch (e) {
      setState({ loading: false, entries: [], error: String(e?.message || e) });
    }
  }, [spec.type, date]);
  useEffect(() => { load(); }, [load]);

  const names = (state.entries.length ? state.entries.map((e) => norm(e[g.nameKey])) : g.names).filter(Boolean);
  // what is already saved for this slot shows as the starting ticks
  useEffect(() => {
    const t = {};
    state.entries.forEach((e) => { const n = norm(e[g.nameKey]); if (n && e[slot]) t[n] = e[slot]; });
    setTicks(t);
    setCas({});
  }, [state.entries, slot, g.nameKey]);

  const slotOf = (s) => (L.ar && s.labelAr ? s.labelAr : s.label);
  const slotLabel = slotOf(g.slots.find((s) => s.key === slot) || { label: slot });
  const enSlotLabel = g.slots.find((s) => s.key === slot)?.label || slot; // saved in the corrective action
  const bad = names.filter((n) => ticks[n] === TICK_BAD);
  const missingCa = bad.filter((n) => !norm(cas[n]) && !norm(state.entries.find((e) => norm(e[g.nameKey]) === n)?.[spec.caKey]));
  const filled = names.filter((n) => ticks[n]).length;

  const save = async () => {
    if (!filled) { setMsg(L.T("⚠️ Tick at least one item", "⚠️ علّم صنفاً واحداً على الأقل")); return; }
    if (missingCa.length) { setMsg(`⚠️ ${missingCa[0]}: ✗ — ${L.T("write the corrective action", "اكتب الإجراء التصحيحي")}`); return; }
    const whoErr = signer.error();
    if (whoErr) { setMsg(whoErr); return; }
    setBusy(true); setMsg("");
    const who = signer.label;
    const signed = signer.stamp(null);
    try {
      const r = await applyToDay({
        type: spec.type, reportDate: date, blank: spec.blank, label: `Al Warqa Kitchen ${spec.title} ${date} (phone)`,
        mutate: (p) => {
          const base = Array.isArray(p.entries) && p.entries.length
            ? p.entries
            : g.names.map((n) => ({ [g.nameKey]: n, _src: "qr" }));
          const entries = base.map((e) => {
            const n = norm(e[g.nameKey]);
            const row = e._rowId ? { ...e } : { ...e, _rowId: newRowId() };
            if (!ticks[n]) return row;
            row[slot] = ticks[n];
            const ca = norm(cas[n]);
            if (ca) row[spec.caKey] = [norm(row[spec.caKey]), `${enSlotLabel}: ${ca}`].filter(Boolean).join(" · ");
            if (g.byKey && who) row[g.byKey] = who;
            Object.assign(row, signed);
            return row;
          });
          return { ...p, entries };
        },
      });
      setMsg(r.queued ? r.message : L.T(`✅ ${slotLabel} saved to today's ${spec.title}`, `✅ انحفظت فترة ${slotLabel} في ${title} لليوم`));
      await load();
    } catch (e) {
      setMsg("❌ " + (e?.message || e));
    } finally { setBusy(false); }
  };

  return (
    <Page title={`${spec.icon} ${title}`} subtitle={`${L.T(BRANCH_LABEL, "مطبخ الورقاء")} · ${date}`} sheet={`/monitor/pos19?tab=${spec.tab}`} L={L}>
      <SignerBar signer={signer} />
      {msg && <Note tone={/❌|⚠️/.test(msg) ? "bad" : "ok"}>{msg}</Note>}
      {state.error && <Note tone="bad">{L.T("Could not load today's sheet:", "تعذر تحميل سجل اليوم:")} {state.error}</Note>}
      {state.loading && <Note>{L.T("Loading…", "جارٍ التحميل…")}</Note>}

      <Card accent="#2563eb">
        <Label>{L.T("Time slot", "الفترة")}</Label>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {g.slots.map((s) => {
            const on = s.key === slot;
            const doneCount = state.entries.filter((e) => e[s.key]).length;
            return (
              <button key={s.key} type="button" onClick={() => setSlot(s.key)} style={{
                flex: "1 1 0", minWidth: 80, padding: "10px 6px", borderRadius: 10, fontWeight: 900, cursor: "pointer",
                border: `1px solid ${on ? "#1d4ed8" : "#cbd5e1"}`, background: on ? "#1d4ed8" : "#fff", color: on ? "#fff" : "#334155",
              }}>
                {slotOf(s)}{doneCount ? <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.85 }}>✓ {doneCount}</div> : null}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => setTicks(Object.fromEntries(names.map((n) => [n, ticks[n] === TICK_BAD ? TICK_BAD : TICK_OK])))}
          style={{ ...BTN("#16a34a"), width: "100%", marginTop: 10 }}>{L.T("✓ All OK", "✓ الكل سليم")}</button>
      </Card>

      {names.map((n) => {
        const v = ticks[n] || "";
        return (
          <Card key={n} accent={v === TICK_BAD ? "#dc2626" : v ? "#16a34a" : undefined}>
            <div style={{ fontWeight: 900, color: "#0b1f4d", marginBottom: 8 }}>{n}</div>
            <div style={{ display: "flex", gap: 6 }}>
              {TICKS.map((o) => {
                const on = v === o.value;
                return (
                  <button key={o.value} type="button" onClick={() => setTicks((t) => ({ ...t, [n]: on ? "" : o.value }))} style={{
                    flex: "1 1 0", padding: "12px 8px", borderRadius: 10, fontWeight: 900, cursor: "pointer",
                    border: `1px solid ${on ? (o.bad ? "#dc2626" : "#16a34a") : "#cbd5e1"}`,
                    background: on ? (o.bad ? "#dc2626" : "#16a34a") : "#fff", color: on ? "#fff" : "#334155",
                  }}>{L.tq(o.label)}</button>
                );
              })}
            </div>
            {v === TICK_BAD && (
              <TextBox label={L.T("Corrective action", "الإجراء التصحيحي")} bad={!norm(cas[n])} value={cas[n] || ""} onChange={(t) => setCas((c) => ({ ...c, [n]: t }))} />
            )}
          </Card>
        );
      })}

      <button type="button" disabled={busy} onClick={save} style={{ ...BTN("#2563eb"), width: "100%" }}>
        {busy ? "⏳" : `💾 ${L.T("Save", "حفظ")} ${slotLabel} (${filled}/${names.length})`}
      </button>
    </Page>
  );
}

/* ═══════════════════════════════════════════════════════════════ inputs */

function Fields({ fields, values, onChange, L = { ar: false } }) {
  const ar = !!L.ar;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {fields.map((f, n) => {
        if (f.kind === "now" || f.kind === "today" || !shown(f, values)) return null;
        if (f.kind === "photos") {
          return <RowPhotosInput key={`${f.key}-${n}`} ar={ar} value={values[f.key]} onChange={(urls) => onChange({ [f.key]: urls })} />;
        }
        if (f.kind === "item") {
          return (
            <div key={`${f.key}-${n}`}>
              <Label>{f.label ? fieldLabel(f, ar) : ar ? "الصنف" : "Item"}</Label>
              <FoodItemInput value={values[f.nameKey] || ""} code={values[f.codeKey] || ""} style={INPUT}
                onChange={(name, code) => onChange({ [f.nameKey]: name, [f.codeKey]: code })} />
            </div>
          );
        }
        if (f.kind === "product") {
          return (
            <div key={f.key}>
              <Label>{ar ? "المنتج (الكود أو الاسم)" : "Product (code or name)"}</Label>
              <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 6 }}>
                <ProductCodeInput code={values[f.codeKey] || ""} name={values[f.nameKey] || ""} onChange={({ code, name }) => onChange({ [f.codeKey]: code, [f.nameKey]: name })} style={INPUT} />
                <LockedName name={values[f.nameKey] || ""} style={{ padding: "10px 8px" }} />
              </div>
            </div>
          );
        }
        if (f.kind === "choice") {
          return (
            <div key={`${f.key}-${n}`}>
              <Label>{fieldLabel(f, ar)}</Label>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {f.options.map((o) => {
                  const val = optKey(o);
                  const on = values[f.key] === val;
                  const bad = val === "No" || (typeof o === "object" && o.bad);
                  return (
                    <button key={val} type="button" onClick={() => onChange({ [f.key]: on && !f.keep ? "" : val })} style={{
                      flex: "1 1 0", minWidth: 70, padding: "10px 8px", borderRadius: 10, fontWeight: 900, cursor: "pointer",
                      border: `1px solid ${on ? (bad ? "#dc2626" : "#16a34a") : "#cbd5e1"}`,
                      background: on ? (bad ? "#dc2626" : "#16a34a") : "#fff", color: on ? "#fff" : "#334155",
                    }}>{optText(o, ar)}</button>
                  );
                })}
              </div>
            </div>
          );
        }
        if (f.kind === "strip") {
          return (
            <div key={`${f.key}-${n}`}>
              <Label>{fieldLabel(f, ar)}</Label>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {(f.strips || OIL_STRIPS).map((s) => {
                  const on = String(values[f.key]) === s.value;
                  return (
                    <button key={s.value} type="button" onClick={() => onChange({ [f.key]: on ? "" : s.value })} title={s.band ? OIL_BANDS[s.band].label : `${s.value} ppm`} style={{
                      width: 52, height: 46, borderRadius: 10, background: s.color || "#e2e8f0", color: s.ink || (s.color ? "#fff" : "#0b1f4d"), fontWeight: 900, cursor: "pointer",
                      border: on ? "3px solid #0b1f4d" : "2px solid transparent", boxShadow: on ? "0 0 0 2px #fff inset" : "none",
                    }}>{s.value}</button>
                  );
                })}
              </div>
            </div>
          );
        }
        if (f.kind === "date") {
          return (
            <div key={`${f.key}-${n}`}>
              <Label>{fieldLabel(f, ar)}</Label>
              <input type="date" value={values[f.key] || ""} onChange={(e) => onChange({ [f.key]: e.target.value })} style={INPUT} />
            </div>
          );
        }
        if (f.kind === "temp") {
          const n = num(values[f.key]);
          const bad = n != null && ((f.max != null && n > f.max) || (f.min != null && n < f.min));
          return (
            <div key={f.key}>
              <Label>{fieldLabel(f, ar)}</Label>
              <input type="number" inputMode="decimal" step="0.1" placeholder={f.unit || "°C"} value={values[f.key] || ""}
                onChange={(e) => onChange({ [f.key]: e.target.value })}
                style={{ ...INPUT, fontSize: 22, fontWeight: 900, textAlign: "center", borderColor: bad ? "#ef4444" : "#c7d2fe", background: bad ? "#fef2f2" : "#fff" }} />
            </div>
          );
        }
        return <TextBox key={f.key} label={fieldLabel(f, ar)} value={values[f.key] || ""} onChange={(t) => onChange({ [f.key]: t })} />;
      })}
    </div>
  );
}

function TextBox({ label, value, onChange, bad }) {
  return (
    <div style={{ marginTop: 8 }}>
      <Label bad={bad}>{label}</Label>
      <input value={value} onChange={(e) => onChange(e.target.value)} style={{ ...INPUT, borderColor: bad ? "#ef4444" : "#c7d2fe" }} />
    </div>
  );
}
const Label = ({ children, bad }) => <div style={{ fontSize: 12, fontWeight: 800, color: bad ? "#b91c1c" : "#475569", marginBottom: 4 }}>{children}</div>;

/* ═══════════════════════════════════════════════════════════════ chrome */

function Page({ title, subtitle, sheet, children, L = { ar: false, dir: "ltr" } }) {
  return (
    <div dir={L.dir} style={{ minHeight: "100vh", background: "#f0f7ff", padding: "16px 12px 40px" }}>
      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: 20, color: "#0b1f4d" }}>{title}</div>
            <div style={{ fontSize: 12, color: "#475569", fontWeight: 700 }}>{subtitle}</div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <Link to={sheet} style={{ ...CHIP, textDecoration: "none" }}>{L.ar ? "السجل" : "Sheet"}</Link>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
function Card({ children, accent }) {
  return (
    <div style={{ background: "#fff", border: "1px solid #dbe3f4", borderInlineStart: accent ? `4px solid ${accent}` : undefined, borderRadius: 14, padding: 14, marginBottom: 10, boxShadow: "0 2px 10px rgba(15,23,42,.05)" }}>
      {children}
    </div>
  );
}
function Note({ tone, children }) {
  const c = tone === "bad" ? ["#fef2f2", "#b91c1c", "#fecaca"] : tone === "ok" ? ["#f0fdf4", "#15803d", "#bbf7d0"] : ["#eff6ff", "#1e3a8a", "#bfdbfe"];
  return <div style={{ background: c[0], color: c[1], border: `1px solid ${c[2]}`, borderRadius: 10, padding: "8px 12px", fontSize: 13, fontWeight: 700, marginBottom: 10 }}>{children}</div>;
}

const INPUT = { width: "100%", boxSizing: "border-box", border: "1px solid #c7d2fe", borderRadius: 10, padding: "10px 12px", fontSize: 16, background: "#fff" };
const BTN = (bg) => ({ background: bg, color: "#fff", border: "none", borderRadius: 10, padding: "12px 16px", fontWeight: 900, fontSize: 15, cursor: "pointer" });
const CHIP = { background: "#fff", border: "1px solid #bfdbfe", borderRadius: 999, padding: "6px 12px", fontWeight: 800, fontSize: 13, cursor: "pointer", color: "#0b1f4d" };

export default QuickFormScreen;
