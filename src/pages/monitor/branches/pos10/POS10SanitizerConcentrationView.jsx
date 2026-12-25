import React from "react";
import SanitizerView from "../pos19/view/SanitizerConcentrationVerificationView";
import { useReportFormRef } from "../_shared/reportRules";

export default function POS10SanitizerConcentrationView() {
  const FORM_NO = useReportFormRef("pos10_sanitizer_concentration", "FS-HACCP/POS10/SAN/08");
  return <SanitizerView reportType="pos10_sanitizer_concentration" branch="POS 10" formRef={`${FORM_NO}`} reporter="pos10" exportPrefix="POS10_SanitizerConc" branchLabel="POS 10" />;
}
