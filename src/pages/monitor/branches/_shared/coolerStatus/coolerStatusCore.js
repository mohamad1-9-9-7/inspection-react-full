// src/pages/monitor/branches/_shared/coolerStatus/coolerStatusCore.js
//
// Cooler status — the rules, with no React in them.
//
// A storage unit is running, paused (a reason, maybe an expected return) or
// out of service. The status lives in the server's log
// (/api/cooler-status, table cooler_status_log), never on the device; this
// file only reads that log.
//
// One rule everywhere: a slot is judged by the status AT ITS OWN TIME. A pause
// at 10:10 does not excuse yesterday's empty cells, and restarting today does
// not bring them back. The server applies the same rule to the alerts and the
// branch ranking (utils/coolerStatus.cjs) — keep the two in step.
//
// The log also holds the changes of a unit's name, limits and kind (event
// "edited", detail = { field: [before, after] }). A renamed unit answers to
// every name it has had, and a day keeps the name and the limits it was
// recorded with.

import { COOLER_TIMES, LATE_GRACE_MIN, localDate } from "../../qcs/coolerQuick";

/* type → the branch and report id its permission is checked under */
export const STATUS_LOGS = {
  "qcs-coolers": { branch: "QCS", byName: false },
  // qr: false = the sheet has no phone page, so no sticker is printed for it
  pos6_coolers_temperature: { branch: "POS 6", byName: true, qr: false },
  pos10_temperature: { branch: "POS 10", byName: true },
  pos11_temperature: { branch: "POS 11", byName: true },
  pos15_temperature: { branch: "POS 15", byName: true },
  pos19_temperature_monitoring: { branch: "POS 19", byName: true },
  // typed = the row says chiller / freezer; on the other sheets the name does
  ftr1_temperature: { branch: "FTR 1", byName: true, typed: true },
  ftr2_temperature: { branch: "FTR 2", byName: true, typed: true, qr: false },
};

export const REASONS = {
  maintenance: { en: "Maintenance / Breakdown", ar: "صيانة / عطل فني" },
  defrost: { en: "Defrost / Deep Cleaning", ar: "إذابة ثلج / تنظيف عميق" },
  empty: { en: "Empty / Standby", ar: "فارغ / خارج الاستخدام مؤقتاً" },
  energy: { en: "Energy saving", ar: "توفير طاقة" },
  decommissioned: { en: "Decommissioned / Removed", ar: "مُلغى / أُخرج من الخدمة" },
  other: { en: "Other", ar: "سبب آخر" },
};
/** The reasons offered for each action. */
export const REASONS_FOR = {
  paused: ["maintenance", "defrost", "empty", "energy", "other"],
  disabled: ["decommissioned", "maintenance", "empty", "other"],
};
export const reasonText = (key, lang = "en") => REASONS[key]?.[lang === "ar" ? "ar" : "en"] || "";

/** The unit's key in the log: QCS keys as they are, names in lower case. */
export const statusKey = (type, unit) => {
  const s = String(unit ?? "").trim();
  return STATUS_LOGS[type]?.byName ? s.toLowerCase() : s;
};

/** "8:00 AM" or "14:00" on a UAE day → epoch ms; null when it is not a clock time. */
export function slotMs(day, slot) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(String(slot || "").trim());
  const base = Date.parse(`${day}T00:00:00Z`);
  if (!m || Number.isNaN(base)) return null;
  let h = Number(m[1]);
  if (m[3]) h = (h % 12) + (/pm/i.test(m[3]) ? 12 : 0);
  return base + (h - 4) * 3600000 + Number(m[2]) * 60000;
}

/** Log events (oldest first) → { unitKey: [event] }. All the names a unit has
    had lead to the same list; `list.key` is the newest. */
export function groupEvents(events) {
  const out = Object.create(null);
  (events || []).forEach((e) => {
    const had = (e.event === "edited" && e.detail?.key) || e.unit;
    const line = out[had] || out[e.unit] || [];
    out[had] = line;
    out[e.unit] = line;
    line.key = e.unit;
    line.push(e);
  });
  return out;
}

