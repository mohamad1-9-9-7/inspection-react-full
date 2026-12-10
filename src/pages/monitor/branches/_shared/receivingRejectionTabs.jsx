// src/pages/monitor/branches/_shared/receivingRejectionTabs.jsx
// Lazy Receiving Rejection input / view for one branch, ready to drop into
// that branch's input layout (Component) or reports hub (element).
import React, { lazy } from "react";
import { rejectionType } from "./receivingRejection";

export const lazyRejectionInput = (branch, prefix, documentNo) =>
  lazy(() =>
    import("./ReceivingRejectionForm").then(({ default: Form }) => ({
      default: function BranchRejectionInput() {
        return <Form branch={branch} type={rejectionType(prefix)} reporter={prefix} {...(documentNo ? { documentNo } : {})} />;
      },
    }))
  );

export const lazyRejectionView = (branch, prefix) =>
  lazy(() =>
    import("./ReceivingRejectionView").then(({ default: View }) => ({
      default: function BranchRejectionView() {
        return <View branch={branch} type={rejectionType(prefix)} />;
      },
    }))
  );
