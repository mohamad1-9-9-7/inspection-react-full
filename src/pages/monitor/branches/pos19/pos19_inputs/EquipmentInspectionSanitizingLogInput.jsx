// src/pages/monitor/branches/pos19/pos19_inputs/EquipmentInspectionSanitizingLogInput.jsx
import React, { useMemo, useState } from "react";
import ReportHeader from "../_shared/AlMawashiHeader";
import { useKitchenLang } from "../_shared/ReportHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai,
  usePos19CheckedBy, SignOffFooter, TwoChoice, tickAll, AllTickButton, TICK_OK, TICK_BAD, CopyLastButton,
} from "../_shared/pos19EntryKit";
import { notify } from '../../../../../utils/notify';


import { useReportFormRef } from "../../_shared/reportRules";
const TYPE     = "pos19_equipment_inspection";
const BRANCH   = "POS 19";

export const EQUIP_SLOTS = [
  { key: "s_8_9_AM",  label: "8-9 AM",  labelAr: "8-9 صباحًا" },
  { key: "s_12_1_PM", label: "12-1 PM", labelAr: "12-1 ظهرًا" },
  { key: "s_4_5_PM",  label: "4-5 PM",  labelAr: "4-5 مساءً" },
  { key: "s_8_9_PM",  label: "8-9 PM",  labelAr: "8-9 مساءً" },
  { key: "s_12_1_AM", label: "12-1 AM", labelAr: "12-1 صباحًا" },
];
/** Row keys the phone screen writes (Pos19QuickForms) — kept from the server on a desk save. */
const PHONE_SLOTS = ["s_8_9_AM", "s_12_1_PM", "s_4_5_PM", "s_8_9_PM", "s_12_1_AM", "correctiveAction", "equipment", "checkedByRow"];

function emptyRow(name = "") {
  const base = {
    equipment: name,
    freeFromDamage: "",
    freeFromBrokenPieces: "",
    correctiveAction: "",
    checkedByRow: "",
  };
  EQUIP_SLOTS.forEach(s => (base[s.key] = ""));
  return base;
}

// Al Warqa Kitchen food-contact equipment (rows stay editable; + Add Row for more).
export const DEFAULT_EQUIP = [
  "Cutting Boards (colour-coded), Knives",
  "Worktop Tables, Weighing Scale",
  "Slicer, Grater, Food Processor / Mixer",
  "Mincer",
  "Grill / Griddle, Cooking Range",
  "Fryers, Oven",
  "Pots, Pans, Trays, Containers",
  "Ladles, Tongs, Spatulas, Serving Utensils",
  "Bain-marie / Hot Holding",
  "Blast Chiller",
  "Thermometer Probes",
  "Packing Table, Label Printer",
];

/* ── الخارق 1 Design Tokens ── */
const C = {
  navy:      "#1e3a5f",
  navyLight: "#2d5a8e",
  accent:    "#3b82f6",
  accentBg:  "#eff6ff",
  teal:      "#0d9488",
  tealBg:    "#f0fdfa",
  red:       "#dc2626",
  green:     "#16a34a",
  gray50:    "#f9fafb",
  gray200:   "#e5e7eb",
  gray400:   "#9ca3af",
  gray700:   "#374151",
  white:     "#ffffff",
  border:    "#dbeafe",
};

const thCell = {
  border: `1px solid ${C.navy}`, padding: "10px 6px",
  textAlign: "center", whiteSpace: "pre-line",
  fontWeight: 700, fontSize: 12,
  background: "#dbeafe", color: C.navy, lineHeight: 1.4,
};
const tdCell = {
  border: `1px solid #bfdbfe`, padding: "8px 6px",
  textAlign: "center", verticalAlign: "middle",
  fontSize: 13, background: C.white,
};
const inputSt = {
  width: "100%", boxSizing: "border-box",
  border: `1px solid ${C.border}`, borderRadius: 6,
  padding: "7px 8px", display: "block",
  overflow: "hidden", textOverflow: "ellipsis",
  whiteSpace: "nowrap", minWidth: 0, fontSize: 13,
};
const actionBtn = (bg, disabled = false) => ({
  background: disabled ? C.gray200 : bg,
  color: disabled ? C.gray400 : C.white,
  border: "none", borderRadius: 8,
  padding: "8px 14px", fontWeight: 700,
  fontSize: 13, cursor: disabled ? "not-allowed" : "pointer",
  whiteSpace: "nowrap",
});

