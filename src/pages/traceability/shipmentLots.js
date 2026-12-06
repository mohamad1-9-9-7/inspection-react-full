// src/pages/traceability/shipmentLots.js
//
// 🏷️ Internal lot numbers for an incoming QCS shipment (qcs_raw_material).
//
//   Shipment number  AM-SHP-000123      ← allocated by the SERVER on first save
//   Lot number       AM-SHP-000123-02   ← shipment number + the lot's sequence
//
// A LOT is one product + one production date + one expiry date inside ONE
// shipment. That answers the two cases the receiving team runs into:
//   • the same product arrives with two expiry dates → two lots;
//   • the same product with the same dates arrives on another day → it is a
//     different shipment report, so a different shipment number → another lot.
//
// The dates live on the SAMPLE columns (slaughterDate = production, expiryDate),
// the pieces/kilos on the PRODUCT LINES. A line names its lot through `lotKey`;
// when a product has only one lot every line of it belongs to that lot.
//
// The lot list is frozen into payload.lots on save, so a lot keeps its number
// even if the sample columns are later reordered. Records saved before lots
// existed get the same list derived on the fly (`lotsOf`).
import { isoDatesIn } from "../monitor/branches/_shared/dateTokens";
import { getRefNo } from "../../utils/reportRef";

export const SHIPMENT_TYPE = "qcs_raw_material";

