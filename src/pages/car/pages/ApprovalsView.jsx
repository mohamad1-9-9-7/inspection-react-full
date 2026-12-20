import React, { useEffect, useMemo, useState } from "react";
import API_BASE from "../../../config/api";

/* ========== API ========== */


const TYPE = "car_approvals";
const FIXED_DATE = "2000-01-01";
const MAX_IMAGES = 5;

const Txt = ({ children }) => <span>{children}</span>;

/* Upload a file → returns URL */
async function uploadViaServer(file) {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${API_BASE}/api/images`, { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok || !(data.optimized_url || data.url))
    throw new Error(data?.error || "Upload failed");
  return data.optimized_url || data.url;
}

/* Delete image from server (best-effort) */
async function deleteImage(url) {
  if (!url) return;
  try {
    await fetch(`${API_BASE}/api/images?url=${encodeURIComponent(url)}`, { method: "DELETE" });
  } catch {}
}

async function saveApprovalsToServer(items) {
  const _clientSavedAt = Date.now();
  // Strip transient _uid before persisting
  const cleanItems = (items || []).map((r) => {
    const { _uid, ...rest } = r || {};
    return rest;
  });
  const payload = {
    reporter: "anonymous",
    type: TYPE,
    payload: { reportDate: FIXED_DATE, items: cleanItems, _clientSavedAt },
  };
  const attempts = [
    { url: `${API_BASE}/api/reports`, method: "PUT", body: JSON.stringify(payload) },
    {
      url: `${API_BASE}/api/reports/${TYPE}?reportDate=${encodeURIComponent(FIXED_DATE)}`,
      method: "PUT",
      body: JSON.stringify({ items: cleanItems, _clientSavedAt }),
    },
  ];
  let lastErr = null;
  for (const a of attempts) {
    try {
      const res = await fetch(a.url, {
        method: a.method,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: a.body,
      });
      if (res.ok) return await res.json().catch(() => ({ ok: true }));
      lastErr = new Error(`${a.method} ${a.url} -> ${res.status}`);
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("Save failed");
}

async function loadApprovalsFromServer() {
  const attempts = [
    // The screen only ever wants FIXED_DATE, so ask the server for that day
    // instead of pulling the type's whole history and filtering it below.
    `${API_BASE}/api/reports?type=${encodeURIComponent(TYPE)}&reportDate=${encodeURIComponent(FIXED_DATE)}`,
    `${API_BASE}/api/reports`,
  ];
  for (const url of attempts) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (!res.ok) continue;
      const data = await res.json().catch(() => ({}));
      const rows = data?.rows || data?.data || (Array.isArray(data) ? data : []);
      if (!Array.isArray(rows) || rows.length === 0) continue;
      const onlyType = rows.filter((x) => x?.type === TYPE);
      const onlyFixedDate = onlyType.filter((x) => {
        const rd = x?.payload?.reportDate || x?.payload?.payload?.reportDate || "";
        return rd === FIXED_DATE;
      });
      const source = onlyFixedDate.length ? onlyFixedDate : onlyType;
      let all = [];
      for (const rec of source) {
        const payload = rec?.payload || rec?.payload?.payload || null;
        const items = payload?.items || payload?.payload?.items || [];
        if (Array.isArray(items) && items.length) all.push(...items);
      }
      const normalized = all.map(normalizeRow);
      const seen = new Set();
      const unique = [];
      for (const r of normalized) {
        // a vehicle may hold several licenses (emirates / food types / permits):
        // only a true duplicate of the SAME license collapses
        const key = licenseDupKey(r);
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(r);
      }
      return unique;
    } catch {}
  }
  return [];
}

/* ===== Helpers ===== */
function parseDateSmart(s) {
  if (!s) return null;
  const str = String(s).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return isNaN(dt.getTime()) ? null : dt;
  }
  if (/^\d{2}-\d{2}-\d{4}$/.test(str)) {
    const [d, m, y] = str.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return isNaN(dt.getTime()) ? null : dt;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [d, m, y] = str.split("/").map(Number);
    const dt = new Date(y, m - 1, d);
    return isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(str);
  return isNaN(dt.getTime()) ? null : dt;
}

/** Always returns YYYY-MM-DD (required by <input type="date">) or "" if invalid */
function toIsoDate(s) {
  if (!s) return "";
  const dt = parseDateSmart(s);
  if (!dt) return "";
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Pretty date for read-only display: DD MMM YYYY (locale agnostic) */
function prettyDate(s) {
  if (!s) return "";
  const dt = parseDateSmart(s);
  if (!dt) return String(s);
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  return `${String(dt.getDate()).padStart(2, "0")} ${months[dt.getMonth()]} ${dt.getFullYear()}`;
}

function daysRemaining(expiryStr) {
  const dt = parseDateSmart(expiryStr);
  if (!dt) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  dt.setHours(0, 0, 0, 0);
  return Math.round((dt.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

/** Stable unique id for a row — kept across edits */
let _uidCounter = 0;
function genUid() {
  _uidCounter = (_uidCounter + 1) % 1_000_000;
  return `r_${Date.now().toString(36)}_${_uidCounter.toString(36)}`;
}

/** Convert array to CSV (with BOM for Excel UTF-8) */
function toCsv(headers, rows) {
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  const lines = [headers.map(esc).join(",")];
  for (const r of rows) lines.push(r.map(esc).join(","));
  return "﻿" + lines.join("\r\n");
}

function downloadBlob(content, filename, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const normalizeRow = (r) => {
  let imageUrls = [];
  if (Array.isArray(r?.imageUrls)) {
    imageUrls = r.imageUrls.filter(Boolean).map((u) => String(u).trim());
  } else if (r?.imageUrl) {
    imageUrls = [String(r.imageUrl).trim()].filter(Boolean);
  }
  return {
    _uid: r?._uid || genUid(),
    company: (r?.company || "").trim(),
    emirate: (r?.emirate || "").trim(),
    tradeLicense: (r?.tradeLicense || "").trim(),
    vehicleNo: (r?.vehicleNo || "").trim(),
    issueDate: toIsoDate(r?.issueDate || ""),   // always YYYY-MM-DD for date input
    expiryDate: toIsoDate(r?.expiryDate || ""), // always YYYY-MM-DD for date input
    permitNo: (r?.permitNo || "").trim(),
    permitType: (r?.permitType || "").trim(),
    foodType: (r?.foodType || "").trim(),
    remarks: (r?.remarks || "").trim(),
    imageUrls,
  };
};

/* One vehicle = one plate (case / spaces / dashes ignored). A row with no
   plate stays on its own. */
const plateNorm = (s) => String(s || "").toUpperCase().replace(/[\s\-_./]/g, "");
const groupKeyOf = (r) => (plateNorm(r?.vehicleNo) ? `v:${plateNorm(r.vehicleNo)}` : `u:${r?._uid}`);

/** Same license twice (not merely the same vehicle). */
function licenseDupKey(r) {
  return [
    plateNorm(r.vehicleNo), r.tradeLicense, r.permitNo, r.emirate,
    r.permitType, r.foodType, r.issueDate, r.expiryDate,
  ].map((v) => String(v || "").trim().toLowerCase()).join("__");
}

/** A license box that holds anything at all (blank boxes are dropped on save). */
function licenseHasData(l) {
  if (!l) return false;
  return !!(l.emirate || l.tradeLicense || l.permitNo || l.issueDate || l.expiryDate ||
    l.permitType || l.foodType || l.remarks || (l.imageUrls || []).length);
}

/** Strip transient fields (_uid) before saving to server */
const stripForSave = (r) => {
  const { _uid, ...rest } = r || {};
  return rest;
};

function rowMatchesQuery(r, q) {
  if (!q) return true;
  const needle = q.toLowerCase();
  const hay = [
    r.company, r.emirate, r.tradeLicense, r.vehicleNo, r.permitNo,
    r.issueDate, r.expiryDate, r.permitType, r.foodType, r.remarks,
  ].filter(Boolean).join(" | ").toLowerCase();
  return hay.includes(needle);
}

/* ✅ Download via blob (avoids CORS issues with direct download attr) */
async function downloadImage(url, filename) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename || "image";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
  } catch {
    // fallback: open in new tab
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export default function ApprovalsView() {
  /* rows = flat list, ONE ITEM PER LICENSE (the stored shape: other pages —
     Fleet KPI, vehicle day cards — read items[] this way). The screen groups
     them by vehicle so a truck shows all of its licenses, each one separate. */
  const [rows, setRows] = useState([]);
  /* editing = the vehicle open in the modal:
     { origUids, vehicleNo, company, licenses[], isNew, uploaded[], toDelete[], focusUid } */
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");
  const [imgModal, setImgModal] = useState({ open: false, url: "", title: "" });
  const [expiryFilter, setExpiryFilter] = useState("all"); // "all" | "expired" | "7d" | "30d" | "90d"
  const [bellOpen, setBellOpen] = useState(false);
  /* Pro tools */
  const [emirateFilter, setEmirateFilter] = useState("all");
  const [permitFilter, setPermitFilter] = useState("all");
  const [sortKey, setSortKey] = useState("expiryDate");
  const [sortDir, setSortDir] = useState("asc"); // asc | desc

  const flash = (text, ms = 2500) => { setMsg(text); setTimeout(() => setMsg(""), ms); };
  const openImage = (url, title = "") => { if (url) setImgModal({ open: true, url, title }); };
  const closeImage = () => setImgModal({ open: false, url: "", title: "" });

  const refresh = async () => {
    try {
      setLoading(true);
      const items = await loadApprovalsFromServer();
      setRows((Array.isArray(items) ? items : []).map(normalizeRow));
      setEditing(null);
    } catch (e) {
      console.error(e);
      setRows([]);
      setEditing(null);
      flash("❌ Failed to load from server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        closeImage();
        setBellOpen(false);
        if (editing && !saving) cancelEdit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, saving]);
  // Lock body scroll while edit modal is open
  const isEditing = !!editing;
  useEffect(() => {
    if (isEditing) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = prev; };
    }
  }, [isEditing]);
  // "+ License" opens the modal on the new, empty license
  const focusUid = editing?.focusUid;
  useEffect(() => {
    if (!focusUid) return;
    const t = setTimeout(() => {
      const el = document.getElementById(`lic-${focusUid}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    return () => clearTimeout(t);
  }, [focusUid]);
  useEffect(() => {
    if (!bellOpen) return;
    const onClick = () => setBellOpen(false);
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [bellOpen]);

  const cols = useMemo(() => [
    { k: "vehicleNo",    t: "Vehicle No",     ico: "🚚", sortable: true },
    { k: "company",      t: "Company",        ico: "🏢", sortable: true },
    { k: "emirate",      t: "Emirate",        ico: "📍", sortable: true },
    { k: "tradeLicense", t: "Trade License",  ico: "🧾", sortable: true },
    { k: "permitNo",     t: "Permit No",      ico: "🪪", sortable: true },
    { k: "permitType",   t: "Permit Type",    ico: "✅", sortable: true },
    { k: "foodType",     t: "Food Type",      ico: "🥩", sortable: true },
    { k: "issueDate",    t: "Issue Date",     ico: "📅", sortable: true },
    { k: "expiryDate",   t: "Expiry Date",    ico: "⏳", sortable: true },
    { k: "daysLeft",     t: "Days Left",      ico: "⏱️", sortable: true },
    { k: "image",        t: "Images",         ico: "🖼️", sortable: false },
    { k: "remarks",      t: "Remarks",        ico: "📝", sortable: false },
    { k: "actions",      t: "Action",         ico: "⚙️", sortable: false },
  ], []);

  /* ===== Edit modal (one vehicle, all of its licenses) ===== */
  const openVehicle = (key, addLicense = false) => {
    const mine = rows.filter((r) => groupKeyOf(r) === key);
    if (!mine.length) return;
    const licenses = mine.map((r) => ({ ...r, imageUrls: [...(r.imageUrls || [])] }));
    let newUid = null;
    if (addLicense) {
      const blank = normalizeRow({});
      newUid = blank._uid;
      licenses.push(blank);
    }
    setEditing({
      origUids: mine.map((r) => r._uid),
      vehicleNo: mine[0].vehicleNo,
      company: (mine.find((r) => r.company) || mine[0]).company,
      licenses,
      isNew: false,
      uploaded: [],
      toDelete: [],
      focusUid: newUid,
    });
  };

  const openNewVehicle = () => {
    setEditing({
      origUids: [], vehicleNo: "", company: "",
      licenses: [normalizeRow({})], isNew: true,
      uploaded: [], toDelete: [], focusUid: null,
    });
  };

  const cancelEdit = () => {
    // images uploaded in this session were never saved — drop them
    (editing?.uploaded || []).forEach((u) => deleteImage(u));
    setEditing(null);
  };

  const setEd = (k, v) => setEditing((e) => (e ? { ...e, [k]: v } : e));
  const setLic = (uid, k, v) =>
    setEditing((e) => (e ? { ...e, licenses: e.licenses.map((l) => (l._uid === uid ? { ...l, [k]: v } : l)) } : e));

  const addLicenseDraft = () => {
    const blank = normalizeRow({});
    setEditing((e) => (e ? { ...e, licenses: [...e.licenses, blank], focusUid: blank._uid } : e));
  };

  const removeLicenseDraft = (uid) => {
    const lic = editing?.licenses.find((l) => l._uid === uid);
    if (licenseHasData(lic) && !window.confirm("Remove this license from the vehicle?")) return;
    setEditing((e) => (e ? {
      ...e,
      licenses: e.licenses.filter((l) => l._uid !== uid),
      toDelete: [...e.toDelete, ...((lic?.imageUrls) || [])],
    } : e));
  };

  const addImageDraft = async (uid, file) => {
    if (!file) return;
    const lic = editing?.licenses.find((l) => l._uid === uid);
    if ((lic?.imageUrls || []).length >= MAX_IMAGES) return flash(`❌ Max ${MAX_IMAGES} images per license.`);
    try {
      setSaving(true);
      setMsg("⏳ Uploading image…");
      const url = await uploadViaServer(file);
      setEditing((e) => (e ? {
        ...e,
        uploaded: [...e.uploaded, url],
        licenses: e.licenses.map((l) => (l._uid === uid ? { ...l, imageUrls: [...(l.imageUrls || []), url] } : l)),
      } : e));
      flash("✅ Image added — press Save to keep it.", 2000);
    } catch (err) {
      console.error(err);
      flash("❌ Upload failed.", 2000);
    } finally {
      setSaving(false);
    }
  };

  const removeImageDraft = (uid, imgIdx) => {
    const url = editing?.licenses.find((l) => l._uid === uid)?.imageUrls?.[imgIdx];
    if (!url || !window.confirm("Remove this image?")) return;
    setEditing((e) => (e ? {
      ...e,
      toDelete: [...e.toDelete, url],
      licenses: e.licenses.map((l) => (l._uid === uid ? { ...l, imageUrls: l.imageUrls.filter((_, ii) => ii !== imgIdx) } : l)),
    } : e));
  };

  const replaceImageDraft = async (uid, imgIdx, file) => {
    if (!file) return;
    const oldUrl = editing?.licenses.find((l) => l._uid === uid)?.imageUrls?.[imgIdx];
    if (!oldUrl) return;
    try {
      setSaving(true);
      setMsg("⏳ Replacing image…");
      const newUrl = await uploadViaServer(file);
      setEditing((e) => (e ? {
        ...e,
        uploaded: [...e.uploaded, newUrl],
        toDelete: [...e.toDelete, oldUrl],
        licenses: e.licenses.map((l) => (l._uid === uid
          ? { ...l, imageUrls: l.imageUrls.map((u, ii) => (ii === imgIdx ? newUrl : u)) }
          : l)),
      } : e));
      flash("✅ Image replaced — press Save to keep it.", 2000);
    } catch (err) {
      console.error(err);
      flash("❌ Replace failed.", 2000);
    } finally {
      setSaving(false);
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    const vehicleNo = String(editing.vehicleNo || "").trim();
    const company = String(editing.company || "").trim();
    if (!vehicleNo && !company) return flash("❌ Enter the vehicle number (or company).");
    const kept = editing.licenses.filter(licenseHasData);
    if (!kept.length) return flash("❌ Add at least one license.");
    const dropped = editing.licenses.filter((l) => !licenseHasData(l)).flatMap((l) => l.imageUrls || []);
    const updated = kept.map((l) => normalizeRow({ ...l, vehicleNo, company }));
    const orig = new Set(editing.origUids);
    const firstIdx = rows.findIndex((r) => orig.has(r._uid));
    const rest = rows.filter((r) => !orig.has(r._uid));
    const next = firstIdx < 0
      ? [...updated, ...rest]
      : [...rest.slice(0, firstIdx), ...updated, ...rest.slice(firstIdx)];
    try {
      setSaving(true);
      setMsg("⏳ Saving changes…");
      await saveApprovalsToServer(next);
      [...editing.toDelete, ...dropped].forEach((u) => deleteImage(u));
      setRows(next);
      setEditing(null);
      flash(`✅ Saved — ${updated.length} license(s) on ${vehicleNo || company}.`);
    } catch (e) {
      console.error(e);
      flash("❌ Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  const persistWithout = async (uids, confirmText, doneText) => {
    if (!window.confirm(confirmText)) return;
    const drop = new Set(uids);
    try {
      setSaving(true);
      setMsg("⏳ Deleting…");
      const next = rows.filter((r) => !drop.has(r._uid));
      await saveApprovalsToServer(next);
      rows.filter((r) => drop.has(r._uid)).forEach((r) => (r.imageUrls || []).forEach((u) => deleteImage(u)));
      setRows(next);
      flash(doneText);
    } catch (e) {
      console.error(e);
      flash("❌ Failed to delete.");
    } finally {
      setSaving(false);
    }
  };

  const deleteLicense = (r) =>
    persistWithout([r._uid], `Delete this license${r.vehicleNo ? ` of ${r.vehicleNo}` : ""}?`, "✅ License deleted.");
  const deleteVehicle = (g) =>
    persistWithout(
      g.all.map((r) => r._uid),
      `Delete vehicle ${g.vehicleNo || ""} and ALL of its ${g.all.length} license(s)?`,
      "✅ Vehicle deleted."
    );

  /* ✅ Expiry stats — counts per category (per license) */
  const expiryStats = useMemo(() => {
    const expired = [], days7 = [], days30 = [], days90 = [];
    for (const r of rows) {
      const d = daysRemaining(r.expiryDate);
      if (d == null) continue;
      if (d < 0) expired.push({ r, d });
      else if (d <= 7) days7.push({ r, d });
      else if (d <= 30) days30.push({ r, d });
      else if (d <= 90) days90.push({ r, d });
    }
    return { expired, days7, days30, days90, urgent: expired.length + days7.length };
  }, [rows]);

  /* ✅ Update document title with urgent count */
  useEffect(() => {
    const original = "Vehicle Approvals";
    const u = expiryStats.urgent;
    document.title = u > 0 ? `(${u} ⚠) ${original}` : original;
    return () => { document.title = original; };
  }, [expiryStats.urgent]);

  /* Unique emirate / permit lists for filters */
  const emirateOptions = useMemo(() => {
    const set = new Set();
    rows.forEach((r) => { if (r.emirate) set.add(r.emirate); });
    return Array.from(set).sort();
  }, [rows]);
  const permitOptions = useMemo(() => {
    const set = new Set();
    rows.forEach((r) => { if (r.permitType) set.add(r.permitType); });
    return Array.from(set).sort();
  }, [rows]);

  /* every license of each vehicle (unfiltered) — for counts + delete-vehicle */
  const allByKey = useMemo(() => {
    const m = new Map();
    rows.forEach((r) => {
      const k = groupKeyOf(r);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    });
    return m;
  }, [rows]);

  /* filter licenses, then group them by vehicle */
  const groups = useMemo(() => {
    const passesExpiry = (r) => {
      if (expiryFilter === "all") return true;
      const d = daysRemaining(r.expiryDate);
      if (d == null) return false;
      if (expiryFilter === "expired") return d < 0;
      if (expiryFilter === "7d") return d >= 0 && d <= 7;
      if (expiryFilter === "30d") return d >= 0 && d <= 30;
      if (expiryFilter === "90d") return d >= 0 && d <= 90;
      return true;
    };
    const qq = String(q || "").trim();
    const shown = rows.filter((r) =>
      passesExpiry(r) &&
      (emirateFilter === "all" || r.emirate === emirateFilter) &&
      (permitFilter === "all" || r.permitType === permitFilter) &&
      (qq ? rowMatchesQuery(r, qq) : true)
    );

    const byKey = new Map();
    shown.forEach((r) => {
      const k = groupKeyOf(r);
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(r);
    });

    const timeOf = (s) => parseDateSmart(s)?.getTime() ?? null;
    const out = Array.from(byKey.entries()).map(([key, items]) => {
      // inside a vehicle: the license that expires first on top
      const sorted = [...items].sort((a, b) => {
        const ta = timeOf(a.expiryDate), tb = timeOf(b.expiryDate);
        return (ta ?? Infinity) - (tb ?? Infinity);
      });
      const all = allByKey.get(key) || items;
      return {
        key,
        items: sorted,
        all,
        vehicleNo: sorted[0].vehicleNo,
        company: (all.find((r) => r.company) || sorted[0]).company,
      };
    });

    if (sortKey) {
      const dir = sortDir === "asc" ? 1 : -1;
      const pick = (vals) => (dir === 1 ? Math.min(...vals) : Math.max(...vals));
      const dateVal = (g, k) => {
        const vals = g.items.map((r) => timeOf(r[k])).filter((v) => v != null);
        return vals.length ? pick(vals) : null;
      };
      out.sort((a, b) => {
        if (["expiryDate", "daysLeft", "issueDate"].includes(sortKey)) {
          const k = sortKey === "issueDate" ? "issueDate" : "expiryDate";
          const av = dateVal(a, k), bv = dateVal(b, k);
          if (av == null && bv == null) return 0;
          if (av == null) return 1;   // no date → always last
          if (bv == null) return -1;
          return (av - bv) * dir;
        }
        const av = String((sortKey === "company" ? a.company : a.items[0][sortKey]) ?? "").toLowerCase();
        const bv = String((sortKey === "company" ? b.company : b.items[0][sortKey]) ?? "").toLowerCase();
        return av.localeCompare(bv) * dir;
      });
    }
    return out;
  }, [rows, allByKey, q, expiryFilter, emirateFilter, permitFilter, sortKey, sortDir]);

  const shownLicenses = useMemo(() => groups.reduce((n, g) => n + g.items.length, 0), [groups]);
  const anyFilter = emirateFilter !== "all" || permitFilter !== "all" || expiryFilter !== "all" || !!q;

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  /* ===== Export CSV — one line per license ===== */
  const exportCsv = () => {
    const headers = [
      "Vehicle No", "Company", "Emirate", "Trade License", "Permit No",
      "Permit Type", "Food Type", "Issue Date", "Expiry Date",
      "Days Left", "Remarks", "Images",
    ];
    const data = groups.flatMap((g) => g.items).map((r) => [
      r.vehicleNo, r.company, r.emirate, r.tradeLicense, r.permitNo,
      r.permitType, r.foodType, prettyDate(r.issueDate), prettyDate(r.expiryDate),
      String(daysRemaining(r.expiryDate) ?? ""),
      r.remarks,
      (r.imageUrls || []).join(" | "),
    ]);
    const csv = toCsv(headers, data);
    const today = new Date().toISOString().slice(0, 10);
    downloadBlob(csv, `vehicle-approvals_${today}.csv`);
    flash(`✅ Exported ${data.length} license(s) to CSV.`);
  };

  const handlePrint = () => { window.print(); };

  /* ===== KPI calculations ===== */
  const kpis = useMemo(() => {
    let active = 0, expired = 0, expiringSoon = 0, missingDate = 0;
    rows.forEach((r) => {
      const d = daysRemaining(r.expiryDate);
      if (d == null) { missingDate++; return; }
      if (d < 0) expired++;
      else if (d <= 30) expiringSoon++;
      else active++;
    });
    const emirates = new Set(rows.map((r) => r.emirate).filter(Boolean)).size;
    const companies = new Set(rows.map((r) => r.company).filter(Boolean)).size;
    const withImg = rows.filter((r) => (r.imageUrls || []).length > 0).length;
    const complianceRate = rows.length > 0 ? Math.round((active / rows.length) * 100) : 0;
    const imgCoverage = rows.length > 0 ? Math.round((withImg / rows.length) * 100) : 0;
    const multi = Array.from(allByKey.values()).filter((l) => l.length > 1).length;
    return {
      vehicles: allByKey.size,
      licenses: rows.length,
      multi,
      active, expired, expiringSoon, missingDate,
      emirates, companies, withImg,
      complianceRate, imgCoverage,
    };
  }, [rows, allByKey]);

  const s = styles;

  return (
    <div style={s.page}>
      <style>{`
        @keyframes av-pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(220,38,38,.55); }
          50% { box-shadow: 0 0 0 6px rgba(220,38,38,0); }
        }
        @media print {
          .av-no-print { display: none !important; }
          body { background: #fff !important; }
        }
      `}</style>

      {/* ✅ Edit Modal — one vehicle, each license in its own box */}
      {editing && (
        <div
          style={s.editBackdrop}
          onClick={(e) => { if (e.target === e.currentTarget && !saving) cancelEdit(); }}
          role="presentation"
        >
          <div style={s.editModal} onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div style={s.editHead}>
              <div>
                <div style={s.editTitle}>{editing.isNew ? "➕ New Vehicle" : "✏️ Vehicle Licenses"}</div>
                <div style={s.editSubtitle}>
                  {editing.vehicleNo || editing.company || "Untitled vehicle"}
                  {" • "}
                  {editing.licenses.length} license(s)
                </div>
              </div>
              <button type="button" onClick={cancelEdit} disabled={saving} style={s.editCloseX} title="Close (Esc)">✕</button>
            </div>

            {/* Body — scrollable */}
            <div style={s.editBody}>
              <div style={s.editGroup}>
                <div style={s.editGroupTitle}>🚚 Vehicle</div>
                <div style={s.editGrid}>
                  <Field label="Vehicle No *">
                    <input
                      value={editing.vehicleNo || ""}
                      onChange={(e) => setEd("vehicleNo", e.target.value)}
                      style={{ ...s.editInput, fontFamily: "ui-monospace, Menlo, monospace" }}
                      placeholder="e.g. 14298-E"
                      autoFocus={editing.isNew}
                    />
                  </Field>
                  <Field label="Company">
                    <input
                      value={editing.company || ""}
                      onChange={(e) => setEd("company", e.target.value)}
                      style={s.editInput}
                      placeholder="Company name"
                    />
                  </Field>
                </div>
              </div>

              <div style={s.editGroupTitle}>
                🪪 Licenses
                <span style={{ marginInlineStart: 8, fontSize: 12, fontWeight: 800, color: "#64748b" }}>
                  ({editing.licenses.length}) — each license is saved separately, with its own dates and images
                </span>
              </div>

              <datalist id="emirate-list-modal">
                {["Abu Dhabi", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah", "Al Ain"].map((em) =>
                  <option key={em} value={em} />)}
              </datalist>

              {editing.licenses.map((lic, li) => {
                const left = daysRemaining(lic.expiryDate);
                const imgUrls = lic.imageUrls || [];
                const tone = left == null ? "#64748b" : left < 0 ? "#991b1b" : left <= 30 ? "#9a3412" : "#166534";
                return (
                  <div key={lic._uid} id={`lic-${lic._uid}`} style={s.licCard}>
                    <div style={s.licHead}>
                      <span style={s.licNo}>License {li + 1}</span>
                      {(lic.emirate || lic.permitType) && (
                        <span style={{ fontWeight: 900, color: "#334155" }}>
                          {[lic.emirate, lic.permitType].filter(Boolean).join(" · ")}
                        </span>
                      )}
                      {left != null && (
                        <span style={{ fontWeight: 1000, color: tone }}>
                          {left < 0 ? `Expired ${Math.abs(left)} day(s) ago` : `${left} day(s) remaining`}
                        </span>
                      )}
                      <span style={{ flex: 1 }} />
                      <button
                        type="button"
                        onClick={() => removeLicenseDraft(lic._uid)}
                        disabled={saving}
                        style={s.imgDelBtn}
                        title="Remove this license"
                      >🗑 Remove</button>
                    </div>

                    <div style={s.editGrid}>
                      <Field label="Emirate">
                        <input
                          list="emirate-list-modal"
                          value={lic.emirate || ""}
                          onChange={(e) => setLic(lic._uid, "emirate", e.target.value)}
                          style={s.editInput}
                          placeholder="e.g. Dubai"
                        />
                      </Field>
                      <Field label="Trade License">
                        <input
                          value={lic.tradeLicense || ""}
                          onChange={(e) => setLic(lic._uid, "tradeLicense", e.target.value)}
                          style={{ ...s.editInput, fontFamily: "ui-monospace, Menlo, monospace" }}
                          placeholder="Trade license No."
                        />
                      </Field>
                      <Field label="Permit / License No">
                        <input
                          value={lic.permitNo || ""}
                          onChange={(e) => setLic(lic._uid, "permitNo", e.target.value)}
                          style={{ ...s.editInput, fontFamily: "ui-monospace, Menlo, monospace" }}
                          placeholder="Number on the permit"
                        />
                      </Field>
                      <Field label="Permit Type">
                        <input
                          value={lic.permitType || ""}
                          onChange={(e) => setLic(lic._uid, "permitType", e.target.value)}
                          style={s.editInput}
                          placeholder="e.g. Refrigerated transport"
                        />
                      </Field>
                      <Field label="Food Type">
                        <input
                          value={lic.foodType || ""}
                          onChange={(e) => setLic(lic._uid, "foodType", e.target.value)}
                          style={s.editInput}
                          placeholder="e.g. Chilled meat"
                        />
                      </Field>
                      <Field label="Issue Date">
                        <DateCell value={lic.issueDate} onChange={(v) => setLic(lic._uid, "issueDate", v)} style={s.editInput} />
                      </Field>
                      <Field label="Expiry Date">
                        <DateCell value={lic.expiryDate} onChange={(v) => setLic(lic._uid, "expiryDate", v)} style={s.editInput} />
                      </Field>
                    </div>

                    {/* Images of THIS license */}
                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontSize: 11, fontWeight: 950, letterSpacing: ".05em", textTransform: "uppercase", color: "#475569", marginBottom: 6 }}>
                        Images ({imgUrls.length}/{MAX_IMAGES})
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {imgUrls.map((url, ii) => (
                          <div key={ii} style={{ width: 120, borderRadius: 10, overflow: "hidden", border: "1px solid rgba(226,232,240,.95)", background: "#fff" }}>
                            <button
                              type="button"
                              onClick={() => openImage(url, `${editing.vehicleNo || ""} — License ${li + 1} — Image ${ii + 1}`)}
                              style={{ background: "none", border: "none", padding: 0, cursor: "pointer", display: "block", width: "100%" }}
                              title="View"
                            >
                              <img src={url} alt={`#${ii + 1}`} style={{ width: "100%", height: 80, objectFit: "cover", display: "block" }} />
                            </button>
                            <div style={{ display: "flex", gap: 4, padding: 4, background: "#f8fafc" }}>
                              <label style={{ ...s.imgReplaceBtn, flex: 1 }} title="Replace">
                                🔄
                                <input
                                  type="file"
                                  accept="image/*"
                                  style={{ display: "none" }}
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    e.target.value = "";
                                    if (f) replaceImageDraft(lic._uid, ii, f);
                                  }}
                                  disabled={saving}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => removeImageDraft(lic._uid, ii)}
                                style={{ ...s.imgDelBtn, flex: 1 }}
                                title="Remove"
                                disabled={saving}
                              >✕</button>
                            </div>
                          </div>
                        ))}
                        {imgUrls.length < MAX_IMAGES && (
                          <label style={{ ...s.imgAddBtn, width: 120, minHeight: 80 }}>
                            ➕ Image
                            <input
                              type="file"
                              accept="image/*"
                              style={{ display: "none" }}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = "";
                                if (f) addImageDraft(lic._uid, f);
                              }}
                              disabled={saving}
                            />
                          </label>
                        )}
                      </div>
                    </div>

                    <div style={{ marginTop: 12 }}>
                      <textarea
                        value={lic.remarks || ""}
                        onChange={(e) => setLic(lic._uid, "remarks", e.target.value)}
                        style={{ ...s.editInput, minHeight: 50, resize: "vertical", fontFamily: "inherit" }}
                        placeholder="Remarks for this license (optional)"
                      />
                    </div>
                  </div>
                );
              })}

              <button type="button" onClick={addLicenseDraft} disabled={saving} style={s.addLicBtn}>
                ➕ Add another license to this vehicle
              </button>
            </div>

            {/* Footer */}
            <div style={s.editFoot}>
              <button type="button" onClick={cancelEdit} disabled={saving} style={s.btnGhost}>✖ Cancel</button>
              <button type="button" onClick={saveEdit} disabled={saving} style={{ ...s.btnPrimary, minWidth: 140 }}>
                {saving ? "⏳ Saving…" : "💾 Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ✅ Modal */}
      {imgModal.open && (
        <div style={s.modalBackdrop} onClick={closeImage} role="presentation">
          <div style={s.modalCard} onClick={(e) => e.stopPropagation()} role="presentation">
            <div style={s.modalHead}>
              <div style={{ fontWeight: 950, color: "#0f172a" }}>
                🖼️ Preview {imgModal.title ? `— ${imgModal.title}` : ""}
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <a href={imgModal.url} target="_blank" rel="noopener noreferrer" style={s.btnModalAction} title="Open full size in new tab">
                  🔍 Full Size
                </a>
                <button
                  type="button"
                  style={s.btnModalAction}
                  title="Download image"
                  onClick={() => {
                    const ext = imgModal.url.split("?")[0].split(".").pop() || "jpg";
                    const name = (imgModal.title || "image").replace(/[^a-zA-Z0-9_-]/g, "_");
                    downloadImage(imgModal.url, `${name}.${ext}`);
                  }}
                >
                  ⬇️ Download
                </button>
                <button type="button" onClick={closeImage} style={s.btnDangerMini}>✖ Close</button>
              </div>
            </div>
            <div style={s.modalBody}>
              <img src={imgModal.url} alt="Approval" style={s.modalImg} onError={() => setMsg("❌ Failed to load image.")} />
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div style={s.topBar} className="av-no-print">
        <div style={s.brand}>
          <div style={s.textLogo} title="Al Mawashi">
            <span style={s.textLogoIcon}>🐄</span>
            <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.05 }}>
              <span style={s.textLogoTop}>AL MAWASHI</span>
              <span style={s.textLogoBottom}>Quality System</span>
            </div>
          </div>
          <div style={s.brandDivider} />
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <div style={s.title}>Vehicle Approvals</div>
            <div style={s.subTitle}>
              {loading ? "Loading…" : `${groups.length} vehicle(s) · ${shownLicenses} license(s)`}{" "}
              {q?.trim() ? <span style={{ color: "#64748b" }}>• filtered</span> : null}
            </div>
          </div>
        </div>
        <div style={{ flex: 1 }} />
        <div style={s.searchWrap}>
          <span style={s.searchIcon}>⌕</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search vehicle / license / company / emirate / dates…"
            style={s.searchIn}
            disabled={saving}
          />
          {q ? (
            <button type="button" onClick={() => setQ("")} style={s.pill} disabled={saving}>Clear</button>
          ) : (
            <span style={s.searchHint}>CTRL + F</span>
          )}
        </div>
        <button type="button" onClick={() => window.history.back()} style={s.btn} disabled={saving}>⬅ Back</button>
        <button type="button" onClick={refresh} style={s.btn} disabled={saving}>↻ Refresh</button>
        <button type="button" onClick={openNewVehicle} style={s.btnAdd} disabled={saving} title="Add a vehicle with its licenses">+ Add Vehicle</button>
        <button type="button" onClick={exportCsv} style={s.btn} disabled={saving || shownLicenses === 0} title="Export filtered to CSV">📊 Export CSV</button>
        <button type="button" onClick={handlePrint} style={s.btn} disabled={saving} title="Print">🖨️ Print</button>

        {/* ✅ Bell with badge */}
        <div style={{ position: "relative" }} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setBellOpen((b) => !b)}
            style={{
              ...s.btn,
              padding: "10px 12px",
              ...(expiryStats.urgent > 0 ? { background: "linear-gradient(180deg,#fee2e2,#fecaca)", borderColor: "#dc2626" } : {}),
            }}
            title={expiryStats.urgent > 0 ? `${expiryStats.urgent} urgent` : "No urgent expiries"}
          >
            🔔 {expiryStats.urgent > 0 && (
              <span style={{
                background: "#dc2626", color: "#fff", borderRadius: 999,
                padding: "1px 7px", fontSize: 11, fontWeight: 1000, marginLeft: 4,
                animation: "av-pulse 1.5s infinite",
              }}>{expiryStats.urgent}</span>
            )}
          </button>
          {bellOpen && (
            <div style={s.bellPanel} onClick={(e) => e.stopPropagation()}>
              <div style={{ fontWeight: 1000, fontSize: 13, color: "#0f172a", marginBottom: 10 }}>
                Upcoming expiries
              </div>
              {[
                { key: "expired", label: "Expired", arr: expiryStats.expired, color: "#dc2626", bg: "#fee2e2" },
                { key: "days7", label: "Within 7 days", arr: expiryStats.days7, color: "#9a3412", bg: "#ffedd5" },
                { key: "days30", label: "Within 30 days", arr: expiryStats.days30, color: "#92400e", bg: "#fef3c7" },
                { key: "days90", label: "Within 90 days", arr: expiryStats.days90, color: "#1e40af", bg: "#dbeafe" },
              ].map((g) => (
                <div key={g.key} style={{ marginBottom: 10 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontWeight: 900, color: g.color, fontSize: 12 }}>{g.label}</span>
                    <span style={{ background: g.bg, color: g.color, padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 900 }}>
                      {g.arr.length}
                    </span>
                  </div>
                  {g.arr.length > 0 ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 130, overflow: "auto" }}>
                      {g.arr.slice(0, 8).map((it, i) => (
                        <div key={i} style={{
                          display: "flex", justifyContent: "space-between", alignItems: "center",
                          padding: "6px 8px", background: "#f8fafc", borderRadius: 6, fontSize: 11,
                        }}>
                          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>
                            <strong>{it.r.vehicleNo || "—"}</strong>
                            {(() => {
                              const tag = [it.r.emirate, it.r.permitType].filter(Boolean).join(" · ") || it.r.tradeLicense;
                              return tag ? ` · ${tag}` : "";
                            })()}
                          </span>
                          <span style={{ color: g.color, fontWeight: 900 }}>
                            {it.d < 0 ? `${Math.abs(it.d)}d ago` : `${it.d}d`}
                          </span>
                        </div>
                      ))}
                      {g.arr.length > 8 && (
                        <div style={{ fontSize: 10, color: "#64748b", textAlign: "center", padding: 4 }}>
                          + {g.arr.length - 8} more
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ fontSize: 11, color: "#94a3b8", padding: "4px 8px" }}>None</div>
                  )}
                </div>
              ))}
              <button type="button" onClick={() => { setBellOpen(false); }} style={{ ...s.pill, width: "100%", marginTop: 4 }}>Close</button>
            </div>
          )}
        </div>
      </div>

      {/* ✅ KPI Dashboard */}
      <div style={s.kpiGrid} className="av-no-print">
        <KpiCard icon="🚚" label="Vehicles" value={kpis.vehicles} color="#0f172a" bg="linear-gradient(135deg,#fff,#f1f5f9)"
          hint={kpis.multi > 0 ? `${kpis.multi} with 2+ licenses` : undefined} />
        <KpiCard icon="🪪" label="Licenses" value={kpis.licenses} color="#334155" bg="linear-gradient(135deg,#f8fafc,#eef2ff)" />
        <KpiCard icon="✅" label="Active (>30d)" value={kpis.active} color="#166534" bg="linear-gradient(135deg,#dcfce7,#f0fdf4)"
          hint={`${kpis.complianceRate}% compliance`} />
        <KpiCard icon="⏰" label="Expiring ≤30d" value={kpis.expiringSoon} color="#92400e" bg="linear-gradient(135deg,#fef3c7,#fffbeb)"
          hint="Renew soon" onClick={() => setExpiryFilter(expiryFilter === "30d" ? "all" : "30d")} active={expiryFilter === "30d"} />
        <KpiCard icon="🚨" label="Expired" value={kpis.expired} color="#991b1b" bg="linear-gradient(135deg,#fee2e2,#fef2f2)"
          hint={kpis.expired > 0 ? "Action required" : "All good"}
          onClick={() => setExpiryFilter(expiryFilter === "expired" ? "all" : "expired")} active={expiryFilter === "expired"} />
        <KpiCard icon="📍" label="Emirates" value={kpis.emirates} color="#1e40af" bg="linear-gradient(135deg,#dbeafe,#eff6ff)" />
        <KpiCard icon="🏢" label="Companies" value={kpis.companies} color="#5b21b6" bg="linear-gradient(135deg,#e9d5ff,#faf5ff)" />
        <KpiCard icon="🖼️" label="With Images" value={kpis.withImg} color="#0e7490" bg="linear-gradient(135deg,#cffafe,#ecfeff)"
          hint={`${kpis.imgCoverage}% of licenses`} />
        {kpis.missingDate > 0 && (
          <KpiCard icon="❓" label="Missing Date" value={kpis.missingDate} color="#64748b" bg="linear-gradient(135deg,#f1f5f9,#f8fafc)" hint="Needs review" />
        )}
      </div>

      {/* ✅ Filters toolbar */}
      <div style={s.filtersBar} className="av-no-print">
        <span style={s.filterLabel}>🔎 Filters:</span>
        <select value={emirateFilter} onChange={(e) => setEmirateFilter(e.target.value)} style={s.select}>
          <option value="all">All emirates</option>
          {emirateOptions.map((em) => <option key={em} value={em}>{em}</option>)}
        </select>
        <select value={permitFilter} onChange={(e) => setPermitFilter(e.target.value)} style={s.select}>
          <option value="all">All permit types</option>
          {permitOptions.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <span style={s.filterLabel}>⇅ Sort:</span>
        <select value={sortKey} onChange={(e) => setSortKey(e.target.value)} style={s.select}>
          <option value="expiryDate">Expiry date</option>
          <option value="daysLeft">Days left</option>
          <option value="issueDate">Issue date</option>
          <option value="company">Company</option>
          <option value="emirate">Emirate</option>
          <option value="vehicleNo">Vehicle No</option>
        </select>
        <button type="button" onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))} style={s.pill}>
          {sortDir === "asc" ? "↑ Asc" : "↓ Desc"}
        </button>
        {anyFilter && (
          <button
            type="button"
            onClick={() => { setEmirateFilter("all"); setPermitFilter("all"); setExpiryFilter("all"); setQ(""); }}
            style={s.pillDanger}
          >✕ Clear all filters</button>
        )}
        <span style={{ flex: 1 }} />
        <span style={s.filterCount}>
          Showing <strong>{shownLicenses}</strong> / {rows.length} licenses · <strong>{groups.length}</strong> / {allByKey.size} vehicles
        </span>
      </div>

      {/* ✅ Expiry alert banner */}
      {(expiryStats.expired.length + expiryStats.days7.length + expiryStats.days30.length) > 0 && (
        <div style={s.banner}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 1000, color: "#0f172a", fontSize: 13 }}>⚠ Expiry alerts:</span>
            {expiryStats.expired.length > 0 && (
              <button type="button" onClick={() => setExpiryFilter(expiryFilter === "expired" ? "all" : "expired")}
                style={s.bChip("#dc2626", "#fee2e2", expiryFilter === "expired")}>
                🚨 {expiryStats.expired.length} EXPIRED
              </button>
            )}
            {expiryStats.days7.length > 0 && (
              <button type="button" onClick={() => setExpiryFilter(expiryFilter === "7d" ? "all" : "7d")}
                style={s.bChip("#9a3412", "#ffedd5", expiryFilter === "7d")}>
                ⏰ {expiryStats.days7.length} within 7 days
              </button>
            )}
            {expiryStats.days30.length > 0 && (
              <button type="button" onClick={() => setExpiryFilter(expiryFilter === "30d" ? "all" : "30d")}
                style={s.bChip("#92400e", "#fef3c7", expiryFilter === "30d")}>
                📅 {expiryStats.days30.length} within 30 days
              </button>
            )}
            {expiryStats.days90.length > 0 && (
              <button type="button" onClick={() => setExpiryFilter(expiryFilter === "90d" ? "all" : "90d")}
                style={s.bChip("#1e40af", "#dbeafe", expiryFilter === "90d")}>
                📆 {expiryStats.days90.length} within 90 days
              </button>
            )}
            {expiryFilter !== "all" && (
              <button type="button" onClick={() => setExpiryFilter("all")} style={{ ...s.pill, marginLeft: 4 }}>✕ Clear filter</button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div style={s.loading}>⏳ Loading…</div>
      ) : (
        <div style={s.card}>
          <div style={s.tableWrap}>
            <table style={s.table}>
              <thead>
                <tr>
                  <th style={s.thSticky}>#</th>
                  {cols.map((c) => {
                    const isSorted = c.sortable && sortKey === c.k;
                    return (
                      <th
                        key={c.k}
                        style={{ ...s.th, cursor: c.sortable ? "pointer" : "default", ...(c.k === "vehicleNo" ? { width: 170 } : {}) }}
                        onClick={() => c.sortable && toggleSort(c.k)}
                        title={c.sortable ? "Click to sort" : undefined}
                      >
                        <span style={s.thInner}>
                          <span style={s.thIco}>{c.ico}</span>
                          <span>{c.t}</span>
                          {c.sortable && (
                            <span style={{ opacity: isSorted ? 1 : 0.35, fontSize: 11 }}>
                              {isSorted ? (sortDir === "asc" ? "▲" : "▼") : "▲▼"}
                            </span>
                          )}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {groups.length ? (
                  groups.map((g, gi) => {
                    const n = g.items.length;
                    const hidden = g.all.length - n;
                    return g.items.map((r, li) => {
                      const left = daysRemaining(r?.expiryDate);
                      const imgUrls = r?.imageUrls || [];
                      const first = li === 0;
                      const td = first ? { ...s.td, ...s.groupTop } : s.td;
                      return (
                        <tr key={r._uid}>
                          {first && (
                            <td rowSpan={n} style={{ ...s.tdSticky, ...s.groupTop }}>{gi + 1}</td>
                          )}
                          {first && (
                            <td rowSpan={n} style={{ ...s.td, ...s.groupTop, ...s.vehCell }}>
                              <div style={s.mono}>{g.vehicleNo || "-"}</div>
                              <div style={s.licCount(g.all.length)}>
                                🪪 {g.all.length} license{g.all.length === 1 ? "" : "s"}
                                {hidden > 0 ? ` (${hidden} hidden by filter)` : ""}
                              </div>
                              <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap", marginTop: 6 }} className="av-no-print">
                                <button type="button" onClick={() => openVehicle(g.key, true)} style={s.miniAdd} disabled={saving} title="Add another license to this vehicle">
                                  + License
                                </button>
                                <button type="button" onClick={() => deleteVehicle(g)} style={s.miniDel} disabled={saving} title="Delete the vehicle and all its licenses">
                                  🗑
                                </button>
                              </div>
                            </td>
                          )}
                          {first && (
                            <td rowSpan={n} style={{ ...s.td, ...s.groupTop, whiteSpace: "normal" }}>
                              <span style={s.cellText}>{g.company || "-"}</span>
                            </td>
                          )}
                          <td style={td}><span style={s.cellText}>{r?.emirate || "-"}</span></td>
                          <td style={td}><span style={s.mono}>{r?.tradeLicense || "-"}</span></td>
                          <td style={td}><span style={s.mono}>{r?.permitNo || "-"}</span></td>
                          <td style={td}><span style={s.cellText}>{r?.permitType || "-"}</span></td>
                          <td style={td}><span style={s.cellText}>{r?.foodType || "-"}</span></td>
                          <td style={td}><span style={s.cellText}>{prettyDate(r?.issueDate) || "-"}</span></td>
                          <td style={td}><span style={s.cellText}>{prettyDate(r?.expiryDate) || "-"}</span></td>
                          <td style={td}>
                            <span style={s.badge(left)} title={left == null ? "No expiry date" : left < 0 ? `Expired ${Math.abs(left)} day(s) ago` : `${left} day(s) remaining`}>
                              {left == null ? "—" : left < 0 ? `${Math.abs(left)}d ago` : `${left}d`}
                            </span>
                          </td>
                          <td style={{ ...td, minWidth: 140 }}>
                            {imgUrls.length > 0 ? (
                              <div style={{ display: "flex", flexDirection: "column", gap: 5, alignItems: "center" }}>
                                {imgUrls.map((url, ii) => (
                                  <button
                                    key={ii}
                                    type="button"
                                    onClick={() => openImage(url, `${r.vehicleNo || r.tradeLicense || ""} — ${r.emirate || r.permitType || "License"} — Image ${ii + 1}`)}
                                    style={s.iconBtn}
                                    disabled={saving}
                                    title={`View image ${ii + 1}`}
                                  >
                                    <span style={s.iconBtnIco}>🖼️</span>
                                    <span style={s.iconBtnTxt}>Image {ii + 1}</span>
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <span style={s.muted}>No image</span>
                            )}
                          </td>
                          <td style={td}><span style={s.cellText}>{r?.remarks || "-"}</span></td>
                          <td style={td}>
                            <div style={s.actions}>
                              <button type="button" onClick={() => openVehicle(g.key)} style={s.btnGhost} disabled={saving}>✏ Edit</button>
                              <button type="button" onClick={() => deleteLicense(r)} style={s.btnDanger} disabled={saving} title="Delete this license only">🗑</button>
                            </div>
                          </td>
                        </tr>
                      );
                    });
                  })
                ) : (
                  <tr>
                    <td colSpan={cols.length + 1} style={s.empty}>No matching data.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {msg && <div style={s.msg}>{msg}</div>}
    </div>
  );
}

/* ===== Field — label + body wrapper for the edit modal ===== */
function Field({ label, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 11, fontWeight: 950, letterSpacing: ".05em", textTransform: "uppercase", color: "#475569" }}>{label}</span>
      {children}
    </label>
  );
}

/* =====================================================================
 * DateCell — robust date editor for the table.
 * - Stores ISO (YYYY-MM-DD) in state, but echoes input value as-is so
 *   the browser's native date input never "fights" the user's typing.
 * - Has a 📝 toggle button to switch between native picker and a plain
 *   text input that accepts YYYY-MM-DD, DD-MM-YYYY, or DD/MM/YYYY.
 * - On blur (text mode), the value is normalized via toIsoDate.
 * ===================================================================== */
function DateCell({ value, onChange, style }) {
  const [textMode, setTextMode] = useState(false);
  const [textVal, setTextVal] = useState(value || "");

  // Keep textVal in sync if the parent's value changes (e.g. cancel edit)
  useEffect(() => { setTextVal(value || ""); }, [value]);

  const wrap = { position: "relative", display: "flex", gap: 4, alignItems: "stretch" };
  const inStyle = { ...style, flex: 1 };
  const toggleBtn = {
    border: "1px solid rgba(148,163,184,.55)",
    background: textMode ? "#e0e7ff" : "linear-gradient(180deg,#fff,#f8fafc)",
    borderRadius: 10,
    padding: "0 8px",
    fontSize: 12,
    cursor: "pointer",
    fontWeight: 900,
    color: textMode ? "#3730a3" : "#0f172a",
    minWidth: 30,
  };

  if (textMode) {
    return (
      <div style={wrap}>
        <input
          type="text"
          value={textVal}
          onChange={(e) => setTextVal(e.target.value)}
          onBlur={() => {
            const iso = toIsoDate(textVal);
            if (iso) {
              setTextVal(iso);
              onChange(iso);
            } else if (!textVal.trim()) {
              onChange("");
            }
            // else: keep typed string, don't update parent (avoid wiping it)
          }}
          placeholder="YYYY-MM-DD or DD/MM/YYYY"
          style={inStyle}
          dir="ltr"
        />
        <button
          type="button"
          onClick={() => setTextMode(false)}
          style={toggleBtn}
          title="Use date picker"
        >📅</button>
      </div>
    );
  }

  return (
    <div style={wrap}>
      <input
        type="date"
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        style={inStyle}
        dir="ltr"
      />
      <button
        type="button"
        onClick={() => setTextMode(true)}
        style={toggleBtn}
        title="Type date manually"
      >📝</button>
    </div>
  );
}

/* ===== KPI Card component ===== */
function KpiCard({ icon, label, value, color, bg, hint, onClick, active }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      style={{
        background: active
          ? `linear-gradient(135deg, ${color}, ${color}dd)`
          : bg,
        color: active ? "#fff" : color,
        border: active ? `2px solid ${color}` : "1px solid rgba(226,232,240,.95)",
        borderRadius: 16,
        padding: "14px 16px",
        textAlign: "start",
        cursor: onClick ? "pointer" : "default",
        boxShadow: active ? `0 12px 24px ${color}55` : "0 8px 18px rgba(2,6,23,.08)",
        transition: "transform .15s ease, box-shadow .15s ease",
        display: "flex",
        flexDirection: "column",
        gap: 4,
        minWidth: 140,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 22 }}>{icon}</span>
        <span style={{ fontSize: 11, fontWeight: 900, letterSpacing: ".05em", textTransform: "uppercase", opacity: active ? 0.95 : 0.7 }}>{label}</span>
      </div>
      <div style={{ fontSize: 26, fontWeight: 1000, lineHeight: 1.1 }}>{value}</div>
      {hint && <div style={{ fontSize: 11, fontWeight: 800, opacity: active ? 0.95 : 0.7 }}>{hint}</div>}
    </button>
  );
}

/* ========== styles ========== */
const styles = {
  page: {
    direction: "ltr", padding: 16, minHeight: "100vh",
    background: "radial-gradient(1200px 700px at 12% 0%, rgba(59,130,246,.18), transparent 60%), radial-gradient(900px 520px at 88% 10%, rgba(168,85,247,.18), transparent 55%), radial-gradient(900px 600px at 50% 110%, rgba(16,185,129,.12), transparent 55%), linear-gradient(180deg,#0b1220 0%, #0b1220 140px, #f6f7fb 140px)",
  },
  topBar: { position: "relative", zIndex: 1000, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12, padding: 12, borderRadius: 18, background: "rgba(255,255,255,.92)", border: "1px solid rgba(226,232,240,.95)", boxShadow: "0 18px 50px rgba(2,6,23,.14)", backdropFilter: "blur(10px)" },
  brand: { display: "flex", alignItems: "center", gap: 10, minWidth: 320 },
  brandDivider: { width: 1, height: 34, background: "rgba(148,163,184,.45)" },
  textLogo: { display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 14, background: "linear-gradient(180deg,#ffffff,#f8fafc)", border: "1px solid rgba(226,232,240,.95)", boxShadow: "0 10px 24px rgba(15,23,42,.08)" },
  textLogoIcon: { width: 34, height: 34, borderRadius: 12, display: "grid", placeItems: "center", background: "linear-gradient(180deg, rgba(59,130,246,.14), rgba(168,85,247,.12))", border: "1px solid rgba(226,232,240,.95)", fontSize: 16 },
  textLogoTop: { fontWeight: 1000, letterSpacing: ".8px", color: "#0f172a", fontSize: 12 },
  textLogoBottom: { fontWeight: 800, letterSpacing: ".2px", color: "#64748b", fontSize: 11 },
  title: { fontWeight: 1000, color: "#0f172a", letterSpacing: ".2px", fontSize: 16 },
  subTitle: { fontWeight: 800, color: "#94a3b8", fontSize: 12 },
  searchWrap: { display: "flex", alignItems: "center", gap: 10, background: "rgba(255,255,255,.92)", border: "1px solid rgba(226,232,240,.95)", borderRadius: 16, padding: "10px 12px", minWidth: 360, boxShadow: "0 14px 30px rgba(2,6,23,.10)" },
  searchIcon: { fontSize: 16, opacity: 0.65, fontWeight: 900 },
  searchIn: { border: "none", outline: "none", width: "100%", fontWeight: 900, color: "#0f172a", background: "transparent" },
  searchHint: { padding: "6px 10px", borderRadius: 999, background: "rgba(148,163,184,.18)", color: "#64748b", fontWeight: 800, fontSize: 12, border: "1px solid rgba(148,163,184,.25)" },
  pill: { border: "1px solid rgba(148,163,184,.4)", background: "linear-gradient(180deg,#fff,#f8fafc)", borderRadius: 999, padding: "7px 10px", fontWeight: 950, cursor: "pointer" },
  btn: { border: "1px solid rgba(148,163,184,.55)", background: "linear-gradient(180deg,#fff,#f7f9ff)", borderRadius: 16, padding: "10px 12px", fontWeight: 950, cursor: "pointer", boxShadow: "0 12px 24px rgba(2,6,23,.08)" },
  btnAdd: { border: "1px solid rgba(22,163,74,.40)", background: "linear-gradient(180deg, rgba(34,197,94,1), rgba(22,163,74,1))", color: "#fff", borderRadius: 16, padding: "10px 14px", fontWeight: 1000, cursor: "pointer", boxShadow: "0 12px 24px rgba(22,163,74,.30)" },
  kpiGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: 10,
    marginBottom: 12,
  },
  filtersBar: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
    padding: "10px 14px",
    borderRadius: 16,
    background: "rgba(255,255,255,.92)",
    border: "1px solid rgba(226,232,240,.95)",
    boxShadow: "0 10px 24px rgba(2,6,23,.08)",
    marginBottom: 10,
    backdropFilter: "blur(10px)",
  },
  filterLabel: {
    fontWeight: 1000,
    color: "#0f172a",
    fontSize: 12,
    letterSpacing: ".03em",
  },
  filterCount: {
    fontSize: 12,
    color: "#475569",
    fontWeight: 800,
  },
  select: {
    border: "1px solid rgba(148,163,184,.55)",
    background: "linear-gradient(180deg,#fff,#f8fafc)",
    borderRadius: 999,
    padding: "7px 12px",
    fontWeight: 900,
    fontSize: 12,
    color: "#0f172a",
    cursor: "pointer",
    outline: "none",
  },
  pillDanger: {
    border: "1px solid rgba(220,38,38,.4)",
    background: "linear-gradient(180deg,#fee2e2,#fef2f2)",
    color: "#991b1b",
    borderRadius: 999,
    padding: "7px 12px",
    fontWeight: 1000,
    fontSize: 12,
    cursor: "pointer",
  },
  loading: { padding: 10, color: "#e2e8f0", fontWeight: 900 },
  card: { background: "rgba(255,255,255,.92)", borderRadius: 18, padding: 12, border: "1px solid rgba(226,232,240,.95)", boxShadow: "0 20px 60px rgba(2,6,23,.14)", backdropFilter: "blur(10px)" },
  tableWrap: { overflow: "auto", borderRadius: 16, border: "1px solid rgba(226,232,240,.95)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6)" },
  table: { width: "100%", borderCollapse: "separate", borderSpacing: 0, minWidth: 1650, tableLayout: "fixed", background: "linear-gradient(180deg,#ffffff, #fbfbff)" },
  thSticky: { position: "sticky", left: 0, zIndex: 3, padding: "12px 10px", textAlign: "center", fontWeight: 1000, borderBottom: "1px solid rgba(226,232,240,.95)", background: "linear-gradient(180deg,#0b1220,#0b1220)", color: "#fff", width: 56, whiteSpace: "nowrap" },
  th: { position: "sticky", top: 0, zIndex: 2, padding: "12px 10px", textAlign: "center", fontWeight: 1000, borderBottom: "1px solid rgba(226,232,240,.95)", background: "linear-gradient(180deg, rgba(15,23,42,.96), rgba(15,23,42,.92)), radial-gradient(700px 220px at 20% 0%, rgba(59,130,246,.22), transparent 60%)", color: "#fff", whiteSpace: "nowrap" },
  thInner: { display: "inline-flex", alignItems: "center", gap: 8, justifyContent: "center" },
  thIco: { opacity: 0.95 },
  tdSticky: { position: "sticky", left: 0, zIndex: 1, padding: "10px 8px", textAlign: "center", borderBottom: "1px solid rgba(226,232,240,.85)", background: "linear-gradient(180deg,#ffffff,#f8fafc)", fontWeight: 1000, color: "#0f172a" },
  td: { padding: "10px 8px", textAlign: "center", borderBottom: "1px solid rgba(226,232,240,.85)", background: "rgba(255,255,255,.75)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", verticalAlign: "middle" },
  cellText: { fontWeight: 850, color: "#0f172a" },
  mono: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace', fontWeight: 950, color: "#0f172a" },
  muted: { color: "#64748b", fontWeight: 800, fontSize: 12 },
  in: { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 14, border: "1px solid rgba(226,232,240,.95)", background: "linear-gradient(180deg,#ffffff,#f8fafc)", outline: "none", fontWeight: 900, boxShadow: "0 10px 18px rgba(2,6,23,.06)" },
  actions: { display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" },
  btnPrimary: { border: "1px solid rgba(22,163,74,.22)", background: "linear-gradient(180deg, rgba(34,197,94,1), rgba(22,163,74,1))", color: "#fff", borderRadius: 14, padding: "8px 10px", cursor: "pointer", fontWeight: 1000, boxShadow: "0 12px 22px rgba(22,163,74,.20)" },
  btnGhost: { border: "1px solid rgba(148,163,184,.55)", background: "linear-gradient(180deg,#fff,#f8fafc)", borderRadius: 14, padding: "8px 10px", cursor: "pointer", fontWeight: 950 },
  btnDanger: { border: "1px solid rgba(220,38,38,.20)", background: "linear-gradient(180deg, rgba(239,68,68,1), rgba(220,38,38,1))", color: "#fff", borderRadius: 14, padding: "8px 10px", cursor: "pointer", fontWeight: 1000, boxShadow: "0 12px 22px rgba(220,38,38,.20)" },
  iconBtn: { border: "1px solid rgba(148,163,184,.55)", background: "linear-gradient(180deg,#fff,#f8fafc)", borderRadius: 999, padding: "7px 12px", cursor: "pointer", fontWeight: 950, display: "inline-flex", alignItems: "center", gap: 8, boxShadow: "0 10px 18px rgba(2,6,23,.06)" },
  iconBtnIco: { fontSize: 14 },
  iconBtnTxt: { fontSize: 13 },
  msg: { marginTop: 10, fontWeight: 1000, padding: 12, borderRadius: 16, background: "rgba(255,255,255,.92)", border: "1px solid rgba(226,232,240,.95)", boxShadow: "0 16px 30px rgba(2,6,23,.10)" },
  badge: (n) => {
    const base = { padding: "7px 12px", borderRadius: 999, fontWeight: 1000, display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 64, border: "1px solid rgba(226,232,240,.9)", boxShadow: "0 10px 18px rgba(2,6,23,.06)" };
    if (n == null) return { ...base, background: "#f1f5f9", color: "#0f172a" };
    if (n < 0)     return { ...base, background: "#fee2e2", color: "#991b1b" };
    if (n <= 30)   return { ...base, background: "#ffedd5", color: "#9a3412" };
    return           { ...base, background: "#dcfce7", color: "#166534" };
  },
  modalBackdrop: { position: "fixed", inset: 0, background: "rgba(2,6,23,.65)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: 14 },
  modalCard: { width: "min(980px, 96vw)", maxHeight: "90vh", background: "#fff", borderRadius: 18, boxShadow: "0 24px 90px rgba(0,0,0,.45)", overflow: "hidden", display: "flex", flexDirection: "column", border: "1px solid rgba(226,232,240,.95)" },
  modalHead: { padding: 12, borderBottom: "1px solid rgba(226,232,240,.95)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, background: "linear-gradient(180deg,#ffffff,#f8fafc)" },
  modalBody: { padding: 12, overflow: "auto", background: "radial-gradient(800px 500px at 40% 20%, rgba(59,130,246,.18), transparent 60%), #0b1220", display: "flex", alignItems: "center", justifyContent: "center" },
  modalImg: { maxWidth: "100%", maxHeight: "78vh", borderRadius: 14, background: "#fff", border: "1px solid rgba(226,232,240,.35)" },

  /* ✅ NEW: modal action buttons (Full Size / Download) */
  btnModalAction: {
    textDecoration: "none",
    border: "1px solid rgba(148,163,184,.55)",
    background: "linear-gradient(180deg,#fff,#f8fafc)",
    borderRadius: 14,
    padding: "8px 12px",
    cursor: "pointer",
    fontWeight: 950,
    color: "#0f172a",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    fontSize: 13,
    boxShadow: "0 10px 18px rgba(2,6,23,.06)",
  },

  btnDangerMini: { border: "1px solid rgba(220,38,38,.25)", background: "linear-gradient(180deg, rgba(239,68,68,1), rgba(220,38,38,1))", color: "#fff", borderRadius: 14, padding: "8px 10px", cursor: "pointer", fontWeight: 1000 },
  empty: { padding: 14, color: "#64748b", textAlign: "center", fontWeight: 900 },

  /* ✅ Banner + chips */
  banner: {
    display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
    marginBottom: 10, padding: "10px 14px", borderRadius: 16,
    background: "linear-gradient(180deg,#fffbeb,#fef3c7)",
    border: "1px solid #fde68a",
    boxShadow: "0 8px 20px rgba(146, 64, 14, .12)",
  },
  bChip: (color, bg, active) => ({
    border: `1px solid ${active ? color : "rgba(148,163,184,.4)"}`,
    background: active ? color : bg,
    color: active ? "#fff" : color,
    borderRadius: 999,
    padding: "6px 12px",
    fontWeight: 1000,
    cursor: "pointer",
    fontSize: 12,
    boxShadow: active ? `0 6px 14px ${color}40` : "none",
    display: "inline-flex", alignItems: "center", gap: 4,
  }),

  /* ✅ Bell panel */
  bellPanel: {
    position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 9000,
    width: 320, maxHeight: 480, overflow: "auto",
    background: "#fff", border: "1px solid rgba(226,232,240,.95)", borderRadius: 14,
    boxShadow: "0 18px 48px rgba(2,6,23,.22)", padding: 14,
  },

  /* ✅ Image edit controls */
  imgRow: {
    display: "flex", alignItems: "center", gap: 4, justifyContent: "space-between",
    background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "4px 6px",
  },
  imgViewMini: {
    flex: 1, border: "1px solid rgba(148,163,184,.55)", background: "#fff",
    borderRadius: 8, padding: "4px 8px", cursor: "pointer", fontWeight: 900, fontSize: 11,
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 4,
  },
  imgReplaceBtn: {
    border: "1px solid rgba(59,130,246,.4)", background: "#eff6ff", color: "#1d4ed8",
    borderRadius: 8, padding: "4px 8px", cursor: "pointer", fontWeight: 900, fontSize: 12,
    display: "inline-flex", alignItems: "center", justifyContent: "center",
  },
  imgDelBtn: {
    border: "1px solid rgba(220,38,38,.3)", background: "#fee2e2", color: "#991b1b",
    borderRadius: 8, padding: "4px 8px", cursor: "pointer", fontWeight: 1000, fontSize: 12,
  },
  imgAddBtn: {
    border: "1px dashed #94a3b8", background: "linear-gradient(180deg,#f0f9ff,#e0f2fe)", color: "#0369a1",
    borderRadius: 10, padding: "8px 10px", cursor: "pointer", fontWeight: 900, fontSize: 12,
    textAlign: "center", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
  },

  /* ✅ Edit modal */
  editBackdrop: {
    position: "fixed", inset: 0, zIndex: 10000,
    background: "rgba(2,6,23,.55)",
    display: "flex", alignItems: "center", justifyContent: "center",
    padding: 16,
    backdropFilter: "blur(4px)",
  },
  editModal: {
    width: "min(820px, 96vw)", maxHeight: "92vh",
    background: "#fff", borderRadius: 20,
    display: "flex", flexDirection: "column",
    overflow: "hidden",
    boxShadow: "0 30px 80px rgba(0,0,0,.45)",
    border: "1px solid rgba(226,232,240,.95)",
  },
  editHead: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    gap: 10, padding: "16px 22px",
    background: "linear-gradient(180deg, #0b1220, #1e293b)",
    color: "#fff",
    borderBottom: "1px solid rgba(226,232,240,.12)",
  },
  editTitle: { fontSize: 17, fontWeight: 1000, letterSpacing: ".02em" },
  editSubtitle: { fontSize: 12, fontWeight: 800, opacity: 0.78, marginTop: 4 },
  editCloseX: {
    border: "1px solid rgba(255,255,255,.22)",
    background: "rgba(255,255,255,.08)", color: "#fff",
    borderRadius: 999, width: 36, height: 36,
    cursor: "pointer", fontWeight: 1000, fontSize: 16,
  },
  editBody: {
    padding: "18px 22px", overflowY: "auto", flex: 1,
    background: "linear-gradient(180deg, #f8fafc, #ffffff)",
  },
  editGroup: { marginBottom: 18 },
  licCard: {
    border: "1.5px solid #c7d2fe", borderRadius: 14, padding: 14, marginBottom: 12,
    background: "#fff", boxShadow: "0 6px 16px rgba(2,6,23,.06)", scrollMarginTop: 10,
  },
  licHead: { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 },
  licNo: { background: "#1e40af", color: "#fff", borderRadius: 999, padding: "3px 12px", fontWeight: 1000, fontSize: 12 },
  addLicBtn: {
    width: "100%", border: "1.5px dashed #6366f1", background: "linear-gradient(180deg,#eef2ff,#e0e7ff)",
    color: "#3730a3", borderRadius: 12, padding: "12px 14px", fontWeight: 1000, cursor: "pointer",
  },
  /* table: one vehicle = a block of license rows */
  groupTop: { borderTop: "2px solid #94a3b8" },
  vehCell: { whiteSpace: "normal", background: "linear-gradient(180deg,#f8fafc,#eef2ff)" },
  licCount: (n) => ({
    display: "inline-block", marginTop: 4, padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 900,
    background: n > 1 ? "#e0e7ff" : "#f1f5f9", color: n > 1 ? "#3730a3" : "#64748b",
  }),
  miniAdd: {
    border: "1px solid rgba(22,163,74,.4)", background: "#dcfce7", color: "#166534",
    borderRadius: 999, padding: "4px 10px", fontWeight: 1000, fontSize: 12, cursor: "pointer",
  },
  miniDel: {
    border: "1px solid rgba(220,38,38,.3)", background: "#fee2e2", color: "#991b1b",
    borderRadius: 999, padding: "4px 8px", fontWeight: 1000, fontSize: 12, cursor: "pointer",
  },
  editGroupTitle: {
    fontSize: 13, fontWeight: 1000, color: "#0f172a",
    marginBottom: 10, paddingBottom: 6,
    borderBottom: "2px dashed rgba(148,163,184,.35)",
  },
  editGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 12,
  },
  editInput: {
    width: "100%", boxSizing: "border-box",
    padding: "10px 14px", borderRadius: 12,
    border: "1.5px solid #e2e8f0",
    background: "#fff", outline: "none",
    fontWeight: 800, fontSize: 14,
    color: "#0f172a",
    transition: "border-color .15s, box-shadow .15s",
  },
  editFoot: {
    display: "flex", justifyContent: "flex-end", gap: 10,
    padding: "14px 22px",
    background: "#f8fafc",
    borderTop: "1px solid rgba(226,232,240,.95)",
  },
};