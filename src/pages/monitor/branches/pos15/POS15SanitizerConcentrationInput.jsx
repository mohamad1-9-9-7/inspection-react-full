import React from "react";
import SanitizerInput from "../pos19/pos19_inputs/SanitizerConcentrationVerificationInput";
import { useReportFormRef } from "../_shared/reportRules";

export default function POS15SanitizerConcentrationInput() {
  const FORM_NO = useReportFormRef("pos15_sanitizer_concentration", "FS-HACCP/POS15/SAN/08");
  return <SanitizerInput reportType="pos15_sanitizer_concentration" branch="POS 15" formRef={`${FORM_NO}`} reporter="pos15" />;
}
