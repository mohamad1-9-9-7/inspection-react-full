// src/utils/entryStamp.js
//
// 🕒 Who entered a report, and when — for ADMINS only.
//
// The server stamps `payload._entry = { at, by, uid }` on INSERT: the account
// comes from the login token, the time from the server clock, and every later
// edit keeps it (routes/reports.cjs: stampEntry + KEEP_REF). Records saved
// before that stamp existed fall back to the row's own `created_at` and the
// `reporter` the client sent — marked `legacy` so the screen can say so.
//
// Two ways it reaches the screen:
//   • <EntryStamp record={…}/>  inline on a view page that holds the record;
//   • the 🕒 button in TopTools: every report the current page loaded
//     (captured by utils/authFetch.js), so ALL view pages are covered without
//     touching each one.
import { getPerms } from "./perms";

export const isAdminViewer = () => {
  try { return !!getPerms().isAdmin; } catch { return false; }
};

const s = (v) => String(v ?? "").trim();

/** { at, by, legacy } or null. Accepts a raw API row or a normalized record. */
export function entryOf(record) {
  if (!record || typeof record !== "object") return null;
  const p = record.payload && typeof record.payload === "object" ? record.payload : record;
  const e = p._entry || record._entry;
  if (e && e.at) return { at: e.at, by: s(e.by) || "—", legacy: false };
  const at = record.created_at || record.rowCreatedAt || "";
  if (!at) return null;
  const by = s(record.reporter);
  return { at, by: by && by !== "anonymous" ? by : "—", legacy: true };
}

/** Last server-side edit time, when there was one after the entry. */
export function editedOf(record) {
  const u = record?.updated_at || record?.rowUpdatedAt || "";
  const c = record?.created_at || record?.rowCreatedAt || "";
  if (!u || !c) return "";
  return Math.abs(new Date(u) - new Date(c)) > 60 * 1000 ? u : "";
}

/** "06/12/2026 · 14:32" in UAE time. */
export function fmtEntryTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return s(iso);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(d);
  const g = (t) => parts.find((x) => x.type === t)?.value || "";
  return `${g("day")}/${g("month")}/${g("year")} · ${g("hour")}:${g("minute")}`;
}

/* ── Page-wide log of report rows the current page loaded ─────────────────── */
const ROWS = new Map(); // id → row (no payload kept beyond what we show)
const listeners = new Set();
let lastPath = typeof window !== "undefined" ? window.location.pathname : "";

function notify() { listeners.forEach((fn) => { try { fn(); } catch (err) { console.warn("entryStamp.js: ignored error", err); /* ignore */  } }); }

function businessDate(p) {
  return s(p?.reportDate || p?.date || p?.cutDate || p?.createdDate || p?.header?.reportDate || p?.header?.date).slice(0, 10);
}

/** Called by authFetch with every /api/reports read the page makes (admins only). */
export function captureReportRows(data) {
  if (!isAdminViewer()) return;
  const here = window.location.pathname;
  if (here !== lastPath) { ROWS.clear(); lastPath = here; }
  const list = Array.isArray(data) ? data
    : Array.isArray(data?.data) ? data.data
    : Array.isArray(data?.items) ? data.items
    : data?.report ? [data.report]
    : data?.data && typeof data.data === "object" ? [data.data]
    : [];
  let added = 0;
  list.forEach((r) => {
    if (!r || typeof r !== "object" || r.id == null || !r.payload) return; // dates=1 rows carry no payload
    const p = r.payload || {};
    const e = entryOf(r);
    if (!e) return;
    ROWS.set(String(r.id), {
      id: r.id,
      type: s(r.type),
      date: businessDate(p),
      refNo: s(p.refNo),
      entry: e,
      edited: editedOf(r),
    });
    added++;
  });
  if (added) notify();
}

export function loadedRows() {
  if (typeof window !== "undefined" && window.location.pathname !== lastPath) {
    ROWS.clear();
    lastPath = window.location.pathname;
  }
  return [...ROWS.values()];
}

export function subscribeRows(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
