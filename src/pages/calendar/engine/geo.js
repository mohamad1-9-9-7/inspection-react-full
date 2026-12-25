// src/pages/calendar/engine/geo.js
// Where each branch is, what kind of site it is, and which checklist fits it.
// These are DEFAULTS read from the branch names, kept in one place so they can
// be corrected here. Entries marked "verify" were inferred from a name only.
// The city is what route grouping uses; no coordinates are needed for the
// Google Maps link (it searches by name).

/** City of each branch code (keys = canonical codes from inspectionBranches.js). */
export const CITY = {
  QCS: "Dubai",
  PRODUCTION: "Dubai",
  "POS 6": "Sharjah",
  "POS 7": "Abu Dhabi",
  "POS 10": "Abu Dhabi",
  "POS 11": "Al Ain",
  "POS 14": "Al Ain",
  "POS 15": "Dubai",
  "POS 16": "Abu Dhabi",
  "POS 17": "Abu Dhabi", // verify: "Mushrif Coop" may be in Dubai
  "POS 19": "Dubai",
  "POS 37": "Abu Dhabi",
  "POS 38": "Abu Dhabi",
  "POS 43": "Abu Dhabi",
  "FTR 1": "Dubai",
  "FTR 2": "Dubai",
  "AL WARQA KITCHEN": "Dubai",
};

export const FACILITY = {
  QCS: "cold_store",
  PRODUCTION: "meat_factory",
  "POS 6": "butchery",
  "POS 10": "butchery",
  "POS 11": "butchery",
  "POS 15": "butchery",
  "POS 19": "kitchen",
  "FTR 1": "food_truck",
  "FTR 2": "food_truck",
  "AL WARQA KITCHEN": "cloud_kitchen",
};

export const FACILITY_LABEL = {
  cold_store: { en: "Cold store / warehouse", ar: "مستودع تبريد" },
  meat_factory: { en: "Meat factory", ar: "مصنع لحوم" },
  butchery: { en: "Butchery", ar: "ملحمة" },
  kitchen: { en: "Central kitchen", ar: "مطبخ مركزي" },
  cloud_kitchen: { en: "Cloud kitchen", ar: "مطبخ سحابي" },
  food_truck: { en: "Food truck", ar: "عربة طعام" },
  retail: { en: "Retail outlet", ar: "منفذ بيع" },
};

/** The city of a branch, or "" when unknown (grouped as "Unassigned"). */
export function areaOf(code) {
  return CITY[code] || "";
}

export function facilityOf(code) {
  return FACILITY[code] || "retail";
}

/** Visit types a checklist can be attached to. */
export const VISIT_TYPES = [
  { id: "periodic", en: "Periodic internal audit", ar: "تدقيق داخلي دوري" },
  { id: "halal", en: "Halal audit", ar: "تدقيق حلال" },
  { id: "receiving", en: "Receiving shipments", ar: "استلام الشحنات" },
];

/** Where the checklist for a visit lives. "" = no dedicated checklist yet. */
export function checklistRoute(visitType, branch) {
  if (visitType === "halal") return "/haccp-iso/internal-audit?type=halal";
  if (visitType === "periodic") return `/inspection/new?branch=${encodeURIComponent(branch || "")}`;
  return "";
}

/** The visit type that fits a facility by default (cold stores and factories also receive shipments). */
export function suggestedVisitType(facility) {
  return facility === "cold_store" || facility === "meat_factory" ? "receiving" : "periodic";
}
