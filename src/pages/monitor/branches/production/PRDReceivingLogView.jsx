// src/pages/monitor/branches/production/PRDReceivingLogView.jsx
// Production receiving log viewer — the POS 15 viewer with Production's type.
import React from "react";
import ReceivingLogView from "../pos15/POS15ReceivingLogView";

export default function PRDReceivingLogView() {
  return (
    <ReceivingLogView
      type="prod_receiving_log_butchery"
      branch="PRODUCTION"
      reporter="production"
      filePrefix="PRODUCTION"
    />
  );
}
