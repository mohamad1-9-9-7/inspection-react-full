// src/pages/Inspection.jsx
import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { buildInspectionEvidencePublic } from "../utils/inspectionPublicLink";
import {
  INSPECTION_BRANCHES,
  canonicalInspectionBranch,
} from "./inspection/inspectionBranches";
import { useLangState, hideSectionLangToggle } from "../utils/appLang";
import { notify } from '../utils/notify';

/* ===== Routing ===== */
const REPORTS_ROUTE = "/monitor/internal-audit";

/* ===== API base ===== */
const API_ROOT_DEFAULT = "https://inspection-server-4nvj.onrender.com";
const fromWindow = typeof window !== "undefined" ? window.__QCS_API__ : undefined;
const fromProcess =
  typeof process !== "undefined"
    ? (process.env?.REACT_APP_API_URL ||
       process.env?.VITE_API_URL ||
       process.env?.RENDER_EXTERNAL_URL)
    : undefined;
let fromVite;
try { fromVite = import.meta.env && (import.meta.env.VITE_API_URL || import.meta.env.RENDER_EXTERNAL_URL); }
catch { fromVite = undefined; }
const API_BASE = String(fromWindow || fromProcess || fromVite || API_ROOT_DEFAULT).replace(/\/$/, "");
const REPORTS_URL = `${API_BASE}/api/reports`;

