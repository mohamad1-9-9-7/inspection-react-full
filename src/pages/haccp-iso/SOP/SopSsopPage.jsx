// src/pages/haccp-iso/SOP/SopSsopPage.jsx
import React, { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import html2canvas from "../../../utils/html2canvasPlain";
import jsPDF from "jspdf";
import mawashiLogo from "../../../assets/almawashi-logo.jpg";
import { sopsData, ssopsData, policiesData, findDoc } from "./sopRegistry";
import HaccpLinkBadge from "../FSMSManual/HaccpLinkBadge";
import API_BASE from "../../../config/api";
import { useLangState, hideSectionLangToggle } from "../../../utils/appLang";
import SopRevisionLog, { RevisionLogButton } from "./SopRevisionLog";
import SopTrainingPanel, { trainingSection } from "./SopTrainingPanel";
import { notify } from '../../../utils/notify';

const TYPE_DOC_META = "document_metadata";
function toISODate(value) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return value;
  const parts = String(value).split("/");
  if (parts.length === 3) {
    const [d, m, y] = parts;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  const dt = new Date(value);
  return Number.isNaN(dt.getTime()) ? "" : dt.toISOString().slice(0, 10);
}

function addYearsISO(value, years = 1) {
  const iso = toISODate(value);
  if (!iso) return "";
  const dt = new Date(iso);
  dt.setFullYear(dt.getFullYear() + years);
  return dt.toISOString().slice(0, 10);
}

function daysTo(value) {
  const iso = toISODate(value);
  if (!iso) return null;
  const target = new Date(`${iso}T00:00:00`);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / 86400000);
}

function reviewInfoFor(sop, meta) {
  const fromRevision = addYearsISO(sop.issueDate, 1);
  const fromRegister = meta?.nextReviewDate ? toISODate(meta.nextReviewDate) : "";
  const nextReview = fromRegister > fromRevision ? fromRegister : fromRevision;
  const diff = daysTo(nextReview);
  if (diff == null) return { nextReview, status: "active", label: "Review date not set" };
  if (diff < 0) return { nextReview, status: "overdue", label: `Overdue ${Math.abs(diff)} days` };
  if (diff <= 30) return { nextReview, status: "due", label: `Due in ${diff} days` };
  return { nextReview, status: "active", label: `Review ${nextReview}` };
}

async function fetchReportsByType(type) {
  try {
    const res = await fetch(`${API_BASE}/api/reports?type=${encodeURIComponent(type)}`, { cache: "no-store" });
    if (!res.ok) return [];
    const json = await res.json().catch(() => null);
    return Array.isArray(json) ? json : json?.data || json?.items || [];
  } catch {
    return [];
  }
}

// ─── Category colours ─────────────────────────────────────────────────────────
const categoryColors = {
  Hygiene:        { bg: "rgba(34,197,94,0.13)",  border: "rgba(34,197,94,0.40)",  text: "#15803d" },
  Sanitation:     { bg: "rgba(34,211,238,0.13)", border: "rgba(34,211,238,0.40)", text: "#0e7490" },
  "Pest Control": { bg: "rgba(251,191,36,0.13)", border: "rgba(251,191,36,0.40)", text: "#92400e" },
  Quality:        { bg: "rgba(168,85,247,0.13)", border: "rgba(168,85,247,0.40)", text: "#6b21a8" },
  Temperature:    { bg: "rgba(239,68,68,0.13)",  border: "rgba(239,68,68,0.40)",  text: "#991b1b" },
  Recall:         { bg: "rgba(249,115,22,0.13)", border: "rgba(249,115,22,0.40)", text: "#9a3412" },
  Withdrawal:     { bg: "rgba(245,158,11,0.15)", border: "rgba(245,158,11,0.45)", text: "#92400e" },
  Traceability:   { bg: "rgba(59,130,246,0.13)", border: "rgba(59,130,246,0.40)", text: "#1d4ed8" },
  Allergens:      { bg: "rgba(236,72,153,0.13)", border: "rgba(236,72,153,0.40)", text: "#9d174d" },
  Suppliers:      { bg: "rgba(20,184,166,0.13)", border: "rgba(20,184,166,0.40)", text: "#0f766e" },
  Maintenance:    { bg: "rgba(100,116,139,0.13)", border: "rgba(100,116,139,0.40)", text: "#1e3a5f" },
  Policy:         { bg: "rgba(124,58,237,0.13)",  border: "rgba(124,58,237,0.40)",  text: "#4c1d95" },
};

const allCategories = ["All", ...Object.keys(categoryColors)];

