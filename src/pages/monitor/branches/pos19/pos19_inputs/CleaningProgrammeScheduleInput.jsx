// src/pages/monitor/branches/pos19/pos19_inputs/CleaningProgrammeScheduleInput.jsx
// ───────────────────────────────────────────────────────────────────────────
// Cleaning Programme Schedule — Al Warqa Kitchen, ONE record per month.
//
// Unlike the daily sheets this one is keyed by MONTH: older records carry
// only `payload.month` (no reportDate), so the month's record is found by
// month here, not through usePos19Day's date lookup. New saves also write
// `reportDate = <month>-01` so date-based reads (index, backups) see them.
//
// Saving goes through the shared kit (savePos19Report): PUT over the opened
// record, POST a new month, kept on the device when offline.
// The View page and the Excel backup read `payload.month` + `payload.schedule`.
// ───────────────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReportHeader from "../_shared/AlMawashiHeader";
import API_BASE from "../../../../../config/api";
import { newOutboxId } from "../../../../../utils/reportOutbox";
import { invalidateReportDates, reportId } from "../_shared/reportsApi";
import { useStaffDirectory } from "../../_shared/staffRegistry";
import { savePos19Report, todayDubai, useCheckedBy, SignOffFooter, EmpNoCell, resolveEmpNames, unknownEmpErrors } from "../_shared/pos19EntryKit";
import { makeEmployeeFinder } from "../../ftr1/ftr1Signatures";
import { notify } from '../../../../../utils/notify';

import { useReportFormRef } from "../../_shared/reportRules";
const TYPE     = "pos19_cleaning_programme_schedule";
const BRANCH   = "POS 19";
const STANDARD = "Free of dirt, grease, and food debris";

