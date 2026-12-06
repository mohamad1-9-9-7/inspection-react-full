// src/pages/haccp and iso/Kitchen/HaccpManual/khmRegister.js
// The parts of the Kitchen HACCP Manual that change with people and dates —
// site details, approval, distribution, amendments, HACCP team, recall team,
// on-site flow verification — live in ONE server record so they are edited
// from the manual itself, never in code and never only in the browser.
//
// Record type: kitchen_haccp_manual_register (one record, PUT by id).

import API_BASE from "../../../../config/api";
import { L } from "./khmBase";

export const REGISTER_TYPE = "kitchen_haccp_manual_register";

const QC_MANAGER = "Mohamad Abdullah";
const EXEC_MANAGER = "Hussam O. Sarhan";

/* Column definitions drive both the read-only table and the editor. */
export const REGISTER_TABLES = {
  distribution: {
    title: L("Distribution list", "قائمة التوزيع"),
    cols: [
      { key: "copy", label: L("Copy no.", "رقم النسخة"), width: 90 },
      { key: "holder", label: L("Holder", "الحائز") },
      { key: "role", label: L("Designation", "المسمى الوظيفي") },
      { key: "form", label: L("Form", "الشكل") },
      { key: "date", label: L("Issue date", "تاريخ الإصدار"), type: "date", width: 150 },
    ],
  },
  amendments: {
    title: L("Amendment record", "سجل التعديلات"),
    cols: [
      { key: "issue", label: L("Issue / Rev", "الإصدار / المراجعة"), width: 110 },
      { key: "section", label: L("Section", "القسم"), width: 110 },
      { key: "description", label: L("Description of change", "وصف التعديل"), wide: true },
      { key: "date", label: L("Date", "التاريخ"), type: "date", width: 150 },
      { key: "by", label: L("Authorised by", "اعتمده") },
    ],
  },
  haccpTeam: {
    title: L("HACCP team members", "أعضاء فريق HACCP"),
    cols: [
      { key: "name", label: L("Name", "الاسم") },
      { key: "teamRole", label: L("HACCP role", "الدور في الفريق") },
      { key: "designation", label: L("Designation", "المسمى الوظيفي") },
      { key: "qualification", label: L("Food safety qualification", "مؤهل سلامة الغذاء") },
    ],
  },
  recallTeam: {
    title: L("Recall team", "فريق الاستدعاء"),
    cols: [
      { key: "role", label: L("Recall role", "الدور في الاستدعاء") },
      { key: "name", label: L("Name", "الاسم") },
      { key: "designation", label: L("Designation", "المسمى الوظيفي") },
      { key: "phone", label: L("Mobile", "الجوال"), width: 140 },
      { key: "alternate", label: L("Alternate", "البديل") },
    ],
  },
  verification: {
    title: L("On-site verification", "التحقق الميداني"),
    cols: [
      { key: "flow", label: L("Flow diagram", "مخطط العملية") },
      { key: "name", label: L("Verified by", "تحقق منه") },
      { key: "designation", label: L("Designation", "المسمى الوظيفي") },
      { key: "date", label: L("Date", "التاريخ"), type: "date", width: 150 },
      { key: "result", label: L("Result", "النتيجة") },
    ],
  },
};

