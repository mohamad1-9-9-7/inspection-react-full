// src/pages/car/pages/ApprovalsView.jsx
// /car/approvals-view — Vehicle Approvals as CAR CARDS.
// Every vehicle is one card; every license it holds is its own tile (kind,
// permit no, dates, days left, validity bar, images, renewal history).
// Features: fixed license kinds (required ones flagged as MISSING), Renew
// (old term kept in history), per-car alerts, print one car's file.
// Storage: approvalsStore.js (one item per license — unchanged for other pages).
import React, { useEffect, useMemo, useState } from "react";
import API_BASE from "../../../config/api";
import { getCurrentUser } from "../../../utils/perms";
import {
  loadApprovals, saveApprovals, normalizeKinds, kindOf, kindById, DEFAULT_LICENSE_KINDS,
} from "./approvalsStore";

const MAX_IMAGES = 5;
const EMIRATES = ["Dubai", "Abu Dhabi", "Al Ain", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"];

/* ========== images ========== */
async function uploadViaServer(file) {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${API_BASE}/api/images`, { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok || !(data.optimized_url || data.url)) throw new Error(data?.error || "Upload failed");
  return data.optimized_url || data.url;
}
async function deleteImage(url) {
  if (!url) return;
  try { await fetch(`${API_BASE}/api/images?url=${encodeURIComponent(url)}`, { method: "DELETE" }); } catch (err) { console.warn("ApprovalsView.jsx: ignored error", err); }
}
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
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

/* ========== dates ========== */
function parseDateSmart(s) {
  if (!s) return null;
  const str = String(s).trim();
  let m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) { const dt = new Date(+m[1], +m[2] - 1, +m[3]); return isNaN(dt) ? null : dt; }
  m = str.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (m) { const dt = new Date(+m[3], +m[2] - 1, +m[1]); return isNaN(dt) ? null : dt; }
  const dt = new Date(str);
  return isNaN(dt.getTime()) ? null : dt;
}
function isoOf(dt) {
  if (!dt) return "";
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}
const toIsoDate = (s) => isoOf(parseDateSmart(s));
function prettyDate(s) {
  const dt = parseDateSmart(s);
  if (!dt) return s ? String(s) : "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(dt.getDate()).padStart(2, "0")} ${months[dt.getMonth()]} ${dt.getFullYear()}`;
}
function daysRemaining(expiryStr) {
  const dt = parseDateSmart(expiryStr);
  if (!dt) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  dt.setHours(0, 0, 0, 0);
  return Math.round((dt - today) / 86400000);
}
function addDays(iso, n) {
  const dt = parseDateSmart(iso);
  if (!dt) return "";
  dt.setDate(dt.getDate() + n);
  return isoOf(dt);
}
function addYearMinusDay(iso) {
  const dt = parseDateSmart(iso);
  if (!dt) return "";
  dt.setFullYear(dt.getFullYear() + 1);
  dt.setDate(dt.getDate() - 1);
  return isoOf(dt);
}
/** % of the validity period already used (0..100), or null */
function usedPct(issue, expiry) {
  const a = parseDateSmart(issue), b = parseDateSmart(expiry);
  if (!a || !b || b <= a) return null;
  const now = new Date();
  return Math.max(0, Math.min(100, Math.round(((now - a) / (b - a)) * 100)));
}

/* ========== rows ========== */
let _uidCounter = 0;
const genUid = () => `r_${Date.now().toString(36)}_${(++_uidCounter).toString(36)}`;

function normalizeRow(r) {
  let imageUrls = [];
  if (Array.isArray(r?.imageUrls)) imageUrls = r.imageUrls.filter(Boolean).map((u) => String(u).trim());
  else if (r?.imageUrl) imageUrls = [String(r.imageUrl).trim()].filter(Boolean);
  const { imageUrl: _imageUrl, ...rest } = r || {};
  const t = (k) => String(r?.[k] || "").trim();
  return {
    ...rest, // keep any field another page writes
    _uid: r?._uid || genUid(),
    company: t("company"),
    emirate: t("emirate"),
    tradeLicense: t("tradeLicense"),
    vehicleNo: t("vehicleNo"),
    issueDate: toIsoDate(r?.issueDate),
    expiryDate: toIsoDate(r?.expiryDate),
    licenseKind: t("licenseKind"),
    permitNo: t("permitNo"),
    permitType: t("permitType"),
    foodType: t("foodType"),
    remarks: t("remarks"),
    imageUrls,
    history: Array.isArray(r?.history) ? r.history : [],
  };
}

const plateNorm = (s) => String(s || "").toUpperCase().replace(/[\s\-_./]/g, "");
const groupKeyOf = (r) => (plateNorm(r?.vehicleNo) ? `v:${plateNorm(r.vehicleNo)}` : `u:${r?._uid}`);
const licenseDupKey = (r) => [
  plateNorm(r.vehicleNo), r.licenseKind, r.tradeLicense, r.permitNo, r.emirate,
  r.permitType, r.foodType, r.issueDate, r.expiryDate,
].map((v) => String(v || "").trim().toLowerCase()).join("__");

function tone(d) {
  if (d == null) return { c: "#64748b", bg: "#f8fafc", bd: "#cbd5e1", label: "No expiry date" };
  if (d < 0) return { c: "#b91c1c", bg: "#fef2f2", bd: "#fca5a5", label: `Expired ${-d} day${d === -1 ? "" : "s"} ago` };
  if (d <= 30) return { c: "#b45309", bg: "#fffbeb", bd: "#fcd34d", label: `${d} day${d === 1 ? "" : "s"} left` };
  return { c: "#15803d", bg: "#f0fdf4", bd: "#86efac", label: `${d} days left` };
}
const STATUS = {
  action: { label: "Needs action", c: "#b91c1c", bg: "#fee2e2" },
  soon:   { label: "Expiring soon", c: "#b45309", bg: "#fef3c7" },
  check:  { label: "Check dates",   c: "#475569", bg: "#e2e8f0" },
  ok:     { label: "Compliant",     c: "#15803d", bg: "#dcfce7" },
};
const STATUS_RANK = { action: 0, soon: 1, check: 2, ok: 3 };

function toCsv(headers, rows) {
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return "﻿" + [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
}
function downloadBlob(content, filename) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const userName = () => {
  const u = getCurrentUser();
  return u?.name || u?.displayName || u?.fullName || u?.username || "";
};

/* ===================================================================== */
export default function ApprovalsView() {
  const [rows, setRows] = useState([]);
  const [kinds, setKinds] = useState(() => normalizeKinds(DEFAULT_LICENSE_KINDS));
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // all | action | soon | missing | ok
  const [kindFilter, setKindFilter] = useState("all");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [sortBy, setSortBy] = useState("urgent"); // urgent | plate | company | count
  const [highlight, setHighlight] = useState("");

  const [licModal, setLicModal] = useState(null);     // add / edit one license (or a new car)
  const [renewModal, setRenewModal] = useState(null); // renew one license
  const [carModal, setCarModal] = useState(null);     // rename plate / company
  const [kindsModal, setKindsModal] = useState(null); // manage license kinds
  const [histOpen, setHistOpen] = useState({});       // uid → bool
  const [imgModal, setImgModal] = useState(null);     // { url, title }

  const flash = (t, ms = 2600) => { setMsg(t); setTimeout(() => setMsg(""), ms); };

  const refresh = async () => {
    setLoading(true);
    try {
      const { items, kinds: k } = await loadApprovals();
      const seen = new Set();
      const clean = [];
      items.map(normalizeRow).forEach((r) => {
        const key = licenseDupKey(r);
        if (seen.has(key)) return;
        seen.add(key);
        clean.push(r);
      });
      setRows(clean);
      setKinds(k);
      setLoadFailed(false);
    } catch (e) {
      console.error(e);
      setLoadFailed(true);
      flash("❌ Could not load from the server — editing is locked until it loads.", 4000);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { refresh(); }, []);

  const anyModal = !!(licModal || renewModal || carModal || kindsModal || imgModal);
  useEffect(() => {
    if (!anyModal) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [anyModal]);

  /* save the whole register (licenses + kinds) */
  const persist = async (nextRows, nextKinds, okText) => {
    if (loadFailed) { flash("❌ Data not loaded — press Refresh first."); return false; }
    try {
      setSaving(true);
      setMsg("⏳ Saving…");
      await saveApprovals(nextRows, nextKinds || kinds);
      setRows(nextRows);
      if (nextKinds) setKinds(normalizeKinds(nextKinds));
      flash(okText || "✅ Saved.");
      return true;
    } catch (e) {
      console.error(e);
      flash("❌ Failed to save to the server.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  /* ========== cars ========== */
  const kindOrder = useMemo(() => new Map(kinds.map((k, i) => [k.id, i])), [kinds]);

  const cars = useMemo(() => {
    const byKey = new Map();
    rows.forEach((r) => {
      const k = groupKeyOf(r);
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(r);
    });
    return Array.from(byKey.entries()).map(([key, list]) => {
      const licenses = [...list].sort((a, b) => {
        const ka = kindOrder.get(kindOf(a, kinds)) ?? 99, kb = kindOrder.get(kindOf(b, kinds)) ?? 99;
        if (ka !== kb) return ka - kb;
        return (daysRemaining(a.expiryDate) ?? 1e9) - (daysRemaining(b.expiryDate) ?? 1e9);
      });
      const present = new Set(licenses.map((l) => kindOf(l, kinds)));
      const missing = kinds.filter((k) => k.required && !present.has(k.id));
      let worst = null, expired = 0, soon = 0, nodate = 0;
      licenses.forEach((l) => {
        const d = daysRemaining(l.expiryDate);
        if (d == null) { nodate++; return; }
        if (worst == null || d < worst) worst = d;
        if (d < 0) expired++;
        else if (d <= 30) soon++;
      });
      const status = expired || missing.length ? "action" : soon ? "soon" : nodate ? "check" : "ok";
      return {
        key,
        vehicleNo: licenses[0].vehicleNo,
        company: (licenses.find((l) => l.company) || licenses[0]).company,
        licenses, missing, worst, expired, soon, nodate, status, present,
      };
    });
  }, [rows, kinds, kindOrder]);

  const companies = useMemo(
    () => Array.from(new Set(cars.map((c) => c.company).filter(Boolean))).sort(),
    [cars]
  );

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let out = cars.filter((c) => {
      if (statusFilter === "action" && c.status !== "action") return false;
      if (statusFilter === "soon" && !c.soon) return false;
      if (statusFilter === "missing" && !c.missing.length) return false;
      if (statusFilter === "ok" && c.status !== "ok") return false;
      if (kindFilter !== "all" && !c.present.has(kindFilter)) return false;
      if (companyFilter !== "all" && c.company !== companyFilter) return false;
      if (needle) {
        const hay = [c.vehicleNo, c.company, ...c.licenses.flatMap((l) => [
          l.permitNo, l.tradeLicense, l.emirate, l.foodType, l.permitType, l.remarks,
          kindById(kinds, kindOf(l, kinds)).short, prettyDate(l.expiryDate),
        ])].filter(Boolean).join(" | ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    out = [...out].sort((a, b) => {
      if (sortBy === "plate") return a.vehicleNo.localeCompare(b.vehicleNo, undefined, { numeric: true });
      if (sortBy === "company") return (a.company || "~").localeCompare(b.company || "~") || a.vehicleNo.localeCompare(b.vehicleNo);
      if (sortBy === "count") return b.licenses.length - a.licenses.length;
      const r = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (r) return r;
      return (a.worst ?? 1e9) - (b.worst ?? 1e9);
    });
    return out;
  }, [cars, q, statusFilter, kindFilter, companyFilter, sortBy, kinds]);

  const kpi = useMemo(() => {
    const k = { cars: cars.length, licenses: rows.length, action: 0, soon: 0, missingCars: 0, missingSlots: 0, ok: 0, expired: 0 };
    cars.forEach((c) => {
      if (c.status === "action") k.action++;
      if (c.soon) k.soon++;
      if (c.missing.length) { k.missingCars++; k.missingSlots += c.missing.length; }
      if (c.status === "ok") k.ok++;
      k.expired += c.expired;
    });
    k.compliance = cars.length ? Math.round((k.ok / cars.length) * 100) : 0;
    return k;
  }, [cars, rows.length]);

  useEffect(() => {
    const base = "Vehicle Approvals";
    document.title = kpi.action ? `(${kpi.action} ⚠) ${base}` : base;
    return () => { document.title = base; };
  }, [kpi.action]);

  /* one line per car that needs action */
  const alerts = useMemo(() => cars
    .filter((c) => c.status === "action")
    .sort((a, b) => (a.worst ?? 1e9) - (b.worst ?? 1e9))
    .map((c) => {
      const parts = [];
      c.licenses.forEach((l) => {
        const d = daysRemaining(l.expiryDate);
        if (d != null && d < 0) parts.push(`${kindById(kinds, kindOf(l, kinds)).short} expired ${-d}d ago`);
      });
      c.missing.forEach((m) => parts.push(`missing ${m.short}`));
      return { car: c, text: parts.join(" · ") };
    }), [cars, kinds]);

  const goToCar = (key) => {
    setStatusFilter("all"); setKindFilter("all"); setCompanyFilter("all"); setQ("");
    setHighlight(key);
    setTimeout(() => {
      const el = document.getElementById(`car-${key}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
    setTimeout(() => setHighlight(""), 2600);
  };

  /* ========== license modal (add / edit / new car) ========== */
  const firstFreeKind = (car) => {
    const miss = car?.missing?.[0];
    if (miss) return miss.id;
    const free = kinds.find((k) => k.id !== "other" && !car?.present?.has(k.id));
    return free ? free.id : "other";
  };
  const blankLicense = (kindId) => normalizeRow({ licenseKind: kindId, emirate: kindById(kinds, kindId).emirate });

  const openNewCar = () => {
    const kindId = (kinds.find((k) => k.required) || kinds[0]).id;
    setLicModal({
      mode: "new-car", vehicleNo: "", company: companies[0] || "",
      draft: blankLicense(kindId), uploaded: [], toDelete: [],
    });
  };
  const openAddLicense = (car, kindId) => setLicModal({
    mode: "new", carKey: car.key, vehicleNo: car.vehicleNo, company: car.company,
    draft: blankLicense(kindId || firstFreeKind(car)), uploaded: [], toDelete: [],
  });
  const openEditLicense = (car, lic) => setLicModal({
    mode: "edit", carKey: car.key, vehicleNo: car.vehicleNo, company: car.company,
    draft: { ...lic, licenseKind: kindOf(lic, kinds), imageUrls: [...lic.imageUrls] }, uploaded: [], toDelete: [],
  });

  const setDraft = (k, v) => setLicModal((m) => (m ? { ...m, draft: { ...m.draft, [k]: v } } : m));
  const setDraftKind = (id) => setLicModal((m) => {
    if (!m) return m;
    const prevEm = kindById(kinds, m.draft.licenseKind).emirate;
    const nextEm = kindById(kinds, id).emirate;
    const emirate = !m.draft.emirate || m.draft.emirate === prevEm ? nextEm || m.draft.emirate : m.draft.emirate;
    return { ...m, draft: { ...m.draft, licenseKind: id, emirate } };
  });

  const closeLicModal = () => {
    (licModal?.uploaded || []).forEach(deleteImage);
    setLicModal(null);
  };

  const saveLicense = async () => {
    const m = licModal;
    if (!m) return;
    const vehicleNo = String(m.vehicleNo || "").trim();
    const company = String(m.company || "").trim();
    const d = m.draft;
    if (!vehicleNo) return flash("❌ Enter the vehicle number.");
    if (!d.licenseKind) return flash("❌ Choose the license kind.");
    if (!d.expiryDate) return flash("❌ Enter the expiry date of the license.");
    const item = normalizeRow({ ...d, vehicleNo, company });
    let next;
    if (m.mode === "edit") {
      next = rows.map((r) => (r._uid === item._uid ? item : r));
    } else {
      const key = groupKeyOf(item);
      const sameKind = rows.find((r) => groupKeyOf(r) === key && kindOf(r, kinds) === item.licenseKind);
      if (sameKind && !window.confirm(
        `${vehicleNo} already has a "${kindById(kinds, item.licenseKind).short}" license.\n` +
        `To replace an expiring one use "Renew" on it (keeps the history).\n\nAdd it as a separate license anyway?`
      )) return;
      const lastIdx = rows.reduce((acc, r, i) => (groupKeyOf(r) === key ? i : acc), -1);
      next = lastIdx < 0 ? [item, ...rows] : [...rows.slice(0, lastIdx + 1), item, ...rows.slice(lastIdx + 1)];
      // a new license brings the car's company along for every license
      if (company) next = next.map((r) => (groupKeyOf(r) === key && !r.company ? { ...r, company } : r));
    }
    const ok = await persist(next, null, m.mode === "edit" ? "✅ License updated." : `✅ License added to ${vehicleNo}.`);
    if (ok) {
      m.toDelete.forEach(deleteImage);
      setLicModal(null);
      if (m.mode !== "edit") setHighlight(groupKeyOf(item));
      setTimeout(() => setHighlight(""), 2600);
    }
  };

  /* images inside the license or renew modal (setter decides which) */
  const uploadInto = async (file, setter, count) => {
    if (!file) return;
    if (count >= MAX_IMAGES) return flash(`❌ Max ${MAX_IMAGES} images per license.`);
    try {
      setSaving(true);
      setMsg("⏳ Uploading image…");
      const url = await uploadViaServer(file);
      setter((m) => (m ? { ...m, uploaded: [...m.uploaded, url], draft: { ...m.draft, imageUrls: [...(m.draft.imageUrls || []), url] } } : m));
      flash("✅ Image added — press Save to keep it.", 1800);
    } catch (e) {
      console.error(e);
      flash("❌ Upload failed.");
    } finally {
      setSaving(false);
    }
  };
  const removeFrom = (idx, setter) => setter((m) => {
    if (!m) return m;
    const url = m.draft.imageUrls[idx];
    return { ...m, toDelete: [...(m.toDelete || []), url], draft: { ...m.draft, imageUrls: m.draft.imageUrls.filter((_, i) => i !== idx) } };
  });

  /* ========== renew ========== */
  const openRenew = (car, lic) => {
    const old = parseDateSmart(lic.expiryDate);
    const today = isoOf(new Date());
    const issue = old && daysRemaining(lic.expiryDate) >= -30 ? addDays(lic.expiryDate, 1) : today;
    setRenewModal({
      car, lic,
      draft: { issueDate: issue, expiryDate: addYearMinusDay(issue), permitNo: lic.permitNo, imageUrls: [], remarks: "" },
      uploaded: [], toDelete: [],
    });
  };
  const setRenew = (k, v) => setRenewModal((m) => {
    if (!m) return m;
    const draft = { ...m.draft, [k]: v };
    // moving the issue date moves the default one-year expiry with it
    if (k === "issueDate" && m.draft.expiryDate === addYearMinusDay(m.draft.issueDate)) draft.expiryDate = addYearMinusDay(v);
    return { ...m, draft };
  });
  const closeRenew = () => {
    (renewModal?.uploaded || []).forEach(deleteImage);
    setRenewModal(null);
  };
  const saveRenew = async () => {
    const m = renewModal;
    if (!m) return;
    const { lic, draft } = m;
    if (!draft.expiryDate) return flash("❌ Enter the new expiry date.");
    const oldExp = parseDateSmart(lic.expiryDate), newExp = parseDateSmart(draft.expiryDate);
    if (oldExp && newExp && newExp <= oldExp &&
      !window.confirm("The new expiry date is not later than the current one. Save anyway?")) return;
    const term = {
      issueDate: lic.issueDate, expiryDate: lic.expiryDate, permitNo: lic.permitNo,
      imageUrls: lic.imageUrls, remarks: lic.remarks,
      renewedAt: new Date().toISOString(), renewedBy: userName(),
    };
    const updated = {
      ...lic,
      licenseKind: kindOf(lic, kinds),
      issueDate: toIsoDate(draft.issueDate),
      expiryDate: toIsoDate(draft.expiryDate),
      permitNo: String(draft.permitNo || "").trim(),
      imageUrls: draft.imageUrls,
      remarks: String(draft.remarks || "").trim(),
      history: [term, ...(lic.history || [])],
    };
    const ok = await persist(
      rows.map((r) => (r._uid === lic._uid ? updated : r)), null,
      `✅ Renewed — valid until ${prettyDate(updated.expiryDate)}. Old term kept in history.`
    );
    if (ok) {
      m.toDelete.forEach(deleteImage);
      setRenewModal(null);
    }
  };

  /* ========== car rename / delete ========== */
  const saveCar = async () => {
    const m = carModal;
    const vehicleNo = String(m.vehicleNo || "").trim();
    const company = String(m.company || "").trim();
    if (!vehicleNo) return flash("❌ Enter the vehicle number.");
    const newKey = `v:${plateNorm(vehicleNo)}`;
    if (newKey !== m.key && cars.some((c) => c.key === newKey) &&
      !window.confirm(`${vehicleNo} already exists. Merge the two vehicles' licenses into one card?`)) return;
    const next = rows.map((r) => (groupKeyOf(r) === m.key ? { ...r, vehicleNo, company } : r));
    if (await persist(next, null, "✅ Vehicle updated.")) setCarModal(null);
  };

  const allImagesOf = (l) => [...(l.imageUrls || []), ...(l.history || []).flatMap((h) => h.imageUrls || [])];

  const deleteLicense = async (car, lic) => {
    const name = kindById(kinds, kindOf(lic, kinds)).short;
    if (!window.confirm(`Delete the "${name}" license of ${car.vehicleNo || "this vehicle"} (and its history)?`)) return;
    if (await persist(rows.filter((r) => r._uid !== lic._uid), null, "✅ License deleted.")) allImagesOf(lic).forEach(deleteImage);
  };
  const deleteCar = async (car) => {
    if (!window.confirm(`Delete vehicle ${car.vehicleNo || ""} and ALL ${car.licenses.length} of its licenses?`)) return;
    if (await persist(rows.filter((r) => groupKeyOf(r) !== car.key), null, "✅ Vehicle deleted.")) {
      car.licenses.flatMap(allImagesOf).forEach(deleteImage);
    }
  };

  /* ========== license kinds ========== */
  const openKinds = () => setKindsModal({ list: kinds.map((k) => ({ ...k })) });
  const setKindRow = (i, k, v) => setKindsModal((m) => ({ ...m, list: m.list.map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));
  const usedCount = (id) => rows.filter((r) => kindOf(r, kinds) === id).length;
  const saveKinds = async () => {
    const list = kindsModal.list.map((k) => ({ ...k, short: String(k.short || "").trim(), name: String(k.name || k.short || "").trim() }));
    if (list.some((k) => !k.short)) return flash("❌ Every kind needs a name.");
    // licenses keep the id they were saved with, so write it on old rows now
    const next = rows.map((r) => ({ ...r, licenseKind: r.licenseKind || kindOf(r, kinds) }));
    if (await persist(next, list, "✅ License kinds saved.")) setKindsModal(null);
  };

  /* ========== print one car ========== */
  const printCar = (car) => {
    const w = window.open("", "_blank");
    if (!w) return flash("❌ Allow pop-ups to print.");
    const lic = car.licenses.map((l) => {
      const d = daysRemaining(l.expiryDate);
      const t = tone(d);
      const k = kindById(kinds, kindOf(l, kinds));
      const imgs = (l.imageUrls || []).map((u) => `<img src="${escHtml(u)}"/>`).join("");
      const hist = (l.history || []).map((h) => `<tr><td>${escHtml(prettyDate(h.issueDate))}</td><td>${escHtml(prettyDate(h.expiryDate))}</td><td>${escHtml(h.permitNo || "")}</td><td>${escHtml(prettyDate(h.renewedAt))}${h.renewedBy ? " · " + escHtml(h.renewedBy) : ""}</td></tr>`).join("");
      return `<section class="lic" style="border-left-color:${t.c}">
        <h3>${escHtml(k.name)}</h3>
        <table class="kv"><tr>
          <td><b>Permit No</b>${escHtml(l.permitNo || "—")}</td><td><b>Emirate</b>${escHtml(l.emirate || "—")}</td>
          <td><b>Trade License</b>${escHtml(l.tradeLicense || "—")}</td><td><b>Food Type</b>${escHtml(l.foodType || "—")}</td>
        </tr><tr>
          <td><b>Permit Type</b>${escHtml(l.permitType || "—")}</td><td><b>Issue</b>${escHtml(prettyDate(l.issueDate) || "—")}</td>
          <td><b>Expiry</b>${escHtml(prettyDate(l.expiryDate) || "—")}</td><td><b>Status</b><span style="color:${t.c}">${escHtml(t.label)}</span></td>
        </tr></table>
        ${l.remarks ? `<p><b>Remarks:</b> ${escHtml(l.remarks)}</p>` : ""}
        ${imgs ? `<div class="imgs">${imgs}</div>` : ""}
        ${hist ? `<h4>Previous terms</h4><table class="hist"><tr><th>Issue</th><th>Expiry</th><th>Permit No</th><th>Renewed</th></tr>${hist}</table>` : ""}
      </section>`;
    }).join("");
    const missing = car.missing.length
      ? `<p class="miss">Missing required licenses: ${car.missing.map((m) => escHtml(m.name)).join(", ")}</p>` : "";
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Vehicle ${escHtml(car.vehicleNo)} — Licenses</title>
      <style>
        body{font-family:Segoe UI,Arial,sans-serif;color:#0f172a;margin:24px}
        header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #1e3a8a;padding-bottom:8px;margin-bottom:14px}
        h1{margin:0;font-size:24px;font-family:Consolas,monospace} h2{margin:0;font-size:14px;color:#475569;font-weight:600}
        .lic{border:1px solid #cbd5e1;border-left:6px solid;border-radius:8px;padding:10px 14px;margin-bottom:14px;page-break-inside:avoid}
        h3{margin:0 0 8px;font-size:16px} h4{margin:10px 0 4px;font-size:13px}
        table{border-collapse:collapse;width:100%} .kv td{padding:4px 6px;vertical-align:top;font-size:13px;width:25%} .kv b{display:block;font-size:10px;color:#64748b;text-transform:uppercase}
        .hist th,.hist td{border:1px solid #cbd5e1;padding:4px 6px;font-size:12px;text-align:left}
        .imgs{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px} .imgs img{width:220px;max-height:300px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px}
        .miss{color:#b91c1c;font-weight:700} footer{margin-top:18px;font-size:11px;color:#64748b}
      </style></head><body>
      <header><div><h1>${escHtml(car.vehicleNo)}</h1><h2>${escHtml(car.company || "")}</h2></div>
      <div style="text-align:right;font-size:12px">${car.licenses.length} license(s)<br/>Status: <b>${escHtml(STATUS[car.status].label)}</b></div></header>
      ${missing}${lic}
      <footer>Printed ${escHtml(prettyDate(isoOf(new Date())))}${userName() ? " by " + escHtml(userName()) : ""}</footer>
      </body></html>`);
    w.document.close();
    const imgs = Array.from(w.document.images);
    let left = imgs.length;
    const go = () => { try { w.focus(); w.print(); } catch (err) { console.warn("ApprovalsView.jsx: ignored error", err); } };
    if (!left) { setTimeout(go, 200); return; }
    const done = () => { left--; if (left <= 0) go(); };
    imgs.forEach((im) => { if (im.complete) done(); else { im.onload = done; im.onerror = done; } });
    setTimeout(() => { if (left > 0) { left = 0; go(); } }, 6000);
  };

  /* ========== CSV ========== */
  const exportCsv = () => {
    const headers = ["Vehicle No", "Company", "License Kind", "Permit No", "Emirate", "Trade License", "Permit Type",
      "Food Type", "Issue Date", "Expiry Date", "Days Left", "Status", "Previous Terms", "Remarks", "Images"];
    const data = shown.flatMap((c) => c.licenses.map((l) => {
      const d = daysRemaining(l.expiryDate);
      return [c.vehicleNo, c.company, kindById(kinds, kindOf(l, kinds)).name, l.permitNo, l.emirate, l.tradeLicense,
        l.permitType, l.foodType, prettyDate(l.issueDate), prettyDate(l.expiryDate), d ?? "", tone(d).label,
        (l.history || []).length, l.remarks, (l.imageUrls || []).join(" | ")];
    }));
    shown.forEach((c) => c.missing.forEach((m) => data.push([c.vehicleNo, c.company, m.name, "", m.emirate, "", "", "", "", "", "", "MISSING", "", "", ""])));
    downloadBlob(toCsv(headers, data), `vehicle-approvals_${isoOf(new Date())}.csv`);
    flash(`✅ Exported ${data.length} line(s).`);
  };

  const anyFilter = statusFilter !== "all" || kindFilter !== "all" || companyFilter !== "all" || !!q;
  const locked = saving || loadFailed;

  /* ===================================================================== */
  return (
    <div className="va va">
      <style>{VA_CSS}</style>

      {/* ── header ── */}
      <div className="va-top">
        <div className="va-brand">
          <span className="va-logo">🚚</span>
          <div>
            <div className="va-title">Vehicle Approvals</div>
            <div className="va-sub">
              {loading ? "Loading…" : `${kpi.cars} vehicles · ${kpi.licenses} licenses · each license tracked on its own`}
            </div>
          </div>
        </div>
        <span className="va-flex" />
        <button type="button" className="va-btn" onClick={() => window.history.back()}>⬅ Back</button>
        <button type="button" className="va-btn" onClick={refresh} disabled={saving}>↻ Refresh</button>
        <button type="button" className="va-btn" onClick={openKinds} disabled={locked}>⚙ License kinds</button>
        <button type="button" className="va-btn" onClick={exportCsv} disabled={!shown.length}>📊 Export CSV</button>
        <button type="button" className="va-btn primary" onClick={openNewCar} disabled={locked}>＋ Add vehicle</button>
      </div>

      {loadFailed && (
        <div className="va-alerts danger">
          ❌ The register could not be loaded from the server. Editing is locked so nothing is overwritten —
          <button type="button" className="va-btn sm" onClick={refresh}>Try again</button>
        </div>
      )}

      {/* ── KPIs ── */}
      <div className="va-kpis">
        <Kpi v={kpi.cars} l="Vehicles" h={`${kpi.licenses} licenses`} on={statusFilter === "all"} onClick={() => setStatusFilter("all")} />
        <Kpi v={kpi.action} l="Need action" h={`${kpi.expired} expired license(s)`} c="#b91c1c" on={statusFilter === "action"}
          onClick={() => setStatusFilter(statusFilter === "action" ? "all" : "action")} />
        <Kpi v={kpi.soon} l="Expiring ≤ 30 days" h="Plan the renewal" c="#b45309" on={statusFilter === "soon"}
          onClick={() => setStatusFilter(statusFilter === "soon" ? "all" : "soon")} />
        <Kpi v={kpi.missingCars} l="Missing a license" h={`${kpi.missingSlots} required license(s) missing`} c="#7c3aed" on={statusFilter === "missing"}
          onClick={() => setStatusFilter(statusFilter === "missing" ? "all" : "missing")} />
        <Kpi v={`${kpi.compliance}%`} l="Fully compliant" h={`${kpi.ok} of ${kpi.cars} vehicles`} c="#15803d" on={statusFilter === "ok"}
          onClick={() => setStatusFilter(statusFilter === "ok" ? "all" : "ok")} />
      </div>

      {/* ── alerts ── */}
      {alerts.length > 0 && (
        <div className="va-alerts">
          <b>🚨 {alerts.length} vehicle{alerts.length === 1 ? "" : "s"} need action:</b>
          {alerts.slice(0, 10).map((a) => (
            <button key={a.car.key} type="button" className="va-alert-chip" onClick={() => goToCar(a.car.key)} title="Show this vehicle">
              <span className="va-mono">{a.car.vehicleNo || "—"}</span> {a.text}
            </button>
          ))}
          {alerts.length > 10 && (
            <button type="button" className="va-btn sm" onClick={() => setStatusFilter("action")}>+{alerts.length - 10} more</button>
          )}
        </div>
      )}

      {/* ── toolbar ── */}
      <div className="va-bar">
        <div className="va-search">
          <span>⌕</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search plate, company, permit no, emirate…" />
          {q && <button type="button" className="va-x" onClick={() => setQ("")}>✕</button>}
        </div>
        <select className="va-select" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
          <option value="all">All license kinds</option>
          {kinds.map((k) => <option key={k.id} value={k.id}>Has: {k.short}</option>)}
        </select>
        {companies.length > 1 && (
          <select className="va-select" value={companyFilter} onChange={(e) => setCompanyFilter(e.target.value)}>
            <option value="all">All companies</option>
            {companies.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}
        <select className="va-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="urgent">Sort: most urgent first</option>
          <option value="plate">Sort: plate number</option>
          <option value="company">Sort: company</option>
          <option value="count">Sort: most licenses</option>
        </select>
        {anyFilter && (
          <button type="button" className="va-btn sm danger" onClick={() => { setQ(""); setStatusFilter("all"); setKindFilter("all"); setCompanyFilter("all"); }}>
            ✕ Clear filters
          </button>
        )}
        <span className="va-flex" />
        <span className="va-count">Showing <b>{shown.length}</b> of {cars.length} vehicles</span>
      </div>

      {/* ── car cards ── */}
      {loading ? (
        <div className="va-empty">⏳ Loading…</div>
      ) : !shown.length ? (
        <div className="va-empty">{cars.length ? "No vehicle matches the filters." : "No vehicles yet — press “＋ Add vehicle”."}</div>
      ) : (
        <div className="va-grid">
          {shown.map((car) => {
            const st = STATUS[car.status];
            return (
              <div key={car.key} id={`car-${car.key}`} className={`va-car${highlight === car.key ? " hl" : ""}`} style={{ borderTopColor: st.c }}>
                <div className="va-car-h">
                  <div style={{ minWidth: 0 }}>
                    <div className="va-plate">{car.vehicleNo || "No plate"}</div>
                    <div className="va-company">{car.company || "—"}</div>
                  </div>
                  <span className="va-flex" />
                  <span className="va-status" style={{ color: st.c, background: st.bg }}>{st.label}</span>
                </div>

                {/* required-kind coverage */}
                <div className="va-cov">
                  <span className="va-cov-n">🪪 {car.licenses.length} license{car.licenses.length === 1 ? "" : "s"}</span>
                  {kinds.filter((k) => k.required).map((k) => car.present.has(k.id) ? (
                    <span key={k.id} className="va-cov-ok">✓ {k.short}</span>
                  ) : (
                    <button key={k.id} type="button" className="va-cov-miss" disabled={locked}
                      onClick={() => openAddLicense(car, k.id)} title="Add this license">
                      ✗ Missing {k.short} — add
                    </button>
                  ))}
                </div>

                {/* one tile per license */}
                <div className="va-lics">
                  {car.licenses.map((l) => {
                    const d = daysRemaining(l.expiryDate);
                    const t = tone(d);
                    const k = kindById(kinds, kindOf(l, kinds));
                    const pct = usedPct(l.issueDate, l.expiryDate);
                    const hist = l.history || [];
                    return (
                      <div key={l._uid} className="va-lic" style={{ borderLeftColor: t.c, background: t.bg }}>
                        <div className="va-lic-h">
                          <span className="va-lic-k">{k.short}</span>
                          {k.required && <span className="va-req">required</span>}
                          <span className="va-flex" />
                          <span className="va-days" style={{ color: t.c }}>
                            {d == null ? "—" : d < 0 ? `-${-d}d` : `${d}d`}
                          </span>
                        </div>
                        <div className="va-lic-meta">
                          {l.permitNo && <span>No. <b className="va-mono">{l.permitNo}</b></span>}
                          {l.emirate && <span>📍 {l.emirate}</span>}
                          {l.foodType && <span>🥩 {l.foodType}</span>}
                          {l.permitType && <span>✅ {l.permitType}</span>}
                          {l.tradeLicense && <span>🧾 {l.tradeLicense}</span>}
                        </div>
                        <div className="va-dates">
                          <span>{prettyDate(l.issueDate) || "—"}</span>
                          <span className="va-arrow">→</span>
                          <b style={{ color: t.c }}>{prettyDate(l.expiryDate) || "no expiry date"}</b>
                          <span className="va-tone" style={{ color: t.c }}>{t.label}</span>
                        </div>
                        {pct != null && (
                          <div className="va-prog" title={`${pct}% of the validity period used`}>
                            <div style={{ width: `${pct}%`, background: t.c }} />
                          </div>
                        )}
                        {l.remarks && <div className="va-rem">📝 {l.remarks}</div>}
                        {(l.imageUrls || []).length > 0 && (
                          <div className="va-thumbs">
                            {l.imageUrls.map((u, i) => (
                              <button key={i} type="button" onClick={() => setImgModal({ url: u, title: `${car.vehicleNo} — ${k.short} — ${i + 1}` })}>
                                <img src={u} alt={`${k.short} ${i + 1}`} />
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="va-lic-a">
                          <button type="button" className="va-btn sm green" onClick={() => openRenew(car, l)} disabled={locked} title="New term — the current one moves to history">⟳ Renew</button>
                          <button type="button" className="va-btn sm" onClick={() => openEditLicense(car, l)} disabled={locked}>✏ Edit</button>
                          {hist.length > 0 && (
                            <button type="button" className="va-btn sm" onClick={() => setHistOpen((h) => ({ ...h, [l._uid]: !h[l._uid] }))}>
                              🕘 {hist.length} previous
                            </button>
                          )}
                          <span className="va-flex" />
                          <button type="button" className="va-btn sm danger" onClick={() => deleteLicense(car, l)} disabled={locked} title="Delete this license">🗑</button>
                        </div>
                        {histOpen[l._uid] && hist.length > 0 && (
                          <div className="va-hist">
                            {hist.map((h, i) => (
                              <div key={i} className="va-hist-r">
                                <span>{prettyDate(h.issueDate) || "—"} → <b>{prettyDate(h.expiryDate) || "—"}</b></span>
                                {h.permitNo && <span className="va-mono">{h.permitNo}</span>}
                                <span className="va-muted">renewed {prettyDate(h.renewedAt)}{h.renewedBy ? ` · ${h.renewedBy}` : ""}</span>
                                {(h.imageUrls || []).map((u, j) => (
                                  <button key={j} type="button" className="va-link" onClick={() => setImgModal({ url: u, title: `${car.vehicleNo} — ${k.short} — previous ${j + 1}` })}>🖼 {j + 1}</button>
                                ))}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="va-car-a">
                  <button type="button" className="va-btn sm primary" onClick={() => openAddLicense(car)} disabled={locked}>＋ License</button>
                  <button type="button" className="va-btn sm" onClick={() => printCar(car)}>🖨 Print file</button>
                  <button type="button" className="va-btn sm" onClick={() => setCarModal({ key: car.key, vehicleNo: car.vehicleNo, company: car.company })} disabled={locked}>✏ Vehicle</button>
                  <span className="va-flex" />
                  <button type="button" className="va-btn sm danger" onClick={() => deleteCar(car)} disabled={locked}>🗑 Vehicle</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ══════════ license modal ══════════ */}
      {licModal && (
        <Modal
          title={licModal.mode === "new-car" ? "＋ New vehicle" : licModal.mode === "new" ? `＋ New license — ${licModal.vehicleNo}` : `✏ Edit license — ${licModal.vehicleNo}`}
          onClose={closeLicModal} saving={saving} onSave={saveLicense}
          saveText={licModal.mode === "edit" ? "💾 Save license" : "💾 Add license"}
        >
          {licModal.mode === "new-car" && (
            <div className="va-sec">
              <div className="va-sec-t">🚚 Vehicle</div>
              <div className="va-grid2">
                <F label="Vehicle No *">
                  <input className="va-in va-mono" value={licModal.vehicleNo} autoFocus placeholder="e.g. 14298-E"
                    onChange={(e) => setLicModal((m) => ({ ...m, vehicleNo: e.target.value }))} />
                </F>
                <F label="Company">
                  <input className="va-in" list="va-companies" value={licModal.company} placeholder="Company name"
                    onChange={(e) => setLicModal((m) => ({ ...m, company: e.target.value }))} />
                  <datalist id="va-companies">{companies.map((c) => <option key={c} value={c} />)}</datalist>
                </F>
              </div>
              {cars.some((c) => c.key === `v:${plateNorm(licModal.vehicleNo)}`) && (
                <div className="va-note">This plate already exists — the license will be added to that vehicle.</div>
              )}
            </div>
          )}
          <div className="va-sec">
            <div className="va-sec-t">🪪 License</div>
            <div className="va-kinds">
              {kinds.map((k) => {
                const car = cars.find((c) => c.key === licModal.carKey);
                const has = car && car.present.has(k.id) && !(licModal.mode === "edit" && kindOf(licModal.draft, kinds) === k.id);
                return (
                  <button key={k.id} type="button"
                    className={`va-kind${licModal.draft.licenseKind === k.id ? " on" : ""}`}
                    onClick={() => setDraftKind(k.id)} title={k.name}>
                    {k.short}{k.required ? " *" : ""}{has ? " ✓" : ""}
                  </button>
                );
              })}
            </div>
            <div className="va-muted" style={{ margin: "4px 0 10px" }}>
              {kindById(kinds, licModal.draft.licenseKind).name}{" "}
              <span>(* required on every vehicle · ✓ this vehicle already has one)</span>
            </div>
            <div className="va-grid2">
              <F label="Permit / License No">
                <input className="va-in va-mono" value={licModal.draft.permitNo} onChange={(e) => setDraft("permitNo", e.target.value)} placeholder="Number on the permit" />
              </F>
              <F label="Emirate">
                <input className="va-in" list="va-emirates" value={licModal.draft.emirate} onChange={(e) => setDraft("emirate", e.target.value)} />
                <datalist id="va-emirates">{EMIRATES.map((x) => <option key={x} value={x} />)}</datalist>
              </F>
              <F label="Issue date">
                <DateCell value={licModal.draft.issueDate} onChange={(v) => setDraft("issueDate", v)} />
              </F>
              <F label="Expiry date *">
                <DateCell value={licModal.draft.expiryDate} onChange={(v) => setDraft("expiryDate", v)} />
              </F>
              <F label="Food type">
                <input className="va-in" value={licModal.draft.foodType} onChange={(e) => setDraft("foodType", e.target.value)} placeholder="e.g. Chilled & frozen meat" />
              </F>
              <F label="Permit type">
                <input className="va-in" value={licModal.draft.permitType} onChange={(e) => setDraft("permitType", e.target.value)} placeholder="e.g. Refrigerated transport" />
              </F>
              <F label="Trade license">
                <input className="va-in va-mono" value={licModal.draft.tradeLicense} onChange={(e) => setDraft("tradeLicense", e.target.value)} />
              </F>
            </div>
            {licModal.draft.issueDate && !licModal.draft.expiryDate && (
              <button type="button" className="va-btn sm" style={{ marginTop: 8 }}
                onClick={() => setDraft("expiryDate", addYearMinusDay(licModal.draft.issueDate))}>
                Set expiry to 1 year after issue
              </button>
            )}
          </div>
          <ImagesEditor
            urls={licModal.draft.imageUrls || []} saving={saving}
            onAdd={(f) => uploadInto(f, setLicModal, (licModal.draft.imageUrls || []).length)}
            onRemove={(i) => removeFrom(i, setLicModal)}
            onView={(u, i) => setImgModal({ url: u, title: `License image ${i + 1}` })}
          />
          <div className="va-sec">
            <div className="va-sec-t">📝 Remarks</div>
            <textarea className="va-in" rows={2} value={licModal.draft.remarks} onChange={(e) => setDraft("remarks", e.target.value)} placeholder="Optional" />
          </div>
          {licModal.mode === "edit" && (licModal.draft.history || []).length > 0 && (
            <div className="va-note">🕘 {licModal.draft.history.length} previous term(s) are kept with this license. To start a new term use “⟳ Renew” instead of editing the dates.</div>
          )}
        </Modal>
      )}

      {/* ══════════ renew modal ══════════ */}
      {renewModal && (() => {
        const { car, lic, draft } = renewModal;
        const k = kindById(kinds, kindOf(lic, kinds));
        return (
          <Modal title={`⟳ Renew — ${k.short} · ${car.vehicleNo}`} onClose={closeRenew} saving={saving} onSave={saveRenew} saveText="💾 Save renewal">
            <div className="va-cur">
              <div className="va-muted">Current term (moves to history)</div>
              <div><b>{prettyDate(lic.issueDate) || "—"}</b> → <b>{prettyDate(lic.expiryDate) || "—"}</b>
                {lic.permitNo && <> · No. <span className="va-mono">{lic.permitNo}</span></>}
                {" · "}<span style={{ color: tone(daysRemaining(lic.expiryDate)).c }}>{tone(daysRemaining(lic.expiryDate)).label}</span>
              </div>
            </div>
            <div className="va-sec">
              <div className="va-sec-t">New term</div>
              <div className="va-grid2">
                <F label="New issue date"><DateCell value={draft.issueDate} onChange={(v) => setRenew("issueDate", v)} /></F>
                <F label="New expiry date *"><DateCell value={draft.expiryDate} onChange={(v) => setRenew("expiryDate", v)} /></F>
                <F label="Permit / License No">
                  <input className="va-in va-mono" value={draft.permitNo} onChange={(e) => setRenew("permitNo", e.target.value)} />
                </F>
              </div>
              <div className="va-quick">
                Quick expiry:
                {[6, 12, 24].map((mths) => (
                  <button key={mths} type="button" className="va-btn sm" onClick={() => {
                    const dt = parseDateSmart(draft.issueDate) || new Date();
                    dt.setMonth(dt.getMonth() + mths);
                    dt.setDate(dt.getDate() - 1);
                    setRenew("expiryDate", isoOf(dt));
                  }}>{mths} months</button>
                ))}
              </div>
            </div>
            <ImagesEditor
              title="🖼 New permit image(s)"
              urls={draft.imageUrls} saving={saving}
              onAdd={(f) => uploadInto(f, setRenewModal, draft.imageUrls.length)}
              onRemove={(i) => removeFrom(i, setRenewModal)}
              onView={(u, i) => setImgModal({ url: u, title: `New permit ${i + 1}` })}
            />
            <div className="va-sec">
              <div className="va-sec-t">📝 Remarks</div>
              <textarea className="va-in" rows={2} value={draft.remarks} onChange={(e) => setRenew("remarks", e.target.value)} placeholder="Optional" />
            </div>
          </Modal>
        );
      })()}

      {/* ══════════ vehicle modal ══════════ */}
      {carModal && (
        <Modal title="✏ Vehicle" onClose={() => setCarModal(null)} saving={saving} onSave={saveCar} saveText="💾 Save vehicle" narrow>
          <div className="va-grid2">
            <F label="Vehicle No *">
              <input className="va-in va-mono" value={carModal.vehicleNo} autoFocus onChange={(e) => setCarModal((m) => ({ ...m, vehicleNo: e.target.value }))} />
            </F>
            <F label="Company">
              <input className="va-in" list="va-companies2" value={carModal.company} onChange={(e) => setCarModal((m) => ({ ...m, company: e.target.value }))} />
              <datalist id="va-companies2">{companies.map((c) => <option key={c} value={c} />)}</datalist>
            </F>
          </div>
          <div className="va-note">Applies to every license of this vehicle.</div>
        </Modal>
      )}

      {/* ══════════ kinds modal ══════════ */}
      {kindsModal && (
        <Modal title="⚙ License kinds" onClose={() => setKindsModal(null)} saving={saving} onSave={saveKinds} saveText="💾 Save kinds">
          <div className="va-note">
            The licenses your vehicles can hold. Tick <b>Required</b> for the ones every vehicle must have — a vehicle without one is flagged “Missing”.
          </div>
          <div className="va-kind-rows">
            <div className="va-kind-row head">
              <span>Short name</span><span>Full name</span><span>Emirate</span><span>Required</span><span />
            </div>
            {kindsModal.list.map((k, i) => (
              <div key={k.id} className="va-kind-row">
                <input className="va-in" value={k.short} onChange={(e) => setKindRow(i, "short", e.target.value)} />
                <input className="va-in" value={k.name} onChange={(e) => setKindRow(i, "name", e.target.value)} />
                <input className="va-in" list="va-emirates-k" value={k.emirate} onChange={(e) => setKindRow(i, "emirate", e.target.value)} />
                <label className="va-chk"><input type="checkbox" checked={!!k.required} onChange={(e) => setKindRow(i, "required", e.target.checked)} /> Required</label>
                {k.id === "other" ? <span className="va-muted">fixed</span> : (
                  <button type="button" className="va-btn sm danger" onClick={() => {
                    const n = usedCount(k.id);
                    if (n && !window.confirm(`${n} license(s) use "${k.short}". They will show as "Other". Remove the kind?`)) return;
                    setKindsModal((m) => ({ ...m, list: m.list.filter((_, j) => j !== i) }));
                  }}>🗑</button>
                )}
              </div>
            ))}
            <datalist id="va-emirates-k">{EMIRATES.map((x) => <option key={x} value={x} />)}</datalist>
          </div>
          <button type="button" className="va-btn sm primary" style={{ marginTop: 10 }}
            onClick={() => setKindsModal((m) => ({ ...m, list: [...m.list.filter((k) => k.id !== "other"), { id: `k_${genUid()}`, short: "", name: "", emirate: "", required: false }, ...m.list.filter((k) => k.id === "other")] }))}>
            ＋ Add kind
          </button>
        </Modal>
      )}

      {/* ══════════ image preview ══════════ */}
      {imgModal && (
        <div className="va-modal-bg" style={{ zIndex: 10050 }} onClick={() => setImgModal(null)} role="presentation">
          <div className="va-img-card" onClick={(e) => e.stopPropagation()} role="presentation">
            <div className="va-modal-h">
              <div className="va-modal-t">🖼 {imgModal.title}</div>
              <span className="va-flex" />
              <a className="va-btn sm" href={imgModal.url} target="_blank" rel="noopener noreferrer">🔍 Full size</a>
              <button type="button" className="va-btn sm" onClick={() => {
                const ext = imgModal.url.split("?")[0].split(".").pop() || "jpg";
                downloadImage(imgModal.url, `${(imgModal.title || "image").replace(/[^a-zA-Z0-9_-]/g, "_")}.${ext}`);
              }}>⬇ Download</button>
              <button type="button" className="va-btn sm danger" onClick={() => setImgModal(null)}>✕</button>
            </div>
            <div className="va-img-body"><img src={imgModal.url} alt="" /></div>
          </div>
        </div>
      )}

      {msg && <div className="va-toast">{msg}</div>}
    </div>
  );
}

/* ========== small parts ========== */
function Kpi({ v, l, h, c = "#1e3a8a", on, onClick }) {
  return (
    <button type="button" className={`va-kpi${on ? " on" : ""}`} onClick={onClick} style={on ? { borderColor: c, boxShadow: `0 0 0 3px ${c}22` } : undefined}>
      <span className="va-kpi-l">{l}</span>
      <span className="va-kpi-v" style={{ color: c }}>{v}</span>
      {h && <span className="va-kpi-h">{h}</span>}
    </button>
  );
}

function F({ label, children }) {
  return (
    <label className="va-f">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Modal({ title, children, onClose, onSave, saving, saveText, narrow }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !saving) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);
  return (
    <div className="va-modal-bg" onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }} role="presentation">
      <div className="va-modal" style={narrow ? { width: "min(560px, 96vw)" } : undefined}>
        <div className="va-modal-h">
          <div className="va-modal-t">{title}</div>
          <span className="va-flex" />
          <button type="button" className="va-btn sm" onClick={onClose} disabled={saving} title="Close (Esc)">✕</button>
        </div>
        <div className="va-modal-b">{children}</div>
        <div className="va-modal-f">
          <button type="button" className="va-btn" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="button" className="va-btn primary" onClick={onSave} disabled={saving}>{saving ? "⏳ Saving…" : saveText}</button>
        </div>
      </div>
    </div>
  );
}

function ImagesEditor({ urls, onAdd, onRemove, onView, saving, title = "🖼 Images" }) {
  return (
    <div className="va-sec">
      <div className="va-sec-t">{title} <span className="va-muted">({urls.length}/{MAX_IMAGES})</span></div>
      <div className="va-imgs">
        {urls.map((u, i) => (
          <div key={u + i} className="va-img">
            <button type="button" onClick={() => onView(u, i)}><img src={u} alt={`#${i + 1}`} /></button>
            <button type="button" className="va-img-x" onClick={() => onRemove(i)} disabled={saving} title="Remove">✕</button>
          </div>
        ))}
        {urls.length < MAX_IMAGES && (
          <label className="va-img-add">
            ＋ Image
            <input type="file" accept="image/*" style={{ display: "none" }} disabled={saving}
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onAdd(f); }} />
          </label>
        )}
      </div>
    </div>
  );
}

/* Date input that also accepts typed DD/MM/YYYY (📝 toggles). */
function DateCell({ value, onChange }) {
  const [textMode, setTextMode] = useState(false);
  const [textVal, setTextVal] = useState(value || "");
  useEffect(() => { setTextVal(value || ""); }, [value]);
  return (
    <div className="va-date">
      {textMode ? (
        <input
          className="va-in" type="text" dir="ltr" value={textVal} placeholder="DD/MM/YYYY"
          onChange={(e) => setTextVal(e.target.value)}
          onBlur={() => {
            const iso = toIsoDate(textVal);
            if (iso) { setTextVal(iso); onChange(iso); } else if (!textVal.trim()) onChange("");
          }}
        />
      ) : (
        <input className="va-in" type="date" dir="ltr" value={value || ""} onChange={(e) => onChange(e.target.value)} />
      )}
      <button type="button" className="va-btn sm" onClick={() => setTextMode((t) => !t)} title={textMode ? "Use date picker" : "Type the date"}>
        {textMode ? "📅" : "📝"}
      </button>
    </div>
  );
}

/* ========== styles (doubled class beats globals.css #root * sizes) ========== */
const fs = (n) => `calc(${n}px * var(--app-fs, 1)) !important`;
const VA_CSS = `
#root .va.va{direction:ltr;min-height:100vh;padding:16px;background:linear-gradient(180deg,#eaf3ff 0,#f5f9ff 260px,#fbfdff 100%);color:#1e293b}
#root .va.va *{box-sizing:border-box}
#root .va.va .va-flex{flex:1}
#root .va.va .va-mono{font-family:ui-monospace,Consolas,Menlo,monospace}
#root .va.va .va-muted{color:#64748b;font-size:${fs(12)}}
#root .va.va .va-top,#root .va.va .va-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#fff;border:1px solid #dbeafe;border-radius:16px;padding:12px 14px;box-shadow:0 6px 18px rgba(30,64,175,.06);margin-bottom:12px}
#root .va.va .va-brand{display:flex;align-items:center;gap:12px}
#root .va.va .va-logo{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:#dbeafe;font-size:${fs(22)}}
#root .va.va .va-title{font-size:${fs(20)};font-weight:900;color:#0f2a5c}
#root .va.va .va-sub{font-size:${fs(12.5)};color:#64748b}
#root .va.va .va-btn{display:inline-flex;align-items:center;gap:5px;border:1px solid #cbd5e1;background:#fff;color:#1e293b;border-radius:10px;padding:8px 12px;font-weight:800;font-size:${fs(13)};cursor:pointer;text-decoration:none;white-space:nowrap}
#root .va.va .va-btn:hover:not(:disabled){background:#f1f5f9}
#root .va.va .va-btn:disabled{opacity:.5;cursor:not-allowed}
#root .va.va .va-btn.sm{padding:5px 9px;font-size:${fs(12)};border-radius:8px}
#root .va.va .va-btn.primary{background:#2563eb;border-color:#2563eb;color:#fff}
#root .va.va .va-btn.primary:hover:not(:disabled){background:#1d4ed8}
#root .va.va .va-btn.green{background:#ecfdf5;border-color:#86efac;color:#15803d}
#root .va.va .va-btn.danger{background:#fff5f5;border-color:#fecaca;color:#b91c1c}
#root .va.va .va-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:12px}
#root .va.va .va-kpi{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;background:#fff;border:1.5px solid #e2e8f0;border-radius:14px;padding:12px 14px;cursor:pointer;transition:transform .12s}
#root .va.va .va-kpi:hover{transform:translateY(-1px)}
#root .va.va .va-kpi-l{font-size:${fs(11.5)};font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:#64748b}
#root .va.va .va-kpi-v{font-size:${fs(28)};font-weight:900;line-height:1.1}
#root .va.va .va-kpi-h{font-size:${fs(11.5)};color:#64748b}
#root .va.va .va-alerts{display:flex;flex-wrap:wrap;align-items:center;gap:6px;background:#fff7ed;border:1px solid #fed7aa;border-radius:14px;padding:10px 12px;margin-bottom:12px;color:#7c2d12;font-size:${fs(13)}}
#root .va.va .va-alerts.danger{background:#fef2f2;border-color:#fecaca;color:#991b1b}
#root .va.va .va-alert-chip{border:1px solid #fca5a5;background:#fff;color:#991b1b;border-radius:999px;padding:4px 10px;font-size:${fs(12)};font-weight:700;cursor:pointer}
#root .va.va .va-alert-chip:hover{background:#fee2e2}
#root .va.va .va-search{display:flex;align-items:center;gap:8px;border:1.5px solid #dbe3ee;border-radius:10px;padding:6px 10px;min-width:280px;flex:1;max-width:460px;background:#f8fbff}
#root .va.va .va-search input{border:none;outline:none;background:transparent;width:100%;font-size:${fs(13.5)}}
#root .va.va .va-x{border:none;background:none;cursor:pointer;color:#64748b}
#root .va.va .va-select{border:1.5px solid #dbe3ee;border-radius:10px;padding:7px 10px;background:#fff;font-size:${fs(13)};font-weight:700;color:#1e293b}
#root .va.va .va-count{font-size:${fs(12.5)};color:#475569}
#root .va.va .va-empty{background:#fff;border:1px dashed #cbd5e1;border-radius:16px;padding:40px;text-align:center;color:#64748b;font-weight:700}
#root .va.va .va-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:14px;align-items:start}
@media (max-width:520px){#root .va.va .va-grid{grid-template-columns:1fr}}
#root .va.va .va-car{background:#fff;border:1px solid #e2e8f0;border-top:5px solid;border-radius:16px;padding:14px;box-shadow:0 8px 22px rgba(15,23,42,.06);transition:box-shadow .3s}
#root .va.va .va-car.hl{box-shadow:0 0 0 4px #93c5fd,0 8px 22px rgba(15,23,42,.1)}
#root .va.va .va-car-h{display:flex;align-items:flex-start;gap:10px}
#root .va.va .va-plate{font-family:ui-monospace,Consolas,Menlo,monospace;font-size:${fs(22)};font-weight:900;color:#0f172a;letter-spacing:.03em}
#root .va.va .va-company{font-size:${fs(12.5)};color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#root .va.va .va-status{border-radius:999px;padding:4px 10px;font-size:${fs(12)};font-weight:900;white-space:nowrap}
#root .va.va .va-cov{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
#root .va.va .va-cov-n{font-size:${fs(12)};font-weight:800;color:#334155;background:#f1f5f9;border-radius:999px;padding:3px 9px}
#root .va.va .va-cov-ok{font-size:${fs(12)};font-weight:800;color:#15803d;background:#dcfce7;border-radius:999px;padding:3px 9px}
#root .va.va .va-cov-miss{font-size:${fs(12)};font-weight:800;color:#b91c1c;background:#fff;border:1.5px dashed #f87171;border-radius:999px;padding:2px 9px;cursor:pointer}
#root .va.va .va-cov-miss:hover:not(:disabled){background:#fef2f2}
#root .va.va .va-lics{display:grid;gap:8px}
#root .va.va .va-lic{border:1px solid #e2e8f0;border-left:5px solid;border-radius:12px;padding:10px 12px}
#root .va.va .va-lic-h{display:flex;align-items:center;gap:8px}
#root .va.va .va-lic-k{font-size:${fs(15)};font-weight:900;color:#0f172a}
#root .va.va .va-req{font-size:${fs(10.5)};font-weight:800;text-transform:uppercase;color:#1e40af;background:#dbeafe;border-radius:999px;padding:1px 7px}
#root .va.va .va-days{font-size:${fs(22)};font-weight:900;line-height:1}
#root .va.va .va-lic-meta{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:4px;font-size:${fs(12.5)};color:#475569}
#root .va.va .va-dates{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px;margin-top:6px;font-size:${fs(13)}}
#root .va.va .va-arrow{color:#94a3b8}
#root .va.va .va-tone{font-size:${fs(12)};font-weight:800;margin-left:auto}
#root .va.va .va-prog{height:6px;background:#e2e8f0;border-radius:999px;margin-top:6px;overflow:hidden}
#root .va.va .va-prog>div{height:100%;border-radius:999px}
#root .va.va .va-rem{margin-top:6px;font-size:${fs(12.5)};color:#334155}
#root .va.va .va-thumbs{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
#root .va.va .va-thumbs button{padding:0;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;cursor:pointer;background:#fff}
#root .va.va .va-thumbs img{width:48px;height:48px;object-fit:cover;display:block}
#root .va.va .va-lic-a,#root .va.va .va-car-a{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px}
#root .va.va .va-car-a{border-top:1px solid #eef2f7;padding-top:10px;margin-top:12px}
#root .va.va .va-hist{margin-top:8px;border-top:1px dashed #cbd5e1;padding-top:6px;display:grid;gap:4px}
#root .va.va .va-hist-r{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:${fs(12)};color:#334155;background:#ffffffaa;border-radius:8px;padding:4px 8px}
#root .va.va .va-link{border:none;background:none;color:#2563eb;cursor:pointer;font-weight:700;font-size:${fs(12)};padding:0}
#root .va.va .va-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:10100;background:#0f2a5c;color:#fff;border-radius:12px;padding:10px 18px;font-weight:800;font-size:${fs(13.5)};box-shadow:0 12px 30px rgba(15,23,42,.25)}
#root .va.va .va-modal-bg{position:fixed;inset:0;z-index:10000;background:rgba(15,23,42,.35);display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(3px)}
#root .va.va .va-modal{width:min(780px,96vw);max-height:92vh;background:#fff;border-radius:18px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 30px 70px rgba(15,23,42,.3)}
#root .va.va .va-modal-h{display:flex;align-items:center;gap:8px;padding:14px 18px;background:#eff6ff;border-bottom:1px solid #dbeafe}
#root .va.va .va-modal-t{font-size:${fs(17)};font-weight:900;color:#0f2a5c}
#root .va.va .va-modal-b{padding:16px 18px;overflow-y:auto;flex:1}
#root .va.va .va-modal-f{display:flex;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid #e2e8f0;background:#f8fafc}
#root .va.va .va-sec{margin-bottom:16px}
#root .va.va .va-sec-t{font-size:${fs(13.5)};font-weight:900;color:#0f172a;margin-bottom:8px}
#root .va.va .va-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
#root .va.va .va-f{display:flex;flex-direction:column;gap:5px}
#root .va.va .va-f>span{font-size:${fs(11.5)};font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#475569}
#root .va.va .va-in{width:100%;border:1.5px solid #dbe3ee;border-radius:10px;padding:9px 12px;background:#fff;color:#0f172a;font-size:${fs(14)};outline:none;font-family:inherit}
#root .va.va .va-in:focus{border-color:#60a5fa;box-shadow:0 0 0 3px #bfdbfe}
#root .va.va .va-in.va-mono{font-family:ui-monospace,Consolas,Menlo,monospace}
#root .va.va .va-date{display:flex;gap:6px}
#root .va.va .va-kinds{display:flex;flex-wrap:wrap;gap:6px}
#root .va.va .va-kind{border:1.5px solid #cbd5e1;background:#fff;color:#334155;border-radius:999px;padding:6px 12px;font-weight:800;font-size:${fs(12.5)};cursor:pointer}
#root .va.va .va-kind.on{background:#2563eb;border-color:#2563eb;color:#fff}
#root .va.va .va-note{background:#f0f9ff;border:1px solid #bae6fd;color:#075985;border-radius:10px;padding:8px 12px;font-size:${fs(12.5)};margin:8px 0}
#root .va.va .va-cur{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;margin-bottom:14px;font-size:${fs(13.5)}}
#root .va.va .va-quick{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px;font-size:${fs(12.5)};color:#475569}
#root .va.va .va-imgs{display:flex;flex-wrap:wrap;gap:8px}
#root .va.va .va-img{position:relative;width:96px;height:96px;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;background:#fff}
#root .va.va .va-img>button:first-child{padding:0;border:none;background:none;cursor:pointer;width:100%;height:100%}
#root .va.va .va-img img{width:100%;height:100%;object-fit:cover;display:block}
#root .va.va .va-img-x{position:absolute;top:4px;right:4px;width:22px;height:22px;border-radius:999px;border:none;background:#dc2626;color:#fff;cursor:pointer;font-size:${fs(11)};line-height:1}
#root .va.va .va-img-add{width:96px;height:96px;border:1.5px dashed #93c5fd;border-radius:10px;background:#eff6ff;color:#1d4ed8;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${fs(12.5)};cursor:pointer}
#root .va.va .va-kind-rows{display:grid;gap:6px}
#root .va.va .va-kind-row{display:grid;grid-template-columns:1.1fr 1.8fr 1fr auto 44px;gap:6px;align-items:center}
#root .va.va .va-kind-row.head span{font-size:${fs(11)};font-weight:800;text-transform:uppercase;color:#64748b}
#root .va.va .va-chk{display:flex;align-items:center;gap:4px;font-size:${fs(12.5)};font-weight:700;white-space:nowrap}
#root .va.va .va-img-card{width:min(980px,96vw);max-height:92vh;background:#fff;border-radius:16px;overflow:hidden;display:flex;flex-direction:column}
#root .va.va .va-img-body{background:#0f172a;display:flex;align-items:center;justify-content:center;padding:12px;overflow:auto}
#root .va.va .va-img-body img{max-width:100%;max-height:78vh;border-radius:10px;background:#fff}
@media print{#root .va.va .va-top,#root .va.va .va-bar,#root .va.va .va-kpis,#root .va.va .va-alerts,#root .va.va .va-lic-a,#root .va.va .va-car-a{display:none !important}}
`;
