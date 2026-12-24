// src/pages/monitor/branches/_shared/BranchDashboard.jsx
// Generic branch-level dashboard showing today's status + recent activity
// for any list of report types.
//
// Usage:
//   <BranchDashboard
//     branchName="QCS"
//     reportTypes={[
//       { type: "qcs_non_conformance", key: "nc", icon: "⚠️", titleEn: "Non-Conformance", titleAr: "عدم المطابقة", accent: "#dc2626" },
//       ...
//     ]}
//   />

import React, { useEffect, useMemo, useState } from "react";
import API_BASE from "../../../../config/api";

/* ─── Module-level cache (5-minute TTL) ─── */
const _cache = new Map(); // key → { data, ts }
const _inflight = new Map(); // key → shared request promise (also protects React StrictMode)
const CACHE_TTL = 5 * 60 * 1000; // 5 min

function getCached(key) {
  const entry = _cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL) { _cache.delete(key); return null; }
  return entry.data;
}
function setCached(key, data) { _cache.set(key, { data, ts: Date.now() }); }

async function fetchDateIndex(type) {
  const cached = getCached(type);
  if (cached) return cached;
  if (_inflight.has(type)) return _inflight.get(type);

  const request = fetch(
    `${API_BASE}/api/reports?type=${encodeURIComponent(type)}&dates=1&lite=1`,
    { cache: "no-store", headers: { Accept: "application/json" } }
  )
    .then(async (res) => {
      if (!res.ok) return [];
      const json = await res.json().catch(() => null);
      const rows = Array.isArray(json) ? json : json?.data ?? [];
      return rows
        .map((row) => ({ ...row, reportDate: String(row?.reportDate || "").slice(0, 10) }))
        .filter((row) => row.reportDate);
    })
    .finally(() => _inflight.delete(type));

  _inflight.set(type, request);
  return request;
}

/* ─── Concurrency-limited fetcher (max 4 at a time) ─── */
async function fetchAllLimited(tasks, limit = 4) {
  const results = new Array(tasks.length);
  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const i = idx++;
      results[i] = await tasks[i]();
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}

/* ─── Helpers ─── */
const today = () => {
  try { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }); }
  catch { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
};
const startOfWeek = () => {
  const d = new Date();
  const day = d.getDay();
  d.setDate(d.getDate() - ((day + 7) % 7));
  d.setHours(0, 0, 0, 0);
  return d;
};
const startOfMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
};

/* Detect language from document direction */
function detectLang() {
  if (typeof document === "undefined") return "en";
  return document.dir === "rtl" ? "ar" : "en";
}

/* Simple translator */
function tr(key, lang) {
  const D = {
    title:        { en: "Dashboard Overview",           ar: "نظرة عامة" },
    subtitle:     { en: "Today's status & recent activity across all reports", ar: "الحالة اليومية والنشاط الأخير لكل التقارير" },
    today:        { en: "Today",                         ar: "اليوم" },
    week:         { en: "This Week",                     ar: "هذا الأسبوع" },
    month:        { en: "This Month",                    ar: "هذا الشهر" },
    total:        { en: "Total Reports",                 ar: "مجموع التقارير" },
    last:         { en: "Last Submission",               ar: "آخر إدخال" },
    submitted:    { en: "Submitted today",               ar: "تم التسجيل اليوم" },
    notSubmitted: { en: "Not submitted today",           ar: "لم يُسجّل اليوم" },
    noData:       { en: "No reports yet",                ar: "لا توجد تقارير بعد" },
    view:         { en: "View",                          ar: "عرض" },
    refresh:      { en: "Refresh",                       ar: "تحديث" },
    allComplete:  { en: "All complete 🎉",               ar: "مكتمل 🎉" },
    pending:      { en: "pending",                       ar: "متبقّي" },
    reports:      { en: "reports",                       ar: "تقرير" },
    allTime:      { en: "all time",                      ar: "كل الفترات" },
    daysAgo:      { en: "d ago",                         ar: "يوم سابق" },
    fAll:         { en: "All",                           ar: "الكل" },
    fPending:     { en: "Not submitted today",           ar: "لم يُسجّل اليوم" },
    fDone:        { en: "Submitted today",               ar: "سُجّل اليوم" },
    fNever:       { en: "Never used",                    ar: "بلا تقارير" },
    sDefault:     { en: "Default order",                 ar: "الترتيب الافتراضي" },
    sStale:       { en: "Longest without a report",      ar: "الأطول بلا تقرير" },
    sName:        { en: "Name (A–Z)",                    ar: "الاسم" },
    sMost:        { en: "Most reports",                  ar: "الأكثر تقارير" },
    showing:      { en: "Showing",                       ar: "المعروض" },
    noneMatch:    { en: "Nothing matches this filter.",  ar: "لا شيء يطابق هذا الفلتر." },
  };
  return D[key]?.[lang] || D[key]?.en || key;
}

