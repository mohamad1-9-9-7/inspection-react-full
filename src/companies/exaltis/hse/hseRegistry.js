// src/companies/exaltis/hse/hseRegistry.js
// The HSE hub's groups and tiles: every EXALTIS HSE form, the existing HSE Log
// (kept, so earlier logs stay reachable) and the KPI page.
import { lazy } from "react";
import { HSE_CONFIGS_A } from "./hseConfigsA";
import { HSE_CONFIGS_B } from "./hseConfigsB";

export const HSE_GROUPS = [
  { key: "framework", en: "Framework & registers", ar: "الإطار والسجلات" },
  { key: "incidents", en: "Incidents & actions", ar: "الحوادث والإجراءات" },
  { key: "daily", en: "Operational logs", ar: "السجلات التشغيلية" },
  { key: "fire", en: "Fire & emergency", ar: "الحريق والطوارئ" },
  { key: "equipment", en: "Equipment", ar: "المعدات" },
  { key: "people", en: "People & training", ar: "الأفراد والتدريب" },
  { key: "reports", en: "Reports & KPIs", ar: "التقارير والمؤشرات" },
];

const HSE_LOG_INPUT = lazy(() =>
  import("../reports/SweetsDailyLog").then((m) => ({ default: m.inputFor("sweets_hse_log") }))
);
const HSE_LOG_VIEW = lazy(() =>
  import("../reports/SweetsDailyLog").then((m) => ({ default: m.viewFor("sweets_hse_log") }))
);
const HSE_KPI_PAGE = lazy(() => import("./HSEKpiPage"));

const recordTile = (config) => ({
  key: config.key,
  group: config.group,
  icon: config.icon,
  accent: config.accent,
  title: config.title,
  sub: config.sub,
  kind: "record",
  config,
});

export const HSE_TILES = [
  ...[...HSE_CONFIGS_A, ...HSE_CONFIGS_B].map(recordTile),
  {
    key: "hse-log-new",
    group: "daily",
    icon: "🦺",
    accent: "#ca8a04",
    title: { en: "New HSE Log", ar: "تسجيل جولة سلامة" },
    sub: { en: "Safety walk and incidents", ar: "جولة سلامة وحوادث" },
    kind: "lazy",
    Page: HSE_LOG_INPUT,
  },
  {
    key: "hse-log-view",
    group: "daily",
    icon: "🗂️",
    accent: "#ca8a04",
    title: { en: "View HSE Logs", ar: "عرض سجلات السلامة" },
    sub: { en: "Browse saved HSE logs", ar: "تصفح سجلات السلامة المحفوظة" },
    kind: "lazy",
    Page: HSE_LOG_VIEW,
  },
  {
    key: "kpis",
    group: "reports",
    icon: "📈",
    accent: "#7e22ce",
    title: { en: "KPI Dashboard", ar: "لوحة المؤشرات" },
    sub: { en: "LTIFR and TRIR from the monthly reports", ar: "LTIFR وTRIR من التقارير الشهرية" },
    kind: "lazy",
    Page: HSE_KPI_PAGE,
  },
];
