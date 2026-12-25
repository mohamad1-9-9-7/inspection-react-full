// src/pages/monitor/branches/_shared/reportRules.js
//
// Report rules — Settings → Report rules. The company's admin sets, per report,
// which line fields must be filled, which become required when a field has a
// given value (a NC tick makes Remarks required), which columns are hidden, the
// default supplier and the photo minimum. The forms read them with
// useReportRules(); the server enforces the required rules on every save
// (utils/reportRules.cjs in the server repo) and refuses a save that breaks them.
//
// Storage: one server record per company — type report_rules_config,
// payload.reportDate "config", payload.rules = { [reportType]: rule }.
// Memory only, no localStorage: the server is the source of truth.

import { useEffect, useState } from "react";
import API_BASE from "../../../../config/api";

export const RULES_TYPE = "report_rules_config";
const RULES_KEY = "config";
export const RULES_EVENT = "report_rules_changed";

/* The receiving logs (one shared form, _shared/ReceivingLogForm). */
export const RULE_REPORTS = [
  { type: "ftr1_receiving_log_butchery", label: "FTR 1 — Receiving Log", labelAr: "FTR 1 — سجل الاستلام" },
  { type: "ftr2_receiving_log_butchery", label: "FTR 2 — Receiving Log", labelAr: "FTR 2 — سجل الاستلام" },
  { type: "pos6_receiving_log_butchery", label: "POS 6 — Receiving Log", labelAr: "POS 6 — سجل الاستلام" },
  { type: "pos10_receiving_log_butchery", label: "POS 10 — Receiving Log", labelAr: "POS 10 — سجل الاستلام" },
  { type: "pos11_receiving_log_butchery", label: "POS 11 — Receiving Log", labelAr: "POS 11 — سجل الاستلام" },
  { type: "pos15_receiving_log_butchery", label: "POS 15 — Receiving Log", labelAr: "POS 15 — سجل الاستلام" },
  { type: "pos19_receiving_log_butchery", label: "POS 19 — Receiving Log", labelAr: "POS 19 — سجل الاستلام" },
  { type: "prod_receiving_log_butchery", label: "Production — Receiving Log", labelAr: "الإنتاج — سجل الاستلام" },
];

/* Line fields a rule can name (same keys as the form's columns). */
export const RULE_LINE_FIELDS = [
  { key: "itemCode", label: "Item code" },
  { key: "foodItem", label: "Food item" },
  { key: "netWeight", label: "Net weight (kg)" },
  { key: "foodTemp", label: "Food °C" },
  { key: "vehicleClean", label: "Vehicle clean" },
  { key: "handlerHygiene", label: "Handler hygiene" },
  { key: "appearanceOK", label: "Appearance" },
  { key: "firmnessOK", label: "Firmness" },
  { key: "smellOK", label: "Smell" },
  { key: "packagingGood", label: "Packaging intact" },
  { key: "countryOfOrigin", label: "Country of origin" },
  { key: "productionDate", label: "Production date" },
  { key: "expiryDate", label: "Expiry date" },
  { key: "remarks", label: "Remarks" },
];

/* Pages whose sheet already reads these rules (form number, revision, line rules).
   Every other Daily Monitor report is listed in Settings but not connected yet. */
export const WIRED_TYPES = RULE_REPORTS.map((r) => r.type);

/* The C / NC checks — a rule's trigger fields. */
export const RULE_TICK_FIELDS = ["vehicleClean", "handlerHygiene", "appearanceOK", "firmnessOK", "smellOK", "packagingGood"];

/* Only the country column can be hidden today (the lot and dates depend on
   their columns, and the C/NC checks are the sheet itself). */
export const RULE_HIDEABLE = ["countryOfOrigin"];

export const RULE_PHOTO_OPTIONS = [0, 1, 2, 3, 4, 5, 6];

let current = null;   // { rules } once the record has been read
let inflight = null;

/** Reads the company's rules record. Returns the rules object, or null when it
    could not be read (then nothing is enforced on this device). */
export async function fetchReportRules() {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/reports?type=${RULES_TYPE}&limit=5`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return null;
      const json = await res.json().catch(() => null);
      const rows = Array.isArray(json) ? json : json?.data || json?.items || [];
      const row = rows.find((r) => String(r?.payload?.reportDate || "") === RULES_KEY) || null;
      const rules = row?.payload?.rules && typeof row.payload.rules === "object" ? row.payload.rules : {};
      current = { rules };
      return current.rules;
    } catch {
      return null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Writes the whole rules object back (PUT upserts on type + reportDate).
    The server re-checks the admin role and cleans every rule. */
export async function saveReportRules(rules, user = "") {
  const payload = {
    reportDate: RULES_KEY,
    rules,
    updatedAt: new Date().toISOString(),
    updatedBy: user || "",
  };
  const res = await fetch(`${API_BASE}/api/reports`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ reporter: user || "report-rules", type: RULES_TYPE, payload }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.message || json?.error || `Save failed (${res.status})`);
  }
  current = { rules: json?.report?.payload?.rules || rules };
  if (typeof window !== "undefined") window.dispatchEvent(new Event(RULES_EVENT));
  return current.rules;
}

/** The rule of one report type, or null (none set, or not loaded yet). */
export function useReportRules(type) {
  const [rule, setRule] = useState(() => (current?.rules?.[type] ?? null));

  useEffect(() => {
    let alive = true;
    const sync = () => { if (alive) setRule(current?.rules?.[type] ?? null); };
    sync();
    if (!current) fetchReportRules().then(sync);
    window.addEventListener(RULES_EVENT, sync);
    return () => {
      alive = false;
      window.removeEventListener(RULES_EVENT, sync);
    };
  }, [type]);

  return rule;
}

/** Form number of one report: the saved one (Settings → Report Rules), else the page's own. */
export function useReportFormRef(type, fallback) {
  const rule = useReportRules(type);
  return rule?.identity?.formRef || fallback;
}
