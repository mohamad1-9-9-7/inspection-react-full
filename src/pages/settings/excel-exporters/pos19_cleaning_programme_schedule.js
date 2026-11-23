import { buildPos19Sheet } from "./_pos19_base";

/* The sheet saves its rows under `payload.schedule` (one record per month).
   The old columns (area / chemicalUsed / concentration …) never matched any
   saved field, so every month exported as "No entries." */
const proposed = (r) =>
  ["W1", "W2", "W3", "W4"]
    .map((w) => (r?.proposed?.[w] ? `${w}: ${r.proposed[w]}` : ""))
    .filter(Boolean)
    .join("  ");

const columns = [
  { key: "item",           label: "Item / Area",           width: 24 },
  { key: "frequency",      label: "Frequency",             width: 16 },
  { key: "equipment",      label: "Equipment / Chemical",  width: 40 },
  { key: "method",         label: "Cleaning Method",       width: 48 },
  { key: "proposed",       label: "Proposed (W1–W4)",      width: 30, get: (r) => proposed(r) },
  { key: "dateOfCleaning", label: "Date of Cleaning",      width: 14 },
  { key: "cleanedBy",      label: "Cleaned By",            width: 18 },
  { key: "monitoredBy",    label: "Monitored By",          width: 18 },
];

export default async function build(wb, record, ctx) {
  return buildPos19Sheet(wb, record, ctx, {
    title: "Cleaning Programme Schedule",
    formRef: "FS-HACCP/POS19/CPS/15",
    subtitle: `Month: ${record?.payload?.month || "-"}`,
    columns,
    getRows: (p) => p.schedule,
  });
}
