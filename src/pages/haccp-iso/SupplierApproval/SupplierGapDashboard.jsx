// Supplier gap dashboard — for every evaluated supplier: what is on file and
// what is still owed (failed / skipped controls, missing fields and documents,
// declaration, Halal, overdue re-evaluation, scores below the pass mark).
// Rows come from supplierGaps.buildSupplierGap; the page owns loading.
import React, { useMemo, useState } from "react";
import { CATEGORY, GAP_STATUS, SEVERITY_STYLE, SUPPLIER_STATUS, PASS_MARK, summarizeGaps, fmtDay } from "./supplierGaps";
import { exportSupplierGapsExcel } from "./exportSupplierGapsExcel";
import { notify } from '../../../utils/notify';

const C = {
  ink: "#0f172a",
  sub: "#475569",
  muted: "#64748b",
  line: "#dbeafe",
  card: "#ffffff",
  sky: "#0ea5e9",
  skySoft: "#f0f9ff",
  good: "#16a34a",
  warn: "#d97706",
  bad: "#dc2626",
};

const TX = {
  en: {
    suppliers: "Suppliers",
    complete: "Complete",
    gaps: "Has gaps",
    critical: "Critical",
    avgCompletion: "Avg completion",
    avgCompliance: "Avg compliance",
    missingDocs: "Missing documents",
    failed: "Failed controls",
    expired: "Expired / overdue",
    passed: "Passed",
    of: "of",
    search: "Search supplier…",
    all: "All suppliers",
    sortGaps: "Most open items",
    sortCompletion: "Lowest completion",
    sortCompliance: "Lowest compliance",
    sortName: "Name A–Z",
    export: "Export gap report",
    exporting: "Preparing…",
    completion: "Completion",
    compliance: "Compliance",
    performance: "Performance",
    pass: "pass",
    noScore: "No scorecard",
    open: "Open evaluation",
    has: "On file",
    owes: "Still owed",
    nothingOwed: "Nothing outstanding — this supplier is complete.",
    noMajor: "No critical or major gaps — only N/A / optional items remain.",
    controls: "Questionnaire controls",
    compliant: "compliant (YES)",
    failedShort: "failed (NO)",
    naShort: "N/A or skipped",
    docsOnFile: "Required documents on file",
    fieldsOnFile: "Required company details",
    declSigned: "Self-assessment declaration — signed & stamped copy",
    declOnline: "Self-assessment declaration ticked online only (signed copy missing — separate from Halal)",
    halalOk: "Halal documents received",
    halalNa: "Halal not required for this category",
    nextEval: "Next evaluation",
    noDate: "—",
    documents: "Documents checklist",
    optional: "optional",
    required: "required",
    none: "No suppliers match.",
    loading: "Loading…",
    days: "days",
    inDays: "in",
    overdueBy: "overdue by",
    showMinor: "Show N/A & optional items",
    critShort: "critical",
    majShort: "major",
    minShort: "minor",
    legend: "Completion = items provided ÷ items owed · pass mark",
  },
  ar: {
    suppliers: "المورّدون",
    complete: "مكتمل",
    gaps: "به نواقص",
    critical: "حرج",
    avgCompletion: "متوسط الاكتمال",
    avgCompliance: "متوسط المطابقة",
    missingDocs: "مستندات ناقصة",
    failed: "أسئلة غير مطابقة",
    expired: "منتهي / متأخر",
    passed: "ناجح",
    of: "من",
    search: "ابحث عن مورّد…",
    all: "جميع المورّدين",
    sortGaps: "الأكثر نواقص",
    sortCompletion: "الأقل اكتمالاً",
    sortCompliance: "الأقل مطابقة",
    sortName: "الاسم أ–ي",
    export: "تصدير تقرير النواقص",
    exporting: "جارٍ التحضير…",
    completion: "الاكتمال",
    compliance: "المطابقة",
    performance: "الأداء",
    pass: "النجاح",
    noScore: "لا توجد بطاقة أداء",
    open: "فتح التقييم",
    has: "متوفر",
    owes: "مطلوب استكماله",
    nothingOwed: "لا توجد نواقص — هذا المورّد مكتمل.",
    noMajor: "لا نواقص حرجة أو رئيسية — تبقّت بنود غير متاحة / اختيارية فقط.",
    controls: "أسئلة الاستبيان",
    compliant: "مطابق (نعم)",
    failedShort: "غير مطابق (لا)",
    naShort: "غير متاح / لم يُجب",
    docsOnFile: "المستندات المطلوبة المرفقة",
    fieldsOnFile: "بيانات الشركة الإلزامية",
    declSigned: "إقرار التقييم الذاتي — نسخة موقّعة ومختومة",
    declOnline: "إقرار التقييم الذاتي إلكتروني فقط (النسخة الموقّعة ناقصة — منفصل عن الحلال)",
    halalOk: "مستندات الحلال مستلمة",
    halalNa: "الحلال غير مطلوب لهذه الفئة",
    nextEval: "التقييم القادم",
    noDate: "—",
    documents: "قائمة المستندات",
    optional: "اختياري",
    required: "مطلوب",
    none: "لا يوجد مورّدون مطابقون.",
    loading: "جارٍ التحميل…",
    days: "يوم",
    inDays: "بعد",
    overdueBy: "متأخر",
    showMinor: "إظهار غير المتاح والاختياري",
    critShort: "حرج",
    majShort: "رئيسي",
    minShort: "ثانوي",
    legend: "الاكتمال = البنود المقدَّمة ÷ البنود المطلوبة · درجة النجاح",
  },
};

