// src/pages/monitor/branches/_shared/reportRules.js
//
// Report rules — Settings → Report Rules. The company's admin sets, per report:
//   • names (English / Arabic) and the form identity printed on the sheet
//     (form number, revision, issue date, issued by),
//   • header fields that must be filled (checked only in sheets that save them),
//   • for line-based sheets (receiving logs): required line fields, required when a
//     check is NC, hidden columns, default supplier, photo minimum.
// The pages read them through the hooks below; the server enforces the required
// rules on every save (utils/reportRules.cjs in the server repo) and stamps the
// identity on every record it saves (payload._form), so a View prints the form
// number the record was made with.
//
// Storage: one server record per company — type report_rules_config,
// payload.reportDate "config", payload.rules = { [reportType]: rule }.
// Reference numbers (mark and prefixes) — type report_refs_config, same shape.
// Memory only, no localStorage: the server is the source of truth.

import { useEffect, useMemo, useState } from "react";
import API_BASE from "../../../../config/api";

export const RULES_TYPE = "report_rules_config";
export const REFS_TYPE = "report_refs_config";
const CONFIG_KEY = "config";
export const RULES_EVENT = "report_rules_changed";
export const REFS_EVENT = "report_refs_changed";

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

/* Header fields a rule can require. The server checks one only when the saved
   record carries that key, so a form that has no such field is never blocked. */
export const RULE_HEADER_FIELDS = [
  { key: "preparedBy", label: "Prepared by" },
  { key: "checkedBy", label: "Checked by" },
  { key: "verifiedBy", label: "Verified by" },
  { key: "approvedBy", label: "Approved by" },
  { key: "receivedBy", label: "Received by" },
  { key: "controllingOfficer", label: "Controlling officer" },
  { key: "supplier", label: "Supplier" },
  { key: "invoiceNo", label: "Invoice no." },
  { key: "vehicleNo", label: "Vehicle no." },
];

/* Pages whose printed header already reads these rules (useReportFormRef / useDocMeta /
   useRecordFormRef / useRecordDocMeta / docMetaNow, or the shared sanitizer and vegetable sheets).
   Keep in step with the hook calls. Every other report is listed in Settings and
   keeps its own printed header until its page is wired. */
const WIRED_EXTRA = [
  "prod_freezing_record",
  "cars_loading_inspection",
  "ftr1_cooking_temperature_log",
  "ftr1_oil_calibration",
  "ftr1_preloading_inspection",
  "ftr1_receiving_log_butchery",
  "ftr1_temperature",
  "ftr2_cooking_temperature_log",
  "ftr2_oil_calibration",
  "ftr2_preloading_inspection",
  "ftr2_receiving_log_butchery",
  "ftr2_temperature",
  "hse_evacuation_drills",
  "internal_multi_audit",
  "municipality_inspection",
  "pos10_personal_hygiene",
  "pos10_pest_control",
  "pos10_receiving_log_butchery",
  "pos10_sanitizer_concentration",
  "pos10_temperature",
  "pos10_traceability_log",
  "pos11_personal_hygiene",
  "pos11_pest_control",
  "pos11_receiving_log_butchery",
  "pos11_sanitizer_concentration",
  "pos11_temperature",
  "pos11_traceability_log",
  "pos15_equipment_inspection",
  "pos15_personal_hygiene",
  "pos15_pest_control",
  "pos15_receiving_log_butchery",
  "pos15_sanitizer_concentration",
  "pos15_temperature",
  "pos15_traceability_log",
  "pos19_blast_freezer_ccp",
  "pos19_calibration_log",
  "pos19_cleaning_programme_schedule",
  "pos19_cooking_temperature",
  "pos19_cooling_log",
  "pos19_daily_cleaning",
  "pos19_defrosting_record",
  "pos19_dry_store_temp_humidity",
  "pos19_equipment_inspection",
  "pos19_finished_product_monitoring",
  "pos19_food_temperature_verification",
  "pos19_glass_items_condition",
  "pos19_hot_holding_temperature",
  "pos19_oil_quality_monitoring",
  "pos19_personal_hygiene",
  "pos19_receiving_log_butchery",
  "pos19_reheating_log",
  "pos19_sanitizer_concentration",
  "pos19_temperature_monitoring",
  "pos19_traceability_log",
  "pos19_veg_sanitation_ccp",
  "pos19_wooden_items_condition",
  "pos6_receiving_log_butchery",
  "pos_al_qusais_fresh_chicken_receiving",
  "prd_traceability_log",
  "prod_personal_hygiene",
  "prod_receiving_log_butchery",
  "prod_sanitizer_concentration",
  "prod_veg_sanitation_ccp",
  "qcs-coolers",
  "qcs-ph",
  "qcs_corrective_action",
  "qcs_employee_return_to_work",
  "qcs_employee_warning",
  "qcs_internal_audit",
  "qcs_raw_material",
  "qcs_staff_sickness",
  "qcs_visitor_checklist",
  "sweets_internal_audit",
  "sweets_staff_sickness",
  "sweets_training_session",
  "sweets_visitor_checklist",
  "training_session",
  "truck_daily_cleaning",
  "qcs-clean",
  "ftr1_food_tasting",
  "ftr2_food_tasting",
  "ftr1_receiving_rejection",
  "ftr2_receiving_rejection",
  "pos6_receiving_rejection",
  "pos10_receiving_rejection",
  "pos11_receiving_rejection",
  "pos15_receiving_rejection",
  "pos19_receiving_rejection",
];
export const WIRED_TYPES = [...new Set([...RULE_REPORTS.map((r) => r.type), ...WIRED_EXTRA])];

