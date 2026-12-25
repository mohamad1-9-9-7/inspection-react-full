import React from "react";
import SanitizerView from "../pos19/view/SanitizerConcentrationVerificationView";
import { useReportFormRef } from "../_shared/reportRules";

export default function POS11SanitizerConcentrationView() {
  const FORM_NO = useReportFormRef("pos11_sanitizer_concentration", "FS-HACCP/POS11/SAN/08");
  return <SanitizerView reportType="pos11_sanitizer_concentration" branch="POS 11" formRef={`${FORM_NO}`} reporter="pos11" exportPrefix="POS11_SanitizerConc" branchLabel="POS 11" />;
}
