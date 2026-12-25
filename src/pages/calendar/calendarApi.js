// src/pages/calendar/calendarApi.js
// Reads the calendar's sources and saves appointments. Appointments are server
// records (type calendar_appointment), never localStorage, so every device
// sees the same ones. Each appointment is its own row: create = POST, change =
// PUT /api/reports/:id, remove = DELETE /api/reports/:id.
import API_BASE from "../../config/api";
import { AUDIT_TYPE, VISIT_TYPE, APPOINTMENT_TYPE } from "./calendarData";

const REPORTS = `${API_BASE}/api/reports`;

const rowsOf = (d) => (Array.isArray(d) ? d : d?.data || d?.items || d?.rows || []);

async function getRows(url, signal) {
  const res = await fetch(url, { cache: "no-store", signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return rowsOf(await res.json().catch(() => null));
}

/** Everything the calendar shows, loaded together. */
export async function loadCalendarRecords(signal) {
  const [audits, visits, emails, appointments] = await Promise.all([
    getRows(`${REPORTS}?type=${AUDIT_TYPE}`, signal),
    getRows(`${REPORTS}?type=${VISIT_TYPE}`, signal),
    getRows(`${API_BASE}/api/email-history?limit=500`, signal),
    getRows(`${REPORTS}?type=${APPOINTMENT_TYPE}`, signal),
  ]);
  return { audits, visits, emails, appointments };
}

/** Only the appointments — used by the home-screen reminder, which polls. */
export function loadAppointmentRows(signal) {
  return getRows(`${REPORTS}?type=${APPOINTMENT_TYPE}`, signal);
}

function currentUsername() {
  try {
    return JSON.parse(localStorage.getItem("currentUser") || "{}").username || "";
  } catch {
    return "";
  }
}

async function send(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.ok === false) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

export function createAppointment(payload) {
  return send("POST", REPORTS, { type: APPOINTMENT_TYPE, reporter: currentUsername() || "anonymous", payload });
}

export function updateAppointment(id, payload) {
  return send("PUT", `${REPORTS}/${id}`, { type: APPOINTMENT_TYPE, payload });
}

export async function deleteAppointment(id) {
  const res = await fetch(`${REPORTS}/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}
