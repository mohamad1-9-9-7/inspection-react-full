// src/pages/monitor/branches/pos19/_shared/pos19Quick.js
// ───────────────────────────────────────────────────────────────────────────
// Al Warqa Kitchen phone entry (QR sticker on the hot-holding unit / grill /
// oven) — the data side.
//
// The phone and the desk sheet both write the SAME day record. There is no
// server merge endpoint for these sheets, so:
//   • the phone always re-reads the day's record, applies ONE change and
//     saves it straight away (applyToDay);
//   • the desk sheet, when it saves over an existing record, first pulls the
//     server copy and keeps whatever the phone added (mergeEntries), so an open
//     sheet never wipes a reading taken on a phone.
// Rows carry a stable `_rowId`; phone-made rows also carry `_src: "qr"`.
// ───────────────────────────────────────────────────────────────────────────
import { saveReport as outboxSave, newOutboxId, queuedMessage } from "../../../../../utils/reportOutbox";
import { getReportByDate, invalidateReportDates, reportId } from "./reportsApi";
import { ensureReportRules, formRefNow } from "../../_shared/reportRules";

const norm = (s) => String(s ?? "").trim();

export const newRowId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Give every row a `_rowId` (rows from before this change have none). */
export const withRowIds = (rows) => rows.map((r) => (r?._rowId ? r : { ...r, _rowId: newRowId() }));

/** What a row is about — matches an old desk row (no _rowId) to the server row in the same place. */
const nameOf = (r) => norm(r?.foodItem || r?.productName || r?.equipment || r?.glassItem || r?.woodenItem || r?.thermometerId).toLowerCase();

/**
 * Merge the server's rows into the desk sheet's rows before a save.
 *   • same `_rowId` (or, for an old row without one, same position + same
 *     product): every `slotKeys` field that is empty on the desk but filled on
 *     the server is taken from the server;
 *   • a phone row (`_src: "qr"`) the desk does not have is appended.
 * Desk values always win where both have one.
 */
/** Who saved a phone row — always taken from the server when the desk row has none. */
const SIGNER_KEYS = ["enteredBy", "enteredByNo", "checkedBy", "monitoredBy", "verifiedBy", "operator", "calibratedBy", "checkedByRow"];

export function mergeEntries(local, server, slotKeys = []) {
  const keys = [...new Set([...slotKeys, ...SIGNER_KEYS])];
  const srv = Array.isArray(server) ? server : [];
  const used = new Set();
  const out = (Array.isArray(local) ? local : []).map((row, i) => {
    let j = row?._rowId ? srv.findIndex((s) => s?._rowId === row._rowId) : -1;
    if (j < 0 && !row?._rowId && srv[i] && nameOf(srv[i]) && nameOf(srv[i]) === nameOf(row)) j = i;
    if (j < 0) return row?._rowId ? row : { ...row, _rowId: newRowId() };
    used.add(j);
    const s = srv[j];
    const next = { ...row, _rowId: row._rowId || s._rowId || newRowId() };
    keys.forEach((k) => { if (!norm(next[k]) && norm(s[k])) next[k] = s[k]; });
    return next;
  });
  srv.forEach((s, j) => {
    if (used.has(j) || s?._src !== "qr") return;
    if (out.some((r) => r._rowId && r._rowId === s._rowId)) return;
    out.push(s);
  });
  return out;
}

/** The day's record, read fresh (index cache dropped first). */
export async function readDayFresh(type, reportDate) {
  invalidateReportDates(type);
  return getReportByDate(type, reportDate);
}

const SHEET_ID = newOutboxId();

/**
 * Read the day's record, let `mutate(payload)` return the new payload, save.
 * `blank` = the payload a brand-new day starts from.
 * Returns { queued, message } — throws on a failed save.
 */
export async function applyToDay({ type, reportDate, blank, mutate, label }) {
  const row = await readDayFresh(type, reportDate);
  const id = row ? reportId(row) : null;
  // a new sheet takes its form number from Settings → Report rules (the blank's own is the fallback)
  await ensureReportRules();
  const seed = blank ? { ...blank, formRef: formRefNow(type, blank.formRef) } : blank;
  const base = row?.payload ? { ...row.payload } : { ...seed, reportDate };
  const payload = { ...mutate(base), reportDate, savedAt: Date.now() };
  if (!id && !payload._outboxId) payload._outboxId = `${SHEET_ID}:${type}:${reportDate}`;
  const r = await outboxSave({ body: { reporter: "pos19", type, payload }, id, label: label || `POS 19 ${type} ${reportDate}` });
  invalidateReportDates(type);
  return r.queued ? { queued: true, message: queuedMessage("ar") } : { queued: false, payload };
}
