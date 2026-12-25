// src/pages/monitor/branches/production/PRDTraceabilityLogInput.jsx
import React, { useEffect, useMemo, useState } from "react";
import { REPORTS_URL } from "../shipment_recc/qcsRawApi";
import PRDReportHeader from "./_shared/PRDReportHeader";
import { useLang } from "./_shared/i18n";
import API_BASE from "../../../../config/api";
import { ItemCodeInput, ItemNameInput } from "../_shared/CodedProductField";
import { notify } from '../../../../utils/notify';
import { useReportFormRef } from "../_shared/reportRules";

/* ===== API base ===== */


/* ===== ثابت التقرير (للإنتاج فقط) ===== */
const TYPE   = "prd_traceability_log";
const BRANCH = "PRODUCTION";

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
  rawCode: "", rawName: "", origProdDate: "", origExpDate: "", openedDate: "", bestBefore: "",
  rawWeight: ""
});
const emptyOutput = () => ({
  finalCode: "", finalName: "", finalProdDate: "", finalExpDate: "",
  finalWeight: ""
});

/* ===== Batch (سطر واحد) ===== */
function emptyBatch() {
  return {
    batchId: genBatchId(),
    inputs: [emptyInput()],
    outputs: [emptyOutput()],
  };
}

/* ===== Helpers: pick / pad2 / toYMD / fetch ===== */
const pad2 = (v) => String(v || "").padStart(2, "0");
const toYMD = (d) => {
  if (!d) return "";
  const x = new Date(d);
  if (isNaN(x)) return "";
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`;
};
async function jsonFetch(url, opts = {}) {
  const { signal, ...rest } = opts || {};
  const res = await fetch(url, { headers: { Accept: "application/json" }, signal, ...rest });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { ok: res.ok, status: res.status, data };
}
const pick = (obj, paths, fallback = "") => {
  for (const p of paths) {
    let cur = obj;
    const parts = p.split(".");
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (cur && Object.prototype.hasOwnProperty.call(cur, part)) {
        cur = cur[part];
      } else {
        cur = undefined;
        break;
      }
    }
    if (cur !== undefined && cur !== null && cur !== "") return cur;
  }
  return fallback;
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
  const m1 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (m1) {
    let d = +m1[1], mn = +m1[2], y = +m1[3];
    if (y < 100) y += 2000;
    return `${y}-${pad2(mn)}-${pad2(d)}`;
  }
  let m = s.match(MONTH_RE_1);
  if (m) {
    const y = +m[1], mn = +m[2];
    return `${y}-${pad2(mn)}`;
  }
  m = s.match(MONTH_RE_2);
  if (m) {
    const mn = +m[1], y = +m[2];
    return `${y}-${pad2(mn)}`;
  }
  const asYMD = toYMD(s);
  return asYMD || "";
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
function formatDateList(arr) {
  if (!arr || arr.length === 0) return "";
  if (arr.length === 1) return arr[0];
  return `${arr[0]} - ${arr[arr.length - 1]}`;
}

/* ===== Key normalizer + collectors ===== */
const _alias = (s) => String(s||"").toLowerCase().replace(/[\s_\-./]/g, "");
function _valuesByAliases(obj, aliases) {
  const out = [];
  if (!obj || typeof obj !== "object") return out;
  for (const [k, v] of Object.entries(obj)) {
    const nk = _alias(k);
    if (aliases.has(nk) && (typeof v === "string" || typeof v === "number")) out.push(String(v));
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const [kk, vv] of Object.entries(v)) {
        const nnk = _alias(kk);
        if (aliases.has(nnk) && (typeof vv === "string" || typeof vv === "number")) out.push(String(vv));
      }
    }
  }
  return out;
}
const SLAUGHTER_KEYS = new Set([
  "slaughterdate","dateofslaughter","productiondate","manufacturedate","manufactureddate","mfgdate","mfd","proddate","dateofproduction"
]);
const EXPIRY_KEYS = new Set([
  "expirydate","expdate","expiry","bestbefore","bestbeforedate","bbd","useby","usebydate"
]);

function deriveSlaughterAndExpiry(payloadIn) {
  const payload = payloadIn || {};
  const header  = payload.header || payload;
  const gi      = payload.generalInfo || payload.info || {};

  const sDates = [];
  const eDates = [];

  [payload, header, gi].forEach((o) => {
    _valuesByAliases(o, SLAUGHTER_KEYS).forEach(v => extractAllDates(v).forEach(d => sDates.push(d)));
    _valuesByAliases(o, EXPIRY_KEYS).forEach(v => extractAllDates(v).forEach(d => eDates.push(d)));
  });

  const rows =
    payload.rows || payload.products || payload.items || payload.lines || payload.details || [];
  if (Array.isArray(rows)) {
    rows.forEach((r) => {
      _valuesByAliases(r, SLAUGHTER_KEYS).forEach(v => extractAllDates(v).forEach(d => sDates.push(d)));
      _valuesByAliases(r, EXPIRY_KEYS).forEach(v => extractAllDates(v).forEach(d => eDates.push(d)));
    });
  }
  const samples = Array.isArray(payload.samples) ? payload.samples : [];
  samples.forEach((s) => {
    _valuesByAliases(s, SLAUGHTER_KEYS).forEach(v => extractAllDates(v).forEach(d => sDates.push(d)));
    _valuesByAliases(s, EXPIRY_KEYS).forEach(v => extractAllDates(v).forEach(d => eDates.push(d)));
  });

  const uniqS = Array.from(new Set(sDates)).sort();
  const uniqE = Array.from(new Set(eDates)).sort();
  return {
    slaughterDate: formatDateList(uniqS),
    expiryDate:    formatDateList(uniqE),
  };
}

/* ===== تطبيع سجل RAW (AWB, Shipment, Slaughter, Expiry, Invoice) ===== */
function normalizeRawForIndex(doc) {
  const payload = doc?.payload || doc || {};
  const header  = payload.header || payload;
  const gi      = payload.generalInfo || payload.info || {};

  const awb =
    pick(header, ["airWayBillNo","airWayBill","airwayBill","airway_bill","awb","AWB","airWaybillNo","airwayBillNo"]) ||
    pick(gi,     ["airWayBillNo","airWayBill","airwayBill","airway_bill","awb","AWB","airWaybillNo","airwayBillNo"]) ||
    pick(payload,["airWayBillNo","airWayBill","airwayBill","airway_bill","awb","AWB","airWaybillNo","airwayBillNo"]) ||
    pick(doc,    ["airWayBillNo","airWayBill","airwayBill","airway_bill","awb","AWB","airWaybillNo","airwayBillNo"]) ||
    "";

  const invoice =
    pick(header,  ["invoiceNo","invoiceNumber","invoice","invNo","billNo","billNumber","invoice no"]) ||
    pick(gi,      ["invoiceNo","invoiceNumber","invoice","invNo","billNo","billNumber","invoice no"]) ||
    pick(payload, ["invoiceNo","invoiceNumber","invoice","invNo","billNo","billNumber","invoice no"]) ||
    pick(doc,     ["invoiceNo","invoiceNumber","invoice","invNo","billNo","billNumber","invoice no"]) ||
    "";

  const shipment =
    pick(header, ["shipmentType","shipment","brandType","category","productGroup"]) ||
    pick(gi,     ["shipmentType","shipment"]) ||
    pick(payload,["shipmentType","shipment","brandType","category","productGroup"]) ||
    pick(doc,    ["shipmentType","shipment","brandType","category","productGroup"]) ||
    "";

  const { slaughterDate, expiryDate } = deriveSlaughterAndExpiry(payload);

  return {
    id: doc?.id || doc?._id || payload?.id || payload?._id || "",
    awb: String(awb || "").trim(),
    invoice: String(invoice || "").trim(),
    shipment: String(shipment || "").trim(),
    slaughterDate: String(slaughterDate || "").trim(),
    expiryDate: String(expiryDate || "").trim(),
  };
}

/* ===== جلب وبناء فهرس RAW ===== */
async function fetchRawIndex({ signal } = {}) {
  const q = `${REPORTS_URL}?type=${encodeURIComponent("qcs_raw_material")}&limit=50`;
  const { ok, data } = await jsonFetch(q, { signal });
  if (!ok) return [];
  const items = Array.isArray(data) ? data : (data && (data.data || data.items || data.reports)) || [];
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

export default function PRDTraceabilityLogInput() {
  const FORM_NO = useReportFormRef("prd_traceability_log", "FS-QM/REC/TL");
  const { t, dir } = useLang();

  /* ===== ترويسة ===== */
  const [section, setSection] = useState("");
  const [date, setDate] = useState(() => {
    try { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }); }
    catch { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
  });

  /* ===== بيانات: سطور = دفعات ===== */
  const [batches, setBatches] = useState(() => [emptyBatch()]);
  const [checkedBy, setCheckedBy]   = useState("");
  const [verifiedBy, setVerifiedBy] = useState("");
  const [saving, setSaving] = useState(false);

  /* ===== فحص وجود تقرير محفوظ لنفس اليوم (نفس الفرع/النوع) ===== */
  const [hasExistingForDate, setHasExistingForDate] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(false);

  useEffect(() => {
    let abort = false;
    async function checkExisting() {
      if (!date) { setHasExistingForDate(false); return; }
      setCheckingExisting(true);
      try {
        // Targeted read: the server matches the business date and answers with
        // at most one row. Asking for the type alone became limit=5000 on the
        // way out, so the whole archive arrived with full payloads to answer a
        // yes/no question. TYPE already names the branch, so the branch
        // comparison goes with it.
        const res = await fetch(
          `${API_BASE}/api/reports?type=${encodeURIComponent(TYPE)}&reportDate=${encodeURIComponent(date)}`,
          { cache: "no-store", headers: { Accept: "application/json" } }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        let json = null;
        try { json = await res.json(); } catch { json = null; }
        const arr = Array.isArray(json)
          ? json
          : json?.data || json?.items || json?.reports || json?.rows || [];
        const exists = (arr || []).length > 0;
        if (!abort) setHasExistingForDate(exists);
      } catch (e) {
        console.error("Failed to check existing traceability log", e);
        if (!abort) setHasExistingForDate(false);
      } finally {
        if (!abort) setCheckingExisting(false);
      }
    }
    checkExisting();
    return () => { abort = true; };
  }, [date]);

  /* ===== RAW Index ===== */
  const [rawIndex, setRawIndex] = useState([]);
  const [rawQ, setRawQ] = useState("");
  const [showRawModal, setShowRawModal] = useState(false);
  const [activeBatch, setActiveBatch] = useState(null);

  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      try {
        const list = await fetchRawIndex({ signal: ac.signal });
        setRawIndex(list);
      } catch (e) {
        if (e?.name !== "AbortError") console.error(e);
      }
    })();
    return () => ac.abort();
  }, []);

  const filteredRaw = useMemo(() => {
    const q = String(rawQ || "").toLowerCase().trim();
    if (!q) return rawIndex;
    return rawIndex.filter(r => {
      const hay = [r.awb, r.invoice, r.shipment, r.slaughterDate, r.expiryDate].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    });
  }, [rawIndex, rawQ]);

  const openRawModal = (batchIndex) => { setActiveBatch(batchIndex); setRawQ(""); setShowRawModal(true); };
  const closeRawModal = () => { setShowRawModal(false); setActiveBatch(null); setRawQ(""); };
  const chooseRaw = (r) => {
    if (activeBatch === null || activeBatch === undefined) return;
    const awbIsNil = !r.awb || r.awb.trim().toUpperCase() === "NIL";
    const val = awbIsNil
      ? (r.invoice || `${r.shipment || "Shipment"}-${(r.slaughterDate || "").replaceAll(" ", "")}`)
      : (r.awb || `${r.shipment || "Shipment"}-${(r.slaughterDate || "").replaceAll(" ", "")}`);
    setBatches((prev) => {
      const next = [...prev];
      next[activeBatch] = { ...next[activeBatch], batchId: val };
      return next;
    });
    closeRawModal();
  };

  /* ===== تنسيقات عامة ===== */
  const gridStyle = useMemo(() => ({
    width: "100%",
    borderCollapse: "collapse",
    tableLayout: "fixed",
    fontSize: 12,
  }), []);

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

  /* ===== الترويسة الآن عبر PRDReportHeader ===== */

  /* ===== colgroup ===== */
  const colDefs = useMemo(() => ([
    <col key="actions" style={{ width: 180 }} />,
    <col key="batchId" style={{ width: 260 }} />,
    <col key="inputs"  style={{ width: 520 }} />,
    <col key="outputs" style={{ width: 520 }} />,
  ]), []);

  /* ===== عمليات الدُفعات ===== */
  const addBatch    = () => setBatches((prev) => [...prev, emptyBatch()]);
  const deleteBatch = (bi) => setBatches((prev) => prev.filter((_, i) => i !== bi));
  const duplicateBatch = (bi) => setBatches((prev) => {
    const copy = JSON.parse(JSON.stringify(prev[bi]));
    copy.batchId = genBatchId();
    return [...prev.slice(0, bi+1), copy, ...prev.slice(bi+1)];
  });
  const updateBatchField = (bi, key, val) => {
    setBatches((prev) => {
      const next = [...prev];
      next[bi] = { ...next[bi], [key]: val };
      return next;
    });
  };

  /* ===== عمليات Inputs ===== */
  const addInput = (bi) => setBatches((prev) => {
    const next = [...prev];
    next[bi] = { ...next[bi], inputs: [...next[bi].inputs, emptyInput()] };
    return next;
  });
  const deleteInput = (bi, ii) => setBatches((prev) => {
    const next = [...prev];
    const arr = [...next[bi].inputs];
    arr.splice(ii, 1);
    next[bi] = { ...next[bi], inputs: arr.length ? arr : [emptyInput()] };
    return next;
  });
  const updateInputField = (bi, ii, key, val) => {
    setBatches((prev) => {
      const next = [...prev];
      const arr = [...next[bi].inputs];
      arr[ii] = { ...arr[ii], [key]: val };
      next[bi] = { ...next[bi], inputs: arr };
      return next;
    });
  };
  // Code and name are one unit — a catalog pick on either side rewrites both.
  const updateInputProduct = (bi, ii, { code, name }) => {
    setBatches((prev) => {
      const next = [...prev];
      const arr = [...next[bi].inputs];
      arr[ii] = { ...arr[ii], rawCode: code, rawName: name };
      next[bi] = { ...next[bi], inputs: arr };
      return next;
    });
  };

  /* ===== عمليات Outputs ===== */
  const addOutput = (bi) => setBatches((prev) => {
    const next = [...prev];
    next[bi] = { ...next[bi], outputs: [...next[bi].outputs, emptyOutput()] };
    return next;
  });
  const deleteOutput = (bi, oi) => setBatches((prev) => {
    const next = [...prev];
    const arr = [...next[bi].outputs];
    arr.splice(oi, 1);
    next[bi] = { ...next[bi], outputs: arr.length ? arr : [emptyOutput()] };
    return next;
  });
  const updateOutputField = (bi, oi, key, val) => {
    setBatches((prev) => {
      const next = [...prev];
      const arr = [...next[bi].outputs];
      arr[oi] = { ...arr[oi], [key]: val };
      next[bi] = { ...next[bi], outputs: arr };
      return next;
    });
  };
  const updateOutputProduct = (bi, oi, { code, name }) => {
    setBatches((prev) => {
      const next = [...prev];
      const arr = [...next[bi].outputs];
      arr[oi] = { ...arr[oi], finalCode: code, finalName: name };
      next[bi] = { ...next[bi], outputs: arr };
      return next;
    });
  };

  /* ===== حفظ ===== */
  async function handleSave() {
    if (!date) { notify("الرجاء تحديد التاريخ."); return; }

    if (hasExistingForDate) {
      notify(
        "⚠️ يوجد تقرير محفوظ لنفس التاريخ لهذا الفرع.\n" +
        "A report is already saved for this date for this branch.\n" +
        "لا يمكن حفظ تقرير جديد لنفس اليوم. غيّر التاريخ أو راجع التقرير من شاشة التقارير."
      );
      return;
    }

    const hasAnyData = batches.some(b =>
      (b.inputs ?? []).some(inp => Object.values(inp).some(v => String(v||"").trim() !== "")) ||
      (b.outputs ?? []).some(out => Object.values(out).some(v => String(v||"").trim() !== ""))
    );
    if (!hasAnyData) {
      notify("الرجاء تعبئة دفعة واحدة على الأقل قبل الحفظ.");
      return;
    }

    if (!checkedBy.trim())  { notify("حقل Checked by إلزامي.");  return; }
    if (!verifiedBy.trim()) { notify("حقل Verified by إلزامي."); return; }

    setSaving(true);

    const entries = [];
    for (const b of batches) {
      const batchId = (b.batchId || "").trim();

      const inputs  = (b.inputs  ?? []).map(x => ({
        rawCode: (x.rawCode || "").trim(),
        rawName: (x.rawName || "").trim(),
        origProdDate: (x.origProdDate || "").trim(),
        origExpDate: (x.origExpDate || "").trim(),
        openedDate: (x.openedDate || "").trim(),
        bestBefore: (x.bestBefore || "").trim(),
        rawWeight: (x.rawWeight || "").toString().trim(),
      }));
      const outputs = (b.outputs ?? []).map(x => ({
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

      const hasInputs  = inputs.some(inp => Object.values(inp).some(v => v !== ""));
      const hasOutputs = outputs.some(out => Object.values(out).some(v => v !== ""));

      if (hasInputs && hasOutputs) {
        for (const inp of inputs) {
          for (const out of outputs) {
            entries.push({ batchId, ...inp, ...out });
          }
        }
      } else if (hasInputs) {
        for (const inp of inputs) {
          entries.push({
            batchId, ...inp,
            finalCode: "", finalName: "", finalProdDate: "", finalExpDate: "", finalWeight: ""
          });
        }
      } else if (hasOutputs) {
        for (const out of outputs) {
          entries.push({
            batchId,
            rawCode: "", rawName: "", origProdDate: "", origExpDate: "", openedDate: "", bestBefore: "", rawWeight: "",
            ...out
          });
        }
      }
    }

    // الاعتماد على حقول الدلالات لتحديد امتلاء السطر
    const rowKeys = ["rawName","origProdDate","origExpDate","openedDate","bestBefore","finalName","finalProdDate","finalExpDate"];
    const cleaned = entries.filter(r => rowKeys.some(k => (r[k] ?? "").toString().trim() !== ""));

    const payload = {
      branch: BRANCH,
      section: section.trim(),
      reportDate: date,
      entries: cleaned,
      checkedBy: checkedBy.trim(),
      verifiedBy: verifiedBy.trim(),
      savedAt: Date.now(),
      uiMode: "single-row-batch",
    };

    try {
      const res = await fetch(`${API_BASE}/api/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reporter: "production", type: TYPE, payload }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      notify("✅ تم الحفظ بنجاح");
    } catch (e) {
      console.error(e);
      notify("❌ فشل الحفظ. تحقق من السيرفر أو الشبكة.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ background:"#f8fafc", padding:22, color:"#0b1f4d" }} dir={dir}>
      <PRDReportHeader
        title="Traceability Log"
        titleAr="سجل التتبع"
        subtitle={`${BRANCH} — ${t("tr_subtitle")}`}
        accent="#a855f7"
        fields={[
          { labelKey: "hdr_document_no",  value: FORM_NO },
          { labelKey: "hdr_issue_date",   value: "05/02/2020" },
          { labelKey: "hdr_revision_no",  value: "0" },
          { labelKey: "hdr_area",         value: BRANCH },
          { labelKey: "hdr_section",      value: section, onChange: setSection, placeholder: "e.g. Butchery" },
          { labelKey: "hdr_report_date",  type: "date", value: date, onChange: setDate },
        ]}
      />

      {hasExistingForDate && (
        <div style={{ marginBottom: 12, fontSize: 12, color: "#b91c1c", fontWeight: 700 }}>
          ⚠️ يوجد تقرير محفوظ لنفس التاريخ لهذا الفرع. لا يمكن حفظ تقرير جديد لنفس اليوم.
        </div>
      )}

      {/* Table */}
      <div style={{ overflowX:"auto" }}>
        <table style={gridStyle}>
          <colgroup>{colDefs}</colgroup>
          <thead>
            <tr>
              <th style={thCell}>Actions</th>
              <th style={thCell}>Batch / Lot ID</th>
              <th style={thCell}>Inputs (Raw Materials)</th>
              <th style={thCell}>Outputs (Final Products)</th>
            </tr>
          </thead>
          <tbody>
            {batches.map((b, bi) => (
              <tr key={bi}>
                {/* Actions */}
                <td style={{ ...tdCell, textAlign:"left" }}>
                  <div style={{ display:"grid", gap:6 }}>
                    <button
                      onClick={() => duplicateBatch(bi)}
                      style={{ ...miniBtn, background:"#eef2ff", borderColor:"#4f46e5", color:"#3730a3" }}
                      title="Duplicate batch (new Batch ID)"
                    >⎘ Duplicate batch</button>

                    <button
                      onClick={() => addInput(bi)}
                      style={{ ...miniBtn, background:"#f0fdf4", borderColor:"#16a34a", color:"#166534" }}
                      title="Add raw material row to this batch"
                    >+ Add RAW</button>

                    <button
                      onClick={() => addOutput(bi)}
                      style={{ ...miniBtn, background:"#ecfeff", borderColor:"#06b6d4", color:"#0e7490" }}
                      title="Add final product row to this batch"
                    >+ Add FINAL</button>

                    <button
                      onClick={() => deleteBatch(bi)}
                      style={{ ...miniBtn, background:"#fef2f2", borderColor:"#ef4444", color:"#b91c1c" }}
                      title="Delete batch"
>× Delete batch</button>
                  </div>
                </td>

                {/* Batch ID + Link from RAW بنفس العمود */}
                <td style={{ ...tdCell, textAlign:"left" }}>
                  <div style={{ display:"grid", gap:6 }}>
                    <input
                      type="text"
                      placeholder="e.g., B-20251023-001 or AWB/Invoice"
                      value={b.batchId}
                      onChange={(e) => updateBatchField(bi, "batchId", e.target.value)}
                      style={inputStyle}
                    />
                    <button
                      onClick={() => openRawModal(bi)}
                      style={{ ...miniBtn, background:"#e2e8f0", borderColor:"#475569", color:"#0f172a" }}
                      title="Link Batch / Lot ID from RAW shipments"
                    >Link from RAW</button>
                  </div>
                </td>

                {/* Inputs */}
                <td style={{ ...tdCell, textAlign:"left" }}>
                  <div style={{ display:"grid", gap:8 }}>
                    {b.inputs.map((inp, ii) => (
                      <div key={ii} style={{ border:"1px dashed #c7d2fe", borderRadius:8, padding:8 }}>
                        <div style={{ display:"grid", gridTemplateColumns:"160px 1fr", gap:6, alignItems:"center", marginBottom:6 }}>
                          <label>Item Code</label>
                          <ItemCodeInput
                            code={inp.rawCode || ""}
                            name={inp.rawName || ""}
                            onChange={(pair)=>updateInputProduct(bi, ii, pair)}
                            style={inputStyle}
                          />
                          <label>Name</label>
                          <ItemNameInput
                            code={inp.rawCode || ""}
                            name={inp.rawName || ""}
                            onChange={(pair)=>updateInputProduct(bi, ii, pair)}
                            style={inputStyle}
                            placeholder="Raw material name"
                          />
                        </div>
                        <div style={{ display:"grid", gridTemplateColumns:"160px 1fr", gap:6, alignItems:"center" }}>
                          <label>Original Production Date</label>
                          <input type="date" value={inp.origProdDate} onChange={(e)=>updateInputField(bi, ii, "origProdDate", e.target.value)} style={inputStyle} />
                          <label>Original Expiry Date</label>
                          <input type="date" value={inp.origExpDate}  onChange={(e)=>updateInputField(bi, ii, "origExpDate",  e.target.value)} style={inputStyle} />
                          <label>Opened Date</label>
                          <input type="date" value={inp.openedDate}    onChange={(e)=>updateInputField(bi, ii, "openedDate",    e.target.value)} style={inputStyle} />
                          <label>Best Before Date</label>
                          <input type="date" value={inp.bestBefore}    onChange={(e)=>updateInputField(bi, ii, "bestBefore",    e.target.value)} style={inputStyle} />
                          <label>Weight (kg)</label>
                          <input
                            type="number" step="0.01" min="0"
                            value={inp.rawWeight}
                            onChange={(e)=>updateInputField(bi, ii, "rawWeight", e.target.value)}
                            style={inputStyle}
                            placeholder="e.g., 2.50"
                          />
                        </div>
                        <div style={{ marginTop:6, textAlign:"right" }}>
                          <button
                            onClick={()=>deleteInput(bi, ii)}
                            style={{ ...miniBtn, background:"#fff7ed", borderColor:"#f97316", color:"#9a3412" }}
                            title="Remove this raw line"
>– Remove RAW</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </td>

                {/* Outputs */}
                <td style={{ ...tdCell, textAlign:"left" }}>
                  <div style={{ display:"grid", gap:8 }}>
                    {b.outputs.map((out, oi) => (
                      <div key={oi} style={{ border:"1px dashed #bae6fd", borderRadius:8, padding:8 }}>
                        <div style={{ display:"grid", gridTemplateColumns:"160px 1fr", gap:6, alignItems:"center", marginBottom:6 }}>
                          <label>Item Code</label>
                          <ItemCodeInput
                            code={out.finalCode || ""}
                            name={out.finalName || ""}
                            onChange={(pair)=>updateOutputProduct(bi, oi, pair)}
                            style={inputStyle}
                          />
                          <label>Final Product Name</label>
                          <ItemNameInput
                            code={out.finalCode || ""}
                            name={out.finalName || ""}
                            onChange={(pair)=>updateOutputProduct(bi, oi, pair)}
                            style={inputStyle}
                            placeholder="Final product name"
                          />
                        </div>
                        <div style={{ display:"grid", gridTemplateColumns:"160px 1fr", gap:6, alignItems:"center" }}>
                          <label>Production Date</label>
                          <input type="date" value={out.finalProdDate} onChange={(e)=>updateOutputField(bi, oi, "finalProdDate", e.target.value)} style={inputStyle} />
                          <label>Expiry Date</label>
                          <input type="date" value={out.finalExpDate}  onChange={(e)=>updateOutputField(bi, oi, "finalExpDate",  e.target.value)} style={inputStyle} />
                          <label>Weight (kg)</label>
                          <input
                            type="number" step="0.01" min="0"
                            value={out.finalWeight}
                            onChange={(e)=>updateOutputField(bi, oi, "finalWeight", e.target.value)}
                            style={inputStyle}
                            placeholder="e.g., 1.20"
                          />
                        </div>
                        <div style={{ marginTop:6, textAlign:"right" }}>
                          <button
                            onClick={()=>deleteOutput(bi, oi)}
                            style={{ ...miniBtn, background:"#fff1f2", borderColor:"#fb7185", color:"#9f1239" }}
                            title="Remove this final line"
>– Remove FINAL</button>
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
      <div style={{ display:"flex", gap:8, marginTop:12, flexWrap:"wrap" }}>
        <button onClick={addBatch} style={btnStyle("#10b981")}>+ Add Batch (one-row)</button>
        <button
          onClick={handleSave}
          disabled={saving || hasExistingForDate || checkingExisting}
          style={btnStyle("#2563eb")}
        >
          {hasExistingForDate ? "Report exists for this date" : saving ? "Saving…" : "Save Log"}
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
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 260 }}>
          <span style={{ fontSize: 12 }}>Checked by:</span>
          <input
            value={checkedBy}
            onChange={(e) => setCheckedBy(e.target.value)}
            style={inputStyle}
            placeholder="Operator / Preparer"
          />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 260 }}>
          <span style={{ fontSize: 12 }}>Verified by:</span>
          <input
            value={verifiedBy}
            onChange={(e) => setVerifiedBy(e.target.value)}
            style={inputStyle}
            placeholder="Supervisor / QA"
          />
        </div>
      </div>

      <div
        style={{
          marginTop: 12,
          paddingTop: 8,
          borderTop: "2px solid #1f3b70",
          fontSize: 12,
          color: "#0b1f4d",
          lineHeight: 1.6,
        }}
      >
        <strong style={{ color: "#0b1f4d" }}>Note:</strong>
        <span style={{ marginInlineStart: 4 }}>
          Single-row per <b>Batch / Lot</b> with dynamic RAW/FINAL lines. Data is flattened to legacy
          <b> entries</b> array on save for backend compatibility.
        </span>
      </div>

      {/* ===== RAW Modal ===== */}
      {showRawModal && (
        <>
          <div
            onClick={closeRawModal}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 50 }}
          />
          <div
            role="dialog"
            aria-modal="true"
            style={{
              position: "fixed",
              top: "50%", left: "50%",
              transform: "translate(-50%, -50%)",
              width: "min(900px, 95vw)",
              maxHeight: "80vh",
              background: "#fff",
              borderRadius: 12,
              border: "1px solid #cbd5e1",
              boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
              zIndex: 51,
              display: "flex",
              flexDirection: "column"
            }}
          >
            <div style={{ padding: "12px 16px", borderBottom: "1px solid #e2e8f0", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
              <div style={{ fontWeight: 800, fontSize: 16 }}>Link from RAW</div>
              <button onClick={closeRawModal} style={{ ...miniBtn, background:"#e2e8f0", borderColor:"#475569", color:"#0f172a" }}>Close</button>
            </div>

            <div style={{ padding: 12, borderBottom: "1px solid #e2e8f0" }}>
              <input
                placeholder="Search AWB / Invoice / Shipment / Slaughter Date / Expiry Date"
                value={rawQ}
                onChange={(e)=>setRawQ(e.target.value)}
                style={{ width:"100%", border:"1px solid #94a3b8", borderRadius:8, padding:"8px 10px" }}
              />
            </div>

            <div style={{ padding: 12, overflow: "auto" }}>
              {filteredRaw.length === 0 ? (
                <div style={{ fontSize: 12, color: "#64748b" }}>No matches.</div>
              ) : (
                <div style={{ display:"grid", gap:8 }}>
                  {filteredRaw.map((r, idx) => {
                    const awbIsNil = !r.awb || r.awb.trim().toUpperCase() === "NIL";
                    return (
                      <div
                        key={r.id || idx}
                        onClick={() => chooseRaw(r)}
                        style={{
                          display:"grid",
                          gridTemplateColumns:"1fr auto",
                          gap:8,
                          alignItems:"center",
                          padding:"8px 10px",
                          border:"1px solid #cbd5e1",
                          borderRadius:8,
                          background:"#ffffff",
                          cursor:"pointer"
                        }}
                        title="Click to fill Batch / Lot ID"
                      >
                        <div style={{ fontSize:12 }}>
                          <div><b>AWB:</b> {r.awb || "-"}</div>
                          {awbIsNil && <div><b>Invoice:</b> {r.invoice || "-"}</div>}
                          <div><b>Shipment:</b> {r.shipment || "-"}</div>
                        </div>
                        <div style={{ fontSize:12, textAlign:"right" }}>
                          <div><b>Slaughter Date:</b> {r.slaughterDate || "-"}</div>
                          <div><b>Expiry Date:</b> {r.expiryDate || "-"}</div>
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
    borderRadius: 10,
    padding: "10px 14px",
    fontWeight: 700,
    cursor: "pointer",
    boxShadow: "0 4px 12px rgba(0,0,0,.15)",
  };
}
