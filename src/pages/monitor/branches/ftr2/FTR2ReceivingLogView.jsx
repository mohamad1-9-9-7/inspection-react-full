// src/pages/monitor/branches/ftr2/FTR2ReceivingLogView.jsx
// FTR 2 receiving log viewer (Dec 2026 redesign).
//
// The old view drew one 20-column sheet and shrank it to fit beside two
// sidebars, so the text came out tiny and the document header ran off the
// right edge. Now each delivery (supplier + invoice) is its own card: the
// truck facts (invoice, receiver, DM approval, vehicle °C, photos) sit once in
// the card head and the table only carries the line items, at full size,
// scrolling sideways when it has to instead of shrinking.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import API_BASE from "../../../../config/api";
import { resilientFetch, classifyError } from "../_shared/resilientFetch";
import SignatureName from "../../../shared/SignatureName";
import { canDelete } from "../../../../utils/perms";
import { DateTreeSidebar, useLightbox } from "../_shared/branchViewKit";
import RemarkPhotos from "../_shared/RemarkPhotos";
import "./FTR2ReceivingLogView.css";
import { notify } from '../../../../utils/notify';
import { useDocMeta } from "../_shared/reportRules";

const TYPE = "ftr2_receiving_log_butchery";
const BRANCH = "FTR 2";

/* ===== Admin PIN ===== */
const ADMIN_PIN = "9999";
function checkPin() {
  const pin = window.prompt("Enter PIN to proceed:");
  if (pin === ADMIN_PIN) return true;
  notify("❌ Wrong PIN.");
  return false;
}

/* Document control block of the paper form (defaults; Settings → Report rules win). */
const DOC_BASE = {
  documentTitle: "Receiving Log (Food Truck – FTR 2)",
  documentNo: "TELT/QC/RECLOG/01",
  issueDate: "05/02/2020",
  revisionNo: "0",
  area: "QA",
  issuedBy: "MOHAMAD ABDULLAH QC",
  controllingOfficer: "Quality Controller",
  approvedBy: "Hussam.O.Sarhan",
};

/* C / NC checks on arrival. `hint` is the paper form's full wording. */
const TICK_COLS = [
  { key: "vehicleClean", label: "Vehicle clean" },
  { key: "handlerHygiene", label: "Handler hygiene", hint: "Food handler hygiene" },
  { key: "appearanceOK", label: "Appearance" },
  { key: "firmnessOK", label: "Firmness" },
  { key: "smellOK", label: "Smell" },
  { key: "packagingGood", label: "Packaging", hint: "Packaging of food is good and undamaged, clean and no signs of pest infestation" },
];

/* Line-item columns of a delivery table. Delivery-level fields (supplier,
   invoice, receiver, DM approval, vehicle temp) live in the card head. */
const LINE_COLS = [
  { key: "itemCode", label: "Item code", w: 96, cls: "code" },
  { key: "foodItem", label: "Food item", w: 210, align: "left" },
  { key: "netWeight", label: "Net wt (kg)", w: 82, input: "number" },
  { key: "foodTemp", label: "Food °C", w: 76, input: "number" },
  ...TICK_COLS.map((c) => ({ ...c, w: 74, tick: true })),
  { key: "countryOfOrigin", label: "Origin", w: 100, hideIfEmpty: true },
  { key: "productionDate", label: "Production", w: 104, input: "date" },
  { key: "expiryDate", label: "Expiry", w: 104, input: "date" },
  // 🔒 matched from the QCS shipments at save time — shown, never edited here
  { key: "lotNo", label: "Lot no.", w: 124, locked: true },
  { key: "remarks", label: "Remarks", w: 190, align: "left" },
];

/* Fields that belong to the delivery, copied onto every flat line. */
const DELIVERY_KEYS = ["supplier", "invoiceNo", "receivedBy", "vehicleTemp", "dmApprovalNo"];

const clean = (v) => String(v ?? "").trim();

/* Any spelling an older record used → "C" / "NC" / raw text. */
function toCNC(v) {
  const s = clean(v).toLowerCase();
  if (!s) return "";
  if (["c", "yes", "y", "ok", "true", "✔", "✓", "compliant", "good"].includes(s)) return "C";
  if (["nc", "no", "n", "false", "✗", "x", "non-compliant", "non compliant", "not ok", "bad"].includes(s)) return "NC";
  return clean(v);
}

