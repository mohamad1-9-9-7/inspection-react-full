// src/pages/monitor/branches/production/PRDReceivingLogInput.jsx
// Production receiving log (تقرير استلام المنتجات) — the shared form every
// branch uses: delivery blocks with supplier / invoice / receiver / vehicle °C
// above each table, one record per day. See _shared/ReceivingLogForm.jsx.
import React from "react";
import ReceivingLogForm from "../_shared/ReceivingLogForm";

export default function PRDReceivingLogInput() {
  return (
    <ReceivingLogForm
      branch="PRODUCTION"
      type="prod_receiving_log_butchery"
      reporter="production"
      documentNo="FSMS/BR/F01A"
    />
  );
}
