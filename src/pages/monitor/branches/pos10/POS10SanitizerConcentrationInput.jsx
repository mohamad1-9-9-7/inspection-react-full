import React from "react";
import SanitizerInput from "../pos19/pos19_inputs/SanitizerConcentrationVerificationInput";
import { useReportFormRef } from "../_shared/reportRules";

export default function POS10SanitizerConcentrationInput() {
  const FORM_NO = useReportFormRef("pos10_sanitizer_concentration", "FS-HACCP/POS10/SAN/08");
  return <SanitizerInput reportType="pos10_sanitizer_concentration" branch="POS 10" formRef={`${FORM_NO}`} reporter="pos10" />;
}
