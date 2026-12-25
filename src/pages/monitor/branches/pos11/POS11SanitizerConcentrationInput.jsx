import React from "react";
import SanitizerInput from "../pos19/pos19_inputs/SanitizerConcentrationVerificationInput";
import { useReportFormRef } from "../_shared/reportRules";

export default function POS11SanitizerConcentrationInput() {
  const FORM_NO = useReportFormRef("pos11_sanitizer_concentration", "FS-HACCP/POS11/SAN/08");
  return <SanitizerInput reportType="pos11_sanitizer_concentration" branch="POS 11" formRef={`${FORM_NO}`} reporter="pos11" />;
}
