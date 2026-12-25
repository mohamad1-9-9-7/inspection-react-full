import React from "react";
import SanitizerView from "../pos19/view/SanitizerConcentrationVerificationView";
import { useReportFormRef } from "../_shared/reportRules";

export default function POS15SanitizerConcentrationView() {
  const FORM_NO = useReportFormRef("pos15_sanitizer_concentration", "FS-HACCP/POS15/SAN/08");
  return <SanitizerView reportType="pos15_sanitizer_concentration" branch="POS 15" formRef={`${FORM_NO}`} reporter="pos15" exportPrefix="POS15_SanitizerConc" branchLabel="POS 15" />;
}
