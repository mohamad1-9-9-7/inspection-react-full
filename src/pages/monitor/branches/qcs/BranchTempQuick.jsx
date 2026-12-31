// src/pages/monitor/branches/qcs/BranchTempQuick.jsx
//
// 📱 Branch temperature quick entry (QR sticker on each unit) for the branch
// temperature sheets:
//   /monitor/branch-temp/:branch            hub     (pos10 | pos11 | pos15 | pos19 | ftr1)
//   /monitor/branch-temp/:branch/:unit      one unit — the unit is its NAME
//
// Same screen as QCS (_shared/QuickTempPage); this file is the adapter for
// the branch records. Readings go through POST /api/reports/branch-temp/reading
// and land in the day's record of the branch sheet itself, so the sheet,
// its View page and its exports all show them.
//
// Units are the rows of today's record, or of the newest record, or the
// sheet's default rows, plus the ones added from the app (cooler status log).
// A unit's own limits come from that log; otherwise the ones printed on the sheets:
//   POS 10/11/15 — chiller ≤ 5°C · freezer -25…-12°C · preparation ≤ 10°C · loading ≤ 16°C
//   POS 19       — same grid limits as POS 10/11/15 (Al Warqa Kitchen: 3 coolers + 1 freezer)
//   FTR 1        — by the row's type (its unit editor): chiller 0…5°C · freezer -20…-16°C

import React, { useMemo } from "react";
import { useParams } from "react-router-dom";
import QuickTempPage from "../_shared/QuickTempPage";
import { emojiOf } from "./coolerDefs";
import { saveReadingWith, uaeMinutes } from "./coolerQuick";
import { getLatestReport, getReportRowByDate, payloadOf } from "../_shared/reportApi";
import { BRANCH_READING_KIND, postBranchReading } from "../../../../utils/reportOutbox";
import { buildPublicUrl } from "../../../../config/publicOrigin";
import { canReport } from "../../../../utils/reportPerms";
import { readCoolerStatus } from "../_shared/coolerStatus/useCoolerStatus";
import { CALIB_LOGS, branchOfLog } from "../../../haccp-iso/Calibration/calibrationLink";
import { GRID_TIMES as FTR1_TIMES, DEFAULT_UNITS as FTR1_UNITS, UNIT_TYPES as FTR1_TYPES, unitTypeOf as ftr1TypeOf } from "../ftr1/ftr1TempUnits";

export const BRANCH_TEMP_PATH = "/monitor/branch-temp";

const hm = (s) => {
  const m = String(s).match(/^(\d{1,2}):00 (AM|PM)$/);
  if (!m) return 0;
  const h = Number(m[1]) % 12;
  return m[2] === "PM" ? h + 12 : h;
};
const gridSlots = (labels) =>
  labels.map((label) => ({ key: label, label, short: label.replace(":00 ", "").toLowerCase(), hour: hm(label) }));

/* Upper-bound-only limits keep min far below any real reading. */
const NO_MIN = -60;
const def = (label, type, min, max) => ({ label, type, min, max });

function gridDef(name) {
  const n = String(name || "").toLowerCase();
  if (/freez/.test(n)) return def(name, "frozen", -25, -12);
  if (/production|prep/.test(n)) return def(name, "production", NO_MIN, 10);
  if (/loading/.test(n)) return def(name, "ambient", NO_MIN, 16);
  return def(name, "chilled", NO_MIN, 5);
}
function ftr1Def(name, unitType) {
  const t = FTR1_TYPES[unitType] ? unitType : ftr1TypeOf({ name }, -1, 0);
  const { range } = FTR1_TYPES[t];
  return def(name, t === "freezer" ? "frozen" : "chilled", range.min, range.max);
}
function pos19Def(name, unitType) {
  if (unitType === "freezer") return def(name, "frozen", NO_MIN, -18);
  if (unitType === "ambient") return def(name, "dry", NO_MIN, 25);
  return def(name, "chilled", NO_MIN, 5);
}

