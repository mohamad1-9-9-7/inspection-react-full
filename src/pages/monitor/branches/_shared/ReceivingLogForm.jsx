// src/pages/monitor/branches/_shared/ReceivingLogForm.jsx
// The ONE receiving-log input every branch uses (POS 6/10/11/15/19, FTR 1/2),
// drawn after the POS 6 sheet: document header, guidance, then the deliveries.
//
// One record per branch per day — the server keeps a unique index on
// (company, type, reportDate) — and a day can bring several suppliers. So the
// sheet holds DELIVERY blocks: each block asks supplier / invoice / receiver /
// vehicle °C once, above its own table of lines. Opening a date that already has
// a sheet loads it, so the second delivery of the day is added to the same
// record instead of being refused.
//
// Saved payload:
//   deliveries: [{ supplier, invoiceNo, receivedBy, vehicleTemp, images?, entries: [...] }]
//   entries:    every line of every delivery, flattened, with its delivery's
//               supplier / invoiceNo / receivedBy / vehicleTemp (and `quantity`)
//               stamped on — the shape the branch viewers and the Excel
//               backups already read, so nothing downstream had to change.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PRDReportHeader from "../production/_shared/PRDReportHeader";
import { useLang } from "../pos6/pos6I18n";
import FormShell, { FieldPanel, GuidanceNote, SaveBar, SignatureFooter } from "./BranchFormShell";
import { RECEIVING_GUIDANCE } from "./receivingGuidance";
import { parseClipboardGrid, pastedDateToIso, pastedTick } from "./receivingPaste";
import { ItemCodeInput, ItemNameInput, useCatalogIndex, resolvePair } from "./CodedProductField";
import { originOptions, countryFromTag } from "./originCountries";
import { getReportRowByDate, payloadOf, reportId } from "./reportApi";
import { queuedMessage, saveReport } from "../../../../utils/reportOutbox";
import { uploadImage } from "../../../../utils/imageUpload";
import { getCurrentUser } from "../../../../utils/perms";
import useShipmentLotIndex from "../../../traceability/useShipmentLotIndex";
import { resolveLot } from "../../../traceability/shipmentLots";
import { notify } from '../../../../utils/notify';

/* FTR receiving sheets: every line must carry these before the sheet saves.
   Remarks is also required on any line with a NC tick (remarksIfNC). Lot No. is
   never typed, so it is not listed. A column the branch hides is skipped. */
export const FTR_REQUIRED_LINE_COLS = [
  "itemCode", "foodItem", "netWeight", "foodTemp",
  "vehicleClean", "handlerHygiene", "appearanceOK", "firmnessOK", "smellOK", "packagingGood",
  "countryOfOrigin", "productionDate", "expiryDate",
];

/* Columns judged C / NC on arrival. */
const TICK_COLS = [
  { key: "vehicleClean",   label: "Vehicle clean",    w: 104 },
  { key: "handlerHygiene", label: "Handler hygiene",  w: 104 },
  { key: "appearanceOK",   label: "Appearance",       w: 104 },
  { key: "firmnessOK",     label: "Firmness",         w: 96 },
  { key: "smellOK",        label: "Smell",            w: 90 },
  { key: "packagingGood",  label: "Packaging intact", w: 104 },
];

const TEXT_COLS = [
  { key: "itemCode",  label: "Item code",       type: "code",    w: 130 },
  { key: "foodItem",  label: "Food item",       type: "product", w: 280 },
  { key: "netWeight", label: "Net weight (kg)", type: "number",  w: 120 },
  { key: "foodTemp",  label: "Food °C",         type: "number",  w: 100 },
];

const TAIL_COLS = [
  { key: "countryOfOrigin", label: "Country of origin", type: "country", w: 150 },
  { key: "productionDate",  label: "Production date",   type: "date", w: 170 },
  { key: "expiryDate",      label: "Expiry date",       type: "date", w: 170 },
  { key: "remarks",         label: "Remarks",           type: "text", w: 240 },
];

/* Fixed-layout table: every column keeps its width and the sheet scrolls
   sideways instead of squeezing inputs until dates and names are cut off. */
const NO_W = 48;
const DEL_W = 52;
const PHOTO_W = 92;
/* 🔒 Lot No. — never typed: found from the QCS shipments by item code +
   production + expiry dates (oldest matching shipment wins). */
const LOT_W = 200;
/* # + code + name stay pinned while scrolling to the C/NC and date columns. */
const STICKY_AT = { no: 0, itemCode: NO_W, foodItem: NO_W + TEXT_COLS[0].w };

/* `photo` = the one picture a line may carry (rowPhotos sheets). */
const LINE_KEYS = [...[...TEXT_COLS, ...TICK_COLS, ...TAIL_COLS].map((c) => c.key), "photo"];
/* Fields that belong to the delivery, not the line. */
const DELIVERY_KEYS = ["supplier", "invoiceNo", "receivedBy", "vehicleTemp"];
const STARTING_ROWS = 5;
const PHOTO_SLOTS = 4;

/* Older sheets stored √ / ✗ (POS 19); the form speaks C / NC. */
const toCNC = (v) => (v === "√" || v === "✓" ? "C" : v === "✗" || v === "×" ? "NC" : v || "");

/* A line with a remark asks for photos of that product (at least
   REMARK_PHOTOS_MIN, not mandatory). Kept apart from LINE_KEYS: it is a list. */
const REMARK_PHOTOS_MIN = 2;
const REMARK_PHOTOS_MAX = 6;
const hasRemark = (r) => String(r?.remarks ?? "").trim() !== "";
const remarkPhotosOf = (r) => (Array.isArray(r?.remarkPhotos) ? r.remarkPhotos.filter((x) => typeof x === "string" && x) : []);

const emptyRow = () => ({ ...Object.fromEntries(LINE_KEYS.map((k) => [k, ""])), remarkPhotos: [] });
const emptyDelivery = (rows = STARTING_ROWS) => ({
  supplier: "", invoiceNo: "", receivedBy: "", vehicleTemp: "", extra: {},
  images: Array(PHOTO_SLOTS).fill(""),
  rows: Array.from({ length: rows }, emptyRow),
});
const isFilled = (r) => LINE_KEYS.some((k) => String(r?.[k] ?? "").trim() !== "") || remarkPhotosOf(r).length > 0;

