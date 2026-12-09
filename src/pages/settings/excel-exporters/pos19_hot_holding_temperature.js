import { buildPos19Sheet } from "./_pos19_base";
import { sheetSlotCount } from "../../monitor/branches/pos19/_shared/hotHoldingSlots";

// Readings are t1…tN (one per check, as many as the day had) — the sheet
// gets as many reading columns as the busiest row of this record.
function columnsFor(record) {
  const n = sheetSlotCount(record?.payload?.entries);
  return [
    { key: "foodItemCode", label: "Item Code",  width: 12 },
    { key: "foodItem",     label: "Food Item",   width: 20 },
    { key: "targetTemp",   label: "Target Temp", width: 12 },
    ...Array.from({ length: n }, (_, i) => [
      { key: `t${i + 1}_time`, label: `Reading ${i + 1} Time`, width: 12 },
      { key: `t${i + 1}_temp`, label: `Reading ${i + 1} °C`,   width: 12 },
    ]).flat(),
    { key: "correctiveAction", label: "Corrective Action", width: 22 },
    { key: "checkedBy",        label: "Checked by",        width: 16 },
  ];
}

export default async function build(wb, record, ctx) {
  return buildPos19Sheet(wb, record, ctx, {
    title: "Hot Holding Temperature Log",
    formRef: "FS-HACCP/POS19/HHT/07",
    columns: columnsFor(record),
    cellWarn: ({ value, key }) => {
      if (!/_temp$/.test(key)) return;
      const n = parseFloat(value);
      if (!isNaN(n) && n < 60) return "red";
    },
  });
}
