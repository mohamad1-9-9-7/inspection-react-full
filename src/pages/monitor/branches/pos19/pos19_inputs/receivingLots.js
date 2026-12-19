// src/pages/monitor/branches/pos19/pos19_inputs/receivingLots.js
//
// Traceability Log ← POS 19 Receiving Log: a RAW row's Original Production /
// Expiry dates are taken from what the branch itself received (item code
// first, then the name), and locked 🔒. Several deliveries of the same item =
// several lots; the newest one received on/before the log date that is not yet
// expired is picked, and the user can switch to another lot.

export const RECEIVING_TYPE = "pos19_receiving_log_butchery";

const normKey = (s) => String(s || "").replace(/\s+/g, " ").trim().toUpperCase();

/* "2026-12-03" | "03/12/2026" | "3-12-2026" (first date in the cell) → YYYY-MM-DD */
export function toYMD(v) {
  const s = String(v || "").trim();
  let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}

/**
 * rows = receiving report rows ({ payload: { reportDate, entries[] } }).
 * Returns { byCode: Map, byName: Map } → lots [{ key, receivedOn, prod, exp,
 * supplier, invoiceNo, code, name }], one per code + production + expiry.
 */
export function buildLotIndex(rows) {
  const lots = new Map();
  (rows || []).forEach((row) => {
    const p = row?.payload || row || {};
    const receivedOn = toYMD(p.reportDate || p.date || row?.reportDate);
    (Array.isArray(p.entries) ? p.entries : []).forEach((e) => {
      const code = String(e?.itemCode || "").trim();
      const name = String(e?.foodItem || "").trim();
      const prod = toYMD(e?.productionDate);
      const exp = toYMD(e?.expiryDate);
      if (!(code || name) || !(prod || exp)) return;
      const key = `${normKey(code || name)}|${prod}|${exp}`;
      const was = lots.get(key);
      if (was && was.receivedOn >= receivedOn) return;
      lots.set(key, {
        key, receivedOn, prod, exp, code, name,
        supplier: String(e?.supplier || "").trim(),
        invoiceNo: String(e?.invoiceNo || "").trim(),
      });
    });
  });
  const byCode = new Map();
  const byName = new Map();
  const push = (m, k, lot) => { if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(lot); };
  lots.forEach((lot) => { push(byCode, normKey(lot.code), lot); push(byName, normKey(lot.name), lot); });
  return { byCode, byName };
}

/** Lots of one item, best first (received by `onDate`, not expired, newest). */
export function lotsFor(index, code, name, onDate) {
  if (!index) return [];
  const c = normKey(code);
  let list = (c && index.byCode.get(c)) || [];
  if (!list.length) list = index.byName.get(normKey(name)) || [];
  const d = toYMD(onDate);
  return list
    .filter((l) => !d || !l.receivedOn || l.receivedOn <= d)
    .sort((a, b) => {
      const ea = d && a.exp && a.exp < d ? 1 : 0;
      const eb = d && b.exp && b.exp < d ? 1 : 0;
      return ea - eb || String(b.receivedOn).localeCompare(String(a.receivedOn));
    });
}

export const lotLabel = (l) =>
  [l.receivedOn && `Received ${l.receivedOn}`, l.supplier, l.invoiceNo && `Inv ${l.invoiceNo}`].filter(Boolean).join(" · ");

/** Puts a lot's dates on a RAW row (and marks them locked). */
export const withLot = (row, lot) => ({
  ...row,
  origProdDate: lot.prod || "",
  origExpDate: lot.exp || "",
  recvKey: lot.key,
  recvRef: lotLabel(lot),
});

/**
 * Fills every RAW row that has a product but no lot yet. Rows already on a
 * lot keep it; rows the receiving log doesn't know stay as typed.
 */
export function fillLotDates(inputs, index, onDate) {
  if (!index) return inputs;
  let changed = false;
  const out = inputs.map((x) => {
    if (!(x.rawCode || x.rawName)) return x;
    const lots = lotsFor(index, x.rawCode, x.rawName, onDate);
    // a lot stays while it is still valid for the log date (the date may
    // have moved back before that delivery arrived)
    if (x.recvKey && lots.some((l) => l.key === x.recvKey)) return x;
    if (!lots.length) {
      // hand-typed dates (no lot) are never touched; a stale lot is unlocked
      if (!x.recvKey) return x;
      changed = true;
      return { ...x, recvKey: "", recvRef: "", origProdDate: "", origExpDate: "" };
    }
    changed = true;
    return withLot(x, lots[0]);
  });
  return changed ? out : inputs;
}
