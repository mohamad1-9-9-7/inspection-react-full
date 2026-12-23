// src/pages/traceability/useShipmentLotIndex.js
// Loads the QCS shipments once and builds the lot index the branch receiving
// forms match their lines against (see buildLotIndex / resolveLot).
// Cached for 5 minutes across forms, so switching branch tabs costs nothing.
import { useEffect, useState } from "react";
import API_BASE from "../../config/api";
import { buildLotIndex, lotsOf, shipmentNoOf, formatLotNo, SHIPMENT_TYPE } from "./shipmentLots";

const TTL = 5 * 60 * 1000;
const MONTHS_BACK = 18; // a lot older than this is long past its expiry
let cache = null;       // { at, index, rows }
let inflight = null;

function sinceYMD() {
  const d = new Date();
  d.setMonth(d.getMonth() - MONTHS_BACK);
  return d.toISOString().slice(0, 10);
}

function loadRows() {
  if (cache && Date.now() - cache.at < TTL) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = fetch(`${API_BASE}/api/reports?type=${SHIPMENT_TYPE}&from=${sinceYMD()}&limit=5000`, {
    headers: { Accept: "application/json" },
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const rows = Array.isArray(json) ? json : json?.data || [];
      cache = { at: Date.now(), index: buildLotIndex(rows), rows };
      return cache;
    })
    .finally(() => { inflight = null; });
  return inflight;
}

export function loadShipmentLotIndex() {
  return loadRows().then((c) => c.index);
}

/**
 * Every QCS lot as a flat list, newest shipment first — for a "Link from RAW"
 * picker: { lotNo, shipmentNo, shipDate, code, name, prodDate, expiryDate,
 * awb, invoice, supplier }. A lot cell may hold several dates (space-separated).
 */
export function loadShipmentLotList() {
  return loadRows().then(({ rows }) => {
    const out = [];
    rows.forEach((row) => {
      const p = row?.payload || {};
      const g = p.generalInfo || {};
      const shipmentNo = shipmentNoOf(row);
      const shipDate = String(p.createdDate || g.receivedOn || p.date || "").slice(0, 10);
      lotsOf(p).forEach((l) => out.push({
        lotNo: formatLotNo(shipmentNo, l.seq),
        shipmentNo, shipDate,
        code: String(l.code || ""), name: String(l.name || ""),
        prodDate: String(l.prodDate || ""), expiryDate: String(l.expiryDate || ""),
        awb: String(g.airwayBill || p.airwayBill || ""),
        invoice: String(g.invoiceNo || p.invoiceNo || ""),
        supplier: String(g.supplierName || p.supplierName || ""),
      }));
    });
    return out.sort((a, b) => b.shipDate.localeCompare(a.shipDate));
  });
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