/** Starting values — shown until the register is saved for the first time. */
export function defaultRegister() {
  return {
    docIssue: "02",
    docRevision: "00",
    issueDate: "",
    site: {
      legalName: "Al Mawashi Braai Restaurant L.L.C.",
      address: "Al Warqa Co-operative premises, Al Warqa, Dubai, United Arab Emirates",
      tradeLicence: "",
      dmPermit: "",
      phone: "",
      email: "",
      hours: "",
    },
    approval: {
      prepared: { name: QC_MANAGER, role: "QC Manager — HACCP Team Leader", date: "" },
      reviewed: { name: "", role: "Head Chef — Person in Charge", date: "" },
      approved: { name: EXEC_MANAGER, role: "Executive Manager", date: "" },
    },
    distribution: [
      { copy: "00", holder: "Master — electronic (this system)", role: "QC Manager — HACCP Team Leader", form: "Electronic", date: "" },
      { copy: "01", holder: EXEC_MANAGER, role: "Executive Manager", form: "Electronic", date: "" },
      { copy: "02", holder: QC_MANAGER, role: "QC Manager — HACCP Team Leader", form: "Printed", date: "" },
      { copy: "03", holder: "", role: "Head Chef — Person in Charge, Al Warqa kitchen", form: "Printed", date: "" },
    ],
    amendments: [
      {
        issue: "02 / 00",
        section: "All",
        description:
          "Manual re-issued for the relocation of the central kitchen from Jebel Ali to the Al Warqa cloud kitchen. Full rewrite: scope and site, shared-building interface, storage limits, thawing, blast chilling, frying oil (FFA strips), allergens, labelling, transport & home delivery, illness exclusion, verification and testing plan, food safety culture, emergency preparedness; hazard analysis and HACCP plan re-done (7 CCPs, 3 OPRPs); references updated to Codex CXC 1-1969 Rev. 2022.",
        date: "",
        by: EXEC_MANAGER,
      },
    ],
    haccpTeam: [
      { name: EXEC_MANAGER, teamRole: "Top-management sponsor", designation: "Executive Manager", qualification: "" },
      { name: QC_MANAGER, teamRole: "Team Leader", designation: "QC Manager", qualification: "Advanced HACCP" },
      { name: "", teamRole: "Member — production", designation: "Head Chef / PIC", qualification: "PIC" },
      { name: "", teamRole: "Member — production", designation: "Kitchen Supervisor", qualification: "PIC" },
      { name: "", teamRole: "Member — quality", designation: "QC Officer", qualification: "EFST, HACCP" },
      { name: "", teamRole: "Member — logistics", designation: "Logistics In-charge", qualification: "EFST" },
      { name: "", teamRole: "Member — engineering", designation: "Maintenance In-charge", qualification: "EFST" },
      { name: "", teamRole: "Member — purchasing", designation: "Purchasing", qualification: "EFST" },
    ],
    recallTeam: [
      { role: "Recall Coordinator", name: QC_MANAGER, designation: "QC Manager — HACCP Team Leader", phone: "", alternate: "" },
      { role: "Decision & authority liaison", name: EXEC_MANAGER, designation: "Executive Manager", phone: "", alternate: "" },
      { role: "Production records & stock", name: "", designation: "Head Chef / PIC", phone: "", alternate: "" },
      { role: "Branch & delivery tracing", name: "", designation: "Logistics In-charge", phone: "", alternate: "" },
      { role: "Supplier liaison", name: "", designation: "Purchasing", phone: "", alternate: "" },
    ],
    verification: [
      { flow: "B1 — Cooked main course", name: "", designation: "", date: "", result: "" },
      { flow: "B2 — Salads & cold mezze", name: "", designation: "", date: "", result: "" },
    ],
    // Controlled text edits (see khmContent.js) and their audit trail.
    content: {},
    history: [],
  };
}

/** Merge a saved payload over the defaults (keeps new default keys). */
export function mergeRegister(saved) {
  const base = defaultRegister();
  if (!saved || typeof saved !== "object") return base;
  const out = { ...base, ...saved };
  out.site = { ...base.site, ...(saved.site || {}) };
  out.approval = {
    prepared: { ...base.approval.prepared, ...(saved.approval?.prepared || {}) },
    reviewed: { ...base.approval.reviewed, ...(saved.approval?.reviewed || {}) },
    approved: { ...base.approval.approved, ...(saved.approval?.approved || {}) },
  };
  for (const key of Object.keys(REGISTER_TABLES)) {
    out[key] = Array.isArray(saved[key]) ? saved[key] : base[key];
  }
  out.content = saved.content && typeof saved.content === "object" && !Array.isArray(saved.content) ? saved.content : {};
  out.history = Array.isArray(saved.history) ? saved.history : [];
  return out;
}

/** Approved = an approver name and an approval date are both present. */
export function isApproved(reg) {
  return !!(reg?.approval?.approved?.name && reg?.approval?.approved?.date);
}

const recId = (rec) => rec?.id ?? rec?._id ?? null;

/** Load the register. Returns { register, serverId, savedAt }. */
export async function loadRegister() {
  const res = await fetch(`${API_BASE}/api/reports?type=${encodeURIComponent(REGISTER_TYPE)}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json().catch(() => null);
  const arr = Array.isArray(json) ? json : json?.data || json?.items || [];
  // One record is expected; if a duplicate ever exists, the newest save wins.
  const newest = arr
    .slice()
    .sort((a, b) => (b?.payload?.savedAt || 0) - (a?.payload?.savedAt || 0))[0];
  return {
    register: mergeRegister(newest?.payload),
    serverId: recId(newest),
    savedAt: newest?.payload?.savedAt || null,
  };
}

/**
 * Save the register. First save POSTs; later saves PUT /api/reports/:id —
 * never the generic PUT, which upserts by (type, reportDate).
 */
export async function saveRegister(register, serverId, reporter = "admin") {
  const payload = { ...register, savedAt: Date.now() };
  const url = serverId
    ? `${API_BASE}/api/reports/${encodeURIComponent(serverId)}`
    : `${API_BASE}/api/reports`;
  const res = await fetch(url, {
    method: serverId ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reporter, type: REGISTER_TYPE, payload }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json().catch(() => null);
  return recId(json) || recId(json?.data) || recId(json?.report) || serverId;
}

/**
 * Read the latest saved register, let `build` produce the next one, save it.
 * Reading first means two people editing different parts never overwrite
 * each other with a stale copy. `build` may return null to cancel.
 */
export async function saveRegisterFresh(build, reporter = "admin") {
  const latest = await loadRegister();
  const next = build(latest.register);
  if (!next) return { register: latest.register, serverId: latest.serverId, saved: false };
  const id = await saveRegister(next, latest.serverId, reporter);
  return { register: mergeRegister(next), serverId: id, saved: true };
}
