// src/pages/monitor/branches/_shared/branchViewKit.jsx
// 🧰 عدة العرض الموحّدة لكل الفروع (POS / FTR / Production)
// تصميم زجاجي (glassmorphism) بألوان طيفية خفيفة:
//   السنة = بنفسجي باستيل، الشهر = سماوي باستيل، اليوم = زمردي باستيل
// تُستخدم من كل ملفات العرض السبعة لتوحيد شجرة التاريخ والإطار العام.

import React, { useEffect, useMemo, useRef, useState } from "react";
import mawashiLogo from "../../../../assets/almawashi-logo.jpg";
import { canDelete } from "../../../../utils/perms";
import API_BASE from "../../../../config/api";

/* All branch report views live under the "daily" permission section. */
export const PERM_SECTION = "daily";

/* =========================================================
   Helpers مشتركة
   ========================================================= */
export const safe = (v) => (v ?? "");

export const getId = (r) => r?.id || r?._id || r?.payload?.id || r?.payload?._id;

const unwrapReportRows = (json) => Array.isArray(json) ? json : json?.data || json?.items || [];

/** Lightweight archive index: dates and ids only; report payloads stay on the server. */
export async function listReportDateIndex(type, { signal } = {}) {
  const qs = new URLSearchParams({ type, dates: "1", lite: "1", limit: "5000" });
  const res = await fetch(`${API_BASE}/api/reports?${qs.toString()}`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) throw new Error(`Failed to list ${type} report dates (${res.status})`);
  return unwrapReportRows(await res.json().catch(() => null))
    .map((row) => ({
      ...row,
      id: getId(row),
      reportDate: row?.reportDate || row?.payload?.reportDate || row?.date || row?.payload?.date || "",
    }))
    .filter((row) => row.reportDate)
    .sort((a, b) => String(b.reportDate).localeCompare(String(a.reportDate)));
}

/** Fetch only the full report for the date selected in the archive tree. */
export async function getReportByDate(type, date, { signal } = {}) {
  if (!date) return null;
  const qs = new URLSearchParams({ type, reportDate: String(date) });
  const res = await fetch(`${API_BASE}/api/reports?${qs.toString()}`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) throw new Error(`Failed to load ${type} report (${res.status})`);
  const rows = unwrapReportRows(await res.json().catch(() => null));
  return rows.find((row) => String(row?.reportDate || row?.payload?.reportDate || row?.payload?.date || row?.payload?.cutDate || "").slice(0, 10) === String(date).slice(0, 10)) || rows[0] || null;
}

/* Toolbar button. Callers still pass the colour they always did; it is mapped
   to one of the ISO_UI kinds so a toolbar no longer shows five unrelated
   solid colours (green PDF, teal JSON, orange import, red delete…). Destructive
   stays red, Save stays green, Edit violet — everything else is quiet white. */
const BTN_KIND_BY_HEX = {
  "#dc2626": "danger", "#c0392b": "danger", "#ef4444": "danger", "#e11d48": "danger", "#b91c1c": "danger",
  "#10b981": "success", "#22c55e": "success",
  "#8b5cf6": "violet", "#6d28d9": "violet",
};
export const btn = (bg) => ({
  ...ISO_UI.btn(BTN_KIND_BY_HEX[String(bg || "").toLowerCase()] || "secondary"),
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
});

export const formatDMY = (iso) => {
  if (!iso) return iso;
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
};

/* One Date Tree item per RECORD, not per date. A day can hold two records
   (two deliveries, a re-save); a tree keyed by date opened only the newest
   and the other was unreachable. `rows` are index rows ({ id, reportDate,
   created_at }); `dateOf` resolves a row's YYYY-MM-DD. When a day has more
   than one record, each label carries its save time (Dubai) to tell them
   apart. item.key = record id (falls back to the date), item.data = the row. */
export function recordTreeItems(rows = [], dateOf = (r) => r?.reportDate) {
  const dated = rows
    .map((row) => ({ row, iso: String(dateOf(row) || "").slice(0, 10) }))
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.iso));
  const perDay = {};
  dated.forEach((x) => { perDay[x.iso] = (perDay[x.iso] || 0) + 1; });
  const timeOf = (row) => {
    const v = row?.created_at || row?.createdAt;
    if (!v) return "";
    try {
      return new Date(v).toLocaleTimeString("en-GB", { timeZone: "Asia/Dubai", hour: "2-digit", minute: "2-digit" });
    } catch { return ""; }
  };
  return dated.map(({ row, iso }, i) => {
    const id = getId(row);
    const t = perDay[iso] > 1 ? timeOf(row) : "";
    return {
      key: id != null && id !== "" ? String(id) : `${iso}#${i}`,
      dateISO: iso,
      label: t ? `${formatDMY(iso)} · ${t}` : formatDMY(iso),
      data: row,
    };
  });
}