export const BRANCH_TEMP = {
  pos10: {
    branch: "POS 10", type: "pos10_temperature", reportId: "temperature", shape: "grid", sheet: "/monitor/pos10?tab=temperature",
    slots: gridSlots(["8:00 AM", "11:00 AM", "2:00 PM", "5:00 PM", "8:00 PM", "10:00 PM"]),
    defaults: ["Display Chiller 1", "Display Chiller 2", "Display Chiller 3", "Display Chiller 4", "Cheese Chiller",
      "Freezer 1", "Freezer 2", "Freezer 3", "Storage Chiller", "Production Room"],
  },
  pos11: {
    branch: "POS 11", type: "pos11_temperature", reportId: "temperature", shape: "grid", sheet: "/monitor/pos11?tab=temperature",
    slots: gridSlots(["8:00 AM", "12:00 PM", "4:00 PM", "8:00 PM"]),
    defaults: ["Display Chiller 1", "Display Chiller 2", "Display Chiller 3", "Vertical Display Chiller", "Dairy Chiller",
      "Production Room", "Storage Chiller", "Horizontal Freezer", "Display Freezer"],
  },
  pos15: {
    branch: "POS 15", type: "pos15_temperature", reportId: "temperature", shape: "grid", sheet: "/monitor/pos15?tab=temperature",
    slots: gridSlots(["8:00 AM", "11:00 AM", "2:00 PM", "5:00 PM", "8:00 PM", "10:00 PM"]),
    defaults: ["Cooler 1", "Cooler 2", "Cooler 3", "Cooler 4", "Cooler 5", "Cooler 6", "Cooler 7", "Freezer 1", "Freezer 2"],
  },
  // Al Warqa Kitchen — the butchers' grid since Nov 2026 (every 3 h from 8 AM + closing 7 PM).
  // Days saved before that (payload.entries, morning/midday/evening) only open in the viewer.
  pos19: {
    branch: "POS 19", type: "pos19_temperature_monitoring", reportId: "temperatureMonitoring", shape: "grid",
    sheet: "/monitor/pos19?tab=temperatureMonitoring",
    slots: gridSlots(["8:00 AM", "11:00 AM", "2:00 PM", "5:00 PM", "7:00 PM"]),
    defaults: ["Cooler 1", "Cooler 2", "Cooler 3", "Freezer 1"],
  },
  ftr1: {
    branch: "FTR 1", type: "ftr1_temperature", reportId: "temperature", shape: "grid", typed: true,
    sheet: "/monitor/ftr1?tab=temp",
    // Calibration records name this site "Supervisor Food Truck"; it is not in
    // CALIB_LOGS (that list also drives the cold-rooms 3D links).
    calib: { branch: "Supervisor Food Truck", log: "ftr1_temperature" },
    slots: gridSlots(FTR1_TIMES),
    defaults: FTR1_UNITS.map((u) => u.name),
    defaultTypes: Object.fromEntries(FTR1_UNITS.map((u) => [u.name, u.type])),
  },
};

const sameName = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

/** Rows of a record as [{ name, unitType? }]. */
function rowsOf(cfg, payload) {
  if (!payload) return [];
  if (cfg.shape === "grid") {
    const list = Array.isArray(payload.coolers) ? payload.coolers : [];
    return list
      .map((c, i) => ({
        name: String(c?.name || "").trim(),
        ...(cfg.typed ? { unitType: ftr1TypeOf(c, i, list.length) } : {}),
        ...(c?.limits ? { limits: c.limits } : {}),
      }))
      .filter((r) => r.name);
  }
  return (Array.isArray(payload.entries) ? payload.entries : [])
    .map((e) => ({ name: String(e?.equipment || "").trim(), unitType: e?.unitType || "chiller" })).filter((r) => r.name);
}

function rowOf(cfg, payload, name, same) {
  if (!payload) return null;
  const list = cfg.shape === "grid" ? payload.coolers : payload.entries;
  return (Array.isArray(list) ? list : []).find((r) => same(cfg.shape === "grid" ? r?.name : r?.equipment, name)) || null;
}

