// src/pages/inspection/InspectionRanking.jsx
// Branch Ranking (ترتيب الفروع السنوي) — weighted, customisable scorecard for the branches.
// The maths lives in branchScoring.js (pure), the data in rankingData.js. This file is UI only.
// Criteria, weights, locks, bonuses and manual grades are saved on the server (see rankingData.js).
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowLeft, FiLock, FiUnlock, FiPlus, FiPrinter, FiRotateCcw, FiSliders, FiTrash2, FiX } from "react-icons/fi";
import { useLangState, hideSectionLangToggle } from "../../utils/appLang";
import {
  ALERT_RULES,
  BONUS_META,
  DEFAULT_CRITERIA,
  DEFAULT_PARAMS,
  REPORT_SOURCES,
  STATUS_COLOR,
  addCriterion,
  balance,
  criteriaWarnings,
  criterionName,
  defaultConfig,
  isIncluded,
  participationOf,
  removeCriterion,
  statusOfBranch,
  withParticipation,
  round1,
  scoreBranches,
  setEnabled,
  setLocked,
  setWeight,
  sourceIdOf,
  statusOf,
  totalOf,
} from "./branchScoring";
import { fetchRankingConfig, loadRankingMetrics, rangeFromFilter, saveRankingConfig } from "./rankingData";
import { INSPECTION_BRANCHES, getInspectionBranchLabel, inspectionBranchIcon } from "./inspectionBranches";

/* ===================== Config merge ===================== */

// Saved config → full config. Missing built-ins are added DISABLED so an old save never changes the total.
function mergeConfig(saved) {
  const base = defaultConfig();
  const savedCrit = Array.isArray(saved?.criteria) && saved.criteria.length ? saved.criteria : null;
  const criteria = savedCrit ? savedCrit.map((c) => ({ enabled: true, locked: false, ...c })) : base.criteria;
  for (const d of DEFAULT_CRITERIA) {
    if (!criteria.some((c) => c.key === d.key)) criteria.push({ ...d, enabled: false });
  }
  const bonuses = Object.keys(BONUS_META).map((key) => ({
    key,
    enabled: true,
    points: BONUS_META[key].points,
    ...((saved?.bonuses || []).find((b) => b.key === key) || {}),
  }));
  return {
    criteria,
    bonuses,
    params: { ...DEFAULT_PARAMS, ...(saved?.params || {}) },
    manualScores: saved?.manualScores || {},
    branchStatus: saved?.branchStatus && typeof saved.branchStatus === "object" ? saved.branchStatus : {},
    autoNormalize: saved?.autoNormalize !== false,
  };
}

const clone = (x) => JSON.parse(JSON.stringify(x));
const pctText = (n) => (n === null || n === undefined ? "—" : round1(n).toFixed(1));

/* ===================== Page ===================== */