function switchToTab(tabKey) {
  try {
    window.dispatchEvent(new CustomEvent("prd:switch-tab", { detail: tabKey }));
    window.dispatchEvent(new CustomEvent("branch:switch-tab", { detail: tabKey }));
  } catch (e) { console.warn("BranchDashboard.jsx: ignored error", e); /* noop */  }
}

export default function BranchDashboard({
  branchName = "Branch",
  branchNameAr = "",
  reportTypes = [],
  accent = "#0f766e",
}) {
  const lang = detectLang();
  const isAr = lang === "ar";
  const t = (k) => tr(k, lang);

  const [data, setData]       = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [filter, setFilter] = useState("all");      // all | pending | done | never
  const [sortBy, setSortBy] = useState("default");  // default | stale | name | most

  function handleRefresh() {
    // Bust cache so the effect re-fetches fresh data
    reportTypes.forEach((rt) => _cache.delete(rt.type));
    setRefreshKey((k) => k + 1);
  }

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    // Seed from cache immediately so UI renders before network finishes
    const seedMap = {};
    reportTypes.forEach((rt) => {
      const cached = getCached(rt.type);
      if (cached) seedMap[rt.type] = cached;
    });
    if (Object.keys(seedMap).length) setData(seedMap);

    const tasks = reportTypes.map((rt) => async () => {
      // Return cache hit without a network round-trip
      const cached = getCached(rt.type);
      if (cached) return [rt.type, cached];
      try {
        const arr = await fetchDateIndex(rt.type);
        setCached(rt.type, arr);
        return [rt.type, arr];
      } catch { return [rt.type, []]; }
    });

    fetchAllLimited(tasks, 4).then((results) => {
      if (cancelled) return;
      const map = {};
      results.forEach(([type, arr]) => { map[type] = arr; });
      setData(map);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [refreshKey]); // eslint-disable-line

  const todayIso   = today();
  const weekStart  = startOfWeek().getTime();
  const monthStart = startOfMonth().getTime();

  const stats = useMemo(() => {
    const out = {};
    reportTypes.forEach((rt) => {
      const list = data[rt.type] || [];
      let lastDate = null;
      let todayCount = 0, weekCount = 0, monthCount = 0;
      list.forEach((r) => {
        const p = r?.payload || {};
        const rd = String(
          r?.reportDate ||
          p.reportDate ||
          p.header?.reportDate ||
          p.date ||
          r?.createdAt?.slice?.(0, 10) ||
          ""
        ).slice(0, 10);
        if (!rd) return;
        if (rd === todayIso) todayCount++;
        const ts = Date.parse(rd);
        if (!Number.isNaN(ts)) {
          if (ts >= weekStart)  weekCount++;
          if (ts >= monthStart) monthCount++;
        }
        if (!lastDate || rd > lastDate) lastDate = rd;
      });
      out[rt.type] = {
        total: list.length,
        today: todayCount,
        week: weekCount,
        month: monthCount,
        lastDate,
      };
    });
    return out;
  }, [data, todayIso, weekStart, monthStart, reportTypes]);

  const weekTotal  = useMemo(() => reportTypes.reduce((a, rt) => a + (stats[rt.type]?.week || 0), 0), [stats, reportTypes]);
  const monthTotal = useMemo(() => reportTypes.reduce((a, rt) => a + (stats[rt.type]?.month || 0), 0), [stats, reportTypes]);
  const totalAll   = useMemo(() => reportTypes.reduce((a, rt) => a + (stats[rt.type]?.total || 0), 0), [stats, reportTypes]);
  const todayDone  = useMemo(() => reportTypes.filter((rt) => (stats[rt.type]?.today || 0) > 0).length, [stats, reportTypes]);

  const statusOf = (rt) => {
    const s = stats[rt.type];
    if (!s || !s.lastDate) return "never";
    return s.today > 0 ? "done" : "pending";
  };
  const counts = useMemo(() => {
    const c = { all: reportTypes.length, pending: 0, done: 0, never: 0 };
    reportTypes.forEach((rt) => { c[statusOf(rt)] += 1; });
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats, reportTypes]);
  const titleOf = (rt) => (isAr && rt.titleAr ? rt.titleAr : (rt.titleEn || rt.title || rt.key));
  const shownTypes = useMemo(() => {
    const list = reportTypes.filter((rt) => filter === "all" || statusOf(rt) === filter);
    const st = (rt) => stats[rt.type] || {};
    if (sortBy === "name") list.sort((a, b) => titleOf(a).localeCompare(titleOf(b)));
    // never-used first, then the oldest last-report date
    if (sortBy === "stale") list.sort((a, b) => String(st(a).lastDate || "").localeCompare(String(st(b).lastDate || "")));
    if (sortBy === "most") list.sort((a, b) => (st(b).total || 0) - (st(a).total || 0));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportTypes, stats, filter, sortBy, isAr]);

  const dateLabel = useMemo(() => {
    try {
      return new Date().toLocaleDateString(isAr ? "ar-AE" : "en-GB", {
        weekday: "long", day: "2-digit", month: "long", year: "numeric",
      });
    } catch { return ""; }
  }, [isAr]);

  return (
    <div className="bdash-wrap" dir={isAr ? "rtl" : "ltr"}>
      <style>{STYLES}</style>

      {/* ── Hero ── */}
      <div className="bdash-hero" style={{ "--accent": accent }}>
        <div>
          <h1 className="bdash-title">
            📊 {t("title")}
            <span className="bdash-branch-pill">{isAr && branchNameAr ? branchNameAr : branchName}</span>
          </h1>
          <p className="bdash-subtitle">{t("subtitle")}</p>
          <div className="bdash-date">{dateLabel}</div>
        </div>
        <button
          className="bdash-refresh"
          onClick={handleRefresh}
          disabled={loading}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            className={loading ? "bdash-spin" : ""}>
            <polyline points="23 4 23 10 17 10" />
            <polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
          {t("refresh")}
        </button>
      </div>

      {/* ── KPIs ── */}
      <div className="bdash-kpis">
        <div className="bdash-kpi">
          <div className="bdash-kpi-label">✅ {t("today")}</div>
          <div className="bdash-kpi-value">{todayDone} / {reportTypes.length}</div>
          <div className="bdash-kpi-sub">
            {reportTypes.length > 0 && todayDone === reportTypes.length
              ? t("allComplete")
              : `${reportTypes.length - todayDone} ${t("pending")}`}
          </div>
        </div>
        <div className="bdash-kpi">
          <div className="bdash-kpi-label">📅 {t("week")}</div>
          <div className="bdash-kpi-value">{weekTotal}</div>
          <div className="bdash-kpi-sub">{t("reports")}</div>
        </div>
        <div className="bdash-kpi">
          <div className="bdash-kpi-label">🗓️ {t("month")}</div>
          <div className="bdash-kpi-value">{monthTotal}</div>
          <div className="bdash-kpi-sub">{t("reports")}</div>
        </div>
        <div className="bdash-kpi">
          <div className="bdash-kpi-label">📦 {t("total")}</div>
          <div className="bdash-kpi-value">{totalAll}</div>
          <div className="bdash-kpi-sub">{t("allTime")}</div>
        </div>
      </div>

      {/* ── Filter + sort ── */}
      <div className="bdash-tools">
        <div className="bdash-chips">
          {[["all", "fAll"], ["pending", "fPending"], ["done", "fDone"], ["never", "fNever"]].map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`bdash-chip ${filter === k ? "on" : ""} bdash-chip-${k}`}
              onClick={() => setFilter(k)}
            >
              {t(label)} <b>{counts[k]}</b>
            </button>
          ))}
        </div>
        <select className="bdash-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="default">{t("sDefault")}</option>
          <option value="stale">{t("sStale")}</option>
          <option value="name">{t("sName")}</option>
          <option value="most">{t("sMost")}</option>
        </select>
        <span className="bdash-showing">{t("showing")}: {shownTypes.length} / {reportTypes.length}</span>
      </div>

      {/* ── Cards grid ── */}
      {!shownTypes.length && <div className="bdash-none">{t("noneMatch")}</div>}
      <div className="bdash-grid">
        {shownTypes.map((rt) => {
          const s = stats[rt.type] || { total: 0, today: 0, week: 0, month: 0, lastDate: null };
          const isToday = s.today > 0;
          const daysSince = s.lastDate ? diffDays(todayIso, s.lastDate) : null;
          const cardTitle = isAr && rt.titleAr ? rt.titleAr : (rt.titleEn || rt.title || rt.key);
          return (
            <div
              key={rt.type}
              className={`bdash-card ${isToday ? "bdash-card-ok" : s.lastDate ? "bdash-card-warn" : "bdash-card-empty"}`}
              style={{ "--card-accent": rt.accent || accent }}
            >
              <div className="bdash-card-header">
                <div className="bdash-card-icon" style={{ background: `${rt.accent || accent}20`, color: rt.accent || accent }}>
                  {rt.icon || "📄"}
                </div>
                <div className="bdash-card-title">{cardTitle}</div>
                {loading && <div className="bdash-card-loader" />}
              </div>

              <div className={`bdash-card-status ${isToday ? "bdash-status-ok" : s.lastDate ? "bdash-status-warn" : "bdash-status-empty"}`}>
                {isToday ? `✅ ${t("submitted")}` :
                 s.lastDate ? `⏰ ${t("notSubmitted")}` :
                 `— ${t("noData")}`}
              </div>

              <div className="bdash-card-metrics">
                <div>
                  <div className="bdash-card-metric-label">{t("week")}</div>
                  <div className="bdash-card-metric-value">{s.week}</div>
                </div>
                <div>
                  <div className="bdash-card-metric-label">{t("month")}</div>
                  <div className="bdash-card-metric-value">{s.month}</div>
                </div>
                <div>
                  <div className="bdash-card-metric-label">{t("total")}</div>
                  <div className="bdash-card-metric-value">{s.total}</div>
                </div>
              </div>

              <div className="bdash-card-footer">
                <div className="bdash-card-last">
                  <span className="bdash-card-last-label">{t("last")}:</span>
                  <span className="bdash-card-last-value">
                    {s.lastDate
                      ? `${s.lastDate}${daysSince !== null && daysSince > 0 ? ` (${daysSince}${t("daysAgo")})` : ""}`
                      : "—"}
                  </span>
                </div>
                <button
                  className="bdash-card-btn"
                  style={{ background: rt.accent || accent }}
                  onClick={() => switchToTab(rt.key)}
                >
                  {t("view")} →
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function diffDays(todayIso, otherIso) {
  const a = new Date(todayIso);
  const b = new Date(otherIso);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

const STYLES = `
  .bdash-tools { display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin: 0 0 14px; }
  .bdash-chips { display:flex; gap:6px; flex-wrap:wrap; }
  .bdash-chip {
    display:inline-flex; align-items:center; gap:6px;
    padding:6px 12px; border-radius:999px;
    border:1px solid #e2e8f0; background:#fff; color:#334155;
    font-weight:700; cursor:pointer; font-family:inherit;
  }
  .bdash-chip b { background:#f1f5f9; border-radius:999px; padding:0 7px; }
  .bdash-chip.on { background:#e0f2fe; border-color:#7dd3fc; color:#0369a1; }
  .bdash-chip-pending.on { background:#fef3c7; border-color:#fcd34d; color:#92400e; }
  .bdash-chip-done.on { background:#dcfce7; border-color:#86efac; color:#166534; }
  .bdash-sort { padding:7px 10px; border-radius:10px; border:1px solid #e2e8f0; background:#fff; font-weight:700; font-family:inherit; }
  .bdash-showing { color:#64748b; font-weight:700; margin-inline-start:auto; }
  .bdash-none { padding:30px; text-align:center; color:#64748b; font-weight:700; background:#fff; border:1px dashed #cbd5e1; border-radius:12px; }
  .bdash-wrap {
    padding: 22px;
    background: #f8fafc;
    min-height: 100%;
    font-family: 'Inter', 'Tajawal', system-ui, sans-serif;
  }

  .bdash-hero {
    /* light "Soft Sky" banner — the dark slate one was the first thing every
       branch overview showed, and it is the look the owner keeps rejecting */
    background: linear-gradient(135deg, #f0f9ff 0%, #ecfdf5 100%);
    border: 1px solid #bae6fd;
    color: #0f172a;
    padding: 18px 22px;
    border-radius: 14px;
    margin-bottom: 16px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 14px;
    position: relative;
    overflow: hidden;
  }
  .bdash-hero::before {
    content: '';
    position: absolute;
    top: -50%; right: -10%;
    width: 280px; height: 280px;
    border-radius: 50%;
    background: radial-gradient(circle, color-mix(in srgb, var(--accent) 30%, transparent), transparent 70%);
  }
  .bdash-title {
    margin: 0;
    font-size: 22px;
    font-weight: 800;
    letter-spacing: -.01em;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .bdash-branch-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 12px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 700;
    background: var(--accent);
    color: #fff;
    letter-spacing: .02em;
  }
  .bdash-subtitle {
    margin: 4px 0 0;
    color: #475569;
    font-size: 13px;
  }
  .bdash-date {
    margin-top: 6px;
    display: inline-block;
    background: #fff;
    color: #334155;
    padding: 4px 12px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
    border: 1px solid #e2e8f0;
  }
  .bdash-refresh {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 9px 16px;
    border-radius: 8px;
    background: #fff;
    border: 1px solid #bae6fd;
    color: #0369a1;
    font-family: inherit;
    font-size: 13px; font-weight: 700;
    cursor: pointer;
    z-index: 1;
    transition: all .15s ease;
  }
  .bdash-refresh:hover:not(:disabled) {
    background: #e0f2fe;
    transform: translateY(-1px);
  }
  .bdash-refresh:disabled { opacity: .6; cursor: not-allowed; }
  .bdash-spin { animation: bdash-spin 1s linear infinite; }
  @keyframes bdash-spin { to { transform: rotate(360deg); } }

  .bdash-kpis {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
    margin-bottom: 16px;
  }
  .bdash-kpi {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 14px 18px;
    box-shadow: 0 1px 3px rgba(15,23,42,.04);
  }
  .bdash-kpi-label {
    font-size: 11px; font-weight: 800;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: .05em;
    margin-bottom: 6px;
  }
  .bdash-kpi-value {
    font-size: 28px; font-weight: 800;
    color: #0f172a;
    line-height: 1.1;
  }
  .bdash-kpi-sub {
    margin-top: 4px;
    font-size: 12px; color: #94a3b8;
    font-weight: 600;
  }

  .bdash-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 14px;
  }
  .bdash-card {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-top: 4px solid var(--card-accent);
    border-radius: 12px;
    padding: 14px 16px;
    box-shadow: 0 1px 3px rgba(15,23,42,.04);
    display: flex;
    flex-direction: column;
    gap: 12px;
    transition: transform .15s ease, box-shadow .2s ease;
  }
  .bdash-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(15,23,42,.1);
  }
  .bdash-card-ok    { background: #f0fdf4; }
  .bdash-card-warn  { background: #fffbeb; }
  .bdash-card-empty { background: #f8fafc; }

  .bdash-card-header {
    display: flex; align-items: center; gap: 10px;
  }
  .bdash-card-icon {
    width: 40px; height: 40px;
    border-radius: 10px;
    display: flex; align-items: center; justify-content: center;
    font-size: 22px;
  }
  .bdash-card-title {
    font-size: 14px; font-weight: 800;
    color: #0f172a;
    flex: 1;
  }
  .bdash-card-loader {
    width: 14px; height: 14px;
    border: 2px solid #e2e8f0;
    border-top-color: #0f172a;
    border-radius: 50%;
    animation: bdash-spin .8s linear infinite;
  }

  .bdash-card-status {
    padding: 8px 12px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 700;
    text-align: center;
  }
  .bdash-status-ok    { background: #dcfce7; color: #166534; }
  .bdash-status-warn  { background: #fef3c7; color: #92400e; }
  .bdash-status-empty { background: #f1f5f9; color: #64748b; }

  .bdash-card-metrics {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    padding: 10px;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
  }
  .bdash-card-metric-label {
    font-size: 10px; font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: .04em;
  }
  .bdash-card-metric-value {
    margin-top: 2px;
    font-size: 18px; font-weight: 800;
    color: #0f172a;
  }

  .bdash-card-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    padding-top: 10px;
    border-top: 1px solid #f1f5f9;
  }
  .bdash-card-last {
    font-size: 11px; line-height: 1.4;
  }
  .bdash-card-last-label {
    font-weight: 700;
    color: #64748b;
    display: block;
  }
  .bdash-card-last-value {
    font-weight: 700;
    color: #0f172a;
  }
  .bdash-card-btn {
    padding: 7px 14px;
    border-radius: 8px;
    border: none;
    color: #fff;
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: all .15s ease;
    white-space: nowrap;
  }
  .bdash-card-btn:hover {
    transform: translateY(-1px);
    filter: brightness(1.05);
  }

  @media (max-width: 900px) {
    .bdash-wrap { padding: 14px; }
    .bdash-kpis { grid-template-columns: repeat(2, 1fr); }
    .bdash-hero { flex-direction: column; align-items: flex-start; }
  }
`;
