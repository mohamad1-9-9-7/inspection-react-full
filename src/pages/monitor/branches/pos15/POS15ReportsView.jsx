// src/pages/monitor/branches/pos15/POS15ReportsView.jsx
// POS 15 — Daily Viewer Hub (unified design).
import React, { lazy } from "react";
import BranchDailyView from "../_shared/BranchDailyView";
import { lazyRejectionView } from "../_shared/receivingRejectionTabs";
import BranchDashboard from "../_shared/BranchDashboard";

const POS15DailyCleaningView                  = lazy(() => import("./POS15DailyCleaningView"));
const POS15PersonalHygieneView                = lazy(() => import("./POS15PersonalHygieneView"));
const POS15TemperatureView                    = lazy(() => import("./POS15TemperatureView"));
const POS15ReceivingLogView                   = lazy(() => import("./POS15ReceivingLogView"));
const POS15TraceabilityLogView                = lazy(() => import("./POS15TraceabilityLogView"));
const POS15EquipmentInspectionSanitizingView  = lazy(() => import("./POS15EquipmentInspectionSanitizingLogView"));
const POS15PestControlView                    = lazy(() => import("./POS15PestControlView"));
const POS15SanitizerView                      = lazy(() => import("./POS15SanitizerConcentrationView"));
const ReceivingRejectionView = lazyRejectionView("POS 15", "pos15");

const DASH_TYPES = [
  { type: "pos15_daily_cleanliness",      key: "cleanliness",  icon: "🧹",     titleEn: "Daily Cleaning",          titleAr: "التنظيف اليومي",      accent: "#22c55e" },
  { type: "pos15_personal_hygiene",       key: "hygiene",      icon: "🧑‍🔬", titleEn: "Personal Hygiene",        titleAr: "النظافة الشخصية",     accent: "#0ea5e9" },
  { type: "pos15_temperature",            key: "temperature",  icon: "🌡️",    titleEn: "Temperature Log",         titleAr: "سجل الحرارة",          accent: "#3b82f6" },
  { type: "pos15_receiving_log_butchery", key: "receiving",    icon: "📥",     titleEn: "Receiving Log",           titleAr: "سجل الاستلام",         accent: "#a855f7" },
  { type: "pos15_receiving_rejection", key: "rejection", icon: "🚫", titleEn: "Receiving Rejection", titleAr: "رفض استلام المنتج", accent: "#dc2626" },
  { type: "pos15_traceability_log",       key: "traceability", icon: "🧬",     titleEn: "Traceability Log",        titleAr: "سجل التتبع",           accent: "#8b5cf6" },
  { type: "pos15_equipment_inspection",   key: "equip_sanit",  icon: "🧪",     titleEn: "Equipment Inspection",    titleAr: "فحص المعدات",          accent: "#f59e0b" },
  { type: "pos15_pest_control",           key: "pest",         icon: "🪲",     titleEn: "Pest Control",            titleAr: "مكافحة الآفات",        accent: "#b45309" },
  { type: "pos15_sanitizer_concentration", key: "sanitizer", icon: "🧴", titleEn: "Sanitizer Concentration", titleAr: "تركيز المعقم", accent: "#0891b2" },
];

const TABS = [
  { key: "overview", icon: "📊", label: "Overview", labelAr: "نظرة عامة",
    element: <BranchDashboard branchName="POS 15" branchNameAr="فرع POS 15" reportTypes={DASH_TYPES} accent="#8b5cf6" />
  },
  { key: "cleanliness",  icon: "🧹",     label: "Daily Cleaning", labelAr: "التنظيف اليومي",                       element: <POS15DailyCleaningView /> },
  { key: "hygiene",      icon: "🧑‍🔬", label: "Personal Hygiene", labelAr: "النظافة الشخصية",                    element: <POS15PersonalHygieneView /> },
  { key: "temperature",  icon: "🌡️",    label: "Temperature Log", labelAr: "سجل الحرارة",                      element: <POS15TemperatureView /> },
  { key: "receiving",    icon: "📥",     label: "Receiving Log", labelAr: "سجل الاستلام",                        element: <POS15ReceivingLogView /> },
  { key: "rejection", icon: "🚫", label: "Receiving Rejection", labelAr: "رفض استلام المنتج", element: <ReceivingRejectionView /> },
  { key: "traceability", icon: "🧬",     label: "Traceability Log", labelAr: "سجل التتبع",                     element: <POS15TraceabilityLogView /> },
  { key: "equip_sanit",  icon: "🧪",     label: "Equipment Inspection & Sanitizing", labelAr: "فحص المعدات",    element: <POS15EquipmentInspectionSanitizingView /> },
  { key: "pest",         icon: "🪲",     label: "Pest Control", labelAr: "مكافحة الآفات",                         element: <POS15PestControlView /> },
  { key: "sanitizer",    icon: "🧴",     label: "Sanitizer Concentration", labelAr: "تركيز المعقم",               element: <POS15SanitizerView /> },
];

export default function POS15ReportsView() {
  return (
    <BranchDailyView
      branchCode="POS-15"
      title="عرض تقارير<br/>الفرع"
      subtitle="Daily Viewer Hub"
      tabs={TABS}
      defaultTabKey="overview"
    />
  );
}
