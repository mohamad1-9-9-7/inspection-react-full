// src/utils/companyEmployees.js
// ───────────────────────────────────────────────────────────────────────────
// 👥 Company employee register — number · name · job · place of work.
//
// The register used to be ONLY the hardcoded `EMPLOYEES` object inside
// pages/ohc/OHCUpload.jsx, so fixing one branch or job meant a code change and
// a deploy. Now the server keeps the edited copy:
//
//   type = company_employees , payload.reportDate = "config"
//   payload.employees = [{ empNo, name, job, branch, active, note }]
//   payload.history   = last 500 changes { at, by, empNo, kind, field, from, to }
//
// Until the first save there is no server record and the hardcoded list is the
// register, exactly as before.
//
// ⚠️ Every existing screen reads `EMPLOYEES` synchronously (OHC, training,
// butcher log, workforce, branch supervisor …). Rather than rewire all of
// them, `applyEmployees()` patches that SAME object in place, then tells the
// derived lists (COMPANY_DIRECTORY, workforce DIRECTORY) to rebuild through
// `onEmployeesChanged`. A screen opened after the load sees the edited data.
//
// localStorage is a first-paint cache only — the server copy wins.
// ───────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from "react";
import API_BASE from "../config/api";
import { EMPLOYEES } from "../pages/ohc/OHCUpload";

export const EMP_TYPE = "company_employees";
const EMP_KEY = "config";
const CACHE_KEY = "company_employees_cache_v1";
export const EMP_EVENT = "company_employees_changed";
const HISTORY_MAX = 500;

const clean = (v) => String(v ?? "").replace(/\s+/g, " ").trim();

/* The hardcoded list as shipped — the starting point and the "reset" target. */
export const BASE_EMPLOYEES = Object.freeze(
  Object.entries(EMPLOYEES || {}).map(([empNo, r]) => Object.freeze({
    empNo: clean(empNo),
    name: clean(r?.name),
    job: clean(r?.job),
    branch: clean(r?.branch),
    active: true,
    note: "",
    phone: "",
  }))
);

export function normalizeEmployee(raw) {
  if (!raw) return null;
  const empNo = clean(raw.empNo);
  if (!empNo) return null;
  return {
    empNo,
    name: clean(raw.name),
    job: clean(raw.job),
    branch: clean(raw.branch),
    active: raw.active === false ? false : true,
    note: clean(raw.note),
    phone: clean(raw.phone),
  };
}

export const sortEmployees = (list) =>
  [...list].sort((a, b) => {
    const na = Number(a.empNo), nb = Number(b.empNo);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return String(a.empNo).localeCompare(String(b.empNo), undefined, { numeric: true });
  });

/* ══════════════════════════════════════ live state */

let current = BASE_EMPLOYEES.map((e) => ({ ...e }));
let meta = { fromServer: false, updatedAt: "", updatedBy: "", history: [] };
const listeners = new Set();

/** Derived lists (COMPANY_DIRECTORY, workforce DIRECTORY) rebuild through this. */
export function onEmployeesChanged(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const getEmployees = () => current;
export const getEmployeesMeta = () => meta;

/** Patches the shared EMPLOYEES object in place and notifies every reader. */
export function applyEmployees(list, nextMeta) {
  const rows = sortEmployees((Array.isArray(list) ? list : []).map(normalizeEmployee).filter(Boolean));
  current = rows;
  if (nextMeta) meta = { ...meta, ...nextMeta };

  Object.keys(EMPLOYEES).forEach((k) => { delete EMPLOYEES[k]; });
  rows.forEach((e) => {
    EMPLOYEES[e.empNo] = { name: e.name, branch: e.branch, job: e.job, active: e.active };
  });

  listeners.forEach((fn) => { try { fn(rows); } catch (err) { console.warn("companyEmployees.js: ignored error", err); /* a bad reader must not stop the rest */  } });
  try { window.dispatchEvent(new CustomEvent(EMP_EVENT)); } catch (err) { console.warn("companyEmployees.js: ignored error", err); /* ignore */  }
  return rows;
}

/* first paint: the cached copy, if any */
try {
  const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
  if (cached && Array.isArray(cached.employees) && cached.employees.length) {
    current = sortEmployees(cached.employees.map(normalizeEmployee).filter(Boolean));
    meta = { fromServer: true, updatedAt: cached.updatedAt || "", updatedBy: cached.updatedBy || "", history: [] };
    Object.keys(EMPLOYEES).forEach((k) => { delete EMPLOYEES[k]; });
    current.forEach((e) => { EMPLOYEES[e.empNo] = { name: e.name, branch: e.branch, job: e.job, active: e.active }; });
  }
} catch (err) { console.warn("companyEmployees.js: ignored error", err); /* no cache — the hardcoded list stays */  }

function writeCache(rows, m) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ employees: rows, updatedAt: m.updatedAt, updatedBy: m.updatedBy }));
  } catch (err) { console.warn("companyEmployees.js: ignored error", err); /* quota — the server copy stays authoritative */  }
}

