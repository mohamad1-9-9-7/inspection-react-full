// src/pages/Destruction/DisposalLog/DisposalLogCompare.jsx
//
// مطابقة سجل إعدام أودو مع مرتجعات الفروع — day by day, product by product.
//
// Left  = the Odoo disposal file (type `odoo_disposal_log`, imported next door)
// Right = OUR three registers, each switchable on its own:
//           • branch returns      (`returns`)
//           • customer returns    (`returns_customers`)
//           • condemnation record (`destruction_record`)
//         keeping only the lines whose action means the product was
//         destroyed: Condemnation, Condemnation / Cooking, Disposed.
//         Odoo posts one voucher whichever door the product came back
//         through, so reading only one of the three leaves a gap that looks
//         like a discrepancy and is not one.
//
// The old comparison read our `destruction_record` register, which holds a
// handful of written-up condemnations — against a 900-line monthly file that
// made every single line look missing. The register that actually carries the
// destroyed stock is the daily returns report, so that is what this page
// reconciles, and it does it in the shape the question is asked in: one line
// per DAY per PRODUCT, with the difference spelled out on it.
//
// Nothing here writes to a report. The only write is the delete button, which
// removes an imported Odoo month.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import API_BASE from "../../../config/api";
import {
  ACTION_META,
  CUSTOMER_RETURNS_CHANGES_TYPE,
  CUSTOMER_RETURNS_TYPE,
  DAY_STATUS,
  DAY_STATUS_META,
  DESTRUCTION_TYPE,
  DISPOSAL_ACTIONS,
  RETURNS_CHANGES_TYPE,
  RETURNS_TYPE,
  SOURCES,
  SOURCE_META,
  TYPE,
  branchKeyOf,
  buildChangeIndex,
  buildDailyComparison,
  buildMonthlyComparison,
  flattenCustomerReturns,
  flattenDestructionRecords,
  flattenReturnsRecords,
  fmt3,
  formatDMY,
  getRecordId,
  getToday,
  formatDMY as fmtDMY,
  monthKeyOf,
  monthLabel,
  monthLabelAr,
  NO_BRANCH_LABEL,
  num,
  recordPeriod,
  resolveOdooBranch,
  safeArr,
  alignByReference,
} from "./disposalLogOptions";
import {
  DLX_CSS,
  DateTree,
  EmptyState,
  Field,
  Kpi,
  Pill,
  SearchInput,
  Segmented,
  Toggle,
  downloadSheets,
  useCopy,
  useLocalPref,
} from "./disposalLogKit";
import {
  CORRECTION_REASONS,
  DEFAULT_SETTINGS,
  EXCLUDE_REASONS,
  HISTORY_LABELS,
  REVIEW_REASONS,
  activeExcludeSet,
  appendHistory,
  branchOpenItems,
  buildSnapshot,
  carriedItems,
  describeMark,
  exclusionApplies,
  historyOfPeriod,
  normalizeSettings,
  reasonBreakdown,
  reasonLabel,
  sameExclusion,
  settingsDiff,
  settingsSummary,
  snapshotDrift,
} from "./disposalAudit";
import { AuditView, BranchLetter, ReasonModal, useTr } from "./auditUi";
import { isItemAllowed } from "../../../utils/sectionItems";
import MonthlyReconciliation from "./MonthlyReconciliation";
import ProductStory from "./ProductStory";
import DayCompareModal from "./DayCompareModal";
import CommentThread, { CorrectedMark, commentCount, commentsAsText } from "./CommentThread";

/* ============================================================
   server
   ============================================================ */
async function fetchLogs() {
  const res = await fetch(`${API_BASE}/api/reports?type=${encodeURIComponent(TYPE)}&limit=5000`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Could not load the imported logs (${res.status})`);
  const json = await res.json().catch(() => []);
  return Array.isArray(json) ? json : json?.data ?? json?.items ?? [];
}

/* The window a month has to be read over.
   A line reported before the month can be condemned inside it, so the read
   starts `LOOKBACK_DAYS` earlier; anything whose disposal date lands outside
   the month is dropped by the flatteners. */
const LOOKBACK_DAYS = 60;

function monthWindow(period) {
  const m = String(period || "").match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  const last = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
  const start = new Date(`${period}-01T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - LOOKBACK_DAYS);
  return { from: start.toISOString().slice(0, 10), to: `${period}-${String(last).padStart(2, "0")}` };
}

/** One request per register per window — the server honours from/to. */
async function fetchTypeMonth(type, period) {
  const w = monthWindow(period);
  if (!w) return [];
  const { from, to } = w;
  const res = await fetch(
    `${API_BASE}/api/reports?type=${encodeURIComponent(type)}&from=${from}&to=${to}&limit=5000`,
    { cache: "no-store", headers: { Accept: "application/json" } }
  );
  if (!res.ok) throw new Error(`Could not load ${type} (${res.status})`);
  const json = await res.json().catch(() => []);
  return Array.isArray(json) ? json : json?.data ?? json?.items ?? [];
}

/* The condemnation register is a handful of records and dates itself by the
   destruction date inside the header, which the from/to filter does not see —
   so it is read whole and filtered in `flattenDestructionRecords`. */
async function fetchAllOfType(type) {
  const res = await fetch(`${API_BASE}/api/reports?type=${encodeURIComponent(type)}&limit=5000`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Could not load ${type} (${res.status})`);
  const json = await res.json().catch(() => []);
  return Array.isArray(json) ? json : json?.data ?? json?.items ?? [];
}

/* Products the comparison must ignore, kept on the server so the whole team
   sees the same exclusions. One row: type + payload.reportDate = "config". */
const EXCLUDE_TYPE = "disposal_compare_config";
const EXCLUDE_KEY = "config";

/* One config row holds both the exclusion list and the review notes, so a
   single read arms the page and a single write saves either. */
async function loadCompareConfig() {
  const res = await fetch(`${API_BASE}/api/reports?type=${EXCLUDE_TYPE}&limit=50`, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  /* Throw rather than return empty: a save built on a failed read would
     wipe everyone's exclusions, notes and comments. */
  if (!res.ok) throw new Error(`Could not read the comparison settings (${res.status})`);
  const json = await res.json().catch(() => []);
  const rows = Array.isArray(json) ? json : json?.data ?? json?.items ?? [];
  const rec = rows.find((r) => String(r?.payload?.reportDate || "") === EXCLUDE_KEY) || rows[0];
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  return {
    excluded: Array.isArray(rec?.payload?.excluded) ? rec.payload.excluded : [],
    reviewed: obj(rec?.payload?.reviewed),
    comments: obj(rec?.payload?.comments),
    corrected: obj(rec?.payload?.corrected),
    /* Audit layer — shared rules, append-only trail, approved months. */
    settings: normalizeSettings(rec?.payload?.settings),
    settingsMeta: obj(rec?.payload?.settingsMeta),
    history: Array.isArray(rec?.payload?.history) ? rec.payload.history : [],
    closures: obj(rec?.payload?.closures),
  };
}

async function saveCompareConfig({ excluded, reviewed, comments, corrected, settings, settingsMeta, history, closures }) {
  const res = await fetch(`${API_BASE}/api/reports`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      reporter: "disposal-compare",
      type: EXCLUDE_TYPE,
      payload: {
        reportDate: EXCLUDE_KEY, excluded, reviewed, comments, corrected,
        settings, settingsMeta, history, closures, savedAt: Date.now(),
      },
    }),
  });
  if (!res.ok) throw new Error(`Could not save (${res.status})`);
}

function currentUserName() {
  try {
    const u = JSON.parse(localStorage.getItem("currentUser") || "{}");
    return u.displayName || u.username || "";
  } catch {
    return "";
  }
}

async function deleteLog(id) {
  const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Delete failed (${res.status})`);
}


/* ============================================================
   The month at a glance
   ============================================================
   29 pairs of bars, one per day: what Odoo destroyed against what our
   registers hold. It is here because the table can only ever show one day,
   and the shape of a month — the spike nobody filed, the week that matches
   perfectly — is the first thing anyone asks about. Clicking a day opens it.
   ============================================================ */
