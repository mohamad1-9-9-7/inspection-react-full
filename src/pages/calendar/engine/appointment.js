// src/pages/calendar/engine/appointment.js
// The saved shape of a planned visit, built in one place for create, move and
// confirm, so every path writes the same fields and recomputes the reminder.
import { remindAtOf } from "../calendarData";

/** A new planned visit. Reminder time is computed from the appointment moment. */
export function newAppointmentPayload(f) {
  const remindMinutes = Math.max(0, Number(f.remindMinutes) || 0);
  return {
    reportDate: f.date,
    date: f.date,
    title: String(f.title || "").trim(),
    time: f.time,
    remindMinutes,
    notes: String(f.notes || "").trim(),
    done: false,
    remindAt: remindAtOf(f.date, f.time, remindMinutes),
    notifiedAt: "",
    branch: f.branch || "",
    inspector: String(f.inspector || "").trim(),
    visitType: f.visitType || "periodic",
    source: f.source || "manual",
    reason: f.reason || "",
    basedOn: f.basedOn || "",
  };
}

/**
 * The same visit moved to another day and/or another inspector. The reminder is
 * recomputed and marked unsent again, so it fires for the new time.
 */
export function movedPayload(raw, { date, inspector }) {
  const next = {
    ...raw,
    date,
    reportDate: date,
    remindAt: remindAtOf(date, raw.time, raw.remindMinutes),
    notifiedAt: "",
  };
  if (inspector !== undefined) next.inspector = inspector;
  return next;
}
