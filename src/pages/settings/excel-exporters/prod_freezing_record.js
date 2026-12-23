// Production freezing record (chilled → frozen) — same sheet shape as POS 19.

import { buildPos19Sheet } from "./_pos19_base";

const columns = [
  { key: "itemCode",      label: "Code",          width: 11 },
  { key: "productName",   label: "Product",       width: 22 },
  { key: "batchNo",       label: "Batch / Lot",   width: 18 },
  { key: "quantity",      label: "Qty (kg)",      width: 10 },
  { key: "productionDate",label: "Prod. Date",    width: 13 },
  { key: "chilledExpiry", label: "Chilled Exp.",  width: 13 },
  { key: "freezeDate",    label: "Start Date",    width: 13 },
  { key: "freezeTime",    label: "Start Time",    width: 11 },
  { key: "startTemp",     label: "Product °C",    width: 11 },
  { key: "method",        label: "Method",        width: 14 },
  { key: "freezerTemp",   label: "Freezer °C",    width: 11 },
  { key: "endDate",       label: "End Date",      width: 13 },
  { key: "endTime",       label: "End Time",      width: 11 },
  { key: "endTemp",       label: "Core °C",       width: 10 },
  { key: "frozenExpiry",  label: "Frozen Exp.",   width: 13 },
  { key: "relabelled",    label: "Relabelled",    width: 11 },
  { key: "remarks",       label: "Remarks / CA",  width: 24 },
];

export default async function build(wb, record, ctx) {
  return buildPos19Sheet(wb, record, ctx, {
    title: "Production — Freezing Record (Chilled Products)",
    formRef: "TELT/PROD/FR",
    columns,
  });
}
