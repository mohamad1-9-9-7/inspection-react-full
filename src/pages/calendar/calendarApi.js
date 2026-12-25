// src/pages/calendar/calendarApi.js
// Reads the calendar's sources and saves appointments. Appointments are server
// records (type calendar_appointment), never localStorage, so every device
// sees the same ones. Each appointment is its own row: create = POST, change =
// PUT /api/reports/:id, remove = DELETE /api/reports/:id.
import API_BASE from "../../config/api";
import { AUDIT_TYPE, VISIT_TYPE, TRAINING_TYPE, NCR_TYPES, APPOINTMENT_TYPE } from "./calendarData";

const REPORTS = `${API_BASE}/api/reports`;

const rowsOf = (d) => (Array.isArray(d) ? d : d?.data || d?.items || d?.rows || []);

async function getRows(url, signal) {
  const res = await fetch(url, { cache: "no-store", signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return rowsOf(await res.json().catch(() => null));
}

/** Everything the calendar shows, loaded together. */
export async function loadCalendarRecords(signal) {
  /* Training and NCR lists are optional for the calendar: a company that has
     no such type (or a failed request) shows an empty group, not an error. */
  const optional = (type) => getRows(`${REPORTS}?type=${type}`, signal).catch(() => []);
  const [audits, visits, emails, appointments, trainings, ncrParts] = await Promise.all([
    getRows(`${REPORTS}?type=${AUDIT_TYPE}`, signal),
    getRows(`${REPORTS}?type=${VISIT_TYPE}`, signal),
    /* The e-mail log answers { ok, logs: [...] }, not a bare list. */
    fetch(`${API_BASE}/api/email-history?limit=500`, { cache: "no-store", signal, headers: { Accept: "application/json" } })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json().catch(() => null);
      })
      .then((d) => (Array.isArray(d?.logs) ? d.logs : rowsOf(d))),
    getRows(`${REPORTS}?type=${APPOINTMENT_TYPE}`, signal),
    optional(TRAINING_TYPE),
    Promise.all(NCR_TYPES.map(optional)),
  ]);
  return { audits, visits, emails, appointments, trainings, ncrs: ncrParts.flat() };
}

/** Compliance sources: licences, calibrations, certificates, OHC cards, CCP readings. Each is optional. */
export async function loadComplianceRecords(signal) {
  const optional = (type) => getRows(`${REPORTS}?type=${type}`, signal).catch(() => []);
  const [licenses, calibrations, certificates, ohc, ccp] = await Promise.all([
    optional("licenses_contracts"),
    optional("calibration_record"),
    optional("training_certificate"),
    optional("ohc_certificate"),
    optional("ccp_monitoring_record"),
  ]);
  return { licenses, calibrations, certificates, ohc, ccp };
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