const pill = (s, extra) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  padding: "3px 10px",
  borderRadius: 999,
  background: s.bg,
  color: s.fg,
  border: `1px solid ${s.border}`,
  fontWeight: 900,
  whiteSpace: "nowrap",
  ...extra,
});
const bandColor = (v, pass = PASS_MARK) => (v == null ? "#94a3b8" : v >= pass ? C.good : v >= 60 ? C.warn : C.bad);

function Ring({ value, size = 64, stroke = 7, color }) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const v = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e0f2fe" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${(v / 100) * len} ${len}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" fontWeight="900" fontSize={size * 0.24} fill={C.ink}>
        {value == null ? "—" : value + "%"}
      </text>
    </svg>
  );
}

/* Horizontal bar with the pass-mark tick */
function ScoreBar({ value, pass = PASS_MARK, color }) {
  return (
    <div style={{ position: "relative", height: 8, borderRadius: 99, background: "#e2e8f0", overflow: "visible" }}>
      <div style={{ width: (value ?? 0) + "%", height: "100%", borderRadius: 99, background: color || bandColor(value, pass) }} />
      {pass != null ? (
        <span
          title={`${pass}`}
          style={{ position: "absolute", top: -3, insetInlineStart: pass + "%", width: 2, height: 14, background: C.ink, opacity: 0.55, borderRadius: 2 }}
        />
      ) : null}
    </div>
  );
}

function Kpi({ label, value, sub, tone, onClick, active }) {
  const tones = {
    sky: { bg: "#f0f9ff", fg: "#075985", border: "#bae6fd" },
    good: SUPPLIER_STATUS.complete,
    warn: SUPPLIER_STATUS.gaps,
    bad: SUPPLIER_STATUS.critical,
    slate: { bg: "#f8fafc", fg: "#334155", border: "#e2e8f0" },
  };
  const s = tones[tone] || tones.sky;
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        textAlign: "start",
        padding: "12px 14px",
        borderRadius: 16,
        background: s.bg,
        color: s.fg,
        border: `${active ? 2 : 1}px solid ${active ? C.sky : s.border}`,
        cursor: onClick ? "pointer" : "default",
        boxShadow: active ? "0 6px 16px rgba(14,165,233,0.18)" : "0 1px 2px rgba(15,23,42,0.04)",
        minWidth: 0,
      }}
    >
      <div className="sgd-kv sgd-kv" style={{ fontWeight: 990, lineHeight: 1.1 }}>{value}</div>
      <div className="sgd-sm sgd-sm" style={{ fontWeight: 900, opacity: 0.85, marginTop: 3 }}>{label}</div>
      {sub ? <div className="sgd-xs sgd-xs" style={{ fontWeight: 800, opacity: 0.7, marginTop: 2 }}>{sub}</div> : null}
    </button>
  );
}

function HaveLine({ ok, children }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "6px 0", borderBottom: "1px dashed #e2e8f0" }}>
      <span style={{ color: ok ? C.good : C.warn, fontWeight: 990, flexShrink: 0 }}>{ok ? "✓" : "•"}</span>
      <span className="sgd-sm sgd-sm" style={{ fontWeight: 850, color: C.ink }}>{children}</span>
    </div>
  );
}

