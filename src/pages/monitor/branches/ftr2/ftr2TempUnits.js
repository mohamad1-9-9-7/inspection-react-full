// src/pages/monitor/branches/ftr2/ftr2TempUnits.js
// FTR 2 temperature log — storage units, reading times and limits, shared by
// the input sheet and the viewer. Same model as FTR 1 (ftr1TempUnits), but with
// FTR 2's own report type, times and default units.
//
// A unit is a row of payload.coolers: { name, type?, temps, remarks }.
// The type is "chiller" | "freezer". Records filed before the unit editor have
// no type: it falls back to the name ("FREEZER 1" → freezer) and otherwise to
// chiller. (FTR 1 also guesses freezers from row position on its old 8-row
// sheet; FTR 2's old sheet was all coolers, so that guess is not used here.)

import { UNIT_TYPES } from "../ftr1/ftr1TempUnits";
import { isOffSlot, isOut, limitsOf } from "../_shared/coolerStatus/coolerStatusCore";

export { UNIT_TYPES };

export const TYPE = "ftr2_temperature";

/* Reading times on the sheet, the same slots the FTR 2 sheet has always used,
   plus the corrective-action column the old viewer reads. */
export const GRID_TIMES = ["8:00 AM", "11:00 AM", "2:00 PM", "5:00 PM", "8:00 PM", "10:00 PM"];
export const TIMES = [...GRID_TIMES, "Corrective Action"];

/* The eight cold rooms/coolers the FTR 2 sheet has always started with. */
export const DEFAULT_UNITS = Array.from({ length: 8 }, (_, i) => ({ name: `Cooler ${i + 1}`, type: "chiller" }));

export const blankUnit = (name = "", type = "chiller") => ({ name, type, temps: {}, remarks: "" });

/** "chiller" | "freezer" for a unit (explicit type → name → chiller). */
export function unitTypeOf(unit) {
  if (unit?.type && UNIT_TYPES[unit.type]) return unit.type;
  if (/freez/i.test(String(unit?.name || ""))) return "freezer";
  return "chiller";
}

/** classify() for TemperatureMatchingReport, bound to the unit list. */
export const makeClassify = (units) => (_name, i) => {
  const t = unitTypeOf(units[i]);
  return { kind: t, ...UNIT_TYPES[t] };
};

const filled = (v) => v !== "" && v != null && !Number.isNaN(Number(v));

/** Readings outside their unit's range: [{ unit, index, time, value, range }]. */
export function outOfRange(units, times = GRID_TIMES) {
  const out = [];
  (units || []).forEach((u, i) => {
    const standard = UNIT_TYPES[unitTypeOf(u)].range; // unless the unit has its own limits
    times.forEach((t) => {
      const v = u?.temps?.[t];
      if (!filled(v) || isOffSlot(u, t)) return;
      if (isOut(u, v, standard)) out.push({ unit: u, index: i, time: t, value: Number(v), range: limitsOf(u, standard) });
    });
  });
  return out;
}

/** KPI across every unit, each judged by its own range. */
export function calcKPI(units, times = GRID_TIMES) {
  const all = [];
  let totalSlots = 0; // hours a unit was paused or out of service need no reading
  (units || []).forEach((u) => {
    times.forEach((t) => {
      if (isOffSlot(u, t)) return;
      totalSlots += 1;
      const v = u?.temps?.[t];
      if (filled(v)) all.push(Number(v));
    });
  });
  const out = outOfRange(units, times).length;
  const filledSlots = all.length;
  return {
    readings: filledSlots,
    total: totalSlots,
    out,
    compliance: filledSlots ? Math.round(((filledSlots - out) / filledSlots) * 100) : null,
    min: filledSlots ? Math.min(...all) : null,
    max: filledSlots ? Math.max(...all) : null,
  };
}
