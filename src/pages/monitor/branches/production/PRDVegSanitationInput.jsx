import React from "react";
import VegSanitationInput from "../pos19/pos19_inputs/VegSanitationInput";
import { useDocMeta, useReportFormRef } from "../_shared/reportRules";

const DOC_META_DEFAULT = {
  area: "PRODUCTION",
  title: "SANITATION RECORD (CCP) - PRODUCTION",
  controllingOfficer: "Production Officer",
};

export default function PRDVegSanitationInput() {
  const FORM_NO = useReportFormRef("prod_veg_sanitation_ccp", "TELT/PRD/QA/SR/1");
  const DOC_META = useDocMeta("prod_veg_sanitation_ccp", DOC_META_DEFAULT);
  return (
    <VegSanitationInput
      reportType="prod_veg_sanitation_ccp"
      branch="PRODUCTION"
      formRef={`${FORM_NO}`}
      reporter="production"
      docMeta={DOC_META}
      areaLabel="Production"
      showEntryDateTime={false}
      initialRowCount={1}
      allowRowDelete
      withChlorine
    />
  );
}
