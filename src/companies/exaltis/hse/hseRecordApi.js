// src/companies/exaltis/hse/hseRecordApi.js
// Reads and writes the EXALTIS HSE forms on the server (/api/reports). A new record
// is POSTed; an edited one is PUT by its id. A PUT without an id would overwrite
// another record of the same day, so it is never used.
import API_BASE from "../../../config/api";

const REPORTS_URL = `${API_BASE}/api/reports`;
const JSON_HEADERS = { "Content-Type": "application/json" };

function listOf(data) {
  if (Array.isArray(data)) return data;
  for (const key of ["items", "data", "reports"]) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

/** Every saved record of one type, as { id, payload, createdAt }. Throws on failure. */
export async function fetchRecords(type) {
  const res = await fetch(`${REPORTS_URL}?type=${encodeURIComponent(type)}&limit=5000`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return listOf(await res.json()).map((row) => {
    const payload = row && row.payload && typeof row.payload === "object" ? row.payload : {};
    return {
      id: row && row.id != null ? String(row.id) : "",
      payload,
      createdAt: String(payload.createdAt || row?.created_at || row?.createdAt || ""),
    };
  });
}

/** Saves a new record (no id) or updates the one with this id. Throws on failure. */
export async function saveRecord({ type, id, payload }) {
  const body = JSON.stringify({ reporter: "sweets", type, payload });
  const res = id
    ? await fetch(`${REPORTS_URL}/${encodeURIComponent(id)}`, { method: "PUT", headers: JSON_HEADERS, body })
    : await fetch(REPORTS_URL, { method: "POST", headers: JSON_HEADERS, body });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json().catch(() => ({}));
}
