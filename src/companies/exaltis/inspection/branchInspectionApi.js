// src/companies/exaltis/inspection/branchInspectionApi.js
// Reads and writes branch inspection reports on the server (/api/reports). A new
// report is POSTed; an edited one is PUT by its id. A PUT without an id would
// overwrite another report of the same day, so it is never used.
import API_BASE from "../../../config/api";
import { REPORT_TYPE, reportFromServer } from "./branchInspectionModel";

const REPORTS_URL = `${API_BASE}/api/reports`;
const JSON_HEADERS = { "Content-Type": "application/json" };

function listOf(data) {
  if (Array.isArray(data)) return data;
  for (const key of ["items", "data", "reports"]) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

/** Every saved report of this type, parsed for the screens. Throws on failure. */
export async function fetchBranchInspections() {
  const res = await fetch(`${REPORTS_URL}?type=${encodeURIComponent(REPORT_TYPE)}&limit=5000`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return listOf(await res.json()).map((row) => reportFromServer(row));
}

/** Saves a new report (no id) or updates the one with this id. Throws on failure. */
export async function saveBranchInspection({ id, payload }) {
  const body = JSON.stringify({ reporter: "sweets", type: REPORT_TYPE, payload });
  const res = id
    ? await fetch(`${REPORTS_URL}/${encodeURIComponent(id)}`, { method: "PUT", headers: JSON_HEADERS, body })
    : await fetch(REPORTS_URL, { method: "POST", headers: JSON_HEADERS, body });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json().catch(() => ({}));
}
