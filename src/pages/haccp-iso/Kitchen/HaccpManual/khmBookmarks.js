// src/pages/haccp-iso/Kitchen/HaccpManual/khmBookmarks.js
// Per-account bookmarks for manual sections (⭐ in the sidebar).
//
// The server is the source of truth: one record per account,
// type kitchen_haccp_manual_bookmarks, payload { user, ids, savedAt }.
// localStorage only caches it so the stars show instantly on load.
// First save POSTs; later saves PUT /api/reports/:id (never the generic
// PUT, which upserts by type + reportDate and would merge accounts).

import API_BASE from "../../../../config/api";

export const BOOKMARKS_TYPE = "kitchen_haccp_manual_bookmarks";

const cacheKey = (user) => `khm_bookmarks:${user}`;
const recId = (rec) => rec?.id ?? rec?._id ?? null;

export function readCache(user) {
  try {
    const v = JSON.parse(localStorage.getItem(cacheKey(user)) || "null");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function writeCache(user, ids) {
  try { localStorage.setItem(cacheKey(user), JSON.stringify(ids)); } catch (err) { console.warn("khmBookmarks.js: ignored error", err); }
}

/** { ids, serverId } for this account (empty list if none saved yet). */
export async function loadBookmarks(user) {
  const res = await fetch(`${API_BASE}/api/reports?type=${encodeURIComponent(BOOKMARKS_TYPE)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json().catch(() => null);
  const arr = Array.isArray(json) ? json : json?.data || json?.items || [];
  const mine = arr
    .filter((r) => r?.payload?.user === user)
    .sort((a, b) => (b?.payload?.savedAt || 0) - (a?.payload?.savedAt || 0))[0];
  const ids = Array.isArray(mine?.payload?.ids) ? mine.payload.ids : [];
  writeCache(user, ids);
  return { ids, serverId: recId(mine) };
}

/** Save this account's list; returns the record id. */
export async function saveBookmarks(user, ids, serverId) {
  writeCache(user, ids);
  const url = serverId ? `${API_BASE}/api/reports/${encodeURIComponent(serverId)}` : `${API_BASE}/api/reports`;
  const res = await fetch(url, {
    method: serverId ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reporter: user, type: BOOKMARKS_TYPE, payload: { user, ids, savedAt: Date.now() } }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json().catch(() => null);
  return recId(json) || recId(json?.data) || recId(json?.report) || serverId;
}

/** Add or remove a section id, keeping the manual's order given by `order`. */
export function toggleId(ids, id, order) {
  const has = ids.includes(id);
  const next = has ? ids.filter((x) => x !== id) : [...ids, id];
  const pos = new Map(order.map((x, i) => [x, i]));
  return next.filter((x) => pos.has(x)).sort((a, b) => pos.get(a) - pos.get(b));
}