/* ══════════════════════════════════════ server */

/** Loads the server copy. Returns true when one exists. Safe to call often. */
let inflight = null;
export function loadCompanyEmployees({ force = false } = {}) {
  if (inflight && !force) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/reports?type=${EMP_TYPE}&limit=5`, {
        cache: "no-store", headers: { Accept: "application/json" },
      });
      if (!res.ok) return false;
      const json = await res.json().catch(() => null);
      const rows = Array.isArray(json) ? json : json?.data || json?.items || [];
      const row = rows.find((r) => String(r?.payload?.reportDate || "") === EMP_KEY) || rows[0];
      const list = row?.payload?.employees;
      if (!Array.isArray(list) || !list.length) {
        meta = { ...meta, fromServer: false };
        return false;
      }
      const m = {
        fromServer: true,
        updatedAt: row.payload.updatedAt || "",
        updatedBy: row.payload.updatedBy || "",
        history: Array.isArray(row.payload.history) ? row.payload.history : [],
      };
      const applied = applyEmployees(list, m);
      writeCache(applied, m);
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => { inflight = null; }, 0);
    }
  })();
  return inflight;
}

/** Field-level diff between two lists — what goes into the change log. */
export function diffEmployees(before, after, by = "") {
  const at = new Date().toISOString();
  const prev = new Map(before.map((e) => [e.empNo, e]));
  const next = new Map(after.map((e) => [e.empNo, e]));
  const out = [];
  next.forEach((e, no) => {
    const p = prev.get(no);
    if (!p) { out.push({ at, by, empNo: no, name: e.name, kind: "add" }); return; }
    ["name", "job", "branch", "active", "note", "phone"].forEach((f) => {
      if (String(p[f]) !== String(e[f])) {
        out.push({ at, by, empNo: no, name: e.name, kind: f === "branch" ? "transfer" : "edit", field: f, from: p[f], to: e[f] });
      }
    });
  });
  prev.forEach((p, no) => {
    if (!next.has(no)) out.push({ at, by, empNo: no, name: p.name, kind: "delete" });
  });
  return out;
}

/** Saves the whole register (one row, PUT upserts on type + reportDate). */
export async function saveCompanyEmployees(list, by = "") {
  const rows = sortEmployees((Array.isArray(list) ? list : []).map(normalizeEmployee).filter(Boolean));
  const changes = diffEmployees(current, rows, by);
  const history = [...changes.reverse(), ...(meta.history || [])].slice(0, HISTORY_MAX);
  const payload = {
    reportDate: EMP_KEY,
    employees: rows,
    history,
    updatedAt: new Date().toISOString(),
    updatedBy: by,
  };
  const res = await fetch(`${API_BASE}/api/reports`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ reporter: by || "employees-register", type: EMP_TYPE, payload }),
  });
  if (!res.ok) throw new Error((await res.text().catch(() => "")) || `Save failed (${res.status})`);
  const m = { fromServer: true, updatedAt: payload.updatedAt, updatedBy: by, history };
  const applied = applyEmployees(rows, m);
  writeCache(applied, m);
  return { rows: applied, changes: changes.length };
}

/** Phone number kept in the register for this employee ("" when none). */
export function phoneOf(empNo) {
  const key = clean(empNo);
  if (!key) return "";
  return current.find((e) => e.empNo === key)?.phone || "";
}

/**
 * Saves a phone number to the register for one employee. Called once, when the
 * employee has no number yet; every later screen reads it through phoneOf().
 * Reloads the server copy first so the whole-register save does not overwrite
 * edits made by someone else since this browser last loaded it.
 */
export async function saveEmployeePhone(empNo, phone, by = "") {
  await loadCompanyEmployees({ force: true });
  const key = clean(empNo);
  const list = getEmployees();
  if (!list.some((e) => e.empNo === key)) return { saved: false, reason: "not_in_register" };
  const next = list.map((e) => (e.empNo === key ? { ...e, phone: clean(phone) } : e));
  await saveCompanyEmployees(next, by);
  return { saved: true };
}

/** Re-renders a component whenever the register changes. */
export function useEmployeesVersion() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const bump = () => setV((x) => x + 1);
    window.addEventListener(EMP_EVENT, bump);
    return () => window.removeEventListener(EMP_EVENT, bump);
  }, []);
  return v;
}
