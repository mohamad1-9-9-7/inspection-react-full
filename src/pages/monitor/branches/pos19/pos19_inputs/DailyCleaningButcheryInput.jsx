// src/pages/monitor/branches/pos19/pos19_inputs/DailyCleaningButcheryInput.jsx
// Al Warqa Kitchen — Daily Cleaning Checklist.
//
// Same layout as the other branches' cleaning checklists (POS 10 / 11 / 15):
// numbered sections → lettered items, each item C / NC with Observation,
// Informed To and Remarks & CA — but with every known part of a kitchen
// (hand wash, receiving & dry store, cold units, prep, cooking line, hot
// holding & service, packing, equipment & utensils, dishwashing, waste,
// building). Saved with payload.layout = "sections"; sheets saved before
// (one row per cleaner, ticks per area) still open in the viewer.
import React, { useMemo, useState } from "react";
import { useKitchenLang } from "../_shared/ReportHeader";
import AlMawashiHeader from "../_shared/AlMawashiHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import CncToggle from "../../_shared/CncToggle";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai,
  usePos19CheckedBy, SignOffFooter, Time12Input, nowTime12,
} from "../_shared/pos19EntryKit";
import { notify } from '../../../../../utils/notify';

import { useReportFormRef } from "../../_shared/reportRules";
const TYPE = "pos19_daily_cleaning";
const BRANCH = "POS 19";

