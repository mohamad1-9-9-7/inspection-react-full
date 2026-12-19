// Production receiving log — filled on the same shared form as POS 15, so it
// prints with the POS 15 column list under its own branch title.
import { makeFtrReceivingBuilder } from "./_ftr_receiving";
import { COLS } from "./pos15_receiving_log_butchery";

export default makeFtrReceivingBuilder("Production", {
  cols: COLS,
  documentNo: (p) => p.formRef || "FSMS/BR/F01A",
});