/** The event in force at a moment: { status, event }. "absent" = added only later. */
export function stateAt(line, ms) {
  let event = null;
  for (const e of line || []) {
    if (new Date(e.at).getTime() > ms) break;
    if (e.event !== "edited") event = e;
  }
  if (event) return { status: event.status, event };
  return { status: line?.[0]?.event === "added" ? "absent" : "active", event: null };
}

const filled = (v) => v !== "" && v != null && String(v).trim() !== "";

/* ── limits ──
   A row carries `limits: { min, max }` when the branch set its own for the
   unit (min null = no lower limit); otherwise the sheet's standard ones apply. */
export const limitsOf = (row, standard) => {
  const l = row?.limits || standard;
  return { min: l.min ?? -Infinity, max: l.max ?? Infinity };
};
export const isOut = (row, value, standard) => {
  const n = Number(value);
  if (!filled(value) || Number.isNaN(n)) return false;
  const { min, max } = limitsOf(row, standard);
  return n < min || n > max;
};
export const limitsText = (l, lang = "en") => {
  const noMin = l?.min == null || l.min === -Infinity;
  // \u200e keeps a minus sign on the left of its number inside Arabic text
  if (lang === "ar") return noMin ? `حتى \u200e${l?.max}\u200e°م` : `من \u200e${l.min}\u200e إلى \u200e${l.max}\u200e°م`;
  return noMin ? `≤ ${l?.max}°C` : `${l.min}°C to ${l.max}°C`;
};
const sameLimits = (a, b) => (!a && !b) || (!!a && !!b && a.min === b.min && a.max === b.max);

/** Two rows of one unit: the first wins, the second fills its gaps. null when both hold a different reading. */
function joinRows(a, b) {
  const temps = { ...(a.temps || {}) };
  for (const [k, v] of Object.entries(b.temps || {})) {
    if (!filled(v)) continue;
    if (k !== "Corrective Action" && filled(temps[k]) && Number(temps[k]) !== Number(v)) return null;
    if (!filled(temps[k])) temps[k] = v;
  }
  return { ...b, ...a, temps, remarks: a.remarks || b.remarks || "" };
}

/* ── a row carrying its own `unitStatus` (live on the sheet, or saved) ── */
/** That hour the unit was switched off: its cell is not judged. */
export const isOffSlot = (row, slot) => !!row?.unitStatus?.offSlots?.includes(slot);
/** Out of service all day with nothing recorded: not part of the day's sheet. */
export const isRetired = (row, slots) =>
  row?.unitStatus?.status === "disabled" && !!row.unitStatus.allDay && !slots.some((s) => filled(row?.temps?.[s]));

/** Every unit of the sheet was off all day: there is nothing to record. */
export const isIdleDay = (rows) => rows.length > 0 && rows.every((r) => r?.unitStatus?.allDay);

const off = (status) => status === "paused" || status === "disabled";

/**
 * Everything a screen asks about a sheet's units, for one log.
 * `unit` is always the sheet's own key (QCS "cooler-3", else the unit's name).
 */