function todayDubai() {
  try { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }); }
  catch {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
}

/* A stored record → delivery blocks. New records carry `deliveries`; older
   ones only have flat `entries` with the supplier on every line, so lines are
   grouped back by supplier + invoice. */
function deliveriesFromPayload(p = {}, extraKeys = []) {
  const extraOf = (src, top = {}) => Object.fromEntries(extraKeys.map((k) => [k, String(src?.[k] ?? top?.[k] ?? "")]));
  const lineOf = (e) => {
    const r = emptyRow();
    LINE_KEYS.forEach((k) => { if (e?.[k] != null) r[k] = String(e[k]); });
    if (!r.netWeight && e?.quantity) r.netWeight = String(e.quantity).replace(/[^\d.]/g, "");
    TICK_COLS.forEach((c) => { r[c.key] = toCNC(r[c.key]); });
    r.remarkPhotos = remarkPhotosOf(e);
    r.lotNo = String(e?.lotNo ?? ""); // kept only as a fallback when the lots cannot load
    return r;
  };
  const padImages = (imgs) => {
    const a = Array.isArray(imgs) ? imgs.slice(0, PHOTO_SLOTS) : [];
    while (a.length < PHOTO_SLOTS) a.push("");
    return a.map((x) => (typeof x === "string" ? x : x?.url || ""));
  };

  if (Array.isArray(p.deliveries) && p.deliveries.length) {
    return p.deliveries.map((d) => ({
      supplier: d.supplier || "", invoiceNo: d.invoiceNo || "",
      receivedBy: d.receivedBy || "", vehicleTemp: d.vehicleTemp ?? "",
      extra: extraOf(d),
      images: padImages(d.images),
      rows: (d.entries || []).map(lineOf),
    }));
  }

  const groups = new Map();
  (Array.isArray(p.entries) ? p.entries : []).filter((e) => e && typeof e === "object").forEach((e) => {
    const supplier = e.supplier || p.supplier || "";
    const invoiceNo = e.invoiceNo || p.invoiceNo || "";
    const key = `${supplier}|${invoiceNo}`;
    if (!groups.has(key)) {
      groups.set(key, {
        supplier, invoiceNo,
        receivedBy: e.receivedBy || p.receivedBy || "",
        vehicleTemp: e.vehicleTemp ?? p.vehicleTemp ?? "",
        extra: extraOf(e, p),
        images: padImages([]),
        rows: [],
      });
    }
    const g = groups.get(key);
    if (Array.isArray(e.images) && e.images.some(Boolean) && !g.images.some(Boolean)) g.images = padImages(e.images);
    g.rows.push(lineOf(e));
  });
  return groups.size ? [...groups.values()] : [emptyDelivery()];
}

const STYLES = `
  .rl-delivery { background:#fff; border:1px solid #fed7aa; border-radius:14px; padding:12px 14px 14px; margin:14px 0; box-shadow:0 4px 14px rgba(249,115,22,.06); }
  .rl-delivery-head { display:flex; align-items:center; gap:10px; margin-bottom:6px; }
  .rl-delivery-no { background:#fff7ed; color:#c2410c; border:1px solid #fdba74; border-radius:999px; padding:3px 12px; font-weight:900; }
  .rl-delivery-sum { color:#64748b; font-weight:700; }
  .rl-delivery-head .ph-btn { margin-inline-start:auto; }
  .rl-delivery .ph-fieldbar { margin:6px 0 10px; }
  .rl-add-delivery { width:100%; padding:12px; border:2px dashed #fdba74; border-radius:14px; background:#fffbf5; color:#c2410c; font-weight:900; cursor:pointer; }
  .rl-add-delivery:hover { background:#fff7ed; }
  .rl-banner { margin:10px 0; padding:10px 14px; border-radius:12px; font-weight:700; }
  .rl-banner.info { background:#eff6ff; border:1px solid #bfdbfe; color:#1e40af; }
  .rl-banner.warn { background:#fef2f2; border:1px solid #fecaca; color:#991b1b; }
  .rl-table { table-layout:fixed; min-width:100%; }
  .rl-table thead th { white-space:normal; line-height:1.25; padding:10px 6px; vertical-align:middle; }
  .rl-table tbody td { padding:6px 5px; }
  .rl-table tbody tr { height:auto; }
  .rl-table .ph-input { padding:9px 10px; min-height:42px; }
  .rl-table .ph-select { padding:9px 4px; min-height:42px; }
  .rl-table input[type="date"] { padding-inline:8px; }
  .rl-table input[type="number"] { text-align:center; }
  @media (min-width: 900px) {
    .rl-table .rl-sticky { position:sticky; z-index:2; background:#fff; }
    .rl-table thead .rl-sticky { background:#0f172a; z-index:3; }
    /* every sticky cell shares one z-index, so the rows below paint over an
       open product list — lift the cell being typed in above its neighbours */
    .rl-table tbody .rl-sticky:focus-within { z-index:5; }
    .rl-table tbody tr:nth-child(even) .rl-sticky { background:#fafbfc; }
    .rl-table tbody tr:hover .rl-sticky { background:#eff6ff; }
    .rl-table .rl-sticky-last { box-shadow: 6px 0 8px -6px rgba(15,23,42,.25); }
    [dir="rtl"] .rl-table .rl-sticky-last { box-shadow: -6px 0 8px -6px rgba(15,23,42,.25); }
  }
  .rl-photos { display:flex; gap:10px; flex-wrap:wrap; margin-top:10px; align-items:center; }
  .rl-photo { width:96px; height:72px; border:1px dashed #cbd5e1; border-radius:10px; display:grid; place-items:center; position:relative; overflow:hidden; background:#f8fafc; cursor:pointer; color:#64748b; font-weight:700; }
  .rl-photo img { width:100%; height:100%; object-fit:cover; }
  .rl-photo button { position:absolute; top:3px; inset-inline-end:3px; border:0; border-radius:6px; background:rgba(15,23,42,.65); color:#fff; cursor:pointer; padding:0 6px; }
  .rl-table .rl-photo.rl-row-photo { width:72px; height:42px; margin:0 auto; font-size:18px; }
  .rl-remark-photos { display:flex; flex-wrap:wrap; gap:4px; align-items:center; margin-top:4px; }
  .rl-remark-thumb { position:relative; width:38px; height:38px; border-radius:6px; overflow:hidden; border:1px solid #cbd5e1; }
  .rl-remark-thumb img { width:100%; height:100%; object-fit:cover; }
  .rl-remark-thumb button { position:absolute; top:0; inset-inline-end:0; border:0; background:rgba(15,23,42,.65); color:#fff; cursor:pointer; padding:0 4px; line-height:1.2; font-size:11px; }
  .rl-remark-add { height:38px; padding:0 8px; border:1px dashed #f59e0b; border-radius:6px; display:inline-flex; align-items:center; cursor:pointer; color:#b45309; font-weight:800; background:#fffbeb; white-space:nowrap; }
  .rl-remark-hint { font-size:11px; font-weight:700; color:#15803d; }
  .rl-lot { min-height:42px; display:flex; align-items:center; gap:6px; padding:0 10px; border-radius:9px; background:#f1f5f9; border:1px solid #e2e8f0; font-weight:800; cursor:not-allowed; user-select:all; white-space:nowrap; overflow:hidden; }
  .rl-lot-more { font-size:11px; background:#fef3c7; color:#92400e; border-radius:999px; padding:1px 6px; }
  .rl-remark-hint-warn { color:#b45309; }
  .rl-table thead th.rl-req-col::after { content:"*"; color:#fca5a5; font-weight:900; margin-inline-start:3px; }
  .rl-table thead th.rl-req-cond::after { color:#fdba74; }
`;