// ─── UI text per language ─────────────────────────────────────────────────────
const UI = {
  en: {
    backToHub: "Back to Hub",
    badgeLabel: "📋 SOP & sSOP",
    pageTitle: "SOP & sSOP Documents",
    pageSubtitle: "Standard Operating Procedures — Document Set SOP 1–SOP 35 · Click any card to view full details",
    tagline: "Al Mawashi Food Safety Management System · ISO 22000:2018 & HACCP aligned",
    totalSOPs: "Total SOPs",
    showing: "Showing",
    categories: "Categories",
    docSet: "Document Set",
    searchPlaceholder: "Search SOPs…",
    viewFullDetails: "View Full Details",
    noMatch: "No SOPs match your search.",
    footer: "© Al Mawashi — Quality & Food Safety System · Document Set SOP 1–SOP 35",
    closeBtn: "Close",
    docNo: "Doc No.",
    facility: "Facility",
    preparedBy: "Prepared by",
    issueDate: "Issue Date",
    revision: "Revision",
    dir: "ltr",
    filterAll: "All",
    sopSectionTitle: "Standard Operating Procedures (SOP)",
    ssopSectionTitle: "Sanitation Standard Operating Procedures (sSOP)",
    ssopCount: "sSOP Documents",
    policySectionTitle: "Policies",
    policyCount: "Policy Documents",
    viewSheets: "Sheets",
    viewIndex: "Index",
    insideLbl: "Inside",
    stepsLbl: "steps",
    revShort: "Rev",
    openDoc: "Open",
    trainingsLbl: "training",
  },
  ar: {
    backToHub: "العودة للرئيسية",
    badgeLabel: "📋 SOP & sSOP",
    pageTitle: "وثائق SOP & sSOP",
    pageSubtitle: "إجراءات التشغيل الموحدة — مجموعة وثائق SOP 1–SOP 35 · اضغط على أي بطاقة لعرض التفاصيل الكاملة",
    tagline: "نظام إدارة سلامة الأغذية لشركة المواشي · متوافق مع ISO 22000:2018 وHACCP",
    totalSOPs: "إجمالي SOPs",
    showing: "يعرض",
    categories: "الفئات",
    docSet: "مجموعة الوثائق",
    searchPlaceholder: "ابحث عن SOPs…",
    viewFullDetails: "عرض التفاصيل الكاملة",
    noMatch: "لا توجد SOPs تطابق بحثك.",
    footer: "© المواشي — نظام الجودة وسلامة الأغذية · مجموعة وثائق SOP 1–SOP 35",
    closeBtn: "إغلاق",
    docNo: "رقم الوثيقة",
    facility: "المنشأة",
    preparedBy: "أعده",
    issueDate: "تاريخ الإصدار",
    revision: "المراجعة",
    dir: "rtl",
    filterAll: "الكل",
    sopSectionTitle: "إجراءات التشغيل الموحدة (SOP)",
    ssopSectionTitle: "إجراءات التشغيل الموحدة للتعقيم (sSOP)",
    ssopCount: "وثائق sSOP",
    policySectionTitle: "السياسات",
    policyCount: "وثائق السياسات",
    viewSheets: "أوراق",
    viewIndex: "فهرس",
    insideLbl: "بداخله",
    stepsLbl: "خطوة",
    revShort: "إصدار",
    openDoc: "فتح",
    trainingsLbl: "تدريب",
  },
};

// ─── Icons ────────────────────────────────────────────────────────────────────
function IconDoc() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="currentColor" opacity="0.14" stroke="currentColor" strokeWidth="1.6" />
      <path d="M14 2v6h6" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="8" y1="13" x2="16" y2="13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="8" y1="17" x2="12" y2="17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
function IconBack({ rtl }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: rtl ? "scaleX(-1)" : "none" }}>
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}
function IconSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
    </svg>
  );
}
function IconClose() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

