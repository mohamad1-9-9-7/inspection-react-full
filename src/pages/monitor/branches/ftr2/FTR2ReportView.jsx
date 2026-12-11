// src/pages/monitor/branches/ftr2/FTR2ReportView.jsx
// FTR 2 - Daily Viewer Hub.
import React from "react";
import BranchDailyView from "../_shared/BranchDailyView";
import BranchDashboard from "../_shared/BranchDashboard";
import FTR2UnifiedReportView from "./FTR2UnifiedReportView";
import FTR2ReceivingLogView from "./FTR2ReceivingLogView";
import { lazyRejectionView } from "../_shared/receivingRejectionTabs";

const ReceivingRejectionView = lazyRejectionView("FTR 2", "ftr2");

const DASH_TYPES = [
  { type: "ftr2_temperature", key: "temperature", icon: "🌡️", titleEn: "Temperature Log", titleAr: "Temperature Log", accent: "#3b82f6" },
  { type: "ftr2_daily_cleanliness", key: "cleanliness", icon: "🧹", titleEn: "Daily Cleanliness", titleAr: "Daily Cleanliness", accent: "#22c55e" },
  { type: "ftr2_oil_calibration", key: "oil", icon: "🛢️", titleEn: "Oil Calibration", titleAr: "Oil Calibration", accent: "#f59e0b" },
  { type: "ftr2_personal_hygiene", key: "hygiene", icon: "🧑‍🔬", titleEn: "Personal Hygiene", titleAr: "Personal Hygiene", accent: "#0ea5e9" },
  { type: "ftr2_receiving_log_butchery", key: "receiving", icon: "🚚", titleEn: "Receiving Log", titleAr: "Receiving Log", accent: "#a855f7" },
  { type: "ftr2_receiving_rejection", key: "rejection", icon: "🚫", titleEn: "Receiving Rejection", titleAr: "Receiving Rejection", accent: "#dc2626" },
  { type: "ftr2_cooking_temperature_log", key: "cook", icon: "🍳", titleEn: "Cooking Temperature", titleAr: "Cooking Temperature", accent: "#e11d48" },
];

/* Same order as the paper sheet / input form. Older records (before the
   "Fit for food handling" change) carry the two health columns as C/NC. */
const HYGIENE_COLUMNS = [
  { key: "name", label: "Employee Name", always: true },
  { key: "Nails", label: "Nails" },
  { key: "Hair", label: "Hair" },
  { key: "Not wearing Jewelry", label: "Not wearing Jewelry" },
  { key: "Wearing Clean Cloth/Hair Net/Hand Glove/Face masks/Shoe", label: "Clean Cloth / Hair Net / Gloves / Mask / Shoes" },
  { key: "Communicable Disease", label: "Communicable Disease" },
  { key: "Open wounds/sores & cut", label: "Open Wounds / Sores & Cuts" },
  { key: "fitForFoodHandling", label: "Fit for Food Handling?" },
  { key: "reasonCommunicableDisease", label: "If No: Communicable Disease" },
  { key: "reasonOpenWound", label: "If No: Open Wound" },
  { key: "reasonOther", label: "If No: Other" },
  { key: "remarks", label: "Remarks / Corrective Action" },
];

const TABS = [
  {
    key: "overview",
    icon: "📊",
    label: "Overview",
    element: (
      <BranchDashboard
        branchName="FTR 2"
        branchNameAr="FTR 2"
        reportTypes={DASH_TYPES}
        accent="#f97316"
      />
    ),
  },
  {
    key: "temperature",
    icon: "🌡️",
    label: "Temperature Log",
    element: (
      <FTR2UnifiedReportView
        type="ftr2_temperature"
        title="Temperature Log"
        documentTitle="Temperature Control Record"
        accent="#3b82f6"
      />
    ),
  },
  {
    key: "cleanliness",
    icon: "🧹",
    label: "Daily Cleanliness",
    element: (
      <FTR2UnifiedReportView
        type="ftr2_daily_cleanliness"
        title="Daily Cleanliness"
        documentTitle="Daily Cleanliness Checklist"
        accent="#22c55e"
      />
    ),
  },
  {
    key: "oil",
    icon: "🛢️",
    label: "Oil Calibration",
    element: (
      <FTR2UnifiedReportView
        type="ftr2_oil_calibration"
        title="Oil Calibration"
        documentTitle="Oil Calibration Record"
        accent="#f59e0b"
      />
    ),
  },
  {
    key: "hygiene",
    icon: "🧑‍🔬",
    label: "Personal Hygiene",
    element: (
      <FTR2UnifiedReportView
        type="ftr2_personal_hygiene"
        title="Personal Hygiene"
        documentTitle="Personal Hygiene Checklist"
        accent="#0ea5e9"
        columns={HYGIENE_COLUMNS}
      />
    ),
  },
  {
    key: "receiving",
    icon: "🚚",
    label: "Receiving Log",
    element: <FTR2ReceivingLogView />,
  },
  {
    key: "rejection",
    icon: "🚫",
    label: "Receiving Rejection",
    element: <ReceivingRejectionView />,
  },
  {
    key: "cook",
    icon: "🍳",
    label: "Cooking Temperature",
    element: (
      <FTR2UnifiedReportView
        type="ftr2_cooking_temperature_log"
        title="Cooking Temperature"
        documentTitle="Cooking Temperature Log"
        accent="#e11d48"
      />
    ),
  },
];

export default function FTR2ReportView() {
  return (
    <BranchDailyView
      branchCode="FTR-2"
      title="FTR 2<br/>Reports"
      subtitle="Daily Viewer Hub"
      tabs={TABS}
      defaultTabKey="overview"
      direction="ltr"
    />
  );
}