/* [English, Arabic] — the screen shows the account's language only. */
export const KITCHEN_CLEANING_SECTIONS = [
  { title: ["HAND WASHING STATION", "محطة غسل اليدين"], items: [
    ["Hand wash sink (clean, hot & cold water)", "مغسلة اليدين (نظيفة، ماء ساخن وبارد)"],
    ["Liquid soap available", "الصابون السائل متوفر"],
    ["Paper towels / tissue available", "المناديل الورقية متوفرة"],
    ["Hand sanitizer available", "معقم اليدين متوفر"],
    ["Hairnets, gloves & face masks available", "أغطية الشعر والقفازات والكمامات متوفرة"],
    ["Pedal waste bin (lidded, lined)", "سلة نفايات بدواسة (مغطاة ومبطنة)"],
  ]},
  { title: ["RECEIVING & DRY STORE", "الاستلام والمخزن الجاف"], items: [
    ["Receiving area floor & door", "أرضية وباب منطقة الاستلام"],
    ["Dry store shelves (clean, off the floor)", "رفوف المخزن الجاف (نظيفة ومرفوعة عن الأرض)"],
    ["Stock arranged FIFO & labelled", "البضاعة مرتبة FIFO ومُعلَّمة"],
    ["Opened packs closed / in containers", "العبوات المفتوحة مغلقة أو في حاويات"],
    ["No signs of pests", "لا توجد آثار حشرات أو قوارض"],
  ]},
  { title: ["COOLERS & FREEZER", "المبردات والفريزر"], items: [
    ["Cooler 1 — inside, shelves & floor", "مبرد 1 — الداخل والرفوف والأرضية"],
    ["Cooler 2 — inside, shelves & floor", "مبرد 2 — الداخل والرفوف والأرضية"],
    ["Cooler 3 — inside, shelves & floor", "مبرد 3 — الداخل والرفوف والأرضية"],
    ["Freezer — inside, shelves, no ice build-up", "الفريزر — الداخل والرفوف وبدون تراكم ثلج"],
    ["Door gaskets & handles", "جوانات الأبواب والمقابض"],
    ["Food covered, labelled, raw below cooked", "الطعام مغطى ومُعلَّم، والنيء تحت المطبوخ"],
  ]},
  { title: ["PREPARATION AREA", "منطقة التحضير"], items: [
    ["Worktop tables", "طاولات العمل"],
    ["Cutting boards (colour-coded)", "ألواح التقطيع (حسب الألوان)"],
    ["Knives & knife rack", "السكاكين وحامل السكاكين"],
    ["Preparation sink", "مغسلة التحضير"],
    ["Vegetable washing sink", "مغسلة غسل الخضار"],
    ["Weighing scale", "الميزان"],
  ]},
  { title: ["COOKING AREA", "منطقة الطبخ"], items: [
    ["Cooking range / burners", "الطباخ / المواقد"],
    ["Grill / griddle", "الشواية / الصاج"],
    ["Oven", "الفرن"],
    ["Fryers (oil filtered, outside clean)", "القلايات (الزيت مُصفّى والخارج نظيف)"],
    ["Kitchen hood & filters", "شفاط المطبخ والفلاتر"],
    ["Walls & floor behind the cooking line", "الجدران والأرضية خلف خط الطبخ"],
  ]},
  { title: ["HOT HOLDING & SERVICE", "الحفظ الساخن والتقديم"], items: [
    ["Bain-marie / hot holding units", "البان ماري / وحدات الحفظ الساخن"],
    ["Pass / service counter", "كاونتر التسليم / التقديم"],
    ["Front & under counters", "أمام وتحت الكاونترات"],
  ]},
  { title: ["PACKING AREA", "منطقة التعبئة"], items: [
    ["Packing table", "طاولة التعبئة"],
    ["Packaging stored clean & covered", "مواد التغليف مخزنة نظيفة ومغطاة"],
    ["Label printer / labelling area", "طابعة الملصقات / منطقة التلصيق"],
  ]},
  { title: ["EQUIPMENT & UTENSILS", "المعدات والأدوات"], items: [
    ["Blast chiller", "المبرد السريع (بلاست شيلر)"],
    ["Mixer / slicer / mincer", "الخلاط / القطاعة / الفرامة"],
    ["Pots, pans, trays & containers", "القدور والمقالي والصواني والحاويات"],
    ["Thermometer probes sanitized", "مجسات الحرارة معقمة"],
    ["Small utensils (ladles, tongs, spatulas)", "الأدوات الصغيرة (مغارف، ملاقط، ملاعق)"],
  ]},
  { title: ["DISHWASHING AREA", "منطقة غسيل الأواني"], items: [
    ["Dishwasher", "غسالة الصحون"],
    ["Pot-wash sinks", "مغاسل الأواني"],
    ["Drying racks", "رفوف التجفيف"],
    ["Chemicals labelled & stored away from food", "المواد الكيميائية مُعلَّمة ومخزنة بعيداً عن الطعام"],
  ]},
  { title: ["WASTE DISPOSAL", "التخلص من النفايات"], items: [
    ["Bins lidded & lined", "السلال مغطاة ومبطنة"],
    ["Waste removed (not overfilled)", "النفايات مُزالة (غير ممتلئة)"],
    ["Waste area clean", "منطقة النفايات نظيفة"],
  ]},
  { title: ["BUILDING & GENERAL", "المبنى والعام"], items: [
    ["Floors", "الأرضيات"],
    ["Walls & ceiling", "الجدران والسقف"],
    ["Drains & grease trap", "المصارف ومصيدة الدهون"],
    ["Lights (covered, working)", "الإنارة (مغطاة وتعمل)"],
    ["Insect killer / fly catcher", "صاعق / مصيدة الحشرات"],
    ["Doors & windows (closed, screened)", "الأبواب والنوافذ (مغلقة ومزودة بشبك)"],
    ["Staff changing area / lockers", "منطقة تبديل الملابس / الخزائن"],
  ]},
];

function blankEntries() {
  return KITCHEN_CLEANING_SECTIONS.flatMap((sec, si) => [
    { isSection: true, secNo: si + 1, section: sec.title[0], sectionAr: sec.title[1] },
    ...sec.items.map(([en, ar], ii) => ({
      secNo: si + 1,
      subLetter: String.fromCharCode(97 + ii),
      item: en,
      itemAr: ar,
      status: "",
      observation: "",
      informed: "",
      remarks: "",
    })),
  ]);
}

/** A saved sheet in this layout → the current list (new items added, answers kept). */
function mergeSaved(savedEntries) {
  const byItem = new Map(
    (savedEntries || []).filter((e) => !e.isSection && e.item).map((e) => [`${e.secNo}|${e.item}`, e])
  );
  return blankEntries().map((e) => (e.isSection ? e : { ...e, ...pickAnswers(byItem.get(`${e.secNo}|${e.item}`)) }));
}
const pickAnswers = (s) => (s ? { status: s.status || "", observation: s.observation || "", informed: s.informed || "", remarks: s.remarks || "" } : {});

