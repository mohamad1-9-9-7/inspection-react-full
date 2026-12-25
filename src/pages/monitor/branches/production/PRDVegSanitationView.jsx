import React from "react";
import VegSanitationView from "../pos19/view/VegSanitationView";
import { useReportFormRef } from "../_shared/reportRules";

export default function PRDVegSanitationView() {
  const FORM_NO = useReportFormRef("prod_veg_sanitation_ccp", "TELT/PRD/QA/SR/1");
  return (
    <VegSanitationView
      reportType="prod_veg_sanitation_ccp"
      branch="PRODUCTION"
      formRef={`${FORM_NO}`}
      reporter="production"
      exportPrefix="PRODUCTION_VegSanitation"
      branchLabel="PRODUCTION"
      areaLabel="Production"
      showEntryDateTime={false}
    />
  );
}