function Drill({ r, t, lang, onOpen }) {
  const [showMinor, setShowMinor] = useState(false);
  const owed = r.gaps.filter((g) => showMinor || g.severity !== "minor");
  const grouped = owed.reduce((m, g) => {
    (m[g.category] = m[g.category] || []).push(g);
    return m;
  }, {});
  const label = (o) => (lang === "ar" ? o.ar : o.en);

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        gap: 14,
        padding: 16,
        background: "linear-gradient(180deg, #f8fbff, #ffffff)",
        borderTop: `1px solid ${C.line}`,
      }}
    >
      {/* What the supplier HAS */}
      <section style={{ background: "#fff", border: "1px solid #bbf7d0", borderRadius: 14, padding: 14 }}>
        <div className="sgd-h sgd-h" style={{ fontWeight: 990, color: "#166534", marginBottom: 6 }}>✓ {t.has}</div>
        <HaveLine ok>
          {t.controls}: {r.controls.yes} {t.of} {r.controls.total} {t.compliant}
        </HaveLine>
        <HaveLine ok={r.fields.have === r.fields.total}>
          {t.fieldsOnFile}: {r.fields.have} / {r.fields.total}
        </HaveLine>
        <HaveLine ok={r.docsHave === r.docsRequired}>
          {t.docsOnFile}: {r.docsHave} / {r.docsRequired}
        </HaveLine>
        {r.declState === "signed" ? <HaveLine ok>{t.declSigned}</HaveLine> : null}
        {r.declState === "online" ? <HaveLine ok={false}>{t.declOnline}</HaveLine> : null}
        {r.halal === "received" ? (
          <HaveLine ok>
            {t.halalOk}
            {r.halalUntil ? ` · ${fmtDay(r.halalUntil)}` : ""}
          </HaveLine>
        ) : null}
        {r.halal === "notRequired" ? <HaveLine ok>{t.halalNa}</HaveLine> : null}
        <HaveLine ok={!r.overdue}>
          {t.nextEval}: {r.nextEval ? fmtDay(r.nextEval) : t.noDate}
          {r.dueDays != null ? (r.dueDays < 0 ? ` · ${t.overdueBy} ${-r.dueDays} ${t.days}` : ` · ${t.inDays} ${r.dueDays} ${t.days}`) : ""}
        </HaveLine>
        <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
          <div>
            <div className="sgd-xs sgd-xs" style={{ fontWeight: 900, color: C.muted, display: "flex", justifyContent: "space-between" }}>
              <span>{t.compliance}</span>
              <span>
                {r.compliance == null ? "—" : r.compliance + "%"} · {t.pass} {PASS_MARK}%
              </span>
            </div>
            <ScoreBar value={r.compliance} />
          </div>
          <div>
            <div className="sgd-xs sgd-xs" style={{ fontWeight: 900, color: C.muted, display: "flex", justifyContent: "space-between" }}>
              <span>{t.performance}</span>
              <span>{r.perfScore == null ? t.noScore : `${r.perfScore} · ${t.pass} ${PASS_MARK}`}</span>
            </div>
            <ScoreBar value={r.perfScore} />
          </div>
        </div>
      </section>

      {/* What the supplier still OWES */}
      <section style={{ background: "#fff", border: "1px solid #fed7aa", borderRadius: 14, padding: 14, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
          <div className="sgd-h sgd-h" style={{ fontWeight: 990, color: "#9a3412" }}>
            ⚠ {t.owes} ({r.critical + r.major}
            {r.minor ? ` + ${r.minor}` : ""})
          </div>
          {r.minor ? (
            <label className="sgd-xs sgd-xs" style={{ display: "inline-flex", gap: 6, alignItems: "center", fontWeight: 850, color: C.muted, cursor: "pointer" }}>
              <input type="checkbox" checked={showMinor} onChange={(e) => setShowMinor(e.target.checked)} />
              {t.showMinor}
            </label>
          ) : null}
        </div>
        {owed.length === 0 ? (
          <div className="sgd-sm sgd-sm" style={{ fontWeight: 900, color: "#166534", padding: "10px 0" }}>✓ {r.gaps.length ? t.noMajor : t.nothingOwed}</div>
        ) : (
          <div style={{ display: "grid", gap: 10, maxHeight: 360, overflowY: "auto", paddingInlineEnd: 4 }}>
            {Object.keys(CATEGORY)
              .filter((k) => grouped[k])
              .map((k) => (
                <div key={k}>
                  <div className="sgd-xs sgd-xs" style={{ fontWeight: 950, color: C.muted, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 4 }}>
                    {label(CATEGORY[k])} · {grouped[k].length}
                  </div>
                  {grouped[k].map((g, i) => {
                    const sev = SEVERITY_STYLE[g.severity];
                    return (
                      <div
                        key={g.key + i}
                        style={{ display: "grid", gridTemplateColumns: "auto minmax(0,1fr)", gap: 8, alignItems: "start", padding: "6px 0", borderBottom: "1px dashed #f1f5f9" }}
                      >
                        <span className="sgd-xs sgd-xs" style={pill(sev, { padding: "2px 8px" })}>{label(sev)}</span>
                        <div style={{ minWidth: 0 }}>
                          <div className="sgd-sm sgd-sm" style={{ fontWeight: 850, color: C.ink, whiteSpace: "pre-line" }}>{g.item}</div>
                          <div className="sgd-xs sgd-xs" style={{ fontWeight: 800, color: sev.fg }}>
                            {label(GAP_STATUS[g.status])}
                            {g.detail ? ` · ${g.detail}` : ""}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
          </div>
        )}
      </section>

      {/* Documents checklist */}
      <section style={{ background: "#fff", border: `1px solid ${C.line}`, borderRadius: 14, padding: 14, display: "flex", flexDirection: "column" }}>
        <div className="sgd-h sgd-h" style={{ fontWeight: 990, color: "#075985", marginBottom: 6 }}>📎 {t.documents}</div>
        <div style={{ display: "grid", gap: 2, flex: 1 }}>
          {r.docs.map((d) => (
            <div key={d.key} style={{ display: "flex", gap: 8, alignItems: "flex-start", padding: "5px 0", borderBottom: "1px dashed #e2e8f0" }}>
              <span style={{ fontWeight: 990, color: d.have ? C.good : d.required ? C.bad : "#94a3b8", flexShrink: 0 }}>{d.have ? "✓" : d.required ? "✗" : "–"}</span>
              <span className="sgd-sm sgd-sm" style={{ fontWeight: 800, color: d.have || d.required ? C.ink : C.muted }}>
                {d.label} <span style={{ color: C.muted, fontWeight: 700 }}>· {d.required ? t.required : t.optional}</span>
              </span>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onOpen(r.id)}
          style={{
            marginTop: 12,
            padding: "9px 14px",
            borderRadius: 12,
            border: "1px solid #7dd3fc",
            background: "linear-gradient(135deg, #0ea5e9, #0284c7)",
            color: "#fff",
            fontWeight: 950,
            cursor: "pointer",
          }}
        >
          {t.open} →
        </button>
      </section>
    </div>
  );
}

export default function SupplierGapDashboard({ rows, lang = "en", loading, onOpen }) {
  const t = TX[lang] || TX.en;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [focus, setFocus] = useState(""); // "docs" | "failed" | "expired" | ""
  const [sort, setSort] = useState("gaps");
  const [openId, setOpenId] = useState(null);
  const [exporting, setExporting] = useState(false);

  const sum = useMemo(() => summarizeGaps(rows), [rows]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = (rows || []).filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (focus === "docs" && r.docsHave >= r.docsRequired) return false;
      if (focus === "failed" && !r.controls.no) return false;
      if (focus === "expired" && !r.expiredCount) return false;
      if (focus === "passed" && !r.passed) return false;
      if (needle && !`${r.name} ${r.typeLabel}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    const by = {
      gaps: (a, b) => b.critical - a.critical || b.major - a.major || (a.completion ?? 0) - (b.completion ?? 0),
      completion: (a, b) => (a.completion ?? -1) - (b.completion ?? -1),
      compliance: (a, b) => (a.compliance ?? -1) - (b.compliance ?? -1),
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return out.sort(by[sort] || by.gaps);
  }, [rows, q, status, focus, sort]);

  const filtersText = [
    status !== "all" ? `${t.suppliers}: ${t[status === "gaps" ? "gaps" : status]}` : "",
    focus === "docs" ? t.missingDocs : focus === "failed" ? t.failed : focus === "expired" ? t.expired : focus === "passed" ? t.passed : "",
    q.trim() ? `"${q.trim()}"` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const doExport = async () => {
    setExporting(true);
    try {
      await exportSupplierGapsExcel(list, { lang, filtersText });
    } catch (e) {
      console.error(e);
      notify(String(e?.message || e));
    } finally {
      setExporting(false);
    }
  };

  const toggle = (setter, cur, v) => setter(cur === v ? (setter === setStatus ? "all" : "") : v);
  const inputStyle = {
    padding: "9px 12px",
    borderRadius: 12,
    border: "1px solid #cbd5e1",
    background: "#fff",
    fontWeight: 850,
    color: C.ink,
    minWidth: 0,
  };

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <style>{`
        #root .sgd-kv.sgd-kv { font-size: calc(24px * var(--app-fs, 1)) !important; }
        #root .sgd-h.sgd-h { font-size: calc(15px * var(--app-fs, 1)) !important; }
        #root .sgd-name.sgd-name { font-size: calc(15px * var(--app-fs, 1)) !important; }
        #root .sgd-sm.sgd-sm, #root .sgd-sm.sgd-sm * { font-size: calc(13px * var(--app-fs, 1)) !important; }
        #root .sgd-xs.sgd-xs, #root .sgd-xs.sgd-xs * { font-size: calc(11.5px * var(--app-fs, 1)) !important; }
        .sgd-row:hover { background: #f8fbff !important; }
      `}</style>

      {/* Overview */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(220px, 280px) minmax(0, 1fr)",
          gap: 14,
          background: "rgba(255,255,255,0.94)",
          border: "1px solid #dbeafe",
          borderRadius: 20,
          padding: 16,
          boxShadow: "0 12px 30px rgba(2,132,199,0.08)",
        }}
      >
        <div style={{ display: "flex", gap: 14, alignItems: "center", padding: "6px 8px", borderInlineEnd: "1px solid #e0f2fe" }}>
          <Ring value={sum.avgCompletion} size={96} stroke={10} color={bandColor(sum.avgCompletion, 100)} />
          <div style={{ minWidth: 0 }}>
            <div className="sgd-h sgd-h" style={{ fontWeight: 990, color: C.ink }}>{t.avgCompletion}</div>
            <div className="sgd-sm sgd-sm" style={{ fontWeight: 850, color: C.muted, marginTop: 4 }}>
              {t.avgCompliance}: <b style={{ color: bandColor(sum.avgCompliance) }}>{sum.avgCompliance == null ? "—" : sum.avgCompliance + "%"}</b>
            </div>
            <div className="sgd-sm sgd-sm" style={{ fontWeight: 850, color: C.muted }}>
              {t.passed}: <b style={{ color: C.ink }}>{sum.passed}</b> {t.of} {sum.suppliers}
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(128px, 1fr))", gap: 10 }}>
          <Kpi label={t.suppliers} value={sum.suppliers} tone="sky" onClick={() => { setStatus("all"); setFocus(""); }} active={status === "all" && !focus} />
          <Kpi label={t.complete} value={sum.complete} tone="good" onClick={() => toggle(setStatus, status, "complete")} active={status === "complete"} />
          <Kpi label={t.gaps} value={sum.withGaps} tone="warn" onClick={() => toggle(setStatus, status, "gaps")} active={status === "gaps"} />
          <Kpi label={t.critical} value={sum.critical} tone="bad" onClick={() => toggle(setStatus, status, "critical")} active={status === "critical"} />
          <Kpi label={t.missingDocs} value={sum.missingDocs} tone={sum.missingDocs ? "warn" : "good"} onClick={() => toggle(setFocus, focus, "docs")} active={focus === "docs"} />
          <Kpi label={t.failed} value={sum.failedControls} sub={`${sum.unansweredControls} ${t.naShort}`} tone={sum.failedControls ? "bad" : "good"} onClick={() => toggle(setFocus, focus, "failed")} active={focus === "failed"} />
          <Kpi label={t.expired} value={sum.expired} tone={sum.expired ? "bad" : "good"} onClick={() => toggle(setFocus, focus, "expired")} active={focus === "expired"} />
        </div>
      </div>

      {/* Toolbar */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} style={{ ...inputStyle, flex: "1 1 240px" }} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
          <option value="all">{t.all}</option>
          <option value="critical">{t.critical}</option>
          <option value="gaps">{t.gaps}</option>
          <option value="complete">{t.complete}</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
          <option value="gaps">{t.sortGaps}</option>
          <option value="completion">{t.sortCompletion}</option>
          <option value="compliance">{t.sortCompliance}</option>
          <option value="name">{t.sortName}</option>
        </select>
        <button
          type="button"
          onClick={doExport}
          disabled={exporting || !list.length}
          style={{
            padding: "9px 16px",
            borderRadius: 12,
            border: "1px solid #6ee7b7",
            background: "#ecfdf5",
            color: "#065f46",
            fontWeight: 950,
            cursor: exporting || !list.length ? "default" : "pointer",
            opacity: exporting || !list.length ? 0.6 : 1,
          }}
        >
          📊 {exporting ? t.exporting : `${t.export} (${list.length})`}
        </button>
      </div>

      {/* Supplier list */}
      <div style={{ background: "#fff", border: "1px solid #dbeafe", borderRadius: 18, overflow: "hidden", boxShadow: "0 10px 24px rgba(2,132,199,0.06)" }}>
        {list.length === 0 ? (
          <div className="sgd-sm sgd-sm" style={{ padding: 20, fontWeight: 900, color: C.muted }}>{loading ? t.loading : t.none}</div>
        ) : (
          list.map((r) => {
            const st = SUPPLIER_STATUS[r.status];
            const open = openId === r.id;
            return (
              <div key={r.id} style={{ borderBottom: "1px solid #eef2f7" }}>
                <button
                  type="button"
                  className="sgd-row"
                  onClick={() => setOpenId(open ? null : r.id)}
                  style={{
                    width: "100%",
                    textAlign: "start",
                    padding: "12px 16px",
                    background: open ? "#f0f9ff" : "#fff",
                    border: "none",
                    borderInlineStart: `5px solid ${st.border}`,
                    cursor: "pointer",
                    display: "grid",
                    gridTemplateColumns: "minmax(200px, 1.4fr) minmax(150px, 1fr) minmax(150px, 1fr) minmax(220px, 1.3fr) auto",
                    gap: 16,
                    alignItems: "center",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="sgd-name sgd-name" style={{ fontWeight: 980, color: C.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r.name}>
                      {open ? "▾" : "▸"} {r.name}
                    </div>
                    <div className="sgd-xs sgd-xs" style={{ fontWeight: 800, color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {r.typeLabel} · 📅 {fmtDay(r.submittedAt || r.recordDate) || "—"}
                    </div>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="sgd-xs sgd-xs" style={{ fontWeight: 900, color: C.muted, display: "flex", justifyContent: "space-between" }}>
                      <span>{t.completion}</span>
                      <b style={{ color: bandColor(r.completion, 100) }}>{r.completion == null ? "—" : r.completion + "%"}</b>
                    </div>
                    <ScoreBar value={r.completion} pass={null} color={bandColor(r.completion, 100)} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="sgd-xs sgd-xs" style={{ fontWeight: 900, color: C.muted, display: "flex", justifyContent: "space-between" }}>
                      <span>{t.compliance}</span>
                      <b style={{ color: bandColor(r.compliance) }}>
                        {r.compliance == null ? "—" : r.compliance + "%"}
                        {r.perfScore != null ? ` · ${t.performance} ${r.perfScore}` : ""}
                      </b>
                    </div>
                    <ScoreBar value={r.compliance} />
                  </div>
                  <div className="sgd-xs sgd-xs" style={{ display: "flex", gap: 6, flexWrap: "wrap", minWidth: 0 }}>
                    {r.critical ? <span style={pill(SEVERITY_STYLE.critical)}>{r.critical} {t.critShort}</span> : null}
                    {r.major ? <span style={pill(SEVERITY_STYLE.major)}>{r.major} {t.majShort}</span> : null}
                    {r.docsHave < r.docsRequired ? (
                      <span style={pill(SEVERITY_STYLE.major)}>📎 {r.docsRequired - r.docsHave}</span>
                    ) : null}
                    {r.controls.no ? <span style={pill(SEVERITY_STYLE.critical)}>✖ {r.controls.no}</span> : null}
                    {r.expiredCount ? <span style={pill(SEVERITY_STYLE.critical)}>⏰ {r.expiredCount}</span> : null}
                    {!r.critical && !r.major ? <span style={pill(SUPPLIER_STATUS.complete)}>✓</span> : null}
                  </div>
                  <span className="sgd-xs sgd-xs" style={pill(st, { padding: "5px 12px" })}>{lang === "ar" ? st.ar : st.en}</span>
                </button>
                {open ? <Drill r={r} t={t} lang={lang} onOpen={onOpen} /> : null}
              </div>
            );
          })
        )}
      </div>
      <div className="sgd-xs sgd-xs" style={{ fontWeight: 800, color: C.muted }}>
        {t.legend} {PASS_MARK}. ✖ = {t.failedShort} · 📎 = {t.missingDocs} · ⏰ = {t.expired}
      </div>
    </div>
  );
}
