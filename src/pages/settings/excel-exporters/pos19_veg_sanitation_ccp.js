import { buildPos19Sheet } from "./_pos19_base";
import { CHLORINE, concOf, concStatus, concText, sanitizerOf } from "../../monitor/branches/pos19/pos19_inputs/vegSanitizers";

const columns = [
  { key: "date",             label: "Date",                    width: 12 },
  { key: "time",             label: "Time",                    width: 10 },
  { key: "productDetails",   label: "RM / Product Details",    width: 24 },
  { key: "quantitySanitized", label: "Quantity Sanitized",     width: 15 },
  { key: "contactTime",      label: "Contact Time",            width: 13 },
  { key: "peratekConc",      label: "Sanitizer / Conc. (ppm)", width: 20, get: (row) => concText(row) },
  { key: "remarks",          label: "Remarks / CA",            width: 22 },
  { key: "verifiedBy",       label: "Verified By / Signature", width: 18 },
];

export default async function build(wb, record, ctx) {
  return buildPos19Sheet(wb, record, ctx, {
    title: "Sanitation Record (CCP) — Vegetables / Fruits",
    formRef: "TELT/CK/QA/SR/1",
    subtitle: `Required: Peratek 60–80 ppm · back-up chlorine tablets ${CHLORINE.min}–${CHLORINE.max} ppm (rinse before & after)`,
    columns,
    cellWarn: ({ key, row }) => {
      if (key !== "peratekConc") return;
      const st = concStatus(sanitizerOf(row), concOf(row));
      if (!st) return;
      return st.key === "ok" ? "green" : "red";
    },
  });
}