/* ===== Month helpers ===== */
const thisMonth = () => todayDubai().slice(0, 7);
function normalizeMonth(m) {
  const s = String(m || "").trim();
  if (/^\d{4}-\d{2}$/.test(s)) return s;
  const d = new Date(`${s} 1, ${new Date().getFullYear()}`);
  return Number.isNaN(d.getTime()) ? s : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function shiftMonth(mm, delta) {
  const [y, m] = mm.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
const monthLabel = (mm) => {
  const [y, m] = mm.split("-").map(Number);
  return new Date(y, (m || 1) - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
};

/* ===== SCHEDULE DATA ===== */
const SCHEDULE_ROWS = [
  { item: "Walk-in Chiller", equipment:
    "Gloves, brush, mop & bucket, scouring pad, clean cloth.\nBH20 general purpose cleaner (30 ml in 600 ml water), contact time 2–3 minutes, rinse with water, dry.\nBH30 sanitizer (200–500 ppm), contact time 2–3 minutes, then wipe with clean tissue/cloth, air dry.",
    method:
    "1. Sweep to remove dirt.\n2. Clean & sanitize the door handle.\n3. Clean & sanitize stainless-steel shelves.\n4. Mop floor using GP cleaner, then water, dry.\nDeep clean:\n1) Shift food to another chiller if >4h.\n2) Switch off power.\n3) Remove/wipe plastic curtains & sanitize.\n4) Clean floor & wall with GP cleaner.\n5) Clean/sanitize handle & shelves.\n6) Mop as above.\n7) Turn on power until ≥5°C, return food.",
    frequency: "Daily / Weekly",
  },
  { item: "Plastic curtain strips", equipment:
    "Gloves, scouring pad, brush.\nBH20 general purpose cleaner (30 ml in 600 ml water), contact time 2–3 minutes, rinse with water, dry.",
    method:
    "1. Remove the strips from the door.\n2. Scrub & wash using GP cleaner.\n3. Rinse with water & air dry.",
    frequency: "Weekly",
  },
  { item: "Countertop & standing storage chillers", equipment:
    "Gloves, tissue, brush, scouring pad.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse with water, air dry.\nBH30 sanitizer (200–500 ppm), contact time 2–3 minutes, wipe, air dry.",
    method:
    "Daily:\n1. Clean & disinfect racks & inside with sanitizer (remove food first).\n2. Sanitize exterior incl. handle & gasket.\nDeep clean:\n1) Shift food if deep clean >4h.\n2) Switch off & remove racks.\n3) Wash racks with soap; rinse & sanitize.\n4) Sanitize interior & exterior; power on to ≤5°C.\n5) Return food.",
    frequency: "Daily / Weekly",
  },
  { item: "Display chiller cabinets", equipment:
    "Gloves, tissue, scouring pad.\nBH30 sanitizer (200–500 ppm), contact time 2–3 minutes, wipe, air dry.",
    method:
    "1. Remove food items.\n2. Clean & disinfect display area, inside, racks, door, handle, gasket.\n3. Wipe dry & return food.",
    frequency: "Daily",
  },
  { item: "Hot cabinet", equipment:
    "Gloves, tissue, scouring pad.\nBH30 sanitizer (200–500 ppm), contact time 2–3 minutes, wipe, air dry.",
    method:
    "1. Switch off & cool.\n2. Remove food particles.\n3. Clean & disinfect; wipe dry.",
    frequency: "Daily",
  },
  { item: "Garbage bins", equipment:
    "Gloves, face mask, long-handled brush.\nBH20 general purpose cleaner (30 ml in 600 ml water), contact time 2–3 minutes, wipe.",
    method:
    "1. Remove garbage & rinse inside.\n2. Scrub interior & exterior; wash.\n3. Rinse & dry; place polyethylene liner.",
    frequency: "Weekly",
  },
  { item: "Stainless steel cabinets", equipment:
    "Gloves, tissue.\nBH30 sanitizer (200–500 ppm), contact time 2–3 minutes, wipe, air dry.",
    method:
    "1. Wipe cabinet.\n2. Clean & disinfect inside & outside.\n3. Wipe dry.",
    frequency: "Weekly",
  },
  { item: "Chest/Standing storage freezers", equipment:
    "Gloves, tissue, brush, scouring pad.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), contact 2–3 m, wipe, air dry.",
    method:
    "1. Shift food to another freezer.\n2. Switch off power; remove racks.\n3. Wash racks; rinse & sanitize.\n4. Remove accumulated ice.\n5. Sanitize interior & exterior incl. handle.\n6. Power on to ≤ -18°C; return food.",
    frequency: "Twice a Month",
  },
  { item: "Electric deep fryer", equipment:
    "Gloves, towel, scrapper, scouring pad, tissue.\nBH32 Degreaser (2–5 min), rinse.",
    method:
    "1. Unplug & let oil cool.\n2. Drain oil (store/dispose properly).\n3. Remove frying basket; scrub with degreaser; rinse & dry.\n4. Wipe exterior to remove oil residue; use scrapper if needed.\n5. Degrease heating element.\n6. Scrub interior with degreaser; rinse till soap-free.",
    frequency: "Twice a week",
  },
  { item: "Mincer Machine", equipment:
    "Gloves, scouring pad, tissue.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), contact 2–3 m, wipe, air dry.",
    method:
    "As necessary:\n1. Unplug; remove food particles; spray sanitizer; wipe.\nEnd of day:\n1. Unplug; dismantle (die plate, blade set...)\n2. Wash parts with soap & water; scrub inside mouth.\n3. Rinse & sanitize; dry.\n4. Clean & disinfect body; wipe.",
    frequency: "Daily",
  },
  { item: "Slicer Machine", equipment:
    "Gloves, scouring pad, tissue.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), contact 2–3 m, wipe, air dry.",
    method:
    "As necessary:\n1. Unplug; remove food particles; spray sanitizer; wipe.\nEnd of day:\n1. Wash/scrub parts & blade with soap; rinse & sanitize; dry.\n2. Clean & disinfect body; wipe.",
    frequency: "Daily",
  },
  { item: "Bone Saw Machine", equipment:
    "Gloves, scouring pad, tissue.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), contact 2–3 m, wipe, air dry.",
    method:
    "As necessary: unplug, remove particles, spray sanitizer, wipe.\nEnd of day: remove saw blade, wash & sanitize; air dry; clean rest of machine; rinse/wipe; sanitize; reassemble.",
    frequency: "Daily",
  },
  { item: "Microwave oven", equipment:
    "Gloves, scouring pad, tissue.\nBH30 sanitizer (200–500 ppm), contact 2–3 m, wipe, air dry.",
    method:
    "1. Remove food particles inside.\n2. Wipe interior/exterior.\n3. Disinfect interior/exterior incl. handle.",
    frequency: "Daily",
  },
  { item: "Hot Plate", equipment:
    "Gloves, scouring pad, tissue.\nBH32 Degreaser (2–5 m), rinse.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "1. Unplug & cool.\n2. Clean & scrub with soap/degreaser.\n3. Rinse/wipe; sanitize; dry.",
    frequency: "Daily",
  },
  { item: "Shawarma drip tray & skewer", equipment:
    "Gloves, scouring pad, tissue, brush.\nBH32 Degreaser (2–5 m), rinse.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "1. Remove food particles.\n2. Wash & scrub with soap/degreaser; rinse.\n3. Air dry; sanitize; dry.",
    frequency: "Daily",
  },
  { item: "Chicken Roasting Machine", equipment:
    "Gloves, scouring pad, tissue, brush.\nBH32 Degreaser (2–5 m), rinse.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "1. Remove food particles; dismantle removable parts (skewers, drip tray, glass slides).\n2. Wash/scrub parts with soap/degreaser; rinse; air dry; sanitize; dry.",
    frequency: "Daily",
  },
  { item: "Sausage Machine", equipment:
    "Gloves, scouring pad, tissue, brush.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Unplug, dismantle (cover, pipe, nozzles, trays, hopper). Remove particles. Clean/scrub interior & exterior; rinse/wipe; sanitize; assemble.",
    frequency: "After each batch of production",
  },
  { item: "Mortadella Machine", equipment:
    "Gloves, scouring pad, tissue, brush.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Unplug, dismantle (hopper, nozzles). Remove particles. Clean/scrub interior/exterior; rinse/wipe; sanitize; assemble.",
    frequency: "After each batch of production",
  },
  { item: "Meat Drying Cabinet", equipment:
    "Gloves, scrubbing pad, tissue.\nBH32 Degreaser (2–5 m), rinse.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Unplug. Remove particles. Clean/scrub interior & exterior; rinse/wipe; sanitize (per manufacturer guidance).",
    frequency: "After each batch of production",
  },
  { item: "Cooking Cabinet", equipment:
    "Gloves, scouring pad, tissue, brush.\nBH32 Degreaser (2–5 m), rinse.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Unplug. Remove particles. Clean/scrub interior & exterior; rinse/wipe; sanitize (per manufacturer guidance).",
    frequency: "After each batch of production",
  },
  { item: "Burger Maker Mould", equipment:
    "Gloves, scouring pad, tissue, brush.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Remove particles. Clean & scrub with soap & water; rinse. Sanitize with trigger spray; allow to dry.",
    frequency: "After each batch of production",
  },
  { item: "Stainless-steel kitchen hood filters", equipment:
    "Gloves, scrubbing pad, brush, towel.\nBH32 Degreaser (2–5 m), rinse.",
    method:
    "1. Remove filters; scrub & wash; rinse; air dry or towel dry.\n2. Scrub & wash interior/exterior of hood; wipe clean.",
    frequency: "Daily",
  },
  { item: "Worktop table", equipment:
    "Gloves, scouring pad, tissue, brush.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "After each prep:\n1. Remove dirt.\n2. Spray sanitizer & wipe.\nEnd of day:\n1. Wipe → scrub/wash → wipe → sanitize → wipe.",
    frequency: "Daily",
  },
  { item: "Hand wash sink", equipment:
    "Gloves, towel, scrubbing pad.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.",
    method:
    "Scrub & wash basins; rinse; wipe counter with clean towel/tissue.",
    frequency: "Daily",
  },
  { item: "Plastic/SS food containers", equipment:
    "Gloves, scouring pad, hand brush.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Remove dirt/food. Wash & scrub interior/exterior; rinse; air dry.",
    frequency: "Daily",
  },
  { item: "Cutting board", equipment:
    "Gloves, scouring pad/hard brush/scrapper.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "After each prep: remove dirt, spray sanitizer, wipe.\nEnd of shift: remove particles, rinse, scrub & wash, rinse, sanitize, air dry.",
    frequency: "Daily",
  },
  { item: "Knife", equipment:
    "Gloves, scouring pad, tissue.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "After each prep: remove dirt, spray sanitizer, wipe.\nEnd of shift: rinse, scrub & wash, rinse, sanitize, air dry.",
    frequency: "Daily",
  },
  { item: "Knife sterilizer", equipment:
    "Towel, tissue.\nBH30 sanitizer (200–500 ppm), contact 2–3 m, wipe, air dry.",
    method:
    "Turn off & unplug; wipe surfaces with wet towel; wipe with sanitizer.",
    frequency: "Weekly",
  },
  { item: "Kitchen Utensils", equipment:
    "Gloves, scrubbing pad, brush.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Rinse → scrub/wash → rinse → sanitize → air dry.",
    frequency: "Daily",
  },
  { item: "Plastic crates", equipment:
    "Gloves, scrapper, scouring pad, hand brush.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Remove stubborn stains with scrapper. Wash/scrub interior/exterior thoroughly. Rinse. Sanitize. Air dry.",
    frequency: "Daily",
  },
  { item: "Grill trays", equipment:
    "BH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH32 Degreaser (2–5 m), rinse.",
    method:
    "Immerse in soap solution. Scrub & wash with soap/degreaser to remove dirt. Rinse & air dry.",
    frequency: "Daily",
  },
  { item: "Stainless steel trolleys", equipment:
    "Gloves, scrubbing pad, brush.\nBH34/BH35 Manual Pot Wash (30 ml/L), rinse, air dry.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Remove dirt/particles. Scrub & wash with soap & water. Rinse. Sanitize. Dry.",
    frequency: "Daily",
  },
  { item: "Wrapping machine", equipment:
    "Scrapper, towel/tissue.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Turn off & unplug. Cool. Remove stickers/dirt with scrapper. Wipe with sanitizer & tissue.",
    frequency: "Daily",
  },
  { item: "Packing Machine", equipment:
    "Gloves, towel/tissue.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Wipe machine exterior & interior with sanitizer; ensure contact time; wipe/air dry.",
    frequency: "Daily",
  },
  { item: "Weighing scale", equipment:
    "Gloves, towel/tissue.\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe, air dry.",
    method:
    "Wipe platform & exterior until clean; wipe with sanitizer.",
    frequency: "Daily",
  },
  { item: "Drain", equipment:
    "Face mask, gloves, brush.\nBH20 general purpose cleaner (30 ml in 600 ml water), contact 2–3 m, wipe.\nDisinfectant/Bleach.",
    method:
    "Wear disposable gloves. Remove cover & debris. Wash & scrub cover with GP cleaner. Scrub interior. Rinse. Disinfect/bleach to leave drain disinfected.",
    frequency: "Twice a week",
  },
  { item: "Floor/Walls/Door", equipment:
    "Gloves, towel, brush & dustpan, mop, scrapper.\nBH20 general purpose cleaner (30 ml in 600 ml water).\nBH30 sanitizer (200–500 ppm), 2–3 m, wipe/air dry.",
    method:
    "Remove stickers/stains with scrapper. Remove dust & apply GP cleaner to all surfaces. Clean floor using mop-bucket. Wipe door & disinfect handle. Use squeegee/rinse/wipe clean.",
    frequency: "Daily / Weekly",
  },
];

function blankRow(docRow, month) {
  return {
    item: docRow.item,
    equipment: docRow.equipment,
    method: docRow.method,
    frequency: docRow.frequency,
    proposed: { W1: "", W2: "", W3: "", W4: "" },
    dateOfCleaning: "",
    cleanedBy: "",
    monitoredBy: "",
    month,
  };
}
const blankSchedule = (month) => SCHEDULE_ROWS.map((r) => blankRow(r, month));
const isDone = (r) => !!String(r.dateOfCleaning || "").trim();

/** The month's saved record (newest first when an old month was saved twice). */
async function findMonthRecord(month) {
  const res = await fetch(`${API_BASE}/api/reports?type=${TYPE}&limit=500`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json().catch(() => []);
  const list = Array.isArray(data) ? data : data?.data ?? [];
  const stamp = (r) => Date.parse(r?.updated_at || r?.updatedAt || r?.created_at || r?.createdAt || 0) || 0;
  return list
    .filter((r) => normalizeMonth(r?.payload?.month || String(r?.payload?.reportDate || "").slice(0, 7)) === month)
    .sort((a, b) => stamp(b) - stamp(a))[0] || null;
}

/* ===== Styles ===== */
const thCell = {
  border: "1px solid #1f3b70", padding: "8px 6px", textAlign: "center", whiteSpace: "pre-line",
  fontWeight: 800, background: "#e9f0ff", color: "#0b1f4d",
};
const tdCell = { border: "1px solid #1f3b70", padding: "6px", verticalAlign: "top", color: "#0b1f4d" };
const inputStyle = {
  width: "100%", boxSizing: "border-box", border: "1px solid #c7d2fe", borderRadius: 6,
  padding: "5px 6px", minHeight: 32, minWidth: 0, background: "#fff", color: "#0b1f4d",
};
const btnStyle = (bg) => ({
  background: bg, color: "#fff", border: "none", borderRadius: 10, padding: "10px 14px",
  fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.15)",
});
const smallBtn = {
  border: "1px solid #c7d2fe", background: "#eef2ff", color: "#1e3a8a", borderRadius: 6,
  padding: "4px 8px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
};
const PILL = {
  load: { padding: "6px 10px", background: "#f1f5f9", color: "#475569", borderRadius: 8, fontWeight: 700 },
  edit: { padding: "6px 10px", background: "#fef3c7", color: "#92400e", borderRadius: 8, fontWeight: 700 },
  ok:   { padding: "6px 10px", background: "#e0f2fe", color: "#075985", borderRadius: 8, fontWeight: 700 },
};

export default function CleaningProgrammeScheduleInput() {
  const FORM_REF = useReportFormRef("pos19_cleaning_programme_schedule", "FS-HACCP/POS19/CPS/15");
  const [month, setMonth] = useState(() => normalizeMonth(new URLSearchParams(window.location.search).get("month")) || thisMonth());
  const [rows, setRows] = useState(() => blankSchedule(month));
  const [verifiedBy, setVerifiedBy] = useState("");
  const [existingId, setExistingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [openMethods, setOpenMethods] = useState(() => new Set());

  const directory = useStaffDirectory();
  const sig = useCheckedBy(directory);
  const baseRef = useRef({});
  const sheetIdRef = useRef(newOutboxId());
  const reqRef = useRef(0);

  const flash = useCallback((text, ms = 2500) => {
    setMsg(text);
    if (ms) setTimeout(() => setMsg((m) => (m === text ? "" : m)), ms);
  }, []);

  /* ── open the month's record (edit in place) ── */
  useEffect(() => {
    const my = ++reqRef.current;
    setLoading(true);
    setOpenMethods(new Set());
    findMonthRecord(month)
      .then((rec) => {
        if (my !== reqRef.current) return;
        if (rec) {
          const p = rec.payload || {};
          baseRef.current = p;
          setExistingId(reportId(rec));
          setRows(Array.isArray(p.schedule) && p.schedule.length
            ? p.schedule.map((r) => ({ ...blankRow(r, month), ...r, proposed: { W1: "", W2: "", W3: "", W4: "", ...(r.proposed || {}) }, month }))
            : blankSchedule(month));
          setVerifiedBy(p.verifiedBy || "");
          sig.load(p);
          setMsg("📝 Loaded this month's sheet — edit mode");
        } else {
          baseRef.current = {};
          setExistingId(null);
          setRows(blankSchedule(month));
          setVerifiedBy("");
          sig.reset();
          flash("✏️ New sheet for this month");
        }
      })
      .catch(() => { if (my === reqRef.current) flash("⚠️ Could not load the saved sheet", 4000); })
      .finally(() => { if (my === reqRef.current) setLoading(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  /* ── row edits ── */
  const updateRow = (idx, field, value) =>
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  const updateProposed = (idx, wk, value) =>
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, proposed: { ...(r.proposed || {}), [wk]: value } } : r)));
  const toggleMethod = (idx) =>
    setOpenMethods((s) => { const n = new Set(s); if (n.has(idx)) n.delete(idx); else n.add(idx); return n; });

  const doneCount = rows.filter(isDone).length;
  const staff = useMemo(
    () => ({ find: makeEmployeeFinder(directory.byNo), loading: !!directory.loading }),
    [directory.byNo, directory.loading]
  );
  const setPerson = (idx, field, { empNo, name }) =>
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [`${field}EmpNo`]: empNo, [field]: name } : r)));
  const shown = rows.map((r, idx) => ({ r, idx })).filter(({ r }) => !onlyOpen || !isDone(r));

  /* ── save ── */
  async function handleSave() {
    const errs = [
      ...sig.errors,
      ...unknownEmpErrors(rows, "cleanedBy", staff, "Cleaned by"),
      ...unknownEmpErrors(rows, "monitoredBy", staff, "Monitored by"),
    ];
    if (errs.length) { notify("⚠️ " + errs.join("\n")); return; }
    setSaving(true);
    try {
      const day = {
        existingId,
        base: () => baseRef.current,
        sheetId: sheetIdRef.current,
        flash,
        setSaved: (id, payload) => {
          if (id != null) setExistingId(id);
          baseRef.current = payload || baseRef.current;
        },
      };
      await savePos19Report({
        type: TYPE,
        day,
        label: `POS 19 Cleaning Programme ${month}`,
        payload: {
          branch: BRANCH,
          formRef: FORM_REF,
          classification: "Official",
          location: "Kitchen",
          section: "Kitchen",
          month,
          reportDate: `${month}-01`,
          createdAtClient: `${month}-01T00:00:00+04:00`,
          standard: STANDARD,
          schedule: resolveEmpNames(resolveEmpNames(rows, "cleanedBy", staff), "monitoredBy", staff).map((r) => ({ ...r, month })),
          ...sig.fields(),
          verifiedBy,
        },
      });
      invalidateReportDates(TYPE);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ background: "#fff", border: "1px solid #dbe3f4", borderRadius: 12, padding: 16, color: "#0b1f4d" }}>
      <ReportHeader
        title="Cleaning Programme Schedule"
        fields={[
          { label: "Form Ref", value: FORM_REF },
          { label: "Branch", value: BRANCH },
          { label: "Section", value: "Kitchen" },
          { label: "Classification", value: "Official" },
          { label: "Month", value: monthLabel(month) },
          { label: "Standard", value: STANDARD },
        ]}
      />

      {/* Important info banner */}
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "12px 14px", background: "#eff6ff", border: "1px solid #bfdbfe", borderLeft: "4px solid #3b82f6", borderRadius: 8, color: "#1e40af", lineHeight: 1.5, marginBottom: 12 }}>
        <div style={{ lineHeight: 1 }}>ℹ️</div>
        <div><strong>Important (PRP):</strong> Cleaning must be performed at the specified frequency for each area/equipment. Any missed schedule must be documented with the reason and corrective action. Use food-grade detergents and sanitizers at the correct concentration and contact time.</div>
      </div>

      {/* Toolbar: month · progress · filter · status */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
        <button type="button" style={smallBtn} onClick={() => setMonth((m) => shiftMonth(m, -1))} title="Previous month">◀</button>
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} style={{ ...inputStyle, width: 160 }} />
        <button type="button" style={smallBtn} onClick={() => setMonth((m) => shiftMonth(m, 1))} title="Next month">▶</button>
        {month !== thisMonth() && <button type="button" style={smallBtn} onClick={() => setMonth(thisMonth())}>This month</button>}

        <span style={{ padding: "6px 10px", borderRadius: 8, fontWeight: 800, background: doneCount === rows.length ? "#dcfce7" : "#f1f5f9", color: doneCount === rows.length ? "#166534" : "#334155" }}>
          🧽 {doneCount} / {rows.length} cleaned
        </span>
        <label style={{ display: "inline-flex", gap: 6, alignItems: "center", fontWeight: 700 }}>
          <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />
          Not cleaned yet
        </label>
        <button type="button" style={smallBtn}
          onClick={() => setOpenMethods(openMethods.size ? new Set() : new Set(rows.map((_, i) => i)))}>
          {openMethods.size ? "Hide all methods" : "Show all methods"}
        </button>

        <div style={{ flex: 1 }} />
        {loading && <span style={PILL.load}>Loading…</span>}
        {!loading && msg && <span style={existingId ? PILL.edit : PILL.ok}>{msg}</span>}
      </div>



      {/* Table */}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", minWidth: 1080 }}>
          <colgroup>
            <col style={{ width: 210 }} />
            <col style={{ width: 330 }} />
            <col style={{ width: 230 }} />
            <col style={{ width: 170 }} />
            <col style={{ width: 150 }} />
            <col style={{ width: 150 }} />
          </colgroup>
          <thead>
            <tr>
              <th style={thCell}>Item/Area to Clean{"\n"}& Frequency</th>
              <th style={thCell}>Equipment / Chemical{"\n"}& Cleaning Method</th>
              <th style={thCell}>Proposed Date{"\n"}W1 • W2 • W3 • W4</th>
              <th style={thCell}>Date of Cleaning</th>
              <th style={thCell}>Cleaned By</th>
              <th style={thCell}>Monitored By</th>
            </tr>
          </thead>
          <tbody>
            {shown.map(({ r, idx }) => {
              const open = openMethods.has(idx);
              const done = isDone(r);
              return (
                <tr key={idx} style={{ background: done ? "#f0fdf4" : "#fff" }}>
                  <td style={tdCell}>
                    <div style={{ fontWeight: 800, marginBottom: 6 }}>{done ? "✅ " : ""}{r.item}</div>
                    <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 999, background: "#e0e7ff", color: "#3730a3", fontWeight: 700 }}>
                      {r.frequency}
                    </span>
                  </td>
                  <td style={tdCell}>
                    {open ? (
                      <>
                        <div style={{ fontWeight: 700, marginBottom: 4 }}>Equipment / Chemical</div>
                        <textarea value={r.equipment} onChange={(e) => updateRow(idx, "equipment", e.target.value)} style={{ ...inputStyle, minHeight: 90, resize: "vertical" }} />
                        <div style={{ fontWeight: 700, margin: "8px 0 4px" }}>Cleaning Method</div>
                        <textarea value={r.method} onChange={(e) => updateRow(idx, "method", e.target.value)} style={{ ...inputStyle, minHeight: 120, resize: "vertical" }} />
                      </>
                    ) : (
                      <div style={{ color: "#334155", whiteSpace: "pre-line", lineHeight: 1.45 }}>
                        {String(r.equipment || "").split("\n")[0]}
                      </div>
                    )}
                    <button type="button" style={{ ...smallBtn, marginTop: 6 }} onClick={() => toggleMethod(idx)}>
                      {open ? "▲ Hide method" : "▼ Method & chemicals"}
                    </button>
                  </td>
                  <td style={tdCell}>
                    <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 4, alignItems: "center" }}>
                      {["W1", "W2", "W3", "W4"].map((wk) => (
                        <React.Fragment key={wk}>
                          <span style={{ fontWeight: 700 }}>{wk}</span>
                          <input type="date" value={r.proposed?.[wk] || ""} onChange={(e) => updateProposed(idx, wk, e.target.value)} style={inputStyle} />
                        </React.Fragment>
                      ))}
                    </div>
                  </td>
                  <td style={tdCell}>
                    <input type="date" value={r.dateOfCleaning || ""} onChange={(e) => updateRow(idx, "dateOfCleaning", e.target.value)} style={inputStyle} />
                    <button type="button" style={{ ...smallBtn, marginTop: 6, width: "100%" }} onClick={() => updateRow(idx, "dateOfCleaning", todayDubai())}>
                      📅 Today
                    </button>
                  </td>
                  <td style={tdCell}>
                    <EmpNoCell empNo={r.cleanedByEmpNo || ""} name={r.cleanedBy || ""} finder={staff} onChange={(v) => setPerson(idx, "cleanedBy", v)} />
                  </td>
                  <td style={tdCell}>
                    <EmpNoCell empNo={r.monitoredByEmpNo || ""} name={r.monitoredBy || ""} finder={staff} onChange={(v) => setPerson(idx, "monitoredBy", v)} />
                  </td>
                </tr>
              );
            })}
            {!shown.length && (
              <tr><td colSpan={6} style={{ ...tdCell, textAlign: "center", padding: 24, fontWeight: 800, color: "#166534" }}>
                ✅ Everything on the schedule has a cleaning date this month.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />

      <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
        <button onClick={handleSave} disabled={saving || loading} style={btnStyle("#2563eb")}>
          {saving ? "Saving…" : existingId ? "Update Month" : "Save Month"}
        </button>
      </div>
    </div>
  );
}
