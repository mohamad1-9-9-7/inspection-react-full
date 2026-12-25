import React from "react";
import SanitizerView from "../pos19/view/SanitizerConcentrationVerificationView";
import { useReportFormRef } from "../_shared/reportRules";

export default function PRDSanitizerConcentrationView() {
  const FORM_NO = useReportFormRef("prod_sanitizer_concentration", "FS-HACCP/PRD/SAN/08");
  return <SanitizerView reportType="prod_sanitizer_concentration" branch="PRODUCTION" formRef={`${FORM_NO}`} reporter="production" exportPrefix="PRODUCTION_SanitizerConc" branchLabel="PRODUCTION" />;
}
