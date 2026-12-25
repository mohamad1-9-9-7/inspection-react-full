// src/pages/monitor/branches/pos19/pos19_inputs/TraceabilityLogInput.jsx
import React, { useEffect, useMemo, useState } from "react";
import { queuedMessage, saveReport } from "../../../../../utils/reportOutbox";
import { REPORTS_URL } from "../../shipment_recc/qcsRawApi";
import "../../../../../config/api";
import useReportDateStatus from "../_shared/useReportDateStatus";
import "../_shared/ReportHeader";
import { ItemCodeInput, ItemNameInput } from "../../_shared/CodedProductField";
import { usePos19CheckedBy, CheckedByField } from "../_shared/pos19EntryKit";
import { cachedRecipes, fetchRecipes, RECIPES_EVENT, toNum } from "../../../../recipes/recipesApi";
import { findRecipe, recipeRawRows } from "./recipeFill";
import { listReports } from "../../_shared/reportApi";
import { RECEIVING_TYPE, buildLotIndex, fillLotDates, lotLabel, lotsFor, withLot } from "./receivingLots";
import { notify } from '../../../../../utils/notify';
import { useReportFormRef } from "../../_shared/reportRules";

/* ===== ثابت التقرير ===== */
const TYPE   = "pos19_traceability_log";
const BRANCH = "POS 19";

/* ===== Batch ID generator ===== */
let __batchCounter = 1;
function genBatchId() {
  try {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const n = String(__batchCounter++).padStart(3, "0");
    return `B-${y}${m}${dd}-${n}`;
  } catch {
    return `B-${Date.now()}`;
  }
}

/* ===== قوالب عناصر الإدخال/الإخراج ===== */
// rawCode / finalCode carry the catalog item code alongside the name, so the
// Product Traceability system can follow one code from shipment to dispatch.
const emptyInput = () => ({
  rawCode: "",
  rawName: "",
  origProdDate: "",
  origExpDate: "",
  openedDate: "",
  bestBefore: "",
  rawWeight: "",
  // filled from a recipe card: rawPct (% of the raw mix), rawUnit (KG unless
  // counted), recipeOut = uid of the final row it belongs to, recipeCode = card
  rawPct: "",
  rawUnit: "",
  recipeOut: "",
  recipeCode: "",
  // the POS 19 receiving lot the original dates came from (dates locked 🔒)
  recvKey: "",
  recvRef: "",
});
let __outSeq = 1;
const newOutUid = () => `o${Date.now().toString(36)}${__outSeq++}`;
const emptyOutput = () => ({
  uid: newOutUid(),
  finalCode: "",
  finalName: "",
  finalProdDate: "",
  finalExpDate: "",
  finalWeight: "",
});

/* ===== Batch (سطر واحد) ===== */
function emptyBatch() {
  return {
    batchId: genBatchId(),
    inputs: [emptyInput()],
    outputs: [emptyOutput()],
  };
}

