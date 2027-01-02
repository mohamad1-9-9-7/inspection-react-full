// src/pages/monitor/branches/ftr2/FTR2ReportView.jsx
// FTR 2 - Daily Viewer Hub.
import React, { lazy, Suspense } from "react";
import BranchDailyView from "../_shared/BranchDailyView";
import BranchDashboard from "../_shared/BranchDashboard";
import FTR2UnifiedReportView from "./FTR2UnifiedReportView";
import FTR2ReceivingLogView from "./FTR2ReceivingLogView";
import { lazyRejectionView } from "../_shared/receivingRejectionTabs";
import useCoolerStatus from "../_shared/coolerStatus/useCoolerStatus";
import { isOffSlot, limitsText, reasonText } from "../_shared/coolerStatus/coolerStatusCore";

// Same tasting viewer as FTR 1, on FTR 2's own report types.
const FoodTastingView = lazy(() => import("../ftr1/FTR1FoodTastingView"));

const ReceivingRejectionView = lazyRejectionView("FTR 2", "ftr2");

const DASH_TYPES = [
  { type: "ftr2_temperature", key: "temperature", icon: "🌡️", titleEn: "Temperature Log", titleAr: "Temperature Log", accent: "#3b82f6" },
  { type: "ftr2_daily_cleanliness", key: "cleanliness", icon: "🧹", titleEn: "Daily Cleanliness", titleAr: "Daily Cleanliness", accent: "#22c55e" },
  { type: "ftr2_oil_calibration", key: "oil", icon: "🛢️", titleEn: "Oil Calibration", titleAr: "Oil Calibration", accent: "#f59e0b" },
  { type: "ftr2_personal_hygiene", key: "hygiene", icon: "🧑‍🔬", titleEn: "Personal Hygiene", titleAr: "Personal Hygiene", accent: "#0ea5e9" },
  { type: "ftr2_receiving_log_butchery", key: "receiving", icon: "🚚", titleEn: "Receiving Log", titleAr: "Receiving Log", accent: "#a855f7" },
  { type: "ftr2_receiving_rejection", key: "rejection", icon: "🚫", titleEn: "Receiving Rejection", titleAr: "Receiving Rejection", accent: "#dc2626" },
  { type: "ftr2_food_tasting", key: "tasting", icon: "👅", titleEn: "Food Tasting", titleAr: "تقرير التذوق", accent: "#d97706" },
  { type: "ftr2_cooking_temperature_log", key: "cook", icon: "🍳", titleEn: "Cooking Temperature", titleAr: "Cooking Temperature", accent: "#e11d48" },
];

/* Same order as the paper sheet / input form. Older records (before the
   "Fit for food handling" change) carry the two health columns as C/NC. */
const HYGIENE_COLUMNS = [
  { key: "empNo", label: "Employee No." },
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

/* Temperature: one column per reading time, in clock order. The times come
   from the record (payload.times, plus any an older sheet used), because the
   generic order put 11:00 AM and 8:00 AM after 10:00 PM. */
const clockMinutes = (t) => {
  const m = String(t).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return Infinity;
  return ((Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)) * 60 + Number(m[2]);
};
/** "Paused — Maintenance / Breakdown" for a unit that was off that day (the column drops when none was). */
const unitStatusText = (row) => {
  const s = row?.unitStatus;
  if (!s) return "";
  return [s.status === "disabled" ? "Out of service" : "Paused", reasonText(s.reason)].filter(Boolean).join(" — ");
};
const temperatureColumns = (payload) => {
  const times = new Set(Array.isArray(payload?.times) ? payload.times : []);
  (payload?.coolers || []).forEach((c) => Object.keys(c?.temps || {}).forEach((t) => times.add(t)));
  const ordered = [...times].filter((t) => t !== "Corrective Action").sort((a, b) => clockMinutes(a) - clockMinutes(b));
  return [
    { key: "name", label: "Cooler", always: true },
    { key: "unitStatus", label: "Status", get: unitStatusText },
    { key: "limits", label: "Limits", get: (row) => (row?.limits ? limitsText(row.limits) : "") },
    ...ordered.map((t) => ({ key: `temps.${t}`, label: t, get: (row) => row?.temps?.[t] || (isOffSlot(row, t) ? "Off" : "") })),
    { key: "remarks", label: "Remarks", get: (row) => row?.remarks || row?.temps?.["Corrective Action"] },
  ];
};

/* The units' status as the log has it now: one may have been paused after the save. */
function TemperatureLog() {
  const { onRecord } = useCoolerStatus("ftr2_temperature");
  return (
    <FTR2UnifiedReportView
      type="ftr2_temperature"
      title="Temperature Log"
      documentTitle="Temperature Control Record"
      accent="#3b82f6"
      columns={temperatureColumns}
      prepare={onRecord}
    />
  );
}

/* Daily Cleanliness: Sl-No is the item letter (a, b, c…) under its section
   heading, as on the sheet — not separate "Sec no" / "Section" columns. */
const CLEANLINESS_COLUMNS = [
  { key: "subLetter", label: "Sl-No" },
  { key: "item", label: "General Cleaning", always: true },
  { key: "status", label: "C / NC" },
  { key: "observation", label: "Observation" },
  { key: "informed", label: "Informed To" },
  { key: "remarks", label: "Remarks & CA" },
];

const OIL_COLUMNS = [
  { key: "date", label: "Date", always: true },
  { key: "result", label: "Evaluation Results" },
  { key: "action", label: "Corrective Action" },
  { key: "checkedBy", label: "Checked By" },
  { key: "verifiedBy", label: "Verified By" },
];

const COOKING_COLUMNS = [
  { key: "date", label: "Date" },
  { key: "timeOfCooking", label: "Time of Cooking" },
  { key: "foodName", label: "Name of the Food", always: true },
  { key: "coreTemp", label: "Core Temp (°C)" },
  { key: "holdTime", label: "Time" },
  { key: "correctiveAction", label: "Corrective Action" },
  { key: "checkedBy", label: "Checked By" },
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
    element: <TemperatureLog />,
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
        columns={CLEANLINESS_COLUMNS}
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
        columns={OIL_COLUMNS}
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
        rowNumbers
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
        columns={COOKING_COLUMNS}
        rowNumbers
      />
    ),
  },
  {
    key: "tasting",
    icon: "👅",
    label: "Food Tasting",
    element: (
      <Suspense fallback={<div style={{ padding: 16 }}>Loading Food Tasting…</div>}>
        <FoodTastingView site="ftr2" />
      </Suspense>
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
