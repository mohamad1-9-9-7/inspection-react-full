// src/pages/monitor/branches/ftr1/FTR1ReceivingLog.jsx
// FTR 1 receiving log — the shared form every branch uses (POS 6 design:
// header, guidance, delivery blocks with supplier / invoice / receiver /
// vehicle °C above each table). See _shared/ReceivingLogForm.jsx.
import React from "react";
import ReceivingLogForm from "../_shared/ReceivingLogForm";
import { useStaffDirectory } from "../_shared/staffRegistry";
import { useFtrSignatures, FtrSignatureBlock } from "./ftr1Signatures";
import { useReportFormRef } from "../_shared/reportRules";

/* Food trucks also record the vehicle plate (the DM approval no. was dropped,
   Nov 2026 — older records keep theirs). */
const DM_FIELD = [
  { key: "vehicleNo", label: "Vehicle no.", labelAr: "رقم السيارة" },
];
/* The truck is supplied by the company itself; still editable per delivery. */
const DEFAULT_SUPPLIER = "Trans Emirates Livestock Meat Trading LLC";

export default function FTR1ReceivingLog() {
  const FORM_NO = useReportFormRef("ftr1_receiving_log_butchery", "TELT/QC/RECLOG/01");
  // FTR 1 signature pattern: Created by / Checked By by employee number,
  // Verified by (QA) pre-filled.
  const sig = useFtrSignatures(useStaffDirectory(), { verifiedKey: "verifiedBy" });
  return (
    <ReceivingLogForm
      branch="FTR 1"
      type="ftr1_receiving_log_butchery"
      reporter="ftr1"
      documentNo={`${FORM_NO}`}
      photos
      extraFields={DM_FIELD}
      rowPhotos
      productWidth={420}
      hideCols={["countryOfOrigin"]}
      defaultSupplier={DEFAULT_SUPPLIER}
      signatures={{ ...sig, render: () => <FtrSignatureBlock sig={sig} /> }}
    />
  );
}
