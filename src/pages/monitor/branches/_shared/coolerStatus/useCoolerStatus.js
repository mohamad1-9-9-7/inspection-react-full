// src/pages/monitor/branches/_shared/coolerStatus/useCoolerStatus.js
//
// The status log of one temperature sheet, read from the server, plus the
// actions. The server is the only store: the copy in localStorage paints the
// last known badges while the request runs (or while offline) and is never
// written from the screen's own actions.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import API_BASE from "../../../../../config/api";
import { getCurrentUser } from "../../../../../utils/perms";
import { statusKey, statusReader } from "./coolerStatusCore";

const EMPTY = [];

function cacheKey(type) {
  const u = getCurrentUser() || {};
  let company = u.companyId || 1;
  if (u.isSuperAdmin) {
    try { company = JSON.parse(localStorage.getItem("activeCompany") || "null")?.id || company; }
    catch (err) { console.warn("useCoolerStatus.js: ignored error", err); }
  }
  return `cooler_status_cache_v1:${company}:${type}`;
}
function readCache(type) {
  try {
    const list = JSON.parse(localStorage.getItem(cacheKey(type)) || "null");
    return Array.isArray(list) ? list : EMPTY;
  } catch { return EMPTY; }
}
function writeCache(type, events) {
  try { localStorage.setItem(cacheKey(type), JSON.stringify(events)); }
  catch (err) { console.warn("useCoolerStatus.js: ignored error", err); }
}

async function call(path, init) {
  const res = await fetch(`${API_BASE}/api/cooler-status${path}`, { cache: "no-store", ...init });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    const err = new Error(json?.error || `HTTP ${res.status}`);
    err.code = json?.error || "";
    throw err;
  }
  return json;
}
const post = (path, body) =>
  call(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** The status log once, for a screen that is not a component (the QR adapters). */
export async function fetchCoolerStatus(type) {
  const json = await call(`?type=${encodeURIComponent(type)}`);
  writeCache(type, json.events);
  return json;
}
/** The same, or the last copy seen on this device when it cannot be read. */
export async function addedUnits(type) {
  let events;
  try { events = (await fetchCoolerStatus(type)).events; } catch { events = readCache(type); }
  return statusReader(type, events).added;
}

export default function useCoolerStatus(type) {
  const [state, setState] = useState(() => ({ events: readCache(type), canOperate: false, canManage: false, ready: false }));
  const lastRead = useRef(0);

  const reload = useCallback(async () => {
    lastRead.current = Date.now();
    try {
      const j = await fetchCoolerStatus(type);
      setState({ events: j.events, canOperate: !!j.canOperate, canManage: !!j.canManage, ready: true });
    } catch (e) {
      // Offline, or a server without this route yet: badges stay, buttons stay off.
      console.warn("[cooler-status] not loaded:", e?.message || e);
    }
  }, [type]);

  useEffect(() => { reload(); }, [reload]);
  // Another phone may have changed a status: read again when the tab comes back.
  useEffect(() => {
    const onVis = () => { if (!document.hidden && Date.now() - lastRead.current > 60000) reload(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [reload]);

  const append = useCallback((event) => {
    setState((s) => {
      const events = [...s.events, event];
      writeCache(type, events);
      return { ...s, events };
    });
  }, [type]);

  const setStatus = useCallback(async (unit, label, change) => {
    try {
      append((await post("", { type, unit, label, ...change })).event);
    } catch (e) {
      if (e.code === "already_active") { await reload(); return; } // someone else restarted it
      throw e;
    }
  }, [type, append, reload]);

  const addUnit = useCallback(async (unit, label, unitType) => {
    append((await post("/units", { type, unit, label, unitType })).event);
  }, [type, append]);

  const reader = useMemo(() => {
    const r = statusReader(type, state.events);
    // Nothing known about the units: a saved record keeps the status it has.
    return state.ready || state.events.length ? r : { ...r, withStatus: (rows) => rows };
  }, [type, state.events, state.ready]);
  return useMemo(
    () => ({ type, ...state, ...reader, reload, setStatus, addUnit, keyOf: (u) => statusKey(type, u) }),
    [type, state, reader, reload, setStatus, addUnit]
  );
}
