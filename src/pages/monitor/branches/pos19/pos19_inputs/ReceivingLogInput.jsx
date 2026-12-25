// src/pages/monitor/branches/pos19/pos19_inputs/ReceivingLogInput.jsx
// POS 19 receiving log — the shared form every branch uses (POS 6 design:
// header, guidance, delivery blocks with supplier / invoice / receiver /
// vehicle °C above each table). See _shared/ReceivingLogForm.jsx.
// The sign-off is the Al Warqa Kitchen one: "Checked by" = employee number →
// locked name from the Staff Directory, plus a "Verified by" box.
import React, { useState } from "react";
import ReceivingLogForm from "../../_shared/ReceivingLogForm";
import { usePos19CheckedBy, SignOffFooter } from "../_shared/pos19EntryKit";
import { useReportFormRef } from "../../_shared/reportRules";

export default function ReceivingLogInput() {
  const FORM_NO = useReportFormRef("pos19_receiving_log_butchery", "FS-HACCP/Al Warqa Kitchen/RCV/06");
  const sig = usePos19CheckedBy();
  const [verifiedBy, setVerifiedBy] = useState("");

  const signatures = {
    errors: [...sig.errors, ...(verifiedBy.trim() ? [] : ["Verified by: enter a name."])],
    fields: () => ({ ...sig.fields(), verifiedBy: verifiedBy.trim() }),
    load: (p = {}) => {
      // older sheets kept the typed receiver as "receivedBy"
      sig.load({ ...p, checkedBy: p.checkedBy || p.receivedBy || "" });
      setVerifiedBy(p.verifiedBy || "");
    },
    reset: () => { sig.reset(); setVerifiedBy(""); },
    render: () => <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />,
  };

  return (
    <ReceivingLogForm
      branch="POS 19"
      type="pos19_receiving_log_butchery"
      reporter="pos19"
      documentNo={`${FORM_NO}`}
      signatures={signatures}
    />
  );
}
