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

import { LATE_GRACE_MIN, localDate } from "../../qcs/coolerQuick";

/* type → the branch and report id its permission is checked under */
export const STATUS_LOGS = {
  "qcs-coolers": { branch: "QCS", byName: false },
  pos6_coolers_temperature: { branch: "POS 6", byName: true },
  pos10_temperature: { branch: "POS 10", byName: true },
  pos11_temperature: { branch: "POS 11", byName: true },
  pos15_temperature: { branch: "POS 15", byName: true },
  pos19_temperature_monitoring: { branch: "POS 19", byName: true },
  ftr1_temperature: { branch: "FTR 1", byName: true },
  ftr2_temperature: { branch: "FTR 2", byName: true },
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

/** Log events (oldest first) → { unitKey: [event] }. */
export function groupEvents(events) {
  const out = Object.create(null);
  (events || []).forEach((e) => { (out[e.unit] = out[e.unit] || []).push(e); });
  return out;
}

/** The event in force at a moment: { status, event }. "absent" = added only later. */
export function stateAt(line, ms) {
  let event = null;
  for (const e of line || []) {
    if (new Date(e.at).getTime() > ms) break;
    event = e;
  }
  if (event) return { status: event.status, event };
  return { status: line?.[0]?.event === "added" ? "absent" : "active", event: null };
}

const filled = (v) => v !== "" && v != null && String(v).trim() !== "";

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
  const lineOf = (unit) => lines[statusKey(type, unit)];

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

  return {
    of, offAt, excused, snapshot,
    history: (unit) => [...(lineOf(unit) || [])].reverse(),
    /** Units added from the app: [{ key, label, unitType, day }]. */
    added: Object.values(lines).map((l) => l[0]).filter((e) => e.event === "added")
      .map((e) => ({ key: e.unit, label: e.label, unitType: e.unitType, day: localDate(new Date(e.at)) })),
    /** The rows, each with its `unitStatus` for the day (dropped when it ran all day). */
    withStatus: (rows, day, slots, { keyOf = (r) => r?.name, until } = {}) => (rows || []).map((r, i) => {
      const snap = snapshot(keyOf(r, i), day, slots, until);
      if (!snap && !r?.unitStatus) return r;
      const { unitStatus: _old, ...rest } = r;
      return snap ? { ...rest, unitStatus: snap } : rest;
    }),
  };
}

/** Rows of the sheet for `day` + units added from the app (by then) that are not on it yet. */
export function withAdded(rows, added, day, make) {
  const have = new Set((rows || []).map((r) => String(r?.name || "").trim().toLowerCase()));
  const extra = (added || []).filter((a) => a.label && a.day <= day && !have.has(a.key));
  return extra.length ? [...rows, ...extra.map(make)] : rows;
}

/** "2026-12-31" (end of that day) or "2026-12-31T14:30", UAE time. */
export function isOverdue(expectedBack, now = Date.now()) {
  if (!expectedBack) return false;
  const day = expectedBack.slice(0, 10);
  const ms = slotMs(day, expectedBack.length > 10 ? expectedBack.slice(11, 16) : "23:59");
  return ms != null && ms < now;
}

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