const s = (v) => String(v ?? "").trim();
const num = (v) => {
  const n = parseFloat(s(v).replace(",", ".").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** One product, whether it carries a code or only a name. */
export function productKeyOf(code, name) {
  const c = s(code);
  if (c) return `C:${c.toUpperCase()}`;
  const n = s(name);
  return n ? `N:${n.toUpperCase()}` : "";
}

/** "2026-11-02 2026-11-05" for a multi-date cell; the raw text if nothing parses. */
export function datesText(v) {
  const d = isoDatesIn(v);
  if (d.length) return [...new Set(d)].sort().join(" ");
  return s(v);
}

/** The key that tells two lots of the same product apart. */
export const datesKeyOf = (prodDate, expiryDate) => `${s(prodDate)}|${s(expiryDate)}`;

/**
 * The lots of a shipment.
 * @param samples   payload.samples
 * @param lines     payload.productLines
 * @param prevLots  lots already saved on this record — their numbers are kept
 */
export function computeLots(samples = [], lines = [], prevLots = []) {
  const prev = Array.isArray(prevLots) ? prevLots : [];
  let maxSeq = prev.reduce((m, l) => Math.max(m, Number(l?.seq) || 0), 0);
  const map = new Map(); // productKey|datesKey → lot

  (Array.isArray(samples) ? samples : []).forEach((x, i) => {
    const code = s(x?.productCode || x?.itemCode);
    const name = s(x?.productName);
    const pk = productKeyOf(code, name);
    if (!pk) return;
    const prodDate = datesText(x?.slaughterDate || x?.productionDate);
    const expiryDate = datesText(x?.expiryDate);
    const dk = datesKeyOf(prodDate, expiryDate);
    const key = `${pk}#${dk}`;
    if (map.has(key)) {
      map.get(key).samples.push(i + 1);
      return;
    }
    const old = prev.find((l) => l && `${l.productKey}#${l.datesKey}` === key);
    map.set(key, {
      seq: old ? Number(old.seq) : 0,
      productKey: pk,
      datesKey: dk,
      code,
      name,
      prodDate,
      expiryDate,
      samples: [i + 1],
      qty: 0,
      weight: 0,
    });
  });

  const lots = [...map.values()];
  // new lots are numbered after every number this record ever used
  lots.forEach((l) => { if (!l.seq) l.seq = ++maxSeq; });

  // pieces / kilos from the product lines
  (Array.isArray(lines) ? lines : []).forEach((ln) => {
    const pk = productKeyOf(ln?.code || ln?.itemCode, ln?.name || ln?.productName);
    if (!pk) return;
    const mine = lots.filter((l) => l.productKey === pk);
    let target = null;
    if (mine.length === 1) target = mine[0];
    else if (ln?.lotKey) target = mine.find((l) => l.datesKey === ln.lotKey) || null;
    if (!target) {
      // two lots of this product and the line did not say which one
      mine.forEach((l) => { l.unassigned = true; });
      return;
    }
    target.qty += num(ln.qty ?? ln.quantity);
    target.weight += num(ln.weight ?? ln.kg ?? ln.weightKg);
  });

  return lots
    .sort((a, b) => a.seq - b.seq)
    .map((l) => ({ ...l, qty: +l.qty.toFixed(3), weight: +l.weight.toFixed(3) }));
}

/** The lots of a saved record: the frozen list, or derived for older records. */
export function lotsOf(recordOrPayload) {
  const p = recordOrPayload?.payload || recordOrPayload || {};
  if (Array.isArray(p.lots) && p.lots.length) return p.lots;
  return computeLots(p.samples, p.productLines);
}

/** The shipment's own number: AM-SHP-000123, or a "~SHP-date" placeholder. */
export function shipmentNoOf(recordOrPayload) {
  const ref = getRefNo(recordOrPayload, SHIPMENT_TYPE);
  if (ref) return ref;
  // shipments carry createdDate, not reportDate — keep a dated placeholder
  const p = recordOrPayload?.payload || recordOrPayload || {};
  const d = s(p.createdDate || p.date).slice(0, 10);
  return d ? `~SHP-${d}` : "";
}

/** AM-SHP-000123-02 */
export function formatLotNo(shipmentNo, seq) {
  const base = s(shipmentNo);
  const n = String(Number(seq) || 1).padStart(2, "0");
  return base ? `${base}-${n}` : `#${n}`;
}

/* ── Branch receiving: which lot is this line? ──────────────────────────────
   A branch receiving line knows the item code + production + expiry dates,
   never the lot. The lot is FOUND, never typed: every QCS lot of the same
   product carrying exactly those two dates is a candidate. Only shipments
   received at QCS on/before the branch's receiving day count (goods cannot
   reach a branch before they reached us), and when two shipments match the
   OLDEST wins — first in, first out (owner's rule, 6 Dec 2026). */

const isoDay = (v) => {
  const t = s(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const d = isoDatesIn(t);
  return d[0] || "";
};

/** shipment rows (qcs_raw_material) → Map("productKey|prod|exp" → candidates, oldest first) */
export function buildLotIndex(rows = []) {
  const idx = new Map();
  const add = (key, c) => {
    if (!idx.has(key)) idx.set(key, []);
    idx.get(key).push(c);
  };
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    const p = row?.payload || row || {};
    const shipDate = isoDay(p.createdDate || p.generalInfo?.receivedOn || p.date);
    const shipmentNo = shipmentNoOf(row?.payload ? row : p);
    lotsOf(p).forEach((l) => {
      const c = { lotNo: formatLotNo(shipmentNo, l.seq), shipDate, shipmentId: row?.id ?? null, seq: l.seq };
      const prods = s(l.prodDate).split(" ").filter(Boolean);
      const exps = s(l.expiryDate).split(" ").filter(Boolean);
      const keys = new Set([productKeyOf(l.code, ""), productKeyOf("", l.name)].filter(Boolean));
      keys.forEach((pk) => prods.forEach((pd) => exps.forEach((ex) => add(`${pk}|${pd}|${ex}`, c))));
    });
  });
  idx.forEach((list) => list.sort((a, b) => a.shipDate.localeCompare(b.shipDate) || a.seq - b.seq));
  return idx;
}

/**
 * The lot of one branch receiving line.
 * @returns {{ lotNo, others }} or null — `others` = how many more lots also matched.
 */
export function resolveLot(index, { code, name, productionDate, expiryDate, onDate }) {
  if (!index) return null;
  const pd = isoDay(productionDate);
  const ex = isoDay(expiryDate);
  if (!pd || !ex) return null;
  // the code is the stronger key; the name only when the code finds nothing
  const day = isoDay(onDate);
  const keys = [productKeyOf(code, ""), productKeyOf("", name)].filter(Boolean);
  let list = [];
  for (const pk of keys) {
    list = (index.get(`${pk}|${pd}|${ex}`) || []).filter((c) => !day || !c.shipDate || c.shipDate <= day);
    if (list.length) break;
  }
  const seen = new Set();
  const uniq = list.filter((c) => (seen.has(c.lotNo) ? false : seen.add(c.lotNo)));
  if (!uniq.length) return null;
  return { lotNo: uniq[0].lotNo, others: uniq.length - 1 };
}

/** Read what the user typed into a search box: a shipment or a lot number. */
export function parseLotQuery(text) {
  const t = s(text).toUpperCase().replace(/\s+/g, "");
  const m = t.match(/^(?:AM-)?SHP-?(\d{1,8})(?:[-/](\d{1,3}))?$/);
  if (!m) return null;
  return {
    shipmentNo: `AM-SHP-${m[1].padStart(6, "0")}`,
    seq: m[2] ? Number(m[2]) : null,
  };
}
