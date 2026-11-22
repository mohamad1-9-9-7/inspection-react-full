import { buildPos19Sheet } from "./_pos19_base";
import { makeFtrCleanBuilder } from "./_ftr_clean";

// Since Nov 2026 the sheet is the branches' sections → items (C / NC) checklist.
const buildSections = makeFtrCleanBuilder("Al Warqa Kitchen");

const AREAS = [
  { key: "floorWallsDrains",   label: "Floor/Walls/Drains" },
  { key: "chillersFreezer",    label: "Chillers/Freezer" },
  { key: "cookingArea",        label: "Cooking Area" },
  { key: "preparationArea",    label: "Preparation Area" },
  { key: "packingArea",        label: "Packing Area" },
  { key: "frontUnderCounters", label: "Front & Under Counters" },
  { key: "handWashingStation", label: "Hand Washing Station" },
  { key: "equipments",         label: "Equipments" },
  { key: "utensils",           label: "Utensils" },
  { key: "worktopTables",      label: "Worktop Tables" },
  { key: "kitchenHoodFilters", label: "Kitchen Hood Filters" },
];

const columns = [
  { key: "cleanerName", label: "Cleaner Name", width: 18 },
  { key: "time",        label: "Time",         width: 10 },
  ...AREAS.map((a) => ({ key: a.key, label: a.label, width: 16 })),
  { key: "correctiveAction", label: "Corrective Action", width: 22 },
];

export default async function build(wb, record, ctx) {
  if (record?.payload?.layout === "sections") {
    // the shared builder reads informedTo; ours is "informed"
    const entries = (record.payload.entries || []).map((e) => ({ ...e, informedTo: e.informedTo ?? e.informed, letter: e.subLetter, item: e.item || e.section }));
    return buildSections(wb, { ...record, payload: { ...record.payload, entries } }, ctx);
  }
  return buildPos19Sheet(wb, record, ctx, {
    title: "Daily Cleaning Checklist (Butchery)",
    formRef: "FS-HACCP/POS19/CLN/01",
    subtitle: (p) => `Branch: POS 19  |  Date: ${p.reportDate || ""}  |  LEGEND: (√) Satisfactory  ·  (✗) Needs Improvement`,
    columns,
    cellWarn: ({ value, key }) => {
      if (key === "cleanerName" || key === "time" || key === "correctiveAction") return;
      const s = String(value || "").trim();
      if (s === "√") return "green";
      if (s === "✗") return "red";
    },
  });
}