function DailyChart({ days, selected, onPick, tr = (en) => en }) {
  const rows = safeArr(days);
  if (!rows.length) return null;

  const W = Math.max(560, rows.length * 34);
  const H = 132;
  const PAD_B = 20;
  const max = Math.max(
    1,
    ...rows.map((d) => Math.max(...d.byFam.map((f) => Math.max(f.odoo, f.mine)), 0))
  );
  const bw = (W - 12) / rows.length;

  return (
    <div className="dlx-chartWrap">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img"
        aria-label="Odoo against our registers, day by day">
        <line x1="0" y1={H - PAD_B} x2={W} y2={H - PAD_B} stroke="#e2e8f0" strokeWidth="1" />
        {rows.map((d, i) => {
          const odoo = d.byFam.reduce((s, f) => s + f.odoo, 0);
          const mine = d.byFam.reduce((s, f) => s + f.mine, 0);
          const hO = Math.max(1, ((H - PAD_B - 8) * odoo) / max);
          const hM = Math.max(1, ((H - PAD_B - 8) * mine) / max);
          const x = 6 + i * bw;
          const on = selected === d.date;
          return (
            <g key={d.date} onClick={() => onPick?.(d.date)} style={{ cursor: "pointer" }}>
              <title>{`${d.date} — Odoo ${fmt3(odoo)} · ours ${fmt3(mine)} · ${d.issues} issue(s)`}</title>
              {on && <rect x={x - 2} y="0" width={bw} height={H - PAD_B} fill="#ecfeff" />}
              <rect x={x + 1} y={H - PAD_B - hO} width={bw / 2 - 3} height={hO}
                fill={d.issues ? "#f59e0b" : "#94a3b8"} rx="2" />
              <rect x={x + bw / 2} y={H - PAD_B - hM} width={bw / 2 - 3} height={hM}
                fill="#0d9488" rx="2" />
              <text x={x + bw / 2 - 1} y={H - 6} textAnchor="middle" fontSize="9" fill="#64748b" fontWeight="700">
                {d.date.slice(8)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="dlx-legend">
        <Pill tone="slate">▮ Odoo</Pill>
        <Pill tone="teal">▮ {tr("Our registers", "سجلاتنا")}</Pill>
        <Pill tone="amber">▮ {tr("Odoo, day has issues", "أودو، يوم فيه فروقات")}</Pill>
      </div>
    </div>
  );
}

const STATUS_TONE = {
  [DAY_STATUS.MATCH]: "green",
  [DAY_STATUS.QTY_DIFF]: "amber",
  [DAY_STATUS.ODOO_ONLY]: "red",
  [DAY_STATUS.RETURNS_ONLY]: "blue",
};

const signed = (n) => `${n > 0 ? "+" : ""}${fmt3(n)}`;

/* ============================================================
   component
   ============================================================ */
export default function DisposalLogCompare() {
  const navigate = useNavigate();
  const location = useLocation();

  /* Rows handed over by the import page ("compare before saving"). */
  const handoff = location.state?.rows && Array.isArray(location.state.rows) ? location.state.rows : null;
  const [useHandoff, setUseHandoff] = useState(!!handoff);

  const [logs, setLogs] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [returns, setReturns] = useState([]);
  const [customerReturns, setCustomerReturns] = useState([]);
  const [condemnations, setCondemnations] = useState([]);
  const [changeLogs, setChangeLogs] = useState({ branch: [], customer: [] });
  const [excluded, setExcluded] = useState([]);
  const [reviewed, setReviewed] = useState({});
  /* Comment threads: key → [{ id, text, by, at }]. Kept in the same config
     row; `commentsRef` lets an exclusion/review save carry them unchanged. */
  const [comments, setComments] = useState({});
  const commentsRef = useRef({});
  /* Lines marked "was different, now corrected": key → { note, by, at, was }. */
  const [corrected, setCorrected] = useState({});
  const correctedRef = useRef({});
  /* Nothing is written until the config was actually read — a save built on
     a failed read would erase the team's exclusions, notes and comments. */
  const configReady = useRef(false);
  const [showExcluded, setShowExcluded] = useState(false);
  const [unreviewedOnly, setUnreviewedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingReturns, setLoadingReturns] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [confirm, setConfirm] = useState(null);
  /* The reason dialog in use: { kind, …context } — see openAsk(). */
  const [ask, setAsk] = useState(null);
  const [letter, setLetter] = useState(null);
  const { lang, isAr, tr } = useTr();

  /* ── audit layer, kept in the same config row ── */
  const [history, setHistory] = useState([]);
  const [closures, setClosures] = useState({});
  const [settingsMeta, setSettingsMeta] = useState({});
  const canApprove = isItemAllowed("returns", "disposalLog.approve");

  /* ── the comparison RULES: one shared set on the server ──
     They used to live in each browser, so two people reading the same month
     could get two different match rates. Now every change is saved for the
     whole team (debounced) and written to the audit trail. */
  const [rules, setRules] = useState(DEFAULT_SETTINGS);
  const savedRules = useRef(DEFAULT_SETTINGS);
  const [rulesOpen, setRulesOpen] = useLocalPref("disposalLog.cmp.rulesOpen", false);
  const [sourceFilter, setSourceFilter] = useState("all");
  const [treeHidden, setTreeHidden] = useLocalPref("disposalLog.cmp.treeHidden", false);
  /* The whole month first: does it add up per product / per branch? The
     day-by-day table is where a difference found there gets explained. */
  const [view, setViewRaw] = useLocalPref("disposalLog.cmp.view3", "month"); // month | days | audit | findings
  const setView = setViewRaw;
  const [scope, setScope] = useState("day"); // day | week | all
  const [dayDiffOnly, setDayDiffOnly] = useLocalPref("disposalLog.cmp.dayDiffOnly", false);
  const [minGap, setMinGap] = useLocalPref("disposalLog.cmp.minGap", 0);
  const [daySort, setDaySort] = useLocalPref("disposalLog.cmp.daySort", "status");
  const [statusFilter, setStatusFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [expanded, setExpanded] = useState({});
  const [copied, copy] = useCopy();

  /* Links from the returns page: ?branch=POS 10&period=2026-09 */
  const urlParams = useMemo(() => {
    try {
      const p = new URLSearchParams(location.search);
      return { branch: p.get("branch") || "", period: p.get("period") || "" };
    } catch {
      return { branch: "", period: "" };
    }
  }, [location.search]);
  const [branchFocus, setBranchFocus] = useState(urlParams.branch);
  const wantedPeriod = useRef(urlParams.period);

  /* ── load the imported logs ── */
  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await fetchLogs();
      const sorted = safeArr(list).sort((a, b) =>
        String(recordPeriod(b)).localeCompare(String(recordPeriod(a)))
      );
      setLogs(sorted);
      /* ?period=YYYY-MM (from the returns page) picks that month's import. */
      const wanted = sorted.find((r) => recordPeriod(r) === wantedPeriod.current);
      setSelectedId((prev) => prev || getRecordId(wanted || sorted[0]) || "");
    } catch (e) {
      setError(e?.message || "Could not load the imported logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    loadCompareConfig()
      .then((cfg) => {
        setExcluded(cfg.excluded);
        setReviewed(cfg.reviewed);
        setComments(cfg.comments);
        commentsRef.current = cfg.comments;
        setCorrected(cfg.corrected);
        correctedRef.current = cfg.corrected;
        setHistory(cfg.history);
        setClosures(cfg.closures);
        setSettingsMeta(cfg.settingsMeta);
        setRules(cfg.settings);
        savedRules.current = cfg.settings;
        configReady.current = true;
      })
      .catch((e) => {
        setExcluded([]);
        setReviewed({});
        setComments({});
        setError(e?.message || "Could not read the comparison settings — nothing can be saved until the page is reloaded.");
      });
  }, []);

  const selectedLog = useMemo(
    () => logs.find((r) => String(getRecordId(r)) === String(selectedId)) || null,
    [logs, selectedId]
  );

  const odooRows = useMemo(() => {
    const rows = useHandoff && handoff ? handoff : safeArr(selectedLog?.payload?.rows);
    /* A file imported before a branch mapping existed keeps the raw Odoo
       name ("Mushrif Park Food truck 1"); resolve it again — but never over a
       branch someone picked by hand at import. */
    return rows.map((r) => {
      if (!r?.locationRaw || (r.branch !== r.locationRaw && r.branch !== r.locName)) return r;
      const b = resolveOdooBranch(r.locationRaw);
      return b && b !== r.branch ? { ...r, branch: b } : r;
    });
  }, [useHandoff, handoff, selectedLog]);

  /* The month under comparison — from the handoff, the saved record, or the
     rows themselves, in that order. */
  const period = useMemo(() => {
    if (useHandoff && handoff) {
      return location.state?.period || monthKeyOf(handoff.find((r) => r.date)?.date || "");
    }
    return recordPeriod(selectedLog) || monthKeyOf(odooRows.find((r) => r.date)?.date || "");
  }, [useHandoff, handoff, location.state, selectedLog, odooRows]);

  /* ── month approval ──
     An approved month is frozen: it is read with the rules it was approved
     under (so its figures reproduce even after the shared rules change), the
     page goes read-only for it, and any later change in the DATA is flagged
     against the snapshot taken at approval. */
  const closure = closures[period] || null;
  const locked = !useHandoff && closure?.status === "approved";
  const effRules = locked && closure?.snapshot?.settings ? normalizeSettings(closure.snapshot.settings) : rules;
  const { dayWindow, splitByBranch, tolerance, unitMode, useChangeDates, tolPct, actions, sources, maxChangeLag, matchByRef } = effRules;

  /* ── load that month from all three of our registers ── */
  useEffect(() => {
    let alive = true;
    if (!period) {
      setReturns([]);
      setCustomerReturns([]);
      setCondemnations([]);
      return undefined;
    }
    setLoadingReturns(true);
    Promise.all([
      fetchTypeMonth(RETURNS_TYPE, period),
      fetchTypeMonth(CUSTOMER_RETURNS_TYPE, period),
      fetchAllOfType(DESTRUCTION_TYPE),
      fetchTypeMonth(RETURNS_CHANGES_TYPE, period),
      fetchTypeMonth(CUSTOMER_RETURNS_CHANGES_TYPE, period),
    ])
      .then(([a, b, c, d, e]) => {
        if (!alive) return;
        setReturns(safeArr(a));
        setCustomerReturns(safeArr(b));
        setCondemnations(safeArr(c));
        setChangeLogs({ branch: safeArr(d), customer: safeArr(e) });
      })
      .catch((e) => {
        if (alive) setError(e?.message || "Could not load our own registers.");
      })
      .finally(() => {
        if (alive) setLoadingReturns(false);
      });
    return () => {
      alive = false;
    };
  }, [period]);

  /* Each register flattened on its own, so a source can be switched off
     without re-reading anything. */
  const changeIndex = useMemo(
    () => ({
      branch: buildChangeIndex(changeLogs.branch),
      customer: buildChangeIndex(changeLogs.customer),
    }),
    [changeLogs]
  );

  const bySource = useMemo(
    () => ({
      branch: flattenReturnsRecords(returns, {
        period, actions, changeIndex: changeIndex.branch, useChangeDates, maxChangeLag,
      }),
      customer: flattenCustomerReturns(customerReturns, {
        period, actions, changeIndex: changeIndex.customer, useChangeDates, maxChangeLag,
      }),
      condemnation: flattenDestructionRecords(condemnations, { period }),
    }),
    [returns, customerReturns, condemnations, period, actions, changeIndex, useChangeDates, maxChangeLag]
  );

  /* Lines that name an Odoo voucher no. (remarks / transfer no.) sit on that
     voucher's day, see alignByReference. The pairing reads the whole loaded
     window (the month + 60 days before it), so a return written late last
     month for a voucher posted this month is pulled in; only then is the
     month cut. */
  const refAlign = useMemo(() => {
    const picked = SOURCES.filter((k) => sources.includes(k));
    const inMonth = picked.flatMap((k) => bySource[k] || []);
    const none = { wrongProduct: [], branchClash: [], notFound: [] };
    if (!matchByRef || !period) return { rows: inMonth, paired: 0, moved: 0, branchFilled: 0, pulledIn: 0, issues: none };
    const wide = {
      branch: () => flattenReturnsRecords(returns, { actions, changeIndex: changeIndex.branch, useChangeDates, maxChangeLag }),
      customer: () => flattenCustomerReturns(customerReturns, { actions, changeIndex: changeIndex.customer, useChangeDates, maxChangeLag }),
      condemnation: () => flattenDestructionRecords(condemnations, {}),
    };
    const all = picked.flatMap((k) => wide[k]());
    const res = alignByReference(odooRows, all);
    const keep = (r) => monthKeyOf(r.date) === period;
    const rows = res.rows.filter(keep);
    const inPeriod = (it) => keep(it.line);
    return {
      ...res,
      rows,
      pulledIn: rows.filter((r) => r.refFromDate && monthKeyOf(r.refFromDate) !== period).length,
      paired: rows.filter((r) => r.refMatch).length,
      moved: rows.filter((r) => r.refFromDate).length,
      branchFilled: rows.filter((r) => r.refBranchFilled).length,
      issues: {
        wrongProduct: res.issues.wrongProduct.filter(inPeriod),
        branchClash: res.issues.branchClash.filter(inPeriod),
        notFound: res.issues.notFound.filter(inPeriod),
      },
    };
  }, [bySource, sources, matchByRef, odooRows, period, returns, customerReturns, condemnations, actions, changeIndex, useChangeDates, maxChangeLag]);
  const mineRows = refAlign.rows;

  /* ── branch focus — مطابقة الفرع ──
     Reconcile ONE branch: its lines in the Odoo file against its own
     returns. Every view (month, days, products, findings, export) then reads
     that branch only. Customer returns carry no branch, so they drop out
     while a branch is focused. `?branch=POS 10` arrives from the returns page. */
  const branchChoices = useMemo(() => {
    const m = new Map();
    for (const r of [...odooRows, ...mineRows]) {
      const k = branchKeyOf(r.branch);
      if (k && !m.has(k)) m.set(k, r.branch);
    }
    return Array.from(m, ([key, label]) => ({ key, label })).sort((a, b) =>
      String(a.label).localeCompare(String(b.label), undefined, { numeric: true })
    );
  }, [odooRows, mineRows]);

  const focusKey = branchKeyOf(branchFocus);
  const odooFocus = useMemo(
    () => (focusKey ? odooRows.filter((r) => branchKeyOf(r.branch) === focusKey) : odooRows),
    [odooRows, focusKey]
  );
  const mineFocus = useMemo(
    () => (focusKey ? mineRows.filter((r) => branchKeyOf(r.branch) === focusKey) : mineRows),
    [mineRows, focusKey]
  );
  const focusLabel = focusKey ? branchChoices.find((b) => b.key === focusKey)?.label || branchFocus : "";

  /* Exclusions are scoped: this month only, or every month. */
  const frozenExcluded = locked && Array.isArray(closure?.snapshot?.excluded) ? closure.snapshot.excluded : null;
  const excludeKeys = useMemo(() => activeExcludeSet(frozenExcluded || excluded, period), [frozenExcluded, excluded, period]);
  const activeExclusions = useMemo(() => (frozenExcluded || excluded).filter((e) => exclusionApplies(e, period)), [frozenExcluded, excluded, period]);

  const cmp = useMemo(
    () => buildDailyComparison(odooFocus, mineFocus, {
      dayWindow, splitByBranch, tolerance, unitMode, exclude: excludeKeys,
    }),
    [odooFocus, mineFocus, dayWindow, splitByBranch, tolerance, unitMode, excludeKeys]
  );

  /* Arrow keys walk the tree and "/" jumps to the search box — a month is
     29 days and reaching for the mouse for each one is the slow way. */
  useEffect(() => {
    const onKey = (e) => {
      const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
      if (e.key === "/" && !typing) {
        e.preventDefault();
        document.querySelector(".dlx-search input")?.focus();
        return;
      }
      if (typing || view !== "days" || scope === "all") return;
      /* "n" jumps to the next day that still has a difference. */
      if (e.key === "n" || e.key === "N") {
        const next = cmp.days.find((d) => d.issues > 0 && d.date > selectedDate) || cmp.days.find((d) => d.issues > 0);
        if (next) {
          e.preventDefault();
          setSelectedDate(next.date);
        }
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const list = cmp.days.map((d) => d.date);
      const i = list.indexOf(selectedDate);
      if (i < 0) return;
      const next = list[e.key === "ArrowDown" ? Math.min(list.length - 1, i + 1) : Math.max(0, i - 1)];
      if (next) {
        e.preventDefault();
        setSelectedDate(next);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cmp.days, selectedDate, view, scope]);

  /* ── every write: read the latest server copy → change it → save ──
     Exclusions, reviews, corrections, comments, rules, approvals: all go
     through here, so two people working at once never erase each other and
     nothing is saved on top of a failed read. */
  const [saving, setSaving] = useState(false);
  const changeConfig = useCallback(async (mutate, failMsg = "Could not save.") => {
    if (!configReady.current) {
      setError("The comparison settings could not be read, so nothing was saved. Reload the page and try again.");
      return false;
    }
    setSaving(true);
    try {
      const fresh = await loadCompareConfig();
      const next = mutate(fresh);
      if (!next) return false;
      await saveCompareConfig(next);
      commentsRef.current = next.comments;
      correctedRef.current = next.corrected;
      setComments(next.comments);
      setCorrected(next.corrected);
      setExcluded(next.excluded);
      setReviewed(next.reviewed);
      setHistory(next.history);
      setClosures(next.closures);
      setSettingsMeta(next.settingsMeta);
      return true;
    } catch (e) {
      setError(e?.message || failMsg);
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  /* One audit-trail event. */
  const ev = useCallback(
    (action, extra = {}) => ({ action, by: currentUserName(), at: new Date().toISOString(), period, ...extra }),
    [period]
  );

  /* An approved month is read-only (comments stay open for discussion). */
  const guard = () => {
    if (!locked) return false;
    setMsg(tr(
      `${monthLabel(period)} is approved — reopen it (with a reason) to change anything.`,
      `شهر ${monthLabelAr(period)} معتمد — أعد فتحه بسبب لتعديل أي شيء.`
    ));
    return true;
  };

  /* ── rules: saved for everyone, 0.9 s after the last change ── */
  const setRule = (k, v) => {
    if (guard()) return;
    setRules((r) => ({ ...r, [k]: v }));
  };
  useEffect(() => {
    if (!configReady.current) return undefined;
    const diff = settingsDiff(savedRules.current, rules);
    if (!diff) return undefined;
    const t = setTimeout(() => {
      const snap = rules;
      changeConfig((fresh) => ({
        ...fresh,
        settings: snap,
        settingsMeta: { by: currentUserName(), at: new Date().toISOString() },
        history: appendHistory(fresh.history, ev("settings", { label: settingsDiff(fresh.settings, snap) || diff })),
      }), "Could not save the comparison rules.").then((ok) => {
        if (ok) savedRules.current = snap;
      });
    }, 900);
    return () => clearTimeout(t);
  }, [rules, changeConfig, ev]);

  const changeComments = useCallback(
    (key, mutate) =>
      changeConfig((fresh) => {
        const list = Array.isArray(fresh.comments[key]) ? fresh.comments[key] : [];
        const nextList = mutate(list);
        const comments = { ...fresh.comments };
        if (nextList.length) comments[key] = nextList;
        else delete comments[key];
        return { ...fresh, comments };
      }, "Could not save the comment."),
    [changeConfig]
  );

  /* Comment keys: a product's month, and one day line. */
  const dayCommentKey = (r) => `D|${r.date}|${r.codeKey}|${r.fam}`;

  const addComment = useCallback(
    (key, text, meta = {}) =>
      changeComments(key, (list) => [
        ...list,
        {
          id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
          text: String(text || "").trim(),
          by: currentUserName(),
          at: new Date().toISOString(),
          ...meta,
        },
      ]),
    [changeComments]
  );
  const deleteComment = useCallback(
    (key, id) => changeComments(key, (list) => list.filter((c) => c.id !== id)),
    [changeComments]
  );

  /* ── reviewed / corrected / excluded — each one with a reason ──
     reviewed  = the difference is ACCEPTED (we know why it differs);
     corrected = the data was FIXED at the source (Odoo or the return);
     excluded  = the product is never reconciled (this month or every month).
     Every set AND every unset asks why, and lands in the audit trail. */
  const reviewKeyOf = (r) => `${r.date}|${r.codeKey}|${r.fam}`;
  const toggleReviewedKey = (k, label) => {
    if (guard()) return;
    if (reviewed[k]) setAsk({ kind: "unreview", key: k, label });
    else setAsk({ kind: "review", keys: [k], labels: [label] });
  };
  const toggleReviewed = (r) => toggleReviewedKey(reviewKeyOf(r), `${r.code || r.product} on ${formatDMY(r.date)}`);

  const toggleCorrected = (key, commentKey, label, snapshot) => {
    if (guard()) return;
    if (corrected[key]) setAsk({ kind: "uncorrect", key, label });
    else setAsk({ kind: "correct", key, commentKey, label, snapshot });
  };

  /* The ✔ / 🔧 button that sets or clears the corrected mark. */
  const correctBtn = (key, label, row) => (
    <button
      className={corrected[key] ? "dlx-undo" : "dlx-iconBtn"}
      disabled={locked}
      title={
        corrected[key]
          ? `${tr("Corrected", "تم التصحيح")}${corrected[key].by ? ` — ${corrected[key].by}` : ""}${describeMark(corrected[key], lang) ? `: ${describeMark(corrected[key], lang)}` : ""}`
          : tr("Mark as corrected (it differed and has been put right)", "تعليم كمصحَّح (كان مختلفاً وتم تصحيحه)")
      }
      onClick={() =>
        toggleCorrected(key, key, label, { odoo: num(row.odooQty), mine: num(row.mineQty), diff: num(row.diff) })
      }
    >
      {corrected[key] ? "✔" : "🔧"}
    </button>
  );

  const excludeProduct = (row) => {
    if (guard()) return;
    const code = String(row?.code || "").trim();
    const product = String(row?.product || "").trim();
    if (!code && !product) return;
    setAsk({ kind: "exclude", code, product, label: `${code ? `${code} · ` : ""}${product}` });
  };
  const unexcludeProduct = (entry) => {
    if (guard()) return;
    setAsk({ kind: "unexclude", entry, label: `${entry.code ? `${entry.code} · ` : ""}${entry.product || ""}` });
  };

  /* What every dialog writes. */
  const submitAsk = async ({ reason, note, scope }) => {
    const a = ask;
    setAsk(null);
    if (!a) return;
    const by = currentUserName();
    const at = new Date().toISOString();
    const mark = { reason, note, by, at };
    const ok = await changeConfig((fresh) => {
      const h = (action, extra) => appendHistory(fresh.history, ev(action, { reason, note, ...extra }));
      switch (a.kind) {
        case "review": {
          const reviewedNext = { ...fresh.reviewed };
          a.keys.forEach((k) => { reviewedNext[k] = mark; });
          const label = a.keys.length === 1 ? a.labels[0] : `${a.keys.length} lines — ${a.labels.slice(0, 4).join(", ")}${a.keys.length > 4 ? "…" : ""}`;
          return { ...fresh, reviewed: reviewedNext, history: h("review", { key: a.keys[0], label, count: a.keys.length }) };
        }
        case "unreview": {
          const reviewedNext = { ...fresh.reviewed };
          const was = reviewedNext[a.key];
          delete reviewedNext[a.key];
          return { ...fresh, reviewed: reviewedNext, history: h("unreview", { key: a.key, label: `${a.label}${was ? ` (was: ${describeMark(was)})` : ""}` }) };
        }
        case "correct": {
          const list = Array.isArray(fresh.comments[a.commentKey]) ? fresh.comments[a.commentKey] : [];
          const was = a.snapshot ? `${a.snapshot.diff > 0 ? "+" : ""}${fmt3(a.snapshot.diff)}` : "different";
          return {
            ...fresh,
            corrected: { ...fresh.corrected, [a.key]: { ...mark, was: a.snapshot } },
            comments: {
              ...fresh.comments,
              [a.commentKey]: [
                ...list,
                { id: `${Date.now().toString(36)}c`, text: `✔ Marked corrected (was ${was}): ${describeMark(mark)}`, by, at },
              ],
            },
            history: h("correct", { key: a.key, label: `${a.label} (was ${was})` }),
          };
        }
        case "uncorrect": {
          const next = { ...fresh.corrected };
          delete next[a.key];
          return { ...fresh, corrected: next, history: h("uncorrect", { key: a.key, label: a.label }) };
        }
        case "exclude": {
          const entry = { code: a.code, product: a.product, at, by, reason, note, scope, period: scope === "month" ? period : "" };
          if (fresh.excluded.some((e) => sameExclusion(e, entry))) return null;
          return {
            ...fresh,
            excluded: [...fresh.excluded, entry],
            history: h("exclude", { label: `${a.label} — ${scope === "month" ? monthLabel(period) : "every month"}` }),
          };
        }
        case "unexclude":
          return {
            ...fresh,
            excluded: fresh.excluded.filter((e) => !sameExclusion(e, a.entry)),
            history: h("unexclude", { label: a.label }),
          };
        case "approve": {
          if (fresh.closures?.[period]?.status === "approved") return null;
          return {
            ...fresh,
            closures: { ...fresh.closures, [period]: { status: "approved", by, at, note, snapshot: a.snapshot } },
            history: h("approve", { label: `${monthLabel(period)} — month ${a.snapshot.monthMatchRate}% · ${a.snapshot.open} open` }),
          };
        }
        case "reopen": {
          const prev = fresh.closures?.[period];
          return {
            ...fresh,
            closures: {
              ...fresh.closures,
              [period]: { status: "open", reopenedBy: by, reopenedAt: at, reason, note, previous: prev ? { by: prev.by, at: prev.at, note: prev.note, snapshot: prev.snapshot } : null },
            },
            history: h("reopen", { label: monthLabel(period) }),
          };
        }
        case "resolve": {
          return {
            ...fresh,
            reviewed: { ...fresh.reviewed, [a.item.key]: { ...mark, carried: true } },
            history: appendHistory(fresh.history, ev("resolve", { reason, note, key: a.item.key, period: a.item.period, label: `${a.item.code || a.item.product} on ${formatDMY(a.item.date)} (from ${monthLabel(a.item.period)})` })),
          };
        }
        default:
          return null;
      }
    });
    if (ok && a.kind === "approve") setMsg(tr(`${monthLabel(period)} approved and frozen.`, `تم اعتماد شهر ${monthLabelAr(period)} وتجميده.`));
  };

  const dayIndex = useMemo(() => new Map(cmp.days.map((d) => [d.date, d])), [cmp.days]);

  useEffect(() => {
    if (!cmp.days.length) {
      setSelectedDate("");
      return;
    }
    setSelectedDate((prev) => (prev && dayIndex.has(prev) ? prev : cmp.days[0].date));
  }, [cmp.days, dayIndex]);

  const branchOptions = useMemo(
    () => Array.from(new Set(cmp.rows.flatMap((r) => r.branches))).filter(Boolean).sort(),
    [cmp.rows]
  );

  /* Same rows, read over the whole month. Day lags cannot create a gap here. */
  const month = useMemo(
    () => buildMonthlyComparison(odooFocus, mineFocus, { tolerance, tolPct, unitMode, exclude: excludeKeys }),
    [odooFocus, mineFocus, tolerance, tolPct, unitMode, excludeKeys]
  );

  /* A month line opens straight into its days. */
  const openDays = ({ query: q = "", branch = "" } = {}) => {
    setView("days");
    setScope("all");
    setStatusFilter("all");
    setUnreviewedOnly(false);
    setQuery(q);
    if (branch === NO_BRANCH_LABEL) {
      setBranchFilter("all");
      setSourceFilter("customer");
    } else {
      setBranchFilter(branch && branchOptions.includes(branch) ? branch : "all");
      setSourceFilter("all");
    }
  };

  /* The week (Mon–Sun) around the picked day, for the "This week" scope. */
  const weekRange = useMemo(() => {
    if (!selectedDate) return null;
    const d = new Date(`${selectedDate}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return null;
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const from = d.toISOString().slice(0, 10);
    d.setUTCDate(d.getUTCDate() + 6);
    return { from, to: d.toISOString().slice(0, 10) };
  }, [selectedDate]);

  /* Everything the scope (day / week / month) and the side filters let
     through — before the status filter, so the status chips can count it. */
  const scopedRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cmp.rows.filter((r) => {
      if (scope === "day" && selectedDate && r.date !== selectedDate) return false;
      if (scope === "week" && weekRange && (r.date < weekRange.from || r.date > weekRange.to)) return false;
      if (branchFilter !== "all" && !r.branches.includes(branchFilter)) return false;
      if (sourceFilter !== "all" && !r.sources.includes(sourceFilter)) return false;
      if (!q) return true;
      /* Odoo voucher references and our transfer numbers are searchable too. */
      const refs = r.odooLines.map((l) => l.ref).concat(r.mineLines.map((l) => l.transferNo)).filter(Boolean).join(" ");
      return `${r.code} ${r.product} ${r.branches.join(" ")} ${r.customers.join(" ")} ${r.category} ${refs}`
        .toLowerCase()
        .includes(q);
    });
  }, [cmp.rows, scope, selectedDate, weekRange, branchFilter, sourceFilter, query]);

  const scopedCounts = useMemo(() => {
    const c = { all: scopedRows.length, unit: 0, shifted: 0, corrected: 0 };
    for (const s of Object.values(DAY_STATUS)) c[s] = 0;
    for (const r of scopedRows) {
      c[r.status] += 1;
      if (r.unitMismatch) c.unit += 1;
      if (r.shiftDays) c.shifted += 1;
      if (corrected[`D|${r.date}|${r.codeKey}|${r.fam}`]) c.corrected += 1;
    }
    return c;
  }, [scopedRows, corrected]);

  const visibleRows = useMemo(() => {
    const order = {
      [DAY_STATUS.ODOO_ONLY]: 0,
      [DAY_STATUS.QTY_DIFF]: 1,
      [DAY_STATUS.RETURNS_ONLY]: 2,
      [DAY_STATUS.MATCH]: 3,
    };
    const byStatus = (a, b) => order[a.status] - order[b.status] || b.absDiff - a.absDiff;
    const sorters = {
      status: (a, b) => a.date.localeCompare(b.date) || byStatus(a, b),
      gap: (a, b) => b.absDiff - a.absDiff || a.date.localeCompare(b.date),
      code: (a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true }) || a.date.localeCompare(b.date),
      product: (a, b) => String(a.product).localeCompare(String(b.product)) || a.date.localeCompare(b.date),
      branch: (a, b) => String(a.branches[0] || "~").localeCompare(String(b.branches[0] || "~")) || a.date.localeCompare(b.date) || byStatus(a, b),
    };
    return scopedRows
      .filter((r) => {
        const isCorrected = !!corrected[`D|${r.date}|${r.codeKey}|${r.fam}`];
        if (statusFilter === "unit") {
          if (!r.unitMismatch) return false;
        } else if (statusFilter === "shifted") {
          if (!r.shiftDays) return false;
        } else if (statusFilter === "corrected") {
          /* Corrected lines show whatever they read now — matched or not. */
          return isCorrected;
        } else if (statusFilter !== "all" && r.status !== statusFilter) return false;
        if (dayDiffOnly && r.status === DAY_STATUS.MATCH) return false;
        if (minGap > 0 && r.status !== DAY_STATUS.MATCH && r.absDiff < minGap) return false;
        if (unreviewedOnly && (r.status === DAY_STATUS.MATCH || isCorrected || reviewed[`${r.date}|${r.codeKey}|${r.fam}`])) return false;
        return true;
      })
      .sort(sorters[daySort] || sorters.status);
  }, [scopedRows, statusFilter, dayDiffOnly, minGap, unreviewedOnly, reviewed, corrected, daySort]);

  /* For a line found on one side only: the nearest line of the same product
     found on the OTHER side only, outside the day window. Usually the same
     event dated further apart than the window allows — one click opens it. */
  const counterpartOf = useMemo(() => {
    const groupOf = (r) => String(r.key).split("||").slice(0, 3).join("||");
    const idx = new Map();
    for (const r of cmp.rows) {
      if (r.status !== DAY_STATUS.ODOO_ONLY && r.status !== DAY_STATUS.RETURNS_ONLY) continue;
      const k = `${groupOf(r)}##${r.status}`;
      if (!idx.has(k)) idx.set(k, []);
      idx.get(k).push(r);
    }
    const dayGap = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
    return (r) => {
      if (r.status !== DAY_STATUS.ODOO_ONLY && r.status !== DAY_STATUS.RETURNS_ONLY) return null;
      const other = r.status === DAY_STATUS.ODOO_ONLY ? DAY_STATUS.RETURNS_ONLY : DAY_STATUS.ODOO_ONLY;
      const list = idx.get(`${groupOf(r)}##${other}`);
      if (!list?.length) return null;
      let best = null;
      for (const c of list) {
        const g = dayGap(r.date, c.date);
        if (!best || Math.abs(g) < Math.abs(best.gap)) best = { row: c, gap: g };
      }
      return best;
    };
  }, [cmp.rows]);

  /* Days that still hold an open difference, for "next issue day". */
  const issueDays = useMemo(() => cmp.days.filter((d) => d.issues > 0).map((d) => d.date), [cmp.days]);
  const stepDay = (dir) => {
    const list = cmp.days.map((d) => d.date);
    const i = list.indexOf(selectedDate);
    const next = list[Math.max(0, Math.min(list.length - 1, (i < 0 ? 0 : i) + dir))];
    if (next) setSelectedDate(next);
  };
  const nextIssueDay = () => {
    if (!issueDays.length) return;
    const next = issueDays.find((d) => d > selectedDate) || issueDays[0];
    setSelectedDate(next);
    if (scope === "all") setScope("day");
  };

  /* One reason for every open difference on screen — the usual end of a
     review: "all of these are the Warqa kitchen transfer, known". */
  const reviewAllVisible = () => {
    if (guard()) return;
    const open = visibleRows.filter((r) => r.status !== DAY_STATUS.MATCH && !reviewed[reviewKeyOf(r)]);
    if (!open.length) return;
    setAsk({
      kind: "review",
      keys: open.map(reviewKeyOf),
      labels: open.map((r) => `${r.code || r.product} on ${formatDMY(r.date)}`),
    });
  };

  const allExpanded = visibleRows.length > 0 && visibleRows.every((r) => expanded[r.key]);
  const toggleAllRows = () =>
    setExpanded(allExpanded ? {} : Object.fromEntries(visibleRows.map((r) => [r.key, true])));

  /* Totals for what is on screen, split by unit family. */
  const visibleFamTotals = useMemo(() => {
    const m = new Map();
    for (const r of visibleRows) {
      const g = m.get(r.fam) || { fam: r.fam, lines: 0, odoo: 0, mine: 0 };
      g.lines += 1;
      g.odoo += r.odooQty;
      g.mine += r.mineQty;
      m.set(r.fam, g);
    }
    return Array.from(m.values())
      .map((g) => ({ ...g, diff: g.mine - g.odoo }))
      .sort((a, b) => String(a.fam).localeCompare(String(b.fam)));
  }, [visibleRows]);

  /* A product's month story (opened from the Whole-month table): the day rows
     of that product, in the same unit family when units are split. */
  /* folded sections (A / B / C), remembered per browser */
  const [folded, setFolded] = useLocalPref("disposalLog.cmp.folded", {});
  const toggleFold = (k) => setFolded((f) => ({ ...f, [k]: !f[k] }));
  const foldBtn = (k) => (
    <button
      type="button"
      className="dlx-foldBtn"
      onClick={() => toggleFold(k)}
      aria-expanded={!folded[k]}
      title={folded[k] ? tr("Open this section", "فتح هذا القسم") : tr("Fold this section", "طي هذا القسم")}
    >
      {folded[k] ? "▸" : "▾"}
    </button>
  );

  /* the "which day is the difference on?" pop-up of one month line */
  const [dayCompare, setDayCompare] = useState(null);

  const renderStory = (r) => {
    const rows = cmp.rows.filter((x) => x.codeKey === r.codeKey && (r.famKey === "*" || x.fams.includes(r.famKey)));
    if (!rows.length) return null;
    const p = {
      key: r.key,
      code: r.code,
      product: r.product,
      fam: r.fam,
      odooQty: rows.reduce((s, x) => s + x.odooQty, 0),
      mineQty: rows.reduce((s, x) => s + x.mineQty, 0),
      match: rows.filter((x) => x.status === DAY_STATUS.MATCH).length,
      days: rows.length,
    };
    p.diff = p.mineQty - p.odooQty;
    return (
      <ProductStory
        product={p}
        rows={rows}
        tolerance={cmp.tolerance}
        onOpenDay={(d) => openDay(d, r.code || r.product)}
      />
    );
  };

  const toggleRow = (key) => setExpanded((m) => ({ ...m, [key]: !m[key] }));
  const toggleAction = (a) =>
    setRule("actions", actions.includes(a) ? actions.filter((x) => x !== a) : [...actions, a]);
  const toggleSource = (k) =>
    setRule("sources", sources.includes(k) ? sources.filter((x) => x !== k) : [...sources, k]);

  /* Open a day of the Days view on one product. */
  const openDay = (d, q = "") => {
    setView("days");
    setScope("day");
    setSelectedDate(d);
    setQuery(q);
    setStatusFilter("all");
    setBranchFilter("all");
    setSourceFilter("all");
  };

  /* ── open differences: not matched, not reviewed, not corrected ── */
  const openRows = useMemo(
    () => cmp.rows.filter((r) =>
      r.status !== DAY_STATUS.MATCH &&
      !reviewed[`${r.date}|${r.codeKey}|${r.fam}`] &&
      !corrected[`D|${r.date}|${r.codeKey}|${r.fam}`]
    ),
    [cmp.rows, reviewed, corrected]
  );
  const today = getToday();
  const carried = useMemo(() => carriedItems(closures, period, reviewed, corrected), [closures, period, reviewed, corrected]);
  const reasons = useMemo(() => reasonBreakdown(reviewed, corrected, period), [reviewed, corrected, period]);

  /* The month as it reads NOW, in the shape of an approval snapshot. Only a
     whole-company read (no branch focus, saved file) can be approved. */
  const nowSnapshot = useMemo(
    () => buildSnapshot({ cmp, month, settings: effRules, openRows, period, excluded: frozenExcluded || activeExclusions }),
    [cmp, month, effRules, openRows, period, frozenExcluded, activeExclusions]
  );
  const drift = useMemo(
    () => (locked && !focusKey ? snapshotDrift(closure?.snapshot, nowSnapshot) : []),
    [locked, focusKey, closure, nowSnapshot]
  );
  const canClose = !!period && !useHandoff && !focusKey && !!selectedLog && cmp.rows.length > 0;

  /* One branch's open differences, as a letter (e-mail / WhatsApp / PDF). */
  const sendBranch = (branch) => {
    const items = branchOpenItems(openRows, branch);
    if (!items.length) {
      setMsg(tr(`${branch} has no open differences.`, `لا توجد فروقات مفتوحة لـ ${branch}.`));
      return;
    }
    setLetter({ branch, period, today, items, reportDate: today });
  };


  /* ============================================================
     Findings — the conclusions, written out
     ============================================================
     A 650-line table answers "where is the difference"; nobody has time to
     read it into a sentence every month. These are the sentences, ranked by
     how much of the month each one explains, so the meeting starts from the
     three that matter instead of scrolling. Every finding is derived from
     the same rows on screen — change a switch and they change with it.
     ============================================================ */
  const findings = useMemo(() => {
    const out = [];
    const t = cmp.totals;
    if (!cmp.rows.length) return out;

    /* A branch that posts in Odoo and files nothing with us. */
    for (const b of cmp.branches) {
      if (b.rows < 5) continue;
      if (b.odooOnly / b.rows >= 0.5) {
        out.push({
          weight: b.odooOnly * 10,
          tone: "red",
          title: tr(`${b.branch} destroys in Odoo without a return`, `${b.branch} يُعدم في أودو بدون مرتجع`),
          detail: tr(
            `${b.odooOnly} of ${b.rows} product lines for ${b.branch} exist only in the Odoo file. Either the site files its destructions somewhere else, or its returns are not reaching us.`,
            `${b.odooOnly} من ${b.rows} سطر لـ ${b.branch} موجودة في ملف أودو فقط. إما أن الفرع يسجّل الإعدام في مكان آخر، أو أن مرتجعاته لا تصلنا.`
          ),
        });
      }
      if (b.returnsOnly / b.rows >= 0.5) {
        out.push({
          weight: b.returnsOnly * 8,
          tone: "blue",
          title: tr(`${b.branch} returns are not posted in Odoo`, `مرتجعات ${b.branch} غير مرحّلة في أودو`),
          detail: tr(
            `${b.returnsOnly} of ${b.rows} product lines for ${b.branch} are in our registers only. The stock is still standing in Odoo.`,
            `${b.returnsOnly} من ${b.rows} سطر لـ ${b.branch} موجودة في سجلاتنا فقط. المخزون ما زال قائماً في أودو.`
          ),
        });
      }
    }

    /* Products that never appear on our side at all. */
    const ghosts = cmp.products
      .filter((p) => p.mineQty === 0 && p.odooQty > 0)
      .sort((a, b) => b.odooQty - a.odooQty)
      .slice(0, 5);
    if (ghosts.length) {
      out.push({
        weight: 60,
        tone: "amber",
        title: tr(`${ghosts.length} product(s) destroyed in Odoo and never returned`, `${ghosts.length} صنف أُعدم في أودو ولم يُرتجع أبداً`),
        detail: ghosts.map((p) => `${p.code} ${p.product} (${fmt3(p.odooQty)} ${p.fam})`).join(" · ") + tr(
          ". Consumables and portion packs usually belong on the exclusion list; anything else is a missing return.",
          ". المستهلكات والعبوات الصغيرة مكانها قائمة الاستثناء؛ وغير ذلك مرتجع ناقص."
        ),
      });
    }

    /* Days where the two sides never meet. */
    const blindDays = cmp.days.filter((d) => d.rows >= 3 && d.match === 0);
    if (blindDays.length) {
      const list = `${blindDays.slice(0, 6).map((d) => formatDMY(d.date)).join(", ")}${blindDays.length > 6 ? "…" : ""}`;
      out.push({
        weight: blindDays.length * 6,
        tone: "red",
        title: tr(`${blindDays.length} day(s) with nothing matching at all`, `${blindDays.length} يوم بلا أي تطابق`),
        detail: tr(
          `${list}. A whole day that agrees on nothing is usually a date problem, not a stock problem — try widening the day window.`,
          `${list}. اليوم الذي لا يتطابق فيه شيء غالباً مشكلة تاريخ وليست مشكلة مخزون — جرّب توسيع تسامح الأيام.`
        ),
      });
    }

    /* Open differences that have been waiting too long. */
    const old = openRows.filter((r) => (Date.parse(today) - Date.parse(r.date)) / 86400000 > 30);
    if (old.length) {
      out.push({
        weight: old.length * 5,
        tone: "red",
        title: tr(`${old.length} open difference(s) older than 30 days`, `${old.length} فرق مفتوح عمره أكثر من 30 يوماً`),
        detail: tr(
          "Nobody has reviewed or corrected them. Open the Audit view → Aging to work through them, or send each branch its list.",
          "لم تتم مراجعتها ولا تصحيحها. افتح التدقيق ← عمر الفروقات لمعالجتها، أو أرسل لكل فرع قائمته."
        ),
      });
    }
    if (carried.length) {
      out.push({
        weight: carried.length * 4,
        tone: "amber",
        title: tr(`${carried.length} difference(s) carried from approved months`, `${carried.length} فرق مُرحّل من أشهر معتمدة`),
        detail: tr(
          "They were still open when an earlier month was approved. Resolve each one with a reason in Audit → Carried.",
          "كانت مفتوحة عند اعتماد شهر سابق. أغلق كل واحد بسبب من التدقيق ← المُرحّل."
        ),
      });
    }

    /* The day window is doing real work — or would. */
    if (t.shifted) {
      out.push({
        weight: t.shifted * 2,
        tone: "violet",
        title: tr(`${t.shifted} line(s) only match a day or two apart`, `${t.shifted} سطر يتطابق فقط بفارق يوم أو يومين`),
        detail: tr(
          `They are paired inside the ±${cmp.dayWindow} day window. That is the normal lag between a branch writing the return and the store clearing the voucher.`,
          `تمت مطابقتها ضمن تسامح ±${cmp.dayWindow} يوم. هذا التأخير الطبيعي بين كتابة الفرع للمرتجع وترحيل المستودع للسند.`
        ),
      });
    }
    if (t.datedByChange) {
      out.push({
        weight: t.datedByChange,
        tone: "blue",
        title: tr(`${t.datedByChange} line(s) are dated by the day their action changed`, `${t.datedByChange} سطر مؤرّخ بيوم تغيير الإجراء`),
        detail: tr(
          "Their report is older; the destruction was decided later, which is the day Odoo posts.",
          "تقريرها أقدم؛ قرار الإعدام اتُّخذ لاحقاً، وهو اليوم الذي يرحّل فيه أودو."
        ),
      });
    }

    /* Unit disagreements. */
    const unitClash = cmp.rows.filter((r) => r.unitMismatch).length;
    if (unitClash >= 3) {
      out.push({
        weight: unitClash,
        tone: "amber",
        title: tr(`${unitClash} line(s) where the two systems use different units`, `${unitClash} سطر بوحدات مختلفة بين النظامين`),
        detail: tr(
          "Odoo posts PLATE where the branch types KG or PCS for the same item. The quantities still line up, but the item master should agree on one unit.",
          "أودو يرحّل PLATE بينما يكتب الفرع KG أو PCS لنفس الصنف. الكميات تتطابق، لكن بطاقة الصنف يجب أن تعتمد وحدة واحدة."
        ),
      });
    }

    /* The healthy answer, when it is the true one. */
    if (t.matchRate >= 90) {
      out.push({
        weight: 5,
        tone: "green",
        title: tr(`${t.matchRate}% of the month reconciles`, `${t.matchRate}% من الشهر متطابق`),
        detail: tr(`${t.match} of ${t.rows} product lines agree on both sides.`, `${t.match} من ${t.rows} سطر متطابقة في الطرفين.`),
      });
    }

    /* Voucher numbers written on our lines that do not fit the Odoo file. */
    const ri = refAlign.issues;
    const lineTxt = (l) => `${formatDMY(l.refFromDate || l.date)} ${l.code || ""} ${l.product || ""} (${l.customer || l.branch || "—"})`;
    if (ri.wrongProduct.length) {
      out.push({
        weight: ri.wrongProduct.length * 9,
        tone: "red",
        title: tr(`${ri.wrongProduct.length} line(s) name a voucher that Odoo posted for another product`, `${ri.wrongProduct.length} سطر يذكر سنداً رحّله أودو لصنف آخر`),
        detail: ri.wrongProduct.slice(0, 8).map((x) => `${lineTxt(x.line)} → ${x.no} = ${x.products.join(" / ")}`).join(" · ") + tr(
          ". Either the remark carries the wrong voucher, or Odoo posted the destruction under the wrong item code.",
          ". إما أن رقم السند بالملاحظات خطأ، أو أن أودو رحّل الإعدام بكود صنف خطأ."
        ),
      });
    }
    if (ri.branchClash.length) {
      out.push({
        weight: ri.branchClash.length * 7,
        tone: "amber",
        title: tr(`${ri.branchClash.length} line(s) paired to a voucher of another branch`, `${ri.branchClash.length} سطر طوبق مع سند لفرع آخر`),
        detail: ri.branchClash.slice(0, 8).map((x) => `${lineTxt(x.line)} → ${x.odoo.reference} @ ${x.odoo.branch}`).join(" · ") + tr(
          ". Same product and voucher, different site — check which branch the stock left from.",
          ". نفس الصنف والسند لكن فرع مختلف — تحقق من أي فرع خرج المخزون."
        ),
      });
    }
    if (ri.notFound.length) {
      out.push({
        weight: ri.notFound.length * 3,
        tone: "slate",
        title: tr(`${ri.notFound.length} voucher no. written on our lines are not in this Odoo file`, `${ri.notFound.length} رقم سند مكتوب بأسطرنا غير موجود بملف أودو`),
        detail: ri.notFound.slice(0, 8).map((x) => `${lineTxt(x.line)} → ${x.no}`).join(" · ") + tr(
          ". Posted in another month, not posted yet, or mistyped.",
          ". مرحّل بشهر آخر، أو لم يُرحّل بعد، أو مكتوب خطأ."
        ),
      });
    }

    return out.sort((a, b) => b.weight - a.weight);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmp, openRows, carried, today, lang, refAlign]);

  /* ── export ──
     The whole month, never just the filtered screen, and enough context to
     reproduce every figure: the rules it was produced under, the filters that
     were on, the approval state, who exported it and when, every reviewed /
     corrected / excluded mark with its reason, and the audit trail. */
  const exportExcel = async () => {
    const commentText = (key) => commentsAsText(comments[key]);
    const markText = (m) =>
      m ? `${describeMark(m)}${m.by ? ` — ${m.by}` : ""}${m.at ? ` ${formatDMY(String(m.at).slice(0, 10))}` : ""}` : "";
    const onScreen = new Set(visibleRows.map((r) => r.key));
    const refs = (r) => Array.from(new Set(r.odooLines.map((l) => l.ref).filter(Boolean))).join(", ");
    const transfers = (r) => Array.from(new Set(r.mineLines.map((l) => l.transferNo).filter(Boolean))).join(", ");
    const head = [
      "DATE", "OUR DATE", "SHIFT (days)", "DATED BY CHANGE", "BRANCH", "CUSTOMER", "REGISTER",
      "CODE", "PRODUCT", "CATEGORY", "UNIT", "ODOO QTY", "OUR QTY", "DIFFERENCE", "STATUS", "OPEN",
      "REVIEWED (reason — by date)", "CORRECTED (reason — by date)", "ODOO REFERENCES", "TRANSFER NO.", "ON SCREEN", "COMMENTS",
    ];
    const body = [...cmp.rows]
      .sort((a, b) => a.date.localeCompare(b.date) || String(a.code).localeCompare(String(b.code)))
      .map((r) => [
        r.date, r.mineDate || "", r.shiftDays || 0, r.datedByChange || 0, r.branches.join(", "), r.customers.join(", "),
        r.sources.map((k) => SOURCE_META[k].label).join(" + "), r.code, r.product, r.category,
        r.units.join("/"), num(r.odooQty), num(r.mineQty), num(r.diff), DAY_STATUS_META[r.status].label,
        r.status !== DAY_STATUS.MATCH && !reviewed[reviewKeyOf(r)] && !corrected[dayCommentKey(r)] ? "OPEN" : "",
        markText(reviewed[reviewKeyOf(r)]),
        markText(corrected[dayCommentKey(r)]),
        refs(r), transfers(r),
        onScreen.has(r.key) ? "yes" : "",
        commentText(dayCommentKey(r)),
      ]);

    const filters = [
      view === "days" ? `scope: ${scope}${scope === "day" ? ` ${selectedDate}` : ""}` : "",
      query ? `search: "${query}"` : "",
      statusFilter !== "all" ? `status: ${statusFilter}` : "",
      branchFilter !== "all" ? `branch: ${branchFilter}` : "",
      sourceFilter !== "all" ? `register: ${sourceFilter}` : "",
      dayDiffOnly ? "differences only" : "",
      unreviewedOnly ? "open issues only" : "",
      minGap > 0 ? `gap ≥ ${minGap}` : "",
    ].filter(Boolean).join(" · ") || "none";

    const summary = [
      ["Odoo disposal log ⇄ our registers"],
      ["Month", monthLabel(period)],
      ["Branch", focusKey ? focusLabel : "All branches"],
      ["Month status", locked ? `APPROVED by ${closure.by || "—"} on ${formatDMY(String(closure.at).slice(0, 10))}${closure.note ? ` — ${closure.note}` : ""}` : closure?.status === "open" ? `Reopened by ${closure.reopenedBy || "—"} — ${describeMark(closure)}` : "Not approved"],
      ...(drift.length ? [["Changed since approval", drift.map((d) => `${d.label}: ${d.was} → ${d.now}`).join("; ")]] : []),
      ["Rules used", settingsSummary(effRules)],
      ["Rules last changed", settingsMeta.by ? `${settingsMeta.by} ${formatDMY(String(settingsMeta.at || "").slice(0, 10))}` : "—"],
      ["Screen filters at export", filters],
      ["Exported by", `${currentUserName() || "—"} · ${new Date().toISOString().replace("T", " ").slice(0, 16)} UTC`],
      [],
      ["Month match by product %", month.totals.product.matchRate],
      ["Month match by branch %", month.totals.branch.matchRate],
      ["Odoo file lines", cmp.totals.odooLines],
      ["Our disposal lines", cmp.totals.mineLines],
      ...SOURCES.map((k) => [`  · ${SOURCE_META[k].label}`, sources.includes(k) ? (bySource[k] || []).length : "off"]),
      ["Compared rows (day × product)", cmp.totals.rows],
      ["Matched", cmp.totals.match],
      ["Quantity differs", cmp.totals.qtyDiff],
      ["Only in Odoo", cmp.totals.odooOnly],
      ["Only in our registers", cmp.totals.returnsOnly],
      ["Open (not reviewed, not corrected)", openRows.length],
      ["Paired across days", cmp.totals.shifted],
      ["Match rate by day %", cmp.totals.matchRate],
      ["Lines dated by an action change", cmp.totals.datedByChange],
      ["Source lines skipped (excluded products)", cmp.totals.excludedLines],
      [],
      ["UNIT FAMILY", "ODOO", "RETURNS", "DIFFERENCE"],
      ...cmp.totals.byFam.map((f) => [f.fam, f.odoo, f.mine, f.diff]),
    ];
    const monthKey = (by, r) => `M|${period}|${by}|${r.key}`;
    const monthProducts = [
      ["CODE", "PRODUCT", "UNIT", "BRANCHES", "ODOO QTY", "OUR QTY", "DIFFERENCE", "DIFFERENCE %", "STATUS", "REVIEWED", "CORRECTED", "COMMENTS"],
      ...month.products.map((p) => [
        p.code, p.product, p.units.join("/"), p.branches.join(", "), num(p.odooQty), num(p.mineQty), num(p.diff),
        p.diffPct == null ? "" : Math.round(p.diffPct * 10) / 10,
        `${DAY_STATUS_META[p.status].label}${p.hiddenSplit ? " (branches differ)" : ""}`,
        markText(reviewed[monthKey("product", p)]), markText(corrected[monthKey("product", p)]), commentText(monthKey("product", p)),
      ]),
    ];
    const monthBranches = [
      ["BRANCH", "PRODUCTS", "MATCHED", "QTY DIFF", "ONLY ODOO", "ONLY OURS", "MATCH %", "UNIT FAMILY", "ODOO", "OURS", "DIFFERENCE"],
      ...month.branches.flatMap((b) => b.byFam.map((f, i) => [
        i ? "" : b.branchLabel, i ? "" : b.products, i ? "" : b.match, i ? "" : b.qtyDiff, i ? "" : b.odooOnly,
        i ? "" : b.returnsOnly, i ? "" : b.matchRate, f.fam, num(f.odoo), num(f.mine), num(f.diff),
      ])),
    ];
    const exclusions = [
      ["CODE", "PRODUCT", "APPLIES TO", "IN FORCE THIS MONTH", "REASON", "NOTE", "BY", "DATE"],
      ...excluded.map((e) => [
        e.code, e.product, e.scope === "month" ? monthLabel(e.period) : "Every month", exclusionApplies(e, period) ? "yes" : "",
        e.reason ? reasonLabel(e.reason) : "(no reason — older entry)", e.note || "", e.by || "", formatDMY(String(e.at || "").slice(0, 10)),
      ]),
    ];
    const trail = [
      ["WHEN (UTC)", "WHO", "ACTION", "ITEM", "REASON", "NOTE"],
      ...historyOfPeriod(history, period).map((h) => [
        String(h.at || "").replace("T", " ").slice(0, 16), h.by || "", HISTORY_LABELS[h.action]?.en || h.action,
        h.label || "", h.reason ? reasonLabel(h.reason) : "", h.note || "",
      ]),
    ];
    await downloadSheets(
      [
        { name: "Summary", aoa: summary },
        { name: "Month by product", aoa: monthProducts },
        { name: "Month by branch", aoa: monthBranches },
        { name: "Day x Product (all)", aoa: [head, ...body] },
        { name: "Exclusions", aoa: exclusions },
        { name: "Audit trail", aoa: trail },
      ],
      `disposal-vs-returns-${period || "month"}${focusKey ? `-${focusKey}` : ""}.xlsx`
    );
  };

  const copyDay = () => {
    const lines = visibleRows.map(
      (r) => `${r.date}\t${r.code}\t${r.product}\todoo ${fmt3(r.odooQty)}\treturns ${fmt3(r.mineQty)}\tdiff ${signed(r.diff)}`
    );
    copy([`Disposal vs returns — ${scope === "day" ? selectedDate : monthLabel(period)}`, ...lines].join("\n"), "rows");
  };

  const removeLog = () => {
    if (!selectedLog || guard()) return;
    const p = recordPeriod(selectedLog);
    setConfirm({
      title: tr(`Delete the imported Odoo log for ${monthLabel(p)}?`, `حذف ملف أودو المستورد لشهر ${monthLabelAr(p)}؟`),
      body: tr(
        "It is removed from the server for everyone. The returns reports are untouched, and the Excel file can be imported again.",
        "سيُحذف من السيرفر للجميع. تقارير المرتجعات لا تتأثر، ويمكن استيراد ملف Excel مرة أخرى."
      ),
      yesLabel: tr("Yes, delete", "نعم، احذف"),
      onYes: async () => {
        try {
          await deleteLog(getRecordId(selectedLog));
          setSelectedId("");
          setMsg(`Deleted the imported log for ${monthLabel(p)}.`);
          await loadLogs();
        } catch (e) {
          setError(e?.message || "Delete failed.");
        }
      },
    });
  };

  const t = cmp.totals;
  const barParts = [
    { n: t.match, color: "#10b981", label: "matched" },
    { n: t.qtyDiff, color: "#f59e0b", label: "quantity differs" },
    { n: t.odooOnly, color: "#ef4444", label: "only in Odoo" },
    { n: t.returnsOnly, color: "#3b82f6", label: "only in returns" },
  ];
  const barTotal = Math.max(1, barParts.reduce((s, p) => s + p.n, 0));

  /* ============================================================
     render
     ============================================================ */
  const statusLabel = (s) => (isAr ? DAY_STATUS_META[s]?.ar : DAY_STATUS_META[s]?.label) || s;
  const srcLabel = (k) => (isAr ? SOURCE_META[k]?.ar : SOURCE_META[k]?.label) || k;
  const markTitle = (m, word) =>
    `${word}${m?.by ? ` — ${m.by}` : ""}${m?.at ? ` ${formatDMY(String(m.at).slice(0, 10))}` : ""}${describeMark(m, lang) ? `: ${describeMark(m, lang)}` : ""}`;

  /* The reason dialog, configured for what is being done. */
  const askProps = (() => {
    if (!ask) return null;
    const n = ask.keys?.length || 1;
    switch (ask.kind) {
      case "review":
        return {
          title: n > 1 ? tr(`Mark ${n} differences as reviewed`, `تعليم ${n} فرق كمُراجَع`) : tr("Mark as reviewed", "تعليم كمُراجَع"),
          body: n > 1 ? `${ask.labels.slice(0, 6).join(" · ")}${n > 6 ? " …" : ""}` : ask.labels[0],
          reasons: REVIEW_REASONS,
          noteLabel: tr("Why is this difference acceptable?", "لماذا هذا الفرق مقبول؟"),
          confirmLabel: tr("Mark reviewed", "تعليم كمُراجَع"),
        };
      case "unreview":
        return { title: tr("Remove the review mark", "إلغاء علامة المراجعة"), body: ask.label, noteLabel: tr("Why is it being reopened?", "لماذا يُعاد فتحه؟"), confirmLabel: tr("Reopen the line", "إعادة فتح السطر"), danger: true };
      case "correct":
        return { title: tr("Mark as corrected", "تعليم كمصحَّح"), body: ask.label, reasons: CORRECTION_REASONS, noteLabel: tr("What exactly was fixed?", "ما الذي تم تصحيحه بالضبط؟"), confirmLabel: tr("Mark corrected", "تعليم كمصحَّح") };
      case "uncorrect":
        return { title: tr("Remove the corrected mark", "إلغاء علامة التصحيح"), body: ask.label, noteLabel: tr("Why is it being removed?", "لماذا تُلغى؟"), confirmLabel: tr("Remove the mark", "إلغاء العلامة"), danger: true };
      case "exclude":
        return {
          title: tr("Leave a product out of the comparison", "استثناء صنف من المطابقة"),
          body: `${ask.label} — ${tr("it leaves BOTH sides, so the counts stay honest.", "يُحذف من الطرفين حتى تبقى الأرقام صادقة.")}`,
          reasons: EXCLUDE_REASONS, scope: true, defaultScope: "month",
          noteLabel: tr("Note", "ملاحظة"), confirmLabel: tr("Exclude", "استثناء"), danger: true,
        };
      case "unexclude":
        return { title: tr("Put the product back", "إرجاع الصنف للمطابقة"), body: ask.label, noteLabel: tr("Why is it coming back?", "لماذا يُعاد؟"), confirmLabel: tr("Put back", "إرجاع") };
      case "approve":
        return {
          title: tr(`Approve ${monthLabel(period)}`, `اعتماد شهر ${monthLabelAr(period)}`),
          body: tr(
            `Freezes today's figures (month match ${ask.snapshot.monthMatchRate}%, ${ask.snapshot.open} open difference(s)) with the rules in force. The month becomes read-only; open differences are carried forward.`,
            `يجمّد أرقام اليوم (مطابقة الشهر ${ask.snapshot.monthMatchRate}%، ${ask.snapshot.open} فرق مفتوح) مع القواعد الحالية. يصبح الشهر للقراءة فقط، والفروقات المفتوحة تُرحّل للأشهر التالية.`
          ),
          noteOptional: true, noteLabel: tr("Approval note", "ملاحظة الاعتماد"), confirmLabel: tr("Approve month", "اعتماد الشهر"),
        };
      case "reopen":
        return { title: tr(`Reopen ${monthLabel(period)}`, `إعادة فتح شهر ${monthLabelAr(period)}`), body: tr("The approval is kept in the history; the month becomes editable again.", "يبقى الاعتماد السابق في السجل، ويصبح الشهر قابلاً للتعديل."), noteLabel: tr("Why is it being reopened?", "لماذا يُعاد فتحه؟"), confirmLabel: tr("Reopen", "إعادة فتح"), danger: true };
      case "resolve":
        return { title: tr("Resolve a carried difference", "إغلاق فرق مُرحّل"), body: `${ask.item.code || ""} ${ask.item.product} — ${formatDMY(ask.item.date)}`, reasons: REVIEW_REASONS, noteLabel: tr("How was it resolved?", "كيف تم حله؟"), confirmLabel: tr("Resolve", "إغلاق") };
      default:
        return null;
    }
  })();

  const rulesLocked = locked || saving;

  return (
    <div className="dlx" dir={isAr ? "rtl" : "ltr"}>
      <style>{DLX_CSS}</style>

      <div className="dlx-shell">
        <header className="dlx-hero">
          <div>
            <div className="dlx-kicker">{tr("AL MAWASHI QMS · DISPOSAL RECONCILIATION", "المواشي · مطابقة الإعدام")}</div>
            <h1>⚖️ {tr("Odoo disposal ⇄ our registers", "إعدام أودو ⇄ سجلاتنا")}</h1>
            <p>
              {tr(
                "Every product Odoo destroyed in the month, against what our branches and customers recorded as Condemnation, Condemnation / Cooking or Disposed.",
                "مقارنة كل صنف أعدمه أودو خلال الشهر مع ما سجّلته الفروع والعملاء كإعدام أو إعدام/طبخ أو تخلّص."
              )}
            </p>
          </div>
          <div className="dlx-heroBtns">
            <button className="dlx-btn dlx-ghost" onClick={() => navigate("/disposal-log/import")}>📥 {tr("Import a file", "استيراد ملف")}</button>
            <button className="dlx-btn dlx-ghost" onClick={() => navigate("/returns/menu")}>{isAr ? "➡" : "⬅"} {tr("Back", "رجوع")}</button>
          </div>
        </header>

        {/* ── A: what is compared + the shared rules ── */}
        <section className={`dlx-card${folded.A ? " dlx-folded" : ""}`}>
          <div className="dlx-cardHead">
            {foldBtn("A")}
            <span className="dlx-step">A</span>
            <div className="dlx-foldTitle" onClick={() => toggleFold("A")}>
              <h2>{tr("What is being compared", "ما الذي تتم مقارنته")}</h2>
              <p>
                {folded.A
                  ? `${isAr ? monthLabelAr(period) : monthLabel(period)} · ${focusLabel || tr("All branches", "كل الفروع")} · ${openRows.length} ${tr("open difference(s)", "فرق مفتوح")}${locked ? ` · ${tr("approved", "معتمد")}` : ""}`
                  : tr("Pick an imported Odoo month — the same month of our registers is read by itself.", "اختر شهر أودو المستورد — وتُقرأ سجلاتنا لنفس الشهر تلقائياً.")}
              </p>
            </div>
            <div className="dlx-headRight">
              {handoff && (
                <Toggle
                  checked={useHandoff}
                  onChange={setUseHandoff}
                  label={tr(`Unsaved import (${handoff.length} lines)`, `ملف غير محفوظ (${handoff.length} سطر)`)}
                  title={tr("Compare the file you just parsed, before saving it", "قارن الملف الذي قرأته للتو قبل حفظه")}
                />
              )}
              <button className="dlx-btn dlx-soft" onClick={exportExcel} disabled={!cmp.rows.length} title={tr("The whole month, with the rules, marks and audit trail", "الشهر كاملاً مع القواعد والعلامات وسجل التدقيق")}>⬇ Excel</button>
              <button className="dlx-btn dlx-soft" onClick={() => window.print()} disabled={!cmp.rows.length}>🖨 {tr("Print", "طباعة")}</button>
              <button className="dlx-btn dlx-soft" onClick={copyDay} disabled={!visibleRows.length}>
                {copied === "rows" ? `✓ ${tr("Copied", "تم النسخ")}` : `⧉ ${tr("Copy", "نسخ")}`}
              </button>
              {selectedLog && !useHandoff && !locked && (
                <button className="dlx-btn dlx-danger" onClick={removeLog}>🗑 {tr("Delete this import", "حذف هذا الاستيراد")}</button>
              )}
            </div>
          </div>

          <div className="dlx-grid">
            <Field label={tr("Imported Odoo month", "شهر أودو المستورد")}>
              <select
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setUseHandoff(false);
                }}
                disabled={useHandoff}
              >
                {logs.length === 0 && <option value="">{tr("— nothing imported yet —", "— لا يوجد ملف مستورد —")}</option>}
                {logs.map((r) => {
                  const p = recordPeriod(r);
                  const st = closures[p]?.status === "approved" ? " ✅" : "";
                  return (
                    <option key={getRecordId(r)} value={getRecordId(r)}>
                      {monthLabel(p)}{st} · {safeArr(r?.payload?.rows).length} {tr("lines", "سطر")}
                      {r?.payload?.meta?.fileName ? ` · ${r.payload.meta.fileName}` : ""}
                    </option>
                  );
                })}
              </select>
            </Field>

            <Field label={tr("Branch", "الفرع")}>
              <select value={focusKey ? focusLabel : ""} onChange={(e) => setBranchFocus(e.target.value)}>
                <option value="">{tr("All branches", "كل الفروع")}</option>
                {branchChoices.map((b) => (
                  <option key={b.key} value={b.label}>{b.label}</option>
                ))}
                {focusKey && !branchChoices.some((b) => b.key === focusKey) && (
                  <option value={focusLabel}>{focusLabel} ({tr("nothing this month", "لا شيء هذا الشهر")})</option>
                )}
              </select>
            </Field>
          </div>

          {/* The shared comparison rules — folded: they change rarely, and a
              figure is meaningless without them, so the summary line stays. */}
          <div className="dlx-rules">
            <div className="dlx-rulesHead">
              <b>⚙ {tr("Comparison rules — shared by everyone", "قواعد المطابقة — موحّدة للجميع")}</b>
              <span className="dlx-rulesLine">
                {settingsSummary(effRules)}
                {locked
                  ? ` · ${tr("approved month: read with the rules it was approved under", "شهر معتمد: يُقرأ بالقواعد التي اعتُمد عليها")}`
                  : settingsMeta.by ? ` · ${tr("last changed by", "آخر تعديل:")} ${settingsMeta.by} ${formatDMY(String(settingsMeta.at || "").slice(0, 10))}` : ""}
                {saving ? ` · ${tr("saving…", "جارٍ الحفظ…")}` : ""}
              </span>
              <button className="dlx-btn dlx-soft" onClick={() => setRulesOpen(!rulesOpen)}>
                {rulesOpen ? `▴ ${tr("Hide", "إخفاء")}` : `▾ ${tr("Change", "تعديل")}`}
              </button>
            </div>

            {rulesOpen && (
              <fieldset disabled={rulesLocked} style={{ border: 0, padding: 0, margin: "10px 0 0" }}>
                <div className="dlx-grid">
                  <Field label={tr("Pair across days", "تسامح بالتاريخ")}>
                    <select value={dayWindow} onChange={(e) => setRule("dayWindow", Number(e.target.value))}>
                      <option value={0}>{tr("Same day only", "نفس اليوم فقط")}</option>
                      <option value={1}>± 1 {tr("day", "يوم")}</option>
                      <option value={2}>± 2 {tr("days", "يوم")}</option>
                      <option value={3}>± 3 {tr("days", "أيام")}</option>
                    </select>
                  </Field>
                  <Field label={tr("Quantity tolerance (per line)", "تسامح الكمية (لكل سطر)")}>
                    <select value={tolerance} onChange={(e) => setRule("tolerance", Number(e.target.value))}>
                      <option value={0.005}>{tr("Exact", "مطابق تماماً")} (0.005)</option>
                      <option value={0.05}>± 0.05</option>
                      <option value={0.1}>± 0.1</option>
                      <option value={0.5}>± 0.5</option>
                      <option value={1}>± 1</option>
                    </select>
                  </Field>
                  <Field label={tr("Month tolerance (%)", "تسامح الشهر (%)")}>
                    <select value={tolPct} onChange={(e) => setRule("tolPct", Number(e.target.value))}>
                      <option value={0}>{tr("Off", "بدون")}</option>
                      <option value={1}>± 1%</option>
                      <option value={2}>± 2%</option>
                      <option value={5}>± 5%</option>
                      <option value={10}>± 10%</option>
                    </select>
                  </Field>
                  <Field label={tr("Units", "الوحدات")}>
                    <select value={unitMode} onChange={(e) => setRule("unitMode", e.target.value)}>
                      <option value="merge">{tr("One line per product (units may differ)", "سطر واحد لكل صنف (قد تختلف الوحدات)")}</option>
                      <option value="family">{tr("Split weight from count", "فصل الوزن عن العدد")}</option>
                    </select>
                  </Field>
                  <Field label={tr("Day grouping", "تجميع الأيام")}>
                    <select value={splitByBranch ? "branch" : "product"} onChange={(e) => setRule("splitByBranch", e.target.value === "branch")}>
                      <option value="product">{tr("Day × product", "يوم × صنف")}</option>
                      <option value="branch">{tr("Day × branch × product", "يوم × فرع × صنف")}</option>
                    </select>
                  </Field>
                </div>

                <div className="dlx-tools" style={{ marginTop: 10 }}>
                  <span className="dlx-muted">{tr("Our registers:", "سجلاتنا:")}</span>
                  {SOURCES.map((k) => (
                    <Toggle
                      key={k}
                      checked={sources.includes(k)}
                      onChange={() => toggleSource(k)}
                      label={`${SOURCE_META[k].mark} ${srcLabel(k)} (${(bySource[k] || []).length})`}
                    />
                  ))}
                </div>

                <div className="dlx-tools" style={{ marginTop: 10 }}>
                  <span className="dlx-muted">{tr("Actions counted as destroyed:", "الإجراءات المحسوبة كإعدام:")}</span>
                  {DISPOSAL_ACTIONS.map((a) => {
                    const meta = ACTION_META[a] || {};
                    return (
                      <Toggle
                        key={a}
                        checked={actions.includes(a)}
                        onChange={() => toggleAction(a)}
                        label={`${meta.mark || ""} ${isAr && meta.ar ? meta.ar : a}`}
                      />
                    );
                  })}
                </div>

                {/* A branch writes the return the day it came back and decides
                    its fate later; Odoo posts on the day of the decision. */}
                <div className="dlx-tools" style={{ marginTop: 10 }}>
                  <Toggle
                    checked={useChangeDates}
                    onChange={(v) => setRule("useChangeDates", v)}
                    label={tr("Date a line by the day its action was changed", "تأريخ السطر بيوم تغيير الإجراء")}
                    title={tr("Use the action-change log (and any stamped action date) instead of the report date", "استخدم سجل تغيير الإجراء بدل تاريخ التقرير")}
                  />
                  <Field label={tr("A change later than this is a correction", "التغيير بعد هذه المدة يُعتبر تصحيحاً")}>
                    <select value={maxChangeLag} disabled={!useChangeDates} onChange={(e) => setRule("maxChangeLag", Number(e.target.value))}>
                      <option value={3}>3 {tr("days", "أيام")}</option>
                      <option value={7}>7 {tr("days", "أيام")}</option>
                      <option value={14}>14 {tr("days", "يوم")}</option>
                      <option value={30}>30 {tr("days", "يوم")}</option>
                      <option value={0}>{tr("No limit", "بلا حد")}</option>
                    </select>
                  </Field>
                  {cmp.totals.datedByChange > 0 && (
                    <Pill tone="violet">↻ {cmp.totals.datedByChange} {tr("line(s) dated by their change", "سطر مؤرّخ بيوم التغيير")}</Pill>
                  )}
                </div>
                <div className="dlx-tools" style={{ marginTop: 10 }}>
                  <Toggle
                    checked={matchByRef}
                    onChange={(v) => setRule("matchByRef", v)}
                    label={tr("Pair by the voucher no. written in the remarks / transfer no.", "المطابقة برقم السند المكتوب بالملاحظات / رقم التحويل")}
                    title={tr("00711 in our remarks = Odoo reference …/00711 of the same product: our line moves onto the Odoo day", "00711 بملاحظاتنا = مرجع أودو …/00711 لنفس الصنف: سطرنا ينتقل ليوم أودو")}
                  />
                  {matchByRef && refAlign.paired > 0 && (
                    <Pill tone="teal">🔗 {refAlign.paired} {tr("line(s) paired by voucher no.", "سطر مطابق برقم السند")}{refAlign.moved ? ` · ${refAlign.moved} ${tr("moved to the Odoo day", "نُقل ليوم أودو")}` : ""}{refAlign.pulledIn ? ` · ${refAlign.pulledIn} ${tr("from last month", "من الشهر السابق")}` : ""}{refAlign.branchFilled ? ` · ${refAlign.branchFilled} ${tr("took the voucher's branch", "أخذ فرع السند")}` : ""}</Pill>
                  )}
                  {matchByRef && refAlign.issues.wrongProduct.length > 0 && (
                    <Pill tone="red" title={refAlign.issues.wrongProduct.slice(0, 12).map((x) => `${x.line.code} ${x.line.product} — ${x.no} = ${x.products.join(", ")}`).join("\n")}>
                      ⚠ {refAlign.issues.wrongProduct.length} {tr("voucher no. under another product", "رقم سند لصنف آخر")}
                    </Pill>
                  )}
                  {matchByRef && refAlign.issues.branchClash.length > 0 && (
                    <Pill tone="amber" title={refAlign.issues.branchClash.slice(0, 12).map((x) => `${x.line.code} ${x.line.branch} ≠ ${x.odoo.branch} (${x.odoo.reference})`).join("\n")}>
                      ⚠ {refAlign.issues.branchClash.length} {tr("voucher of another branch", "سند لفرع آخر")}
                    </Pill>
                  )}
                  {matchByRef && refAlign.issues.notFound.length > 0 && (
                    <Pill tone="slate" title={refAlign.issues.notFound.slice(0, 12).map((x) => `${x.line.code} ${x.line.product} — ${x.no}`).join("\n")}>
                      ? {refAlign.issues.notFound.length} {tr("voucher no. not in this Odoo file", "رقم سند غير موجود بملف أودو")}
                    </Pill>
                  )}
                </div>
              </fieldset>
            )}
          </div>

          <div className="dlx-tools" style={{ marginTop: 10 }}>
            <button className="dlx-btn dlx-soft" onClick={() => setShowExcluded((v) => !v)}>
              ⊘ {tr("Excluded products", "الأصناف المستثناة")} ({activeExclusions.length}{excluded.length !== activeExclusions.length ? ` / ${excluded.length}` : ""})
            </button>
            {cmp.totals.excludedLines > 0 && (
              <Pill tone="slate">{cmp.totals.excludedLines} {tr("source line(s) skipped", "سطر مصدر مُتجاهل")}</Pill>
            )}
          </div>

          {showExcluded && (
            <div className="dlx-note dlx-noteWarn">
              <div style={{ marginBottom: 6 }}>
                {tr("Excluded products leave BOTH sides. Each one carries its reason and whether it applies to this month or every month.",
                  "الأصناف المستثناة تُحذف من الطرفين، ولكل واحد سببه وهل يُطبّق على هذا الشهر أو كل الأشهر.")}
              </div>
              {excluded.length === 0 ? (
                <span>{tr("Nothing is excluded. Use ⊘ on any line to leave that product out.", "لا يوجد استثناء. استخدم ⊘ على أي سطر لاستثناء الصنف.")}</span>
              ) : (
                <div className="dlx-legend">
                  {excluded.map((e) => {
                    const on = exclusionApplies(e, period);
                    return (
                      <Pill
                        key={`${e.code}|${e.product}|${e.scope || "all"}|${e.period || ""}`}
                        tone={on ? "amber" : "slate"}
                        title={`${e.reason ? reasonLabel(e.reason, lang) : tr("No reason (older entry)", "بدون سبب (استثناء قديم)")}${e.note ? ` — ${e.note}` : ""}${e.by ? ` · ${e.by}` : ""}${e.at ? ` ${fmtDMY(String(e.at).slice(0, 10))}` : ""}`}
                      >
                        {e.code || "—"} · {e.product || "—"} · {e.scope === "month" ? monthLabel(e.period) : tr("every month", "كل الأشهر")}
                        {!e.reason && " ⚠"}
                        {!locked && (
                          <button className="dlx-undo" onClick={() => unexcludeProduct(e)} title={tr("Put this product back", "إرجاع الصنف")}>↩</button>
                        )}
                      </Pill>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {urlParams.period && !loading && logs.length > 0 && !useHandoff && period && period !== urlParams.period && (
            <div className="dlx-note dlx-noteWarn">
              {tr(`No Odoo file is imported for ${monthLabel(urlParams.period)} — showing ${monthLabel(period)} instead.`,
                `لا يوجد ملف أودو لشهر ${monthLabelAr(urlParams.period)} — يُعرض ${monthLabelAr(period)} بدلاً منه.`)}
            </div>
          )}

          {focusKey && (
            <div className="dlx-note dlx-noteBusy" style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span>
                ⚖️ {tr("Branch reconciliation", "مطابقة الفرع")}: <b>{focusLabel}</b> · Odoo {odooFocus.length} / {tr("ours", "لدينا")} {mineFocus.length}.{" "}
                {tr("Customer returns carry no branch, so they are left out while a branch is chosen.", "مرتجعات العملاء بلا فرع، لذلك تُستبعد عند اختيار فرع.")}
              </span>
              <button className="dlx-btn dlx-soft" style={{ marginInlineStart: "auto" }} onClick={() => setBranchFocus("")}>
                ✕ {tr("All branches", "كل الفروع")}
              </button>
            </div>
          )}

          {(error || msg) && (
            <div className={`dlx-note ${error ? "dlx-noteErr" : "dlx-noteOk"}`} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ flex: 1 }}>{error || msg}</span>
              <button className="dlx-undo" onClick={() => { setError(""); setMsg(""); }}>✕</button>
            </div>
          )}
          {(loading || loadingReturns) && <div className="dlx-note dlx-noteBusy">{tr("Loading…", "جارٍ التحميل…")}</div>}

          {/* ── the month's approval state ── */}
          {period && !useHandoff && (
            <div className={`dlx-lock ${locked ? (drift.length ? "drift" : "") : "open"}`}>
              {locked ? (
                <>
                  <b>{drift.length ? "⚠" : "✅"} {tr("Approved", "معتمد")}</b>
                  <span>
                    {closure.by || "—"} · {formatDMY(String(closure.at).slice(0, 10))}
                    {closure.note ? ` — ${closure.note}` : ""} · {tr("month", "الشهر")} {closure.snapshot?.monthMatchRate}% · {closure.snapshot?.open} {tr("open at approval", "مفتوح عند الاعتماد")}
                  </span>
                  {drift.length > 0 && (
                    <span style={{ flexBasis: "100%" }}>
                      {tr("The data changed after approval:", "تغيّرت البيانات بعد الاعتماد:")} {drift.map((d) => `${d.label} ${d.was} → ${d.now}`).join(" · ")}
                    </span>
                  )}
                  {canApprove && (
                    <button className="dlx-btn dlx-soft" style={{ marginInlineStart: "auto" }} onClick={() => setAsk({ kind: "reopen" })}>
                      🔓 {tr("Reopen", "إعادة فتح")}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <b>🔓 {tr("Not approved", "غير معتمد")}</b>
                  <span>
                    {openRows.length} {tr("open difference(s)", "فرق مفتوح")}
                    {closure?.status === "open" ? ` · ${tr("reopened by", "أعاد فتحه")} ${closure.reopenedBy || "—"}: ${describeMark(closure, lang)}` : ""}
                    {focusKey ? ` · ${tr("approve from All branches", "الاعتماد من «كل الفروع»")}` : ""}
                  </span>
                  <button
                    className="dlx-btn dlx-primary"
                    style={{ marginInlineStart: "auto" }}
                    disabled={!canApprove || !canClose || saving}
                    title={!canApprove ? tr("Needs the “Approve a month” permission", "يحتاج صلاحية «اعتماد الشهر»") : ""}
                    onClick={() => setAsk({ kind: "approve", snapshot: nowSnapshot })}
                  >
                    ✅ {tr("Approve month", "اعتماد الشهر")}
                  </button>
                </>
              )}
            </div>
          )}
        </section>

        {/* ── B: headline ── */}
        {!loading && (odooRows.length > 0 || mineRows.length > 0) && (
          <section className={`dlx-card${folded.B ? " dlx-folded" : ""}`}>
            <div className="dlx-cardHead">
              {foldBtn("B")}
              <span className="dlx-step">B</span>
              <div className="dlx-foldTitle" onClick={() => toggleFold("B")}>
                <h2>{isAr ? monthLabelAr(period) : monthLabel(period)}{focusKey ? ` · ${focusLabel}` : ""} — {tr("headline", "النتيجة العامة")}</h2>
                <p>
                  {folded.B
                    ? `${tr("Month match", "مطابقة الشهر")} ${month.totals.product.matchRate}% · ${tr("open", "مفتوح")} ${openRows.length} · ${tr("qty differs", "فرق كمية")} ${t.qtyDiff} · ${tr("Odoo only", "أودو فقط")} ${t.odooOnly} · ${tr("ours only", "لدينا فقط")} ${t.returnsOnly}${t.byFam.length ? ` · ${t.byFam.map((f) => `${f.fam} ${signed(f.diff)}`).join(" · ")}` : ""}`
                    : tr("The month verdict first; the day figures explain it.", "حكم الشهر أولاً، وأرقام الأيام تشرحه.")}
                </p>
              </div>
            </div>

            <div className="dlx-kpis">
              <Kpi
                label={tr("Month match (products)", "مطابقة الشهر (أصناف)")}
                value={`${month.totals.product.matchRate}%`}
                tone={month.totals.product.matchRate >= 80 ? "green" : month.totals.product.matchRate >= 60 ? "amber" : "red"}
                sub={`${month.totals.product.match} / ${month.totals.product.rows} · ${tr("by day", "باليوم")} ${t.matchRate}%`}
              />
              <Kpi label={tr("Open differences", "فروقات مفتوحة")} value={openRows.length} tone={openRows.length ? "red" : "green"} sub={tr("not reviewed, not corrected", "غير مُراجَعة وغير مصحَّحة")} />
              <Kpi label={tr("Quantity differs", "فرق بالكمية")} value={t.qtyDiff} tone="amber" />
              <Kpi label={tr("Only in Odoo", "في أودو فقط")} value={t.odooOnly} tone="red" sub={tr("destroyed, never returned", "أُعدم ولم يُرتجع")} />
              <Kpi label={tr("Only in ours", "لدينا فقط")} value={t.returnsOnly} tone="blue" sub={tr("returned, never posted", "أُرتجع ولم يُرحّل")} />
              <Kpi label={tr("Paired across days", "طوبق بفارق أيام")} value={t.shifted} tone="slate" sub={dayWindow ? `±${dayWindow}` : tr("off", "متوقف")} />
              <Kpi
                label={tr("Source lines", "السطور المصدر")}
                value={`${t.odooLines} / ${t.mineLines}`}
                tone="teal"
                sub={`Odoo / ${tr("ours", "لدينا")}`}
              />
            </div>

            <div className="dlx-bar" title={barParts.map((p) => `${p.label}: ${p.n}`).join(" · ")}>
              {barParts.map((p) => (
                <i key={p.label} style={{ width: `${(p.n / barTotal) * 100}%`, background: p.color }} />
              ))}
            </div>
            <div className="dlx-legend">
              {t.byFam.map((f) => (
                <Pill key={f.fam} tone="slate" title={tr("Odoo total vs our total for this unit family", "إجمالي أودو مقابل إجمالينا لهذه الوحدة")}>
                  {f.fam}: Odoo {fmt3(f.odoo)} · {tr("ours", "لدينا")} {fmt3(f.mine)} · {signed(f.diff)}
                </Pill>
              ))}
            </div>
            {/* The three marks are easy to confuse — say once what each means. */}
            <div className="dlx-legendStates">
              <span>✓ {tr("Reviewed = the difference is accepted, with a reason", "مُراجَع = الفرق مقبول مع ذكر السبب")}</span>
              <span>✔ {tr("Corrected = fixed at the source (Odoo or the return)", "مصحَّح = تم تصحيحه في المصدر (أودو أو المرتجع)")}</span>
              <span>⊘ {tr("Excluded = the product is never reconciled", "مستثنى = الصنف لا يدخل المطابقة")}</span>
            </div>
          </section>
        )}

        {/* ── C: the comparison itself ── */}
        <section className={`dlx-card${folded.C ? " dlx-folded" : ""}`}>
          <div className="dlx-cardHead">
            {foldBtn("C")}
            <span className="dlx-step">C</span>
            <div className="dlx-foldTitle" onClick={() => toggleFold("C")}>
              <h2>
                {view === "month" ? tr("The whole month — per product, per branch", "الشهر كاملاً — لكل صنف ولكل فرع")
                  : view === "days" ? tr("Day by day, product by product", "يوماً بيوم، صنفاً بصنف")
                    : view === "audit" ? tr("Audit tools", "أدوات التدقيق")
                      : tr("Findings", "الاستنتاجات")}
              </h2>
              <p>
                {view === "month" ? tr("Reconcile the month first, then open the days of any line that differs with 📅.", "طابق الشهر أولاً، ثم افتح أيام أي سطر مختلف بزر 📅.")
                  : view === "days" ? tr("Click a line to see its source on both sides.", "اضغط أي سطر لترى مصدره من الجهتين.")
                    : view === "audit" ? tr("Aging, carried items, trend, patterns, causes and the audit trail.", "عمر الفروقات، البنود المُرحّلة، الاتجاه، الأنماط، الأسباب وسجل التدقيق.")
                      : tr("The month's conclusions, written out.", "استنتاجات الشهر مكتوبة.")}
              </p>
            </div>
            <div className="dlx-headRight">
              <button
                className="dlx-btn dlx-soft"
                onClick={() => setFolded(folded.A && folded.B ? {} : { A: true, B: true })}
                title={tr("Fold the sections above so the table has the screen", "طي الأقسام العلوية ليأخذ الجدول الشاشة")}
              >
                {folded.A && folded.B ? `⤓ ${tr("Show all sections", "إظهار كل الأقسام")}` : `⤒ ${tr("Table only", "الجدول فقط")}`}
              </button>
              <Segmented
                value={view}
                onChange={(v) => { setView(v); if (folded.C) toggleFold("C"); }}
                options={[
                  { value: "month", label: `📆 ${tr("Whole month", "الشهر كاملاً")}` },
                  { value: "days", label: `📅 ${tr("Days", "الأيام")}` },
                  { value: "audit", label: `🛡 ${tr("Audit", "التدقيق")}${openRows.length + carried.length ? ` (${openRows.length + carried.length})` : ""}` },
                  { value: "findings", label: `🔎 ${tr("Findings", "الاستنتاجات")}${findings.length ? ` (${findings.length})` : ""}` },
                ]}
              />
            </div>
          </div>

          {view === "month" && (
            <MonthlyReconciliation
              month={month}
              period={period}
              reviewed={reviewed}
              onToggleReviewed={toggleReviewedKey}
              comments={comments}
              onAddComment={addComment}
              onDeleteComment={deleteComment}
              corrected={corrected}
              onToggleCorrected={(key, label, snap) => toggleCorrected(key, key, label, snap)}
              onExclude={excludeProduct}
              onOpenDays={openDays}
              renderStory={renderStory}
              onCompareDays={(row, by) => setDayCompare({ row, by })}
              locked={locked}
            />
          )}

          {view === "audit" && (
            <AuditView
              period={period}
              today={today}
              openRows={openRows}
              cmpRows={cmp.rows}
              carried={carried}
              closures={closures}
              history={history}
              reasons={reasons}
              locked={saving}
              onResolveCarried={(item) => setAsk({ kind: "resolve", item })}
              onOpenDay={openDay}
              onSendBranch={sendBranch}
              branchOptions={Array.from(new Set(openRows.flatMap((r) => r.branches))).filter(Boolean).sort()}
            />
          )}

          {view === "days" && (
            <>
              <div className="dlx-tools">
                <Segmented
                  value={scope}
                  onChange={setScope}
                  options={[
                    { value: "day", label: tr("One day", "يوم واحد") },
                    { value: "week", label: tr("This week", "هذا الأسبوع") },
                    { value: "all", label: `${tr("All", "الكل")} ${cmp.rows.length}` },
                  ]}
                />
                <SearchInput value={query} onChange={setQuery} placeholder={tr("Code, name, Odoo reference, transfer no.…", "كود، اسم، مرجع أودو، رقم التحويل…")} hint="/" />
                <select className="dlx-iconBtn" value={daySort} onChange={(e) => setDaySort(e.target.value)}>
                  <option value="status">↕ {tr("Date, then worst first", "التاريخ ثم الأسوأ")}</option>
                  <option value="gap">↕ {tr("Biggest gap first", "الأكبر فرقاً أولاً")}</option>
                  <option value="code">↕ {tr("Product code", "كود الصنف")}</option>
                  <option value="product">↕ {tr("Product name", "اسم الصنف")}</option>
                  <option value="branch">↕ {tr("Branch", "الفرع")}</option>
                </select>
                <select className="dlx-iconBtn" value={minGap} onChange={(e) => setMinGap(Number(e.target.value))} title={tr("Hide differences smaller than this", "إخفاء الفروقات الأصغر من هذا")}>
                  <option value={0}>{tr("Gap: any size", "الفرق: أي حجم")}</option>
                  {[0.5, 1, 5, 10, 25].map((g) => <option key={g} value={g}>{tr("Gap", "الفرق")} ≥ {g}</option>)}
                </select>
                <select className="dlx-iconBtn" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
                  <option value="all">{tr("All branches", "كل الفروع")}</option>
                  {branchOptions.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
                <select className="dlx-iconBtn" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
                  <option value="all">{tr("Any register", "أي سجل")}</option>
                  {SOURCES.map((k) => <option key={k} value={k}>{srcLabel(k)}</option>)}
                </select>
                <Toggle checked={dayDiffOnly} onChange={setDayDiffOnly} label={tr("Differences only", "المختلف فقط")} />
                <Toggle checked={unreviewedOnly} onChange={setUnreviewedOnly} label={tr("Open issues only", "المفتوح فقط")} />
                {(query || statusFilter !== "all" || branchFilter !== "all" || sourceFilter !== "all" || unreviewedOnly || dayDiffOnly || minGap > 0) && (
                  <button
                    className="dlx-btn dlx-soft"
                    onClick={() => {
                      setQuery(""); setStatusFilter("all"); setBranchFilter("all");
                      setSourceFilter("all"); setUnreviewedOnly(false); setDayDiffOnly(false); setMinGap(0);
                    }}
                  >
                    ✕ {tr("Clear filters", "مسح الفلاتر")}
                  </button>
                )}
              </div>

              <div className="dlx-tools">
                <div className="dlx-legend" style={{ margin: 0 }}>
                  {[
                    { k: "all", label: tr("All", "الكل"), n: scopedCounts.all, tone: "slate" },
                    { k: DAY_STATUS.MATCH, label: statusLabel(DAY_STATUS.MATCH), n: scopedCounts[DAY_STATUS.MATCH], tone: "green" },
                    { k: DAY_STATUS.QTY_DIFF, label: statusLabel(DAY_STATUS.QTY_DIFF), n: scopedCounts[DAY_STATUS.QTY_DIFF], tone: "amber" },
                    { k: DAY_STATUS.ODOO_ONLY, label: statusLabel(DAY_STATUS.ODOO_ONLY), n: scopedCounts[DAY_STATUS.ODOO_ONLY], tone: "red" },
                    { k: DAY_STATUS.RETURNS_ONLY, label: statusLabel(DAY_STATUS.RETURNS_ONLY), n: scopedCounts[DAY_STATUS.RETURNS_ONLY], tone: "blue" },
                    { k: "shifted", label: tr("Paired across days", "بفارق أيام"), n: scopedCounts.shifted, tone: "violet" },
                    { k: "unit", label: tr("≠ unit", "≠ وحدة"), n: scopedCounts.unit, tone: "violet" },
                    { k: "corrected", label: `✔ ${tr("Corrected", "مصحَّح")}`, n: scopedCounts.corrected, tone: "green" },
                  ].map((c) => (
                    <Pill
                      key={c.k}
                      tone={statusFilter === c.k ? c.tone : "slate"}
                      onClick={() => setStatusFilter(statusFilter === c.k && c.k !== "all" ? "all" : c.k)}
                    >
                      {statusFilter === c.k ? "● " : ""}{c.label} · {c.n}
                    </Pill>
                  ))}
                </div>
              </div>

              <DailyChart
                tr={tr}
                days={cmp.days}
                selected={selectedDate}
                onPick={(d) => { setSelectedDate(d); setScope("day"); }}
              />

              <div className={`dlx-split ${treeHidden ? "closed" : "open"}`}>
                <DateTree
                  dates={cmp.days.map((d) => d.date)}
                  selected={selectedDate}
                  onSelect={(d) => { setSelectedDate(d); setScope("day"); }}
                  hidden={treeHidden}
                  onToggleHidden={setTreeHidden}
                  title={tr("Comparison days", "أيام المقارنة")}
                  meta={(d) => {
                    const g = dayIndex.get(d);
                    if (!g) return { count: 0, tone: "slate" };
                    const tone = g.odooOnly ? "red" : g.qtyDiff ? "amber" : g.returnsOnly ? "blue" : "green";
                    return {
                      count: g.issues || g.rows,
                      tone,
                      hint: `${g.rows} · ${g.match} ${statusLabel(DAY_STATUS.MATCH)} · ${g.qtyDiff} ${statusLabel(DAY_STATUS.QTY_DIFF)} · ${g.odooOnly} ${statusLabel(DAY_STATUS.ODOO_ONLY)} · ${g.returnsOnly} ${statusLabel(DAY_STATUS.RETURNS_ONLY)}`,
                    };
                  }}
                  footer={
                    <div className="dlx-legend">
                      <Pill tone="green">{tr("clean day", "يوم سليم")}</Pill>
                      <Pill tone="amber">{tr("qty gap", "فرق كمية")}</Pill>
                      <Pill tone="red">{tr("missing", "ناقص")}</Pill>
                    </div>
                  }
                />

                <div className="dlx-panel">
                  <div className="dlx-panelHead">
                    {scope !== "all" && (
                      <span style={{ display: "inline-flex", gap: 4 }}>
                        <button className="dlx-iconBtn" onClick={() => stepDay(-1)} title="↑">◀</button>
                        <button className="dlx-iconBtn" onClick={() => stepDay(1)} title="↓">▶</button>
                      </span>
                    )}
                    <h3>
                      {scope === "day"
                        ? selectedDate ? `${formatDMY(selectedDate)} — ${visibleRows.length} ${tr("line(s)", "سطر")}` : tr("Pick a day", "اختر يوماً")
                        : scope === "week" && weekRange
                          ? `${formatDMY(weekRange.from)} → ${formatDMY(weekRange.to)} — ${visibleRows.length} ${tr("line(s)", "سطر")}`
                          : `${monthLabel(period)} — ${visibleRows.length} ${tr("line(s)", "سطر")}`}
                    </h3>
                    {scope === "day" && dayIndex.get(selectedDate) && (
                      <Pill tone={dayIndex.get(selectedDate).issues ? "amber" : "green"}>
                        {Math.round((dayIndex.get(selectedDate).match / Math.max(1, dayIndex.get(selectedDate).rows)) * 100)}% {statusLabel(DAY_STATUS.MATCH)}
                      </Pill>
                    )}
                    <button className="dlx-btn dlx-soft" onClick={nextIssueDay} disabled={!issueDays.length} title={`n — ${issueDays.length}`}>
                      ⏭ {tr("Next issue day", "يوم المشكلة التالي")}
                    </button>
                    <button className="dlx-btn dlx-soft" onClick={toggleAllRows} disabled={!visibleRows.length}>
                      {allExpanded ? `▴ ${tr("Collapse all", "طي الكل")}` : `▾ ${tr("Expand all", "فتح الكل")}`}
                    </button>
                    <button
                      className="dlx-btn dlx-soft"
                      onClick={reviewAllVisible}
                      disabled={locked || !visibleRows.some((r) => r.status !== DAY_STATUS.MATCH && !reviewed[reviewKeyOf(r)])}
                      title={tr("Mark every open difference on screen as reviewed, with one reason", "تعليم كل الفروقات المفتوحة الظاهرة كمُراجَعة بسبب واحد")}
                    >
                      ☑ {tr("Review all on screen", "مراجعة كل الظاهر")}
                    </button>
                    <div className="dlx-sp">
                      {scope === "day" && dayIndex.get(selectedDate)?.byFam.map((f) => (
                        <Pill key={f.fam} tone={Math.abs(f.diff) < 0.005 ? "green" : "amber"}>
                          {f.fam}: {fmt3(f.odoo)} → {fmt3(f.mine)} ({signed(f.diff)})
                        </Pill>
                      ))}
                    </div>
                  </div>

                  {visibleRows.length === 0 ? (
                    <EmptyState
                      icon="⚖️"
                      title={cmp.rows.length ? tr("Nothing matches these filters", "لا شيء يطابق هذه الفلاتر") : tr("Nothing to compare yet", "لا يوجد ما يُقارن بعد")}
                      hint={cmp.rows.length ? tr("Clear a filter, or pick another day.", "امسح فلتراً أو اختر يوماً آخر.") : tr("Import an Odoo month first.", "استورد شهر أودو أولاً.")}
                    />
                  ) : (
                    <div className="dlx-tableWrap">
                      <table className="dlx-table">
                        <thead>
                          <tr>
                            <th />
                            <th>{tr("DATE", "التاريخ")}</th>
                            <th>{tr("CODE", "الكود")}</th>
                            <th>{tr("PRODUCT", "الصنف")}</th>
                            <th>{tr("BRANCH / CUSTOMER", "الفرع / العميل")}</th>
                            <th>{tr("REGISTER", "السجل")}</th>
                            <th>{tr("UNIT", "الوحدة")}</th>
                            <th className="num">ODOO</th>
                            <th className="num">{tr("OURS", "لدينا")}</th>
                            <th className="num">{tr("DIFFERENCE", "الفرق")}</th>
                            <th>{tr("STATUS", "الحالة")}</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {visibleRows.map((r) => {
                            const open = !!expanded[r.key];
                            const rev = reviewed[reviewKeyOf(r)];
                            return (
                              <React.Fragment key={r.key}>
                                <tr className={open ? "open" : ""}>
                                  <td>
                                    <button className="dlx-rowBtn" onClick={() => toggleRow(r.key)}>
                                      {open ? "▾" : "▸"}
                                    </button>
                                  </td>
                                  <td>
                                    {formatDMY(r.date)}
                                    {r.shiftDays ? (
                                      <Pill tone="violet" title={`${tr("Our entry is dated", "تاريخ سطرنا")} ${r.mineDate}`}>
                                        {r.shiftDays > 0 ? `+${r.shiftDays}d` : `${r.shiftDays}d`}
                                      </Pill>
                                    ) : null}
                                    {r.datedByChange ? (
                                      <Pill tone="blue" title={tr("Dated by the day the action was changed", "مؤرّخ بيوم تغيير الإجراء")}>↻</Pill>
                                    ) : null}
                                  </td>
                                  <td className="mono">{r.code || "—"}</td>
                                  <td className="wrap">
                                    {r.product}
                                    {commentCount(comments, dayCommentKey(r)) > 0 && (
                                      <Pill tone="teal" onClick={() => toggleRow(r.key)}>
                                        💬 {commentCount(comments, dayCommentKey(r))}
                                      </Pill>
                                    )}
                                  </td>
                                  <td className="wrap">
                                    {r.branches.map((b) => <Pill key={b} tone="teal">{b}</Pill>)}
                                    {r.customers.slice(0, 3).map((c) => <Pill key={c} tone="violet">{c}</Pill>)}
                                    {r.customers.length > 3 && <Pill tone="violet">+{r.customers.length - 3}</Pill>}
                                    {!r.branches.length && !r.customers.length && "—"}
                                  </td>
                                  <td>
                                    {r.sources.length
                                      ? r.sources.map((k) => (
                                          <Pill key={k} tone={SOURCE_META[k].tone} title={srcLabel(k)}>
                                            {SOURCE_META[k].mark}
                                          </Pill>
                                        ))
                                      : <span className="dlx-muted">—</span>}
                                  </td>
                                  <td>
                                    {r.units.join(" / ") || r.fam}
                                    {r.unitMismatch && <Pill tone="violet">≠</Pill>}
                                  </td>
                                  <td className="num">{fmt3(r.odooQty)}</td>
                                  <td className="num">{fmt3(r.mineQty)}</td>
                                  <td className={`num ${r.diff > 0 ? "pos" : r.diff < 0 ? "neg" : ""}`}>{signed(r.diff)}</td>
                                  <td>
                                    <Pill tone={STATUS_TONE[r.status]}>{DAY_STATUS_META[r.status].icon} {statusLabel(r.status)}</Pill>
                                    {(() => {
                                      const near = counterpartOf(r);
                                      if (!near || Math.abs(near.gap) > 10) return null;
                                      const side = near.row.status === DAY_STATUS.ODOO_ONLY ? "Odoo" : tr("ours", "لدينا");
                                      return (
                                        <Pill
                                          tone="violet"
                                          title={tr(
                                            `Same product on the other side on ${formatDMY(near.row.date)} — probably the same event, ${Math.abs(near.gap)} day(s) apart. Click to open that day.`,
                                            `نفس الصنف في الطرف الآخر بتاريخ ${formatDMY(near.row.date)} — غالباً نفس الحدث بفارق ${Math.abs(near.gap)} يوم. اضغط لفتح اليوم.`
                                          )}
                                          onClick={() => { setSelectedDate(near.row.date); setScope("day"); }}
                                        >
                                          ↔ {side} {formatDMY(near.row.date).slice(0, 5)} ({near.gap > 0 ? "+" : ""}{near.gap}d)
                                        </Pill>
                                      );
                                    })()}
                                    {rev && <Pill tone="green" title={markTitle(rev, tr("Reviewed", "مُراجَع"))}>✓ {rev.reason ? reasonLabel(rev.reason, lang) : tr("reviewed", "مُراجَع")}</Pill>}
                                    <CorrectedMark mark={corrected[dayCommentKey(r)]} nowDiff={r.diff} eps={cmp.tolerance} />
                                  </td>
                                  <td style={{ whiteSpace: "nowrap" }}>
                                    {(r.status !== DAY_STATUS.MATCH || corrected[dayCommentKey(r)]) &&
                                      correctBtn(dayCommentKey(r), `${r.code || r.product} on ${formatDMY(r.date)}`, r)}
                                    {r.status !== DAY_STATUS.MATCH && (
                                      <button
                                        className={rev ? "dlx-undo" : "dlx-iconBtn"}
                                        disabled={locked}
                                        title={rev ? markTitle(rev, tr("Reviewed — click to reopen", "مُراجَع — اضغط لإعادة الفتح")) : tr("Mark as reviewed, with a reason", "تعليم كمُراجَع مع السبب")}
                                        onClick={() => toggleReviewed(r)}
                                      >
                                        {rev ? "✓" : "☐"}
                                      </button>
                                    )}
                                    <button
                                      className="dlx-del"
                                      disabled={locked}
                                      title={tr(`Leave ${r.code || r.product} out of the comparison`, `استثناء ${r.code || r.product} من المطابقة`)}
                                      onClick={() => excludeProduct(r)}
                                    >
                                      ⊘
                                    </button>
                                  </td>
                                </tr>

                                {open && (
                                  <tr className="dlx-sub">
                                    <td colSpan={12}>
                                      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))" }}>
                                        <div>
                                          <strong>{tr("Odoo file", "ملف أودو")} — {r.odooLines.length}</strong>
                                          <table className="dlx-subTable">
                                            <thead>
                                              <tr><th>{tr("Date", "التاريخ")}</th><th>{tr("Branch", "الفرع")}</th><th>{tr("Reference", "المرجع")}</th><th className="num">{tr("Qty", "الكمية")}</th><th>{tr("Unit", "الوحدة")}</th></tr>
                                            </thead>
                                            <tbody>
                                              {r.odooLines.length === 0 ? (
                                                <tr><td colSpan={5}>{tr("Nothing in the Odoo file.", "لا شيء في ملف أودو.")}</td></tr>
                                              ) : r.odooLines.map((l, i) => (
                                                <tr key={i}>
                                                  <td>{formatDMY(l.date)}</td>
                                                  <td>{l.branch || "—"}</td>
                                                  <td className="mono">{l.ref || "—"}</td>
                                                  <td className="num">{fmt3(l.qty)}</td>
                                                  <td>{l.uom}</td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                        <div>
                                          <strong>{tr("Our registers", "سجلاتنا")} — {r.mineLines.length}</strong>
                                          <table className="dlx-subTable">
                                            <thead>
                                              <tr><th>{tr("Date", "التاريخ")}</th><th>{tr("Register", "السجل")}</th><th>{tr("Branch / customer", "الفرع / العميل")}</th><th>{tr("Action", "الإجراء")}</th><th>{tr("Transfer", "التحويل")}</th><th className="num">{tr("Qty", "الكمية")}</th><th>{tr("Unit", "الوحدة")}</th><th>📷</th><th>{tr("Remarks", "ملاحظات")}</th></tr>
                                            </thead>
                                            <tbody>
                                              {r.mineLines.length === 0 ? (
                                                <tr><td colSpan={9}>{tr("Nothing of ours records this product being destroyed.", "لا يوجد في سجلاتنا إعدام لهذا الصنف.")}</td></tr>
                                              ) : r.mineLines.map((l, i) => (
                                                <tr key={i}>
                                                  <td title={
                                                    l.refMatch
                                                      ? tr(`Paired with Odoo ${l.refMatch} by the voucher no. in the remarks${l.refFromDate ? ` — written on ${formatDMY(l.refFromDate)}` : ""}`, `مطابق مع أودو ${l.refMatch} برقم السند بالملاحظات${l.refFromDate ? ` — مكتوب بتاريخ ${formatDMY(l.refFromDate)}` : ""}`)
                                                      : l.dateFrom === "late"
                                                      ? tr(`Action changed on ${formatDMY(l.changedAt)} — too late to be the decision day, so the report date is kept`, `تغيّر الإجراء بتاريخ ${formatDMY(l.changedAt)} — متأخر جداً ليكون يوم القرار، فبقي تاريخ التقرير`)
                                                      : l.dateFrom === "report" ? "" : `${tr("report dated", "تاريخ التقرير")} ${formatDMY(l.reportDate)}`
                                                  }>
                                                    {formatDMY(l.date)}{l.refMatch ? " 🔗" : l.dateFrom === "late" ? " ✎" : l.dateFrom !== "report" ? " ↻" : ""}
                                                  </td>
                                                  <td>{SOURCE_META[l.source]?.mark} {srcLabel(l.source)}</td>
                                                  <td>{l.customer || l.branch || "—"}</td>
                                                  <td>{l.action}</td>
                                                  <td className="mono">{l.transferNo || "—"}</td>
                                                  <td className="num">{fmt3(l.qty)}</td>
                                                  <td>{l.uom}</td>
                                                  <td>{Number(l.images) > 0 ? l.images : "—"}</td>
                                                  <td>{l.remarks || "—"}</td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                      <div style={{ marginTop: 8 }}>
                                        <CommentThread
                                          title={`${tr("Comments on", "تعليقات على")} ${r.code || r.product} — ${formatDMY(r.date)}`}
                                          list={comments[dayCommentKey(r)]}
                                          onAdd={(text, images) => addComment(dayCommentKey(r), text, { images, code: r.code, product: r.product })}
                                          onDelete={(id) => deleteComment(dayCommentKey(r), id)}
                                        />
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                        {/* One total per unit family: kilos never add to plates. */}
                        <tfoot>
                          {visibleFamTotals.map((f) => (
                            <tr key={f.fam}>
                              <td colSpan={7}>{tr("Total", "الإجمالي")} {f.fam} — {f.lines}</td>
                              <td className="num">{fmt3(f.odoo)}</td>
                              <td className="num">{fmt3(f.mine)}</td>
                              <td className={`num ${f.diff > 0 ? "pos" : f.diff < 0 ? "neg" : ""}`}>{signed(f.diff)}</td>
                              <td />
                              <td />
                            </tr>
                          ))}
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {view === "findings" && (
            findings.length === 0 ? (
              <EmptyState icon="🔎" title={tr("Nothing worth reporting yet", "لا يوجد ما يستحق الذكر بعد")} hint={tr("Pick an imported month first.", "اختر شهراً مستورداً أولاً.")} />
            ) : (
              <div className="dlx-findings">
                {findings.map((f, i) => (
                  <div key={i} className={`dlx-finding dlx-fi-${f.tone}`}>
                    <strong>{f.title}</strong>
                    <p>{f.detail}</p>
                  </div>
                ))}
              </div>
            )
          )}
        </section>

        <div className="dlx-footer">Built by Eng. Mohammed Abdullah</div>
      </div>

      {confirm && (
        <div className="dlx-modalWrap" role="dialog" aria-modal="true">
          <div className="dlx-modal">
            <h4>{confirm.title}</h4>
            <p>{confirm.body}</p>
            <div className="dlx-modalBtns">
              <button className="dlx-btn dlx-soft" onClick={() => setConfirm(null)}>{tr("Cancel", "إلغاء")}</button>
              <button
                className="dlx-btn dlx-danger"
                onClick={async () => {
                  const fn = confirm.onYes;
                  setConfirm(null);
                  await fn?.();
                }}
              >
                {confirm.yesLabel || tr("Yes", "نعم")}
              </button>
            </div>
          </div>
        </div>
      )}

      {askProps && <ReasonModal key={ask.kind + (ask.key || ask.label || "")} {...askProps} onCancel={() => setAsk(null)} onConfirm={submitAsk} />}

      <BranchLetter letter={letter} onClose={() => setLetter(null)} />

      {dayCompare && (
        <DayCompareModal
          row={dayCompare.row}
          by={dayCompare.by}
          period={period}
          odooRows={odooFocus}
          mineRows={mineFocus}
          tolerance={tolerance}
          exclude={excludeKeys}
          onClose={() => setDayCompare(null)}
          onOpenDay={(d) => { const r = dayCompare.row; setDayCompare(null); openDay(d, r.all ? "" : r.code || r.product); }}
        />
      )}
    </div>
  );
}