export const isFilledRow = (r = {}) =>
  Object.values(r).some((v) => String(v ?? "").trim() !== "");

export const norm = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export const todayDubai = () => {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
  } catch {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  }
};

// يحوّل Date إلى YYYY-MM-DD (محلي)
export const toISODate = (d) => {
  if (!(d instanceof Date) || isNaN(d)) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const monthLabel = (mm) => MONTH_NAMES[Number(mm) - 1] || `Month ${mm}`;

/* =========================================================
   🎨 ثيم زجاجي طيفي خفيف
   ========================================================= */
export const SPECTRUM = {
  // طبقات الطيف: سنة → شهر → يوم
  year: {
    bg: "linear-gradient(135deg, rgba(196,181,253,0.35), rgba(221,214,254,0.20))",
    border: "1px solid rgba(139,92,246,0.40)",
    color: "#5b21b6",
    shadow: "0 2px 10px rgba(139,92,246,0.12)",
  },
  month: {
    bg: "linear-gradient(135deg, rgba(125,211,252,0.32), rgba(186,230,253,0.18))",
    border: "1px solid rgba(14,165,233,0.38)",
    color: "#075985",
    shadow: "0 2px 10px rgba(14,165,233,0.10)",
  },
  day: {
    bg: "linear-gradient(135deg, rgba(167,243,208,0.30), rgba(209,250,229,0.16))",
    border: "1px solid rgba(16,185,129,0.35)",
    color: "#065f46",
    shadow: "0 1px 8px rgba(16,185,129,0.10)",
  },
  dayActive: {
    bg: "linear-gradient(135deg, #8b5cf6 0%, #0ea5e9 55%, #10b981 100%)",
    border: "1px solid rgba(255,255,255,0.55)",
    color: "#ffffff",
    shadow: "0 4px 16px rgba(99,102,241,0.35)",
  },
};

export const GLASS = {
  // إطار الصفحة الكامل
  shell: {
    background:
      "linear-gradient(135deg, #f5f3ff 0%, #eff6ff 35%, #ecfeff 70%, #ecfdf5 100%)",
    border: "1px solid rgba(255,255,255,0.7)",
    borderRadius: 18,
    padding: 16,
    color: "#0b1f4d",
    direction: "ltr",
    boxShadow: "0 10px 35px rgba(99,102,241,0.10)",
  },
  // بطاقة زجاجية عامة
  card: {
    background: "rgba(255,255,255,0.55)",
    backdropFilter: "blur(12px)",
    WebkitBackdropFilter: "blur(12px)",
    border: "1px solid rgba(255,255,255,0.75)",
    borderRadius: 14,
    boxShadow: "0 4px 20px rgba(15,23,42,0.06)",
  },
  // بطاقة المحتوى (يمين)
  content: {
    background: "rgba(255,255,255,0.72)",
    backdropFilter: "blur(10px)",
    WebkitBackdropFilter: "blur(10px)",
    border: "1px solid rgba(255,255,255,0.8)",
    borderRadius: 14,
    boxShadow: "0 4px 20px rgba(15,23,42,0.06)",
    padding: 14,
    minWidth: 0,
    fontSize: 15,
  },
};

/* =========================================================
   🐚 GlassShell — إطار الصفحة: عنوان + أزرار + محتوى
   ========================================================= */
export function GlassShell({ icon = "📄", title, actions, children }) {
  return (
    <div style={GLASS.shell}>
      <div
        style={{
          ...GLASS.card,
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          padding: "12px 16px",
          marginBottom: 12,
        }}
      >
        <div style={{ fontWeight: 900, fontSize: 21, display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              fontSize: 25,
              filter: "drop-shadow(0 2px 4px rgba(99,102,241,0.35))",
            }}
          >
            {icon}
          </span>
          <span
            style={{
              background: "linear-gradient(90deg,#6d28d9,#0284c7,#059669)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            {title}
          </span>
        </div>
        {actions && (
          <div
            style={{
              marginInlineStart: "auto",
              display: "flex",
              gap: 8,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            {actions}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

/* =========================================================
   🌤️ ISO/HACCP look — إطار وأزرار بنمط صفحة ISO & HACCP
   (تصدير جديد لا يؤثر على GlassShell أو بقية الفروع)
   ========================================================= */
export const ISO_UI = {
  shell: {
    minHeight: "100vh",
    padding: "20px 16px",
    background:
      "radial-gradient(circle at 12% 10%, rgba(34,211,238,0.18) 0, rgba(255,255,255,1) 42%, rgba(255,255,255,1) 100%)," +
      "radial-gradient(circle at 88% 12%, rgba(34,197,94,0.14) 0, rgba(255,255,255,0) 55%)",
    fontFamily: 'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
    color: "#071b2d",
  },
  topBar: {
    display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
    padding: "12px 14px", borderRadius: 14, background: "rgba(255,255,255,0.92)",
    border: "1px solid rgba(15,23,42,0.16)", boxShadow: "0 12px 32px rgba(2,132,199,0.10)",
    flexWrap: "wrap", marginBottom: 14,
  },
  title: { fontSize: 22, fontWeight: 950, lineHeight: 1.15 },
  subtitle: { fontSize: 12, fontWeight: 700, opacity: 0.78 },
  theadRow: { background: "#0ea5e9" },
  thCell: { border: "1px solid rgba(255,255,255,0.30)", padding: "6px 4px", textAlign: "center", whiteSpace: "pre-line", fontWeight: 800, background: "transparent", color: "#fff" },
  tdCell: { border: "1px solid #e2e8f0", padding: "6px 4px", textAlign: "center", verticalAlign: "middle" },
  metaBadge: { display: "inline-block", background: "#fff", border: "1px solid rgba(15,23,42,0.14)", borderRadius: 10, padding: "6px 12px", fontSize: 13, fontWeight: 700, color: "#0c4a6e", marginRight: 8, marginBottom: 6, boxShadow: "0 4px 12px rgba(2,132,199,0.06)" },
  band: { textAlign: "center", background: "#e0f2fe", border: "1px solid rgba(15,23,42,0.14)", borderRadius: 10, padding: "9px 6px", fontWeight: 800, fontSize: 16, color: "#0c4a6e", marginBottom: 10 },
  btn: (kind = "secondary", disabled = false) => {
    const map = {
      primary:   { bg: "linear-gradient(180deg,#0ea5e9,#06b6d4)", color: "#fff", border: "#0284c7" },
      secondary: { bg: "#fff", color: "#0c4a6e", border: "#cbd5e1" },
      success:   { bg: "linear-gradient(180deg,#22c55e,#16a34a)", color: "#fff", border: "#15803d" },
      danger:    { bg: "linear-gradient(180deg,#ef4444,#dc2626)", color: "#fff", border: "#b91c1c" },
      violet:    { bg: "linear-gradient(180deg,#8b5cf6,#7c3aed)", color: "#fff", border: "#6d28d9" },
    };
    const c = map[kind] || map.secondary;
    return {
      background: c.bg, color: c.color, border: `1.5px solid ${c.border}`,
      padding: "8px 15px", borderRadius: 999, cursor: disabled ? "not-allowed" : "pointer",
      fontWeight: 900, fontSize: 13, whiteSpace: "nowrap", opacity: disabled ? 0.5 : 1,
    };
  },
};

export function IsoShell({ icon = "📄", title, subtitle, logo = mawashiLogo, actions, children }) {
  return (
    <main style={ISO_UI.shell}>
      <div style={ISO_UI.topBar}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {logo && <img src={logo} alt="logo" style={{ width: 46, height: 46, borderRadius: 10, objectFit: "cover" }} />}
          <div>
            <div style={ISO_UI.title}>{icon} {title}</div>
            {subtitle && <div style={ISO_UI.subtitle}>{subtitle}</div>}
          </div>
        </div>
        {actions && (
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {actions}
          </div>
        )}
      </div>
      {children}
    </main>
  );
}

export const ACTION_COLORS = {
  refresh: "#2563eb",
  pdf: "#dc2626",
  json: "#0f766e",
  import: "#d97706",
  delete: "#dc2626",
  edit: "#4f46e5",
  save: "#16a34a",
  cancel: "#64748b",
};

export function ActionButton({
  children,
  onClick,
  disabled = false,
  tone = "refresh",
  title,
  type = "button",
  danger = false,
  style,
  ...rest
}) {
  const color = danger ? ACTION_COLORS.delete : ACTION_COLORS[tone] || ACTION_COLORS.refresh;
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 38,
        padding: "8px 14px",
        borderRadius: 10,
        border: `1px solid ${disabled ? "#cbd5e1" : color}`,
        background: disabled ? "#f1f5f9" : color,
        color: disabled ? "#94a3b8" : "#fff",
        fontWeight: 850,
        fontSize: 13.5,
        fontFamily: "inherit",
        cursor: disabled ? "not-allowed" : "pointer",
        whiteSpace: "nowrap",
        boxShadow: disabled ? "none" : "0 2px 8px rgba(15,23,42,0.12)",
        ...style,
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export function ActionBar({ children, style }) {
  return (
    <div
      className="no-print"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: 8,
        flexWrap: "wrap",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function ReportActions({
  onRefresh,
  onPdf,
  onJson,
  onImport,
  onDelete,
  refreshing = false,
  exportingPdf = false,
  deleteDisabled = false,
  jsonDisabled = false,
  importDisabled = false,
  pdfDisabled = false,
}) {
  return (
    <ActionBar>
      {onPdf && (
        <ActionButton tone="pdf" onClick={onPdf} disabled={exportingPdf || pdfDisabled}>
          {exportingPdf ? "Exporting PDF..." : "PDF"}
        </ActionButton>
      )}
      {onJson && (
        <ActionButton tone="json" onClick={onJson} disabled={jsonDisabled}>
          JSON
        </ActionButton>
      )}
      {onImport && (
        <ActionButton tone="import" onClick={onImport} disabled={importDisabled}>
          Import
        </ActionButton>
      )}
      {onRefresh && (
        <ActionButton tone="refresh" onClick={onRefresh} disabled={refreshing}>
          {refreshing ? "Loading..." : "Refresh"}
        </ActionButton>
      )}
      {/* Delete is gated on the account's crudPerms for the daily section —
          accounts without the 🗑️ operation never see the button. */}
      {onDelete && canDelete(PERM_SECTION) && (
        <ActionButton tone="delete" onClick={onDelete} disabled={deleteDisabled} data-delete-action="true">
          Delete
        </ActionButton>
      )}
    </ActionBar>
  );
}

export function ResponsiveReportLayout({ sidebar, children, sidebarWidth = 300 }) {
  return (
    <div
      className="qcs-responsive-report-layout"
      style={{
        display: "grid",
        gridTemplateColumns: `${sidebarWidth}px minmax(0, 1fr)`,
        gap: 14,
        alignItems: "start",
        direction: "ltr",
      }}
    >
      <style>{`
        @media (max-width: 980px) {
          .qcs-responsive-report-layout {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
      <div style={{ minWidth: 0 }}>{sidebar}</div>
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  );
}

export function ResponsiveTableWrap({ children, maxHeight, style }) {
  return (
    <div
      style={{
        width: "100%",
        overflowX: "auto",
        overflowY: maxHeight ? "auto" : "visible",
        maxHeight,
        borderRadius: 12,
        WebkitOverflowScrolling: "touch",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function KpiGrid({ items = [] }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
        gap: 10,
        marginBottom: 12,
      }}
    >
      {items.map((item) => (
        <div
          key={item.label}
          style={{
            ...GLASS.card,
            background: "rgba(255,255,255,0.82)",
            padding: 12,
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 900, color: "#64748b", textTransform: "uppercase" }}>
            {item.label}
          </div>
          <div style={{ fontSize: 26, fontWeight: 950, marginTop: 4, color: item.color || "#0f172a" }}>
            {item.value}
          </div>
        </div>
      ))}
    </div>
  );
}

/* =========================================================
   🔍 SearchBar — شريط بحث زجاجي موحّد
   ========================================================= */
export function SearchBar({ value, onChange, placeholder, count = null, hint = "🔎 Search (ALL days)" }) {
  return (
    <div
      style={{
        ...GLASS.card,
        padding: 10,
        marginBottom: 12,
        display: "flex",
        alignItems: "center",
        gap: 10,
        flexWrap: "wrap",
      }}
    >
      <div style={{ fontWeight: 900, color: "#5b21b6" }}>{hint}</div>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          flex: "1 1 480px",
          minWidth: 240,
          border: "1px solid rgba(139,92,246,0.35)",
          background: "rgba(255,255,255,0.8)",
          borderRadius: 10,
          padding: "10px 13px",
          outline: "none",
          fontSize: 15,
        }}
      />
      <button
        onClick={() => onChange("")}
        disabled={!value}
        style={{
          ...btn(value ? "#6b7280" : "#9ca3af"),
          opacity: value ? 1 : 0.55,
          cursor: value ? "pointer" : "not-allowed",
        }}
        title="Clear search"
      >
        Clear
      </button>
      {count !== null && (
        <div style={{ marginInlineStart: "auto", fontSize: 14, color: "#374151", fontWeight: 800 }}>
          {norm(value) ? (
            <>
              Matches (all days):{" "}
              <span
                style={{
                  background: "linear-gradient(90deg,#6d28d9,#0284c7)",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                }}
              >
                {count}
              </span>
            </>
          ) : (
            <>Search is empty</>
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   🧭 GlobalResults — نتائج البحث عبر كل الأيام
   items: [{ key, date (ISO), title, subtitle }]
   ========================================================= */
export function GlobalResults({ searchActive, items, activeDate, onJump, maxShown = 200 }) {
  const shown = items.slice(0, maxShown);
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontWeight: 900, marginBottom: 6, color: "#075985", fontSize: 16 }}>🧭 Global Results</div>
      {!searchActive ? (
        <div style={{ color: "#6b7280", fontSize: 13.5 }}>
          Type in the search box to see matches across all saved days.
        </div>
      ) : items.length === 0 ? (
        <div style={{ color: "#b91c1c", fontSize: 13.5 }}>No matches across all days.</div>
      ) : (
        <div
          style={{
            maxHeight: 210,
            overflowY: "auto",
            ...GLASS.card,
            borderRadius: 10,
          }}
        >
          {shown.map((g, idx) => (
            <button
              key={`${g.key || idx}`}
              onClick={() => onJump(g.date)}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "8px 10px",
                border: "none",
                borderBottom: "1px solid rgba(139,92,246,0.12)",
                background:
                  g.date === activeDate
                    ? "linear-gradient(90deg, rgba(196,181,253,0.30), rgba(125,211,252,0.22))"
                    : "transparent",
                cursor: "pointer",
              }}
              title="Open this date"
            >
              <div style={{ fontWeight: 900, fontSize: 13.5, color: "#111827" }}>
                {formatDMY(g.date)}
                {g.tag && (
                  <span style={{ marginLeft: 8, fontWeight: 700, color: "#6b7280" }}>• {g.tag}</span>
                )}
              </div>
              {g.label && (
                <div style={{ fontSize: 13.5, color: "#0b1f4d", marginTop: 2 }}>{g.label}</div>
              )}
            </button>
          ))}
          {items.length > maxShown && (
            <div style={{ padding: 8, fontSize: 13.5, color: "#6b7280" }}>
              Showing first {maxShown} results (refine search to narrow).
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   🌈 DateTreeSidebar — شجرة التاريخ الزجاجية الطيفية
   واجهة موحّدة للنموذجين:
     - نموذج التواريخ:   items = [{ key: "2026-06-01", dateISO: "2026-06-01", label }]
     - نموذج التقارير:   items = [{ key: id, dateISO, label, data: report }]
   props:
     items, activeKey, onPick(item), title, loading, emptyText, topSlot
   ========================================================= */
export function DateTreeSidebar({
  items = [],
  activeKey = null,
  onPick,
  title = "📅 Date Tree",
  loading = false,
  emptyText = "No available dates.",
  topSlot = null,
  maxHeight = 420,
}) {
  const [openYears, setOpenYears] = useState({});
  const [openMonths, setOpenMonths] = useState({});

  // تجميع سنة → شهر → أيام (الأحدث أولاً)
  const grouped = useMemo(() => {
    const acc = {};
    for (const it of items) {
      const m = String(it.dateISO || "").match(/^(\d{4})-(\d{2})/);
      if (!m) continue;
      const [, y, mo] = m;
      (acc[y] ||= {});
      (acc[y][mo] ||= []).push(it);
    }
    const out = {};
    for (const y of Object.keys(acc).sort((a, b) => Number(b) - Number(a))) {
      out[y] = {};
      for (const mo of Object.keys(acc[y]).sort((a, b) => Number(b) - Number(a))) {
        out[y][mo] = acc[y][mo]
          .slice()
          .sort((a, b) => String(b.dateISO).localeCompare(String(a.dateISO)));
      }
    }
    return out;
  }, [items]);

  /* الشجرة كانت تفتح مطويّة بالكامل: شاشة فيها تقارير تبدو متل شاشة
     فاضية، ولازم نقرتين قبل ما يبيّن أول تاريخ. منفتح الفرع اللي فيه السجل
     المحدّد — الأحدث لمّا ما يكون في شي محدّد — ومنتبعه لو انتقل لشهر تاني.
     بس هالمسار بينفتح، فأي شي طواه المستخدم بإيده بيضل مطوي. */
  const autoOpenedRef = useRef(null);
  useEffect(() => {
    if (!items.length) return;
    /* Nothing selected → the NEWEST item. Callers pass items in whatever order
       their rows came in (POS 10 sorts ascending), so items[0] opened the
       oldest month of the oldest year. */
    const target = items.find((it) => it.key === activeKey)
      || items.reduce((a, b) => (String(b.dateISO) > String(a.dateISO) ? b : a), items[0]);
    const m = String(target?.dateISO || "").match(/^(\d{4})-(\d{2})/);
    if (!m) return;
    const [, y, mo] = m;
    const path = `${y}-${mo}`;
    if (autoOpenedRef.current === path) return;
    autoOpenedRef.current = path;
    setOpenYears((p) => (p[y] ? p : { ...p, [y]: true }));
    setOpenMonths((p) => (p[path] ? p : { ...p, [path]: true }));
  }, [items, activeKey]);

  const toggleYear = (y) => setOpenYears((p) => ({ ...p, [y]: !p[y] }));
  const toggleMonth = (y, mo) =>
    setOpenMonths((p) => ({ ...p, [`${y}-${mo}`]: !p[`${y}-${mo}`] }));

  /* Dec 2026 redesign: the old tree was three stacked rainbow pills where a day
     read "• 04/12/2026" — the year and month repeated on every row and you
     couldn't tell day from month. Now: year row → "December 2026" row → a
     calendar-style grid of day tiles (weekday + big day number). Two records
     on one day are told apart by their save time instead of looking like a
     mistake. Sizes go through classes because globals.css forces every
     inline font-size to 14px (`#root *` loses to `#root .dtree-…`). */
  const todayISO = (() => {
    try {
      return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
    } catch {
      return "";
    }
  })();
  const isoParts = (iso) => {
    const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? { y: +m[1], mo: +m[2], d: +m[3] } : null;
  };
  const weekdayOf = (iso, style = "short") => {
    const p = isoParts(iso);
    if (!p) return "";
    return new Date(Date.UTC(p.y, p.mo - 1, p.d)).toLocaleDateString("en-GB", { weekday: style, timeZone: "UTC" });
  };
  const fullDate = (iso) => {
    const p = isoParts(iso);
    return p ? `${weekdayOf(iso, "long")} ${p.d} ${monthLabel(String(p.mo).padStart(2, "0"))} ${p.y}` : String(iso || "");
  };
  const savedTime = (it) => {
    const raw = it?.data?.created_at || it?.data?.createdAt;
    const dt = raw ? new Date(raw) : null;
    if (!dt || isNaN(dt)) return "";
    try {
      return dt.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Dubai" });
    } catch {
      return "";
    }
  };
  // whatever the caller put in the label besides the date itself, e.g. "(3)"
  const labelExtra = (it) => {
    const s = String(it?.label || "").trim();
    const rest = s.replace(/^\s*\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}\s*/, "").trim();
    return rest === s && /^\d/.test(s) ? "" : rest;
  };
  const plural = (n) => `${n} ${n === 1 ? "report" : "reports"}`;

  const C = {
    ink: "#0f172a",
    sub: "#64748b",
    line: "#e2e8f0",
    yearBg: "#1e293b",
    monthBg: "#eef2ff",
    monthInk: "#3730a3",
    tileBg: "#ffffff",
    active: "#4f46e5",
    today: "#0ea5e9",
    dup: "#b45309",
  };

  const headBtn = (bg, color, extra = {}) => ({
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    padding: "9px 12px",
    borderRadius: 10,
    background: bg,
    color,
    border: "none",
    cursor: "pointer",
    textAlign: "start",
    ...extra,
  });

  return (
    <div style={{ ...GLASS.card, padding: 12, height: "fit-content" }}>
      <style>{`
        #root .dtree-title{font-size:calc(16px * var(--app-fs,1)) !important;}
        #root .dtree-year{font-size:calc(18px * var(--app-fs,1)) !important;}
        #root .dtree-month{font-size:calc(15px * var(--app-fs,1)) !important;}
        #root .dtree-small{font-size:calc(11.5px * var(--app-fs,1)) !important;}
        #root .dtree-wd{font-size:calc(11px * var(--app-fs,1)) !important;}
        #root .dtree-day{font-size:calc(20px * var(--app-fs,1)) !important;line-height:1.05;}
        #root .dtree-tiny{font-size:calc(10.5px * var(--app-fs,1)) !important;}
        .dtree-tile{transition:transform .1s ease, box-shadow .1s ease;}
        .dtree-tile:hover{transform:translateY(-1px);box-shadow:0 4px 12px rgba(79,70,229,.18);}
      `}</style>
      {topSlot}
      <div className="dtree-title" style={{ fontWeight: 900, marginBottom: 10, color: C.ink }}>
        {title}
      </div>

      <div style={{ maxHeight, overflowY: "auto", paddingRight: 2 }}>
        {loading ? (
          <div style={{ color: C.sub }}>⏳ Loading…</div>
        ) : Object.keys(grouped).length === 0 ? (
          <div style={{ color: C.sub }}>{emptyText}</div>
        ) : (
          Object.entries(grouped).sort(([a], [b]) => String(b).localeCompare(String(a))).map(([year, months]) => {
            const yOpen = !!openYears[year];
            const inYear = Object.values(months).reduce((s, arr) => s + arr.length, 0);
            return (
              <div key={year} style={{ marginBottom: 10 }}>
                {/* Year */}
                <button
                  type="button"
                  onClick={() => toggleYear(year)}
                  style={headBtn(C.yearBg, "#fff")}
                  title={yOpen ? "Collapse" : "Expand"}
                >
                  <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                    <b className="dtree-year">{year}</b>
                    <span className="dtree-small" style={{ opacity: 0.75, fontWeight: 600 }}>{plural(inYear)}</span>
                  </span>
                  <span aria-hidden="true">{yOpen ? "▾" : "▸"}</span>
                </button>

                {yOpen && (
                  <div style={{ marginTop: 6, display: "grid", gap: 6 }}>
                    {Object.entries(months).sort(([a], [b]) => String(b).localeCompare(String(a))).map(([month, days]) => {
                      const mKey = `${year}-${month}`;
                      const mOpen = !!openMonths[mKey];
                      // how many records share each date (to tell them apart)
                      const perDate = {};
                      for (const it of days) perDate[it.dateISO] = (perDate[it.dateISO] || 0) + 1;
                      const seen = {};
                      return (
                        <div key={mKey}>
                          {/* Month */}
                          <button
                            type="button"
                            onClick={() => toggleMonth(year, month)}
                            style={headBtn(C.monthBg, C.monthInk, { border: "1px solid #c7d2fe" })}
                            title={mOpen ? "Collapse" : "Expand"}
                          >
                            <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                              <b className="dtree-month">{monthLabel(month)} {year}</b>
                              <span className="dtree-small" style={{ color: C.sub, fontWeight: 600 }}>{plural(days.length)}</span>
                            </span>
                            <span aria-hidden="true">{mOpen ? "▾" : "▸"}</span>
                          </button>

                          {mOpen && (
                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fill, minmax(60px, 1fr))",
                                gap: 6,
                                padding: "8px 2px 4px",
                              }}
                            >
                              {days.map((it) => {
                                const active = it.key === activeKey;
                                const p = isoParts(it.dateISO);
                                const n = perDate[it.dateISO] || 1;
                                seen[it.dateISO] = (seen[it.dateISO] || 0) + 1;
                                const isToday = it.dateISO.slice(0, 10) === todayISO;
                                const time = n > 1 ? savedTime(it) : "";
                                const extra = labelExtra(it);
                                const sub = n > 1 ? (time || `${seen[it.dateISO]}/${n}`) : extra;
                                return (
                                  <button
                                    type="button"
                                    key={it.key}
                                    className="dtree-tile"
                                    onClick={() => onPick(it)}
                                    title={`${fullDate(it.dateISO)}${n > 1 ? ` — ${n} records this day${time ? `, saved ${time}` : ""}` : ""}${extra ? ` — ${extra}` : ""}`}
                                    style={{
                                      position: "relative",
                                      display: "flex",
                                      flexDirection: "column",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      gap: 1,
                                      minHeight: 56,
                                      padding: "5px 2px",
                                      borderRadius: 10,
                                      cursor: "pointer",
                                      background: active ? C.active : C.tileBg,
                                      color: active ? "#fff" : C.ink,
                                      border: active
                                        ? `1px solid ${C.active}`
                                        : isToday
                                        ? `2px solid ${C.today}`
                                        : `1px solid ${C.line}`,
                                      boxShadow: active ? "0 4px 14px rgba(79,70,229,.35)" : "none",
                                    }}
                                  >
                                    <span className="dtree-wd" style={{ fontWeight: 700, color: active ? "#e0e7ff" : C.sub, textTransform: "uppercase" }}>
                                      {weekdayOf(it.dateISO) || "—"}
                                    </span>
                                    <b className="dtree-day">{p ? String(p.d).padStart(2, "0") : "?"}</b>
                                    {sub && (
                                      <span
                                        className="dtree-tiny"
                                        style={{ fontWeight: 700, color: active ? "#fde68a" : n > 1 ? C.dup : C.sub, whiteSpace: "nowrap", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis" }}
                                      >
                                        {sub}
                                      </span>
                                    )}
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
          })
        )}
      </div>
    </div>
  );
}

/* =========================================================
   📐 SidebarLayout — تخطيط: شجرة يسار + محتوى يمين
   ========================================================= */
export function SidebarLayout({ sidebar, children, sidebarWidth = 330 }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `${sidebarWidth}px 1fr`, gap: 12, direction: "ltr" }}>
      {sidebar}
      <div style={GLASS.content}>{children}</div>
    </div>
  );
}

/* =========================================================
   🖼️ Lightbox — عرض الصور بنافذة منبثقة
   الاستخدام:
     const { openImage, lightbox } = useLightbox();
     <img ... style={{ cursor: "zoom-in" }} onClick={() => openImage(src)} />
     {lightbox}  // ضعه مرة واحدة في الجذر
   ========================================================= */
export function useLightbox() {
  const [items, setItems] = useState(null); // [src,...] | null
  const [idx, setIdx] = useState(0);

  const openImage = (src, gallery) => {
    if (!src) return;
    const list = Array.isArray(gallery) && gallery.length ? gallery : [src];
    const start = Math.max(0, list.indexOf(src));
    setItems(list);
    setIdx(start === -1 ? 0 : start);
  };
  const close = () => setItems(null);

  useEffect(() => {
    if (!items) return;
    const onKey = (e) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") setIdx((i) => Math.min(items.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [items]);

  const navBtn = (extra) => ({
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    width: 48,
    height: 48,
    borderRadius: "50%",
    border: "none",
    background: "rgba(255,255,255,0.92)",
    color: "#0f172a",
    fontSize: 26,
    fontWeight: 900,
    cursor: "pointer",
    boxShadow: "0 4px 14px rgba(0,0,0,0.3)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    ...extra,
  });

  const lightbox = items ? (
    <div
      onClick={close}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        background: "rgba(15,23,42,0.88)",
        backdropFilter: "blur(5px)",
        WebkitBackdropFilter: "blur(5px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        cursor: "zoom-out",
      }}
    >
      <button
        onClick={close}
        title="Close (Esc)"
        style={{
          position: "absolute",
          top: 18,
          right: 22,
          width: 44,
          height: 44,
          borderRadius: "50%",
          border: "none",
          background: "rgba(255,255,255,0.92)",
          color: "#0f172a",
          fontSize: 24,
          fontWeight: 900,
          cursor: "pointer",
          boxShadow: "0 4px 14px rgba(0,0,0,0.3)",
        }}
      >
        ×
      </button>

      {items.length > 1 && idx > 0 && (
        <button
          onClick={(e) => { e.stopPropagation(); setIdx((i) => Math.max(0, i - 1)); }}
          style={navBtn({ left: 22 })}
          title="Previous (←)"
        >
          ‹
        </button>
      )}

      <img
        src={items[idx]}
        alt="preview"
        crossOrigin="anonymous"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: "92vw",
          maxHeight: "90vh",
          objectFit: "contain",
          borderRadius: 12,
          boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
          cursor: "default",
          background: "#fff",
        }}
      />

      {items.length > 1 && idx < items.length - 1 && (
        <button
          onClick={(e) => { e.stopPropagation(); setIdx((i) => Math.min(items.length - 1, i + 1)); }}
          style={navBtn({ right: 22 })}
          title="Next (→)"
        >
          ›
        </button>
      )}

      {items.length > 1 && (
        <div
          style={{
            position: "absolute",
            bottom: 20,
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(255,255,255,0.9)",
            color: "#0f172a",
            borderRadius: 999,
            padding: "5px 14px",
            fontWeight: 800,
            fontSize: 14,
          }}
        >
          {idx + 1} / {items.length}
        </div>
      )}
    </div>
  ) : null;

  return { openImage, lightbox };
}

/* =========================================================
   حالات عرض جاهزة
   ========================================================= */
export function EmptyState({ text = "No report for this date." }) {
  return (
    <div
      style={{
        padding: 18,
        border: "1.5px dashed rgba(139,92,246,0.45)",
        borderRadius: 12,
        textAlign: "center",
        color: "#5b21b6",
        fontWeight: 700,
        fontSize: 16,
        background: "rgba(245,243,255,0.5)",
      }}
    >
      {text}
    </div>
  );
}