export default function DailyCleaningChecklistInput() {
  const FORM_REF = useReportFormRef("pos19_daily_cleaning", "FS-HACCP/KITC/CLN/01");
  const ar = useKitchenLang() === "ar";
  const [date, setDate] = useState(todayDubai);
  const [time, setTime] = useState("");
  const [entries, setEntries] = useState(blankEntries);
  const [verifiedBy, setVerifiedBy] = useState("");
  const [legacy, setLegacy] = useState(false);
  const [saving, setSaving] = useState(false);

  const sig = usePos19CheckedBy();
  const day = usePos19Day(TYPE, date, {
    onLoad: (p) => {
      const isNew = p.layout === "sections";
      setLegacy(!isNew && Array.isArray(p.entries) && p.entries.length > 0);
      setEntries(isNew ? mergeSaved(p.entries) : blankEntries());
      setTime(p.reportTime || "");
      setVerifiedBy(p.verifiedBy || "");
      sig.load(p);
    },
    onBlank: () => {
      setEntries(blankEntries());
      setTime("");
      setVerifiedBy("");
      setLegacy(false);
      sig.reset();
    },
  });
  const dateStatus = useReportDateStatus(TYPE, date, { editing: day.editing });

  const itemRows = useMemo(() => entries.filter((e) => !e.isSection), [entries]);
  const doneCount = itemRows.filter((e) => e.status).length;
  const ncCount = itemRows.filter((e) => e.status === "NC").length;

  const update = (i, patch) => setEntries((prev) => prev.map((e, k) => (k === i ? { ...e, ...patch } : e)));
  const markAllC = () => setEntries((prev) => prev.map((e) => (!e.isSection && !e.status ? { ...e, status: "C" } : e)));

  async function handleSave() {
    if (!date) { notify(ar ? "الرجاء تحديد التاريخ" : "Please choose the date."); return; }
    if (!doneCount) { notify(ar ? "قيّم بنداً واحداً على الأقل (C / NC)." : "Mark at least one item C / NC."); return; }
    const ncNoNote = itemRows.find((e) => e.status === "NC" && !String(e.remarks || e.observation || "").trim());
    if (ncNoNote) {
      notify(ar ? `«${ncNoNote.itemAr}»: غير مطابق — اكتب الملاحظة أو الإجراء التصحيحي.` : `"${ncNoNote.item}" is NC — write the observation or corrective action.`);
      return;
    }
    if (sig.errors.length) { notify("⚠️ " + sig.errors.join("\n")); return; }
    setSaving(true);
    try {
      await savePos19Report({
        type: TYPE,
        day,
        dateStatus,
        label: `Al Warqa Kitchen Daily Cleaning ${date}`,
        payload: {
          branch: BRANCH,
          formRef: FORM_REF,
          classification: "Official",
          layout: "sections",
          reportDate: date,
          reportTime: time || nowTime12(),
          entries,
          ...sig.fields(),
          verifiedBy,
        },
      });
      setLegacy(false);
    } finally {
      setSaving(false);
    }
  }

  const th = { padding: "9px 6px", border: "1px solid #1f3b70", textAlign: "center", background: "#1e3a5f", color: "#fff", fontWeight: 800 };
  const td = { padding: "6px", border: "1px solid #cbd5e1", textAlign: "center", verticalAlign: "middle" };
  const input = { width: "100%", boxSizing: "border-box", padding: "6px 8px", borderRadius: 6, border: "1px solid #c7d2fe", fontSize: 13 };
  const L = (en, a) => (ar ? a : en);

  return (
    <div style={{ background: "#fff", border: "1px solid #dbe3f4", borderRadius: 12, padding: 16, color: "#0b1f4d" }}>
      <AlMawashiHeader
        title="Daily Cleaning Checklist"
        bilingual={false}
        fields={[
          { label: "Document No", value: FORM_REF },
          { label: "Branch", value: BRANCH },
          { label: "Section", value: "Kitchen" },
          { label: "Report Date", type: "date", value: date, onChange: setDate, note: dateStatus.note },
          { label: "Classification", value: "Official" },
        ]}
      />

      {legacy && (
        <div style={{ margin: "0 0 10px", padding: "8px 12px", borderRadius: 8, background: "#fef3c7", border: "1px solid #fde68a", color: "#92400e", fontWeight: 700, fontSize: 13 }}>
          {L("This day was saved in the old layout — it stays readable in View. Saving here replaces it with this checklist.",
             "هذا اليوم محفوظ بالشكل القديم — يبقى ظاهراً في صفحة العرض. الحفظ هنا يستبدله بهذه القائمة.")}
        </div>
      )}

      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", margin: "4px 0 12px" }} dir={ar ? "rtl" : "ltr"}>
        <span style={{ fontWeight: 800 }}>{L("Time:", "الوقت:")}</span>
        <div style={{ width: 190 }}><Time12Input value={time} onChange={setTime} /></div>
        <button type="button" onClick={markAllC} title={L("Mark every empty item C (items already NC stay)", "تعيين كل البنود الفارغة C (بنود NC تبقى)")}
          style={{ background: "#16a34a", color: "#fff", border: "none", borderRadius: 10, padding: "9px 16px", fontWeight: 800, cursor: "pointer" }}>
          ✓ {L("All C", "الكل C")}
        </button>
        <span style={{ fontWeight: 700, color: "#475569" }}>
          {doneCount}/{itemRows.length} {L("checked", "مُقيَّم")}{ncCount ? ` · ${ncCount} NC` : ""}
        </span>
        <div style={{ flex: 1 }} />
        <DayStatus day={day} />
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 860 }} dir={ar ? "rtl" : "ltr"}>
          <colgroup>
            <col style={{ width: 60 }} />
            <col />
            <col style={{ width: 120 }} />
            <col style={{ width: 200 }} />
            <col style={{ width: 150 }} />
            <col style={{ width: 200 }} />
          </colgroup>
          <thead>
            <tr>
              <th style={th}>{L("Sl-No", "م")}</th>
              <th style={th}>{L("Area / Item", "المنطقة / البند")}</th>
              <th style={th}>C / NC</th>
              <th style={th}>{L("Observation", "الملاحظة")}</th>
              <th style={th}>{L("Informed To", "تم إبلاغ")}</th>
              <th style={th}>{L("Remarks & CA", "ملاحظات وإجراء تصحيحي")}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e, i) =>
              e.isSection ? (
                <tr key={`s${e.secNo}`}>
                  <td style={{ ...td, background: "#e0ecff", fontWeight: 900 }}>{e.secNo}</td>
                  <td colSpan={5} style={{ ...td, background: "#e0ecff", fontWeight: 900, textAlign: ar ? "right" : "left", letterSpacing: ar ? 0 : ".04em" }}>
                    {ar ? e.sectionAr : e.section}
                  </td>
                </tr>
              ) : (
                <tr key={`${e.secNo}${e.subLetter}`} style={e.status === "NC" ? { background: "#fef2f2" } : undefined}>
                  <td style={{ ...td, color: "#64748b", fontWeight: 700 }}>{e.subLetter}</td>
                  <td style={{ ...td, textAlign: ar ? "right" : "left" }}>{ar ? e.itemAr : e.item}</td>
                  <td style={td}><CncToggle value={e.status} onChange={(v) => update(i, { status: v })} /></td>
                  <td style={td}><input value={e.observation} onChange={(ev) => update(i, { observation: ev.target.value })} style={input} /></td>
                  <td style={td}><input value={e.informed} onChange={(ev) => update(i, { informed: ev.target.value })} style={input} /></td>
                  <td style={td}>
                    <input value={e.remarks} onChange={(ev) => update(i, { remarks: ev.target.value })}
                      placeholder={e.status === "NC" ? L("Required", "مطلوب") : ""}
                      style={{ ...input, borderColor: e.status === "NC" && !e.remarks && !e.observation ? "#ef4444" : "#c7d2fe" }} />
                  </td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: 10, fontSize: 12.5, color: "#475569", fontWeight: 700 }} dir={ar ? "rtl" : "ltr"}>
        {L("C = Conform · NC = Non-conform — clean and sanitize at the end of every shift (or sooner when needed).",
           "C = مطابق · NC = غير مطابق — التنظيف والتعقيم في نهاية كل وردية (أو أبكر عند الحاجة).")}
      </div>

      <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />

      <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
        <button onClick={handleSave} disabled={saving || day.loading || dateStatus.blocked}
          style={{ background: "#2563eb", color: "#fff", border: "none", borderRadius: 10, padding: "10px 16px", fontWeight: 800, cursor: "pointer" }}>
          {saving ? L("Saving…", "جارٍ الحفظ…") : day.editing ? L("Update Daily Cleaning", "تحديث التنظيف اليومي") : L("Save Daily Cleaning", "حفظ التنظيف اليومي")}
        </button>
      </div>
    </div>
  );
}
