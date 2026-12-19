import { buildPos19Sheet } from "./_pos19_base";

/* "22000 · NAME" — the item code glued to its product name. */
const codedName = (code, name) => {
  const c = String(code ?? "").trim();
  const n = String(name ?? "").trim();
  return c && n ? `${c} · ${n}` : c || n || "";
};

/* weight (or count) + the recipe share, as the branch view shows it */
const rawQty = (r) => {
  const w = String(r?.rawWeight ?? "").trim();
  if (!w) return "";
  const unit = r?.rawUnit && r.rawUnit !== "KG" ? r.rawUnit : "kg";
  const pct = String(r?.rawPct ?? "").trim();
  return pct ? `${w} ${unit} (${pct}%)` : `${w} ${unit}`;
};
const kg = (v) => (String(v ?? "").trim() ? `${v} kg` : "");

/* Same columns as the branch view (pos19/view pos 19/TraceabilityLogView),
   plus where the raw lot came from (receiving lot / older "supplier"). */
const columns = [
  { key: "batchId",        label: "Batch / Lot ID",          width: 18 },
  // The item code travels glued to its name, matching the branch view.
  { key: "rawName",        label: "Raw Material",            width: 30, get: (r) => codedName(r.rawCode, r.rawName) },
  { key: "origProdDate",   label: "Original Production Date", width: 14, get: (r) => r.origProdDate ?? r.productionDate },
  { key: "origExpDate",    label: "Original Expiry Date",    width: 14, get: (r) => r.origExpDate ?? r.expiryDate },
  { key: "openedDate",     label: "Opened Date",             width: 13 },
  { key: "bestBefore",     label: "Best Before Date",        width: 13 },
  { key: "rawWeight",      label: "Raw Qty (kg / unit, %)",  width: 16, get: rawQty },
  { key: "source",         label: "Recipe / Receiving Lot",  width: 30, get: (r) => [r.recipeCode && `Recipe ${r.recipeCode}`, r.recvRef || r.supplier].filter(Boolean).join(" · ") },
  { key: "finalProduct",   label: "Final Product",           width: 30, get: (r) => codedName(r.finalCode, r.finalProduct ?? r.finalName) },
  { key: "finalProdDate",  label: "Production Date",         width: 14 },
  { key: "finalExpDate",   label: "Expiry Date",             width: 14 },
  { key: "finalWeight",    label: "Final Weight",            width: 12, get: (r) => kg(r.finalWeight) },
];

export default async function build(wb, record, ctx) {
  return buildPos19Sheet(wb, record, ctx, {
    title: "Traceability Log",
    formRef: "FS-QM/REC/TL",
    columns,
    extraFooter: (p) => ({ checkedBy: p.checkedBy || "", verifiedBy: p.verifiedBy || "" }),
  });
}