/** "08:05" in UAE time — POS 19 keeps the time of each reading next to it. */
function uaeHM(d = new Date()) {
  const m = uaeMinutes(d);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function makeBranchTempAdapter(code) {
  const cfg = BRANCH_TEMP[code];
  if (!cfg) return null;
  const defOf = (row) => {
    const d = cfg.typed ? ftr1Def(row.name, row.unitType)
      : cfg.shape === "grid" ? gridDef(row.name) : pos19Def(row.name, row.unitType);
    return row.limits ? { ...d, min: row.limits.min ?? NO_MIN, max: row.limits.max } : d;
  };
  // A renamed unit answers to all its names: an old sticker, an earlier day's row.
  let log = null;
  const same = (a, b) => (log ? log.same(a, b) : sameName(a, b));
  return {
    label: cfg.branch,
    type: cfg.type,
    printTitle: cfg.branch,
    hubPath: `${BRANCH_TEMP_PATH}/${code}`,
    sheetPath: cfg.sheet,
    calib: cfg.calib || (branchOfLog(cfg.type) ? { branch: branchOfLog(cfg.type), log: CALIB_LOGS[branchOfLog(cfg.type)].log } : null),
    allowed: () => canReport(cfg.branch, cfg.reportId, "input"),
    slots: cfg.slots,
    slotForNow(now) {
      const mins = uaeMinutes(now);
      let best = cfg.slots[0].key;
      let bestDiff = Infinity;
      cfg.slots.forEach((sl) => {
        const diff = Math.abs(sl.hour * 60 - mins);
        if (diff < bestDiff) { bestDiff = diff; best = sl.key; }
      });
      return best;
    },
    async load(date) {
      const [row, status] = await Promise.all([getReportRowByDate(cfg.type, date), readCoolerStatus(cfg.type)]);
      log = status;
      const payload = row ? payloadOf(row) : null;
      let rows = rowsOf(cfg, payload);
      if (!rows.length) {
        const last = await getLatestReport(cfg.type).catch(() => null);
        rows = rowsOf(cfg, last ? payloadOf(last) || last.payload : null);
      }
      if (!rows.length) rows = cfg.defaults.map((name) => ({ name, ...(cfg.defaultTypes ? { unitType: cfg.defaultTypes[name] } : {}) }));
      // Today's names; units added from the app are on the sheet before its first save.
      rows = log.sync(rows, date, (a) => ({ name: a.label, ...(cfg.typed ? { unitType: a.unitType } : {}) }))
        .map(({ limits: _old, type, ...r }) => ({ ...r, ...(type ? { unitType: type } : {}), limits: log.limitsOn(r.name, date) || undefined }));
      return { payload, units: rows.map((r) => ({ key: r.name, def: defOf(r), unitType: r.unitType })), extra: { rows } };
    },
    readingsOf(payload, key) {
      const r = rowOf(cfg, payload, key, same);
      if (!r) return {};
      if (cfg.shape === "grid") return r.temps || {};
      return { am: r.am_temp, pm: r.pm_temp, ev: r.ev_temp };
    },
    remarksOf(payload, key) {
      const r = rowOf(cfg, payload, key, same);
      return (cfg.shape === "grid" ? r?.remarks : r?.correctiveAction) || "";
    },
    namesOf: (payload) => rowsOf(cfg, payload).map((r) => r.name),
    defOf: (key, payload) => defOf(rowsOf(cfg, payload).find((r) => same(r.name, key)) || { name: key }),
    /** The limits that day's row was judged by. */
    dayDef: (key, payload, def) => {
      const r = rowsOf(cfg, payload).find((x) => same(x.name, key));
      return r ? { ...defOf(r), label: def.label } : def;
    },
    kinds: cfg.typed ? Object.entries(FTR1_TYPES).map(([k, x]) => ({ key: k, ...x.range })) : undefined,
    sameUnit: same,
    inRange: (d, v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= d.min && n <= d.max;
    },
    emoji: (d) => emojiOf({ type: d.type }),
    rangeLabel: (d) => (d.min <= NO_MIN ? `≤ ${d.max}°C` : `${d.min}°C to ${d.max}°C`),
    qrUrl: (key) => buildPublicUrl(`${BRANCH_TEMP_PATH}/${code}/${encodeURIComponent(key)}`),
    save(common, data) {
      const rows = data?.extra?.rows || [];
      const me = rows.find((r) => same(r.name, common.unit));
      return saveReadingWith(postBranchReading, BRANCH_READING_KIND, {
        ...common,
        type: cfg.type,
        unitType: me?.unitType || "",
        timeHM: uaeHM(new Date(common.at)),
        // Seeds the rows when this reading creates the day's record.
        units: rows.map((r) => r.name),
      });
    },
  };
}

export default function BranchTempQuick() {
  const { branch, unit } = useParams();
  const code = String(branch || "").toLowerCase();
  const A = useMemo(() => makeBranchTempAdapter(code), [code]);
  if (!A) return <div style={{ padding: 30, fontWeight: 700 }}>Unknown branch.</div>;
  // React Router already decodes the unit name from the URL.
  return <QuickTempPage A={A} unit={unit || undefined} />;
}