/* ✅ رفع صورة على Cloudinary عبر السيرفر */
async function uploadImageToCloudinary(file) {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${API_BASE}/api/images`, {
    method: "POST",
    body: fd,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok || !(data.optimized_url || data.url)) {
    throw new Error(data?.error || "Upload failed");
  }
  return data.optimized_url || data.url;
}

/** The images on a paste event. `items` first: Firefox and some copy sources
    (a snip, "Copy image" in a browser) leave `files` empty and only fill
    `items`; `files` is the fallback for the browsers that do the opposite. */
function imagesFromClipboard(e) {
  const cd = e?.clipboardData;
  if (!cd) return [];
  const fromItems = Array.from(cd.items || [])
    .filter((i) => i.kind === "file" && String(i.type || "").startsWith("image/"))
    .map((i) => i.getAsFile())
    .filter(Boolean);
  if (fromItems.length) return fromItems;
  return Array.from(cd.files || []).filter((f) => String(f.type || "").startsWith("image/"));
}

/* ===== Branches =====
 * Shared with the reports view and the annual plan — one list, no drift. */
const BRANCH_LIST = INSPECTION_BRANCHES;

const RISK_OPTIONS = [
  { v: "Low",    en: "Low",    ar: "منخفض",  color: "#166534", bg: "#dcfce7" },
  { v: "Medium", en: "Medium", ar: "متوسط",  color: "#92400e", bg: "#fef3c7" },
  { v: "High",   en: "High",   ar: "عالي",   color: "#991b1b", bg: "#fee2e2" },
];
const STATUS_OPTIONS = [
  { v: "Open",        en: "Open",        ar: "مفتوح",      color: "#991b1b", bg: "#fee2e2" },
  { v: "In Progress", en: "In Progress", ar: "قيد التنفيذ", color: "#92400e", bg: "#fef3c7" },
  { v: "Closed",      en: "Closed",      ar: "مغلق",       color: "#166534", bg: "#dcfce7" },
];

const DRAFT_KEY = "inspection_draft_v1";

export default function Inspection() {
  const navigate = useNavigate();

  /* ===== Language (synced with view page) ===== */
  const [lang, setLang] = useLangState(() => {
    try { return localStorage.getItem("internal_audit_lang") || "en"; } catch { return "en"; }
  });
  const isAr = lang === "ar";
  const tt = (en, ar) => isAr ? ar : en;
  const toggleLang = () => {
    const next = isAr ? "en" : "ar";
    setLang(next);
    try { localStorage.setItem("internal_audit_lang", next); } catch (err) { console.warn("Inspection.jsx: ignored error", err); }
  };

  /* ===== Load draft if exists ===== */
  const loadDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch { return null; }
  };
  const draft = useMemo(() => loadDraft(), []);

  /* ===== Header meta ===== */
  /* ?branch=CODE comes from the compliance calendar (Start inspection); it wins over an old draft.
     useSearchParams reads it under both BrowserRouter and HashRouter (the desktop app). */
  const [searchParams] = useSearchParams();
  const [branch, setBranch] = useState(searchParams.get("branch") || draft?.branch || "");
  const [date, setDate] = useState(draft?.date || new Date().toISOString().slice(0,10));
  const [reportNo, setReportNo] = useState(draft?.reportNo || "");
  const [auditBy, setAuditBy] = useState(draft?.auditBy || "MOHAMAD ABDULLAH (QA)");
  /* The branch supervisor who must answer the findings. Pre-fills the name box
     on the branch evidence link (InspectionEvidencePublic.jsx) so the branch
     doesn't have to type it before every save. */
  const [supervisor, setSupervisor] = useState(draft?.supervisor || "");
  /* ⚠️ `location` was retired — the Branch dropdown is now the single source of
     truth. Legacy reports still carry header.location, so every READ path keeps
     it as a last-resort fallback; nothing new ever writes it. */
  const [approvedBy] = useState("Hussam O. Sarhan");
  const [issuedBy] = useState("MOHAMAD ABDULLAH QA");

  /* ===== Table rows ===== */
  const [rows, setRows] = useState(
    Array.isArray(draft?.rows) && draft.rows.length > 0
      ? draft.rows
      : [makeEmptyRow(), makeEmptyRow(), makeEmptyRow()]
  );

  /* ✅ حالة رفع الصور (loading per cell) — several cells can upload at once
     now that a picture can be pasted onto any row */
  const [uploadingCells, setUploadingCells] = useState({}); // { "idx-field": count }
  const uploadingCell = Object.keys(uploadingCells).length > 0;

  /* Footer */
  const [commentNextAudit, setCommentNextAudit] = useState(draft?.commentNextAudit || "");
  const [nextAudit, setNextAudit] = useState(draft?.nextAudit || "nil");
  const [reviewedBy, setReviewedBy] = useState(draft?.reviewedBy || "");

  /* Modal state */
  const [modal, setModal] = useState({ open: false, stage: "idle", message: "" });
  const isSaving = modal.open && modal.stage === "saving";

  /* Toast for draft auto-save */
  const [draftMsg, setDraftMsg] = useState("");

  /* ===== Auto-save draft (debounced) ===== */
  React.useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({
          branch, date, reportNo, auditBy, supervisor,
          rows, commentNextAudit, nextAudit, reviewedBy,
          savedAt: Date.now(),
        }));
        setDraftMsg("💾 saved");
        setTimeout(() => setDraftMsg(""), 1200);
      } catch (err) { console.warn("Inspection.jsx: ignored error", err); }
    }, 1500);
    return () => clearTimeout(t);
  }, [branch, date, reportNo, auditBy, supervisor, rows, commentNextAudit, nextAudit, reviewedBy]);

  /* Calc helpers — extended KPIs */
  const kpis = useMemo(() => {
    const total = rows.length;
    const closed = rows.filter(r => (r.status || "").toLowerCase() === "closed").length;
    const inProgress = rows.filter(r => (r.status || "").toLowerCase() === "in progress").length;
    const open = rows.filter(r => (r.status || "").toLowerCase() === "open").length;
    const highRisk = rows.filter(r => (r.risk || "").toLowerCase() === "high").length;
    const medRisk = rows.filter(r => (r.risk || "").toLowerCase() === "medium").length;
    const lowRisk = rows.filter(r => (r.risk || "").toLowerCase() === "low").length;
    const percentageClosed = total > 0 ? Math.round((closed/total)*100) : 0;
    const withImages = rows.filter(r => (r.evidenceImgs?.length || 0) + (r.closedEvidenceImgs?.length || 0) > 0).length;
    return { total, closed, inProgress, open, highRisk, medRisk, lowRisk, percentageClosed, withImages };
  }, [rows]);
  const percentageClosed = kpis.percentageClosed;

  function makeEmptyRow() {
    return {
      nonConformance: "",
      rootCause: "",
      corrective: "",
      evidenceImgs: [],       // Cloudinary URLs (max 5)
      closedEvidenceImgs: [], // Cloudinary URLs (max 5)
      risk: "",
      riskNotes: "",
      status: ""
    };
  }

  /* ===== Handlers ===== */
  const updateRow = (idx, patch) => {
    setRows(prev => prev.map((r,i)=> i===idx ? {...r, ...patch} : r));
  };

  const addRow = () => setRows(prev => [...prev, makeEmptyRow()]);
  const removeRow = (idx) => setRows(prev => prev.filter((_,i)=> i!==idx));
  const duplicateRow = (idx) => setRows(prev => {
    const c = { ...prev[idx], evidenceImgs: [...(prev[idx].evidenceImgs || [])], closedEvidenceImgs: [...(prev[idx].closedEvidenceImgs || [])] };
    return [...prev.slice(0, idx + 1), c, ...prev.slice(idx + 1)];
  });
  const clearRow = (idx) => {
    if (!window.confirm(tt("Clear this row's contents?", "مسح محتويات هذا السطر؟"))) return;
    setRows(prev => prev.map((r,i)=> i===idx ? makeEmptyRow() : r));
  };
  const markRowClosed = (idx) => setRows(prev => prev.map((r,i)=> i===idx ? { ...r, status: "Closed" } : r));
  const markAllClosed = () => {
    if (!window.confirm(tt("Mark all rows as Closed?", "تعليم كل السطور كمغلق؟"))) return;
    setRows(prev => prev.map(r => ({ ...r, status: "Closed" })));
  };
  const clearAllRows = () => {
    if (!window.confirm(tt("Reset the form? All unsaved data will be lost.", "إعادة تعيين النموذج؟ كل البيانات غير المحفوظة ستضيع."))) return;
    setRows([makeEmptyRow(), makeEmptyRow(), makeEmptyRow()]);
    setReportNo(""); setCommentNextAudit(""); setReviewedBy("");
    setBranch(""); setNextAudit("nil"); setSupervisor("");
    try { localStorage.removeItem(DRAFT_KEY); } catch (err) { console.warn("Inspection.jsx: ignored error", err); }
  };

  /* ✅ رفع الصور على Cloudinary بدل base64 */
  const addImage = async (idx, field, files) => {
    if (!files || files.length === 0) return;

    const current = rowsRef.current?.[idx]?.[field] || [];
    const capacity = Math.max(0, 5 - current.length);
    const slice = Array.from(files).slice(0, capacity);
    if (!slice.length) return { added: 0, failed: 0, skipped: files.length };

    const cellKey = `${idx}-${field}`;
    setUploadingCells(m => ({ ...m, [cellKey]: (m[cellKey] || 0) + 1 }));

    const uploadedUrls = [];
    let failedCount = 0;
    try {
      for (const f of slice) {
        try {
          // eslint-disable-next-line no-await-in-loop
          const url = await uploadImageToCloudinary(f);
          uploadedUrls.push(url);
        } catch (e) {
          console.error("Image upload failed for file:", f.name, e);
          failedCount++;
        }
      }
      if (uploadedUrls.length > 0) {
        // append to the row as it is NOW — another paste may have landed meanwhile
        setRows(prev => prev.map((r, i) =>
          i === idx ? { ...r, [field]: [...(r[field] || []), ...uploadedUrls].slice(0, 5) } : r
        ));
      }
      if (failedCount > 0) {
        notify(`فشل رفع ${failedCount} صورة. تم رفع ${uploadedUrls.length} بنجاح.`);
      }
    } finally {
      setUploadingCells(m => {
        const left = (m[cellKey] || 1) - 1;
        const next = { ...m };
        if (left > 0) next[cellKey] = left; else delete next[cellKey];
        return next;
      });
    }
    return { added: uploadedUrls.length, failed: failedCount, skipped: files.length - slice.length };
  };

  /* ===== Paste a picture straight onto a row (same as the Returns page) =====
     Copy a picture anywhere (WhatsApp, a screenshot, "Copy image"), point the
     mouse at the row and press Ctrl+V — no click, no file browser. Over the
     "Closed Evidence" cell it goes there; anywhere else on the row it goes to
     "Evidence". A paste that carries text stays an ordinary text paste. */
  const rowsRef = React.useRef(rows);
  rowsRef.current = rows;
  const hoverRef = React.useRef({ row: -1, field: "" });
  const [pasteMsg, setPasteMsg] = useState("");
  const addImageRef = React.useRef(addImage);
  addImageRef.current = addImage;
  const ttRef = React.useRef(tt);
  ttRef.current = tt;

  React.useEffect(() => {
    const flash = (msg, ms = 3000) => {
      setPasteMsg(msg);
      clearTimeout(flash.t);
      flash.t = setTimeout(() => setPasteMsg(""), ms);
    };
    const onPaste = async (e) => {
      if (e.defaultPrevented) return;
      // Excel/Word also put a picture of the copied text on the clipboard
      if ((e.clipboardData?.getData("text/plain") || "").trim()) return;
      const files = imagesFromClipboard(e);
      if (!files.length) return;
      const t = ttRef.current;
      const { row, field } = hoverRef.current;
      if (row < 0 || row >= (rowsRef.current?.length || 0)) {
        if (document.activeElement && document.activeElement !== document.body) return;
        e.preventDefault();
        flash(`⚠️ ${t("Point the mouse at the row the picture belongs to, then press Ctrl+V again.", "ضع الماوس على السطر الذي تخصه الصورة ثم اضغط Ctrl+V مرة أخرى.")}`, 3500);
        return;
      }
      e.preventDefault();
      const target = field || "evidenceImgs";
      const where = target === "closedEvidenceImgs" ? t("Closed Evidence", "دليل الإغلاق") : t("Evidence", "الدليل");
      const have = (rowsRef.current[row]?.[target] || []).length;
      if (have >= 5) {
        flash(`⚠️ ${t(`Row ${row + 1} — ${where} already holds 5 photos. Remove one first.`, `السطر ${row + 1} — ${where} فيه 5 صور. احذف واحدة أولاً.`)}`);
        return;
      }
      flash(`📤 ${t(`Uploading to row ${row + 1} — ${where}…`, `جاري الرفع إلى السطر ${row + 1} — ${where}…`)}`, 60000);
      const res = await addImageRef.current(row, target, files);
      const notes = [];
      if (res?.added) notes.push(t(`${res.added} photo(s) added to row ${row + 1} — ${where}`, `أضيفت ${res.added} صورة إلى السطر ${row + 1} — ${where}`));
      if (res?.skipped) notes.push(t(`${res.skipped} skipped (max 5)`, `${res.skipped} تم تجاوزها (الحد 5)`));
      flash(`${res?.failed || res?.skipped || !res?.added ? "⚠️" : "✅"} ${notes.join(" — ") || t("Nothing was added.", "لم يُضف شيء.")}`);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const removeImage = (idx, field, imgIdx) => {
    const list = rows[idx][field] || [];
    updateRow(idx, { [field]: list.filter((_,i)=> i!==imgIdx) });
  };

  /* ===== Save to server ===== */
  const buildBody = () => {
    const reportName = `${branch} - ${date}`;
    return {
      type: "internal_multi_audit",
      branch,
      payload: {
        template: "capa_v1",
        title: reportName,
        /* ⚠️ The server does NOT persist the top-level `branch` column for this
           endpoint, so the selected branch MUST live inside the payload —
           it is written twice (payload.branch + payload.header.branch) because
           both spots are read by the view / annual-plan / e-mail code. */
        branch,
        header: {
          documentNumber: "FS-QM/REC/CA/1",
          revisionNo: "00",
          issuedBy,
          approvedBy,
          date,
          reportNo,
          branch,
          auditConductedBy: auditBy,
          branchSupervisor: supervisor.trim()
          /* `location` is intentionally NOT written any more — see the note
             next to the state declarations at the top of this file. */
        },
        table: rows,
        footer: {
          commentForNextAudit: commentNextAudit,
          nextAudit,
          reviewedAndVerifiedBy: reviewedBy
        },
        public: buildInspectionEvidencePublic(),
        kpis: { percentageClosed },
        createdAt: new Date().toISOString()
      }
    };
  };

  /* Look for a report already saved for the same branch + same date. */
  const findExistingReport = async () => {
    try {
      const res = await fetch(`${REPORTS_URL}?type=internal_multi_audit`, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return null;
      const data = await res.json();
      const list = Array.isArray(data) ? data
        : Array.isArray(data?.items) ? data.items
        : Array.isArray(data?.data) ? data.data
        : Array.isArray(data?.reports) ? data.reports : [];
      const wanted = canonicalInspectionBranch(branch);
      return list.find((r) => {
        const h = r?.payload?.header || {};
        if ((h.date || r?.reportDate || "") !== date) return false;
        // h.location is legacy-only: pre-2026 reports kept the branch there.
        const raw = r?.payload?.branch || h.branch || r?.branch || h.location || "";
        return canonicalInspectionBranch(raw) === wanted;
      }) || null;
    } catch {
      return null; // never block saving because the duplicate check failed
    }
  };

  const performSave = async (existingId) => {
    const body = buildBody();
    setModal({ open: true, stage: "saving", message: tt("Saving…", "جاري الحفظ...") });

    try {
      let res;
      if (existingId) {
        // ✅ update by id — the generic PUT /api/reports upserts by date
        res = await fetch(`${REPORTS_URL}/${encodeURIComponent(existingId)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
        if (!res.ok) {
          res = await fetch(`${REPORTS_URL}/${encodeURIComponent(existingId)}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          });
        }
      } else {
        res = await fetch(REPORTS_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
      }
      if (!res.ok) throw new Error("HTTP " + res.status);

      setModal({
        open: true,
        stage: "success",
        message: existingId
          ? tt("Report updated ✅", "تم تحديث التقرير ✅")
          : tt("Saved successfully ✅", "تم الحفظ بنجاح ✅"),
      });
      // Clear draft so the form doesn't reload the same data after a successful save
      try { localStorage.removeItem(DRAFT_KEY); } catch (err) { console.warn("Inspection.jsx: ignored error", err); }

      setRows([makeEmptyRow(), makeEmptyRow(), makeEmptyRow()]);
      setCommentNextAudit("");
      setNextAudit("nil");
      setReviewedBy("");
      setSupervisor("");

      setTimeout(() => {
        setModal({ open: false, stage: "idle", message: "" });
      }, 1600);
    } catch (e) {
      setModal({ open: true, stage: "error", message: "فشل الحفظ ❌" });
    }
  };

  const confirmSave = async () => {
    if (isSaving) return; // منع double-submit
    if (!branch || !date) {
      notify("Please select Branch and Date.");
      return;
    }

    if (uploadingCell) {
      notify("يرجى الانتظار حتى تنتهي رفع الصور.");
      return;
    }

    setModal({ open: true, stage: "saving", message: tt("Checking for duplicates…", "جارٍ التحقق من التكرار...") });
    const existing = await findExistingReport();

    if (existing) {
      const h = existing?.payload?.header || {};
      setModal({
        open: true,
        stage: "duplicate",
        message: "",
        dup: {
          id: existing.id || existing._id,
          reportNo: h.reportNo || "",
          findings: Array.isArray(existing?.payload?.table) ? existing.payload.table.length : 0,
        },
      });
      return;
    }

    performSave(null);
  };

  /* ===== UI ===== */
  return (
    <div style={pageWrap} dir={isAr ? "rtl" : "ltr"} className="ins-page-wrap">
      <style>{`
        .ins-print-logo-header { display: none; }

        /* the row under the mouse lights up — that is where Ctrl+V drops a
           copied picture; the image cell under the mouse is the exact target */
        @media screen {
          .ins-table-row { transition: background .15s ease; }
          .ins-table-row:hover { background: #eef4ff; }
          .ins-table-row:hover [data-img-field="evidenceImgs"],
          .ins-table-row .ins-img-cell:hover { box-shadow: inset 0 0 0 2px #60a5fa; }
          .ins-table-row:has([data-img-field="closedEvidenceImgs"]:hover) [data-img-field="evidenceImgs"] { box-shadow: none; }
          .ins-table-row .ins-img-cell:hover { background: #dbeafe; }
        }

        @page {
          margin: 32mm 10mm 15mm 10mm;
          size: A4 landscape;
        }

        @media print {
          /* ── Logo header – fixed = repeats on every page ── */
          .ins-print-logo-header {
            display: flex !important;
            position: fixed;
            top: 0; left: 0; right: 0;
            height: 26mm;
            padding: 4mm 8mm;
            align-items: center;
            justify-content: space-between;
            background: #fff;
            border-bottom: 2.5px solid #0f172a;
            z-index: 9999;
            gap: 12px;
          }
          .ins-print-logo-header img {
            height: 42px;
            width: auto;
            object-fit: contain;
          }
          .ins-print-logo-center {
            text-align: center;
            flex: 1;
          }
          .ins-print-logo-center .title {
            font-size: 13px;
            font-weight: 900;
            color: #0f172a;
            letter-spacing: .04em;
            text-transform: uppercase;
          }
          .ins-print-logo-center .sub {
            font-size: 9px;
            color: #64748b;
            margin-top: 2px;
            font-weight: 700;
          }
          .ins-print-logo-meta {
            text-align: right;
            font-size: 9px;
            font-weight: 800;
            color: #0f172a;
            line-height: 1.7;
          }

          /* ── General resets ── */
          .ins-no-print { display: none !important; }
          .ins-page-wrap { background: #fff !important; padding: 4px !important; }

          /* ── Fix overflow clipping ── */
          .ins-table-scroll-wrap { overflow: visible !important; }
          .ins-table-wrap {
            overflow: visible !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            min-width: 0 !important;
            border: 1px solid #94a3b8 !important;
          }

          /* ── Header row ── */
          .ins-table-header-row {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            font-size: 8px !important;
          }

          /* ── DATA ROWS: grid → table so break-inside works ── */
          .ins-table-row {
            display: table !important;
            width: 100% !important;
            table-layout: fixed !important;
            border-collapse: collapse !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            margin-bottom: 0 !important;
          }
          .ins-table-row > div {
            display: table-cell !important;
            vertical-align: top !important;
            border: 1px solid #cbd5e1 !important;
            padding: 5px 6px !important;
            overflow: visible !important;
            word-break: break-word !important;
          }
          /* Column widths */
          .ins-table-row > div:nth-child(1) { width: 19% !important; }
          .ins-table-row > div:nth-child(2) { width: 16% !important; }
          .ins-table-row > div:nth-child(3) { width: 19% !important; }
          .ins-table-row > div:nth-child(4) { width: 11% !important; }
          .ins-table-row > div:nth-child(5) { width: 11% !important; }
          .ins-table-row > div:nth-child(6) { width: 9% !important; }
          .ins-table-row > div:nth-child(7) { width: 9% !important; }
          .ins-table-row > div:nth-child(8) { display: none !important; }

          /* ── Textarea: show full text ── */
          .ins-table-row textarea {
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            resize: none !important;
            border: none !important;
            padding: 0 !important;
            font-size: 9px !important;
            background: transparent !important;
            width: 100% !important;
            display: block !important;
            line-height: 1.45 !important;
            white-space: pre-wrap !important;
          }

          /* ── Select: plain text ── */
          .ins-table-row select {
            border: none !important;
            background: transparent !important;
            font-size: 9px !important;
            font-weight: 800 !important;
            padding: 0 !important;
            -webkit-appearance: none !important;
            appearance: none !important;
          }

          /* ── Images ── */
          .ins-table-row img {
            max-width: 60px !important;
            max-height: 50px !important;
            object-fit: cover !important;
            border-radius: 3px !important;
          }

          /* ── Hide add row / upload buttons ── */
          .ins-add-row-btn { display: none !important; }
          .ins-upload-btn  { display: none !important; }

          /* ── Footer & header cards ── */
          .ins-header-card {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          .ins-footer-card {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Print-only logo header (fixed = appears on every page) */}
      <div className="ins-print-logo-header">
        <img src="/assets/almawashi-logo.jpg" alt="Al Mawashi" />
        <div className="ins-print-logo-center">
          <div className="title">Internal Audit Report</div>
          <div className="sub">CORRECTIVE &amp; PREVENTIVE ACTION &nbsp;|&nbsp; FS-QM/REC/CA/1 &nbsp;|&nbsp; Rev 00</div>
        </div>
        <div className="ins-print-logo-meta">
          <div><b>Branch:</b> {branch || "—"}</div>
          <div><b>Date:</b> {date}</div>
          <div><b>Report No:</b> {reportNo || "—"}</div>
          <div><b>Audited By:</b> {auditBy}</div>
          {supervisor.trim() && <div><b>Branch Supervisor:</b> {supervisor}</div>}
        </div>
      </div>

      {/* Modern Header with KPIs */}
      <div style={modernHeaderCard} className="ins-header-card">
        <div style={modernHeaderTop}>
          <div style={{display:"flex", alignItems:"center", gap:14}}>
            <div style={brandIco}>📋</div>
            <div>
              <div style={{fontSize:20, fontWeight:1000, color:"#0f172a", lineHeight:1.2}}>
                {tt("Internal Audit Report", "تقرير تدقيق داخلي")}
              </div>
              <div style={{fontSize:13, fontWeight:800, color:"#7c3aed", letterSpacing:".05em"}}>
                {tt("CORRECTIVE & PREVENTIVE ACTION", "إجراءات تصحيحية ووقائية")}
              </div>
            </div>
          </div>
          <div style={{display:"flex", gap:8, flexWrap:"wrap"}} className="ins-no-print">
            <button onClick={()=>navigate("/inspection")} style={toolBtn} title={tt("Inspection sections","أقسام التفتيش")}>🏠 {tt("Sections","الأقسام")}</button>
            {!hideSectionLangToggle() && (
            <button onClick={toggleLang} style={toolBtn} title="Toggle language">🌐 {isAr ? "EN" : "AR"}</button>
            )}
            <button onClick={()=>window.print()} style={toolBtn} title="Print">🖨️ {tt("Print", "طباعة")}</button>
            <button onClick={()=>navigate("/ai-assistant")} style={aiBtn} title="AI Assistant">🤖 AI</button>
            <button onClick={()=>navigate(REPORTS_ROUTE)} style={viewBtn}>📄 {tt("View Reports", "عرض التقارير")}</button>
          </div>
        </div>

        {/* Doc info chip strip */}
        <div style={docInfoStrip}>
          <span style={docChip}>📄 <b>FS-QM/REC/CA/1</b></span>
          <span style={docChip}>🔁 Rev 00</span>
          <span style={docChip}>✍️ Issued: <b>{issuedBy}</b></span>
          <span style={docChip}>✅ Approved: <b>{approvedBy}</b></span>
          {draftMsg && <span style={{...docChip, background:"#dcfce7", color:"#166534"}}>{draftMsg}</span>}
        </div>

        {/* KPIs */}
        <div style={kpiGrid} className="ins-no-print">
          <KpiTile icon="📝" label={tt("Total", "إجمالي")} value={kpis.total} color="#0f172a" bg="#f1f5f9" />
          <KpiTile icon="🔴" label={tt("Open", "مفتوح")} value={kpis.open} color="#991b1b" bg="#fee2e2" />
          <KpiTile icon="🟡" label={tt("In Progress", "قيد التنفيذ")} value={kpis.inProgress} color="#92400e" bg="#fef3c7" />
          <KpiTile icon="✅" label={tt("Closed", "مغلق")} value={kpis.closed} color="#166534" bg="#dcfce7" />
          <KpiTile
            icon="📊"
            label={tt("Closure %", "نسبة الإغلاق")}
            value={`${kpis.percentageClosed}%`}
            color={kpis.percentageClosed >= 80 ? "#166534" : kpis.percentageClosed >= 50 ? "#92400e" : "#991b1b"}
            bg={kpis.percentageClosed >= 80 ? "#dcfce7" : kpis.percentageClosed >= 50 ? "#fef3c7" : "#fee2e2"}
          />
          <KpiTile icon="⚠️" label={tt("High Risk", "خطر عالي")} value={kpis.highRisk} color="#991b1b" bg="#fee2e2" />
          <KpiTile icon="🖼️" label={tt("With Evidence", "مع أدلة")} value={kpis.withImages} color="#0e7490" bg="#cffafe" />
        </div>

        {/* Meta fields */}
        <div style={metaGrid}>
          <label style={metaCell}>
            <span>{tt("Date", "التاريخ")}</span>
            <input type="date" value={date} onChange={(e)=>setDate(e.target.value)} style={metaInput} dir="ltr"/>
          </label>
          <label style={metaCell}>
            <span>{tt("Report No", "رقم التقرير")}</span>
            <input value={reportNo} onChange={(e)=>setReportNo(e.target.value)} placeholder="e.g., 050125/P01" style={metaInput}/>
          </label>
          <label style={metaCell}>
            <span>{tt("Audit Conducted By", "أجرى التدقيق")}</span>
            <input value={auditBy} onChange={(e)=>setAuditBy(e.target.value)} style={metaInput}/>
          </label>
          <label style={metaCell}>
            <span>{tt("Branch", "الفرع")} {!branch && <span style={{color:"#dc2626"}}>*</span>}</span>
            <select value={branch} onChange={(e)=>setBranch(e.target.value)} style={{...metaInput, fontWeight:800}}>
              <option value="">{tt("-- Select Branch --", "-- اختر الفرع --")}</option>
              {BRANCH_LIST.map(b=> <option key={b.code} value={b.code}>{b.icon} {isAr ? b.labelAr : b.labelEn}</option>)}
            </select>
          </label>
          <label style={metaCell}>
            <span>{tt("Branch Supervisor", "مشرف الفرع")}</span>
            <input value={supervisor} onChange={(e)=>setSupervisor(e.target.value)} placeholder={tt("e.g. Ahmad Ali", "مثال: أحمد علي")} style={metaInput} autoComplete="off"/>
          </label>
        </div>
      </div>

      {pasteMsg && (
        <div className="ins-no-print" role="status" style={{
          position:"fixed", bottom:24, left:"50%", transform:"translateX(-50%)", zIndex:9999,
          background:"#0f172a", color:"#fff", padding:"10px 18px", borderRadius:12,
          fontWeight:800, fontSize:14, boxShadow:"0 10px 30px rgba(2,6,23,.35)", maxWidth:"90vw",
        }}>
          {pasteMsg}
        </div>
      )}

      {/* Quick actions toolbar */}
      <div style={quickActionsBar} className="ins-no-print">
        <button onClick={addRow} style={qaPrimary}>+ {tt("Add Row", "إضافة سطر")}</button>
        <button onClick={markAllClosed} style={qaSuccess}>✅ {tt("Mark all Closed", "تعليم الكل كمغلق")}</button>
        <button onClick={clearAllRows} style={qaDanger}>🗑 {tt("Reset Form", "إعادة تعيين")}</button>
        <span style={{flex:1}}/>
        <span style={{fontSize:12, color:"#fff", fontWeight:800, opacity:.85}}>
          {tt(`${kpis.total} row(s)`, `${kpis.total} سطر`)}
        </span>
      </div>

      {/* Table */}
      <div style={tableScroll} className="ins-table-scroll-wrap">
        <div style={tableWrap} className="ins-table-wrap">
          <div style={tableHeaderRow} className="ins-table-header-row">
            <div style={th}>{tt("Non-Conformance","عدم المطابقة")}</div>
            <div style={th}>{tt("Root Cause","السبب الجذري")}</div>
            <div style={th}>{tt("Corrective / Preventive","إجراء تصحيحي/وقائي")}</div>
            <div style={th}>{tt("Evidence","الدليل")}</div>
            <div style={th}>{tt("Closed Evidence","دليل الإغلاق")}</div>
            <div style={th}>{tt("Risk","المخاطر")}</div>
            <div style={th}>{tt("Status","الحالة")}</div>
            <div style={th}>{tt("Actions","إجراءات")}</div>
          </div>

          {rows.map((r, idx)=> {
            const riskOpt = RISK_OPTIONS.find(o => o.v === r.risk);
            const statusOpt = STATUS_OPTIONS.find(o => o.v === r.status);
            const rowAccent = r.status === "Closed" ? "#16a34a" :
                              r.status === "In Progress" ? "#eab308" :
                              r.status === "Open" ? "#dc2626" : "transparent";
            return (
            <div
              key={idx}
              style={{...tr, borderLeft: `4px solid ${rowAccent}`}}
              className="ins-table-row"
              onMouseOver={(e) => {
                const cell = e.target.closest?.("[data-img-field]");
                hoverRef.current = { row: idx, field: cell ? cell.getAttribute("data-img-field") : "" };
              }}
              onMouseLeave={() => { hoverRef.current = { row: -1, field: "" }; }}
            >
              <div style={tdText}>
                <AutoTextArea value={r.nonConformance} onChange={e=>updateRow(idx,{nonConformance:e.target.value})} style={cellTextFill} placeholder={tt("Describe the finding...", "صف الملاحظة...")}/>
              </div>
              <div style={tdText}>
                <AutoTextArea value={r.rootCause} onChange={e=>updateRow(idx,{rootCause:e.target.value})} style={cellTextFill} placeholder={tt("Why did this happen?", "لماذا حدث هذا؟")}/>
              </div>
              <div style={tdText}>
                <AutoTextArea value={r.corrective} onChange={e=>updateRow(idx,{corrective:e.target.value})} style={cellTextFill} placeholder={tt("What corrective action will be taken?", "ما الإجراء التصحيحي؟")}/>
              </div>

              <div style={td} data-img-field="evidenceImgs" className="ins-img-cell">
                <ImageField
                  list={r.evidenceImgs}
                  uploading={!!uploadingCells[`${idx}-evidenceImgs`]}
                  onAdd={(files)=>addImage(idx,"evidenceImgs",files)}
                  onRemove={(i)=>removeImage(idx,"evidenceImgs",i)}
                  label={tt("Upload","رفع")}
                  hint={tt("Click to browse — or point at this row and paste a copied picture (Ctrl+V)", "اضغط للاختيار — أو ضع الماوس على هذا السطر والصق صورة منسوخة (Ctrl+V)")}
                />
              </div>

              <div style={td} data-img-field="closedEvidenceImgs" className="ins-img-cell">
                <ImageField
                  list={r.closedEvidenceImgs}
                  uploading={!!uploadingCells[`${idx}-closedEvidenceImgs`]}
                  onAdd={(files)=>addImage(idx,"closedEvidenceImgs",files)}
                  onRemove={(i)=>removeImage(idx,"closedEvidenceImgs",i)}
                  label={tt("Upload","رفع")}
                  hint={tt("Click to browse — or point at this cell and paste a copied picture (Ctrl+V)", "اضغط للاختيار — أو ضع الماوس على هذه الخانة والصق صورة منسوخة (Ctrl+V)")}
                />
              </div>

              <div style={tdText}>
                <select
                  value={r.risk}
                  onChange={e=>updateRow(idx,{risk:e.target.value})}
                  style={{
                    ...selectCell,
                    background: riskOpt?.bg || "#fff",
                    color: riskOpt?.color || "#0f172a",
                    fontWeight: 900,
                    border: riskOpt ? `2px solid ${riskOpt.color}55` : `1px solid ${BORDER}`,
                  }}
                >
                  <option value="">--</option>
                  {RISK_OPTIONS.map(x=> <option key={x.v} value={x.v}>{isAr ? x.ar : x.en}</option>)}
                </select>
                <AutoTextArea
                  min={58}
                  value={r.riskNotes || ""}
                  onChange={e=>updateRow(idx,{riskNotes:e.target.value})}
                  style={{...riskNotesArea, flex:1}}
                  placeholder={tt("Risk notes...", "ملاحظات الخطر...")}
                />
              </div>

              <div style={tdFixed(130)}>
                <select
                  value={r.status}
                  onChange={e=>updateRow(idx,{status:e.target.value})}
                  style={{
                    ...selectCell,
                    background: statusOpt?.bg || "#fff",
                    color: statusOpt?.color || "#0f172a",
                    fontWeight: 900,
                    border: statusOpt ? `2px solid ${statusOpt.color}55` : `1px solid ${BORDER}`,
                  }}
                >
                  <option value="">--</option>
                  {STATUS_OPTIONS.map(x=> <option key={x.v} value={x.v}>{isAr ? x.ar : x.en}</option>)}
                </select>
              </div>

              <div style={tdFixed(120, {display:"flex", alignItems:"center", justifyContent:"center", gap:4, flexWrap:"wrap"})}>
                <button onClick={()=>duplicateRow(idx)} style={iconBtnSm} title={tt("Duplicate row","نسخ السطر")}>📋</button>
                <button onClick={()=>clearRow(idx)} style={iconBtnSm} title={tt("Clear row","مسح السطر")}>🧹</button>
                {r.status !== "Closed" && <button onClick={()=>markRowClosed(idx)} style={{...iconBtnSm, background:"#dcfce7", color:"#166534"}} title={tt("Mark Closed","تعليم كمغلق")}>✅</button>}
                <button onClick={()=>removeRow(idx)} style={{...iconBtnSm, background:"#fee2e2", color:"#991b1b"}} title={tt("Remove row","حذف السطر")}>✕</button>
              </div>
            </div>
            );
          })}

          <div style={{padding:"10px"}} className="ins-add-row-btn">
            <button onClick={addRow} style={addRowBtn}>+ {tt("Add Row","إضافة سطر")}</button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={footerCard} className="ins-footer-card">
        <label style={{display:"block", marginBottom:8, fontWeight:1000, color:"#0f172a"}}>
          📝 {tt("Comment for Next Audit","ملاحظات للتدقيق القادم")}
        </label>
        <AutoTextArea
          min={120}
          value={commentNextAudit}
          onChange={(e)=>setCommentNextAudit(e.target.value)}
          placeholder={tt("Write your recommendation and observations...","اكتب توصياتك وملاحظاتك...")}
          style={cellTextArea}
        />
        <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginTop:12}}>
          <label style={metaCell}>
            <span>{tt("Next Audit","تاريخ التدقيق القادم")}</span>
            <input value={nextAudit} onChange={(e)=>setNextAudit(e.target.value)} style={metaInput}/>
          </label>
          <label style={metaCell}>
            <span>{tt("Reviewed and verified By","راجع وصدّق")}</span>
            <input value={reviewedBy} onChange={(e)=>setReviewedBy(e.target.value)} style={metaInput}/>
          </label>
        </div>
      </div>

      {/* Save bar */}
      <div style={saveBar} className="ins-no-print">
        <div style={{display:"flex", alignItems:"center", gap:12, flexWrap:"wrap"}}>
          <span style={{fontSize:14, color:"#fff", fontWeight:1000}}>
            {tt("Closure Rate:","نسبة الإغلاق:")} <span style={{color: percentageClosed >= 80 ? "#bbf7d0" : percentageClosed >= 50 ? "#fde68a" : "#fecaca"}}>{percentageClosed}%</span>
          </span>
          <span style={{fontSize:12, color:"rgba(255,255,255,.85)", fontWeight:800}}>
            ({kpis.closed}/{kpis.total} {tt("closed","مغلق")})
          </span>
        </div>
        <div style={{display:"flex", gap:10, flexWrap:"wrap"}}>
          <button
            onClick={confirmSave}
            disabled={isSaving || !!uploadingCell}
            style={{...saveBtnBig, opacity: (isSaving || uploadingCell) ? .7 : 1, cursor: (isSaving || uploadingCell) ? "wait" : "pointer"}}
          >
            {isSaving ? `⏳ ${tt("Saving…","جاري الحفظ…")}` : uploadingCell ? `📤 ${tt("Uploading images…","جاري رفع الصور…")}` : `💾 ${tt("Save Report","حفظ التقرير")}`}
          </button>
        </div>
      </div>

      {/* Modal */}
      {modal.open && (
        <div style={modalBackdrop} onClick={()=> modal.stage!=="saving" && setModal({open:false, stage:"idle", message:""})}>
          <div
            style={{...modalCard, width: modal.stage === "duplicate" ? 420 : modalCard.width}}
            onClick={(e)=>e.stopPropagation()}
            dir={isAr ? "rtl" : "ltr"}
          >
            {modal.stage === "saving" && <div style={spinner}/>}

            {modal.stage === "duplicate" ? (
              <>
                <div style={{fontSize:34, lineHeight:1}}>⚠️</div>
                <div style={{fontSize:16, fontWeight:1000, marginTop:8, color:"#92400e"}}>
                  {tt("A report already exists", "يوجد تقرير محفوظ مسبقاً")}
                </div>
                <div style={{fontSize:13, fontWeight:700, color:"#475569", marginTop:8, lineHeight:1.6}}>
                  {tt(
                    `There is already a report for ${branch} on ${date}`,
                    `يوجد تقرير لنفس الفرع ${branch} بنفس التاريخ ${date}`
                  )}
                  {modal.dup?.reportNo ? ` · #${modal.dup.reportNo}` : ""}
                  {` · ${modal.dup?.findings ?? 0} ${tt("finding(s)", "ملاحظة")}`}
                  <br/>
                  {tt(
                    "Saving again creates a second report and inflates the annual schedule.",
                    "الحفظ مرة ثانية بينشئ تقريراً مكرراً وبيضخّم أرقام الجدول السنوي."
                  )}
                </div>
                <div style={{display:"flex", flexDirection:"column", gap:8, marginTop:14}}>
                  <button
                    onClick={()=>performSave(modal.dup?.id)}
                    disabled={!modal.dup?.id}
                    style={{
                      ...saveBtnBig, padding:"11px 16px", fontSize:13,
                      opacity: modal.dup?.id ? 1 : .5,
                      cursor: modal.dup?.id ? "pointer" : "not-allowed",
                    }}
                  >
                    ♻ {tt("Update the existing report", "تحديث التقرير الموجود")}
                  </button>
                  <button
                    onClick={()=>performSave(null)}
                    style={{...smallBtn, padding:"10px 14px", fontWeight:900, background:"#fef3c7", borderColor:"#fbbf24", color:"#92400e"}}
                  >
                    ➕ {tt("Save as a separate report", "حفظ كتقرير منفصل")}
                  </button>
                  <button
                    onClick={()=>setModal({open:false,stage:"idle",message:""})}
                    style={{...smallBtn, padding:"10px 14px", fontWeight:900}}
                  >
                    ✕ {tt("Cancel", "إلغاء")}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div style={{fontSize:16, fontWeight:800, marginTop: modal.stage==="saving" ? 10 : 0, textAlign:"center"}}>
                  {modal.message || (modal.stage==="saving" ? "جاري الحفظ..." : "")}
                </div>
                {modal.stage === "error" && (
                  <button onClick={()=>setModal({open:false,stage:"idle",message:""})} style={{...smallBtn, marginTop:12}}>
                    إغلاق
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ===== AutoTextArea =====
   Grows with what is typed in it (never a scrollbar inside a finding), and —
   being flex:1 inside a column cell — stretches to the row's tallest cell, so
   every box on a row ends on the same line. The content height is measured with
   the stretch switched off for a moment; otherwise a stretched box would report
   its stretched height and the row could only ever grow. */
function AutoTextArea({ min = 84, style, value, ...rest }) {
  const ref = React.useRef(null);

  const fit = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const sx = window.scrollX, sy = window.scrollY;
    const prevFlex = el.style.flex;
    el.style.flex = "none";
    el.style.minHeight = "0px";
    el.style.height = "auto";
    const borders = el.offsetHeight - el.clientHeight;
    const h = el.scrollHeight + borders;
    el.style.height = "";
    el.style.flex = prevFlex;
    el.style.minHeight = `${Math.max(min, h)}px`;
    if (window.scrollX !== sx || window.scrollY !== sy) window.scrollTo(sx, sy);
  }, [min]);

  React.useLayoutEffect(fit, [fit, value]);

  // a width change re-wraps the text: language switch, window resize, text size
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    let lastW = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === lastW) return;
      lastW = el.clientWidth;
      fit();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);

  return (
    <textarea
      ref={ref}
      value={value}
      style={{ ...style, minHeight: min, resize: "none", overflow: "hidden" }}
      {...rest}
    />
  );
}

/* ===== ImageField ===== */
function ImageField({ list, uploading, onAdd, onRemove, label = "Upload", hint }) {
  const count = (list || []).length;
  const canAdd = count < 5 && !uploading;

  return (
    <div style={{display:"flex", flexDirection:"column", gap:6}}>
      {(count > 0 || uploading) && (
        <div style={{display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap:5}}>
          {(list||[]).map((src,i)=>(
            <a key={i} href={src} target="_blank" rel="noopener noreferrer" style={thumbBox}>
              <img src={src} alt="evidence" style={{width:"100%", height:"100%", objectFit:"cover", display:"block"}}/>
              <button onClick={(e)=>{e.preventDefault(); onRemove(i);}} title="Remove" style={thumbX}>×</button>
            </a>
          ))}
          {uploading && (
            <div style={{...thumbBox, border:"2px dashed #94a3b8", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, background:"#fef3c7"}}>
              ⏳
            </div>
          )}
        </div>
      )}

      <label title={hint} className="ins-upload-btn" style={{...uploadBtn, opacity: canAdd ? 1 : 0.5, pointerEvents: canAdd ? "auto" : "none"}}>
        {uploading ? "⏳" : <>📎 {label} <span style={{opacity:.7}}>{count}/5</span></>}
        <input
          type="file"
          accept="image/*"
          multiple
          style={{display:"none"}}
          onChange={(e)=> {
            const files = e.target.files;
            onAdd(files);
            e.target.value = "";
          }}
        />
      </label>
      {count === 0 && !uploading && (
        <span className="ins-no-print" style={{fontSize:10.5, color:"#94a3b8", textAlign:"center", lineHeight:1.3}}>
          📋 Ctrl+V
        </span>
      )}
    </div>
  );
}

/* ===== KpiTile ===== */
function KpiTile({ icon, label, value, color, bg }) {
  return (
    <div style={{
      background: bg,
      color,
      borderRadius: 12,
      padding: "10px 12px",
      border: "1px solid rgba(226,232,240,.95)",
      boxShadow: "0 4px 10px rgba(2,6,23,.05)",
      display: "flex", flexDirection: "column", gap: 2,
      minWidth: 110,
    }}>
      <div style={{display:"flex", alignItems:"center", gap:6}}>
        <span style={{fontSize:16}}>{icon}</span>
        <span style={{fontSize:10, fontWeight:1000, letterSpacing:".05em", textTransform:"uppercase", opacity:.75}}>{label}</span>
      </div>
      <div style={{fontSize:20, fontWeight:1000, lineHeight:1.1}}>{value}</div>
    </div>
  );
}

/* ===== Styles ===== */
const BORDER        = "#cbd5e1";
const BORDER_STRONG = "#64748b";
/* text columns share the room; the photo columns only need three thumbnails
   across, the risk column room for its notes */
const COLS = "1.35fr 1.1fr 1.35fr 172px 172px 230px 130px 112px";

const pageWrap   = {
  padding:"18px",
  fontFamily:'ui-sans-serif, system-ui, "Segoe UI", Cairo, Roboto, sans-serif',
  background:"linear-gradient(180deg,#f1f5f9 0%, #e0e7ff 100%)",
  minHeight:"100vh",
};

/* Modern header card with KPIs */
const modernHeaderCard = {
  background:"#fff",
  border:"1px solid #e2e8f0",
  borderRadius:18,
  padding:18,
  marginBottom:14,
  boxShadow:"0 12px 30px rgba(2,6,23,.10)",
};
const modernHeaderTop = {
  display:"flex", justifyContent:"space-between", alignItems:"center",
  flexWrap:"wrap", gap:12, marginBottom:14,
};
const brandIco = {
  width:48, height:48, borderRadius:14,
  background:"linear-gradient(135deg, #2563eb, #7c3aed)", color:"#fff",
  display:"grid", placeItems:"center", fontSize:24,
  boxShadow:"0 12px 26px rgba(37,99,235,.30)",
};
const toolBtn = {
  padding:"8px 14px", borderRadius:12,
  background:"linear-gradient(180deg,#fff,#f8fafc)", color:"#0f172a",
  border:"1px solid #cbd5e1", fontWeight:900, fontSize:12, cursor:"pointer",
  fontFamily:"inherit",
};
const aiBtn = {
  padding:"8px 14px", borderRadius:12,
  background:"linear-gradient(135deg,#7c3aed,#2563eb)", color:"#fff",
  border:"none", fontWeight:1000, fontSize:12, cursor:"pointer",
  fontFamily:"inherit", boxShadow:"0 8px 18px rgba(124,58,237,.30)",
};
const docInfoStrip = {
  display:"flex", gap:8, flexWrap:"wrap",
  padding:"10px 12px", marginBottom:14,
  background:"linear-gradient(135deg,#f8fafc,#eef2ff)",
  border:"1px dashed #cbd5e1", borderRadius:10,
};
const docChip = {
  fontSize:11, fontWeight:800, color:"#475569",
  background:"#fff", border:"1px solid #e2e8f0",
  padding:"4px 10px", borderRadius:999,
};
const kpiGrid = {
  display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(130px, 1fr))",
  gap:8, marginBottom:14,
};

const metaGrid   = { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(180px, 1fr))", gap:10 };
const metaCell   = { display:"flex", flexDirection:"column", gap:6, fontSize:12, fontWeight:800, color:"#0f172a" };
const metaInput  = { padding:"10px 12px", border:`1px solid ${BORDER}`, borderRadius:10, background:"#fff", fontFamily:"inherit", fontSize:13 };

const quickActionsBar = {
  display:"flex", gap:8, alignItems:"center", flexWrap:"wrap",
  padding:"10px 14px", marginBottom:10,
  background:"linear-gradient(135deg,#0f172a,#1e293b)",
  borderRadius:14,
  boxShadow:"0 10px 24px rgba(2,6,23,.20)",
};
const qaPrimary = {
  padding:"7px 14px", borderRadius:10,
  background:"linear-gradient(135deg,#2563eb,#1d4ed8)", color:"#fff",
  border:"none", fontWeight:1000, fontSize:12, cursor:"pointer", fontFamily:"inherit",
};
const qaSuccess = {
  padding:"7px 14px", borderRadius:10,
  background:"linear-gradient(135deg,#16a34a,#15803d)", color:"#fff",
  border:"none", fontWeight:1000, fontSize:12, cursor:"pointer", fontFamily:"inherit",
};
const qaDanger = {
  padding:"7px 14px", borderRadius:10,
  background:"linear-gradient(135deg,#dc2626,#b91c1c)", color:"#fff",
  border:"none", fontWeight:1000, fontSize:12, cursor:"pointer", fontFamily:"inherit",
};

const tableScroll = { overflowX:"auto" };
const tableWrap   = { background:"#fff", border:`1px solid ${BORDER}`, borderRadius:14, overflow:"hidden", minWidth: 1200, boxShadow:"0 8px 20px rgba(2,6,23,.06)" };
const tableGrid   = { display:"grid", gridTemplateColumns: COLS, alignItems:"stretch" };
const tableHeaderRow = { ...tableGrid, background:"linear-gradient(180deg,#0b1220,#1e293b)", color:"#fff", borderBottom:`1px solid ${BORDER_STRONG}`, fontWeight:1000, fontSize:12, letterSpacing:".03em", textTransform:"uppercase" };
const tr             = { ...tableGrid, borderBottom:`1px solid ${BORDER}` };
const th = { padding:"12px 10px", borderRight:`1px solid rgba(255,255,255,.10)`, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", boxSizing:"border-box" };
const td = { padding:8, borderRight:`1px solid ${BORDER}`, boxSizing:"border-box" };
const tdFixed = (w, extra={}) => ({ padding:8, borderRight:`1px solid ${BORDER}`, width:w, boxSizing:"border-box", ...extra });
const cellTextArea = { width:"100%", minHeight:84, resize:"vertical", padding:10, border:`1px solid ${BORDER}`, borderRadius:10, background:"#fff", boxSizing:"border-box", fontFamily:"inherit", fontSize:13 };
/* a text cell is a column so its box can stretch to the row's tallest cell */
const tdText = { ...td, display:"flex", flexDirection:"column" };
const cellTextFill = { ...cellTextArea, flex:1 };
const riskNotesArea = { ...cellTextArea, minHeight:58, marginTop:8, fontSize:12 };
const selectCell   = { width:"100%", padding:"9px 10px", border:`1px solid ${BORDER}`, borderRadius:10, background:"#fff", boxSizing:"border-box", fontFamily:"inherit", fontSize:13, cursor:"pointer" };
const iconBtnSm  = { width:30, height:30, border:`1px solid ${BORDER}`, background:"#fff", borderRadius:8, cursor:"pointer", fontSize:14, fontFamily:"inherit", display:"inline-flex", alignItems:"center", justifyContent:"center" };
const addRowBtn  = { border:`2px dashed ${BORDER}`, background:"linear-gradient(135deg,#f8fafc,#eef2ff)", padding:"10px 16px", borderRadius:10, cursor:"pointer", fontWeight:900, fontSize:13, fontFamily:"inherit", color:"#1e40af" };
const footerCard = { background:"#fff", border:`1px solid ${BORDER}`, borderRadius:14, padding:16, marginTop:14, boxShadow:"0 8px 20px rgba(2,6,23,.06)" };

const saveBar = {
  display:"flex", justifyContent:"space-between", alignItems:"center",
  flexWrap:"wrap", gap:12,
  marginTop:14, padding:"14px 18px", borderRadius:16,
  background:"linear-gradient(135deg, #0f172a, #1e293b)",
  boxShadow:"0 14px 30px rgba(2,6,23,.20)",
};
const viewBtn    = {
  background:"linear-gradient(135deg,#0ea5e9,#0284c7)", color:"#fff",
  padding:"8px 14px", border:"none", borderRadius:12, cursor:"pointer",
  fontWeight:1000, fontSize:12, fontFamily:"inherit",
  boxShadow:"0 8px 18px rgba(14,165,233,.30)",
};
const saveBtnBig = {
  background:"linear-gradient(135deg,#16a34a,#15803d)", color:"#fff",
  padding:"13px 26px", border:"none", borderRadius:14, cursor:"pointer",
  fontWeight:1000, fontSize:14, fontFamily:"inherit",
  boxShadow:"0 12px 24px rgba(22,163,74,.40)",
};
const smallBtn   = { padding:"6px 10px", borderRadius:8, border:`1px solid ${BORDER}`, background:"#fff", cursor:"pointer", fontSize:13 };
const uploadBtn  = { display:"flex", alignItems:"center", justifyContent:"center", gap:5, width:"100%", boxSizing:"border-box", fontSize:11.5, border:"1.5px dashed #93c5fd", borderRadius:9, padding:"7px 8px", cursor:"pointer", background:"#eff6ff", color:"#1e40af", fontWeight:900, fontFamily:"inherit", whiteSpace:"nowrap" };
const thumbBox   = { position:"relative", aspectRatio:"1 / 1", border:"1.5px solid #cbd5e1", borderRadius:8, overflow:"hidden", display:"block", textDecoration:"none", background:"#f8fafc" };
const thumbX     = { position:"absolute", top:2, insetInlineEnd:2, width:17, height:17, padding:0, borderRadius:"50%", border:"none", background:"rgba(239,68,68,.95)", color:"#fff", cursor:"pointer", lineHeight:"17px", fontWeight:1000, fontSize:12 };
const modalBackdrop = { position:"fixed", inset:0, background:"rgba(0,0,0,.45)", display:"flex", alignItems:"center", justifyContent:"center", zIndex: 9999 };
const modalCard = { width: 320, maxWidth: "90vw", background:"#fff", border:"1px solid #e5e7eb", borderRadius:12, boxShadow:"0 20px 50px rgba(0,0,0,.25)", padding:"16px 18px", textAlign:"center" };
const spinner = { width: 36, height: 36, borderRadius:"50%", border: "4px solid #e5e7eb", borderTop: "4px solid #16a34a", margin: "0 auto", animation: "spin 1s linear infinite" };

if (typeof document !== "undefined" && !document.getElementById("spin-keyframes")) {
  const style = document.createElement("style");
  style.id = "spin-keyframes";
  style.textContent = `@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}`;
  document.head.appendChild(style);
}
