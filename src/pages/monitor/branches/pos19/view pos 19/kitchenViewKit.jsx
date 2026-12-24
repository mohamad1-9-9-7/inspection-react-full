// src/pages/monitor/branches/pos19/view pos 19/kitchenViewKit.jsx
// ───────────────────────────────────────────────────────────────────────────
// Al Warqa Kitchen view pages — the shared look (same as the Cooking Record
// view): header bar + actions, date tree on the side, day summary cards,
// a roomy sky-blue table that scrolls sideways instead of squeezing columns.
// ───────────────────────────────────────────────────────────────────────────
import React from "react";

export const safe = (v) => (v == null ? "" : v);
export const norm = (s) => String(s ?? "").trim();
export const getId = (r) => r?.id || r?._id || r?.payload?.id || r?.payload?._id;
export const formatDMY = (iso) => {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};
export const todayDubai = () => {
  try { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }); }
  catch { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
};

export const UI = {
  panel: {
    background: "#fff", border: "1px solid #dbe3f4", borderRadius: 16,
    padding: 18, color: "#0b1f4d", direction: "ltr",
    fontFamily: 'system-ui,-apple-system,"Segoe UI",sans-serif',
  },
  headBar: {
    display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap",
    paddingBottom: 14, marginBottom: 16, borderBottom: "2px solid #e0f2fe",
  },
  titleEn: { fontWeight: 900, fontSize: 21, lineHeight: 1.2, color: "#0b1f4d" },
  titleSub: { fontWeight: 700, fontSize: 14, color: "#475569", marginTop: 3 },
  refChip: {
    display: "inline-block", background: "#e0f2fe", border: "1px solid #7dd3fc",
    color: "#0c4a6e", borderRadius: 999, padding: "6px 14px",
    fontSize: 13, fontWeight: 900, whiteSpace: "nowrap",
  },
  btnGroup: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" },
  divider: { width: 1, height: 26, background: "#e2e8f0", margin: "0 2px" },

  kpiGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 16 },
  kpiLabel: { fontSize: 13, fontWeight: 800, color: "#64748b", marginBottom: 6 },
  kpiValue: (color) => ({ fontSize: 30, fontWeight: 950, color, lineHeight: 1 }),
  kpiUnit: { fontSize: 12.5, fontWeight: 700, color: "#94a3b8", marginTop: 4 },

  banner: {
    textAlign: "center", padding: "12px 14px", marginBottom: 12, borderRadius: 12,
    background: "linear-gradient(135deg,#0c4a6e,#0284c7)", color: "#fff", fontWeight: 900,
  },
  legend: {
    display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center",
    background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 12,
    padding: "10px 16px", marginBottom: 12, fontSize: 14, fontWeight: 700, color: "#334155",
  },

  table: { width: "100%", borderCollapse: "separate", borderSpacing: 0, fontSize: 14.5, background: "#fff" },
  thGroup: {
    padding: "11px 6px", textAlign: "center", fontWeight: 900, fontSize: 14.5,
    color: "#fff", background: "#0284c7",
    border: "1px solid rgba(255,255,255,0.28)", whiteSpace: "nowrap",
  },
  thCell: {
    padding: "9px 6px", textAlign: "center", fontWeight: 800, fontSize: 13.5,
    color: "#fff", background: "#0ea5e9", lineHeight: 1.35,
    border: "1px solid rgba(255,255,255,0.28)", whiteSpace: "nowrap",
  },
  td: {
    padding: "10px 6px", textAlign: "center", verticalAlign: "middle",
    borderBottom: "1px solid #e2e8f0", borderInlineEnd: "1px solid #eef2f7",
    fontSize: 14.5, color: "#0f172a",
  },
  tdText: { textAlign: "start", whiteSpace: "normal", wordBreak: "break-word" },
  rowNo: {
    padding: "11px 6px", textAlign: "center", fontWeight: 900, fontSize: 13.5,
    color: "#94a3b8", background: "#f8fafc",
    borderBottom: "1px solid #e2e8f0", borderInlineEnd: "1px solid #e2e8f0",
  },
  input: {
    width: "100%", boxSizing: "border-box", border: "1.5px solid #c7d2fe", borderRadius: 8,
    padding: "8px 10px", fontSize: 14.5, fontFamily: "inherit", fontWeight: 600, background: "#fff",
  },
  notes: {
    marginTop: 16, border: "1px solid #fcd34d", borderInlineStart: "5px solid #f59e0b",
    borderRadius: 12, padding: "14px 18px", background: "#fffbeb", fontSize: 14.5,
    color: "#78350f", lineHeight: 1.75,
  },
  signRow: {
    marginTop: 16, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12,
  },
  signBox: {
    border: "1px solid #e2e8f0", borderRadius: 12, padding: "12px 16px", background: "#f8fafc",
    display: "flex", alignItems: "center", gap: 10, fontSize: 14.5,
  },
  empty: {
    padding: 40, border: "2px dashed #cbd5e1", borderRadius: 14,
    textAlign: "center", color: "#64748b", fontWeight: 800, fontSize: 16, background: "#f8fafc",
  },
  dash: <span style={{ color: "#cbd5e1", fontWeight: 700 }}>—</span>,
};