const imageList = (raw) =>
  (Array.isArray(raw) ? raw : raw ? [raw] : [])
    .map((x) => (typeof x === "string" ? x : x?.url || ""))
    .filter(Boolean);

const rowImages = (row) =>
  imageList(row?.images || row?.photos || row?.Photos || row?.photosBase64 || row?.imagesBase64);

const isoDate = (v) => {
  if (!v) return "";
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return isNaN(d) ? s : d.toISOString().slice(0, 10);
};
const dmy = (v) => {
  const s = isoDate(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split("-").reverse().join("/") : s || "—";
};
const longDate = (v) => {
  const s = isoDate(v);
  const d = new Date(`${s}T00:00:00`);
  return isNaN(d) ? s || "—" : d.toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
};

/* Flat lines → delivery groups (supplier + invoice), remembering each line's
   index in `entries` so an edit lands on the right row. */
function groupDeliveries(payload = {}, entries = []) {
  const groups = [];
  const byKey = new Map();
  entries.forEach((e, idx) => {
    if (!e || typeof e !== "object") return;
    const supplier = clean(e.supplier || payload.supplier);
    const invoiceNo = clean(e.invoiceNo || payload.invoiceNo);
    const key = `${supplier}|${invoiceNo}`;
    let g = byKey.get(key);
    if (!g) {
      g = {
        key,
        supplier,
        invoiceNo,
        receivedBy: clean(e.receivedBy || payload.receivedBy),
        vehicleTemp: clean(e.vehicleTemp ?? payload.vehicleTemp),
        dmApprovalNo: clean(e.dmApprovalNo || payload.dmApprovalNo),
        images: [],
        lines: [],
      };
      byKey.set(key, g);
      groups.push(g);
    }
    rowImages(e).forEach((src) => { if (!g.images.includes(src)) g.images.push(src); });
    g.lines.push({ idx, row: e });
  });
  // photos stored only on the delivery block (newer records)
  (Array.isArray(payload.deliveries) ? payload.deliveries : []).forEach((d) => {
    const g = byKey.get(`${clean(d.supplier)}|${clean(d.invoiceNo)}`);
    if (g) imageList(d.images).forEach((src) => { if (!g.images.includes(src)) g.images.push(src); });
  });
  return groups;
}

/* Edited flat lines → the `deliveries` blocks the input form reopens from, so
   an edit made here is what the branch sees when it opens the day again. */
function rebuildDeliveries(payload, entries) {
  const oldBlocks = Array.isArray(payload.deliveries) ? payload.deliveries : [];
  return groupDeliveries({}, entries).map((g, gi) => {
    const old = oldBlocks.find((d) => `${clean(d.supplier)}|${clean(d.invoiceNo)}` === g.key) || oldBlocks[gi] || {};
    return {
      ...old,
      supplier: g.supplier,
      invoiceNo: g.invoiceNo,
      receivedBy: g.receivedBy,
      vehicleTemp: g.vehicleTemp,
      dmApprovalNo: g.dmApprovalNo,
      images: g.images,
      entries: g.lines.map(({ row }) => {
        const line = { ...row };
        [...DELIVERY_KEYS, "images", "quantity", "weightKg"].forEach((k) => delete line[k]);
        return line;
      }),
    };
  });
}

export default function FTR2ReceivingLogView() {
  const DOC = useDocMeta("ftr2_receiving_log_butchery", DOC_BASE);
  const DOC_META = [
    ["Document title", DOC.documentTitle],
    ["Document no.", DOC.documentNo],
    ["Issue date", DOC.issueDate],
    ["Revision no.", DOC.revisionNo],
    ["Area", DOC.area],
    ["Issued by", DOC.issuedBy],
    ["Controlling officer", DOC.controllingOfficer],
    ["Approved by", DOC.approvedBy],
  ];
  const [reportList, setReportList] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [retryMsg, setRetryMsg] = useState("");
  const [railOpen, setRailOpen] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(null);

  const reportRef = useRef(null);
  const fileInputRef = useRef(null);
  const { openImage, lightbox } = useLightbox();

  const getId = (r) => { const c = r?.id ?? r?._id ?? r?.payload?._id; return c == null ? null : String(c); };
  const getReportDate = (r) => {
    const v = r?.reportDate || r?.payload?.reportDate || r?.created_at || r?.createdAt;
    const d = new Date(v);
    return isNaN(d) ? new Date(0) : d;
  };

  const payload = (isEditing ? draft : selectedReport?.payload) || {};
  const entries = useMemo(() => (Array.isArray(payload.entries) ? payload.entries : []), [payload.entries]);
  const groups = useMemo(() => groupDeliveries(payload, entries), [payload, entries]);

  const shownCols = useMemo(
    () => LINE_COLS.filter((c) => !c.hideIfEmpty || entries.some((r) => clean(r?.[c.key]))),
    [entries]
  );
  const tableWidth = 40 + shownCols.reduce((s, c) => s + c.w, 0);

  const stats = useMemo(() => {
    let nc = 0, checks = 0, kg = 0, ncLines = 0;
    entries.forEach((r) => {
      let lineNc = false;
      TICK_COLS.forEach((c) => {
        const v = toCNC(r?.[c.key]);
        if (v) checks++;
        if (v === "NC") { nc++; lineNc = true; }
      });
      if (lineNc) ncLines++;
      const w = parseFloat(String(r?.netWeight ?? r?.weightKg ?? "").replace(/[^\d.-]/g, ""));
      if (Number.isFinite(w)) kg += w;
    });
    return { nc, checks, ncLines, kg: Math.round(kg * 100) / 100 };
  }, [entries]);

  /* ===== Load ===== */
  useEffect(() => { fetchList(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function fetchList(keepId = null) {
    setLoadingList(true);
    setFetchError(null);
    setRetryMsg("");
    try {
      const res = await resilientFetch(
        `${API_BASE}/api/reports?type=${TYPE}&lite=1&limit=500`,
        { cache: "no-store" },
        {
          retries: 3, initialDelay: 1500, maxDelay: 8000, timeout: 35000,
          fallbackUrl: `${API_BASE}/api/reports?type=${TYPE}`,
          onAttempt: (attempt, err) =>
            setRetryMsg(err ? `⏳ Attempt ${attempt} failed, retrying…` : attempt > 1 ? `⏳ Retrying (${attempt})…` : ""),
        }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const arr = Array.isArray(json) ? json : json?.data ?? [];
      arr.sort((a, b) => getReportDate(b) - getReportDate(a));
      setReportList(arr);
      const pick = (keepId && arr.find((r) => getId(r) === keepId)) || arr[0];
      if (pick) await fetchFullReport(pick);
    } catch (e) {
      console.error("[FTR2 Receiving] fetchList failed:", e);
      const info = classifyError(e);
      setFetchError({ type: info.type, message: info.label, messageAr: info.labelAr });
    } finally {
      setLoadingList(false);
      setRetryMsg("");
    }
  }

  async function fetchFullReport(liteRow) {
    const id = getId(liteRow);
    if (!id) return;
    setLoadingReport(true);
    setIsEditing(false);
    setDraft(null);
    try {
      const res = await resilientFetch(
        `${API_BASE}/api/reports/${encodeURIComponent(id)}`,
        { cache: "no-store" },
        { retries: 3, initialDelay: 1000, timeout: 25000 }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setSelectedReport(json?.report ?? json);
    } catch (e) {
      console.error("[FTR2 Receiving] fetchFullReport failed:", e);
      const info = classifyError(e);
      setFetchError({ type: info.type, message: info.label, messageAr: info.labelAr });
    } finally {
      setLoadingReport(false);
    }
  }

  /* ===== Export PDF ===== */
  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    setExporting(true);
    // let the export class (no sideways scroll, full width) paint first
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([import("../../../../utils/html2canvasPlain"), import("jspdf")]);
      const node = reportRef.current;
      const canvas = await html2canvas(node, { scale: 2, backgroundColor: "#ffffff", windowWidth: node.scrollWidth, windowHeight: node.scrollHeight });
      const pdf = new jsPDF("l", "pt", "a4");
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      const margin = 20;
      const iw = pw - margin * 2;
      const pxPerPt = canvas.width / iw;
      const sliceH = Math.floor((ph - margin * 2) * pxPerPt);
      for (let y = 0, page = 0; y < canvas.height; y += sliceH, page++) {
        const part = document.createElement("canvas");
        part.width = canvas.width;
        part.height = Math.min(sliceH, canvas.height - y);
        part.getContext("2d").drawImage(canvas, 0, y, canvas.width, part.height, 0, 0, canvas.width, part.height);
        if (page) pdf.addPage();
        pdf.addImage(part.toDataURL("image/png"), "PNG", margin, margin, iw, part.height / pxPerPt);
      }
      pdf.save(`FTR2_Receiving_Log_${isoDate(selectedReport?.payload?.reportDate) || "report"}.pdf`);
    } catch (e) {
      console.error(e);
      notify("❌ PDF export failed.");
    } finally {
      setExporting(false);
    }
  };

  /* ===== Delete ===== */
  const handleDelete = async () => {
    if (busy || !checkPin()) return;
    if (!window.confirm("Are you sure you want to delete this report?")) return;
    const rid = getId(selectedReport);
    if (!rid) return notify("⚠️ Missing ID.");
    try {
      setBusy(true);
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await res.text().catch(() => ""));
      setSelectedReport(null);
      await fetchList();
    } catch (err) { console.error(err); notify("⚠️ Delete failed."); }
    finally { setBusy(false); }
  };

  /* ===== Edit / Save ===== */
  const startEdit = () => {
    if (!checkPin()) return;
    const base = structuredClone(selectedReport?.payload || {});
    if (!Array.isArray(base.entries)) base.entries = [];
    if (!base.branch) base.branch = BRANCH;
    setDraft(base);
    setIsEditing(true);
  };
  const cancelEdit = () => { setIsEditing(false); setDraft(null); };

  const updateLine = (idx, key, val) =>
    setDraft((d) => {
      const list = [...(d?.entries || [])];
      list[idx] = { ...(list[idx] || {}), [key]: val };
      return { ...d, entries: list };
    });
  // a delivery-level field is written onto every line of that delivery
  const updateDelivery = (g, key, val) =>
    setDraft((d) => {
      const list = [...(d?.entries || [])];
      g.lines.forEach(({ idx }) => { list[idx] = { ...(list[idx] || {}), [key]: val }; });
      return { ...d, entries: list };
    });
  const updateMeta = (key, val) => setDraft((d) => ({ ...(d || {}), [key]: val }));

  const saveEdit = async () => {
    if (busy || !draft) return;
    const rid = getId(selectedReport);
    if (!rid) return notify("⚠️ Missing report ID.");

    const lines = (draft.entries || [])
      .filter((r) => r && typeof r === "object" && Object.values(r).some((v) => v !== "" && v != null))
      .map((r) => ({
        ...r,
        productionDate: isoDate(r.productionDate),
        expiryDate: isoDate(r.expiryDate),
        quantity: r.netWeight ? `${r.netWeight} KG` : r.quantity || "",
        weightKg: r.netWeight || r.weightKg || "",
      }));
    const deliveries = rebuildDeliveries(draft, lines);
    const uniq = (k) => [...new Set(deliveries.map((d) => clean(d[k])).filter(Boolean))].join(" / ");
    const next = {
      ...draft,
      reportDate: isoDate(draft.reportDate),
      entries: lines,
      deliveries,
      supplier: uniq("supplier"),
      invoiceNo: uniq("invoiceNo"),
      receivedBy: uniq("receivedBy"),
      vehicleTemp: deliveries[0]?.vehicleTemp ?? "",
    };

    try {
      setBusy(true);
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: TYPE, payload: next }),
      });
      if (!res.ok) throw new Error((await res.text().catch(() => "")) || `HTTP ${res.status}`);
      setIsEditing(false);
      setDraft(null);
      await fetchList(rid);
    } catch (e) {
      console.error(e);
      notify("❌ Save failed.\n" + (e?.message || ""));
    } finally {
      setBusy(false);
    }
  };

  /* ===== Export / Import JSON ===== */
  const handleExportJSON = () => {
    try {
      const blob = new Blob(
        [JSON.stringify({ type: TYPE, exportedAt: new Date().toISOString(), count: reportList.length, items: reportList.map((r) => r?.payload ?? r) }, null, 2)],
        { type: "application/json" }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `FTR2_Receiving_Log_ALL_${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (err) { console.error(err); notify("❌ Export failed."); }
  };

  const handleImportJSON = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setLoadingList(true);
      const json = JSON.parse(await file.text());
      const items = Array.isArray(json) ? json : Array.isArray(json?.items) ? json.items : Array.isArray(json?.data) ? json.data : [];
      if (!items.length) { notify("⚠️ No items."); return; }
      let ok = 0, fail = 0;
      for (const item of items) {
        const p = item?.payload ?? item;
        if (!p || typeof p !== "object") { fail++; continue; }
        try {
          const r = await fetch(`${API_BASE}/api/reports`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: TYPE, payload: p }) });
          if (r.ok) ok++; else fail++;
        } catch { fail++; }
      }
      notify(`✅ Imported: ${ok}${fail ? ` | ❌ Failed: ${fail}` : ""}`);
      await fetchList();
    } catch (err) { console.error(err); notify("❌ Invalid JSON."); }
    finally { setLoadingList(false); if (e?.target) e.target.value = ""; }
  };

  const treeItems = reportList
    .map((r, i) => {
      const d = getReportDate(r);
      if (!d || isNaN(d)) return null;
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      return { key: String(getId(r) ?? `${iso}-${i}`), dateISO: iso, label: dmy(iso), data: r };
    })
    .filter(Boolean);

  const pickReport = useCallback((it) => fetchFullReport(it.data), []); // eslint-disable-line react-hooks/exhaustive-deps

  /* ===== Cells ===== */
  const Tick = ({ value }) => {
    const v = toCNC(value);
    if (!v) return <span className="frv-dash">—</span>;
    return <span className={`frv-pill ${v === "C" ? "is-c" : v === "NC" ? "is-nc" : "is-other"}`}>{v}</span>;
  };

  const cellView = (c, row) => {
    const val = row?.[c.key];
    if (c.tick) return <Tick value={val} />;
    if (c.key === "productionDate" || c.key === "expiryDate") return clean(val) ? dmy(val) : <span className="frv-dash">—</span>;
    if (c.locked) return clean(val) ? <b className="frv-lot">{val}</b> : <span className="frv-dash">—</span>;
    if (c.key === "remarks") {
      return (
        <>
          {clean(val) ? val : <span className="frv-dash">—</span>}
          <RemarkPhotos row={row} size={34} style={{ justifyContent: "flex-start", marginTop: 4 }} />
        </>
      );
    }
    return clean(val) ? String(val) : <span className="frv-dash">—</span>;
  };

  const cellEdit = (c, row, idx) => {
    if (c.locked) return clean(row?.[c.key]) ? <b className="frv-lot">{row[c.key]}</b> : <span className="frv-dash">—</span>;
    if (c.tick) {
      return (
        <select className="frv-input" value={toCNC(row?.[c.key])} onChange={(e) => updateLine(idx, c.key, e.target.value)}>
          <option value="">—</option>
          <option value="C">C</option>
          <option value="NC">NC</option>
        </select>
      );
    }
    if (c.input === "date") {
      return <input className="frv-input" type="date" value={isoDate(row?.[c.key])} onChange={(e) => updateLine(idx, c.key, e.target.value)} />;
    }
    return (
      <input
        className="frv-input"
        type={c.input === "number" ? "number" : "text"}
        step={c.input === "number" ? "0.1" : undefined}
        value={row?.[c.key] ?? ""}
        onChange={(e) => updateLine(idx, c.key, e.target.value)}
        style={{ textAlign: c.align || "center" }}
      />
    );
  };

  // a plain function, not a component: a component declared in render remounts
  // on every keystroke and the input loses focus
  const deliveryField = (g, field, label, suffix) => (
    <div className="frv-dfield" key={field}>
      <span>{label}</span>
      {isEditing ? (
        <input className="frv-input" value={g[field]} onChange={(e) => updateDelivery(g, field, e.target.value)} />
      ) : (
        <b>{g[field] ? `${g[field]}${suffix || ""}` : "—"}</b>
      )}
    </div>
  );

  const hasReport = !!selectedReport && !loadingReport;

  return (
    <div className={`frv frv${railOpen ? "" : " rail-closed"}${exporting ? " is-exporting" : ""}`}>
      {/* ===== Top bar ===== */}
      <header className="frv-top">
        <div className="frv-top-title">
          <span className="frv-badge">{BRANCH}</span>
          <div>
            <h2>🚚 Receiving Log — Butchery</h2>
            <p>{reportList.length} saved report{reportList.length === 1 ? "" : "s"} · {DOC.documentNo}</p>
          </div>
        </div>
        <div className="frv-actions">
          <button type="button" className="frv-btn ghost" onClick={() => setRailOpen((o) => !o)}>
            {railOpen ? "⟨ Hide dates" : "📅 Show dates"}
          </button>
          <button type="button" className="frv-btn ghost" onClick={() => fetchList(getId(selectedReport))} disabled={loadingList}>
            {loadingList ? "⏳ Refreshing…" : "↻ Refresh"}
          </button>
          {hasReport && !isEditing && (
            <>
              <button type="button" className="frv-btn primary" onClick={startEdit} disabled={busy}>✏ Edit</button>
              <button type="button" className="frv-btn" onClick={handleExportPDF} disabled={busy || exporting}>{exporting ? "⏳ PDF…" : "⬇ PDF"}</button>
            </>
          )}
          {!isEditing && (
            <>
              <button type="button" className="frv-btn" onClick={handleExportJSON} disabled={busy || !reportList.length}>⬇ JSON</button>
              <button type="button" className="frv-btn" onClick={() => fileInputRef.current?.click()} disabled={busy}>⬆ Import</button>
            </>
          )}
          {hasReport && !isEditing && canDelete("daily") && (
            <button type="button" className="frv-btn danger" onClick={handleDelete} disabled={busy} data-delete-action="true">🗑 Delete</button>
          )}
          {isEditing && (
            <>
              <button type="button" className="frv-btn success" onClick={saveEdit} disabled={busy}>{busy ? "⏳ Saving…" : "💾 Save"}</button>
              <button type="button" className="frv-btn ghost" onClick={cancelEdit} disabled={busy}>↩ Cancel</button>
            </>
          )}
          <input ref={fileInputRef} type="file" accept="application/json" style={{ display: "none" }} onChange={handleImportJSON} />
        </div>
      </header>

      <div className="frv-grid">
        {/* ===== Dates ===== */}
        {railOpen && (
          <aside className="frv-rail">
            {fetchError && (
              <div className={`frv-alert ${fetchError.type === "network" ? "warn" : "err"}`}>
                <b>{fetchError.type === "network" ? "⚠️ Connection problem" : "⚠️ Server error"}</b>
                <div>{fetchError.message || fetchError.messageAr}</div>
                <button type="button" className="frv-btn primary" onClick={() => fetchList()}>↻ Try again</button>
              </div>
            )}
            {retryMsg && <div className="frv-alert info">{retryMsg}</div>}
            <DateTreeSidebar
              title="🗓️ Saved reports"
              items={treeItems}
              activeKey={getId(selectedReport)}
              onPick={pickReport}
              loading={loadingList}
              emptyText={fetchError ? "" : "No reports saved yet."}
              maxHeight={640}
            />
          </aside>
        )}

        {/* ===== Report ===== */}
        <main className="frv-main">
          {loadingReport ? (
            <div className="frv-empty">⏳ Loading report…</div>
          ) : !selectedReport ? (
            <div className="frv-empty">{loadingList ? "⏳ Loading reports…" : "Pick a date to open its receiving log."}</div>
          ) : (
            <div ref={reportRef} className="frv-sheet">
              {/* Document control */}
              <div className="frv-doc">
                {DOC_META.map(([k, v]) => (
                  <div key={k} className="frv-doc-cell"><span>{k}</span><b>{v}</b></div>
                ))}
              </div>

              <div className="frv-band">
                <div>AL MAWASHI BRAAI MAMZAR</div>
                <small>Receiving Log — Food Truck (FTR 2)</small>
              </div>

              {/* Day summary */}
              <div className="frv-stats">
                <div className="frv-stat is-date">
                  <span>Report date</span>
                  {isEditing ? (
                    <input className="frv-input" type="date" value={isoDate(draft?.reportDate)} onChange={(e) => updateMeta("reportDate", e.target.value)} />
                  ) : (
                    <b>{longDate(payload.reportDate)}</b>
                  )}
                </div>
                <div className="frv-stat"><span>Deliveries</span><b>{groups.length}</b></div>
                <div className="frv-stat"><span>Items</span><b>{entries.length}</b></div>
                <div className="frv-stat"><span>Net weight</span><b>{stats.kg ? `${stats.kg} kg` : "—"}</b></div>
                <div className={`frv-stat ${stats.nc ? "is-bad" : stats.checks ? "is-good" : ""}`}>
                  <span>Non-compliant</span>
                  <b>{stats.nc ? `${stats.nc} check${stats.nc === 1 ? "" : "s"} · ${stats.ncLines} item${stats.ncLines === 1 ? "" : "s"}` : stats.checks ? "None ✓" : "—"}</b>
                </div>
              </div>

              <div className="frv-legend">
                <span className="frv-pill is-c">C</span> Compliant
                <span className="frv-pill is-nc">NC</span> Non-compliant
              </div>

              {/* Deliveries */}
              {groups.length === 0 && <div className="frv-empty small">This report has no lines.</div>}
              {groups.map((g, gi) => (
                // keyed by position: editing the supplier changes g.key, and a
                // changing key would remount the card under the typing cursor
                <section key={gi} className="frv-delivery">
                  <div className="frv-dhead">
                    <div className="frv-dtitle">
                      <span className="frv-dnum">{gi + 1}</span>
                      <div>
                        <small>Supplier</small>
                        {isEditing ? (
                          <input className="frv-input" value={g.supplier} onChange={(e) => updateDelivery(g, "supplier", e.target.value)} />
                        ) : (
                          <h3>{g.supplier || "—"}</h3>
                        )}
                      </div>
                    </div>
                    <div className="frv-dfields">
                      {deliveryField(g, "invoiceNo", "Invoice no.")}
                      {deliveryField(g, "vehicleTemp", "Vehicle °C", " °C")}
                      {deliveryField(g, "dmApprovalNo", "DM approval (vehicle)")}
                      {deliveryField(g, "receivedBy", "Received by")}
                      {g.images.length > 0 && (
                        <button type="button" className="frv-photos" onClick={() => openImage(g.images[0], g.images)}>
                          <img src={g.images[0]} alt="" />
                          <span>📷 {g.images.length} photo{g.images.length === 1 ? "" : "s"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="frv-tablewrap">
                    <table className="frv-table" style={{ minWidth: tableWidth }}>
                      <colgroup>
                        <col style={{ width: 40 }} />
                        {shownCols.map((c) => <col key={c.key} style={{ width: c.w }} />)}
                      </colgroup>
                      <thead>
                        <tr>
                          <th>#</th>
                          {shownCols.map((c) => (
                            <th key={c.key} title={c.hint || c.label} className={c.tick ? "is-tick" : ""}>
                              {c.label}{c.locked ? " 🔒" : ""}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {g.lines.map(({ idx, row }, li) => {
                          const lineNc = TICK_COLS.some((c) => toCNC(row?.[c.key]) === "NC");
                          return (
                            <tr key={idx} className={lineNc ? "is-nc" : ""}>
                              <td className="frv-num">{li + 1}</td>
                              {shownCols.map((c) => (
                                <td key={c.key} className={`${c.cls ? `is-${c.cls}` : ""}${c.align === "left" ? " is-left" : ""}`}>
                                  {isEditing ? cellEdit(c, row, idx) : cellView(c, row)}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}

              {/* Signatures */}
              <div className="frv-sign">
                {[["checkedBy", "Checked by"], ["verifiedBy", "Verified by"]].map(([k, label]) => (
                  <div key={k} className="frv-sign-cell">
                    <span>{label}</span>
                    {isEditing ? (
                      <input className="frv-input" value={draft?.[k] ?? ""} onChange={(e) => updateMeta(k, e.target.value)} />
                    ) : (
                      <SignatureName name={payload[k]} underline={false} inline />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {lightbox}
    </div>
  );
}
