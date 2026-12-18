// src/pages/monitor/branches/ftr1/ftr1Tasting.js
// Food Tasting Record — shared rules for the FTR 1 input and viewer.
// Each dish is tasted before service: five senses, each OK / Not OK.
// One Not OK = the dish is rejected and needs a corrective action.

export const TASTING_TYPE = "ftr1_food_tasting";
export const TASTING_BRANCH = "FTR 1 Food Truck";
export const TASTING_DOC_NO = "FS-QM/REC/FTR"; // Food Tasting Record
export const TASTING_TITLE = "Food Tasting Record";

/* Only products received at FTR 1 in the last RECEIVED_DAYS days (the
   tasting day and the days before it) may be tasted. */
export const RECEIVING_TYPE = "ftr1_receiving_log_butchery";
export const RECEIVED_DAYS = 3;

/** "YYYY-MM-DD" shifted by whole days (calendar maths, no time zone drift). */
export function shiftISO(iso, days) {
  const [y, m, d] = String(iso).split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** Same product = same item code; without a code, the same name. */
export const productKey = (code, name) =>
  String(code || "").trim()
    ? `c:${String(code).trim().toUpperCase()}`
    : `n:${String(name || "").trim().toLowerCase()}`;

export const dmy = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");

export const SENSES = [
  { key: "appearance", label: "Appearance" },
  { key: "colour",     label: "Colour" },
  { key: "odour",      label: "Odour" },
  { key: "taste",      label: "Taste" },
  { key: "texture",    label: "Texture" },
];

export const SENSE_OPTIONS = [
  { v: "",    label: "—" },
  { v: "ok",  label: "✓ OK" },
  { v: "nok", label: "✗ Not OK" },
];

export const senseLabel = (v) => (v === "ok" ? "✓" : v === "nok" ? "✗" : "");

export const emptyTastingRow = () => ({
  time: "",
  itemCode: "",
  productName: "",
  temp: "",
  appearance: "",
  colour: "",
  odour: "",
  taste: "",
  texture: "",
  remarks: "",
  correctiveAction: "",
});

/** "" until all five senses are marked; then accept / reject. */
export function tastingResult(r) {
  const vals = SENSES.map((s) => r?.[s.key] || "");
  if (vals.some((v) => v === "nok")) return { key: "reject", label: "Rejected", color: "#991b1b", bg: "#fee2e2" };
  if (vals.every((v) => v === "ok")) return { key: "accept", label: "Accepted", color: "#166534", bg: "#dcfce7" };
  return { key: "", label: "—", color: "#64748b", bg: "#f1f5f9" };
}

export const resultLabel = (key) => (key === "accept" ? "Accepted" : key === "reject" ? "Rejected" : "");
