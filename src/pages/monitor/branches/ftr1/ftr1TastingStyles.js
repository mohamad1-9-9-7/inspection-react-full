// src/pages/monitor/branches/ftr1/ftr1TastingStyles.js
// Phone-sized styles for the food tasting answer pages (staff phone page and the
// public QR page). Kept apart from the component so both screens share one look.

export const TASTING_PHONE_STYLES = {
  page: { maxWidth: 560, margin: "0 auto", padding: 12, color: "#0b1f4d", fontFamily: "inherit" },
  head: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, background: "linear-gradient(135deg,#1d4ed8,#0ea5e9)", color: "#fff", borderRadius: 16, padding: "14px 16px", marginBottom: 12 },
  langBtn: { background: "#fff", color: "#1d4ed8", border: "none", borderRadius: 999, width: 42, height: 42, fontWeight: 900, cursor: "pointer" },
  card: { background: "#fff", border: "1px solid #dbe3f4", borderRadius: 14, padding: 14, marginBottom: 10, boxShadow: "0 2px 8px rgba(15,23,42,.05)" },
  cardTitle: { fontWeight: 900, fontSize: 15 },
  label: { display: "block", fontWeight: 800, fontSize: 13, margin: "10px 0 4px" },
  input: { width: "100%", boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 10, padding: "10px 12px", fontSize: 15 },
  scoreBtn: { border: "1px solid #cbd5e1", background: "#f8fafc", color: "#0f172a", borderRadius: 10, padding: "6px 2px", cursor: "pointer", lineHeight: 1.2 },
  note: { background: "#e0f2fe", color: "#075985", borderRadius: 10, padding: "8px 10px", fontSize: 13, fontWeight: 700 },
  warn: { background: "#fef2f2", color: "#991b1b", fontWeight: 800 },
  ok: { background: "#dcfce7", color: "#166534", fontWeight: 800 },
  send: { width: "100%", background: "#1d4ed8", color: "#fff", border: "none", borderRadius: 14, padding: "14px 16px", fontSize: 16, fontWeight: 900, cursor: "pointer", marginBottom: 24 },
};