export default function EquipmentInspectionSanitizingLogInput() {
  const FORM_REF = useReportFormRef("pos19_equipment_inspection", "FS-HACCP/KTCH/EQP/02");
  const [date, setDate] = useState(todayDubai);
  const ar = useKitchenLang() === "ar";
  const L = (en, a) => (ar ? a : en);
  const YES_NO = [
    { value: "Yes", label: L("Yes", "نعم"), tone: "ok" },
    { value: "No",  label: L("No", "لا"),   tone: "bad" },
  ];
  const TICKS = [
    { value: TICK_OK,  label: "√", tone: "ok" },
    { value: TICK_BAD, label: "✗", tone: "bad" },
  ];

  const [, setSection]       = useState("");
  const [classification]            = useState("Official");
  const [rows, setRows]             = useState(() => DEFAULT_EQUIP.map(n => emptyRow(n)));
  const [verifiedBy, setVerifiedBy] = useState("");
  const [saving, setSaving]         = useState(false);
  const sig = usePos19CheckedBy();
  const day = usePos19Day(TYPE, date, {
    onLoad: (p) => {
      const list = Array.isArray(p.entries) ? p.entries.map((e) => ({ ...emptyRow(), ...e })) : [];
      setRows(list.length ? list : DEFAULT_EQUIP.map((n) => emptyRow(n)));
      setSection(p.section || "");
      setVerifiedBy(p.verifiedBy || "");
      // older sheets kept the checker on each row
      sig.load({ ...p, checkedBy: p.checkedBy || list.find((r) => r.checkedByRow)?.checkedByRow || "" });
    },
    onBlank: () => {
      setRows(DEFAULT_EQUIP.map((n) => emptyRow(n)));
      setSection(""); setVerifiedBy("");
      sig.reset();
    },
  });
  const dateStatus = useReportDateStatus(TYPE, date, { editing: day.editing });
  const hasEquip = (r) => !!String(r.equipment || "").trim();
  const markAll = () => setRows((prev) =>
    tickAll(prev, EQUIP_SLOTS.map((s) => s.key), hasEquip).map((r) => (hasEquip(r) ? {
      ...r,
      freeFromDamage: r.freeFromDamage || "Yes",
      freeFromBrokenPieces: r.freeFromBrokenPieces || "Yes",
    } : r)));

  const colDefs = useMemo(() => [
    <col key="equip"      style={{ width: 280 }} />,
    <col key="freeDamage" style={{ width: 140 }} />,
    <col key="freeBroken" style={{ width: 160 }} />,
    ...EQUIP_SLOTS.map((_, i) => <col key={`s${i}`} style={{ width: 96 }} />),
    <col key="corr"       style={{ width: 220 }} />,
    <col key="actions"    style={{ width: 70  }} />,
  ], []);

  function updateCell(rIdx, key, val) {
    setRows(prev => {
      const next = [...prev];
      next[rIdx] = { ...next[rIdx], [key]: val };
      return next;
    });
  }
  const addRow    = () => setRows(prev => [...prev, emptyRow("")]);
  const removeRow = (i) => setRows(prev => prev.length === 1 ? prev : prev.filter((_, idx) => idx !== i));

  async function handleSave() {
    if (!date) { notify(L("Please choose the date.", "الرجاء تحديد التاريخ")); return; }
    for (const r of rows) {
      const hasRisk =
        r.freeFromDamage === "No" ||
        r.freeFromBrokenPieces === "No" ||
        EQUIP_SLOTS.some(s => r[s.key] === "✗");
      if (hasRisk && !r.correctiveAction.trim()) {
        notify(L("A row has ✗ or No without a corrective action — please fill it in.", "يوجد صف فيه ✗ أو «لا» بدون إجراء تصحيحي — الرجاء تعبئته."));
        return;
      }
    }
    if (sig.errors.length) { notify("⚠️ " + sig.errors.join("\n")); return; }
    const signed = sig.fields();
    try {
      setSaving(true);
      await savePos19Report({
        type: TYPE,
        day,
        dateStatus,
        label: `Al Warqa Kitchen Equipment Inspection ${date}`,
        // slot ticks saved from a phone (QR) since this sheet was opened are kept
        merge: { slots: PHONE_SLOTS, onMerged: (p) => setRows((p.entries || []).map((e) => ({ ...emptyRow(), ...e }))) },
        payload: {
          branch: BRANCH, formRef: FORM_REF, classification,
          section: "Kitchen", reportDate: date,
          slots: EQUIP_SLOTS.map(s => s.key),
          // the viewer reads the checker per row
          entries: rows.map(r => ({ ...r, checkedByRow: signed.checkedBy })),
          ...signed,
          verifiedBy,
        },
      });
    } finally { setSaving(false); }
  }

  return (
    <div style={{ background:C.gray50, fontFamily:"'Segoe UI',system-ui,sans-serif", color:C.gray700, direction:"ltr", borderRadius:12, overflow:"hidden", padding:"14px 16px 0" }}>

      <ReportHeader
        title="Equipment Inspection & Sanitizing Log"
        fields={[
          { label: "Form Ref", value: FORM_REF },
          { label: "Branch", value: BRANCH },
          { label: "Classification", value: classification },
          { label: "Report Date", type: "date", value: date, onChange: setDate, note: dateStatus.note },
          { label: "Section", value: "Kitchen" },
          { label: "Frequency", value: L("Every 4 hours", "كل 4 ساعات") },
        ]}
      />

      {/* Critical info banner */}
      <div style={{ display:"flex", gap:10, alignItems:"flex-start", padding:"12px 14px", background:"#fffbeb", border:"1px solid #fde68a", borderLeft:"4px solid #f59e0b", borderRadius:8, color:"#78350f", fontSize:13, lineHeight:1.5, marginBottom:12 }}>
        <div style={{ fontSize:18, lineHeight:1 }}>⚠️</div>
        <div>
          {ar ? (
            <div dir="rtl"><strong>المتطلب الحرج:</strong> يجب تنظيف وتعقيم جميع الأسطح والمعدات الملامسة للأغذية <b>كل 4 ساعات</b>، وبعد كل استخدام أو عند تغيير نوع الغذاء. تُفحص المعدات قبل كل وردية للتأكد من عدم وجود تلف أو صدأ أو اهتراء، ويُسجل أي خلل مع الإجراء التصحيحي فورًا.</div>
          ) : (
            <div><strong>Critical Requirement (PRP/CCP):</strong> All food-contact surfaces and equipment must be cleaned and sanitized <b>every 4 hours</b> and <b>after each use / change of food type</b>. Inspect for damage, rust, or wear before each shift. Any deficiency requires immediate corrective action and must be recorded.</div>
          )}
        </div>
      </div>

      {/* ── Action buttons ── */}
      <div style={{ display:"flex", gap:8, padding:"0 0 10px", alignItems:"center", flexWrap:"wrap" }}>
        <AllTickButton onClick={markAll} label={L("All √", "الكل √")} />
        <CopyLastButton type={TYPE} reportDate={date} keepKeys={["equipment"]} day={day} onCopy={(list) => setRows(list.map((r) => ({ ...emptyRow(), ...r })))} />
        <div style={{ flex:1 }} />
        <DayStatus day={day} />
        <button onClick={addRow} style={actionBtn("#0ea5e9")}>{L("+ Add Row", "+ إضافة صف")}</button>
        <button onClick={handleSave} disabled={saving || day.loading || dateStatus.blocked} style={actionBtn(saving ? "#6b7280" : "#10b981", saving)}>
          {saving ? L("Saving…", "جارٍ الحفظ…") : day.editing ? L("💾 Update", "💾 تحديث") : L("💾 Save", "💾 حفظ")}
        </button>
      </div>

      {/* ── Legend band ── */}
      <div style={{ background:`linear-gradient(90deg,${C.navy},${C.navyLight})`, borderRadius:"8px 8px 0 0", padding:"9px 16px", display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:6 }}>
        <span style={{ color:C.white, fontWeight:800, fontSize:13 }}>{L("Sanitize every 4 hours", "التعقيم كل 4 ساعات")}</span>
        <span style={{ color:"#93c5fd", fontSize:11 }}>{L("√ Satisfactory  |  ✗ Needs improvement", "√ مُرضٍ  |  ✗ يحتاج تحسين")}</span>
      </div>

      {/* ── Table ── */}
      <div style={{ overflowX:"auto", border:`1px solid ${C.border}`, borderTop:"none", borderRadius:"0 0 8px 8px" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", tableLayout:"fixed", fontSize:13 }} dir={ar ? "rtl" : "ltr"}>
          <colgroup>{colDefs}</colgroup>
          <thead>
            <tr>
              <th style={thCell}>{L("Equipment", "المعدات")}</th>
              <th style={thCell}>{L("Free from damage", "خالٍ من التلف")}</th>
              <th style={thCell}>{L("Free from broken metal / plastic", "خالٍ من المعدن أو البلاستيك المكسور")}</th>
              {EQUIP_SLOTS.map(s => <th key={s.key} style={thCell}>{L(s.label, s.labelAr)}</th>)}
              <th style={thCell}>{L("Corrective Action (if any)", "الإجراء التصحيحي (إن وجد)")}</th>
              <th style={thCell}>—</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const risky =
                r.freeFromDamage === "No" ||
                r.freeFromBrokenPieces === "No" ||
                EQUIP_SLOTS.some(s => r[s.key] === "✗");
              const rowBg = i % 2 === 0 ? C.white : "#f8faff";
              return (
                <tr key={i}>
                  <td style={{ ...tdCell, background:rowBg }}>
                    <input value={r.equipment} onChange={e=>updateCell(i,"equipment",e.target.value)} style={inputSt} placeholder={L("Equipment name", "اسم المعدة")} />
                  </td>
                  <td style={{ ...tdCell, background:rowBg }}>
                    <TwoChoice value={r.freeFromDamage} onChange={(v)=>updateCell(i,"freeFromDamage",v)} options={YES_NO} />
                  </td>
                  <td style={{ ...tdCell, background:rowBg }}>
                    <TwoChoice value={r.freeFromBrokenPieces} onChange={(v)=>updateCell(i,"freeFromBrokenPieces",v)} options={YES_NO} />
                  </td>
                  {EQUIP_SLOTS.map(s => (
                    <td key={s.key} style={{ ...tdCell, background: r[s.key]==="√"?"#dcfce7" : r[s.key]==="✗"?"#fee2e2" : rowBg }}>
                      <TwoChoice value={r[s.key]} onChange={(v)=>updateCell(i,s.key,v)} options={TICKS} />
                    </td>
                  ))}
                  <td style={{ ...tdCell, background: risky?"#fff7ed":rowBg }}>
                    <input value={r.correctiveAction} onChange={e=>updateCell(i,"correctiveAction",e.target.value)}
                      style={{ ...inputSt, background: risky?"#fff7ed":C.white }}
                      placeholder={risky ? L("⚠️ Required", "⚠️ مطلوب") : L("Optional", "اختياري")} />
                  </td>
                  <td style={{ ...tdCell, background:rowBg, padding:4 }}>
                    <button onClick={()=>removeRow(i)} disabled={rows.length===1}
                      style={{ background:rows.length===1?"#e5e7eb":"#fee2e2",
                        color:rows.length===1?C.gray400:C.red,
                        border:"none", borderRadius:6, width:36, height:34,
                        cursor:rows.length===1?"not-allowed":"pointer",
                        fontWeight:700, fontSize:17 }}>
                      ×
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Add row button ── */}
      <div style={{ padding:"10px 0 0" }}>
        <button onClick={addRow}
          style={{ background:C.accentBg, color:C.accent, border:`1px dashed ${C.accent}`,
            borderRadius:8, padding:"7px 18px", fontWeight:700, cursor:"pointer", fontSize:13 }}>
          {L("+ Add Row", "+ إضافة صف")}
        </button>
      </div>

      <div style={{ paddingBottom: 16 }}>
        <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />
      </div>
    </div>
  );
}