const L = (isAr, en, ar) => (isAr ? ar : en);

const accountName = () => {
  const u = getCurrentUser() || {};
  return String(u.displayName || u.name || u.username || "").trim();
};

/**
 * @param {string}  branch      "POS 10"
 * @param {string}  type        "pos10_receiving_log_butchery"
 * @param {string}  reporter    "pos10"
 * @param {string}  documentNo  default form reference
 * @param {boolean} photos      4 photo slots per delivery (FTR trucks)
 * @param {Array}   extraFields more per-delivery fields, e.g. FTR's
 *                              [{ key: "dmApprovalNo", label, labelAr }]
 * @param {boolean} rowPhotos   one photo per line (own column)
 * @param {number}  productWidth width of the product-name column (px)
 * @param {boolean} preparedBy  "Report created by" signature beside
 *                              checked / verified (prefilled with the account)
 * @param {string[]} hideCols  line columns this branch does not use (e.g. FTR 1: ["countryOfOrigin"])
 * @param {string}  defaultSupplier  pre-filled supplier of a NEW delivery (still editable)
 * @param {object}  signatures  replaces the whole signature footer with the
 *                              caller's own (FTR 1: employee-number pickers):
 *                              { errors, fields(), load(payload), reset(), render() }
 * @param {string[]} requiredLineCols  line columns that must be filled on every
 *                              line before the sheet saves (keys of TEXT/TICK/TAIL_COLS)
 * @param {boolean} remarksIfNC Remarks become required on any line with a NC tick
 */