export default function InspectionRanking() {
  const navigate = useNavigate();
  const [lang, setLang] = useLangState(() => {
    try { return localStorage.getItem("internal_audit_lang") || "en"; } catch { return "en"; }
  });
  const isAr = lang === "ar";
  const tr = (en, ar) => (isAr ? ar : en);
  const toggleLang = () => {
    const next = isAr ? "en" : "ar";
    setLang(next);
    try { localStorage.setItem("internal_audit_lang", next); } catch (err) { console.warn("InspectionRanking.jsx: ignored error", err); }
  };

  const now = useMemo(() => new Date(), []);
  const [filter, setFilter] = useState({
    mode: "year",
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    quarter: Math.floor(now.getMonth() / 3) + 1,
    from: "",
    to: "",
  });
  const range = useMemo(() => rangeFromFilter(filter, now), [filter, now]);

  const [cfg, setCfg] = useState(() => mergeConfig(null));
  const [cfgId, setCfgId] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ key: "final", dir: "desc" });
  const [openCode, setOpenCode] = useState(null);
  const [mgr, setMgr] = useState(null); // draft config while the criteria sheet is open
  const [mgrMsg, setMgrMsg] = useState("");

  // Report types the custom criteria read → the metrics load depends on them.
  const typesKey = useMemo(
    () => [...new Set(cfg.criteria.filter((c) => String(c.source || "").startsWith("report:")).map((c) => c.source.slice(7)))].sort().join("|"),
    [cfg.criteria]
  );

  useEffect(() => {
    let alive = true;
    fetchRankingConfig()
      .then(({ config, id }) => {
        if (!alive) return;
        if (config) setCfg(mergeConfig(config));
        setCfgId(id);
      })
      .catch((e) => alive && setErr(String(e?.message || e)));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErr("");
    const reportTypes = typesKey ? typesKey.split("|") : [];
    loadRankingMetrics({ from: range.from, to: range.to, today: now, reportTypes })
      .then((d) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setErr(String(e?.message || e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [range.from, range.to, typesKey, now]);

  // Excluded or closed branches leave the scoring entirely: podium, averages and the
  // returns average (computed over `codes`) only see the branches that participate.
  const activeCodes = useMemo(
    () => (data ? data.codes.filter((c) => isIncluded(cfg.branchStatus, c)) : []),
    [data, cfg.branchStatus]
  );
  const excludedKeys = useMemo(
    () => Object.keys(cfg.branchStatus || {}).filter((c) => !isIncluded(cfg.branchStatus, c)).sort(),
    [cfg.branchStatus]
  );

  const rows = useMemo(
    () => (data ? scoreBranches({
      codes: activeCodes,
      metrics: data.metrics,
      criteria: cfg.criteria,
      bonuses: cfg.bonuses,
      params: cfg.params,
      asOf: now,
      manualScores: cfg.manualScores,
    }) : []),
    [data, cfg, now, activeCodes]
  );

  const cols = useMemo(() => cfg.criteria.filter((c) => c.enabled && c.weight > 0), [cfg.criteria]);
  const warn = useMemo(() => criteriaWarnings(cfg.criteria), [cfg.criteria]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => !q
      || r.code.toLowerCase().includes(q)
      || getInspectionBranchLabel(r.code, "en").toLowerCase().includes(q)
      || getInspectionBranchLabel(r.code, "ar").includes(q));
    const dir = sort.dir === "asc" ? 1 : -1;
    const val = (r) => {
      if (sort.key === "final") return r.final;
      if (sort.key === "code") return r.code;
      if (sort.key === "bonus") return r.bonus;
      return r.parts.find((p) => p.key === sort.key)?.score ?? null;
    };
    return [...list].sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      if (va === null && vb === null) return a.code.localeCompare(b.code);
      if (va === null) return 1;
      if (vb === null) return -1;
      if (typeof va === "string") return va.localeCompare(vb) * dir;
      return (va - vb) * dir || a.code.localeCompare(b.code);
    });
  }, [rows, search, sort]);

  const scored = rows.filter((r) => r.final !== null);
  const podium = scored.slice(0, 3);
  const avg = scored.length ? round1(scored.reduce((s, r) => s + r.final, 0) / scored.length) : null;
  const mostCommitted = [...scored]
    .filter((r) => r.parts.find((p) => p.key === "dailyLogs")?.score != null)
    .sort((a, b) => b.parts.find((p) => p.key === "dailyLogs").score - a.parts.find((p) => p.key === "dailyLogs").score)[0];
  const needsFollowUp = scored.length ? scored[scored.length - 1] : null;
  const zeroCount = rows.filter((r) => r.zeroTolerance).length;

  const persist = async (nextCfg) => {
    setErr("");
    try {
      const id = await saveRankingConfig(nextCfg, cfgId);
      if (id) setCfgId(id);
      setInfo(tr("Saved to the server ✓", "تم الحفظ على السيرفر ✓"));
      setTimeout(() => setInfo(""), 2500);
    } catch (e) {
      const msg = String(e?.message || e);
      setErr(/admin_required|403/.test(msg)
        ? tr("Only an admin can save the criteria and grades. Your view is read-only.", "الحفظ للمدير فقط. عرضك للقراءة فقط.")
        : msg);
    }
  };

  const restoreBranch = (code) => {
    const nextCfg = { ...cfg, branchStatus: withParticipation(cfg.branchStatus, code, { participating: true, closed: false }) };
    setCfg(nextCfg);
    persist(nextCfg);
  };

  const setManual = (critKey, code, value) => {
    const n = value === "" || value === null ? null : Math.max(0, Math.min(100, Number(value)));
    const nextCfg = {
      ...cfg,
      manualScores: {
        ...cfg.manualScores,
        [critKey]: { ...(cfg.manualScores?.[critKey] || {}), [code]: n },
      },
    };
    setCfg(nextCfg);
    persist(nextCfg);
  };

  const reasonText = (reason) => ({
    locked: tr("This criterion is locked.", "هذا المعيار مقفل."),
    "no-free": tr("No unlocked criterion can take the difference. Unlock one, or balance manually.", "لا يوجد معيار غير مقفل يستوعب الفرق — افتح قفلاً أو وازن يدوياً."),
    "locked-over": tr("The locked criteria already add up to more than 100%.", "المعايير المقفلة تتجاوز 100%."),
    builtin: tr("Built-in criteria cannot be deleted (switch them off instead).", "المعايير الأساسية لا تُحذف (عطّلها بدلاً من ذلك)."),
    missing: tr("Criterion not found.", "المعيار غير موجود."),
  })[reason] || tr("Could not apply the change.", "تعذّر تطبيق التغيير.");

  const applyDraft = (res) => {
    if (!res.ok) { setMgrMsg(reasonText(res.reason)); return; }
    setMgrMsg("");
    setMgr((m) => ({ ...m, criteria: res.list }));
  };

  const openManager = () => { setMgr(clone(cfg)); setMgrMsg(""); };
  const saveManager = async () => {
    const next = mgr;
    setCfg(next);
    setMgr(null);
    await persist(next);
  };

  /* ---- add-criterion form ---- */
  const [newC, setNewC] = useState({ nameEn: "", nameAr: "", weight: 10, kind: "manual", direction: "higher", rule: ALERT_RULES[0].id, report: REPORT_SOURCES[0].id });
  const newCrit = () => {
    const key = `c_${Date.now().toString(36)}`;
    const base = { key, weight: Number(newC.weight) || 0, builtin: false, nameEn: newC.nameEn.trim(), nameAr: newC.nameAr.trim() };
    if (newC.kind === "alert") return { ...base, mode: "auto", source: `alert:${newC.rule}`, direction: "lower" };
    if (newC.kind === "report") return { ...base, mode: "auto", source: `report:${newC.report}`, direction: newC.direction };
    return { ...base, mode: "manual", source: null, direction: newC.direction };
  };
  const draftDup = useMemo(() => {
    if (!mgr || (!newC.nameEn && !newC.nameAr)) return null;
    const cand = newCrit();
    const id = sourceIdOf(cand);
    if (!id) return null;
    return mgr.criteria.some((c) => c.enabled && sourceIdOf(c) === id) ? id : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mgr, newC]);
  const doAdd = () => {
    if (!newC.nameEn.trim() && !newC.nameAr.trim()) { setMgrMsg(tr("Type a name in English or Arabic.", "اكتب اسم المعيار بالعربي أو الإنجليزي.")); return; }
    applyDraft(addCriterion(mgr.criteria, newCrit(), mgr.autoNormalize));
    setNewC((n) => ({ ...n, nameEn: "", nameAr: "" }));
  };

  /* ---- print ---- */
  const printNow = () => window.print();

  const detail = openCode ? rows.find((r) => r.code === openCode) : null;
  const detailCrit = (key) => cfg.criteria.find((c) => c.key === key);

  const filterChip = (mode, label) => (
    <button type="button" className={`ir-chip ${filter.mode === mode ? "on" : ""}`} onClick={() => setFilter((f) => ({ ...f, mode }))}>{label}</button>
  );
  const yearOpts = [now.getFullYear() - 1, now.getFullYear()];
  const MONTH_NAMES = isAr
    ? ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
    : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const periodLabel = filter.mode === "month" ? MONTH_NAMES[(filter.month || 1) - 1] + " " + filter.year
    : filter.mode === "quarter" ? `Q${filter.quarter} ${filter.year}`
    : filter.mode === "custom" ? `${range.from} → ${range.to}`
    : String(filter.year);

  const sortBy = (key) => setSort((s) => ({ key, dir: s.key === key && s.dir === "desc" ? "asc" : "desc" }));
  const sortMark = (key) => (sort.key === key ? (sort.dir === "desc" ? " ▼" : " ▲") : "");

  return (
    <main className="ir-page" dir={isAr ? "rtl" : "ltr"}>
      <style>{`
        .ir-page{
          --ir-bg:#f4f8f7; --ir-card:#ffffff; --ir-fill:#f8fafc; --ir-line:#dbe4e2; --ir-ink:#0f172a;
          --ir-sub:#475569; --ir-hover:rgba(15,118,110,.06); --ir-accent:#0f766e;
          min-height:100vh;padding:14px clamp(12px,2.4vw,28px) 24px;box-sizing:border-box;
          background:var(--ir-bg);color:var(--ir-ink);font-family:Cairo,Arial,sans-serif;
        }
        html[data-theme="dark"] .ir-page{
          --ir-bg:transparent; --ir-card:#1C1C1E; --ir-fill:#2C2C2E; --ir-line:rgba(255,255,255,.10);
          --ir-ink:#F5F5F7; --ir-sub:#A1A1A6; --ir-hover:rgba(255,255,255,.06); --ir-accent:#5ac8fa;
        }
        .ir-shell{width:100%;max-width:none;margin:0}
        .ir-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}
        .ir-title{margin:0;font-size:18px;font-weight:1000;line-height:1.3}
        .ir-sub{margin:2px 0 0;color:var(--ir-sub);font-size:13px;font-weight:700}
        .ir-btns{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
        .ir-btn{min-height:36px;padding:8px 12px;border-radius:10px;border:1px solid var(--ir-line);background:var(--ir-card);
          color:var(--ir-ink);font-family:inherit;font-size:13px;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
        .ir-btn:hover{background:var(--ir-hover)}
        .ir-btn.primary{background:linear-gradient(135deg,#0f766e,#14b8a6);border-color:transparent;color:#fff}
        .ir-btn.gold{background:linear-gradient(135deg,#f59e0b,#d97706);border-color:transparent;color:#fff}
        .ir-btn:disabled{opacity:.5;cursor:not-allowed}
        .ir-card{background:var(--ir-card);border:1px solid var(--ir-line);border-radius:14px;padding:14px;
          box-shadow:0 10px 26px rgba(15,23,42,.06)}
        html[data-theme="dark"] .ir-card{box-shadow:none}
        .ir-filters{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}
        .ir-chip{min-height:32px;padding:6px 12px;border-radius:999px;border:1px solid var(--ir-line);background:var(--ir-card);
          color:var(--ir-sub);font-family:inherit;font-size:12px;font-weight:900;cursor:pointer}
        .ir-chip.on{background:var(--ir-accent);border-color:transparent;color:#fff}
        .ir-input,.ir-select{min-height:34px;padding:6px 10px;border-radius:9px;border:1px solid var(--ir-line);
          background:var(--ir-fill);color:var(--ir-ink);font-family:inherit;font-size:13px;font-weight:700;box-sizing:border-box}
        .ir-input[type=number]{width:72px}
        .ir-search{min-width:200px;flex:1}
        .ir-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:12px 0}
        .ir-kpi b{display:block;font-size:20px;font-weight:1000}
        .ir-kpi span{color:var(--ir-sub);font-size:12px;font-weight:800}
        .ir-podium{display:grid;grid-template-columns:1fr 1.15fr 1fr;gap:10px;align-items:end;margin:12px 0}
        .ir-medal{border-radius:14px;padding:14px;text-align:center;border:1px solid var(--ir-line);background:var(--ir-card);cursor:pointer}
        .ir-medal.r1{padding-top:22px;border-color:#f59e0b}
        .ir-medal .score{font-size:26px;font-weight:1000;color:var(--ir-ink)}
        .ir-medal .emoji{font-size:26px}
        .ir-medal .name{font-weight:900;font-size:14px;margin-top:4px}
        .ir-medal .meta{color:var(--ir-sub);font-size:12px;font-weight:800;margin-top:4px}
        .ir-tablewrap{overflow-x:auto;border-radius:14px;border:1px solid var(--ir-line);background:var(--ir-card)}
        .ir-table{width:100%;border-collapse:separate;border-spacing:0;font-size:13px}
        .ir-table th{position:sticky;top:0;background:var(--ir-fill);color:var(--ir-sub);font-weight:900;text-align:start;
          padding:9px 8px;white-space:nowrap;cursor:pointer;border-bottom:1px solid var(--ir-line);font-size:12px}
        .ir-table td{padding:9px 8px;border-bottom:1px solid var(--ir-line);vertical-align:middle;color:var(--ir-ink);font-weight:700}
        .ir-table tbody tr{cursor:pointer;transition:background .15s ease}
        .ir-table tbody tr:hover{background:var(--ir-hover)}
        html[data-theme="dark"] .ir-table tbody tr:hover{background:rgba(255,255,255,.06)}
        .ir-table tbody tr:last-child td{border-bottom:0}
        .ir-bar{height:6px;border-radius:999px;background:var(--ir-line);overflow:hidden;min-width:80px}
        .ir-bar>i{display:block;height:100%;border-radius:999px}
        .ir-final{font-weight:1000;font-size:14px;white-space:nowrap}
        .ir-na{display:inline-block;font-size:10px;font-weight:900;padding:2px 6px;border-radius:999px;
          background:var(--ir-fill);color:var(--ir-sub);border:1px dashed var(--ir-line)}
        .ir-flag{display:inline-block;font-size:11px;font-weight:900;padding:3px 8px;border-radius:999px;
          background:rgba(220,38,38,.14);color:#dc2626}
        .ir-pill{display:inline-block;font-size:11px;font-weight:900;padding:3px 8px;border-radius:999px}
        .ir-weight{color:var(--ir-sub);font-size:11px;font-weight:800;margin-inline-start:4px}
        .ir-note{font-size:12px;font-weight:800;color:var(--ir-sub);margin:10px 0}
        .ir-err{background:rgba(220,38,38,.12);color:#dc2626;border-radius:10px;padding:10px 12px;font-weight:800;margin:10px 0;font-size:13px}
        .ir-ok{background:rgba(5,150,105,.12);color:#059669;border-radius:10px;padding:8px 12px;font-weight:900;font-size:13px;display:inline-block;margin:6px 0}
        .ir-warn{background:rgba(217,119,6,.14);color:#b45309;border-radius:10px;padding:8px 12px;font-weight:800;font-size:12px;margin:8px 0}
        .ir-overlay{position:fixed;inset:0;background:rgba(0,0,0,.42);z-index:1000;display:flex;justify-content:center;align-items:flex-end;padding:12px}
        @media (min-width:800px){ .ir-overlay{align-items:center} }
        .ir-sheet{background:var(--ir-card);color:var(--ir-ink);border:1px solid var(--ir-line);border-radius:18px;width:min(900px,100%);
          max-height:90vh;overflow:auto;padding:16px;box-shadow:0 30px 70px rgba(0,0,0,.25);
          -webkit-backdrop-filter:saturate(180%) blur(18px);backdrop-filter:saturate(180%) blur(18px)}
        .ir-sheetHead{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
        .ir-sheetHead h2{margin:0;font-size:17px;font-weight:1000}
        .ir-x{width:34px;height:34px;border-radius:50%;border:1px solid var(--ir-line);background:var(--ir-fill);color:var(--ir-ink);
          display:grid;place-items:center;cursor:pointer}
        .ir-row{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1.2fr) auto auto auto;gap:10px;align-items:center;
          padding:10px 0;border-bottom:1px solid var(--ir-line)}
        .ir-row:last-child{border-bottom:0}
        .ir-rng{width:100%;accent-color:var(--ir-accent)}
        .ir-sw{width:44px;height:26px;border-radius:999px;border:0;background:var(--ir-line);position:relative;cursor:pointer;padding:0;flex:0 0 auto}
        .ir-sw::after{content:"";position:absolute;top:3px;inset-inline-start:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .18s ease}
        .ir-sw.on{background:#34c759}
        .ir-sw.on::after{transform:translateX(18px)}
        [dir="rtl"] .ir-sw.on::after{transform:translateX(-18px)}
        .ir-lock{width:34px;height:34px;border-radius:10px;border:1px solid var(--ir-line);background:var(--ir-fill);color:var(--ir-ink);cursor:pointer;display:grid;place-items:center}
        .ir-lock.on{background:#f59e0b;border-color:transparent;color:#fff}
        .ir-totalBar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;
          padding:10px 12px;border-radius:12px;background:var(--ir-fill);border:1px solid var(--ir-line);margin:6px 0 10px}
        .ir-totalBar.ok{color:#059669}
        .ir-totalBar.bad{color:#dc2626}
        .ir-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
        .ir-field{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:900;color:var(--ir-sub)}
        .ir-field .ir-input,.ir-field .ir-select{width:100%}
        .ir-section{font-size:13px;font-weight:1000;margin:14px 0 6px;color:var(--ir-ink)}
        .ir-detailGrid{display:grid;gap:8px}
        .ir-detailRow{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1.6fr) auto;gap:10px;align-items:center;font-size:13px;font-weight:800}
        .ir-detailRow small{color:var(--ir-sub);font-weight:700}
        .ir-empty{padding:26px;text-align:center;color:var(--ir-sub);font-weight:900}
        @media (max-width:820px){
          .ir-kpis{grid-template-columns:1fr 1fr}
          .ir-row{grid-template-columns:1fr auto;}
          .ir-grid2{grid-template-columns:1fr}
          .ir-podium{grid-template-columns:1fr 1fr 1fr}
          .ir-medal .score{font-size:20px}
        }
        @media print{
          .ir-noprint{display:none!important}
          .ir-page{background:#fff!important;color:#000!important;padding:0!important;--ir-card:#fff;--ir-line:#000;--ir-ink:#000;--ir-sub:#000;--ir-fill:#fff}
          .ir-card,.ir-tablewrap,.ir-medal,.ir-kpi{box-shadow:none!important;border:1px solid #000!important;color:#000!important;background:#fff!important}
          .ir-table th,.ir-table td{color:#000!important;background:#fff!important;border-color:#000!important}
          .ir-bar{border:1px solid #000}
          .ir-bar>i{background:#000!important}
          .ir-table{font-size:11px}
          .ir-printOnly{display:block!important}
        }
        .ir-printOnly{display:none}
      `}</style>

      <div className="ir-shell">
        <header className="ir-top ir-noprint">
          <div>
            <h1 className="ir-title">🏆 {tr("Branch Ranking", "ترتيب الفروع السنوي")}</h1>
            <p className="ir-sub">{tr("Weighted scorecard — every criterion can be changed, locked or switched off", "بطاقة أداء بأوزان قابلة للتعديل — كل معيار يمكن تغييره أو قفله أو تعطيله")}</p>
          </div>
          <div className="ir-btns">
            {!hideSectionLangToggle() && (
              <button type="button" className="ir-btn" onClick={toggleLang}>{isAr ? "EN" : "ع"}</button>
            )}
            <button type="button" className="ir-btn gold" onClick={openManager}><FiSliders size={15} /> {tr("⚙️ Criteria", "⚙️ إدارة المعايير")}</button>
            <button type="button" className="ir-btn" onClick={printNow}><FiPrinter size={15} /> {tr("Print / PDF", "طباعة / PDF")}</button>
            <button type="button" className="ir-btn" onClick={() => navigate("/inspection")}><FiArrowLeft size={15} /> {tr("Back", "رجوع")}</button>
          </div>
        </header>

        <div className="ir-printOnly" style={{ marginBottom: 8 }}>
          <strong>{tr("Branch Ranking", "ترتيب الفروع السنوي")} — {periodLabel}</strong>
        </div>

        <section className="ir-card ir-noprint" aria-label="filters">
          <div className="ir-filters">
            {filterChip("year", tr("Full year", "سنة كاملة"))}
            {filterChip("month", tr("Month", "شهر محدد"))}
            {filterChip("quarter", tr("Quarter", "ربع"))}
            {filterChip("custom", tr("Custom range", "نطاق مخصص"))}
            {(filter.mode === "year" || filter.mode === "month" || filter.mode === "quarter") && (
              <select className="ir-select" value={filter.year} onChange={(e) => setFilter((f) => ({ ...f, year: Number(e.target.value) }))}>
                {yearOpts.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            )}
            {filter.mode === "month" && (
              <select className="ir-select" value={filter.month} onChange={(e) => setFilter((f) => ({ ...f, month: Number(e.target.value) }))}>
                {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            )}
            {filter.mode === "quarter" && (
              <select className="ir-select" value={filter.quarter} onChange={(e) => setFilter((f) => ({ ...f, quarter: Number(e.target.value) }))}>
                {[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q}</option>)}
              </select>
            )}
            {filter.mode === "custom" && (
              <>
                <input type="date" className="ir-input" value={filter.from || range.from} onChange={(e) => setFilter((f) => ({ ...f, from: e.target.value }))} />
                <input type="date" className="ir-input" value={filter.to || range.to} onChange={(e) => setFilter((f) => ({ ...f, to: e.target.value }))} />
              </>
            )}
            <input className="ir-input ir-search" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder={tr("Search branch…", "ابحث عن فرع…")} />
          </div>
          <div className="ir-note">{tr("Period", "الفترة")}: <b>{periodLabel}</b> · {loading ? tr("Loading…", "جارٍ التحميل…") : tr(`${data?.days ?? 0} days counted`, `${data?.days ?? 0} يوماً محسوبة`)}</div>
        </section>

        {err && <div className="ir-err">{err}</div>}
        {info && <div className="ir-ok">{info}</div>}
        {warn.duplicates.length > 0 && (
          <div className="ir-warn ir-noprint">
            ⚠️ {tr("Two criteria read the same source — this double-counts one indicator:", "معياران يقرآن نفس المصدر — هذا يضاعف مؤشراً واحداً:")}{" "}
            {warn.duplicates.map((d) => d.source).join(" · ")}
          </div>
        )}

        {/* KPI strip */}
        <div className="ir-kpis">
          <div className="ir-card ir-kpi"><b>{scored.length}/{rows.length}</b><span>{tr("branches scored", "فروع مُقيَّمة")}</span></div>
          <div className="ir-card ir-kpi"><b>{avg === null ? "—" : avg}</b><span>{tr("average score / 100", "متوسط التقييم / 100")}</span></div>
          <div className="ir-card ir-kpi"><b>{mostCommitted ? getInspectionBranchLabel(mostCommitted.code, isAr ? "ar" : "en") : "—"}</b><span>{tr("most committed (daily logs)", "أعلى التزاماً (السجلات اليومية)")}</span></div>
          <div className="ir-card ir-kpi"><b>{needsFollowUp ? getInspectionBranchLabel(needsFollowUp.code, isAr ? "ar" : "en") : "—"}</b><span>{tr("needs follow-up", "يحتاج متابعة")}{zeroCount ? ` · ${zeroCount} 🚩` : ""}</span></div>
        </div>

        {/* Podium */}
        {podium.length > 0 && (
          <div className="ir-podium">
            {[podium[1], podium[0], podium[2]].map((r, i) => {
              if (!r) return <div key={`e${i}`} />;
              const place = r.rank;
              const emoji = place === 1 ? "🥇" : place === 2 ? "🥈" : "🥉";
              return (
                <button type="button" key={r.code} className={`ir-medal ${place === 1 ? "r1" : ""}`} onClick={() => setOpenCode(r.code)}>
                  <div className="emoji">{emoji}</div>
                  <div className="score" style={{ color: STATUS_COLOR[statusOf(r.final)] }}>{pctText(r.final)}<small style={{ fontSize: 13 }}>/100</small></div>
                  <div className="name">{inspectionBranchIcon(r.code)} {getInspectionBranchLabel(r.code, isAr ? "ar" : "en")}</div>
                  <div className="meta">{tr("Closed findings", "ملاحظات مغلقة")}: {data?.metrics[r.code]?.findings.filter((f) => !f.open).length || 0}</div>
                </button>
              );
            })}
          </div>
        )}

        {/* Leaderboard */}
        <section className="ir-tablewrap" aria-label="leaderboard">
          {shown.length === 0 ? (
            <div className="ir-empty">{loading ? tr("Loading the scores…", "جارٍ حساب التقييمات…") : tr("No branch has data for this period yet.", "لا توجد بيانات لأي فرع في هذه الفترة بعد.")}</div>
          ) : (
            <table className="ir-table">
              <thead>
                <tr>
                  <th onClick={() => sortBy("final")}>#{sortMark("final")}</th>
                  <th onClick={() => sortBy("code")}>{tr("Branch", "الفرع")}{sortMark("code")}</th>
                  <th onClick={() => sortBy("final")}>{tr("Score /100", "النتيجة /100")}{sortMark("final")}</th>
                  {cols.map((c) => (
                    <th key={c.key} onClick={() => sortBy(c.key)} title={criterionName(c, isAr)}>
                      {criterionName(c, isAr).slice(0, 22)}<span className="ir-weight">{c.weight}%</span>{sortMark(c.key)}
                    </th>
                  ))}
                  <th onClick={() => sortBy("bonus")}>{tr("Bonus / penalty", "بونص / خصم")}{sortMark("bonus")}</th>
                  <th>{tr("Status", "الحالة")}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const st = statusOf(r.final);
                  return (
                    <tr key={r.code} onClick={() => setOpenCode(r.code)}>
                      <td>{r.rank ?? "—"}</td>
                      <td>{inspectionBranchIcon(r.code)} {getInspectionBranchLabel(r.code, isAr ? "ar" : "en")}</td>
                      <td style={{ minWidth: 150 }}>
                        <div className="ir-final" style={{ color: STATUS_COLOR[st] }}>{pctText(r.final)}</div>
                        <div className="ir-bar"><i style={{ width: `${Math.max(0, Math.min(100, r.final || 0))}%`, background: STATUS_COLOR[st] }} /></div>
                      </td>
                      {cols.map((c) => {
                        const p = r.parts.find((x) => x.key === c.key);
                        if (!p || p.na) return <td key={c.key}><span className="ir-na">N/A</span></td>;
                        return <td key={c.key}>{pctText(p.score)}</td>;
                      })}
                      <td>{r.bonus > 0 ? `+${r.bonus}` : r.bonus < 0 ? r.bonus : "0"}</td>
                      <td>
                        {r.zeroTolerance && <span className="ir-flag">🚩 {tr("Critical open", "حرج غير معالج")}</span>}{" "}
                        {r.naCount > 0 && <span className="ir-na">{r.dataCount}/{r.dataCount + r.naCount} {tr("criteria", "معايير")}</span>}
                        {r.final === null && <span className="ir-na">{tr("no data", "لا بيانات")}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
        <details className="ir-card ir-noprint" style={{ marginTop: 10 }}>
          <summary style={{ cursor: "pointer", fontWeight: 1000 }}>
            {tr("Excluded / closed branches", "فروع مستبعدة / مغلقة")} ({excludedKeys.length})
          </summary>
          {excludedKeys.length === 0 ? (
            <div className="ir-note">{tr("None. Every branch takes part in the ranking.", "لا يوجد. كل الفروع تشارك في الترتيب.")}</div>
          ) : (
            <div className="ir-detailGrid" style={{ marginTop: 8 }}>
              {excludedKeys.map((code) => {
                const st = statusOfBranch(cfg.branchStatus, code);
                const isClosed = st === "closed";
                return (
                  <div key={code} className="ir-detailRow">
                    <div>{inspectionBranchIcon(code)} {getInspectionBranchLabel(code, isAr ? "ar" : "en")}</div>
                    <div>
                      <span className="ir-pill" style={{
                        background: isClosed ? "rgba(107,114,128,.18)" : "rgba(217,119,6,.14)",
                        color: isClosed ? "#4b5563" : "#b45309",
                      }}>
                        {isClosed ? tr("Closed", "مغلق") : tr("Excluded", "مستبعد مؤقتاً")}
                      </span>
                    </div>
                    <div>
                      <button type="button" className="ir-btn" onClick={() => restoreBranch(code)}>
                        {tr("Return to ranking", "إعادة للتقييم")}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="ir-note">{tr("Excluded branches keep all their data; they only leave the scoring.", "الفروع المستبعدة تحتفظ ببياناتها كاملة، وتخرج من التقييم فقط.")}</div>
        </details>

        <div className="ir-note">{tr("Click a branch for its full breakdown. N/A = no data for that criterion; its weight is shared by the rest.", "اضغط على الفرع لتفصيل كامل. N/A = لا بيانات لهذا المعيار، ويتوزع وزنه على الباقي.")}</div>
      </div>

      {/* Branch breakdown sheet */}
      {detail && (
        <div className="ir-overlay" onClick={() => setOpenCode(null)} role="dialog" aria-modal="true">
          <div className="ir-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="ir-sheetHead">
              <h2>{inspectionBranchIcon(detail.code)} {getInspectionBranchLabel(detail.code, isAr ? "ar" : "en")}</h2>
              <button type="button" className="ir-x" onClick={() => setOpenCode(null)} aria-label="close"><FiX size={16} /></button>
            </div>
            <div className="ir-kpis" style={{ marginTop: 0 }}>
              <div className="ir-card ir-kpi"><b style={{ color: STATUS_COLOR[statusOf(detail.final)] }}>{pctText(detail.final)}</b><span>{tr("final /100", "النتيجة النهائية /100")}</span></div>
              <div className="ir-card ir-kpi"><b>{pctText(detail.base)}</b><span>{tr("base (criteria)", "الأساس (المعايير)")}</span></div>
              <div className="ir-card ir-kpi"><b>{detail.bonus > 0 ? `+${detail.bonus}` : detail.bonus}</b><span>{tr("bonus / penalty", "بونص / خصم")}</span></div>
              <div className="ir-card ir-kpi"><b>#{detail.rank ?? "—"}</b><span>{tr("rank", "الترتيب")}</span></div>
            </div>
            {detail.zeroTolerance && (
              <div className="ir-err">🚩 {tr(`${detail.criticalOpen} critical alert(s) open and not handled — the branch stays in the table but is flagged.`, `${detail.criticalOpen} تنبيه حرج مفتوح غير معالج — الفرع يبقى في الجدول لكنه معلَّم.`)}</div>
            )}

            <div className="ir-section">{tr("Per criterion", "تفصيل كل معيار")}</div>
            <div className="ir-detailGrid">
              {detail.parts.map((p) => {
                const c = detailCrit(p.key);
                const color = p.na ? "#94a3b8" : STATUS_COLOR[statusOf(p.score)];
                return (
                  <div key={p.key} className="ir-detailRow">
                    <div>{criterionName(c, isAr)} <span className="ir-weight">{p.weight}%</span></div>
                    <div className="ir-bar"><i style={{ width: `${p.na ? 0 : p.score}%`, background: color }} /></div>
                    <div>{p.na ? <span className="ir-na">N/A</span> : <b style={{ color }}>{pctText(p.score)}</b>}</div>
                  </div>
                );
              })}
            </div>
            {detail.parts.some((p) => p.na) && (
              <div className="ir-note">{tr("N/A criteria are left out: the rest are re-weighted, so a missing feed does not count as zero.", "المعايير N/A مستبعدة: الباقي يُعاد توزيعه، فغياب مصدر لا يُحسب صفراً.")}</div>
            )}

            <div className="ir-section">{tr("Bonus & penalties", "البونص والخصم")}</div>
            {detail.bonuses.length === 0 ? (
              <div className="ir-note">{tr("None applied this period.", "لا شيء في هذه الفترة.")}</div>
            ) : (
              <div className="ir-detailGrid">
                {detail.bonuses.map((b) => (
                  <div key={b.key} className="ir-detailRow">
                    <div>{isAr ? BONUS_META[b.key].labelAr : BONUS_META[b.key].labelEn}</div>
                    <div><small>×{b.count}</small></div>
                    <div><b style={{ color: b.kind === "bonus" ? "#059669" : "#dc2626" }}>{b.kind === "bonus" ? "+" : "−"}{b.points * b.count}</b></div>
                  </div>
                ))}
              </div>
            )}

            <div className="ir-section">{tr("Strengths & gaps", "نقاط القوة والفجوات")}</div>
            <div className="ir-note">
              ✅ {detail.parts.filter((p) => !p.na && p.score >= 90).map((p) => criterionName(detailCrit(p.key), isAr)).join(" · ") || "—"}
              <br />
              ⚠️ {detail.parts.filter((p) => !p.na && p.score < 75).sort((a, b) => a.score - b.score).slice(0, 3).map((p) => criterionName(detailCrit(p.key), isAr)).join(" · ") || "—"}
            </div>

            {cfg.criteria.some((c) => c.enabled && c.mode === "manual") && (
              <>
                <div className="ir-section">{tr("Manual grades (0–100)", "التقييم اليدوي (0–100)")}</div>
                <div className="ir-detailGrid">
                  {cfg.criteria.filter((c) => c.enabled && c.mode === "manual").map((c) => (
                    <div key={c.key} className="ir-detailRow">
                      <div>{criterionName(c, isAr)} {c.direction === "lower" && <small>({tr("problem level", "مستوى الخلل")})</small>}</div>
                      <input type="number" min={0} max={100} className="ir-input"
                        defaultValue={cfg.manualScores?.[c.key]?.[detail.code] ?? ""}
                        key={`${detail.code}-${c.key}`}
                        onBlur={(e) => {
                          const prev = cfg.manualScores?.[c.key]?.[detail.code] ?? "";
                          if (String(e.target.value) !== String(prev)) setManual(c.key, detail.code, e.target.value);
                        }} />
                      <div><small>{tr("saved on blur", "يُحفظ عند الخروج من الخانة")}</small></div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Criteria manager */}
      {mgr && (
        <div className="ir-overlay" onClick={() => setMgr(null)} role="dialog" aria-modal="true">
          <div className="ir-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="ir-sheetHead">
              <h2>⚙️ {tr("Criteria & weights", "المعايير والأوزان")}</h2>
              <button type="button" className="ir-x" onClick={() => setMgr(null)} aria-label="close"><FiX size={16} /></button>
            </div>

            <label className="ir-note" style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ir-ink)" }}>
              <button type="button" className={`ir-sw ${mgr.autoNormalize ? "on" : ""}`} onClick={() => setMgr((m) => ({ ...m, autoNormalize: !m.autoNormalize }))} aria-label="auto normalize" />
              {tr("Auto-normalize: changing a weight redistributes the difference over the unlocked criteria", "إعادة التوازن التلقائي: تغيير وزن يوزّع الفرق على المعايير غير المقفلة")}
            </label>

            {(() => {
              const t = totalOf(mgr.criteria);
              const ok = Math.abs(t - 100) < 0.05;
              return (
                <div className={`ir-totalBar ${ok ? "ok" : "bad"}`}>
                  <b>{tr("Total", "المجموع")}: {t}% {ok ? "✓" : ""}</b>
                  {!ok && <button type="button" className="ir-btn gold" onClick={() => applyDraft(balance(mgr.criteria))}>{tr("Auto-Balance", "موازنة تلقائية")}</button>}
                </div>
              );
            })()}
            {mgrMsg && <div className="ir-warn">{mgrMsg}</div>}

            {mgr.criteria.map((c) => (
              <div key={c.key} className="ir-row" style={{ opacity: c.enabled ? 1 : 0.55 }}>
                <div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input className="ir-input" style={{ flex: 1, minWidth: 0 }} value={c.nameEn || ""} placeholder="English"
                      onChange={(e) => setMgr((m) => ({ ...m, criteria: m.criteria.map((x) => (x.key === c.key ? { ...x, nameEn: e.target.value } : x)) }))} />
                    <input className="ir-input" style={{ flex: 1, minWidth: 0 }} value={c.nameAr || ""} placeholder="عربي"
                      onChange={(e) => setMgr((m) => ({ ...m, criteria: m.criteria.map((x) => (x.key === c.key ? { ...x, nameAr: e.target.value } : x)) }))} />
                  </div>
                  <small style={{ color: "var(--ir-sub)", fontWeight: 800 }}>
                    {c.mode === "manual" ? tr("manual grade", "تقييم يدوي") : c.source?.startsWith("alert:") ? tr("alert count", "عدد تنبيهات") : c.source?.startsWith("report:") ? tr("record count", "عدد السجلات") : tr("system data", "بيانات النظام")}
                    {c.direction === "lower" ? tr(" · lower is better", " · الأقل أفضل") : ""}
                    {c.builtin ? tr(" · built-in", " · أساسي") : ""}
                  </small>
                </div>
                <div>
                  <input type="range" className="ir-rng" min={0} max={100} step={0.5} value={c.weight} disabled={c.locked}
                    onChange={(e) => applyDraft(setWeight(mgr.criteria, c.key, e.target.value, mgr.autoNormalize))} />
                </div>
                <input type="number" className="ir-input" min={0} max={100} step={0.5} value={c.weight} disabled={c.locked}
                  onChange={(e) => applyDraft(setWeight(mgr.criteria, c.key, e.target.value, mgr.autoNormalize))} />
                <button type="button" className={`ir-lock ${c.locked ? "on" : ""}`} title={tr("Lock weight", "قفل الوزن")}
                  onClick={() => setMgr((m) => ({ ...m, criteria: setLocked(m.criteria, c.key, !c.locked) }))}>
                  {c.locked ? <FiLock size={14} /> : <FiUnlock size={14} />}
                </button>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <button type="button" className={`ir-sw ${c.enabled ? "on" : ""}`} aria-label="enable"
                    onClick={() => applyDraft(setEnabled(mgr.criteria, c.key, !c.enabled, mgr.autoNormalize))} />
                  {c.builtin ? null : (
                    <button type="button" className="ir-lock" title={tr("Delete", "حذف")}
                      onClick={() => applyDraft(removeCriterion(mgr.criteria, c.key, mgr.autoNormalize))}><FiTrash2 size={14} /></button>
                  )}
                </div>
              </div>
            ))}

            <div className="ir-section">{tr("Participating branches", "الفروع المشاركة في التقييم")}</div>
            <div className="ir-btns" style={{ marginBottom: 6 }}>
              <button type="button" className="ir-btn" onClick={() => setMgr((m) => ({
                ...m,
                branchStatus: Object.keys(m.branchStatus || {}).reduce((bs, code) => withParticipation(bs, code, { participating: true }), m.branchStatus || {}),
              }))}>
                {tr("Select all", "تحديد الكل")}
              </button>
              <button type="button" className="ir-btn" onClick={() => setMgr((m) => {
                let bs = m.branchStatus || {};
                for (const b of INSPECTION_BRANCHES) {
                  if (participationOf(bs, b.code).closed) bs = withParticipation(bs, b.code, { participating: false });
                }
                return { ...m, branchStatus: bs };
              })}>
                {tr("Unselect closed branches", "إلغاء تحديد الفروع المغلقة")}
              </button>
            </div>
            <div className="ir-note" style={{ marginTop: 0 }}>{tr("A closed branch stays out of the ranking until it is re-opened (un-tick “Closed”).", "الفرع المغلق يبقى خارج التقييم حتى تُلغِ علامة “مغلق”.")}</div>
            <div className="ir-tablewrap" style={{ maxHeight: 300, overflowY: "auto" }}>
              {INSPECTION_BRANCHES.map((b) => {
                const p = participationOf(mgr.branchStatus, b.code);
                const st = statusOfBranch(mgr.branchStatus, b.code);
                return (
                  <div key={b.code} className="ir-row" style={{ gridTemplateColumns: "minmax(0,1fr) auto auto auto", padding: "8px 12px" }}>
                    <div>{b.icon} {isAr ? b.labelAr : b.labelEn}</div>
                    <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, fontWeight: 800 }}>
                      <input type="checkbox" checked={p.participating} disabled={p.closed}
                        onChange={(e) => setMgr((m) => ({ ...m, branchStatus: withParticipation(m.branchStatus, b.code, { participating: e.target.checked }) }))} />
                      {tr("Participates", "يشارك")}
                    </label>
                    <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, fontWeight: 800 }}>
                      <input type="checkbox" checked={p.closed}
                        onChange={(e) => setMgr((m) => ({ ...m, branchStatus: withParticipation(m.branchStatus, b.code, { closed: e.target.checked }) }))} />
                      {tr("Closed", "مغلق")}
                    </label>
                    <span className="ir-pill" style={{
                      background: st === "active" ? "rgba(5,150,105,.14)" : st === "closed" ? "rgba(107,114,128,.18)" : "rgba(217,119,6,.14)",
                      color: st === "active" ? "#059669" : st === "closed" ? "#4b5563" : "#b45309",
                    }}>
                      {st === "active" ? tr("Active", "مشارك") : st === "closed" ? tr("Closed", "مغلق") : tr("Excluded", "مستبعد")}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="ir-section">{tr("Add a criterion", "إضافة معيار")}</div>
            <div className="ir-grid2">
              <label className="ir-field">{tr("Name (English)", "الاسم بالإنجليزي")}
                <input className="ir-input" value={newC.nameEn} onChange={(e) => setNewC((n) => ({ ...n, nameEn: e.target.value }))} /></label>
              <label className="ir-field">{tr("Name (Arabic)", "الاسم بالعربي")}
                <input className="ir-input" value={newC.nameAr} onChange={(e) => setNewC((n) => ({ ...n, nameAr: e.target.value }))} /></label>
              <label className="ir-field">{tr("Weight %", "الوزن %")}
                <input type="number" className="ir-input" min={0} max={100} value={newC.weight} onChange={(e) => setNewC((n) => ({ ...n, weight: e.target.value }))} /></label>
              <label className="ir-field">{tr("Type", "النوع")}
                <select className="ir-select" value={newC.kind} onChange={(e) => setNewC((n) => ({ ...n, kind: e.target.value }))}>
                  <option value="manual">{tr("Manual grade per branch (0–100)", "تقييم يدوي لكل فرع (0–100)")}</option>
                  <option value="alert">{tr("Auto · alert count", "تلقائي · عدد تنبيهات")}</option>
                  <option value="report">{tr("Auto · record count of a report type", "تلقائي · عدد سجلات نوع تقرير")}</option>
                </select></label>
              {newC.kind === "alert" && (
                <label className="ir-field">{tr("Alert rule", "قاعدة التنبيه")}
                  <select className="ir-select" value={newC.rule} onChange={(e) => setNewC((n) => ({ ...n, rule: e.target.value }))}>
                    {ALERT_RULES.map((r) => <option key={r.id} value={r.id}>{isAr ? r.ar : r.en}</option>)}
                  </select></label>
              )}
              {newC.kind === "report" && (
                <label className="ir-field">{tr("Report type", "نوع التقرير")}
                  <select className="ir-select" value={newC.report} onChange={(e) => setNewC((n) => ({ ...n, report: e.target.value }))}>
                    {REPORT_SOURCES.map((r) => <option key={r.id} value={r.id}>{isAr ? r.ar : r.en}</option>)}
                  </select></label>
              )}
              {newC.kind !== "alert" && (
                <label className="ir-field">{tr("Direction", "الاتجاه")}
                  <select className="ir-select" value={newC.direction} onChange={(e) => setNewC((n) => ({ ...n, direction: e.target.value }))}>
                    <option value="higher">{tr("Higher is better", "الأعلى أفضل")}</option>
                    <option value="lower">{tr("Lower is better", "الأقل أفضل")}</option>
                  </select></label>
              )}
            </div>
            {draftDup && <div className="ir-warn">⚠️ {tr("This source is already used by another criterion — it would count the same indicator twice.", "هذا المصدر مستخدم في معيار آخر — سيُحسب المؤشر نفسه مرتين.")}</div>}
            <div style={{ marginTop: 8 }}>
              <button type="button" className="ir-btn" onClick={doAdd}><FiPlus size={14} /> {tr("Add criterion", "إضافة معيار")}</button>
            </div>

            <div className="ir-section">{tr("Bonus & penalty rules", "قواعد البونص والخصم")}</div>
            {Object.keys(BONUS_META).map((key) => {
              const b = mgr.bonuses.find((x) => x.key === key) || { key, enabled: true, points: BONUS_META[key].points };
              const setB = (patch) => setMgr((m) => ({ ...m, bonuses: Object.keys(BONUS_META).map((k) => ({ ...(m.bonuses.find((x) => x.key === k) || { key: k, enabled: true, points: BONUS_META[k].points }), ...(k === key ? patch : {}) })) }));
              return (
                <div key={key} className="ir-row" style={{ gridTemplateColumns: "minmax(0,1fr) auto auto" }}>
                  <div>{isAr ? BONUS_META[key].labelAr : BONUS_META[key].labelEn} <small style={{ color: "var(--ir-sub)" }}>({BONUS_META[key].kind === "bonus" ? tr("bonus", "بونص") : tr("penalty", "خصم")})</small></div>
                  <input type="number" min={0} max={20} className="ir-input" value={b.points} onChange={(e) => setB({ points: Number(e.target.value) || 0 })} />
                  <button type="button" className={`ir-sw ${b.enabled ? "on" : ""}`} aria-label="enable bonus" onClick={() => setB({ enabled: !b.enabled })} />
                </div>
              );
            })}

            <div className="ir-section">{tr("Thresholds", "العتبات")}</div>
            <div className="ir-grid2">
              {[
                ["slaDays", tr("Finding SLA (days)", "مهلة الملاحظة (أيام)")],
                ["certGraceDays", tr("Certificate grace (days)", "فترة سماح الشهادة (أيام)")],
                ["fastCloseHours", tr("Fast-close window (hours)", "مهلة الإغلاق السريع (ساعة)")],
                ["alertPenalty", tr("Points per alert (alert criteria)", "نقاط لكل تنبيه (معايير التنبيهات)")],
              ].map(([k, label]) => (
                <label key={k} className="ir-field">{label}
                  <input type="number" min={0} className="ir-input" value={mgr.params[k]}
                    onChange={(e) => setMgr((m) => ({ ...m, params: { ...m.params, [k]: Number(e.target.value) || 0 } }))} /></label>
              ))}
            </div>

            <div className="ir-btns" style={{ justifyContent: "space-between", marginTop: 16 }}>
              <button type="button" className="ir-btn" onClick={() => { setMgr({ ...defaultConfig(), manualScores: mgr.manualScores, branchStatus: mgr.branchStatus }); setMgrMsg(tr("Defaults restored — press Save to keep them.", "تمت استعادة الافتراضي — اضغط حفظ لتثبيته.")); }}>
                <FiRotateCcw size={14} /> {tr("Reset defaults", "إعادة الضبط للوضع الافتراضي")}
              </button>
              <div className="ir-btns">
                <button type="button" className="ir-btn" onClick={() => setMgr(null)}>{tr("Cancel", "إلغاء")}</button>
                <button type="button" className="ir-btn primary" onClick={saveManager} disabled={Math.abs(totalOf(mgr.criteria) - 100) >= 0.05}>
                  {tr("Save to server", "حفظ على السيرفر")}
                </button>
              </div>
            </div>
            <div className="ir-note">{tr("Manual grades you typed are kept. Saving stores the criteria on the server for this company.", "التقييمات اليدوية المدخلة تبقى. الحفظ يخزّن المعايير على السيرفر لهذه الشركة.")}</div>
          </div>
        </div>
      )}
    </main>
  );
}