const TONES = {
  violet: { bg: "linear-gradient(180deg,#8b5cf6,#7c3aed)", fg: "#fff", bd: "#6d28d9" },
  sky:    { bg: "linear-gradient(180deg,#38bdf8,#0ea5e9)", fg: "#fff", bd: "#0284c7" },
  green:  { bg: "linear-gradient(180deg,#34d399,#10b981)", fg: "#fff", bd: "#059669" },
  red:    { bg: "linear-gradient(180deg,#f87171,#ef4444)", fg: "#fff", bd: "#dc2626" },
  slate:  { bg: "#fff", fg: "#0f172a", bd: "#cbd5e1" },
  dark:   { bg: "linear-gradient(180deg,#475569,#334155)", fg: "#fff", bd: "#1e293b" },
};

/** Action button — 40px tall so it is comfortably tappable. */
export function Btn({ tone = "slate", disabled, children, ...rest }) {
  const c = TONES[tone] || TONES.slate;
  return (
    <button
      type="button"
      disabled={disabled}
      style={{
        minHeight: 40, padding: "9px 16px", borderRadius: 10,
        background: disabled ? "#f1f5f9" : c.bg, color: disabled ? "#94a3b8" : c.fg,
        border: `1.5px solid ${disabled ? "#e2e8f0" : c.bd}`,
        fontWeight: 850, fontSize: 14, fontFamily: "inherit",
        cursor: disabled ? "not-allowed" : "pointer", whiteSpace: "nowrap",
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export const PILL = {
  ok:   { fg: "#166534", bg: "#dcfce7", bd: "#86efac" },
  warn: { fg: "#92400e", bg: "#fef3c7", bd: "#fcd34d" },
  bad:  { fg: "#991b1b", bg: "#fee2e2", bd: "#fca5a5" },
  info: { fg: "#0c4a6e", bg: "#e0f2fe", bd: "#7dd3fc" },
  none: { fg: "#334155", bg: "#f1f5f9", bd: "#e2e8f0" },
};

/** A coloured value chip. Empty value → a grey dash. */
export function Pill({ tone = "none", children, minWidth = 0 }) {
  if (children === "" || children == null) return UI.dash;
  const c = PILL[tone] || PILL.none;
  return (
    <span style={{
      display: "inline-block", minWidth, padding: "5px 11px", borderRadius: 999, whiteSpace: "nowrap",
      fontWeight: 900, fontSize: 14, background: c.bg, color: c.fg, border: `1.5px solid ${c.bd}`,
    }}>
      {children}
    </span>
  );
}

/** One summary card. */
export function Kpi({ label, value, unit, tone = "info" }) {
  const c = PILL[tone] || PILL.info;
  return (
    <div style={{ background: `linear-gradient(135deg,${c.bg},#f8fafc)`, border: `1px solid ${c.bd}`, borderRadius: 14, padding: "14px 16px", textAlign: "center" }}>
      <div style={UI.kpiLabel}>{label}</div>
      <div style={UI.kpiValue(c.fg)}>{value}</div>
      {unit && <div style={UI.kpiUnit}>{unit}</div>}
    </div>
  );
}

/** "Checked by / Verified by" boxes under the table. */
export function SignBox({ label, children }) {
  return (
    <div style={UI.signBox}>
      <strong style={{ whiteSpace: "nowrap", color: "#0b1f4d" }}>{label}</strong>
      <span style={{ flex: 1, minWidth: 0, fontWeight: 800 }}>{children || UI.dash}</span>
    </div>
  );
}

export function downloadBlob(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Landscape A4 PDF of a node, sliced over pages, with a title strip on each page. */
export async function nodeToPdf(node, title, fileName) {
  const [{ default: html2canvas }, { default: JsPDF }] = await Promise.all([import("../../../../../utils/html2canvasPlain"), import("jspdf")]);
  const canvas = await html2canvas(node, { scale: 2, backgroundColor: "#ffffff", windowWidth: node.scrollWidth, windowHeight: node.scrollHeight });
  const pdf = new JsPDF("l", "pt", "a4");
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 20, headerH = 44;
  const drawHead = () => {
    pdf.setFillColor(224, 242, 254);
    pdf.rect(0, 0, pageW, headerH, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(13);
    pdf.text(title, pageW / 2, 27, { align: "center" });
  };
  drawHead();
  const usableW = pageW - margin * 2;
  const ratio = usableW / canvas.width;
  const availH = pageH - (headerH + 10) - margin;
  let y = 0;
  while (y < canvas.height) {
    const sliceH = Math.min(canvas.height - y, availH / ratio);
    const pc = document.createElement("canvas");
    pc.width = canvas.width; pc.height = sliceH;
    pc.getContext("2d").drawImage(canvas, 0, y, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
    pdf.addImage(pc.toDataURL("image/png"), "PNG", margin, headerH + 10, usableW, sliceH * ratio);
    y += sliceH;
    if (y < canvas.height) { pdf.addPage("a4", "l"); drawHead(); }
  }
  pdf.save(fileName);
}