export function statusReader(type, events) {
  const lines = groupEvents(events);
  const { byName, typed } = STATUS_LOGS[type] || {};
  const lineOf = (unit) => lines[statusKey(type, unit)];
  const all = [...new Set(Object.values(lines))];

  /* What the unit was called, limited to and counted as on a given day: the
     newest change by the end of that day, else what it was before the first. */
  const dayOf = (e) => localDate(new Date(e.at));
  const changeOn = (line, field, day) => {
    const list = (line || []).filter((e) => Array.isArray(e.detail?.[field]));
    if (!list.length) return undefined;
    const past = list.filter((e) => dayOf(e) <= day);
    return past.length ? past[past.length - 1].detail[field][1] : list[0].detail[field][0];
  };
  const nameOn = (unit, day) => (byName && changeOn(lineOf(unit), "name", day)) || unit;
  /** The unit's own limits that day, or null = the standard ones. */
  const limitsOn = (unit, day) => {
    const set = (lineOf(unit) || []).filter((e) => Array.isArray(e.detail?.limits) && dayOf(e) <= day);
    return set.length ? set[set.length - 1].detail.limits[1] || null : null;
  };
  /** The two names mean one unit (a renamed unit answers to all its names). */
  const same = (a, b) => {
    const [x, y] = [statusKey(type, a), statusKey(type, b)];
    return byName ? x.toLowerCase() === y.toLowerCase() || (!!lines[x] && lines[x] === lines[y]) : x === y;
  };
  /** The row with the unit's limits (and kind) of that day. */
  const dress = (r, unit, day) => {
    if (!byName || !r || !lineOf(unit)) return r;
    const limits = limitsOn(unit, day);
    const kind = typed ? changeOn(lineOf(unit), "kind", day) : undefined;
    if (sameLimits(r.limits, limits) && (!kind || kind === r.type)) return r;
    const { limits: _old, ...rest } = r;
    return { ...rest, ...(limits ? { limits } : {}), ...(kind ? { type: kind } : {}) };
  };

  /** Units added from the app: [{ key, label, unitType, day }]. */
  const added = all.filter((l) => l[0].event === "added").map((l) => ({
    key: l.key, label: l[0].label, unitType: changeOn(l, "kind", "9999") || l[0].unitType, day: dayOf(l[0]),
  }));

  /** The sheet's rows brought into line with the log for `day`: today's names,
      one row per unit, and the units added by then. The same array comes back
      when nothing changes. */
  const sync = (rows, day, make) => {
    const out = [];
    const at = new Map();
    let changed = false;
    (rows || []).forEach((r) => {
      const line = byName ? lineOf(r?.name) : null;
      if (!line) { out.push(r); return; }
      const name = nameOn(r.name, day);
      const kind = (typed && changeOn(line, "kind", day)) || r.type;
      const row = name === r.name && kind === r.type ? r : { ...r, name, ...(kind ? { type: kind } : {}) };
      if (!at.has(line)) at.set(line, out.length);
      else {
        const joined = joinRows(out[at.get(line)], row);
        if (joined) { out[at.get(line)] = joined; changed = true; } else out.push(r);
        return;
      }
      if (row !== r) changed = true;
      out.push(row);
    });
    added.forEach((a) => {
      if (!make || !a.label || a.day > day || at.has(lines[a.key])) return;
      out.push(make({ ...a, label: nameOn(a.label, day) }));
      changed = true;
    });
    return changed ? out : rows;
  };

  const of = (unit, now = Date.now()) => {
    const { status, event } = stateAt(lineOf(unit), now);
    const e = event || {};
    return {
      status: status === "absent" ? "active" : status,
      reason: e.reason || "", note: e.note || "", expectedBack: e.expectedBack || "",
      photoUrl: e.photoUrl || "", since: e.at || "", by: e.byName || e.by || "",
      overdue: status === "paused" && isOverdue(e.expectedBack, now),
    };
  };
  /** Paused or out of service at that slot: its reading is not judged. */
  const offAt = (unit, day, slot) => {
    const ms = slotMs(day, slot);
    return ms != null && off(stateAt(lineOf(unit), ms).status);
  };
  /** An empty cell that is not a missing reading: the unit was off at the slot,
      went off before the reading was late, or was not on the sheet yet. */
  const excused = (unit, day, slot) => {
    const ms = slotMs(day, slot);
    if (ms == null) return false;
    return stateAt(lineOf(unit), ms).status !== "active"
      || off(stateAt(lineOf(unit), ms + LATE_GRACE_MIN * 60000).status);
  };
  /** The unit's day in one object, kept on its row; null when it ran all day.
      `until` (saving): later slots are left open — the unit may be restarted
      after the save, and a reading taken then has to be judged. */
  const snapshot = (unit, day, slots, until = Infinity) => {
    const offSlots = slots.filter((s) => offAt(unit, day, s));
    if (!offSlots.length) return null;
    const { status, event } = stateAt(lineOf(unit), slotMs(day, offSlots[offSlots.length - 1]));
    const e = event || {};
    return {
      status, reason: e.reason || "", note: e.note || "", expectedBack: e.expectedBack || "",
      since: e.at || "", by: e.byName || e.by || "", offSlots: offSlots.filter((s) => slotMs(day, s) <= until), allDay: offSlots.length === slots.length,
    };
  };

  /** A saved report with each unit's status read from the log: the one saved on
      it is from the moment of saving, and a unit may have been paused since.
      Names, limits and readings stay as they were recorded. `slots`: the hours
      the screen shows, when it does not take them from the report. */
  const onRecord = (payload, slots) => {
    const day = String(payload?.reportDate || payload?.date || "").slice(0, 10);
    if (!payload || !all.length || Number.isNaN(Date.parse(`${day}T00:00:00Z`))) return payload;
    const overlay = (r, unit) => {
      if (!r || typeof r !== "object" || !lineOf(unit)) return r;
      const own = (slots || payload.slots || payload.times || (byName ? Object.keys(r.temps || {}) : COOLER_TIMES)).filter((s) => slotMs(day, s) != null);
      const snap = snapshot(unit, day, own);
      if (!snap && !r.unitStatus) return r;
      const { unitStatus: _old, ...rest } = r;
      return snap ? { ...rest, unitStatus: snap } : rest;
    };
    const field = Array.isArray(payload.units) ? "units" : "coolers";
    const out = { ...payload };
    if (Array.isArray(payload[field])) out[field] = payload[field].map((r, i) => overlay(r, byName ? r?.name : `cooler-${i}`));
    if (!byName && payload.loadingArea) out.loadingArea = overlay(payload.loadingArea, "loading-area");
    return out;
  };

  return {
    of, offAt, excused, snapshot, same, sync, nameOn, limitsOn, added, onRecord,
    known: (unit) => !!lineOf(unit),
    /** "Cooler 5": the first number from `n` up that no unit has, or had. */
    freeName: (label, n, names) => {
      for (let i = n; ; i += 1) {
        const name = `${label} ${i}`;
        if (!lineOf(name) && !names.some((x) => same(x, name))) return name;
      }
    },
    history: (unit) => [...(lineOf(unit) || [])].reverse(),
    /** The rows, each with its `unitStatus` for the day (dropped when it ran all day) and its limits. */
    withStatus: (rows, day, slots, { keyOf = (r) => r?.name, until } = {}) => (rows || []).map((raw, i) => {
      const r = dress(raw, keyOf(raw, i), day);
      const snap = snapshot(keyOf(r, i), day, slots, until);
      if (!snap && !r?.unitStatus) return r;
      const { unitStatus: _old, ...rest } = r;
      return snap ? { ...rest, unitStatus: snap } : rest;
    }),
  };
}

