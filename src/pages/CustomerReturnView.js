// src/pages/CustomerReturnView.js
import React, { useEffect, useMemo, useRef, useState } from "react";
import API_BASE from "../config/api";
import { normalizeCode, useProductCatalog } from "./monitor/branches/_shared/ProductPicker";
import { mergeCustomerOptions } from "./shared/customerReturnsCustomers";
import { uploadImage } from "../utils/imageUpload";
import { getRefNo } from "../utils/reportRef";
import { DEFAULT_ORIGIN, OriginSelect, buildOriginOptions } from "./shared/customerReturnsOrigins";

/* Left date-tree panel: remember whether the user folded it away (UI preference only). */
const TREE_HIDDEN_KEY = "customerReturnView.treeHidden";

/* ========== Fetch (type=returns_customers) ========== */
async function fetchReports() {
  const res = await fetch(API_BASE + "/api/reports?type=returns_customers", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch");
  const json = await res.json();
  return Array.isArray(json) ? json : (json && json.data ? json.data : []);
}

/* ========== Update via PUT (type=returns_customers) ========== */
async function saveReportToServer(reportDate, items) {
  const payload = {
    reporter: "anonymous",
    type: "returns_customers",
    payload: { reportDate, items, _clientSavedAt: Date.now() },
  };

  const attempts = [
    { url: `${API_BASE}/api/reports`, method: "PUT", body: JSON.stringify(payload) },
    {
      url: `${API_BASE}/api/reports/returns_customers?reportDate=${encodeURIComponent(reportDate)}`,
      method: "PUT",
      body: JSON.stringify({ items, _clientSavedAt: payload.payload._clientSavedAt }),
    },
  ];

  let lastErr = null;
  for (const a of attempts) {
    try {
      const res = await fetch(a.url, {
        method: a.method,
        headers: { "Content-Type": "application/json" },
        body: a.body,
      });
      if (res.ok) {
        try {
          return await res.json();
        } catch {
          return { ok: true };
        }
      }
      lastErr = new Error(`${a.method} ${a.url} -> ${res.status} ${await res.text().catch(() => "")}`);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("Save failed");
}

/* ========== One day = every record saved for that date ==========
   The entry page POSTs a new record on every save, so one date can hold
   several records (a morning batch and an afternoon batch, or a late entry
   for an old date). This page used to keep ONE of them per date — the
   oldest, as it happened — so a later batch vanished here while the browse
   page showed it. Now a day lists every record's lines together; each line
   remembers its record (`_rid`) and an edit is written back to that record
   only (PUT /api/reports/:id), never over the whole date. */
function toTs(x) {
  if (!x) return null;
  if (typeof x === "number") return x;
  if (typeof x === "string" && /^[a-f0-9]{24}$/i.test(x)) {
    return parseInt(x.slice(0, 8), 16) * 1000;
  }
  const n = Date.parse(x);
  return Number.isFinite(n) ? n : null;
}
const createdTs = (rec) =>
  toTs(rec?.created_at) || toTs(rec?.createdAt) || toTs(rec?._id) || toTs(rec?.payload?._clientSavedAt) || 0;
const stripLine = (it) => {
  const { _rid, _ref, ...rest } = it || {};
  return rest;
};

function normalize(raw) {
  if (!Array.isArray(raw)) return [];
  const byDate = new Map();
  raw.forEach((rec, idx) => {
    const payload = rec?.payload || rec || {};
    const reportDate = payload.reportDate || rec?.reportDate || "";
    if (!reportDate) return;
    const items = Array.isArray(payload.items) ? payload.items : [];
    const entry = {
      id: rec?.id ?? null,
      payload,
      refNo: getRefNo(rec, "returns_customers") || "",
      ts: createdTs(rec),
      order: idx,
      items: items.map(stripLine),
    };
    if (!byDate.has(reportDate)) byDate.set(reportDate, []);
    byDate.get(reportDate).push(entry);
  });
  return Array.from(byDate, ([reportDate, records]) => {
    records.sort((a, b) => a.ts - b.ts || (Number(a.id) || 0) - (Number(b.id) || 0) || b.order - a.order);
    return {
      reportDate,
      records,
      items: records.flatMap((r) => r.items.map((it) => ({ ...it, _rid: r.id, _ref: r.refNo }))),
    };
  }).sort((a, b) => (b.reportDate || "").localeCompare(a.reportDate || ""));
}

/** Write a day's lines back: each record gets its own lines; new lines go to
 *  the newest record. Only records whose lines changed are written. */
async function persistDay(report, newItems) {
  const recs = report?.records || [];
  if (!recs.length || recs.some((r) => r.id == null)) {
    // no record ids (very old server) — the old date-wide save
    return saveReportToServer(report.reportDate, newItems.map(stripLine));
  }
  const newest = recs[recs.length - 1].id;
  for (const rec of recs) {
    const mine = newItems.filter((it) => (it._rid ?? newest) === rec.id).map(stripLine);
    if (JSON.stringify(mine) === JSON.stringify(rec.items)) continue;
    const res = await fetch(`${API_BASE}/api/reports/${rec.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "returns_customers",
        payload: { ...rec.payload, reportDate: report.reportDate, items: mine, _clientSavedAt: Date.now() },
      }),
    });
    if (!res.ok) throw new Error(`PUT /api/reports/${rec.id} -> ${res.status}`);
  }
  return { ok: true };
}

const lineText = (it) =>
  [it.itemCode, it.productName, it.origin, it.customerName, it.carNumber, it.driverName, it.remarks,
   it.action === "Other..." ? it.customAction : it.action, it.expiry, it.qtyType, it.customQtyType, it._ref]
    .map((v) => String(v ?? "").toLowerCase()).join(" | ");

/* ========== The day a line became a destruction ==========
   A return is written on the day the product came back; what happens to it
   is often decided days later, by editing this very page. Odoo posts the
   condemnation voucher on the day of the DECISION, so a report keeping only
   its own date makes the same event look like two failures in the disposal
   reconciliation: destroyed in Odoo and not by us on one day, and the
   reverse on another.

   So the day of the decision is stamped on the line itself. The change log
   records it too, but a stamp on the row survives without it and is what
   `/disposal-log/compare` reads first. */
const DISPOSAL_ACTION_RE = /(condemn|destro|dispos|discard|إعدام|اعدام|إتلاف|اتلاف|تخلص|إدانة|ادانة)/i;
const isDisposalText = (txt) => DISPOSAL_ACTION_RE.test(String(txt || ""));

/** Today in Dubai — the business day, not the browser's UTC day. */
function businessToday() {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** Stamp (or clear) the disposal date after an action change. */
function stampActionDate(row, changed) {
  if (!changed) return row;
  if (isDisposalText(row?.action === "Other..." ? row?.customAction : row?.action)) {
    row.actionDate = businessToday();
  } else {
    delete row.actionDate;
  }
  return row;
}

/* ========== Action-change log (type=returns_customers_changes) ========== */
async function appendActionChange(reportDate, changeItem) {
  let existing = [];
  try {
    // Targeted read: the server matches the business date, so only this day's
    // change log arrives instead of every change ever recorded.
    const res = await fetch(
      `${API_BASE}/api/reports?type=returns_customers_changes&reportDate=${encodeURIComponent(reportDate)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const json = await res.json();
      const arr = Array.isArray(json) ? json : json?.data || [];
      const sameDay = arr.filter((r) => (r?.payload?.reportDate || r?.reportDate) === reportDate);
      if (sameDay.length) {
        sameDay.sort((a, b) =>
          (toTs(b?.updatedAt) || toTs(b?._id) || 0) - (toTs(a?.updatedAt) || toTs(a?._id) || 0)
        );
        const latest = sameDay[0];
        existing = Array.isArray(latest?.payload?.items) ? latest.payload.items : [];
      }
    }
  } catch {}
  const merged = [...existing, changeItem];
  const upsertPayload = {
    reporter: "anonymous",
    type: "returns_customers_changes",
    payload: { reportDate, items: merged, _clientSavedAt: Date.now() },
  };
  await fetch(`${API_BASE}/api/reports`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(upsertPayload),
  });
}

/* ========= Images manager modal (per-row) with compression ========= */
const MAX_IMAGES_PER_PRODUCT = 5;

/* Images go to Cloudinary and the row keeps only the URL — resize to 1280px at
   quality 80 happens server-side in POST /api/images. Storing the file itself
   in the payload made every read of this report type carry all of it. */

function ImageManagerModal({ open, row, onClose, onAddImages, onRemoveImage, remaining }) {
  const [previewSrc, setPreviewSrc] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) setPreviewSrc("");
    const onEsc = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [open, onClose]);

  if (!open) return null;

  const handlePick = () => inputRef.current?.click();
  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const allowed = files.slice(0, remaining);
    const urls = [];
    for (const f of allowed) {
      try {
        urls.push(await uploadImage(f, "returns_customers"));
      } catch (err) {
        console.error("Upload failed", err);
        alert(`❌ فشل رفع الصورة ${f.name}: ${err?.message || err}`);
      }
    }
    if (urls.length) onAddImages(urls);
    e.target.value = "";
  };

  return (
    <div style={galleryBack} onClick={onClose}>
      <div style={galleryCard} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div style={{ fontWeight: 900, fontSize: "1.05rem", color: "#0f172a" }}>
            Product Images {row?.productName ? `- ${row.productName}` : ""}
          </div>
          <button onClick={onClose} style={galleryClose}>X</button>
        </div>

        {previewSrc && (
          <div style={{ marginTop: 10, marginBottom: 8 }}>
            <img src={previewSrc} alt="preview" style={thumbBig} />
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10, marginBottom: 8 }}>
          <button onClick={handlePick} style={btnBlue} disabled={remaining === 0}>
            Upload images ({remaining} left)
          </button>
          <input ref={inputRef} type="file" accept="image/*" multiple onChange={handleFiles} style={{ display: "none" }} />
          <div style={{ fontSize: 13, color: "#334155" }}>Max {MAX_IMAGES_PER_PRODUCT} images per product. (auto-compressed)</div>
        </div>

        <div style={thumbsWrap}>
          {(row?.images || []).length === 0 ? (
            <div style={{ color: "#64748b" }}>No images yet.</div>
          ) : (
            row.images.map((src, i) => (
              <div key={i} style={thumbTile} title={`Image ${i + 1}`}>
                <img src={src} alt={`img-${i}`} style={thumbImg} onClick={() => setPreviewSrc(src)} />
                <button title="Remove" onClick={() => onRemoveImage(i)} style={thumbRemove}>X</button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ========== Page ========== */
export default function CustomerReturnView() {
  const [reports, setReports] = useState([]);
  const { allItems: productCatalog } = useProductCatalog();

  // Date filters
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  // Selected date
  const [selectedDate, setSelectedDate] = useState("");

  // Search (this day's lines; the tree keeps only days that match)
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  // Tree open states
  const [openYears, setOpenYears] = useState({});
  const [openMonths, setOpenMonths] = useState({});
  const [treeHidden, setTreeHidden] = useState(() => {
    try { return localStorage.getItem(TREE_HIDDEN_KEY) === "1"; } catch { return false; }
  });

  // Status messages
  const [serverErr, setServerErr] = useState("");
  const [loadingServer, setLoadingServer] = useState(false);
  const [opMsg, setOpMsg] = useState("");

  // JSON import
  const importInputRef = useRef(null);

  // Row add/edit
  const [editRowIdx, setEditRowIdx] = useState(null);
  const [editRowData, setEditRowData] = useState(null);
  const [addingRow, setAddingRow] = useState(false);

  // Images modal state
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageRowIndex, setImageRowIndex] = useState(-1);

  async function reloadFromServer() {
    setServerErr("");
    setLoadingServer(true);
    try {
      const raw = await fetchReports();
      const normalized = normalize(raw).sort((a, b) =>
        (b.reportDate || "").localeCompare(a.reportDate || "")
      );

      setReports(normalized);
      if (!selectedDate && normalized.length) setSelectedDate(normalized[0].reportDate);
    } catch (e) {
      setServerErr("Failed to fetch from server. (Server may be waking up).");
      console.error(e);
    } finally {
      setLoadingServer(false);
    }
  }

  useEffect(() => {
    reloadFromServer();
  }, []);

  const parts = (dateStr) => {
    if (!dateStr || dateStr.length < 10) return { y: "", m: "", d: "" };
    return { y: dateStr.slice(0, 4), m: dateStr.slice(5, 7), d: dateStr.slice(8, 10) };
  };
  const monthKey = (dateStr) => {
    const p = parts(dateStr);
    const y = p.y, m = p.m;
    return y && m ? y + "-" + m : "";
  };
  const yearKey = (dateStr) => parts(dateStr).y || "";

  // Filter by date range
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const d = r.reportDate || "";
      if (filterFrom && d < filterFrom) return false;
      if (filterTo && d > filterTo) return false;
      if (q && !(r.items || []).some((it) => lineText(it).includes(q)) && !d.includes(q)) return false;
      return true;
    });
  }, [reports, filterFrom, filterTo, q]);

  /* saved batches per day (a dot on days that were saved more than once) */
  const batchesOf = useMemo(() => {
    const m = {};
    filteredReports.forEach((r) => { m[r.reportDate] = (r.records || []).length || 1; });
    return m;
  }, [filteredReports]);

  /* the selected day's year and month always stand open */
  useEffect(() => {
    if (!selectedDate) return;
    const y = selectedDate.slice(0, 4);
    const ym = selectedDate.slice(0, 7);
    setOpenYears((p) => (p[y] ? p : { ...p, [y]: true }));
    setOpenMonths((p) => (p[ym] ? p : { ...p, [ym]: true }));
  }, [selectedDate]);

  /* matches per day (for the tree badges while searching) */
  const matchCount = useMemo(() => {
    const m = {};
    filteredReports.forEach((r) => {
      m[r.reportDate] = q ? (r.items || []).filter((it) => lineText(it).includes(q)).length : (r.items || []).length;
    });
    return m;
  }, [filteredReports, q]);

  // Keep selected date valid
  useEffect(() => {
    if (!filteredReports.length) {
      setSelectedDate("");
      return;
    }
    const stillExists = filteredReports.some((r) => r.reportDate === selectedDate);
    if (!stillExists) setSelectedDate(filteredReports[0].reportDate);
  }, [filteredReports, selectedDate]);

  // Selected report
  const selectedReportIndex = useMemo(
    () => filteredReports.findIndex((r) => r.reportDate === selectedDate),
    [filteredReports, selectedDate]
  );
  const selectedReport =
    selectedReportIndex >= 0 ? filteredReports[selectedReportIndex] : null;

  const visibleRows = useMemo(() => {
    const items = selectedReport?.items || [];
    let prevRid;
    return items
      .map((row, i) => {
        const first = row._rid !== prevRid;
        prevRid = row._rid;
        return { row, i, first };
      })
      .filter(({ row }) => !q || lineText(row).includes(q));
  }, [selectedReport, q]);

  const originOptions = useMemo(() => buildOriginOptions(reports.flatMap((r) => r.items || [])), [reports]);

  const customerOptions = useMemo(() => {
    const names = reports.flatMap((rep) =>
      (rep.items || []).map((item) => item?.customerName || "")
    );
    return mergeCustomerOptions(names);
  }, [reports]);

  // KPIs
  const kpi = useMemo(() => {
    let totalItems = 0;
    let totalQty = 0;
    const byAction = {};
    filteredReports.forEach((rep) => {
      totalItems += (rep.items || []).length;
      (rep.items || []).forEach((it) => {
        totalQty += Number(it.quantity || 0);
        const action = it.action === "Other..." ? it.customAction : it.action;
        if (action) byAction[action] = (byAction[action] || 0) + 1;
      });
    });
    return {
      totalReports: filteredReports.length,
      totalItems,
      totalQty,
      byAction,
    };
  }, [filteredReports]);

  const today = new Date().toISOString().slice(0, 10);
  const newReportsCount = filteredReports.filter((r) => r.reportDate === today).length;
  const showAlert = kpi.totalQty > 50 || filteredReports.length > 50;
  const alertMsg =
    kpi.totalQty > 50
      ? "The total quantity of returns is very high!"
      : filteredReports.length > 50
      ? "A large number of return reports in this period!"
      : "";

  // Hierarchical year -> month -> day
  const hierarchy = useMemo(() => {
    const years = new Map();
    filteredReports.forEach((rep) => {
      const y = yearKey(rep.reportDate);
      const mk = monthKey(rep.reportDate);
      const m = mk.slice(5, 7);
      if (!y || !m) return;
      if (!years.has(y)) years.set(y, new Map());
      const months = years.get(y);
      if (!months.has(m)) months.set(m, []);
      months.get(m).push(rep.reportDate);
    });
    years.forEach((months) => {
      months.forEach((days, m) => {
        days.sort((a, b) => b.localeCompare(a));
        months.set(m, days);
      });
    });
    const sortedYears = Array.from(years.keys()).sort((a, b) => b.localeCompare(a));
    return sortedYears.map((y) => {
      const months = years.get(y);
      const sortedMonths = Array.from(months.keys()).sort((a, b) => b.localeCompare(a));
      return { year: y, months: sortedMonths.map((m) => ({ month: m, days: months.get(m) })) };
    });
  }, [filteredReports]);

  /* ========== Date tree folding ========== */
  useEffect(() => {
    try { localStorage.setItem(TREE_HIDDEN_KEY, treeHidden ? "1" : "0"); } catch {}
  }, [treeHidden]);

  const allTreeOpen = useMemo(() => {
    if (!hierarchy.length) return false;
    return hierarchy.every((y) =>
      openYears[y.year] && y.months.every((m) => openMonths[y.year + "-" + m.month]));
  }, [hierarchy, openYears, openMonths]);

  const collapseTreeNodes = () => { setOpenYears({}); setOpenMonths({}); };

  const expandTreeNodes = () => {
    const ys = {}, ms = {};
    hierarchy.forEach((y) => {
      ys[y.year] = true;
      y.months.forEach((m) => { ms[y.year + "-" + m.month] = true; });
    });
    setOpenYears(ys);
    setOpenMonths(ms);
  };

  /* ========== Row add/edit/delete logic ========== */
  const blankRow = {
    itemCode: "",
    productName: "",
    origin: DEFAULT_ORIGIN,
    customerName: "",
    carNumber: "",
    driverName: "",
    quantity: "",
    qtyType: "",
    customQtyType: "",
    expiry: "",
    remarks: "",
    action: "Use in production",
    customAction: "",
    images: [],
  };

  const ACTIONS = [
    "Use in production",
    "Condemnation",
    "Use in kitchen",
    "Send to market",
    "Separated expired shelf",
    "Other...",
  ];

  const handleEditItemCodeChange = (value) => {
    const code = String(value || "");
    const hit = productCatalog.find((item) => normalizeCode(item.item_code) === normalizeCode(code));
    setEditRowData((row) => ({
      ...row,
      itemCode: code,
      productName: hit ? hit.description : row.productName,
    }));
  };

  const handleEditProductNameChange = (value) => {
    const name = String(value || "");
    const hit = productCatalog.find((item) => normalizeCode(item.description) === normalizeCode(name));
    setEditRowData((row) => ({
      ...row,
      productName: name,
      itemCode: hit ? hit.item_code : row.itemCode,
    }));
  };

  const startAddRow = () => {
    if (!selectedReport) return;
    setAddingRow(true);
    setEditRowIdx((selectedReport.items || []).length);
    setEditRowData({ ...blankRow });
  };

  const startEditRow = (i) => {
    if (!selectedReport) return;
    const row = selectedReport.items[i];
    setAddingRow(false);
    setEditRowIdx(i);
    setEditRowData({
      itemCode: row.itemCode || "",
      productName: row.productName || "",
      origin: row.origin || "",
      customerName: row.customerName || "",
      carNumber: row.carNumber || "",
      driverName: row.driverName || "",
      quantity: row.quantity ?? "",
      qtyType: row.qtyType || "",
      customQtyType: row.customQtyType || "",
      expiry: row.expiry || "",
      remarks: row.remarks || "",
      action: row.action || "",
      customAction: row.customAction || "",
      images: Array.isArray(row.images) ? row.images : [],
    });
  };

  const cancelEditRow = () => {
    setAddingRow(false);
    setEditRowIdx(null);
    setEditRowData(null);
  };

  const prepareRowForSave = (row, existingImages = []) => {
    const qtyNum = Number(row.quantity);
    return {
      itemCode: (row.itemCode || "").trim(),
      productName: (row.productName || "").trim(),
      origin: (row.origin || "").trim(),
      customerName: (row.customerName || "").trim(),
      carNumber: (row.carNumber || "").trim(),
      driverName: (row.driverName || "").trim(),
      quantity: Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 0,
      qtyType: (row.customQtyType || "").trim() ? "Other" : (row.qtyType || "").trim(),
      customQtyType: (row.customQtyType || "").trim(),
      expiry: (row.expiry || "").trim(),
      remarks: (row.remarks || "").trim(),
      action: row.action || "",
      customAction: row.action === "Other..." ? (row.customAction || "").trim() : "",
      images: Array.isArray(row.images) ? row.images : existingImages,
      // The day this line became a destruction — see `stampActionDate`. This
      // shape is a whitelist, so it has to be listed or the next edit of the
      // row drops the date with it.
      ...(row.actionDate ? { actionDate: String(row.actionDate).slice(0, 10) } : {}),
    };
  };

  const saveRow = async () => {
    if (!selectedReport || editRowIdx === null || !editRowData) return;

    if (!editRowData.productName?.trim()) {
      setOpMsg("Enter product name.");
      setTimeout(() => setOpMsg(""), 3000);
      return;
    }
    const qtyNum = Number(editRowData.quantity);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      setOpMsg("Enter a valid quantity (> 0).");
      setTimeout(() => setOpMsg(""), 3000);
      return;
    }
    if (!editRowData.customerName?.trim()) {
      setOpMsg("Enter customer name.");
      setTimeout(() => setOpMsg(""), 3500);
      return;
    }
    if (!String(editRowData.remarks || "").trim()) {
      setOpMsg("Enter the reference (Odoo voucher no.).");
      setTimeout(() => setOpMsg(""), 3500);
      return;
    }

    const currentItems = selectedReport.items || [];
    const existingImages = !addingRow && currentItems[editRowIdx] ? (currentItems[editRowIdx].images || []) : [];
    const prepared = prepareRowForSave(editRowData, existingImages);
    if (!addingRow && currentItems[editRowIdx]) prepared._rid = currentItems[editRowIdx]._rid;

    try {
      setOpMsg("Saving to server...");

      // Action-change log if changed
      let changedAction = false;
      let prevTxt = "";
      if (!addingRow && currentItems[editRowIdx]) {
        prevTxt = (currentItems[editRowIdx].action === "Other..." ? currentItems[editRowIdx].customAction : currentItems[editRowIdx].action) || "";
        const nextTxt = (prepared.action === "Other..." ? prepared.customAction : prepared.action) || "";
        changedAction = prevTxt && prevTxt !== nextTxt;
      }

      stampActionDate(prepared, changedAction);

      let newItems;
      if (addingRow) newItems = [...currentItems, prepared];
      else newItems = currentItems.map((r, i) => (i === editRowIdx ? prepared : r));

      await persistDay(selectedReport, newItems);

      if (changedAction) {
        const changeItem = {
          key: itemKey(prepared),
          from: prevTxt,
          to: (prepared.action === "Other..." ? prepared.customAction : prepared.action) || "",
          at: new Date().toISOString(),
        };
        await appendActionChange(selectedReport.reportDate, changeItem);
      }

      await reloadFromServer();
      cancelEditRow();
      setOpMsg("Saved.");
    } catch (e) {
      console.error(e);
      setOpMsg("Failed to save.");
    } finally {
      setTimeout(() => setOpMsg(""), 3000);
    }
  };

  const deleteRow = async (i) => {
    if (!selectedReport) return;
    const sure = window.confirm("Are you sure you want to delete this row?");
    if (!sure) return;

    try {
      setOpMsg("Deleting row...");
      const currentItems = selectedReport.items || [];
      const newItems = currentItems.filter((_, idx) => idx !== i);
      await persistDay(selectedReport, newItems);
      await reloadFromServer();
      if (editRowIdx === i) cancelEditRow();
      setOpMsg("Row deleted.");
    } catch (e) {
      console.error(e);
      setOpMsg("Failed to delete row.");
    } finally {
      setTimeout(() => setOpMsg(""), 3000);
    }
  };

  /* ======= Images actions (persist directly) ======= */
  const openImagesFor = (i) => { setImageRowIndex(i); setImageModalOpen(true); };
  const closeImages = () => setImageModalOpen(false);

  const addImagesToRow = async (b64s) => {
    if (!selectedReport || imageRowIndex < 0) return;
    try {
      const items = selectedReport.items || [];
      const row = items[imageRowIndex] || {};
      const cur = Array.isArray(row.images) ? row.images : [];
      const merged = [...cur, ...b64s].slice(0, MAX_IMAGES_PER_PRODUCT);
      const newItems = items.map((r, i) => (i === imageRowIndex ? { ...r, images: merged } : r));
      setOpMsg("Updating images...");
      await persistDay(selectedReport, newItems);
      await reloadFromServer();
      setOpMsg("Images updated.");
    } catch (e) {
      console.error(e);
      setOpMsg("Failed to update images.");
    } finally {
      setTimeout(() => setOpMsg(""), 3000);
    }
  };

  const removeImageFromRow = async (imgIndex) => {
    if (!selectedReport || imageRowIndex < 0) return;
    try {
      const items = selectedReport.items || [];
      const row = items[imageRowIndex] || {};
      const cur = Array.isArray(row.images) ? [...row.images] : [];
      cur.splice(imgIndex, 1);
      const newItems = items.map((r, i) => (i === imageRowIndex ? { ...r, images: cur } : r));
      setOpMsg("Removing image...");
      await persistDay(selectedReport, newItems);
      await reloadFromServer();
      setOpMsg("Image removed.");
    } catch (e) {
      console.error(e);
      setOpMsg("Failed to remove image.");
    } finally {
      setTimeout(() => setOpMsg(""), 3000);
    }
  };

  /* ========== Delete selected day report from server ========== */
  const handleDeleteDay = async () => {
    if (!selectedReport) return;
    const d = selectedReport.reportDate;
    const sure = window.confirm(`Are you sure you want to permanently delete the report for ${d}?`);
    if (!sure) return;

    try {
      setOpMsg("Deleting report from server...");
      const res = await fetch(
        `${API_BASE}/api/reports?type=returns_customers&reportDate=${encodeURIComponent(d)}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(json?.error || res.statusText);
      }
      if (json?.deleted === 0) {
        setOpMsg("Nothing to delete (it may already be deleted).");
      } else {
        await reloadFromServer();
        setSelectedDate("");
        setOpMsg("Deleted this day report from server.");
      }
    } catch (e) {
      console.error(e);
      setOpMsg("Failed to delete report.");
    } finally {
      setTimeout(() => setOpMsg(""), 3000);
    }
  };

  /* ========== Export/Import JSON & PDF ========== */
  async function ensureJsPDF() {
    if (window.jspdf && window.jspdf.jsPDF) return window.jspdf.jsPDF;
    await new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Failed to load jsPDF"));
      document.head.appendChild(s);
    });
    return window.jspdf.jsPDF;
  }

  const handleExportPDF = async () => {
    if (!selectedReport) return;
    try {
      setOpMsg("Creating PDF...");
      const JsPDF = await ensureJsPDF();
      const doc = new JsPDF({ unit: "pt", format: "a4" });

      const marginX = 40;
      let y = 50;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text("Customer Returns Report", marginX, y);
      y += 18;
      doc.setFontSize(12);
      doc.setFont("helvetica", "normal");
      doc.text(`Date: ${selectedReport.reportDate}`, marginX, y);
      y += 20;

      const headers = [
        "SL",
        "CODE",
        "PRODUCT",
        "ORIGIN",
        "CUSTOMER",
        "CAR NO.",
        "DRIVER",
        "QTY",
        "QTY TYPE",
        "EXPIRY",
        "REFERENCE",
        "ACTION",
      ];
      const colWidths = [18, 34, 62, 34, 58, 42, 50, 26, 38, 42, 65, 46];
      const tableX = marginX;
      const rowH = 18;

      doc.setFillColor(219, 234, 254);
      doc.rect(tableX, y, colWidths.reduce((a, b) => a + b, 0), rowH, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);

      let x = tableX + 4;
      headers.forEach((h, idx) => {
        doc.text(h, x, y + 12);
        x += colWidths[idx];
      });
      y += rowH;

      doc.setFont("helvetica", "normal");

      const rows = selectedReport.items || [];
      rows.forEach((row, i) => {
        if (y > 780) {
          doc.addPage();
          y = 50;
        }
        const vals = [
          String(i + 1),
          row.itemCode || "",
          row.productName || "",
          row.origin || "",
          row.customerName || "",
          row.carNumber || "",
          row.driverName || "",
          String(row.quantity ?? ""),
          row.qtyType === "Other" ? row.customQtyType || "" : row.qtyType || "",
          row.expiry || "",
          row.remarks || "",
          row.action === "Other..." ? row.customAction || "" : row.action || "",
        ];
        doc.setDrawColor(182, 200, 227);
        doc.rect(tableX, y - 0.5, colWidths.reduce((a, b) => a + b, 0), rowH, "S");

        let xx = tableX + 4;
        vals.forEach((v, idx) => {
          const maxW = colWidths[idx] - 8;
          const text = doc.splitTextToSize(String(v), maxW);
          doc.text(text, xx, y + 12);
          xx += colWidths[idx];
        });
        y += rowH;
      });

      const fileName = `customer_returns_${selectedReport.reportDate}.pdf`;
      doc.save(fileName);
      setOpMsg("PDF created.");
    } catch (e) {
      console.error(e);
      setOpMsg("Failed to create PDF (check connection).");
    } finally {
      setTimeout(() => setOpMsg(""), 3000);
    }
  };

  const handleExportJSON = () => {
    try {
      const blob = new Blob([JSON.stringify(reports.map((r) => ({ reportDate: r.reportDate, items: (r.items || []).map(stripLine) })), null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "customer_returns_all.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setOpMsg("JSON exported.");
    } catch (e) {
      console.error(e);
      setOpMsg("Failed to export JSON.");
    } finally {
      setTimeout(() => setOpMsg(""), 3000);
    }
  };

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const arr = JSON.parse(reader.result);
        if (!Array.isArray(arr)) throw new Error("Invalid JSON");
        // Save each day to server
        for (const r of arr) {
          const d = r?.reportDate;
          const items = Array.isArray(r?.items) ? r.items : [];
          if (!d) continue;
          await saveReportToServer(d, items);
        }
        await reloadFromServer();
        setOpMsg("Imported and saved to server.");
      } catch (err) {
        console.error(err);
        setOpMsg("Failed to import JSON.");
      } finally {
        e.target.value = "";
        setTimeout(() => setOpMsg(""), 3000);
      }
    };
    reader.onerror = () => {
      setOpMsg("Failed to read file.");
      e.target.value = "";
      setTimeout(() => setOpMsg(""), 3000);
    };
    reader.readAsText(file);
  };

  // itemKey
  function itemKey(row) {
    return [
      (row?.itemCode || "").trim().toLowerCase(),
      (row?.productName || "").trim().toLowerCase(),
      (row?.origin || "").trim().toLowerCase(),
      (row?.customerName || "").trim().toLowerCase(),
      (row?.expiry || "").trim().toLowerCase(),
    ].join("|");
  }

  // Column width helpers for clearer layout
  const col = {
    sl: { width: 56, minWidth: 56, textAlign: "center" },
    itemCode: { width: 100, minWidth: 100, textAlign: "center" },
    product: { width: 180, minWidth: 180 },
    origin: { width: 110, minWidth: 110 },
    customer: { width: 160, minWidth: 160 },
    car: { width: 110, minWidth: 110, textAlign: "center" },
    driver: { width: 140, minWidth: 140 },
    qty: { width: 80, minWidth: 80, textAlign: "center" },
    qtyType: { width: 110, minWidth: 110 },
    expiry: { width: 110, minWidth: 110, textAlign: "center" },
    remarks: { width: 200, minWidth: 200 },
    action: { width: 150, minWidth: 150 },
    images: { width: 110, minWidth: 110, textAlign: "center" },
    ops: { width: 86, minWidth: 86, textAlign: "center" },
  };

  return (
    <div style={{ fontFamily: "Cairo, sans-serif", direction: "ltr", padding: 16 }}>
      <datalist id="customer-return-view-customer-list">
        {customerOptions.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <datalist id="customer-return-view-product-list">
        {productCatalog.map((item) => (
          <option
            key={`${item.item_code || ""}-${item.description}`}
            value={item.description}
            label={item.item_code || ""}
          />
        ))}
      </datalist>

      <div style={pageHead}>
        <div>
          <div style={{ fontWeight: 900, fontSize: "1.25rem", color: "#0f172a" }}>Customer Returns</div>
          <div style={{ fontSize: 12, color: "#64748b", fontWeight: 700 }}>
            {kpi.totalReports} day(s) · {kpi.totalItems} line(s) · total qty {kpi.totalQty}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={handleExportJSON} style={btnGray}>Export JSON (all)</button>
          <button onClick={() => importInputRef.current?.click()} style={btnGray}>Import JSON (save to server)</button>
          <button onClick={handleExportPDF} style={btnBlue}>Export PDF (selected day)</button>
        </div>
        <input type="file" accept="application/json" ref={importInputRef} style={{ display: "none" }} onChange={handleImportJSON} />
      </div>

      <div style={filterBar}>
        <div style={searchWrap}>
          <span style={{ color: "#64748b" }}>🔎</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search code, product, customer, car, driver, reference, action…"
            style={searchInp}
          />
          {query && <button type="button" style={treeToolBtn} onClick={() => setQuery("")}>Clear</button>}
        </div>
        <label style={filterLbl}>From <input type="date" value={filterFrom} onChange={(e)=>setFilterFrom(e.target.value)} style={dateInp}/></label>
        <label style={filterLbl}>To <input type="date" value={filterTo} onChange={(e)=>setFilterTo(e.target.value)} style={dateInp}/></label>
        {(filterFrom || filterTo) && <button type="button" style={treeToolBtn} onClick={() => { setFilterFrom(""); setFilterTo(""); }}>Clear dates</button>}
        <div style={{ marginInlineStart: "auto", fontSize: 13, color: "#334155" }}>
          {loadingServer ? "Loading..." : serverErr ? serverErr : opMsg}
        </div>
      </div>

      {/* Year -> Month -> Day tree */}
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        {treeHidden ? (
          <div style={treeRail} title="Show the date tree" onClick={() => setTreeHidden(false)}>
            <span style={{ fontWeight: 900, color: "#0369a1" }}>&gt;</span>
            <span style={treeRailLabel}>📅 Date tree</span>
          </div>
        ) : (
        <div style={treePanel}>
          <div style={treeToolbar}>
            <span style={{ fontWeight: 900, color: "#0f172a", fontSize: 13 }}>
              📅 Date tree <span style={{ color: "#64748b", fontWeight: 700 }}>({filteredReports.length})</span>
            </span>
            <span style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                style={treeToolBtn}
                disabled={!filteredReports.length}
                title="Open the newest day"
                onClick={() => filteredReports[0] && setSelectedDate(filteredReports[0].reportDate)}
              >
                Latest
              </button>
              <button
                type="button"
                style={treeToolBtn}
                disabled={hierarchy.length === 0}
                title={allTreeOpen ? "Collapse all years and months" : "Expand all years and months"}
                onClick={() => (allTreeOpen ? collapseTreeNodes() : expandTreeNodes())}
              >
                {allTreeOpen ? "⇤ Fold" : "⇥ Open"}
              </button>
              <button type="button" style={treeToolBtn} title="Hide the date tree" onClick={() => setTreeHidden(true)}>
                &lt;
              </button>
            </span>
          </div>

          {hierarchy.length === 0 && <div style={{ color: "#64748b", fontSize: 12, padding: 8 }}>{q ? "No day matches the search." : "No reports."}</div>}
          {hierarchy.map((y) => {
            const yOpen = !!openYears[y.year];
            const yLines = y.months.reduce((t, m) => t + m.days.reduce((u, d) => u + (matchCount[d] || 0), 0), 0);
            const yDays = y.months.reduce((t, m) => t + m.days.length, 0);
            return (
              <div key={y.year} style={treeSection}>
                <button type="button" style={treeYear(yOpen)} onClick={() => setOpenYears((p) => ({ ...p, [y.year]: !p[y.year] }))} aria-expanded={yOpen}>
                  <span style={chev(yOpen)}>›</span>
                  <b style={{ fontSize: 14 }}>{y.year}</b>
                  <span style={treeMeta}>{yDays} d</span>
                  <span style={countBadge(false, !!q)}>{yLines}</span>
                </button>
                {yOpen && (
                  <div style={treeIndent}>
                    {y.months.map((m) => {
                      const ym = `${y.year}-${m.month}`;
                      const mOpen = !!openMonths[ym];
                      const mLines = m.days.reduce((t, d) => t + (matchCount[d] || 0), 0);
                      const hasSel = selectedDate.startsWith(ym);
                      return (
                        <div key={ym}>
                          <button type="button" style={treeMonth(mOpen, hasSel)} onClick={() => setOpenMonths((p) => ({ ...p, [ym]: !p[ym] }))} aria-expanded={mOpen}>
                            <span style={chev(mOpen)}>›</span>
                            <span style={{ fontWeight: 800 }}>{MONTH_NAMES[Number(m.month) - 1] || m.month}</span>
                            <span style={treeMeta}>{m.days.length} d</span>
                            <span style={countBadge(false, !!q)}>{mLines}</span>
                          </button>
                          {mOpen && (
                            <div style={dayList}>
                              {m.days.map((d) => {
                                const on = selectedDate === d;
                                const batches = batchesOf[d] || 1;
                                return (
                                  <button type="button" key={d} style={treeDay(on)} onClick={() => setSelectedDate(d)} title={`${d}${batches > 1 ? ` · ${batches} saved batches` : ""}`}>
                                    <span style={dayNum(on)}>{d.slice(8, 10)}</span>
                                    <span style={{ fontSize: 11, color: on ? "#0369a1" : "#64748b", fontWeight: 700, width: 30 }}>{weekdayShort(d)}</span>
                                    {d === businessToday() && <span style={todayTag}>today</span>}
                                    {batches > 1 && <span style={batchDot} title={`${batches} saved batches`}>{batches}×</span>}
                                    <span style={{ flex: 1 }} />
                                    <span style={countBadge(on, !!q)}>{matchCount[d] ?? 0}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        )}

        {/* Selected day */}
        <div style={{ flex: 1 }}>
          {!selectedReport ? (
            <div style={{ color: "#64748b" }}>No data in the selected period.</div>
          ) : (
            <div>
              <div style={dayHead}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 900, color: "#0f172a", fontSize: 16 }}>📅 {selectedReport.reportDate}</span>
                  {(selectedReport.records || []).map((r) => r.refNo && <span key={r.id ?? r.refNo} style={refChip}>{r.refNo}</span>)}
                  <span style={pill("#eef2ff", "#3730a3")}>{(selectedReport.items || []).length} line(s)</span>
                  <span style={pill("#ecfdf5", "#047857")}>qty {(selectedReport.items || []).reduce((t, it) => t + (Number(it.quantity) || 0), 0)}</span>
                  {(selectedReport.records || []).length > 1 && (
                    <span style={pill("#fff7ed", "#c2410c")} title="This date was saved more than once; every saved batch is listed below">
                      {(selectedReport.records || []).length} saved batches
                    </span>
                  )}
                  {q && <span style={pill("#fef9c3", "#854d0e")}>{visibleRows.length} match(es)</span>}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={startAddRow} style={btnBlue} disabled={!selectedReport}>Add Row</button>
                  <button onClick={handleDeleteDay} style={btnDanger} data-delete-action="true">Delete this day report from server</button>
                </div>
              </div>

              <div style={tableWrap}>
                <table style={table}>
                  <thead>
                    <tr>
                      <th style={{...th2, ...col.sl}}>SL</th>
                      <th style={{...th2, ...col.itemCode}}>ITEM CODE</th>
                      <th style={{...th2, ...col.product}}>PRODUCT</th>
                      <th style={{...th2, ...col.origin}}>ORIGIN</th>
                      <th style={{...th2, ...col.customer}}>CUSTOMER</th>
                      <th style={{...th2, ...col.car}}>CAR NO.</th>
                      <th style={{...th2, ...col.driver}}>DRIVER</th>
                      <th style={{...th2, ...col.qty}}>QTY</th>
                      <th style={{...th2, ...col.qtyType}}>QTY TYPE</th>
                      <th style={{...th2, ...col.expiry}}>EXPIRY</th>
                      <th style={{...th2, ...col.remarks}}>REFERENCE</th>
                      <th style={{...th2, ...col.action}}>ACTION</th>
                      <th style={{...th2, ...col.images}}>IMAGES</th>
                      <th style={{...th2, ...col.ops, borderRight: "none"}}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map(({ row, i, first }) => {
                      const rowBg = i % 2 === 0 ? "#ffffff" : "#f8fafc";
                      const multi = (selectedReport.records || []).length > 1;
                      return (
                        <React.Fragment key={i}>
                        {multi && first && (
                          <tr>
                            <td colSpan={14} style={batchRow}>
                              Saved batch {row._ref || ""} · {(selectedReport.records.find((r) => r.id === row._rid)?.items || []).length} line(s)
                            </td>
                          </tr>
                        )}
                        <tr style={{ background: rowBg }}>
                          <td style={{...tdNum, ...col.sl}}>{i + 1}</td>
                          <td style={{...tdNum, ...col.itemCode}}>{row.itemCode || "-"}</td>
                          <td style={{...td2, ...col.product}} title={row.productName}>{row.productName}</td>
                          <td style={{...td2, ...col.origin}}>{row.origin}</td>
                          <td style={{...td2, ...col.customer}}>{row.customerName}</td>
                          <td style={{...tdNum, ...col.car}} title={row.carNumber || ""}>
                            {row.carNumber ? <span style={{
                              display: "inline-flex", alignItems: "center", gap: 4,
                              padding: "3px 9px", borderRadius: 999, fontSize: 11, fontWeight: 700,
                              background: "#fef3c7", color: "#92400e", border: "1px solid #fde68a",
                              fontFamily: "ui-monospace, monospace",
                            }}>{row.carNumber}</span> : <span style={{color: "#94a3b8"}}>-</span>}
                          </td>
                          <td style={{...td2, ...col.driver}} title={row.driverName || ""}>
                            {row.driverName ? (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <span style={{ fontWeight: 600 }}>{row.driverName}</span>
                              </span>
                            ) : <span style={{color: "#94a3b8"}}>-</span>}
                          </td>
                          <td style={{...tdNum, ...col.qty}} title={String(row.quantity)}>{row.quantity}</td>
                          <td style={{...td2, ...col.qtyType}}>
                            {row.qtyType === "Other" ? (row.customQtyType || "") : (row.qtyType || "")}
                          </td>
                          <td style={{...tdNum, ...col.expiry}}>{row.expiry}</td>
                          <td style={{...td2, ...col.remarks}}>{row.remarks}</td>
                          <td style={{...td2, ...col.action}}>
                            {row.action === "Other..." ? (row.customAction || "") : (row.action || "")}
                          </td>
                          <td style={{...td2, ...col.images}}>
                            <button onClick={()=>{ setImageRowIndex(i); setImageModalOpen(true); }} style={btnBlueSm}>
                              {Array.isArray(row.images) && row.images.length ? `View (${row.images.length})` : "Add / View"}
                            </button>
                          </td>
                          <td style={{...td2, ...col.ops, borderRight: "none"}}>
                            <button onClick={()=>startEditRow(i)} style={btnGraySm}>Edit</button>
                            <button onClick={()=>deleteRow(i)} style={btnDangerSm}>Delete</button>
                          </td>
                        </tr>
                        </React.Fragment>
                      );
                    })}
                    {!visibleRows.length && (
                      <tr><td colSpan={14} style={{ ...td2, textAlign: "center", color: "#64748b", padding: 18 }}>No line matches “{query}” on this day.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Edit/Add Panel */}
              {editRowData && (
                <div style={editCard}>
                  <div style={{ fontWeight: 900, marginBottom: 8 }}>
                    {addingRow ? "Add Row" : "Edit Row"}
                  </div>
                  <div style={formGrid}>
                    <input style={inp} placeholder="ITEM CODE" value={editRowData.itemCode || ""} onChange={e=>handleEditItemCodeChange(e.target.value)}/>
                    <input style={inp} list="customer-return-view-product-list" placeholder="PRODUCT NAME" value={editRowData.productName} onChange={e=>handleEditProductNameChange(e.target.value)}/>
                    <OriginSelect style={inp} options={originOptions} value={editRowData.origin} onChange={(v)=>setEditRowData(d=>({...d, origin:v}))}/>
                    <input style={inp} list="customer-return-view-customer-list" placeholder="CUSTOMER" value={editRowData.customerName} onChange={e=>setEditRowData(d=>({...d, customerName:e.target.value}))}/>
                    <input style={inp} placeholder="CAR NUMBER" value={editRowData.carNumber || ""} onChange={e=>setEditRowData(d=>({...d, carNumber:e.target.value}))}/>
                    <input style={inp} placeholder="DRIVER NAME" value={editRowData.driverName || ""} onChange={e=>setEditRowData(d=>({...d, driverName:e.target.value}))}/>
                    <input style={inp} placeholder="QUANTITY" inputMode="decimal" value={editRowData.quantity} onChange={e=>setEditRowData(d=>({...d, quantity:e.target.value.replace(/[^0-9.]/g,"")}))}/>
                    <input style={inp} placeholder="QTY TYPE (e.g., KG/PCS)" value={editRowData.qtyType} onChange={e=>setEditRowData(d=>({...d, qtyType:e.target.value}))}/>
                    <input style={inp} type="date" placeholder="EXPIRY" value={editRowData.expiry} onChange={e=>setEditRowData(d=>({...d, expiry:e.target.value}))}/>
                    <input style={{ ...inp, ...(!String(editRowData.remarks || "").trim() ? { borderColor: "#dc2626" } : null) }} placeholder="REFERENCE *" required value={editRowData.remarks} onChange={e=>setEditRowData(d=>({...d, remarks:e.target.value}))}/>
                    <input style={inp} placeholder="ACTION" value={editRowData.action} onChange={e=>setEditRowData(d=>({...d, action:e.target.value}))}/>
                    {editRowData.action === "Other..." && (
                      <input style={inp} placeholder="Custom action" value={editRowData.customAction} onChange={e=>setEditRowData(d=>({...d, customAction:e.target.value}))}/>
                    )}
                  </div>
                  <div style={{ display:"flex", gap:8, marginTop:8 }}>
                    <button onClick={saveRow} style={btnBlue}>Save</button>
                    <button onClick={cancelEditRow} style={btnGray}>Cancel</button>
                  </div>
                </div>
              )}

              {/* Images modal */}
              <ImageManagerModal
                open={imageModalOpen}
                row={(selectedReport.items || [])[imageRowIndex]}
                onClose={closeImages}
                remaining={Math.max(0, MAX_IMAGES_PER_PRODUCT - ((selectedReport.items || [])[imageRowIndex]?.images?.length || 0))}
                onAddImages={addImagesToRow}
                onRemoveImage={(imgIdx)=>removeImageFromRow(imgIdx)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ====== Date tree ====== */
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const weekdayShort = (iso) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(`${iso}T00:00:00Z`).getUTCDay()] || "";
const chev = (open) => ({ display: "inline-block", width: 12, fontWeight: 900, color: "#0284c7", transform: open ? "rotate(90deg)" : "none", transition: "transform .15s" });
const treeMeta = { marginInlineStart: "auto", fontSize: 11, color: "#94a3b8", fontWeight: 700 };
const treeBtnBase = { width: "100%", display: "flex", alignItems: "center", gap: 8, border: "none", cursor: "pointer", fontFamily: "inherit", textAlign: "start" };
const treeYear = (open) => ({ ...treeBtnBase, padding: "8px 10px", borderRadius: 10, background: open ? "linear-gradient(135deg,#e0f2fe,#f0f9ff)" : "#f8fafc", color: "#0f172a", border: "1px solid " + (open ? "#bae6fd" : "#e2e8f0") });
const treeMonth = (open, hasSel) => ({ ...treeBtnBase, padding: "6px 10px", borderRadius: 8, marginTop: 4, background: open ? "#f0f9ff" : "transparent", color: hasSel ? "#0369a1" : "#334155", fontSize: 13 });
const treeIndent = { marginInlineStart: 10, paddingInlineStart: 8, borderInlineStart: "2px solid #e0f2fe", marginTop: 4 };
const dayList = { display: "grid", gap: 2, margin: "2px 0 6px", paddingInlineStart: 14 };
const treeDay = (on) => ({ ...treeBtnBase, padding: "4px 8px", borderRadius: 8, background: on ? "#0ea5e9" : "transparent", boxShadow: on ? "0 4px 12px rgba(14,165,233,.3)" : "none", color: on ? "#fff" : "#0f172a" });
const dayNum = (on) => ({ width: 26, height: 22, display: "grid", placeItems: "center", borderRadius: 6, fontWeight: 900, fontSize: 12, background: on ? "rgba(255,255,255,.25)" : "#f1f5f9", color: on ? "#fff" : "#0f172a", fontVariantNumeric: "tabular-nums" });
const countBadge = (on, searching) => ({ minWidth: 26, textAlign: "center", fontSize: 11, fontWeight: 800, borderRadius: 999, padding: "1px 7px", background: on ? "#fff" : searching ? "#fef9c3" : "#e2e8f0", color: on ? "#0369a1" : searching ? "#854d0e" : "#475569" });
const todayTag = { fontSize: 10, fontWeight: 900, color: "#047857", background: "#d1fae5", borderRadius: 999, padding: "0 6px" };
const batchDot = { fontSize: 10, fontWeight: 900, color: "#c2410c", background: "#ffedd5", borderRadius: 999, padding: "0 6px" };

/* ====== Styles (view) ====== */
const pageHead = { display: "flex", gap: 8, alignItems: "center", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap" };
const filterBar = { display: "flex", gap: 10, alignItems: "center", marginBottom: 12, flexWrap: "wrap", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: "8px 10px", boxShadow: "0 2px 8px rgba(15,23,42,.04)" };
const searchWrap = { display: "flex", alignItems: "center", gap: 8, flex: "1 1 360px", minWidth: 260, border: "1px solid #cbd5e1", borderRadius: 10, padding: "4px 10px", background: "#f8fafc" };
const searchInp = { border: "none", outline: "none", background: "transparent", flex: 1, padding: "6px 0", fontSize: 13, fontFamily: "inherit" };
const filterLbl = { display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, color: "#334155" };
const treePanel = { minWidth: 250, maxWidth: 280, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 10, maxHeight: "calc(100vh - 180px)", overflow: "auto", position: "sticky", top: 8 };
const dayHead = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10, flexWrap: "wrap", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: "8px 12px" };
const refChip = { fontFamily: "ui-monospace, monospace", fontSize: 11, fontWeight: 800, color: "#334155", background: "#f1f5f9", border: "1px solid #cbd5e1", borderRadius: 999, padding: "2px 9px" };
const pill = (bg, fg) => ({ fontSize: 12, fontWeight: 800, background: bg, color: fg, borderRadius: 999, padding: "2px 10px" });
const batchRow = { padding: "6px 10px", fontSize: 12, fontWeight: 800, color: "#9a3412", background: "#fff7ed", borderBottom: "1px solid #fed7aa", borderTop: "1px solid #fed7aa" };
const tableWrap = {
  border: "1px solid #cbd5e1",
  borderRadius: 12,
  overflow: "auto",
  background: "#fff",
  boxShadow: "0 6px 18px rgba(0,0,0,.06)",
  maxWidth: "100%",
};

const table = {
  width: "100%",
  borderCollapse: "separate",
  borderSpacing: 0,
  tableLayout: "fixed",
};

const th2 = {
  position: "sticky",
  top: 0,
  zIndex: 2,
  padding: "10px 8px",
  fontSize: 12,
  fontWeight: 900,
  color: "#0f172a",
  background: "linear-gradient(180deg,#eef2ff,#e2e8f0)",
  borderBottom: "2px solid #94a3b8",
  borderRight: "1px solid #cbd5e1",
  textAlign: "start",
  whiteSpace: "nowrap",
};

const td2 = {
  padding: "10px 8px",
  fontSize: 12,
  color: "#0f172a",
  background: "transparent",
  borderBottom: "1px solid #e2e8f0",
  borderRight: "1px solid #e2e8f0",
  verticalAlign: "middle",
  textAlign: "start",
  wordBreak: "break-word",
};

const tdNum = {
  ...td2,
  textAlign: "center",
  fontVariantNumeric: "tabular-nums",
  fontFeatureSettings: '"tnum"',
};

const btnBlue = { background:"#2563eb", color:"#fff", border:"none", borderRadius:10, padding:"8px 14px", fontWeight:800, cursor:"pointer" };
const btnBlueSm = { ...btnBlue, padding:"6px 10px", fontSize:12 };
const btnDanger = { background:"#ef4444", color:"#fff", border:"none", borderRadius:10, padding:"8px 14px", fontWeight:800, cursor:"pointer" };
const btnDangerSm = { ...btnDanger, padding:"4px 8px" };
const btnGray = { background:"#e5e7eb", color:"#111827", border:"1px solid #d1d5db", borderRadius:10, padding:"8px 14px", fontWeight:800, cursor:"pointer" };
const btnGraySm = { ...btnGray, padding:"4px 8px" };

const editCard = { background:"#fff", border:"1px solid #e5e7eb", borderRadius:12, padding:12, marginTop:10, boxShadow:"0 4px 16px rgba(0,0,0,.05)" };
const formGrid = { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(180px, 1fr))", gap:8 };
const inp = { padding:"8px 10px", borderRadius:8, border:"1px solid #cbd5e1", fontSize:12 };

const dateInp = { padding:"6px 10px", borderRadius:8, border:"1px solid #cbd5e1" };

const treeToolbar = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 };
const treeToolBtn = { border: "1px solid #cbd5e1", background: "#fff", color: "#334155", borderRadius: 9, padding: "3px 8px", fontSize: 11, fontWeight: 800, cursor: "pointer" };
const treeRail = { minWidth: 46, width: 46, background: "#fff", borderRadius: 12, border: "1px solid #e5e7eb", padding: "12px 4px", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, alignSelf: "flex-start" };
const treeRailLabel = { writingMode: "vertical-rl", transform: "rotate(180deg)", fontSize: 12, fontWeight: 800, color: "#475569", letterSpacing: ".04em", whiteSpace: "nowrap" };
const treeSection = { marginBottom: 6 };

const galleryBack = { position: "fixed", inset: 0, background: "rgba(15,23,42,.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 };
const galleryCard = { width: "min(1200px, 96vw)", maxHeight: "90vh", overflow: "auto", background: "#fff", color: "#111", borderRadius: 14, border: "1px solid #e5e7eb", padding: "14px 16px", boxShadow: "0 12px 32px rgba(0,0,0,.25)" };
const galleryClose = { background: "transparent", border: "none", color: "#111", fontWeight: 900, cursor: "pointer", fontSize: 18 };
const thumbBig = { maxWidth: "100%", maxHeight: 700, borderRadius: 15, boxShadow: "0 6px 18px rgba(0,0,0,.2)" };
const thumbsWrap = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10 };
const thumbTile = { position: "relative", border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden", background: "#f8fafc", padding: 0 };
const thumbImg = { width: "100%", height: 120, objectFit: "cover", display: "block" };
const thumbRemove = { position:"absolute", top:4, right:4, background:"#ef4444", color:"#fff", border:"none", borderRadius:999, padding:"2px 6px", cursor:"pointer" };