export default function ReceivingLogForm({
  branch, type, reporter, documentNo = "FSMS/BR/F01A", photos = false, extraFields = [],
  rowPhotos = false, productWidth = 0, preparedBy = false, signatures = null,
  hideCols = [], defaultSupplier = "", requiredLineCols = [], remarksIfNC = false,
}) {
  const tailCols = TAIL_COLS.filter((c) => !hideCols.includes(c.key));
  /* Required line fields, as a set of keys the branch does not hide. */
  const requiredSet = new Set(requiredLineCols.filter((k) => !hideCols.includes(k)));
  const labelOfCol = (key) => [...TEXT_COLS, ...TICK_COLS, ...TAIL_COLS].find((c) => c.key === key)?.label || key;
  /* Names of the required fields this line leaves empty (empty = nothing typed or picked). */
  const missingFieldsOf = (row) => {
    const miss = [];
    requiredLineCols.forEach((k) => {
      if (requiredSet.has(k) && String(row?.[k] ?? "").trim() === "") miss.push(labelOfCol(k));
    });
    if (remarksIfNC && !hideCols.includes("remarks")
      && TICK_COLS.some((c) => row?.[c.key] === "NC") && String(row?.remarks ?? "").trim() === "") {
      miss.push(labelOfCol("remarks"));
    }
    return miss;
  };
  /* Required-column marker: a CSS ::after star on the header cell (no extra node
     inside the title, so the header text and column widths stay untouched). */
  const condRemarks = remarksIfNC && !hideCols.includes("remarks");
  const headCls = (key) => {
    if (requiredSet.has(key)) return "rl-req-col";
    if (condRemarks && key === "remarks") return "rl-req-col rl-req-cond";
    return "";
  };
  const headTitle = (key) => (condRemarks && key === "remarks" && !requiredSet.has(key)
    ? L(isAr, "Required when any line is NC", "مطلوب إذا أي سطر فيه NC") : undefined);
  const newDelivery = (rows) => ({ ...emptyDelivery(rows), supplier: defaultSupplier });
  const { t, dir, isAr } = useLang();

  const textCols = productWidth
    ? TEXT_COLS.map((c) => (c.key === "foodItem" ? { ...c, w: productWidth } : c))
    : TEXT_COLS;
  const tableW = NO_W + DEL_W + LOT_W + (rowPhotos ? PHOTO_W : 0)
    + [...textCols, ...TICK_COLS, ...tailCols].reduce((s, c) => s + c.w, 0);

  /* Country of origin: a dropdown of the countries we receive from (catalog
     origin tags) + "Local"; picking a product fills it from the catalog. */
  const { byCode: catalogByCode, byName: catalogByName } = useCatalogIndex();
  const catalogItems = useMemo(() => [...(catalogByCode?.values?.() || [])], [catalogByCode]);
  const countryList = useMemo(() => originOptions(catalogItems), [catalogItems]);
  const originByCode = useMemo(() => {
    const m = new Map();
    catalogItems.forEach((it) => {
      const c = countryFromTag(it?.origin);
      const k = String(it?.item_code ?? "").trim();
      if (c && k && !m.has(k)) m.set(k, c);
    });
    return m;
  }, [catalogItems]);

  const [date, setDate] = useState(todayDubai);

  /* 🔒 the lot of a line — read-only, recomputed from code + dates */
  const lotIdx = useShipmentLotIndex();
  const lotOf = (row) =>
    lotIdx.status === "ready"
      ? resolveLot(lotIdx.index, {
          code: row.itemCode, name: row.foodItem,
          productionDate: row.productionDate, expiryDate: row.expiryDate, onDate: date,
        })
      : undefined;
  const lotToSave = (row) => {
    if (lotIdx.status !== "ready") return row.lotNo || ""; // never wipe a stored lot because the list failed to load
    return lotOf(row)?.lotNo || "";
  };
  const [formRef, setFormRef] = useState(documentNo);
  const [deliveries, setDeliveries] = useState(() => [newDelivery()]);
  const [checkedBy, setCheckedBy] = useState("");
  const [verifiedBy, setVerifiedBy] = useState("");
  const [createdBy, setCreatedBy] = useState(() => (preparedBy ? accountName() : ""));
  // latest caller signatures (loadDay is memoised on type only)
  const sigRef = useRef(signatures);
  sigRef.current = signatures;

  const [recordId, setRecordId] = useState(null);   // the day's record, once it exists
  const [loadingDay, setLoadingDay] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [opMsg, setOpMsg] = useState("");
  const [uploading, setUploading] = useState("");
  const msgTimer = useRef(null);

  const flash = (text, keep = 4000) => {
    setOpMsg(text);
    clearTimeout(msgTimer.current);
    if (keep) msgTimer.current = setTimeout(() => setOpMsg(""), keep);
  };

  /* Load the day's sheet (if any) whenever the date changes. */
  const loadDay = useCallback(async (d) => {
    setLoadingDay(true);
    setLoadError("");
    try {
      const row = await getReportRowByDate(type, d);
      if (row) {
        const p = payloadOf(row) || {};
        setRecordId(reportId(row));
        setDeliveries(deliveriesFromPayload(p, extraFields.map((f) => f.key)));
        if (p.formRef) setFormRef(p.formRef);
        setCheckedBy(p.checkedBy || p.receivedBy || "");
        setVerifiedBy(p.verifiedBy || "");
        setCreatedBy(p.createdBy || (preparedBy ? accountName() : ""));
        sigRef.current?.load(p);
      } else {
        setRecordId(null);
        setDeliveries([newDelivery()]);
        setCheckedBy("");
        setVerifiedBy("");
        setCreatedBy(preparedBy ? accountName() : "");
        sigRef.current?.reset();
      }
    } catch (e) {
      // Without knowing whether the day has a sheet, saving could file a
      // second one — keep the form but block saving until a reload works.
      setRecordId(null);
      setLoadError(String(e?.message || e));
    } finally {
      setLoadingDay(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  useEffect(() => { if (date) loadDay(date); }, [date, loadDay]);

  /* ── editing helpers ── */
  const patchDelivery = (di, patch) =>
    setDeliveries((prev) => prev.map((d, i) => (i === di ? { ...d, ...patch } : d)));
  const updateRow = (di, ri, key, val) =>
    setDeliveries((prev) => prev.map((d, i) => (i !== di ? d : {
      ...d, rows: d.rows.map((r, j) => (j === ri ? { ...r, [key]: val } : r)),
    })));
  // Code and name are one unit — a catalog pick on either side rewrites both.
  const updateProduct = (di, ri, { code, name }) =>
    setDeliveries((prev) => prev.map((d, i) => (i !== di ? d : {
      ...d, rows: d.rows.map((r, j) => {
        if (j !== ri) return r;
        const next = { ...r, itemCode: code, foodItem: name };
        // the catalog knows where the product comes from — only fills an empty cell
        const origin = originByCode.get(String(code ?? "").trim());
        if (origin && !String(r.countryOfOrigin ?? "").trim()) next.countryOfOrigin = origin;
        return next;
      }),
    })));
  /* Excel paste: a column (or block) lands from (ri, column) downward. */
  const pasteGrid = (di, ri, colKey, e) => {
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (!/[\t\n]/.test(text.replace(/\r?\n$/, ""))) return; // one value → normal paste
    const grid = parseClipboardGrid(text);
    if (!grid.length) return;
    e.preventDefault();
    const cols = [...textCols, ...TICK_COLS, ...tailCols];
    const start = cols.findIndex((c) => c.key === colKey);
    if (start < 0) return;
    const tickKeys = new Set(TICK_COLS.map((c) => c.key));
    const countryOf = (v) => countryList.find((n) => n.toLowerCase() === String(v).trim().toLowerCase()) || String(v).trim();
    setDeliveries((prev) => prev.map((d, i) => {
      if (i !== di) return d;
      const rows = d.rows.slice();
      while (rows.length < ri + grid.length) rows.push(emptyRow());
      grid.forEach((cells, k) => {
        const r = { ...rows[ri + k] };
        let code = null; let name = null;
        cells.forEach((raw, j) => {
          const c = cols[start + j];
          if (!c) return;
          if (c.type === "code") code = raw;
          else if (c.type === "product") name = raw;
          else if (tickKeys.has(c.key)) r[c.key] = pastedTick(raw);
          else if (c.type === "number") r[c.key] = String(raw).replace(/,/g, ".").replace(/[^\d.-]/g, "");
          else if (c.type === "date") r[c.key] = pastedDateToIso(raw);
          else if (c.type === "country") r[c.key] = raw ? countryOf(raw) : "";
          else r[c.key] = raw;
        });
        if (code !== null || name !== null) {
          // a code alone fills the name from the catalog (and a name alone the code)
          const pair = resolvePair({
            code: code ?? (name !== null ? "" : r.itemCode), name: name ?? "",
            byCode: catalogByCode, byName: catalogByName,
          });
          r.itemCode = code !== null || pair.code ? pair.code : r.itemCode;
          r.foodItem = pair.name || (name ?? (code !== null ? "" : r.foodItem));
          const origin = originByCode.get(String(r.itemCode ?? "").trim());
          if (origin && !String(r.countryOfOrigin ?? "").trim()) r.countryOfOrigin = origin;
        }
        rows[ri + k] = r;
      });
      return { ...d, rows };
    }));
  };
  const addRow = (di) => patchDelivery(di, { rows: [...deliveries[di].rows, emptyRow()] });
  const removeRow = (di, ri) =>
    setDeliveries((prev) => prev.map((d, i) => (i !== di || d.rows.length <= 1 ? d : { ...d, rows: d.rows.filter((_, j) => j !== ri) })));
  const addDelivery = () => setDeliveries((prev) => [...prev, newDelivery(3)]);
  const removeDelivery = (di) => {
    const d = deliveries[di];
    const hasData = d.rows.some(isFilled) || DELIVERY_KEYS.some((k) => String(d[k] ?? "").trim());
    if (hasData && !window.confirm(L(isAr, "Remove this delivery and its lines from the sheet?", "حذف هالتوريدة وأسطرها من الورقة؟"))) return;
    setDeliveries((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== di) : [newDelivery()]));
  };

  async function pickPhoto(di, slot, file) {
    if (!file) return;
    setUploading(`${di}:${slot}`);
    try {
      const url = await uploadImage(file, `${type}_photo`);
      setDeliveries((prev) => prev.map((d, i) => {
        if (i !== di) return d;
        const images = [...d.images];
        images[slot] = url;
        return { ...d, images };
      }));
    } catch (e) {
      notify(L(isAr, "Photo upload failed: ", "فشل رفع الصورة: ") + (e?.message || e));
    } finally {
      setUploading("");
    }
  }
  async function pickRowPhoto(di, ri, file) {
    if (!file) return;
    setUploading(`row:${di}:${ri}`);
    try {
      const url = await uploadImage(file, `${type}_line_photo`);
      updateRow(di, ri, "photo", url);
    } catch (e) {
      notify(L(isAr, "Photo upload failed: ", "فشل رفع الصورة: ") + (e?.message || e));
    } finally {
      setUploading("");
    }
  }
  /* Photos of a product that got a remark (several at once from the gallery). */
  async function pickRemarkPhotos(di, ri, fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setUploading(`remark:${di}:${ri}`);
    try {
      for (const file of files) {
        const url = await uploadImage(file, `${type}_remark_photo`);
        setDeliveries((prev) => prev.map((d, i) => (i !== di ? d : {
          ...d,
          rows: d.rows.map((r, j) => (j !== ri ? r : {
            ...r, remarkPhotos: [...remarkPhotosOf(r), url].slice(0, REMARK_PHOTOS_MAX),
          })),
        })));
      }
    } catch (e) {
      notify(L(isAr, "Photo upload failed: ", "فشل رفع الصورة: ") + (e?.message || e));
    } finally {
      setUploading("");
    }
  }
  const removeRemarkPhoto = (di, ri, k) =>
    setDeliveries((prev) => prev.map((d, i) => (i !== di ? d : {
      ...d,
      rows: d.rows.map((r, j) => (j !== ri ? r : { ...r, remarkPhotos: remarkPhotosOf(r).filter((_, x) => x !== k) })),
    })));

  const removePhoto = (di, slot) =>
    setDeliveries((prev) => prev.map((d, i) => {
      if (i !== di) return d;
      const images = [...d.images];
      images[slot] = "";
      return { ...d, images };
    }));

  /* ── save ── */
  async function handleSave() {
    if (!date) return flash("⚠️ " + t("hdr_report_date"));
    if (date > todayDubai()) {
      return flash("⚠️ " + L(isAr, `${date} is in the future — check the report date.`, `التاريخ ${date} بالمستقبل — تأكد من تاريخ التقرير.`), 6000);
    }
    if (loadError) return flash("⚠️ " + L(isAr, "Couldn't check this date's sheet — reload and try again.", "ما قدرنا نتأكد من ورقة هاليوم — حدّث الصفحة وجرّب مرة تانية."), 6000);

    const used = deliveries
      .map((d) => ({ ...d, lines: d.rows.filter(isFilled).map((r) => ({ ...r, lotNo: lotToSave(r) })) }))
      .filter((d) => d.lines.length || DELIVERY_KEYS.some((k) => String(d[k] ?? "").trim()));
    if (!used.length || !used.some((d) => d.lines.length)) return flash("⚠️ " + t("rc_req_row"));

    // Required fields on every filled line — numbered as the sheet shows them.
    for (let di = 0; di < deliveries.length; di++) {
      const rows = deliveries[di].rows;
      for (let ri = 0; ri < rows.length; ri++) {
        if (!isFilled(rows[ri])) continue;
        const miss = missingFieldsOf(rows[ri]);
        if (miss.length) {
          return flash(`⚠️ ${L(isAr, "Delivery", "التوريدة")} ${di + 1}, ${L(isAr, "line", "السطر")} ${ri + 1}: `
            + `${L(isAr, "required —", "مطلوب —")} ${miss.join(", ")}`, 8000);
        }
      }
    }

    for (let di = 0; di < used.length; di++) {
      const d = used[di];
      const n = di + 1;
      // The invoice number is what tells one delivery from another.
      if (!String(d.supplier).trim() || !String(d.invoiceNo).trim()) {
        return flash(`⚠️ ${L(isAr, "Delivery", "التوريدة")} ${n}: ${t("rc_req_delivery")}`, 7000);
      }
      if (!d.lines.length) return flash(`⚠️ ${L(isAr, "Delivery", "التوريدة")} ${n}: ${t("rc_req_row")}`);
      for (let i = 0; i < d.lines.length; i++) {
        const e = d.lines[i];
        if (e.productionDate && e.expiryDate && e.expiryDate <= e.productionDate) {
          return flash(`⚠️ ${L(isAr, "Delivery", "التوريدة")} ${n}, ${i + 1}: ${t("rc_bad_dates")}`, 6000);
        }
      }
    }
    // Lines with a remark should carry photos of the product — asked, not forced.
    const shortOnPhotos = used.reduce(
      (n, d) => n + d.lines.filter((e) => hasRemark(e) && remarkPhotosOf(e).length < REMARK_PHOTOS_MIN).length, 0);
    if (shortOnPhotos && !window.confirm(L(isAr,
      `${shortOnPhotos} line(s) have a remark but fewer than ${REMARK_PHOTOS_MIN} photos of the product.
Save anyway?`,
      `في ${shortOnPhotos} سطر عليه ملاحظة وفيه أقل من ${REMARK_PHOTOS_MIN} صور للمنتج.
بدك تحفظ هيك؟`))) return;

    if (signatures) {
      if (signatures.errors.length) return flash("⚠️ " + signatures.errors.join(" · "), 8000);
    } else {
      if (preparedBy && !createdBy.trim()) {
        return flash("⚠️ " + L(isAr, "Report created by", "تم إنشاء التقرير بواسطة"));
      }
      if (!checkedBy.trim() || !verifiedBy.trim()) {
        return flash("⚠️ " + t("sig_checked_by") + " / " + t("sig_verified_by"));
      }
    }

    const outDeliveries = used.map((d) => ({
      supplier: d.supplier.trim(),
      invoiceNo: d.invoiceNo.trim(),
      receivedBy: d.receivedBy.trim(),
      vehicleTemp: d.vehicleTemp,
      ...Object.fromEntries(extraFields.map((f) => [f.key, String(d.extra?.[f.key] ?? "").trim()])),
      ...(photos ? { images: d.images.filter(Boolean) } : {}),
      entries: d.lines,
    }));
    // Flat, per-line copy in the shape every existing viewer/exporter reads.
    const entries = outDeliveries.flatMap((d) =>
      d.entries.map((e, i) => ({
        ...e,
        supplier: d.supplier,
        invoiceNo: d.invoiceNo,
        receivedBy: d.receivedBy,
        vehicleTemp: d.vehicleTemp,
        ...Object.fromEntries(extraFields.map((f) => [f.key, d[f.key] || ""])),
        // aliases older viewers read the weight under (POS 10 / POS 11)
        quantity: e.netWeight ? `${e.netWeight} KG` : "",
        weightKg: e.netWeight || "",
        ...(photos && i === 0 && d.images?.length ? { images: d.images } : {}),
      }))
    );
    const uniq = (k) => [...new Set(outDeliveries.map((d) => d[k]).filter(Boolean))].join(" / ");

    const payload = {
      branch,
      documentNo,
      formRef,
      reportDate: date,
      deliveries: outDeliveries,
      entries,
      supplier: uniq("supplier"),
      invoiceNo: uniq("invoiceNo"),
      receivedBy: uniq("receivedBy"),
      vehicleTemp: outDeliveries[0]?.vehicleTemp ?? "",
      ...(signatures
        ? signatures.fields()
        : { ...(preparedBy ? { createdBy: createdBy.trim() } : {}), checkedBy, verifiedBy }),
      savedAt: Date.now(),
    };

    setSaving(true);
    setOpMsg("⏳");
    try {
      const { queued, report } = await saveReport({
        body: { reporter, type, payload },
        id: recordId || null,
        label: `${branch} Receiving Log ${date}`,
      });
      if (!queued && !recordId) {
        const newId = report?.id ?? report?._id ?? null;
        if (newId) setRecordId(newId);
      }
      flash(queued ? queuedMessage(isAr ? "ar" : "en") : "✅", queued ? 7000 : 4000);
    } catch (e) {
      if (e?.status === 409) {
        // Someone filed this day meanwhile — load it so nothing is overwritten.
        flash("⚠️ " + L(isAr,
          "A sheet for this date was just saved from another device. It is loaded now — add your delivery to it and save again.",
          "انحفظت ورقة لهاليوم من جهاز تاني هلّق. فتحناها — ضيف توريدتك عليها واحفظ مرة تانية."), 9000);
        loadDay(date);
      } else {
        flash("❌ " + (e?.message || t("msg_failed")), 7000);
      }
    } finally {
      setSaving(false);
    }
  }

  const alignStart = isAr ? "right" : "left";
  /* Props for a pinned cell (#, code, name); plain cells get only their class. */
  const stickyCell = (key, cls = "") => {
    if (!(key in STICKY_AT)) return cls ? { className: cls } : {};
    return {
      className: `${cls} rl-sticky${key === "foodItem" ? " rl-sticky-last" : ""}`.trim(),
      style: { insetInlineStart: STICKY_AT[key] },
    };
  };

  return (
    <FormShell dir={dir}>
      <style>{STYLES}</style>
      <PRDReportHeader
        title="Receiving Log"
        titleAr="سجل استلام البضائع"
        subtitle={t("rc_subtitle")}
        accent="#f97316"
        fields={[
          { label: "Form ref.",          value: formRef, onChange: setFormRef },
          { labelKey: "hdr_revision_no", value: "0" },
          { label: t("hdr_branch"),      value: branch },
          { labelKey: "hdr_issued_by",   value: "QA" },
          { labelKey: "hdr_controlling", value: "Quality Controller" },
          { labelKey: "hdr_report_date", type: "date", value: date, onChange: setDate },
        ]}/>

      <GuidanceNote isAr={isAr} accent="#f97316" items={RECEIVING_GUIDANCE} />

      {loadingDay ? (
        <div className="rl-banner info">⏳ {L(isAr, "Checking this date…", "عم نتأكد من هاليوم…")}</div>
      ) : loadError ? (
        <div className="rl-banner warn">⚠️ {L(isAr, "Couldn't check whether this date already has a sheet. Reload before saving.", "ما قدرنا نتأكد إذا هاليوم إله ورقة. حدّث الصفحة قبل الحفظ.")}</div>
      ) : recordId ? (
        <div className="rl-banner info">
          📄 {L(isAr,
            "This date already has a sheet — it is open below. Add the new delivery with “Add delivery”; saving updates the same sheet.",
            "هاليوم إله ورقة محفوظة — فتحناها تحت. ضيف التوريدة الجديدة من «إضافة توريدة»، والحفظ بيحدّث نفس الورقة.")}
        </div>
      ) : (
        <div className="ph-hint">🧾 {L(isAr,
          "One sheet per day. Each delivery (supplier + invoice) gets its own block; a second delivery the same day is added as another block.",
          "ورقة وحدة لكل يوم. كل توريدة (مورد + فاتورة) إلها بلوك؛ التوريدة التانية بنفس اليوم بتنضاف كبلوك جديد.")}</div>
      )}

      {deliveries.map((d, di) => {
        const filled = d.rows.filter(isFilled).length;
        return (
          <section className="rl-delivery" key={di}>
            <div className="rl-delivery-head">
              <span className="rl-delivery-no">{L(isAr, "Delivery", "توريدة")} {di + 1}</span>
              <span className="rl-delivery-sum">
                {[d.supplier, d.invoiceNo && `#${d.invoiceNo}`, filled ? `${filled} ${L(isAr, "line(s)", "سطر")}` : ""].filter(Boolean).join(" · ")}
              </span>
              {deliveries.length > 1 && (
                <button type="button" onClick={() => removeDelivery(di)} className="ph-btn ph-btn-ghost">
                  ✕ {L(isAr, "Remove delivery", "حذف التوريدة")}
                </button>
              )}
            </div>

            <FieldPanel
              title={t("rc_delivery")}
              align={alignStart}
              fields={[
                { key: "supplier",    label: t("rc_supplier"),     value: d.supplier,    onChange: (v) => patchDelivery(di, { supplier: v }),    required: true },
                { key: "invoiceNo",   label: t("rc_invoice_no"),   value: d.invoiceNo,   onChange: (v) => patchDelivery(di, { invoiceNo: v }),   required: true },
                { key: "receivedBy",  label: t("rc_received_by"),  value: d.receivedBy,  onChange: (v) => patchDelivery(di, { receivedBy: v }) },
                { key: "vehicleTemp", label: t("rc_vehicle_temp"), value: d.vehicleTemp, onChange: (v) => patchDelivery(di, { vehicleTemp: v }), type: "number" },
                ...extraFields.map((f) => ({
                  key: f.key,
                  label: isAr && f.labelAr ? f.labelAr : f.label,
                  value: d.extra?.[f.key] || "",
                  onChange: (v) => patchDelivery(di, { extra: { ...(d.extra || {}), [f.key]: v } }),
                })),
              ]}
            />

            <div className="ph-toolbar">
              <div className="ph-legend">
                <span><b className="ph-chip-c">C</b> {t("ph_conform")}</span>
                <span><b className="ph-chip-nc">NC</b> {t("ph_nonconform")}</span>
              </div>
              <button type="button" onClick={() => addRow(di)} className="ph-btn ph-btn-ghost">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 5v14M5 12h14" /></svg>
                {L(isAr, "Add line", "إضافة سطر")}
              </button>
            </div>

            <div className="ph-table-wrap ph-scroll-x">
              <table className="ph-table rl-table" style={{ width: tableW }}>
                <colgroup>
                  <col style={{ width: NO_W }} />
                  {[...textCols, ...TICK_COLS, ...tailCols].map((c) => <col key={c.key} style={{ width: c.w }} />)}
                  <col style={{ width: LOT_W }} />
                  {rowPhotos && <col style={{ width: PHOTO_W }} />}
                  <col style={{ width: DEL_W }} />
                </colgroup>
                <thead>
                  <tr>
                    <th {...stickyCell("no")}>{t("ph_col_no")}</th>
                    {textCols.map((c) => <th key={c.key} {...stickyCell(c.key, headCls(c.key))} title={headTitle(c.key)}>{c.label}</th>)}
                    {TICK_COLS.map((c) => <th key={c.key} className={headCls(c.key) || undefined} title={headTitle(c.key)}>{c.label}</th>)}
                    {tailCols.map((c) => <th key={c.key} className={headCls(c.key) || undefined} title={headTitle(c.key)} style={{ textAlign: alignStart }}>{c.label}</th>)}
                    <th title={L(isAr, "Filled automatically from the QCS shipments — cannot be edited", "يتعبّى تلقائياً من شحنات القصيص — ما بينعدّل")}>🔒 Lot No.</th>
                    {rowPhotos && <th>{L(isAr, "Photo", "صورة")}</th>}
                    <th className="no-print" />
                  </tr>
                </thead>
                <tbody>
                  {d.rows.map((row, ri) => (
                    <tr key={ri}>
                      <td {...stickyCell("no", "ph-num")}>{ri + 1}</td>
                      {textCols.map((c) => (
                        <td key={c.key} {...stickyCell(c.key)} onPasteCapture={(e) => pasteGrid(di, ri, c.key, e)}>
                          {c.type === "code" ? (
                            <ItemCodeInput code={row.itemCode || ""} name={row.foodItem || ""}
                              onChange={(pair) => updateProduct(di, ri, pair)} className="ph-input" />
                          ) : c.type === "product" ? (
                            <ItemNameInput code={row.itemCode || ""} name={row.foodItem || ""}
                              onChange={(pair) => updateProduct(di, ri, pair)} className="ph-input"
                              placeholder="Search code or product…" />
                          ) : (
                            <input type={c.type} value={row[c.key]} className="ph-input"
                              onChange={(e) => updateRow(di, ri, c.key, e.target.value)} />
                          )}
                        </td>
                      ))}
                      {TICK_COLS.map((c) => {
                        const v = row[c.key];
                        return (
                          <td key={c.key} className="ph-cell-select" onPasteCapture={(e) => pasteGrid(di, ri, c.key, e)}>
                            <select value={v} onChange={(e) => updateRow(di, ri, c.key, e.target.value)}
                              className={`ph-select ph-select-${v === "C" ? "ok" : v === "NC" ? "bad" : "empty"}`}>
                              <option value="">—</option>
                              <option value="C">C</option>
                              <option value="NC">NC</option>
                            </select>
                          </td>
                        );
                      })}
                      {tailCols.map((c) => (
                        <td key={c.key} className={c.type === "country" ? "ph-cell-select" : undefined}
                          onPasteCapture={(e) => pasteGrid(di, ri, c.key, e)}>
                          {c.type === "country" ? (
                            <select value={row[c.key] || ""} className="ph-select"
                              onChange={(e) => updateRow(di, ri, c.key, e.target.value)}>
                              <option value="">—</option>
                              {countryList.map((name) => <option key={name} value={name}>{name}</option>)}
                              {/* a value typed before the dropdown existed stays selectable */}
                              {row[c.key] && !countryList.includes(row[c.key]) && (
                                <option value={row[c.key]}>{row[c.key]}</option>
                              )}
                            </select>
                          ) : (
                            <input type={c.type} value={row[c.key]} className="ph-input"
                              onChange={(e) => updateRow(di, ri, c.key, e.target.value)} />
                          )}
                          {c.key === "remarks" && hasRemark(row) && (() => {
                            const pics = remarkPhotosOf(row);
                            const short = pics.length < REMARK_PHOTOS_MIN;
                            return (
                              <div className="rl-remark-photos">
                                {pics.map((src, k) => (
                                  <span key={k} className="rl-remark-thumb">
                                    <img src={src} alt="" />
                                    <button type="button" onClick={() => removeRemarkPhoto(di, ri, k)} title={t("btn_remove")}>×</button>
                                  </span>
                                ))}
                                {pics.length < REMARK_PHOTOS_MAX && (
                                  <label className="rl-remark-add" title={L(isAr, "Add photos of this product", "أضف صور لهالمنتج")}>
                                    {uploading === `remark:${di}:${ri}` ? "⏳" : "📷 +"}
                                    <input type="file" accept="image/*" multiple hidden
                                      onChange={(e) => { pickRemarkPhotos(di, ri, e.target.files); e.target.value = ""; }} />
                                  </label>
                                )}
                                <span className={short ? "rl-remark-hint rl-remark-hint-warn" : "rl-remark-hint"}>
                                  {short
                                    ? L(isAr, `Attach at least ${REMARK_PHOTOS_MIN} photos (${pics.length}/${REMARK_PHOTOS_MIN})`, `أرفق ${REMARK_PHOTOS_MIN} صور على الأقل (${pics.length}/${REMARK_PHOTOS_MIN})`)
                                    : `✓ ${pics.length}`}
                                </span>
                              </div>
                            );
                          })()}
                        </td>
                      ))}
                      <td>{(() => {
                        // 🔒 read-only on purpose: no input, nothing to type or pick
                        const box = (content, color, title) => (
                          <div className="rl-lot" title={title} style={{ color }}>{content}</div>
                        );
                        if (!isFilled(row)) return box("", "#94a3b8");
                        if (lotIdx.status === "loading") return box("…", "#94a3b8", L(isAr, "Loading QCS lots…", "عم نحمّل دفعات القصيص…"));
                        if (lotIdx.status === "error") {
                          return box(row.lotNo || "—", row.lotNo ? "#312e81" : "#94a3b8",
                            L(isAr, "Couldn't load the QCS lots — the stored value is shown", "ما قدرنا نحمّل دفعات القصيص — عم يبين الرقم المحفوظ"));
                        }
                        if (!row.productionDate || !row.expiryDate || !(row.itemCode || row.foodItem)) {
                          return box("—", "#94a3b8", L(isAr, "Fills itself once the code and both dates are entered", "بيتعبّى لحاله بعد الكود وتاريخ الإنتاج والانتهاء"));
                        }
                        const hit = lotOf(row);
                        if (!hit) return box(L(isAr, "No lot", "لا يوجد"), "#b45309", L(isAr, "No QCS shipment has this code with these two dates", "ما في شحنة بالقصيص بهالكود وهالتاريخين"));
                        return box(
                          <>
                            <b dir="ltr">{hit.lotNo}</b>
                            {hit.others ? <span className="rl-lot-more">+{hit.others}</span> : null}
                          </>,
                          "#312e81",
                          hit.others
                            ? L(isAr, `${hit.others + 1} shipments match — the oldest was taken (first in, first out)`, `في ${hit.others + 1} شحنات مطابقة — انأخدت الأقدم`)
                            : L(isAr, "Matched from the QCS shipment", "مطابق من شحنة القصيص"),
                        );
                      })()}</td>
                      {rowPhotos && (
                        <td>
                          <label className="rl-photo rl-row-photo" title={L(isAr, "Line photo", "صورة السطر")}>
                            {uploading === `row:${di}:${ri}` ? "⏳" : row.photo ? (
                              <>
                                <img src={row.photo} alt="" />
                                <button type="button" onClick={(e) => { e.preventDefault(); updateRow(di, ri, "photo", ""); }}>×</button>
                              </>
                            ) : "📷"}
                            {!row.photo && (
                              <input type="file" accept="image/*" hidden
                                onChange={(e) => { pickRowPhoto(di, ri, e.target.files?.[0]); e.target.value = ""; }} />
                            )}
                          </label>
                        </td>
                      )}
                      <td className="no-print">
                        {/* removing a draft line is editing, not deleting data — no data-delete-action */}
                        <button type="button" onClick={() => removeRow(di, ri)} className="ph-btn-icon ph-btn-danger"
                          title={t("btn_remove")} disabled={d.rows.length === 1}>×</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {photos && (
              <div className="rl-photos">
                <span className="rl-delivery-sum">📷 {L(isAr, "Delivery photos", "صور التوريدة")}</span>
                {d.images.map((src, slot) => (
                  <label key={slot} className="rl-photo" title={L(isAr, "Add photo", "إضافة صورة")}>
                    {uploading === `${di}:${slot}` ? "⏳" : src ? (
                      <>
                        <img src={src} alt="" />
                        <button type="button" onClick={(e) => { e.preventDefault(); removePhoto(di, slot); }}>×</button>
                      </>
                    ) : "+"}
                    {!src && (
                      <input type="file" accept="image/*" hidden
                        onChange={(e) => { pickPhoto(di, slot, e.target.files?.[0]); e.target.value = ""; }} />
                    )}
                  </label>
                ))}
              </div>
            )}
          </section>
        );
      })}

      <button type="button" className="rl-add-delivery" onClick={addDelivery}>
        ＋ {L(isAr, "Add delivery (another supplier / invoice)", "إضافة توريدة (مورد / فاتورة تانية)")}
      </button>

      {signatures ? signatures.render() : <SignatureFooter
        t={t}
        {...(preparedBy ? {
          createdBy, setCreatedBy,
          createdLabel: L(isAr, "Report created by", "تم إنشاء التقرير بواسطة"),
        } : {})}
        checkedBy={checkedBy}
        setCheckedBy={setCheckedBy}
        verifiedBy={verifiedBy}
        setVerifiedBy={setVerifiedBy}/>}
      <SaveBar t={t} opMsg={opMsg} saving={saving} disabled={loadingDay} onSave={handleSave} />
    </FormShell>
  );
}
