// src/pages/monitor/branches/pos19/pos19_inputs/TraceabilityLogInput.jsx
import React, { useEffect, useMemo, useState } from "react";
import { queuedMessage, saveReport } from "../../../../../utils/reportOutbox";
import { REPORTS_URL } from "../../shipment_recc/qcsRawApi";
import API_BASE from "../../../../../config/api";
import useReportDateStatus from "../_shared/useReportDateStatus";
import { BilingualGuidance } from "../_shared/ReportHeader";
import { ItemCodeInput, ItemNameInput } from "../../_shared/CodedProductField";
import { usePos19CheckedBy, CheckedByField } from "../_shared/pos19EntryKit";
import { cachedRecipes, fetchRecipes, RECIPES_EVENT, toNum } from "../../../../recipes/recipesApi";
import { findRecipe, recipeRawRows } from "./recipeFill";
import { listReports } from "../../_shared/reportApi";
import { RECEIVING_TYPE, buildLotIndex, fillLotDates, lotLabel, lotsFor, withLot } from "./receivingLots";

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
const toISODate = (s) => {
  try {
    if (!s) return "";
    const m = String(s).match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : "";
  } catch {
    return "";
  }
};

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

export default function TraceabilityLogInput() {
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
      .catch(() => { /* offline: dates stay typed by hand */ });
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
  const gridStyle = useMemo(
    () => ({
      width: "100%",
      borderCollapse: "collapse",
      tableLayout: "fixed",
      fontSize: 12,
    }),
    []
  );
  const thCell = {
    border: "1px solid #1f3b70",
    padding: "6px 4px",
    textAlign: "center",
    whiteSpace: "pre-line",
    fontWeight: 700,
    background: "#f5f8ff",
    color: "#0b1f4d",
  };
  const tdCell = {
    border: "1px solid #1f3b70",
    padding: "6px 4px",
    textAlign: "center",
    verticalAlign: "top",
  };
  const inputStyle = {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #c7d2fe",
    borderRadius: 6,
    padding: "4px 6px",
    display: "block",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    minWidth: 0,
  };

  const topTable = {
    width: "100%",
    borderCollapse: "collapse",
    marginBottom: 10,
    fontSize: "0.9rem",
    border: "1px solid #9aa4ae",
    background: "#f8fbff",
  };
  const tdHeader = {
    border: "1px solid #9aa4ae",
    padding: "6px 8px",
    verticalAlign: "middle",
  };
  const bandTitle = {
    textAlign: "center",
    background: "#dde3e9",
    fontWeight: 700,
    padding: "6px 4px",
    border: "1px solid #9aa4ae",
    borderTop: "none",
    marginBottom: 10,
  };

  const colDefs = useMemo(
    () => [
      <col key="actions" style={{ width: 180 }} />,
      <col key="batchId" style={{ width: 260 }} />,
      <col key="inputs" style={{ width: 520 }} />,
      <col key="outputs" style={{ width: 520 }} />,
    ],
    []
  );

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
      alert("الرجاء تحديد التاريخ.");
      return;
    }

    if (hasExistingForDate) {
      alert(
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
      alert(
        "الرجاء تعبئة دفعة واحدة على الأقل بمادة أولية أو منتج نهائي قبل الحفظ."
      );
      return;
    }
    if (sig.errors.length) {
      alert("⚠️ " + sig.errors.join("\n"));
      return;
    }
    if (!verifiedBy.trim()) {
      alert("حقل Verified by إلزامي.");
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
        if (inp.origProdDate && inp.origExpDate && inp.origExpDate <= inp.origProdDate) {
          setSaving(false);
          alert(`⚠️ الدفعة "${batchId}" - المادة الخام ${i + 1}: تاريخ الصلاحية يجب أن يكون أكبر من تاريخ الإنتاج.`);
          return;
        }
      }
      for (let i = 0; i < outputs.length; i++) {
        const out = outputs[i];
        if (out.finalProdDate && out.finalExpDate && out.finalExpDate <= out.finalProdDate) {
          setSaving(false);
          alert(`⚠️ الدفعة "${batchId}" - المنتج النهائي ${i + 1}: تاريخ الصلاحية يجب أن يكون أكبر من تاريخ الإنتاج.`);
          return;
        }
      }

      const filled = (o) => Object.entries(o).some(([k, v]) => !k.startsWith("_") && v !== "");
      const hasInputs = inputs.some(filled);
      const hasOutputs = outputs.some(filled);
      const strip = ({ _out, _uid, ...rest }) => rest;
      if (hasInputs && hasOutputs) {
        // a recipe row belongs to its own final product only
        for (const inp of inputs)
          for (const out of outputs)
            if (!inp._out || inp._out === out._uid)
              entries.push({ batchId, ...strip(inp), ...strip(out) });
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
          alert("⚠️ يوجد تقرير محفوظ لنفس التاريخ. عدّله من شاشة العرض (View).");
          dateStatus.refresh();
          return;
        }
        throw err;
      }
      alert(queued ? queuedMessage("ar") : "✅ تم الحفظ بنجاح");
      dateStatus.refresh();
    } catch (e) {
      console.error(e);
      alert("❌ فشل الحفظ. تحقق من السيرفر أو الشبكة.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #dbe3f4",
        borderRadius: 12,
        padding: 16,
        color: "#0b1f4d",
      }}
    >
      <table style={topTable}>
        <tbody>
          <tr>
            <td rowSpan={3} style={{ ...tdHeader, width: 120, textAlign: "center" }}>
              <div style={{ fontWeight: 900, color: "#a00", lineHeight: 1.1 }}>AL<br />MAWASHI</div>
            </td>
            <td style={tdHeader}><b>Document Title:</b> Traceability Log</td>
            <td style={tdHeader}><b>Document No:</b> FS-QM/REC/TL</td>
          </tr>
          <tr>
            <td style={tdHeader}><b>Issue Date:</b> 05/02/2020</td>
            <td style={tdHeader}><b>Revision No:</b> 0</td>
          </tr>
          <tr>
            <td style={tdHeader}><b>Area:</b> {BRANCH}</td>
            <td style={tdHeader}><b>Date:</b> {date || "—"}</td>
          </tr>
        </tbody>
      </table>
      <div style={bandTitle}>
        TRACEABILITY LOG — {BRANCH}
        <div style={{ direction: "rtl", fontSize: 13, marginTop: 4, color: "#fef3c7" }}>سجل التتبع - {BRANCH} / مطبخ الورقاء</div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, gap: 12 }}>
        <div style={{ fontWeight: 800, fontSize: 18 }}>
          Traceability Log – {BRANCH}
          <div style={{ direction: "rtl", fontSize: 13, color: "#475569", marginTop: 3 }}>سجل التتبع - مطبخ الورقاء</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "auto 180px", gap: 6, alignItems: "center", fontSize: 12 }}>
          <div>Section :<br /><span style={{ direction: "rtl", display: "block", color: "#475569", fontWeight: 700 }}>القسم :</span></div>
          <input value={section} onChange={(e) => setSection(e.target.value)} style={{ ...inputStyle, borderColor: "#1f3b70" }} />
          <div>Date :<br /><span style={{ direction: "rtl", display: "block", color: "#475569", fontWeight: 700 }}>التاريخ :</span></div>
          <div>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ ...inputStyle, borderColor: "#1f3b70" }} />
            <div style={{ marginTop: 3, fontSize: 10.5, fontWeight: 700, direction: "rtl", textAlign: "right", color: dateStatus.blocked ? "#991b1b" : "#166534" }}>{dateStatus.note.text}</div>
          </div>
        </div>
      </div>

      {hasExistingForDate && (
        <div
          style={{
            marginBottom: 12,
            fontSize: 12,
            color: "#b91c1c",
          }}
        >
          ⚠️ تم العثور على تقرير محفوظ لنفس التاريخ لهذا
          الفرع. لا يمكن حفظ تقرير جديد لنفس اليوم.
        </div>
      )}

      {/* Table */}
      <div style={{ overflowX: "auto" }}>
        <table style={gridStyle}>
          <colgroup>{colDefs}</colgroup>
          <thead>
            <tr>
              <th style={thCell}>Actions{"\n"}الإجراءات</th>
              <th style={thCell}>Batch / Lot ID{"\n"}رقم التشغيلة / الدفعة</th>
              <th style={thCell}>Inputs (Raw Materials){"\n"}المدخلات (مواد خام)</th>
              <th style={thCell}>Outputs (Final Products){"\n"}المخرجات (منتجات نهائية)</th>
            </tr>
          </thead>
          <tbody>
            {batches.map((b, bi) => (
              <tr key={bi}>
                {/* Actions */}
                <td style={{ ...tdCell, textAlign: "left" }}>
                  <div style={{ display: "grid", gap: 6 }}>
                    <button onClick={() => duplicateBatch(bi)} style={{ ...miniBtn, background: "#eef2ff", borderColor: "#4f46e5", color: "#3730a3" }} title="Duplicate batch (new Batch ID)">
                      ⎘ Duplicate / نسخ
                    </button>
                    <button onClick={() => addInput(bi)} style={{ ...miniBtn, background: "#f0fdf4", borderColor: "#16a34a", color: "#166534" }} title="Add raw material row to this batch">
                      + Add RAW / خام
                    </button>
                    <button onClick={() => addOutput(bi)} style={{ ...miniBtn, background: "#ecfeff", borderColor: "#06b6d4", color: "#0e7490" }} title="Add final product row to this batch">
                      + Add FINAL / نهائي
                    </button>
                    <button onClick={() => deleteBatch(bi)} style={{ ...miniBtn, background: "#fef2f2", borderColor: "#ef4444", color: "#b91c1c" }} title="Delete batch">
                      × Delete / حذف
                    </button>
                  </div>
                </td>

                {/* Batch / Lot ID + Link from RAW */}
                <td style={{ ...tdCell, textAlign: "left" }}>
                  <div style={{ display: "grid", gap: 6 }}>
                    <input
                      type="text"
                      placeholder="e.g., B-YYYYMMDD-001 or AWB"
                      value={b.batchId}
                      onChange={(e) => updateBatchField(bi, "batchId", e.target.value)}
                      style={inputStyle}
                    />
                    <button onClick={() => openRawModal(bi)} style={{ ...miniBtn, background: "#e2e8f0", borderColor: "#475569", color: "#0f172a" }} title="Link Batch / Lot ID from RAW shipments">
                      Link from RAW / ربط
                    </button>
                  </div>
                </td>

                {/* Inputs */}
                <td style={{ ...tdCell, textAlign: "left" }}>
                  <div style={{ display: "grid", gap: 8 }}>
                    {b.inputs.map((inp, ii) => {
                      const locked = !!inp.recipeOut;
                      const lockedStyle = { ...inputStyle, background: "#f1f5f9", color: "#334155", fontWeight: 700 };
                      return (
                      <div key={ii} style={{ border: locked ? "1px solid #f59e0b" : "1px dashed #c7d2fe", background: locked ? "#fffbeb" : undefined, borderRadius: 8, padding: 8 }}>
                        {locked && (
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 6, fontSize: 11.5, fontWeight: 800, color: "#92400e" }}>
                            <span>🔒 From recipe {inp.recipeCode} / من كرت الوصفة</span>
                            {inp.rawPct !== "" && <span style={{ background: "#fde68a", borderRadius: 6, padding: "2px 8px" }}>{inp.rawPct}%</span>}
                          </div>
                        )}
                        <div style={{ display: "grid", gridTemplateColumns: "160px 1fr", gap: 6, alignItems: "center", marginBottom: 6 }}>
                          <label>Item Code / كود المنتج</label>
                          {locked
                            ? <input value={inp.rawCode || ""} readOnly style={lockedStyle} />
                            : <ItemCodeInput code={inp.rawCode || ""} name={inp.rawName || ""} onChange={(pair) => updateInputProduct(bi, ii, pair)} style={inputStyle} />}
                          <label>Name / الاسم</label>
                          {locked
                            ? <input value={inp.rawName || ""} readOnly style={lockedStyle} />
                            : <ItemNameInput code={inp.rawCode || ""} name={inp.rawName || ""} onChange={(pair) => updateInputProduct(bi, ii, pair)} style={inputStyle} placeholder="Raw material name" />}
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "160px 1fr", gap: 6, alignItems: "center" }}>
                          {(() => {
                            const lots = inp.recvKey ? lotsFor(lotIndex, inp.rawCode, inp.rawName, date) : [];
                            if (!inp.recvKey) {
                              const hasProduct = !!(inp.rawCode || inp.rawName);
                              return (
                                <>
                                  <label>Original Production Date / تاريخ الإنتاج الأصلي</label>
                                  <input type="date" value={inp.origProdDate} onChange={(e) => updateInputField(bi, ii, "origProdDate", e.target.value)} style={inputStyle} />
                                  <label>Original Expiry Date / تاريخ الانتهاء الأصلي</label>
                                  <input type="date" value={inp.origExpDate} onChange={(e) => updateInputField(bi, ii, "origExpDate", e.target.value)} style={inputStyle} />
                                  {hasProduct && lotIndex && (
                                    <div style={{ gridColumn: "1 / -1", fontSize: 11, fontWeight: 700, color: "#9a3412" }}>
                                      ⚠️ Not found in POS 19 receiving (last 180 days) — enter the dates by hand / غير موجود بتقارير الاستلام
                                    </div>
                                  )}
                                </>
                              );
                            }
                            return (
                              <>
                                <label>Original Production Date / تاريخ الإنتاج الأصلي 🔒</label>
                                <input type="date" value={inp.origProdDate} readOnly disabled style={lockedStyle} title="From the POS 19 receiving log" />
                                <label>Original Expiry Date / تاريخ الانتهاء الأصلي 🔒</label>
                                <input type="date" value={inp.origExpDate} readOnly disabled style={lockedStyle} title="From the POS 19 receiving log" />
                                <label>Receiving lot / دفعة الاستلام</label>
                                {lots.length > 1 ? (
                                  <select value={inp.recvKey} onChange={(e) => pickLot(bi, ii, e.target.value)} style={inputStyle}>
                                    {lots.map((l) => (
                                      <option key={l.key} value={l.key}>
                                        {`${l.prod || "—"} → ${l.exp || "—"} · ${lotLabel(l)}${date && l.exp && l.exp < date ? " · EXPIRED" : ""}`}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <div style={{ fontSize: 11.5, fontWeight: 700, color: "#166534" }}>📦 {inp.recvRef || "POS 19 receiving"}</div>
                                )}
                                {date && inp.origExpDate && inp.origExpDate < date && (
                                  <div style={{ gridColumn: "1 / -1", fontSize: 11.5, fontWeight: 800, color: "#b91c1c" }}>
                                    ⛔ This lot expired on {inp.origExpDate} / هذه الدفعة منتهية الصلاحية
                                  </div>
                                )}
                              </>
                            );
                          })()}
                          <label>Opened Date / تاريخ الفتح</label>
                          <input type="date" value={inp.openedDate} onChange={(e) => updateInputField(bi, ii, "openedDate", e.target.value)} style={inputStyle} />
                          <label>Best Before Date / الأفضل قبل</label>
                          <input type="date" value={inp.bestBefore} onChange={(e) => updateInputField(bi, ii, "bestBefore", e.target.value)} style={inputStyle} />
                          {locked && inp.rawUnit && inp.rawUnit !== "KG"
                            ? <label>Quantity ({inp.rawUnit}) / الكمية</label>
                            : <label>Weight (kg) / الوزن (كجم)</label>}
                          {locked
                            ? <input value={inp.rawWeight} readOnly style={lockedStyle} />
                            : <input type="number" step="0.01" min="0" value={inp.rawWeight} onChange={(e) => updateInputField(bi, ii, "rawWeight", e.target.value)} style={inputStyle} placeholder="e.g., 2.50" />}
                        </div>
                        {!locked && (
                          <div style={{ marginTop: 6, textAlign: "right" }}>
                            <button onClick={() => deleteInput(bi, ii)} style={{ ...miniBtn, background: "#fff7ed", borderColor: "#f97316", color: "#9a3412" }} title="Remove this raw line">
                              – Remove RAW / حذف الخام
                            </button>
                          </div>
                        )}
                      </div>
                      );
                    })}
                  </div>
                </td>

                {/* Outputs */}
                <td style={{ ...tdCell, textAlign: "left" }}>
                  <div style={{ display: "grid", gap: 8 }}>
                    {b.outputs.map((out, oi) => (
                      <div key={oi} style={{ border: "1px dashed #bae6fd", borderRadius: 8, padding: 8 }}>
                        <div style={{ display: "grid", gridTemplateColumns: "160px 1fr", gap: 6, alignItems: "center", marginBottom: 6 }}>
                          <label>Item Code / كود المنتج</label>
                          <ItemCodeInput code={out.finalCode || ""} name={out.finalName || ""} onChange={(pair) => updateOutputProduct(bi, oi, pair)} style={inputStyle} />
                          <label>Final Product Name / اسم المنتج النهائي</label>
                          <ItemNameInput code={out.finalCode || ""} name={out.finalName || ""} onChange={(pair) => updateOutputProduct(bi, oi, pair)} style={inputStyle} placeholder="Final product name" />
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "160px 1fr", gap: 6, alignItems: "center" }}>
                          <label>Production Date / تاريخ الإنتاج</label>
                          <input type="date" value={out.finalProdDate} onChange={(e) => updateOutputField(bi, oi, "finalProdDate", e.target.value)} style={inputStyle} />
                          <label>Expiry Date / تاريخ الانتهاء</label>
                          <input type="date" value={out.finalExpDate} onChange={(e) => updateOutputField(bi, oi, "finalExpDate", e.target.value)} style={inputStyle} />
                          <label>Weight (kg) / الوزن (كجم)</label>
                          <input type="number" step="0.01" min="0" value={out.finalWeight} onChange={(e) => updateOutputField(bi, oi, "finalWeight", e.target.value)} style={inputStyle} placeholder="e.g., 1.20" />
                        </div>
                        {(() => {
                          const rc = findRecipe(recipes, out.finalCode, out.finalName);
                          if (!rc) return null;
                          const n = b.inputs.filter((x) => x.recipeOut && x.recipeOut === out.uid).length;
                          return (
                            <div style={{ marginTop: 6, fontSize: 11.5, fontWeight: 700, color: n ? "#166534" : "#92400e", background: n ? "#f0fdf4" : "#fffbeb", border: `1px solid ${n ? "#86efac" : "#fcd34d"}`, borderRadius: 6, padding: "4px 8px" }}>
                              {n
                                ? `📋 ${rc.name}: ${n} raw materials loaded from the recipe card / تمت إضافة ${n} مادة خام من كرت الوصفة`
                                : `📋 Recipe card found — enter the weight to load its raw materials / أدخل الوزن لإضافة المواد الخام`}
                            </div>
                          );
                        })()}
                        <div style={{ marginTop: 6, textAlign: "right" }}>
                          <button onClick={() => deleteOutput(bi, oi)} style={{ ...miniBtn, background: "#fff1f2", borderColor: "#fb7185", color: "#9f1239" }} title="Remove this final line">
                            – Remove FINAL / حذف النهائي
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Controls */}
      <div
        style={{
          display: "flex",
          gap: 8,
          marginTop: 12,
          flexWrap: "wrap",
        }}
      >
        <button
          onClick={addBatch}
          style={btnStyle("#10b981")}
        >
          + Add Batch / إضافة دفعة
        </button>
        <button
          onClick={handleSave}
          disabled={
            saving ||
            hasExistingForDate ||
            checkingExisting
          }
          style={{ ...btnStyle("#2563eb"), opacity: saving || hasExistingForDate || checkingExisting ? 0.6 : 1 }}
        >
          {hasExistingForDate
            ? "Report exists / التقرير موجود"
            : saving
            ? "Saving… / جارٍ الحفظ"
            : "Save Log / حفظ السجل"}
        </button>
      </div>

      {/* Footer */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: 16,
          gap: 12,
          width: "100%",
          flexWrap: "wrap",
        }}
      >
        <CheckedByField sig={sig} label="Checked by / تم الفحص بواسطة:" />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            minWidth: 260,
          }}
        >
          <span style={{ fontSize: 12 }}>Verified by / تم التحقق بواسطة:</span>
          <input
            value={verifiedBy}
            onChange={(e) =>
              setVerifiedBy(e.target.value)
            }
            style={inputStyle}
            placeholder="Supervisor / QA"
          />
        </div>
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

function btnStyle(bg) {
  return {
    background: bg,
    color: "#fff",
    border: "none",
    borderRadius: 7,
    padding: "9px 12px",
    minHeight: 36,
    fontWeight: 700,
    fontSize: 12,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  };
}
