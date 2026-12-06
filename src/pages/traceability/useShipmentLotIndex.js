// src/pages/traceability/useShipmentLotIndex.js
// Loads the QCS shipments once and builds the lot index the branch receiving
// forms match their lines against (see buildLotIndex / resolveLot).
// Cached for 5 minutes across forms, so switching branch tabs costs nothing.
import { useEffect, useState } from "react";
import API_BASE from "../../config/api";
import { buildLotIndex, SHIPMENT_TYPE } from "./shipmentLots";

const TTL = 5 * 60 * 1000;
const MONTHS_BACK = 18; // a lot older than this is long past its expiry
let cache = null;       // { at, index }
let inflight = null;

function sinceYMD() {
  const d = new Date();
  d.setMonth(d.getMonth() - MONTHS_BACK);
  return d.toISOString().slice(0, 10);
}

export function loadShipmentLotIndex() {
  if (cache && Date.now() - cache.at < TTL) return Promise.resolve(cache.index);
  if (inflight) return inflight;
  inflight = fetch(`${API_BASE}/api/reports?type=${SHIPMENT_TYPE}&from=${sinceYMD()}&limit=5000`, {
    headers: { Accept: "application/json" },
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const rows = Array.isArray(json) ? json : json?.data || [];
      const index = buildLotIndex(rows);
      cache = { at: Date.now(), index };
      return index;
    })
    .finally(() => { inflight = null; });
  return inflight;
}

/** { index, status: "loading" | "ready" | "error" } */
export default function useShipmentLotIndex() {
  const [state, setState] = useState(() =>
    cache && Date.now() - cache.at < TTL ? { index: cache.index, status: "ready" } : { index: null, status: "loading" });
  useEffect(() => {
    let alive = true;
    loadShipmentLotIndex()
      .then((index) => { if (alive) setState({ index, status: "ready" }); })
      .catch(() => { if (alive) setState({ index: null, status: "error" }); });
    return () => { alive = false; };
  }, []);
  return state;
}