/** "2026-12-31" (end of that day) or "2026-12-31T14:30", UAE time. */
export function isOverdue(expectedBack, now = Date.now()) {
  if (!expectedBack) return false;
  const day = expectedBack.slice(0, 10);
  const ms = slotMs(day, expectedBack.length > 10 ? expectedBack.slice(11, 16) : "23:59");
  return ms != null && ms < now;
}

/** Counted with the chillers: the name says no other kind (a renamed chiller need not say "chiller"). */
export const isChillerName = (name) => !/freez|production|prep|loading/i.test(String(name || ""));

/* ── names of new units on the sheets that tell the kind from the name ── */
export const NAME_KINDS = ["chiller", "freezer", "production"];
/**
 * The name a new unit gets, or { error }. These sheets read the limits off the
 * name ("Freezer 2" → −25…−12 °C), so the name has to say the kind.
 */
export function unitNameFor(kind, raw, existing = []) {
  const typed = String(raw || "").replace(/[/\\?#%]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!typed) return { error: "name_required" };
  let name = typed;
  if (kind === "freezer" && !/freezer/i.test(typed)) name = `Freezer ${typed}`;
  if (kind === "production" && !/production\s*room|prep/i.test(typed)) name = `Production Room ${typed}`;
  if (kind !== "freezer" && /freez/i.test(name)) return { error: "name_kind" };
  if (kind === "chiller" && /production|prep|loading/i.test(name)) return { error: "name_kind" };
  if (existing.some((n) => String(n || "").trim().toLowerCase() === name.toLowerCase())) return { error: "unit_exists" };
  return { name };
}