/* The C / NC checks — a rule's trigger fields. */
export const RULE_TICK_FIELDS = ["vehicleClean", "handlerHygiene", "appearanceOK", "firmnessOK", "smellOK", "packagingGood"];

/* Only the country column can be hidden today (the lot and dates depend on
   their columns, and the C/NC checks are the sheet itself). */
export const RULE_HIDEABLE = ["countryOfOrigin"];

export const RULE_PHOTO_OPTIONS = [0, 1, 2, 3, 4, 5, 6];

const FRESH_MS = 5 * 60 * 1000; // a page re-reads the rules after this (the server checks every save)
const RULES_READ_TIMEOUT_MS = 8000; // a stalled read must not hold a save; the server still checks every write
let current = null;   // { rules, at } once the record has been read
let inflight = null;

/** Reads the company's rules record. Returns the rules object, or null when it
    could not be read (then nothing is enforced on this device). */
export async function fetchReportRules() {
  if (inflight) return inflight;
  inflight = (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), RULES_READ_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE}/api/reports?type=${RULES_TYPE}&limit=5`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal: ctrl.signal,
      });
      if (!res.ok) return null;
      const json = await res.json().catch(() => null);
      if (!json) return null; // unreadable or cut-off body: not cached, so the next use reads again
      const rows = Array.isArray(json) ? json : json?.data || json?.items || [];
      const row = rows.find((r) => String(r?.payload?.reportDate || "") === CONFIG_KEY) || null;
      const rules = row?.payload?.rules && typeof row.payload.rules === "object" ? row.payload.rules : {};
      current = { rules, at: Date.now() };
      return current.rules;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      inflight = null;
    }
  })();
  return inflight;
}

/** Writes the whole rules object back (PUT upserts on type + reportDate).
    The server re-checks the admin role and cleans every rule. */
export async function saveReportRules(rules, user = "") {
  const payload = {
    reportDate: CONFIG_KEY,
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
    throw new Error(json?.error || json?.message || `Save failed (${res.status})`);
  }
  current = { rules: json?.report?.payload?.rules || rules, at: Date.now() };
  if (typeof window !== "undefined") window.dispatchEvent(new Event(RULES_EVENT));
  return current.rules;
}

/* ---------- reference numbers (mark and prefixes per company) ---------- */

/** The company's reference settings and every type that carries a reference:
    { ok, primary, mark, prefixes, types: [{ type, kind, prefix, mark }] }. */
export async function fetchReportRefs() {
  const res = await fetch(`${API_BASE}/api/reports/ref-config`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || `Could not read reference numbers (${res.status})`);
  return json;
}

/** Saves the mark and the prefix overrides. mark undefined = the industry default. */
export async function saveReportRefs({ mark, prefixes }, user = "") {
  const payload = {
    reportDate: CONFIG_KEY,
    ...(mark === undefined ? {} : { mark }),
    prefixes: prefixes || {},
    updatedAt: new Date().toISOString(),
    updatedBy: user || "",
  };
  const res = await fetch(`${API_BASE}/api/reports`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ reporter: user || "report-refs", type: REFS_TYPE, payload }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || json?.message || `Save failed (${res.status})`);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(REFS_EVENT));
  return json;
}

/* ---------- reading the rules in a page ---------- */

/** The rule of one report type, or null (none set, or not loaded yet). */
export function useReportRules(type) {
  const [rule, setRule] = useState(() => (current?.rules?.[type] ?? null));

  useEffect(() => {
    let alive = true;
    const sync = () => { if (alive) setRule(current?.rules?.[type] ?? null); };
    sync();
    if (!current || Date.now() - current.at > FRESH_MS) fetchReportRules().then(sync);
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

/* The printed header (DOC_META) of a page. Key names differ per page
   (documentNo / docNo, revisionNo / revision, documentTitle / docTitle / title),
   so a key is overridden only when the page declares it. */
const DOC_KEYS = {
  formRef: ["documentNo", "documentNumber", "docNumber", "docNo", "formNo", "formRef", "no"],
  revision: ["revisionNo", "revision"],
  issueDate: ["issueDate"],
  issuedBy: ["issuedBy"],
  nameEn: ["documentTitle", "docTitle", "title"],
  nameAr: ["documentTitleAr", "docTitleAr", "titleAr"],
};

/** The page's header values with the settings laid over them. */
export function mergeDocMeta(defaults, identity, names) {
  const out = { ...(defaults || {}) };
  const put = (keys, value) => {
    if (!value) return;
    for (const k of keys) if (Object.prototype.hasOwnProperty.call(out, k)) out[k] = value;
  };
  put(DOC_KEYS.formRef, identity?.formRef);
  put(DOC_KEYS.revision, identity?.revision);
  put(DOC_KEYS.issueDate, identity?.issueDate);
  put(DOC_KEYS.issuedBy, identity?.issuedBy);
  put(DOC_KEYS.nameEn, names?.en);
  put(DOC_KEYS.nameAr, names?.ar);
  return out;
}

/** Identity for a record: what it was saved under (payload._form, stamped by the
    server), then the current settings for anything the record does not carry. */
export function effectiveIdentity(rule, recorded) {
  return { ...(rule?.identity || {}), ...(recorded || {}) };
}

/** The printed header of a page, from the current settings. */
export function useDocMeta(type, defaults) {
  const rule = useReportRules(type);
  return useMemo(
    () => mergeDocMeta(defaults, rule?.identity, rule?.names),
    [defaults, rule]
  );
}

/** The printed header of a page showing one saved record: the record's own
    identity first, then the current settings. */
export function useRecordDocMeta(type, payload, defaults) {
  const rule = useReportRules(type);
  const stamped = payload?._form && typeof payload._form === "object" ? payload._form : null;
  // a record saved before the stamp existed still carries its own number
  const legacy = recordFormRef(payload);
  return useMemo(() => {
    const recorded = { ...(stamped || {}) };
    if (!recorded.formRef && legacy) recorded.formRef = legacy;
    return mergeDocMeta(defaults, effectiveIdentity(rule, recorded), rule?.names);
  }, [defaults, rule, stamped, legacy]);
}

/** The printed header of one saved record, read from the rules already loaded (no hook):
    the record's own identity first, then the current settings, then the page's defaults.
    Call ensureReportRules() first. Same rule as useRecordDocMeta. */
export function docMetaNow(type, payload, defaults) {
  const rule = current?.rules?.[type] ?? null;
  const stamped = payload?._form && typeof payload._form === "object" ? payload._form : null;
  const recorded = { ...(stamped || {}) };
  const legacy = recordFormRef(payload);
  if (!recorded.formRef && legacy) recorded.formRef = legacy;
  return mergeDocMeta(defaults, effectiveIdentity(rule, recorded), rule?.names);
}

/** The form number a saved record carries: the identity stamped at save (_form),
    then the number the page stored on the record itself (formRef / docMeta). */
export function recordFormRef(payload) {
  return payload?._form?.formRef || payload?.formRef || payload?.docMeta?.documentNo || "";
}

/** Form number of a report type from the rules already read (no hook, no fetch).
    Use it where a component cannot call a hook; call ensureReportRules() first. */
export function formRefNow(type, fallback) {
  return current?.rules?.[type]?.identity?.formRef || fallback;
}

/** Reads the rules once (cached). Resolves to the rules object, or {} when unreadable. */
export async function ensureReportRules() {
  if (!current || Date.now() - current.at > FRESH_MS) await fetchReportRules();
  return current?.rules || {};
}

/** Form number of a saved record: the number it was saved under, then the current
    rule for its type, then the fallback. Used by the Excel and PDF exporters. */
export function docFormRef(record, type, fallback) {
  const own = recordFormRef(record && typeof record === "object" && "payload" in record ? record.payload : record);
  return own || formRefNow(type, fallback);
}

/** Form number of a page showing one saved record: the record's own first, then
    the current settings, then the page's own number. */
export function useRecordFormRef(type, payload, fallback) {
  const rule = useReportRules(type);
  return recordFormRef(payload) || rule?.identity?.formRef || fallback;
}
