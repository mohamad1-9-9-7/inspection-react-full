import React from "react";
import SanitizerInput from "../pos19/pos19_inputs/SanitizerConcentrationVerificationInput";
import { useReportFormRef } from "../_shared/reportRules";

export default function PRDSanitizerConcentrationInput() {
  const FORM_NO = useReportFormRef("prod_sanitizer_concentration", "FS-HACCP/PRD/SAN/08");
  return <SanitizerInput reportType="prod_sanitizer_concentration" branch="PRODUCTION" formRef={`${FORM_NO}`} reporter="production" />;
}