/* ===== Helpers ===== */
const pad2 = (v) => String(v || "").padStart(2, "0");
const toYMD = (d) => {
  if (!d) return "";
  const x = new Date(d);
  if (isNaN(x)) return "";
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(
    x.getDate()
  )}`;
};

async function jsonFetch(url, opts = {}) {
  const { signal, ...rest } = opts || {};
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal,
    ...rest,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data };
}

const pick = (obj, paths, fb = "") => {
  for (const p of paths) {
    let cur = obj;
    for (const part of p.split(".")) {
      if (cur && Object.prototype.hasOwnProperty.call(cur, part)) cur = cur[part];
      else {
        cur = undefined;
        break;
      }
    }
    if (cur !== undefined && cur !== null && cur !== "") return cur;
  }
  return fb;
};

/* ===== توحيد تاريخ بسيط للمقارنة ===== */

/* ===== Date extraction for RAW ===== */
const MONTH_RE_1 = /^(\d{4})[\/\-](\d{1,2})$/;
const MONTH_RE_2 = /^(\d{1,2})[\/\-](\d{4})$/;
const DATE_RE =
  /(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})|(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})|(\d{4}[\/\-]\d{1,2})|(\d{1,2}[\/\-]\d{4})/g;

const normDate = (v) => {
  if (!v) return "";
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m1 = s.match(
    /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/
  );
  if (m1) {
    let d = +m1[1],
      mn = +m1[2],
      y = +m1[3];
    if (y < 100) y += 2000;
    return `${y}-${pad2(mn)}-${pad2(d)}`;
  }
  let m = s.match(MONTH_RE_1);
  if (m) {
    const y = +m[1],
      mn = +m[2];
    return `${y}-${pad2(mn)}`;
  }
  m = s.match(MONTH_RE_2);
  if (m) {
    const mn = +m[1],
      y = +m[2];
    return `${y}-${pad2(mn)}`;
  }
  return toYMD(s) || "";
};

function extractAllDates(value) {
  if (!value) return [];
  const s = String(value);
  const seen = new Set();
  const out = [];
  const matches = s.match(DATE_RE) || [];
  for (const raw of matches) {
    const n = normDate(raw);
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out.sort();
}
const formatDateList = (arr) =>
  !arr?.length
    ? ""
    : arr.length === 1
    ? arr[0]
    : `${arr[0]} - ${arr[arr.length - 1]}`;

/* ===== (aliases) ===== */
const _alias = (s) =>
  String(s || "").toLowerCase().replace(/[\s_\-./]/g, "");
function _valuesByAliases(obj, aliases) {
  const out = [];
  if (!obj || typeof obj !== "object") return out;
  for (const [k, v] of Object.entries(obj)) {
    const nk = _alias(k);
    if (
      aliases.has(nk) &&
      (typeof v === "string" || typeof v === "number")
    )
      out.push(String(v));
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const [kk, vv] of Object.entries(v)) {
        const nnk = _alias(kk);
        if (
          aliases.has(nnk) &&
          (typeof vv === "string" || typeof vv === "number")
        )
          out.push(String(vv));
      }
    }
  }
  return out;
}
const SLAUGHTER_KEYS = new Set([
  "slaughterdate",
  "dateofslaughter",
  "productiondate",
  "manufacturedate",
  "manufactureddate",
  "mfgdate",
  "mfd",
  "proddate",
  "dateofproduction",
]);
const EXPIRY_KEYS = new Set([
  "expirydate",
  "expdate",
  "expiry",
  "bestbefore",
  "bestbeforedate",
  "bbd",
  "useby",
  "usebydate",
]);

function deriveSlaughterAndExpiry(payloadIn) {
  const payload = payloadIn || {};
  const header = payload.header || payload;
  const gi = payload.generalInfo || payload.info || {};
  const sDates = [];
  const eDates = [];
  [payload, header, gi].forEach((o) => {
    _valuesByAliases(o, SLAUGHTER_KEYS).forEach((v) =>
      extractAllDates(v).forEach((d) => sDates.push(d))
    );
    _valuesByAliases(o, EXPIRY_KEYS).forEach((v) =>
      extractAllDates(v).forEach((d) => eDates.push(d))
    );
  });
  const rows =
    payload.rows ||
    payload.products ||
    payload.items ||
    payload.lines ||
    payload.details ||
    [];
  if (Array.isArray(rows))
    rows.forEach((r) => {
      _valuesByAliases(r, SLAUGHTER_KEYS).forEach((v) =>
        extractAllDates(v).forEach((d) => sDates.push(d))
      );
      _valuesByAliases(r, EXPIRY_KEYS).forEach((v) =>
        extractAllDates(v).forEach((d) => eDates.push(d))
      );
    });
  (Array.isArray(payload.samples) ? payload.samples : []).forEach(
    (s) => {
      _valuesByAliases(s, SLAUGHTER_KEYS).forEach((v) =>
        extractAllDates(v).forEach((d) => sDates.push(d))
      );
      _valuesByAliases(s, EXPIRY_KEYS).forEach((v) =>
        extractAllDates(v).forEach((d) => eDates.push(d))
      );
    }
  );
  return {
    slaughterDate: formatDateList(
      Array.from(new Set(sDates)).sort()
    ),
    expiryDate: formatDateList(Array.from(new Set(eDates)).sort()),
  };
}

/* ===== RAW normalize (AWB/Invoice/…) ===== */
function normalizeRawForIndex(doc) {
  const payload = doc?.payload || doc || {};
  const header = payload.header || payload;
  const gi = payload.generalInfo || payload.info || {};

  const awb =
    pick(header, [
      "airWayBillNo",
      "airWayBill",
      "airwayBill",
      "airway_bill",
      "awb",
      "AWB",
      "airWaybillNo",
      "airwayBillNo",
    ]) ||
    pick(gi, [
      "airWayBillNo",
      "airWayBill",
      "airwayBill",
      "airway_bill",
      "awb",
      "AWB",
      "airWaybillNo",
      "airwayBillNo",
    ]) ||
    pick(payload, [
      "airWayBillNo",
      "airWayBill",
      "airwayBill",
      "airway_bill",
      "awb",
      "AWB",
      "airWaybillNo",
      "airwayBillNo",
    ]) ||
    pick(doc, [
      "airWayBillNo",
      "airWayBill",
      "airwayBill",
      "airway_bill",
      "awb",
      "AWB",
      "airWaybillNo",
      "airwayBillNo",
    ]) ||
    "";

  const invoice =
    pick(header, [
      "invoiceNo",
      "invoiceNumber",
      "invoice",
      "invNo",
      "billNo",
      "billNumber",
      "invoice no",
    ]) ||
    pick(gi, [
      "invoiceNo",
      "invoiceNumber",
      "invoice",
      "invNo",
      "billNo",
      "billNumber",
      "invoice no",
    ]) ||
    pick(payload, [
      "invoiceNo",
      "invoiceNumber",
      "invoice",
      "invNo",
      "billNo",
      "billNumber",
      "invoice no",
    ]) ||
    pick(doc, [
      "invoiceNo",
      "invoiceNumber",
      "invoice",
      "invNo",
      "billNo",
      "billNumber",
      "invoice no",
    ]) ||
    "";

  const shipment =
    pick(header, [
      "shipmentType",
      "shipment",
      "brandType",
      "category",
      "productGroup",
    ]) ||
    pick(gi, ["shipmentType", "shipment"]) ||
    pick(payload, [
      "shipmentType",
      "shipment",
      "brandType",
      "category",
      "productGroup",
    ]) ||
    pick(doc, [
      "shipmentType",
      "shipment",
      "brandType",
      "category",
      "productGroup",
    ]) ||
    "";

  const { slaughterDate, expiryDate } = deriveSlaughterAndExpiry(
    payload
  );

  return {
    id:
      doc?.id ||
      doc?._id ||
      payload?.id ||
      payload?._id ||
      "",
    awb: String(awb || "").trim(),
    invoice: String(invoice || "").trim(),
    shipment: String(shipment || "").trim(),
    slaughterDate: String(slaughterDate || "").trim(),
    expiryDate: String(expiryDate || "").trim(),
  };
}

/* ===== جلب فهرس RAW ===== */
async function fetchRawIndex({ signal } = {}) {
  const q = `${REPORTS_URL}?type=${encodeURIComponent(
    "qcs_raw_material"
  )}&limit=500`;
  const { ok, data } = await jsonFetch(q, { signal });
  if (!ok) return [];
  const items = Array.isArray(data)
    ? data
    : (data && (data.data || data.items || data.reports)) || [];
  return items.map(normalizeRawForIndex);
}

/* ===== أزرار مصغّرة ===== */
const miniBtn = {
  border: "1px solid",
  borderRadius: 8,
  padding: "4px 6px",
  fontSize: 10,
  fontWeight: 700,
  cursor: "pointer",
};

/* A RAW row the user hasn't touched at all. */
const isBlankInput = (x) =>
  !x.recipeOut && ["rawCode", "rawName", "origProdDate", "origExpDate", "openedDate", "bestBefore", "rawWeight"]
    .every((k) => String(x[k] || "").trim() === "");

/**
 * Rewrites the recipe rows of one final row (by uid): old ones go, the
 * recipe's raw materials come in (dates already typed for the same code are
 * kept, so changing the weight never wipes them). No recipe / no weight =
 * its rows are simply removed.
 */
function applyRecipeRows(batch, out, recipes) {
  const uid = out.uid;
  const old = batch.inputs.filter((x) => x.recipeOut === uid);
  const rest = batch.inputs.filter((x) => x.recipeOut !== uid);
  const recipe = findRecipe(recipes, out.finalCode, out.finalName);
  const rows = recipe ? recipeRawRows(recipe, recipes, out.finalWeight) : [];
  if (!rows.length && !old.length) return batch;
  const kept = (code, name) => old.find((o) => (code ? o.rawCode === code : o.rawName === name)) || {};
  const fresh = rows.map((r) => {
    const was = kept(r.code, r.name);
    return {
      ...emptyInput(),
      origProdDate: was.origProdDate || "",
      origExpDate: was.origExpDate || "",
      openedDate: was.openedDate || "",
      bestBefore: was.bestBefore || "",
      recvKey: was.recvKey || "",
      recvRef: was.recvRef || "",
      rawCode: r.code,
      rawName: r.name,
      rawWeight: r.weight,
      rawPct: r.pct,
      rawUnit: r.unit,
      recipeOut: uid,
      recipeCode: recipe.code || recipe.name,
    };
  });
  const manual = fresh.length ? rest.filter((x) => !isBlankInput(x)) : rest;
  const inputs = [...fresh, ...manual];
  return { ...batch, inputs: inputs.length ? inputs : [emptyInput()] };
}

/* ===== Page look — scoped (#root * forces font sizes; doubled class wins) ===== */
function F({ label, wide, children }) {
  return (
    <div className={`tl-f${wide ? " tl-wide" : ""}`}>
      <span className="tl-l">{label}</span>
      {children}
    </div>
  );
}

const fs = (px) => `calc(${px}px * var(--app-fs, 1)) !important`;
const TL_CSS = `
#root .tl.tl{background:#f5f9ff;border:1px solid #dbe7f7;border-radius:18px;padding:18px;color:#0b1f4d}
#root .tl.tl .tl-doc{display:grid;grid-template-columns:120px 1fr;background:#fff;border:1px solid #dbe7f7;border-radius:14px;overflow:hidden}
#root .tl.tl .tl-logo{display:flex;align-items:center;justify-content:center;text-align:center;font-weight:900;color:#a00;line-height:1.1;border-inline-end:1px solid #dbe7f7;font-size:${fs(15)}}
#root .tl.tl .tl-doc-grid{display:grid;grid-template-columns:repeat(3,1fr)}
#root .tl.tl .tl-doc-grid>div{padding:8px 12px;border-bottom:1px solid #eef3fb;border-inline-end:1px solid #eef3fb;display:flex;flex-direction:column;gap:2px}
#root .tl.tl .tl-doc-grid span{color:#64748b;font-weight:700;font-size:${fs(11)}}
#root .tl.tl .tl-doc-grid b{font-size:${fs(13.5)}}
#root .tl.tl .tl-band{margin:14px 0;padding:14px 18px;border-radius:14px;background:linear-gradient(120deg,#0ea5e9,#2563eb);color:#fff;box-shadow:0 8px 22px rgba(37,99,235,.18)}
#root .tl.tl .tl-band-t{font-weight:900;letter-spacing:.3px;font-size:${fs(19)}}
#root .tl.tl .tl-band-s{direction:rtl;opacity:.92;margin-top:2px;font-weight:700;font-size:${fs(13.5)}}
#root .tl.tl .tl-meta{display:grid;grid-template-columns:minmax(200px,1fr) minmax(200px,1fr) minmax(320px,1.4fr);gap:12px;align-items:start;background:#fff;border:1px solid #dbe7f7;border-radius:14px;padding:14px;margin-bottom:14px}
#root .tl.tl .tl-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
#root .tl.tl .tl-stats>div{background:#f0f7ff;border:1px solid #d6e6fb;border-radius:12px;padding:8px 10px;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:62px}
#root .tl.tl .tl-stats b{color:#1d4ed8;font-weight:900;font-size:${fs(20)}}
#root .tl.tl .tl-stats span{color:#64748b;font-weight:700;text-align:center;font-size:${fs(11)}}
#root .tl.tl .tl-note{font-weight:700;direction:rtl;text-align:right;font-size:${fs(11.5)}}
#root .tl.tl .tl-note.ok{color:#166534} #root .tl.tl .tl-note.bad{color:#991b1b}
#root .tl.tl .tl-alert{background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;border-radius:12px;padding:10px 14px;font-weight:700;margin-bottom:14px}
#root .tl.tl .tl-f{display:flex;flex-direction:column;gap:5px;min-width:0}
#root .tl.tl .tl-wide{grid-column:1/-1}
#root .tl.tl .tl-l{color:#475569;font-weight:800;font-size:${fs(12)}}
#root .tl.tl .tl-in{width:100%;box-sizing:border-box;min-height:46px;height:46px;padding:8px 12px !important;border:1.5px solid #cbd8ea;border-radius:10px !important;background:#fff;color:#0b1f4d;font-weight:600;outline:none;transition:border-color .15s,box-shadow .15s;font-size:${fs(15)}}
#root .tl.tl .tl-in:focus{border-color:#3b82f6 !important;box-shadow:0 0 0 3px rgba(59,130,246,.18)}
#root .tl.tl .tl-in.ro{background:#f1f5f9;color:#334155;font-weight:800;cursor:not-allowed}
#root .tl.tl .tl-num-in{text-align:right;font-variant-numeric:tabular-nums}
#root .tl.tl .tl-row{display:flex;gap:8px;align-items:stretch}
#root .tl.tl .tl-batch{background:#fff;border:1px solid #dbe7f7;border-radius:16px;box-shadow:0 6px 18px rgba(15,23,42,.05);margin-bottom:16px;overflow:hidden}
#root .tl.tl .tl-bh{display:flex;flex-wrap:wrap;align-items:flex-end;gap:14px;padding:14px 16px;background:linear-gradient(180deg,#f8fbff,#eef5ff);border-bottom:1px solid #dbe7f7}
#root .tl.tl .tl-num{width:42px;height:42px;border-radius:12px;background:#2563eb;color:#fff;font-weight:900;display:flex;align-items:center;justify-content:center;align-self:center;font-size:${fs(17)}}
#root .tl.tl .tl-bid{flex:1 1 360px}
#root .tl.tl .tl-bh-act{display:flex;gap:8px;flex-wrap:wrap}
#root .tl.tl .tl-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:16px;padding:16px}
#root .tl.tl .tl-col{display:flex;flex-direction:column;gap:12px;min-width:0}
#root .tl.tl .tl-ch{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:8px;border-bottom:3px solid #06b6d4;font-weight:900;font-size:${fs(15)}}
#root .tl.tl .tl-col.raw .tl-ch{border-color:#16a34a}
#root .tl.tl .tl-col.fin .tl-ch span{color:#0e7490} #root .tl.tl .tl-col.raw .tl-ch span{color:#166534}
#root .tl.tl .tl-item{display:flex;flex-direction:column;gap:12px;border:1.5px solid #dbe7f7;border-radius:14px;padding:14px;background:#fff}
#root .tl.tl .tl-item.fin{border-inline-start:5px solid #06b6d4}
#root .tl.tl .tl-item.raw{border-inline-start:5px solid #16a34a}
#root .tl.tl .tl-item.locked{background:#fffcf2;border-color:#fde68a;border-inline-start-color:#f59e0b}
#root .tl.tl .tl-item.expired{border-color:#fca5a5;border-inline-start-color:#dc2626}
#root .tl.tl .tl-lockbar{display:flex;justify-content:space-between;align-items:center;gap:8px;color:#92400e;font-weight:800;font-size:${fs(12.5)}}
#root .tl.tl .tl-lockbar b{background:#fde68a;border-radius:999px;padding:3px 12px;color:#78350f;font-size:${fs(13)}}
#root .tl.tl .tl-grid{display:grid;gap:12px}
#root .tl.tl .g-name{grid-template-columns:minmax(120px,.8fr) 2fr}
#root .tl.tl .g2{grid-template-columns:1fr 1fr}
#root .tl.tl .g3{grid-template-columns:1fr 1fr minmax(110px,.8fr)}
#root .tl.tl .tl-chip{border-radius:10px;padding:8px 12px;font-weight:700;border:1px solid;font-size:${fs(12.5)}}
#root .tl.tl .tl-chip.ok{background:#f0fdf4;border-color:#86efac;color:#166534}
#root .tl.tl .tl-chip.warn{background:#fffbeb;border-color:#fcd34d;color:#92400e}
#root .tl.tl .tl-chip.bad{background:#fef2f2;border-color:#fca5a5;color:#b91c1c;font-weight:800}
#root .tl.tl .tl-foot{display:flex;justify-content:flex-end}
#root .tl.tl .tl-btn{border-radius:10px;border:1.5px solid transparent;padding:0 14px;min-height:46px;font-weight:800;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;gap:6px;font-size:${fs(13)}}
#root .tl.tl .tl-btn.ghost{background:#fff;border-color:#94a3b8;color:#0f172a}
#root .tl.tl .tl-btn.soft{background:#eef2ff;border-color:#c7d2fe;color:#3730a3}
#root .tl.tl .tl-btn.danger{background:#fff1f2;border-color:#fecdd3;color:#be123c}
#root .tl.tl .tl-btn.add{min-height:38px;padding:0 12px}
#root .tl.tl .tl-btn.add.fin{background:#ecfeff;border-color:#67e8f9;color:#0e7490}
#root .tl.tl .tl-btn.add.raw{background:#f0fdf4;border-color:#86efac;color:#166534}
#root .tl.tl .tl-btn.link{min-height:34px;background:transparent;border-color:transparent;padding:0 6px}
#root .tl.tl .tl-btn.link:hover{background:#fff1f2}
#root .tl.tl .tl-btn:hover{filter:brightness(.97)}
#root .tl.tl .tl-addbatch{width:100%;min-height:54px;border:2px dashed #93c5fd;border-radius:14px;background:#f0f7ff;color:#1d4ed8;font-weight:900;cursor:pointer;font-size:${fs(15)}}
#root .tl.tl .tl-addbatch:hover{background:#e0efff}
#root .tl.tl .tl-sign{display:grid;grid-template-columns:1fr 1fr auto;gap:14px;align-items:end;margin-top:16px;background:#fff;border:1px solid #dbe7f7;border-radius:14px;padding:14px}
#root .tl.tl .tl-save{min-height:52px;padding:0 26px;border:none;border-radius:12px;background:linear-gradient(120deg,#2563eb,#1d4ed8);color:#fff;font-weight:900;cursor:pointer;box-shadow:0 6px 16px rgba(37,99,235,.25);font-size:${fs(15)}}
#root .tl.tl .tl-save:disabled{opacity:.55;cursor:not-allowed;box-shadow:none}
@media (max-width:900px){
  #root .tl.tl .tl-meta,#root .tl.tl .tl-sign{grid-template-columns:1fr}
  #root .tl.tl .tl-cols{grid-template-columns:1fr}
  #root .tl.tl .tl-doc-grid{grid-template-columns:1fr 1fr}
  #root .tl.tl .g3{grid-template-columns:1fr 1fr}
}
@media (max-width:520px){
  #root .tl.tl .g-name,#root .tl.tl .g2,#root .tl.tl .g3,#root .tl.tl .tl-stats{grid-template-columns:1fr 1fr}
  #root .tl.tl .g-name>:last-child{grid-column:1/-1}
}
`;

export default function TraceabilityLogInput() {
  const FORM_NO = useReportFormRef("pos19_traceability_log", "FS-QM/REC/TL");
  /* ===== ترويسة ===== */
  const [section, setSection] = useState("");
  const [date, setDate] = useState(() => {
    try {
      return new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Dubai",
      });
    } catch {
      const d = new Date();
      return `${d.getFullYear()}-${String(
        d.getMonth() + 1
      ).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }
  });

  /* ===== بيانات الدفعات ===== */
  const [batches, setBatches] = useState(() => [emptyBatch()]);

  /* ===== Kitchen recipe cards (final product → raw materials) ===== */
  const [recipes, setRecipes] = useState(() => cachedRecipes());
  useEffect(() => {
    let alive = true;
    fetchRecipes().then(({ list }) => { if (alive) setRecipes(list); });
    const onChange = () => setRecipes(cachedRecipes());
    window.addEventListener(RECIPES_EVENT, onChange);
    return () => { alive = false; window.removeEventListener(RECIPES_EVENT, onChange); };
  }, []);

  /* ===== POS 19 receiving → original production / expiry dates ===== */
  const [lotIndex, setLotIndex] = useState(null);
  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return undefined;
    const ac = new AbortController();
    const from = new Date(`${date}T00:00:00`);
    from.setDate(from.getDate() - 180);
    listReports(RECEIVING_TYPE, { from: toYMD(from), to: date, limit: 1000, signal: ac.signal })
      .then((rows) => setLotIndex(buildLotIndex(rows)))
      .catch((err) => { console.warn("TraceabilityLogInput.jsx: ignored error", err); /* offline: dates stay typed by hand */  });
    return () => ac.abort();
  }, [date]);
  useEffect(() => {
    if (!lotIndex) return;
    setBatches((prev) => prev.map((b) => {
      const inputs = fillLotDates(b.inputs, lotIndex, date);
      return inputs === b.inputs ? b : { ...b, inputs };
    }));
  }, [lotIndex, date]);
  const pickLot = (bi, ii, key) =>
    setBatches((prev) => {
      const next = [...prev];
      const arr = [...next[bi].inputs];
      const lot = lotsFor(lotIndex, arr[ii].rawCode, arr[ii].rawName, date).find((l) => l.key === key);
      if (!lot) return prev;
      arr[ii] = withLot(arr[ii], lot);
      next[bi] = { ...next[bi], inputs: arr };
      return next;
    });
  /* the cards arrived (or changed) after rows were typed → refresh linked rows */
  useEffect(() => {
    if (!recipes.length) return;
    setBatches((prev) => prev.map((b) => b.outputs.reduce((acc, o) => (
      o.uid && toNum(o.finalWeight) > 0 && findRecipe(recipes, o.finalCode, o.finalName)
        ? applyRecipeRows(acc, o, recipes) : acc
    ), b)));
  }, [recipes]);
  // Checked by = employee number → name from the Staff Directory (FTR 1 pattern)
  const sig = usePos19CheckedBy();
  const [verifiedBy, setVerifiedBy] = useState("");
  const [saving, setSaving] = useState(false);

  /* ===== حالة التحقق من وجود تقرير لنفس اليوم ===== */
  const dateStatus = useReportDateStatus(TYPE, date);
  const hasExistingForDate = dateStatus.taken;
  const checkingExisting = dateStatus.checking;

  /* ===== RAW Index للربط ===== */
  const [rawIndex, setRawIndex] = useState([]);
  const [rawQ, setRawQ] = useState("");
  const [showRawModal, setShowRawModal] = useState(false);
  const [activeBatch, setActiveBatch] = useState(null);

  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        setRawIndex(await fetchRawIndex({ signal: ac.signal }));
      } catch (e) {
        if (e?.name !== "AbortError") console.error(e);
      }
    })();
    return () => ac.abort();
  }, []);

  const filteredRaw = useMemo(() => {
    const q = String(rawQ || "").toLowerCase().trim();
    if (!q) return rawIndex;
    return rawIndex.filter((r) => {
      const hay = [
        r.awb,
        r.invoice,
        r.shipment,
        r.slaughterDate,
        r.expiryDate,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rawIndex, rawQ]);

  const openRawModal = (bi) => {
    setActiveBatch(bi);
    setRawQ("");
    setShowRawModal(true);
  };
  const closeRawModal = () => {
    setShowRawModal(false);
    setActiveBatch(null);
    setRawQ("");
  };
  const chooseRaw = (r) => {
    if (activeBatch === null || activeBatch === undefined) return;
    const awbIsNil =
      !r.awb || r.awb.trim().toUpperCase() === "NIL";
    const val = awbIsNil
      ? r.invoice ||
        `${r.shipment || "Shipment"}-${(r.slaughterDate || "")
          .replaceAll(" ", "")}`
      : r.awb ||
        `${r.shipment || "Shipment"}-${(r.slaughterDate || "")
          .replaceAll(" ", "")}`;
    setBatches((prev) => {
      const next = [...prev];
      next[activeBatch] = {
        ...next[activeBatch],
        batchId: val,
      };
      return next;
    });
    closeRawModal();
  };

  /* ===== تنسيقات عامة ===== */
  // the look lives in TL_CSS (.tl-in); inline keeps only what the coded
  // product fields read back (their border is recoloured for unknown codes)
  const inputStyle = { border: "1.5px solid #cbd8ea" };

  /* ===== عمليات الدُفعات ===== */
  const addBatch = () =>
    setBatches((prev) => [...prev, emptyBatch()]);
  const deleteBatch = (bi) =>
    setBatches((prev) => prev.filter((_, i) => i !== bi));
  const duplicateBatch = (bi) =>
    setBatches((prev) => {
      const copy = JSON.parse(JSON.stringify(prev[bi]));
      copy.batchId = genBatchId();
      // new uids for the final rows; their recipe rows follow them
      const map = {};
      copy.outputs = copy.outputs.map((o) => {
        const uid = newOutUid();
        map[o.uid] = uid;
        return { ...o, uid };
      });
      copy.inputs = copy.inputs.map((x) => (x.recipeOut ? { ...x, recipeOut: map[x.recipeOut] || "" } : x));
      return [
        ...prev.slice(0, bi + 1),
        copy,
        ...prev.slice(bi + 1),
      ];
    });
  const updateBatchField = (bi, key, val) =>
    setBatches((prev) => {
      const next = [...prev];
      next[bi] = { ...next[bi], [key]: val };
      return next;
    });

  /* ===== عمليات داخل الدُفعة (RAW/FINAL) ===== */
  const addInput = (bi) =>
    setBatches((prev) => {
      const next = [...prev];
      next[bi] = {
        ...next[bi],
        inputs: [...next[bi].inputs, emptyInput()],
      };
      return next;
    });
  const deleteInput = (bi, ii) =>
    setBatches((prev) => {
      const next = [...prev];
      const arr = [...next[bi].inputs];
      if (arr[ii]?.recipeOut) return prev; // recipe rows are locked
      arr.splice(ii, 1);
      next[bi] = {
        ...next[bi],
        inputs: arr.length ? arr : [emptyInput()],
      };
      return next;
    });
  const updateInputField = (bi, ii, key, val) =>
    setBatches((prev) => {
      const next = [...prev];
      const arr = [...next[bi].inputs];
      arr[ii] = { ...arr[ii], [key]: val };
      next[bi] = { ...next[bi], inputs: arr };
      return next;
    });
  // Code and name are one unit — a catalog pick on either side rewrites both.
  const updateInputProduct = (bi, ii, { code, name }) =>
    setBatches((prev) => {
      const next = [...prev];
      const arr = [...next[bi].inputs];
      const was = arr[ii];
      // a new product drops the old lot (and its locked dates), then looks up its own
      arr[ii] = was.recvKey
        ? { ...was, rawCode: code, rawName: name, recvKey: "", recvRef: "", origProdDate: "", origExpDate: "" }
        : { ...was, rawCode: code, rawName: name };
      next[bi] = { ...next[bi], inputs: fillLotDates(arr, lotIndex, date) };
      return next;
    });

  const addOutput = (bi) =>
    setBatches((prev) => {
      const next = [...prev];
      next[bi] = {
        ...next[bi],
        outputs: [...next[bi].outputs, emptyOutput()],
      };
      return next;
    });
  const deleteOutput = (bi, oi) =>
    setBatches((prev) => {
      const next = [...prev];
      const arr = [...next[bi].outputs];
      const [gone] = arr.splice(oi, 1);
      // its recipe rows leave with it
      const inputs = next[bi].inputs.filter((x) => !gone || !x.recipeOut || x.recipeOut !== gone.uid);
      next[bi] = {
        ...next[bi],
        inputs: inputs.length ? inputs : [emptyInput()],
        outputs: arr.length ? arr : [emptyOutput()],
      };
      return next;
    });
  // name / code / weight of a final row → its recipe rows are rebuilt
  const patchOutput = (bi, oi, patch, refill) =>
    setBatches((prev) => {
      const next = [...prev];
      const arr = [...next[bi].outputs];
      arr[oi] = { ...arr[oi], uid: arr[oi].uid || newOutUid(), ...patch };
      let batch = { ...next[bi], outputs: arr };
      if (refill) {
        batch = applyRecipeRows(batch, arr[oi], recipes);
        batch = { ...batch, inputs: fillLotDates(batch.inputs, lotIndex, date) };
      }
      next[bi] = batch;
      return next;
    });
  const updateOutputField = (bi, oi, key, val) =>
    patchOutput(bi, oi, { [key]: val }, key === "finalWeight");
  const updateOutputProduct = (bi, oi, { code, name }) =>
    patchOutput(bi, oi, { finalCode: code, finalName: name }, true);

  /* ===== حفظ ===== */
  async function handleSave() {
    if (!date) {
      notify("الرجاء تحديد التاريخ.");
      return;
    }

    if (hasExistingForDate) {
      notify(
        "⚠️ تم العثور على تقرير محفوظ لنفس التاريخ لهذا الفرع.\n" +
          "A report is already saved for this date for this branch.\n" +
          "لا يمكن حفظ تقرير جديد لنفس اليوم. يرجى تغيير التاريخ أو مراجعة التقرير من شاشة التقارير."
      );
      return;
    }

    const hasAnyData = batches.some(
      (b) =>
        (b.inputs ?? []).some((inp) =>
          Object.values(inp).some(
            (v) => String(v || "").trim() !== ""
          )
        ) ||
        (b.outputs ?? []).some((out) =>
          Object.entries(out).some(
            ([k, v]) => k !== "uid" && String(v || "").trim() !== ""
          )
        )
    );
    if (!hasAnyData) {
      notify(
        "الرجاء تعبئة دفعة واحدة على الأقل بمادة أولية أو منتج نهائي قبل الحفظ."
      );
      return;
    }
    if (sig.errors.length) {
      notify("⚠️ " + sig.errors.join("\n"));
      return;
    }
    if (!verifiedBy.trim()) {
      notify("حقل Verified by إلزامي.");
      return;
    }

    setSaving(true);
    const entries = [];
    for (const b of batches) {
      const batchId = (b.batchId || "").trim();
      const inputs = (b.inputs ?? []).map((x) => ({
        rawCode: (x.rawCode || "").trim(),
        rawName: (x.rawName || "").trim(),
        origProdDate: (x.origProdDate || "").trim(),
        origExpDate: (x.origExpDate || "").trim(),
        openedDate: (x.openedDate || "").trim(),
        bestBefore: (x.bestBefore || "").trim(),
        rawWeight: (x.rawWeight || "").toString().trim(),
        ...(x.recvKey ? { recvRef: x.recvRef || "" } : {}),
        ...(x.recipeOut ? {
          rawPct: String(x.rawPct || ""),
          rawUnit: x.rawUnit || "KG",
          recipeCode: x.recipeCode || "",
          _out: x.recipeOut,
        } : {}),
      }));
      const outputs = (b.outputs ?? []).map((x) => ({
        _uid: x.uid,
        finalCode: (x.finalCode || "").trim(),
        finalName: (x.finalName || "").trim(),
        finalProdDate: (x.finalProdDate || "").trim(),
        finalExpDate: (x.finalExpDate || "").trim(),
        finalWeight: (x.finalWeight || "").toString().trim(),
      }));

      // التحقق من صحة التواريخ
      for (let i = 0; i < inputs.length; i++) {
        const inp = inputs[i];
        // dates locked from the receiving log can't be fixed here — the
        // receiving sheet is where they're wrong, so they don't block the save
        if (!inp.recvRef && inp.origProdDate && inp.origExpDate && inp.origExpDate <= inp.origProdDate) {
          setSaving(false);
          notify(`⚠️ الدفعة "${batchId}" - المادة الخام ${i + 1}: تاريخ الصلاحية يجب أن يكون أكبر من تاريخ الإنتاج.`);
          return;
        }
      }
      for (let i = 0; i < outputs.length; i++) {
        const out = outputs[i];
        if (out.finalProdDate && out.finalExpDate && out.finalExpDate <= out.finalProdDate) {
          setSaving(false);
          notify(`⚠️ الدفعة "${batchId}" - المنتج النهائي ${i + 1}: تاريخ الصلاحية يجب أن يكون أكبر من تاريخ الإنتاج.`);
          return;
        }
      }

      const filled = (o) => Object.entries(o).some(([k, v]) => !k.startsWith("_") && v !== "");
      const hasInputs = inputs.some(filled);
      const hasOutputs = outputs.some(filled);
      const strip = ({ _out, _uid, ...rest }) => rest;
      if (hasInputs && hasOutputs) {
        // a recipe row belongs to its own final product only
        const paired = new Set();
        for (const inp of inputs)
          for (const out of outputs)
            if (!inp._out || inp._out === out._uid) {
              entries.push({ batchId, ...strip(inp), ...strip(out) });
              paired.add(out);
            }
        // a final product with no raw row of its own (another product in the
        // batch has a recipe, this one doesn't) must still be saved
        for (const out of outputs)
          if (!paired.has(out) && filled(out))
            entries.push({
              batchId,
              rawCode: "", rawName: "", origProdDate: "", origExpDate: "",
              openedDate: "", bestBefore: "", rawWeight: "",
              ...strip(out),
            });
      } else if (hasInputs) {
        for (const inp of inputs.map(strip))
          entries.push({
            batchId,
            ...inp,
            finalCode: "",
            finalName: "",
            finalProdDate: "",
            finalExpDate: "",
            finalWeight: "",
          });
      } else if (hasOutputs) {
        for (const out of outputs.map(strip))
          entries.push({
            batchId,
            rawCode: "",
            rawName: "",
            origProdDate: "",
            origExpDate: "",
            openedDate: "",
            bestBefore: "",
            rawWeight: "",
            ...out,
          });
      }
    }
    const rowKeys = [
      "rawName",
      "origProdDate",
      "origExpDate",
      "openedDate",
      "bestBefore",
      "finalName",
      "finalProdDate",
      "finalExpDate",
    ];
    const cleaned = entries.filter((r) =>
      rowKeys.some(
        (k) => (r[k] ?? "").toString().trim() !== ""
      )
    );

    const payload = {
      branch: BRANCH,
      section: section.trim(),
      reportDate: date,
      entries: cleaned,
      ...sig.fields(),
      verifiedBy: verifiedBy.trim(),
      savedAt: Date.now(),
      uiMode: "single-row-batch",
    };

    try {
      // Without a connection the report waits on this device and is sent
      // later (utils/reportOutbox.js).
      let queued = false;
      try {
        ({ queued } = await saveReport({ body: { reporter: "pos19", type: TYPE, payload }, label: `POS 19 Traceability ${payload.reportDate || ""}` }));
      } catch (err) {
        if (err?.status === 409) {
          notify("⚠️ يوجد تقرير محفوظ لنفس التاريخ. عدّله من شاشة العرض (View).");
          dateStatus.refresh();
          return;
        }
        throw err;
      }
      notify(queued ? queuedMessage("ar") : "✅ تم الحفظ بنجاح");
      dateStatus.refresh();
    } catch (e) {
      console.error(e);
      notify("❌ فشل الحفظ. تحقق من السيرفر أو الشبكة.");
    } finally {
      setSaving(false);
    }
  }

  const rawCount = batches.reduce((s, b) => s + b.inputs.filter((x) => x.rawCode || x.rawName).length, 0);
  const finalCount = batches.reduce((s, b) => s + b.outputs.filter((x) => x.finalCode || x.finalName).length, 0);
  const finalKg = batches.reduce((s, b) => s + b.outputs.reduce((t, o) => t + (toNum(o.finalWeight) || 0), 0), 0);
  const saveBlocked = saving || hasExistingForDate || checkingExisting;
  return (
    <div className="tl tl-root">
      <style>{TL_CSS}</style>

      {/* Document control */}
      <div className="tl-doc">
        <div className="tl-logo">AL<br />MAWASHI</div>
        <div className="tl-doc-grid">
          <div><span>Document Title</span><b>Traceability Log</b></div>
          <div><span>Document No</span><b>{FORM_NO}</b></div>
          <div><span>Issue Date</span><b>05/02/2020</b></div>
          <div><span>Revision No</span><b>0</b></div>
          <div><span>Area</span><b>{BRANCH}</b></div>
          <div><span>Date</span><b>{date || "—"}</b></div>
        </div>
      </div>

      <div className="tl-band">
        <div className="tl-band-t">Traceability Log — {BRANCH}</div>
        <div className="tl-band-s">سجل التتبع · مطبخ الورقاء</div>
      </div>

      {/* Day + summary */}
      <div className="tl-meta">
        <F label="Section / القسم">
          <input className="tl-in" value={section} onChange={(e) => setSection(e.target.value)} style={inputStyle} placeholder="Kitchen / Hot section…" />
        </F>
        <F label="Date / التاريخ">
          <input className="tl-in" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />
          <span className={`tl-note ${dateStatus.blocked ? "bad" : "ok"}`}>{dateStatus.note.text}</span>
        </F>
        <div className="tl-stats">
          <div><b>{batches.length}</b><span>Batches / دفعات</span></div>
          <div><b>{finalCount}</b><span>Final / نهائي</span></div>
          <div><b>{rawCount}</b><span>Raw / خام</span></div>
          <div><b>{finalKg ? finalKg.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "0"}</b><span>Final kg / كغ</span></div>
        </div>
      </div>

      {hasExistingForDate && (
        <div className="tl-alert">⚠️ A report is already saved for this date / يوجد تقرير محفوظ لنفس التاريخ — لا يمكن حفظ تقرير جديد لنفس اليوم.</div>
      )}

      {/* Batches */}
      {batches.map((b, bi) => (
        <section key={bi} className="tl-batch">
          <header className="tl-bh">
            <span className="tl-num">{bi + 1}</span>
            <div className="tl-f tl-bid">
              <span className="tl-l">Batch / Lot ID — رقم الدفعة</span>
              <div className="tl-row">
                <input className="tl-in" type="text" placeholder="B-YYYYMMDD-001 or AWB" value={b.batchId} onChange={(e) => updateBatchField(bi, "batchId", e.target.value)} style={inputStyle} />
                <button type="button" className="tl-btn ghost" onClick={() => openRawModal(bi)} title="Link Batch / Lot ID from RAW shipments">🔗 Link from RAW / ربط</button>
              </div>
            </div>
            <div className="tl-bh-act">
              <button type="button" className="tl-btn soft" onClick={() => duplicateBatch(bi)} title="Duplicate batch (new Batch ID)">⎘ Duplicate / نسخ</button>
              <button type="button" className="tl-btn danger" onClick={() => deleteBatch(bi)} title="Delete batch">🗑 Delete / حذف</button>
            </div>
          </header>

          <div className="tl-cols">
            {/* ① Final products */}
            <div className="tl-col fin">
              <div className="tl-ch">
                <span>① Final products / المنتجات النهائية</span>
                <button type="button" className="tl-btn add fin" onClick={() => addOutput(bi)}>+ Add final / نهائي</button>
              </div>
              {b.outputs.map((out, oi) => {
                const rc = findRecipe(recipes, out.finalCode, out.finalName);
                const n = rc ? b.inputs.filter((x) => x.recipeOut && x.recipeOut === out.uid).length : 0;
                return (
                  <div key={out.uid || oi} className="tl-item fin">
                    <div className="tl-grid g-name">
                      <F label="Item code / الكود">
                        <ItemCodeInput className="tl-in" code={out.finalCode || ""} name={out.finalName || ""} onChange={(pair) => updateOutputProduct(bi, oi, pair)} style={inputStyle} />
                      </F>
                      <F label="Final product / المنتج النهائي">
                        <ItemNameInput className="tl-in" code={out.finalCode || ""} name={out.finalName || ""} onChange={(pair) => updateOutputProduct(bi, oi, pair)} style={inputStyle} placeholder="Final product name" />
                      </F>
                    </div>
                    <div className="tl-grid g3">
                      <F label="Production date / الإنتاج">
                        <input className="tl-in" type="date" value={out.finalProdDate} onChange={(e) => updateOutputField(bi, oi, "finalProdDate", e.target.value)} style={inputStyle} />
                      </F>
                      <F label="Expiry date / الانتهاء">
                        <input className="tl-in" type="date" value={out.finalExpDate} onChange={(e) => updateOutputField(bi, oi, "finalExpDate", e.target.value)} style={inputStyle} />
                      </F>
                      <F label="Weight (kg) / الوزن">
                        <input className="tl-in tl-num-in" type="number" step="0.01" min="0" value={out.finalWeight} onChange={(e) => updateOutputField(bi, oi, "finalWeight", e.target.value)} style={inputStyle} placeholder="0.00" />
                      </F>
                    </div>
                    {rc && (
                      <div className={`tl-chip ${n ? "ok" : "warn"}`}>
                        {n
                          ? `📋 ${rc.name} — ${n} raw materials from the recipe card / تمت إضافة ${n} مادة خام`
                          : "📋 Recipe card found — enter the weight to load its raw materials / أدخل الوزن لإضافة المواد الخام"}
                      </div>
                    )}
                    <div className="tl-foot">
                      <button type="button" className="tl-btn link danger" onClick={() => deleteOutput(bi, oi)} title="Remove this final line">✕ Remove final / حذف</button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ② Raw materials */}
            <div className="tl-col raw">
              <div className="tl-ch">
                <span>② Raw materials / المواد الخام</span>
                <button type="button" className="tl-btn add raw" onClick={() => addInput(bi)}>+ Add raw / خام</button>
              </div>
              {b.inputs.map((inp, ii) => {
                const locked = !!inp.recipeOut;
                const lots = inp.recvKey ? lotsFor(lotIndex, inp.rawCode, inp.rawName, date) : [];
                const hasProduct = !!(inp.rawCode || inp.rawName);
                const expired = date && inp.origExpDate && inp.origExpDate < date;
                const counted = locked && inp.rawUnit && inp.rawUnit !== "KG";
                return (
                  <div key={ii} className={`tl-item raw${locked ? " locked" : ""}${expired ? " expired" : ""}`}>
                    {locked && (
                      <div className="tl-lockbar">
                        <span>🔒 From recipe {inp.recipeCode} / من كرت الوصفة</span>
                        {inp.rawPct !== "" && <b>{inp.rawPct}%</b>}
                      </div>
                    )}
                    <div className="tl-grid g-name">
                      <F label="Item code / الكود">
                        {locked
                          ? <input className="tl-in ro" value={inp.rawCode || ""} readOnly style={inputStyle} />
                          : <ItemCodeInput className="tl-in" code={inp.rawCode || ""} name={inp.rawName || ""} onChange={(pair) => updateInputProduct(bi, ii, pair)} style={inputStyle} />}
                      </F>
                      <F label="Raw material / المادة الخام">
                        {locked
                          ? <input className="tl-in ro" value={inp.rawName || ""} readOnly style={inputStyle} />
                          : <ItemNameInput className="tl-in" code={inp.rawCode || ""} name={inp.rawName || ""} onChange={(pair) => updateInputProduct(bi, ii, pair)} style={inputStyle} placeholder="Raw material name" />}
                      </F>
                    </div>
                    <div className="tl-grid g2">
                      <F label={`Original production${inp.recvKey ? " 🔒" : ""} / الإنتاج الأصلي`}>
                        {inp.recvKey
                          ? <input className="tl-in ro" type="date" value={inp.origProdDate} readOnly disabled style={inputStyle} title="From the POS 19 receiving log" />
                          : <input className="tl-in" type="date" value={inp.origProdDate} onChange={(e) => updateInputField(bi, ii, "origProdDate", e.target.value)} style={inputStyle} />}
                      </F>
                      <F label={`Original expiry${inp.recvKey ? " 🔒" : ""} / الانتهاء الأصلي`}>
                        {inp.recvKey
                          ? <input className="tl-in ro" type="date" value={inp.origExpDate} readOnly disabled style={inputStyle} title="From the POS 19 receiving log" />
                          : <input className="tl-in" type="date" value={inp.origExpDate} onChange={(e) => updateInputField(bi, ii, "origExpDate", e.target.value)} style={inputStyle} />}
                      </F>
                    </div>
                    {inp.recvKey ? (
                      lots.length > 1 ? (
                        <F label="Receiving lot / دفعة الاستلام" wide>
                          <select className="tl-in" value={inp.recvKey} onChange={(e) => pickLot(bi, ii, e.target.value)} style={inputStyle}>
                            {lots.map((l) => (
                              <option key={l.key} value={l.key}>
                                {`${l.prod || "—"} → ${l.exp || "—"} · ${lotLabel(l)}${date && l.exp && l.exp < date ? " · EXPIRED" : ""}`}
                              </option>
                            ))}
                          </select>
                        </F>
                      ) : (
                        <div className="tl-chip ok">📦 {inp.recvRef || "POS 19 receiving"}</div>
                      )
                    ) : hasProduct && lotIndex ? (
                      <div className="tl-chip warn">⚠️ Not found in POS 19 receiving (last 180 days) — enter the dates by hand / غير موجود بتقارير الاستلام</div>
                    ) : null}
                    {expired && <div className="tl-chip bad">⛔ This lot expired on {inp.origExpDate} / هذه الدفعة منتهية الصلاحية</div>}
                    <div className="tl-grid g3">
                      <F label="Opened date / تاريخ الفتح">
                        <input className="tl-in" type="date" value={inp.openedDate} onChange={(e) => updateInputField(bi, ii, "openedDate", e.target.value)} style={inputStyle} />
                      </F>
                      <F label="Best before / الأفضل قبل">
                        <input className="tl-in" type="date" value={inp.bestBefore} onChange={(e) => updateInputField(bi, ii, "bestBefore", e.target.value)} style={inputStyle} />
                      </F>
                      <F label={counted ? `Quantity (${inp.rawUnit}) / الكمية` : "Weight (kg) / الوزن"}>
                        {locked
                          ? <input className="tl-in ro tl-num-in" value={inp.rawWeight} readOnly style={inputStyle} />
                          : <input className="tl-in tl-num-in" type="number" step="0.01" min="0" value={inp.rawWeight} onChange={(e) => updateInputField(bi, ii, "rawWeight", e.target.value)} style={inputStyle} placeholder="0.00" />}
                      </F>
                    </div>
                    {!locked && (
                      <div className="tl-foot">
                        <button type="button" className="tl-btn link danger" onClick={() => deleteInput(bi, ii)} title="Remove this raw line">✕ Remove raw / حذف</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ))}

      <button type="button" className="tl-addbatch" onClick={addBatch}>+ Add batch / إضافة دفعة</button>

      {/* Sign-off + save */}
      <div className="tl-sign">
        <CheckedByField sig={sig} label="Checked by / تم الفحص بواسطة:" />
        <F label="Verified by / تم التحقق بواسطة">
          <input className="tl-in" value={verifiedBy} onChange={(e) => setVerifiedBy(e.target.value)} style={inputStyle} placeholder="Supervisor / QA" />
        </F>
        <button type="button" className="tl-save" onClick={handleSave} disabled={saveBlocked}>
          {hasExistingForDate ? "Report exists / التقرير موجود" : saving ? "Saving… / جارٍ الحفظ" : "💾 Save log / حفظ السجل"}
        </button>
      </div>


      {/* ===== RAW Modal ===== */}
      {showRawModal && (
        <>
          <div
            onClick={closeRawModal}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.35)",
              zIndex: 50,
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            style={{
              position: "fixed",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "min(900px, 95vw)",
              maxHeight: "80vh",
              background: "#fff",
              borderRadius: 12,
              border: "1px solid #cbd5e1",
              boxShadow:
                "0 20px 60px rgba(0,0,0,0.25)",
              zIndex: 51,
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                padding: "12px 16px",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  fontWeight: 800,
                  fontSize: 16,
                }}
              >
                Link from RAW
              </div>
              <button
                onClick={closeRawModal}
                style={{
                  ...miniBtn,
                  background: "#e2e8f0",
                  borderColor: "#475569",
                  color: "#0f172a",
                }}
              >
                Close
              </button>
            </div>
            <div
              style={{
                padding: 12,
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <input
                placeholder="Search AWB / Invoice / Shipment / Slaughter Date / Expiry Date"
                value={rawQ}
                onChange={(e) =>
                  setRawQ(e.target.value)
                }
                style={{
                  width: "100%",
                  border: "1px solid #94a3b8",
                  borderRadius: 8,
                  padding: "8px 10px",
                }}
              />
            </div>
            <div
              style={{
                padding: 12,
                overflow: "auto",
              }}
            >
              {filteredRaw.length === 0 ? (
                <div
                  style={{
                    fontSize: 12,
                    color: "#64748b",
                  }}
                >
                  No matches.
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gap: 8,
                  }}
                >
                  {filteredRaw.map((r, idx) => {
                    const awbIsNil =
                      !r.awb ||
                      r.awb
                        .trim()
                        .toUpperCase() === "NIL";
                    return (
                      <div
                        key={r.id || idx}
                        onClick={() =>
                          chooseRaw(r)
                        }
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "1fr auto",
                          gap: 8,
                          alignItems: "center",
                          padding: "8px 10px",
                          border:
                            "1px solid #cbd5e1",
                          borderRadius: 8,
                          background: "#ffffff",
                          cursor: "pointer",
                        }}
                        title="Click to fill Batch / Lot ID"
                      >
                        <div
                          style={{ fontSize: 12 }}
                        >
                          <div>
                            <b>AWB:</b>{" "}
                            {r.awb || "-"}
                          </div>
                          {awbIsNil && (
                            <div>
                              <b>Invoice:</b>{" "}
                              {r.invoice || "-"}
                            </div>
                          )}
                          <div>
                            <b>Shipment:</b>{" "}
                            {r.shipment || "-"}
                          </div>
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            textAlign: "right",
                          }}
                        >
                          <div>
                            <b>Slaughter Date:</b>{" "}
                            {r.slaughterDate || "-"}
                          </div>
                          <div>
                            <b>Expiry Date:</b>{" "}
                            {r.expiryDate || "-"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
