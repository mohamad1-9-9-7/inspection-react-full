// src/pages/car/pages/approvalsStore.js
// Vehicle approvals register — ONE record (type car_approvals, reportDate
// 2000-01-01) holding:
//   items[]        one item PER LICENSE (a vehicle has as many items as it has
//                  licenses). Fleet KPI + vehicle day cards read items[] flat.
//                  item.licenseKind  → id from licenseKinds
//                  item.history[]    → previous terms, newest first (Renew)
//   licenseKinds[] the license kinds the company works with; `required` kinds
//                  are expected on every vehicle (missing ones are flagged).
// Both the input page and the view page load/save through here so neither
// can drop the other's fields.
import API_BASE from "../../../config/api";

export const APPROVALS_TYPE = "car_approvals";
export const APPROVALS_DATE = "2000-01-01";

export const DEFAULT_LICENSE_KINDS = [
  { id: "dm",      short: "Dubai Municipality",   name: "Dubai Municipality — Food Transport Permit", emirate: "Dubai",          required: true },
  { id: "adafsa",  short: "ADAFSA (Abu Dhabi)",   name: "ADAFSA — Food Transport Vehicle Permit",     emirate: "Abu Dhabi",      required: false },
  { id: "shj",     short: "Sharjah Municipality", name: "Sharjah Municipality — Food Vehicle Permit", emirate: "Sharjah",        required: false },
  { id: "ajm",     short: "Ajman Municipality",   name: "Ajman Municipality — Food Vehicle Permit",   emirate: "Ajman",          required: false },
  { id: "rak",     short: "RAK Municipality",     name: "Ras Al Khaimah Municipality — Food Vehicle Permit", emirate: "Ras Al Khaimah", required: false },
  { id: "mulkiya", short: "Mulkiya",              name: "Vehicle Registration (Mulkiya)",             emirate: "",               required: false },
  { id: "other",   short: "Other",                name: "Other license",                              emirate: "",               required: false },
];

/** Clean a stored kinds list; falls back to the defaults. "other" always exists. */
export function normalizeKinds(list) {
  const src = Array.isArray(list) && list.length ? list : DEFAULT_LICENSE_KINDS;
  const seen = new Set();
  const out = [];
  src.forEach((k) => {
    const id = String(k?.id || "").trim();
    const short = String(k?.short || k?.name || "").trim();
    if (!id || !short || seen.has(id)) return;
    seen.add(id);
    out.push({
      id,
      short,
      name: String(k?.name || short).trim(),
      emirate: String(k?.emirate || "").trim(),
      required: !!k?.required,
    });
  });
  if (!seen.has("other")) out.push({ ...DEFAULT_LICENSE_KINDS.find((k) => k.id === "other") });
  return out;
}

const EMIRATE_TO_KIND = {
  dubai: "dm", "abu dhabi": "adafsa", "al ain": "adafsa", sharjah: "shj",
  ajman: "ajm", "ras al khaimah": "rak", rak: "rak",
};

/** The kind id of a license — stored, or guessed from the emirate for old rows. */
export function kindOf(item, kinds) {
  const ids = new Set((kinds || []).map((k) => k.id));
  const stored = String(item?.licenseKind || "").trim();
  if (stored && ids.has(stored)) return stored;
  const em = String(item?.emirate || "").trim().toLowerCase();
  const byEmirate = (kinds || []).find((k) => k.emirate && k.emirate.toLowerCase() === em);
  if (byEmirate) return byEmirate.id;
  const guess = EMIRATE_TO_KIND[em];
  if (guess && ids.has(guess)) return guess;
  return "other";
}

export const kindById = (kinds, id) =>
  (kinds || []).find((k) => k.id === id) || { id: "other", short: "Other", name: "Other license", emirate: "", required: false };

/**
 * Load the register. Throws when the server could not be reached at all, so a
 * caller never mistakes "offline" for "empty" and saves over the real data.
 */
export async function loadApprovals() {
  const attempts = [
    `${API_BASE}/api/reports?type=${encodeURIComponent(APPROVALS_TYPE)}&reportDate=${encodeURIComponent(APPROVALS_DATE)}`,
    `${API_BASE}/api/reports?type=${encodeURIComponent(APPROVALS_TYPE)}`,
  ];
  let anyOk = false;
  for (const url of attempts) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) continue;
      anyOk = true;
      const data = await res.json().catch(() => ({}));
      const rows = data?.rows || data?.data || (Array.isArray(data) ? data : []);
      if (!Array.isArray(rows) || !rows.length) continue;
      const onlyType = rows.filter((x) => !x?.type || x.type === APPROVALS_TYPE);
      const fixed = onlyType.filter((x) => (x?.payload?.reportDate || x?.payload?.payload?.reportDate || "") === APPROVALS_DATE);
      const source = fixed.length ? fixed : onlyType;
      const items = [];
      let kinds = null;
      source.forEach((rec) => {
        const p = rec?.payload?.items ? rec.payload : rec?.payload?.payload || rec?.payload || {};
        if (Array.isArray(p.items)) items.push(...p.items);
        if (!kinds && Array.isArray(p.licenseKinds) && p.licenseKinds.length) kinds = p.licenseKinds;
      });
      return { items, kinds: normalizeKinds(kinds) };
    } catch (err) { console.warn("approvalsStore.js: ignored error", err); }
  }
  if (!anyOk) throw new Error("Could not reach the server");
  return { items: [], kinds: normalizeKinds(null) };
}

export async function saveApprovals(items, kinds) {
  const _clientSavedAt = Date.now();
  const cleanItems = (items || []).map((r) => {
    const { _uid, ...rest } = r || {};
    return rest;
  });
  const licenseKinds = normalizeKinds(kinds);
  const body = { reportDate: APPROVALS_DATE, items: cleanItems, licenseKinds, _clientSavedAt };
  const attempts = [
    { url: `${API_BASE}/api/reports`, body: { reporter: "anonymous", type: APPROVALS_TYPE, payload: body } },
    { url: `${API_BASE}/api/reports/${APPROVALS_TYPE}?reportDate=${encodeURIComponent(APPROVALS_DATE)}`, body },
  ];
  let lastErr = null;
  for (const a of attempts) {
    try {
      const res = await fetch(a.url, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(a.body),
      });
      if (res.ok) return await res.json().catch(() => ({ ok: true }));
      lastErr = new Error(`PUT ${a.url} -> ${res.status}`);
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("Save failed");
}