// ─── Modal ────────────────────────────────────────────────────────────────────
function SopModal({ sop, onClose, lang, navigate }) {
  const t = UI[lang];
  const isAr = lang === "ar";
  const catColor = categoryColors[sop.category] || categoryColors.Hygiene;
  const [saving, setSaving] = useState("");
  const [showLog, setShowLog] = useState(false);
  const modalBodyRef = useRef(null);
  const extraSection = trainingSection(sop, isAr);
  const go = (route) => { onClose(); navigate(route); };

  async function exportControlledPdf() {
    setSaving("pdf");
    try {
      const node = modalBodyRef.current;
      if (!node) throw new Error("PDF content not ready.");
      const canvas = await html2canvas(node, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
      const pdf = new jsPDF("p", "pt", "a4");
      const margin = 26;
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const imgW = pageW - margin * 2;
      const ratio = imgW / canvas.width;
      const sliceH = Math.floor((pageH - margin * 2) / ratio);
      let y = 0;
      let first = true;
      while (y < canvas.height) {
        const h = Math.min(sliceH, canvas.height - y);
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = h;
        const ctx = slice.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, slice.width, slice.height);
        ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
        if (!first) pdf.addPage("a4", "p");
        pdf.addImage(slice.toDataURL("image/jpeg", 0.96), "JPEG", margin, margin, imgW, h * ratio);
        first = false;
        y += h;
      }
      pdf.save(`${sop.docNo.replace(/[^\w-]+/g, "_")}_Rev_${sop.revision}.pdf`);
    } catch (e) {
      notify("PDF export error: " + (e?.message || e));
    } finally {
      setSaving("");
    }
  }

  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape" && !showLog) onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, showLog]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const metaFields = [
    { label: t.docNo,       value: sop.docNo },
    { label: t.facility,    value: isAr ? (sop.facilityAr || sop.facility) : sop.facility },
    { label: t.preparedBy,  value: sop.preparedBy },
    { label: t.issueDate,   value: sop.issueDate },
    { label: t.revision,    value: sop.revision },
  ];

  const renderSection = (sec, key) => (
    <div key={key} style={{ marginBottom: "24px" }}>
      <div style={{
        fontSize: "24px", fontWeight: 950, color: "#0369a1",
        marginBottom: "10px", paddingBottom: "8px",
        borderBottom: "1px solid rgba(34,211,238,0.22)",
        display: "flex", alignItems: "center", gap: "10px",
      }}>
        <span style={{
          width: "8px", height: "8px", borderRadius: "50%",
          background: "linear-gradient(135deg,#22d3ee,#22c55e)",
          display: "inline-block", flexShrink: 0,
        }} />
        {sec.heading}
      </div>
      <div style={{
        fontSize: "20px", color: "#1e293b", lineHeight: 1.8,
        whiteSpace: "pre-line", paddingInlineStart: "18px",
      }}>
        {sec.content}
      </div>
    </div>
  );

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(7,27,45,0.55)", backdropFilter: "blur(6px)",
        display: "flex", alignItems: "stretch", justifyContent: "stretch", padding: 0,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        width: "100%", height: "100%", borderRadius: 0,
        background: "#fff", display: "flex", flexDirection: "column", overflow: "hidden",
        direction: t.dir,
      }}>
        {/* Header */}
        <div style={{
          padding: "20px 40px 16px",
          background: "linear-gradient(135deg,rgba(34,211,238,0.10),rgba(34,197,94,0.07))",
          borderBottom: "1px solid rgba(15,23,42,0.08)", flexShrink: 0,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
              <div style={{
                width: "46px", height: "46px", borderRadius: "12px", flexShrink: 0,
                background: "linear-gradient(135deg,rgba(34,211,238,0.20),rgba(34,197,94,0.14))",
                border: "1px solid rgba(34,211,238,0.34)",
                display: "flex", alignItems: "center", justifyContent: "center", color: "#0369a1",
              }}>
                <IconDoc />
              </div>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "12px", fontWeight: 900, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.10em" }}>
                    {sop.number}
                  </span>
                  <span style={{
                    fontSize: "10px", fontWeight: 900, padding: "3px 10px", borderRadius: "999px",
                    background: catColor.bg, border: `1px solid ${catColor.border}`, color: catColor.text,
                  }}>
                    {isAr ? (sop.categoryAr || sop.category) : sop.category}
                  </span>
                </div>
                <div style={{ fontSize: "22px", fontWeight: 980, color: "#071b2d", lineHeight: 1.25, marginTop: "4px" }}>
                  {isAr ? (sop.titleAr || sop.title) : sop.title}
                </div>
                <div style={{ fontSize: "13px", color: "#475569", marginTop: "3px" }}>
                  {isAr ? (sop.subtitleAr || sop.subtitle) : sop.subtitle}
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
              <RevisionLogButton sop={sop} isAr={isAr} onOpen={() => setShowLog(true)} />
              <button onClick={onClose} style={{
                flexShrink: 0, width: "36px", height: "36px", borderRadius: "10px",
                background: "rgba(15,23,42,0.06)", border: "1px solid rgba(15,23,42,0.12)",
                cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#334155",
              }} title="Close">
                <IconClose />
              </button>
            </div>
          </div>

          {/* Meta pills */}
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "14px" }}>
            {metaFields.map((m) => (
              <div key={m.label} style={{
                padding: "5px 12px", borderRadius: "10px",
                background: "rgba(241,245,249,0.90)", border: "1px solid rgba(15,23,42,0.08)",
                display: "flex", gap: "6px", alignItems: "baseline",
              }}>
                <span style={{ fontSize: "10px", fontWeight: 800, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.07em" }}>{m.label}</span>
                <span style={{ fontSize: "12px", fontWeight: 900, color: "#1e293b" }}>{m.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Body */}
        <div style={{ overflowY: "auto", flex: 1, width: "100%", boxSizing: "border-box", padding: "24px 40px 40px" }}>
          <SopTrainingPanel sop={sop} isAr={isAr} go={go} />

          {/* The controlled document itself (this part goes into the PDF) */}
          <div ref={modalBodyRef} data-sop-modal-body={sop.id} style={{ background: "#fff" }}>
            {sop.sections.map((sec, i) => renderSection({
              heading: isAr ? (sec.headingAr || sec.heading) : sec.heading,
              content: isAr ? (sec.contentAr || sec.content) : sec.content,
            }, i))}
            {extraSection && renderSection(extraSection, "training")}
          </div>
        </div>

        {/* Footer */}
        <div style={{
          padding: "12px 40px", borderTop: "1px solid rgba(15,23,42,0.08)",
          background: "rgba(248,250,252,0.95)", display: "flex", justifyContent: "flex-end", flexShrink: 0,
        }}>
          <button onClick={exportControlledPdf} style={{
            padding: "9px 18px", borderRadius: "12px", fontSize: "14px", fontWeight: 900,
            background: "#0f766e", border: "1px solid #0f766e", color: "#fff", cursor: "pointer", marginInlineEnd: 8,
          }}>
            {saving === "pdf" ? "Exporting..." : "Controlled PDF"}
          </button>
          <button onClick={onClose} style={{
            padding: "9px 28px", borderRadius: "12px", fontSize: "14px", fontWeight: 900,
            background: "linear-gradient(135deg,rgba(34,211,238,0.18),rgba(34,197,94,0.12))",
            border: "1px solid rgba(34,211,238,0.38)", color: "#052336", cursor: "pointer",
          }}>
            {t.closeBtn}
          </button>
        </div>
      </div>
      {showLog && <SopRevisionLog sop={sop} isAr={isAr} onClose={() => setShowLog(false)} />}
    </div>
  );
}

// ─── Document cards ───────────────────────────────────────────────────────────
// Each document is drawn as a controlled sheet: a coloured spine carrying its
// number, a folded corner, and the procedure steps it contains ("Inside").
const ACCENTS = {
  blue:   { spine: "linear-gradient(180deg,#0ea5e9,#0369a1)", ink: "#0369a1", soft: "rgba(14,165,233,0.10)", line: "rgba(14,165,233,0.45)" },
  green:  { spine: "linear-gradient(180deg,#22c55e,#0f766e)", ink: "#0f766e", soft: "rgba(34,197,94,0.10)",  line: "rgba(34,197,94,0.45)" },
  purple: { spine: "linear-gradient(180deg,#a855f7,#5b21b6)", ink: "#5b21b6", soft: "rgba(124,58,237,0.09)", line: "rgba(124,58,237,0.45)" },
};
const REVIEW_STYLE = {
  overdue: { dot: "#dc2626", color: "#991b1b", bg: "#fee2e2" },
  due:     { dot: "#f59e0b", color: "#92400e", bg: "#fef3c7" },
  active:  { dot: "#16a34a", color: "#166534", bg: "#dcfce7" },
};
const FRAME_RE = /^(purpose|scope|responsibilit|frequency|materials|definitions|references|records|acceptance|actions if|verification)/i;

function splitNumber(number) {
  const m = String(number || "").match(/^(.*?)\s*(\d+)\s*$/);
  if (!m) return { prefix: number, num: "" };
  return { prefix: m[1].toUpperCase(), num: m[2].padStart(2, "0") };
}

/** The procedure steps of a document, without the frame sections. */
function insideSteps(sop, isAr) {
  const secs = Array.isArray(sop.sections) ? sop.sections : [];
  const strip = (h) => String(h || "").replace(/^[\d.٠-٩]+\s*/, "").trim();
  let steps = secs.filter((x) => /^\d+\.\d/.test(String(x.heading || "")));
  if (!steps.length) steps = secs.filter((x) => !FRAME_RE.test(strip(x.heading)));
  return steps.map((x) => strip(isAr ? (x.headingAr || x.heading) : x.heading)).filter(Boolean);
}

function SopCard({ sop, isAr, t, hoverId, setHoverId, setSelectedSop, accent = "blue", meta }) {
  const isHover = hoverId === sop.id;
  const ac = ACCENTS[accent] || ACCENTS.blue;
  const catColor = categoryColors[sop.category] || categoryColors.Hygiene;
  const review = reviewInfoFor(sop, meta);
  const rs = REVIEW_STYLE[review.status] || REVIEW_STYLE.active;
  const { prefix, num } = splitNumber(sop.number);
  const steps = insideSteps(sop, isAr);
  const shown = steps.slice(0, 3);
  const more = steps.length - shown.length;
  const open = () => setSelectedSop(sop);
  const [showLog, setShowLog] = useState(false);
  const nTrain = (sop.trainings || []).length;

  return (
    <div
      role="button" tabIndex={0}
      onClick={open}
      onKeyDown={(e) => { if (e.key === "Enter") open(); }}
      onMouseEnter={() => setHoverId(sop.id)}
      onMouseLeave={() => setHoverId(null)}
      style={{
        position: "relative", display: "flex", minHeight: 210, cursor: "pointer",
        borderRadius: 14, background: "#fff",
        border: `1px solid ${isHover ? ac.line : "rgba(15,23,42,0.12)"}`,
        boxShadow: isHover
          ? `0 22px 44px rgba(15,23,42,0.14), 6px 6px 0 -1px #fff, 6px 6px 0 0 ${ac.line}`
          : "0 8px 22px rgba(15,23,42,0.07), 5px 5px 0 -1px #fff, 5px 5px 0 0 rgba(15,23,42,0.10)",
        transform: isHover ? "translateY(-4px) rotate(-0.3deg)" : "none",
        transition: "transform .2s ease, box-shadow .2s ease, border-color .2s ease",
        textAlign: isAr ? "right" : "left",
      }}
    >
      {/* Spine */}
      <div style={{
        width: 64, flexShrink: 0, background: ac.spine, color: "#fff",
        borderStartStartRadius: 13, borderEndStartRadius: 13,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between",
        padding: "14px 0 12px",
      }}>
        <div style={{ textAlign: "center", lineHeight: 1 }}>
          <div style={{ fontSize: 10, fontWeight: 900, letterSpacing: "0.14em", opacity: 0.85 }}>{prefix}</div>
          <div style={{ fontSize: 30, fontWeight: 990, marginTop: 4, fontVariantNumeric: "tabular-nums" }}>{num}</div>
        </div>
        <div title={review.label} style={{
          width: 12, height: 12, borderRadius: "50%", background: rs.dot,
          border: "2px solid rgba(255,255,255,0.9)", boxShadow: `0 0 0 3px ${rs.dot}33`,
        }} />
      </div>

      {/* Folded corner */}
      <div aria-hidden="true" style={{
        position: "absolute", top: -1, insetInlineEnd: -1, width: 26, height: 26,
        background: `linear-gradient(${isAr ? "135deg" : "225deg"}, #f1f5f9 50%, ${ac.soft} 50%)`,
        borderEndStartRadius: 6, borderStartEndRadius: 14,
        boxShadow: "-2px 2px 4px rgba(15,23,42,0.08)",
      }} />

      {/* Sheet */}
      <div style={{ flex: 1, minWidth: 0, padding: "14px 18px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", paddingInlineEnd: 18 }}>
          <span style={{
            fontSize: 10, fontWeight: 900, padding: "3px 9px", borderRadius: 999,
            background: catColor.bg, border: `1px solid ${catColor.border}`, color: catColor.text,
          }}>
            {isAr ? (sop.categoryAr || sop.category) : sop.category}
          </span>
          <span style={{ fontSize: 10, fontWeight: 900, padding: "3px 9px", borderRadius: 999, background: rs.bg, color: rs.color }}>
            {review.label}
          </span>
          {nTrain > 0 && (
            <span title={sop.trainings.join(" · ")} style={{ fontSize: 10, fontWeight: 900, padding: "3px 9px", borderRadius: 999, background: "#e0f2fe", color: "#075985" }}>
              🎓 {nTrain} {t.trainingsLbl}
            </span>
          )}
        </div>

        <div style={{ fontSize: 17, fontWeight: 950, color: "#071b2d", lineHeight: 1.25 }}>
          {isAr ? (sop.titleAr || sop.title) : sop.title}
        </div>
        <div style={{
          fontSize: 12, color: "#64748b", lineHeight: 1.5,
          display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden",
        }}>
          {isAr ? (sop.subtitleAr || sop.subtitle) : sop.subtitle}
        </div>

        {shown.length > 0 && (
          <div style={{
            borderInlineStart: `3px solid ${ac.line}`, background: ac.soft,
            borderRadius: 8, padding: "7px 10px", display: "flex", flexDirection: "column", gap: 3,
          }}>
            <div style={{ fontSize: 10, fontWeight: 900, color: ac.ink, letterSpacing: "0.08em", textTransform: "uppercase" }}>
              {t.insideLbl} · {steps.length} {t.stepsLbl}
            </div>
            {shown.map((h, i) => (
              <div key={i} style={{ fontSize: 12, fontWeight: 750, color: "#1e293b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                <span style={{ color: ac.ink, fontWeight: 900 }}>{i + 1}.</span> {h}
              </div>
            ))}
            {more > 0 && <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b" }}>+{more}</div>}
          </div>
        )}

        {/* Document-control footer */}
        <div style={{
          marginTop: "auto", paddingTop: 8, borderTop: "1px dashed rgba(15,23,42,0.18)",
          display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
          fontSize: 11, fontWeight: 800, color: "#475569",
        }}>
          <span style={{ fontFamily: "ui-monospace,Consolas,monospace", color: "#0f172a" }}>{sop.docNo}</span>
          <RevisionLogButton sop={sop} isAr={isAr} compact onOpen={() => setShowLog(true)} />
          <span>{sop.issueDate}</span>
          <span style={{
            marginInlineStart: "auto", color: ac.ink, fontWeight: 900,
            display: "inline-flex", alignItems: "center", gap: 4,
            opacity: isHover ? 1 : 0.55, transition: "opacity .18s ease",
          }}>
            {t.openDoc}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
              style={{ transform: isAr ? "scaleX(-1)" : "none" }}>
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </span>
        </div>
      </div>
      {showLog && <SopRevisionLog sop={sop} isAr={isAr} onClose={() => setShowLog(false)} />}
    </div>
  );
}

/** Compact index row: the whole document set on one screen. */
function SopIndexRow({ sop, isAr, t, setSelectedSop, accent = "blue", meta }) {
  const ac = ACCENTS[accent] || ACCENTS.blue;
  const catColor = categoryColors[sop.category] || categoryColors.Hygiene;
  const review = reviewInfoFor(sop, meta);
  const rs = REVIEW_STYLE[review.status] || REVIEW_STYLE.active;
  const { prefix, num } = splitNumber(sop.number);
  const steps = insideSteps(sop, isAr).length;
  return (
    <div
      role="button" tabIndex={0}
      onClick={() => setSelectedSop(sop)}
      onKeyDown={(e) => { if (e.key === "Enter") setSelectedSop(sop); }}
      className="sop-index-row"
      style={{
        display: "grid", gridTemplateColumns: "70px minmax(0,1fr) 130px 170px 70px 190px",
        alignItems: "center", gap: 12, padding: "9px 14px", cursor: "pointer",
        background: "#fff", borderBottom: "1px solid rgba(15,23,42,0.07)",
        textAlign: isAr ? "right" : "left",
      }}
    >
      <div style={{
        background: ac.spine, color: "#fff", borderRadius: 8, padding: "4px 0",
        textAlign: "center", lineHeight: 1.05,
      }}>
        <div style={{ fontSize: 9, fontWeight: 900, letterSpacing: "0.1em", opacity: 0.85 }}>{prefix}</div>
        <div style={{ fontSize: 16, fontWeight: 990 }}>{num}</div>
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 900, color: "#071b2d", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {isAr ? (sop.titleAr || sop.title) : sop.title}
        </div>
        <div style={{ fontSize: 11, color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {steps ? `${steps} ${t.stepsLbl} · ` : ""}{isAr ? (sop.subtitleAr || sop.subtitle) : sop.subtitle}
        </div>
      </div>
      <span style={{
        justifySelf: "start", fontSize: 10, fontWeight: 900, padding: "3px 9px", borderRadius: 999,
        background: catColor.bg, border: `1px solid ${catColor.border}`, color: catColor.text,
      }}>
        {isAr ? (sop.categoryAr || sop.category) : sop.category}
      </span>
      <span style={{ fontSize: 11, fontWeight: 800, fontFamily: "ui-monospace,Consolas,monospace", color: "#0f172a", overflow: "hidden", textOverflow: "ellipsis" }}>{sop.docNo}</span>
      <span style={{ fontSize: 11, fontWeight: 800, color: "#475569" }}>{t.revShort} {sop.revision}</span>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 900, color: rs.color }}>
        <span style={{ width: 9, height: 9, borderRadius: "50%", background: rs.dot, flexShrink: 0 }} />
        {review.label}
      </span>
    </div>
  );
}

/** One document group (SOP / sSOP / Policy) in the chosen view. */
function SopGroup({ docs, view, accent, ...rest }) {
  if (view === "index") {
    return (
      <div style={{ borderRadius: 14, overflow: "hidden", border: "1px solid rgba(15,23,42,0.12)", boxShadow: "0 8px 22px rgba(15,23,42,0.06)", marginBottom: 30 }}>
        {docs.map((sop) => <SopIndexRow key={sop.id} sop={sop} accent={accent} meta={rest.docMeta[sop.docNo]} {...rest} />)}
      </div>
    );
  }
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 20, marginBottom: 34, paddingInlineEnd: 6 }}>
      {docs.map((sop) => <SopCard key={sop.id} sop={sop} accent={accent} meta={rest.docMeta[sop.docNo]} {...rest} />)}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SopSsopPage() {
  const navigate = useNavigate();
  const [lang, setLang] = useLangState("en");
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [hoverId, setHoverId] = useState(null);
  const [selectedSop, setSelectedSop] = useState(null);
  const [docMeta, setDocMeta] = useState({});

  const t = UI[lang];
  const isAr = lang === "ar";

  const refreshDocMeta = useCallback(async () => {
    const records = await fetchReportsByType(TYPE_DOC_META);
    const map = {};
    records.forEach((r) => {
      if (r?.payload?.docNo) map[r.payload.docNo] = r.payload;
    });
    setDocMeta(map);
  }, []);

  useEffect(() => {
    refreshDocMeta();
  }, [refreshDocMeta]);

  const location = useLocation();
  useEffect(() => {
    const focus = new URLSearchParams(location.search).get("focus");
    const doc = focus && findDoc(focus);
    if (doc) setSelectedSop(doc);
  }, [location.search]);

  const [view, setView] = useState(() => {
    try { return localStorage.getItem("sop_view_mode") === "index" ? "index" : "sheets"; } catch { return "sheets"; }
  });
  const changeView = (v) => {
    setView(v);
    try { localStorage.setItem("sop_view_mode", v); } catch (err) { console.warn("SopSsopPage.jsx: ignored error", err); /* UI preference only */  }
  };

  const matches = useCallback((s) => {
    const matchCat = activeCategory === "All" || s.category === activeCategory;
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      s.title.toLowerCase().includes(q) ||
      s.titleAr?.toLowerCase().includes(q) ||
      s.number.toLowerCase().includes(q) ||
      s.docNo.toLowerCase().includes(q) ||
      s.facility.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q);
    return matchCat && matchSearch;
  }, [search, activeCategory]);

  const filtered = useMemo(() => sopsData.filter(matches), [matches]);
  const filteredSsop = useMemo(() => ssopsData.filter(matches), [matches]);
  const filteredPolicy = useMemo(() => policiesData.filter(matches), [matches]);
  const groupProps = { view, isAr, t, hoverId, setHoverId, setSelectedSop, docMeta };

  return (
    <main style={{
      minHeight: "100vh", padding: "28px 18px",
      background:
        "radial-gradient(circle at 12% 10%, rgba(34,211,238,0.22) 0, rgba(255,255,255,1) 42%)," +
        "radial-gradient(circle at 88% 12%, rgba(34,197,94,0.16) 0, rgba(255,255,255,0) 55%)," +
        "radial-gradient(circle at 50% 100%, rgba(59,130,246,0.16) 0, rgba(255,255,255,0) 58%)",
      fontFamily: 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
      color: "#071b2d", direction: t.dir,
    }}>
      {selectedSop && <SopModal sop={selectedSop} onClose={() => setSelectedSop(null)} lang={lang} navigate={navigate} />}

      <div style={{ width: "100%", margin: "0 auto" }}>
        {/* Top Bar */}
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          gap: "14px", padding: "14px 16px", borderRadius: "18px",
          background: "rgba(255,255,255,0.84)", border: "1px solid rgba(15,23,42,0.18)",
          boxShadow: "0 14px 40px rgba(2,132,199,0.12)", backdropFilter: "blur(12px)",
          marginBottom: "18px", flexWrap: "wrap", position: "relative", overflow: "hidden",
        }}>
          <div aria-hidden="true" style={{
            position: "absolute", inset: 0, pointerEvents: "none",
            background:
              "radial-gradient(800px 220px at 15% 0%,rgba(34,211,238,0.18),transparent 60%)," +
              "radial-gradient(800px 220px at 85% 10%,rgba(34,197,94,0.14),transparent 60%)",
            opacity: 0.9,
          }} />

          {/* Brand */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, position: "relative" }}>
            <img src={mawashiLogo} alt="Al Mawashi Logo" style={{
              width: "46px", height: "46px", borderRadius: "12px", objectFit: "cover",
              border: "1px solid rgba(2,132,199,0.18)", background: "#fff",
            }} />
            <div>
              <div style={{ fontSize: "14px", fontWeight: 950, lineHeight: 1.2 }}>TRANS EMIRATES LIVESTOCK TRADING L.L.C.</div>
              <div style={{ fontSize: "12px", fontWeight: 750, opacity: 0.78, marginTop: "4px" }}>AL MAWASHI — Food Safety System</div>
            </div>
          </div>

          {/* Right controls */}
          <div style={{ display: "flex", gap: "10px", alignItems: "center", position: "relative" }}>
            {/* Lang toggle */}
            {!hideSectionLangToggle() && (
            <div style={{
              display: "flex", borderRadius: "999px", overflow: "hidden",
              border: "1px solid rgba(34,211,238,0.40)",
            }}>
              {["en", "ar"].map((l) => (
                <button key={l} onClick={() => setLang(l)} style={{
                  padding: "7px 16px", fontSize: "13px", fontWeight: 900, cursor: "pointer",
                  background: lang === l
                    ? "linear-gradient(135deg,rgba(34,211,238,0.30),rgba(34,197,94,0.20))"
                    : "rgba(255,255,255,0.70)",
                  border: "none", color: lang === l ? "#052336" : "#64748b",
                  transition: "all .15s ease",
                }}>
                  {l === "en" ? "EN" : "العربية"}
                </button>
              ))}
            </div>
            )}

            <button style={{
              display: "inline-flex", alignItems: "center", gap: "6px",
              padding: "8px 14px", borderRadius: "999px", fontSize: "13px", fontWeight: 800,
              color: "#0369a1", background: "rgba(34,211,238,0.10)",
              border: "1px solid rgba(34,211,238,0.30)", cursor: "pointer",
            }} onClick={() => navigate("/haccp-iso")}>
              <IconBack rtl={isAr} /> {t.backToHub}
            </button>

            <div style={{
              display: "inline-flex", alignItems: "center", gap: "8px",
              padding: "9px 12px", borderRadius: "999px", fontSize: "12px", fontWeight: 900,
              color: "#052336",
              background: "linear-gradient(135deg,rgba(34,211,238,0.20),rgba(34,197,94,0.14))",
              border: "1px solid rgba(34,211,238,0.38)",
            }}>
              {t.badgeLabel}
            </div>
          </div>
        </div>

        {/* Page Header */}
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "16px", margin: "14px 0 18px", flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: "26px", fontWeight: 980, letterSpacing: "0.02em" }}>{t.pageTitle}</div>
            <div style={{ fontSize: "13px", fontWeight: 750, opacity: 0.82, marginTop: "6px" }}>{t.pageSubtitle}</div>
            <HaccpLinkBadge clauses={["7.5", "8.2"]} label="Documented Information + PRPs" />
          </div>
          <p style={{ fontSize: "13px", fontWeight: 750, color: "#334155", maxWidth: "400px", margin: 0 }}>{t.tagline}</p>
        </header>

        {/* Stats */}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "18px" }}>
          {[
            { label: t.totalSOPs, value: sopsData.length, color: "#0369a1" },
            { label: t.ssopCount, value: ssopsData.length, color: "#0e7490" },
            { label: t.showing,   value: filtered.length + filteredSsop.length + filteredPolicy.length, color: "#15803d" },
            { label: t.policyCount, value: policiesData.length, color: "#4c1d95" },
          ].map((s) => (
            <div key={s.label} style={{
              padding: "10px 16px", borderRadius: "14px",
              background: "rgba(255,255,255,0.88)", border: "1px solid rgba(15,23,42,0.12)",
              boxShadow: "0 6px 18px rgba(2,132,199,0.08)",
            }}>
              <div style={{ fontSize: "22px", fontWeight: 980, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: "11px", fontWeight: 800, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em" }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px", alignItems: "center" }}>
          <div style={{
            display: "flex", alignItems: "center", gap: "8px", padding: "9px 14px", borderRadius: "12px",
            background: "rgba(255,255,255,0.92)", border: "1px solid rgba(15,23,42,0.16)",
            boxShadow: "0 4px 12px rgba(2,132,199,0.06)", flex: "1", minWidth: "220px", maxWidth: "340px",
          }}>
            <IconSearch />
            <input
              style={{ border: "none", outline: "none", background: "transparent", fontSize: "14px", fontWeight: 700, color: "#071b2d", flex: 1 }}
              placeholder={t.searchPlaceholder}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {allCategories.map((cat) => {
            const active = activeCategory === cat;
            const label = cat === "All" ? t.filterAll : (isAr ? (sopsData.find(s => s.category === cat)?.categoryAr || cat) : cat);
            return (
              <button key={cat}
                style={{
                  padding: "8px 14px", borderRadius: "999px", fontSize: "12px", fontWeight: 900,
                  cursor: "pointer", transition: "all .15s ease",
                  background: active ? "linear-gradient(135deg,rgba(34,211,238,0.25),rgba(34,197,94,0.18))" : "rgba(255,255,255,0.80)",
                  border: active ? "1px solid rgba(34,211,238,0.55)" : "1px solid rgba(15,23,42,0.14)",
                  color: active ? "#052336" : "#334155",
                  boxShadow: active ? "0 6px 16px rgba(34,211,238,0.16)" : "none",
                }}
                onClick={() => setActiveCategory(cat)}
              >
                {label}
              </button>
            );
          })}

          {/* View switch */}
          <div style={{
            marginInlineStart: "auto", display: "inline-flex", padding: 3, borderRadius: 12,
            background: "rgba(255,255,255,0.92)", border: "1px solid rgba(15,23,42,0.16)",
          }}>
            {[["sheets", t.viewSheets, "▦"], ["index", t.viewIndex, "☰"]].map(([v, label, ic]) => (
              <button key={v} onClick={() => changeView(v)} style={{
                padding: "6px 14px", borderRadius: 9, border: "none", cursor: "pointer",
                fontSize: 12, fontWeight: 900,
                background: view === v ? "linear-gradient(135deg,#0ea5e9,#0369a1)" : "transparent",
                color: view === v ? "#fff" : "#334155",
              }}>
                {ic} {label}
              </button>
            ))}
          </div>
        </div>
        <style>{`.sop-index-row:hover{background:#f0f9ff !important}`}</style>

        {/* ── SOP Grid ── */}
        <section aria-label="SOP documents">
          {/* Section header */}
          <div style={{
            display: "flex", alignItems: "center", gap: "12px",
            margin: "8px 0 14px", paddingBottom: "10px",
            borderBottom: "2px solid rgba(34,211,238,0.30)",
          }}>
            <div style={{
              padding: "5px 16px", borderRadius: "999px", fontSize: "13px", fontWeight: 900,
              background: "linear-gradient(135deg,rgba(34,211,238,0.22),rgba(34,197,94,0.15))",
              border: "1px solid rgba(34,211,238,0.45)", color: "#052336",
            }}>
              SOP
            </div>
            <div style={{ fontSize: "16px", fontWeight: 900, color: "#0369a1" }}>
              {t.sopSectionTitle}
            </div>
            <div style={{ fontSize: "12px", color: "#64748b", fontWeight: 800 }}>
              ({filtered.length} / {sopsData.length})
            </div>
          </div>

          {filtered.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 0", color: "#64748b", fontWeight: 800 }}>{t.noMatch}</div>
          ) : (
            <SopGroup docs={filtered} accent="blue" {...groupProps} />
          )}
        </section>

        {/* ── sSOP Grid ── */}
        <section aria-label="sSOP documents">
          <div style={{
            display: "flex", alignItems: "center", gap: "12px",
            margin: "8px 0 14px", paddingBottom: "10px",
            borderBottom: "2px solid rgba(34,197,94,0.30)",
          }}>
            <div style={{
              padding: "5px 16px", borderRadius: "999px", fontSize: "13px", fontWeight: 900,
              background: "linear-gradient(135deg,rgba(34,197,94,0.22),rgba(20,184,166,0.15))",
              border: "1px solid rgba(34,197,94,0.45)", color: "#052336",
            }}>
              sSOP
            </div>
            <div style={{ fontSize: "16px", fontWeight: 900, color: "#15803d" }}>
              {t.ssopSectionTitle}
            </div>
            <div style={{ fontSize: "12px", color: "#64748b", fontWeight: 800 }}>
              ({filteredSsop.length} / {ssopsData.length})
            </div>
          </div>
          {filteredSsop.length === 0
            ? <div style={{ textAlign: "center", padding: "24px 0", color: "#64748b", fontWeight: 800 }}>{t.noMatch}</div>
            : <SopGroup docs={filteredSsop} accent="green" {...groupProps} />}
        </section>

        {/* ── Policy Grid ── */}
        <section aria-label="Policy documents">
          <div style={{
            display: "flex", alignItems: "center", gap: "12px",
            margin: "8px 0 14px", paddingBottom: "10px",
            borderBottom: "2px solid rgba(124,58,237,0.30)",
          }}>
            <div style={{
              padding: "5px 16px", borderRadius: "999px", fontSize: "13px", fontWeight: 900,
              background: "linear-gradient(135deg,rgba(124,58,237,0.18),rgba(168,85,247,0.12))",
              border: "1px solid rgba(124,58,237,0.45)", color: "#4c1d95",
            }}>
              Policy
            </div>
            <div style={{ fontSize: "16px", fontWeight: 900, color: "#4c1d95" }}>
              {t.policySectionTitle}
            </div>
            <div style={{ fontSize: "12px", color: "#64748b", fontWeight: 800 }}>
              ({filteredPolicy.length} / {policiesData.length})
            </div>
          </div>
          {filteredPolicy.length === 0
            ? <div style={{ textAlign: "center", padding: "24px 0", color: "#64748b", fontWeight: 800 }}>{t.noMatch}</div>
            : <SopGroup docs={filteredPolicy} accent="purple" {...groupProps} />}
        </section>

        <div style={{ marginTop: 24, fontSize: 12, color: "#64748b", fontWeight: 800, textAlign: "center", opacity: 0.95 }}>
          {t.footer}
        </div>
      </div>
    </main>
  );
}
