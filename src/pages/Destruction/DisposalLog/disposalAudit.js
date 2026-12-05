// src/pages/Destruction/DisposalLog/disposalAudit.js
//
// The audit layer of the disposal reconciliation — pure helpers, no React.
//
// What an auditor needs from the compare page beyond "the numbers differ":
//   • every acceptance (reviewed / corrected / excluded) carries a REASON
//     from a fixed list, so differences can be counted by cause;
//   • nothing is silently undone — every mark, unmark, exclusion, settings
//     change, approval and reopening is appended to an audit trail;
//   • an exclusion is scoped (this month, or every month) instead of quietly
//     hiding a product forever;
//   • the comparison RULES are one shared set on the server, so two people
//     looking at the same month see the same figures;
//   • a month can be APPROVED: its figures are frozen in a snapshot, the page
//     goes read-only for it, and a later change to the data is flagged
//     against that snapshot.
//
// Everything lives in the one `disposal_compare_config` row the page already
// reads (beside exclusions, review notes, comments and corrected marks).

import { DAY_STATUS, DISPOSAL_ACTIONS, SOURCES, NO_BRANCH_LABEL, branchKeyOf, normKey, num, productCodeKey, safeArr, unitFamily } from "./disposalLogOptions";

/* ============================================================
   reasons
   ============================================================ */
/** Why a difference is acceptable / what caused it. Fixed list = countable. */
export const REVIEW_REASONS = [
  { id: "posting_lag",   en: "Posted on another day (timing)",           ar: "ترحيل بيوم مختلف (توقيت)" },
  { id: "unit",          en: "Unit difference (KG / PCS / PLATE)",       ar: "اختلاف وحدة القياس" },
  { id: "not_recorded",  en: "Return not recorded by the branch",        ar: "المرتجع لم يُسجَّل من الفرع" },
  { id: "not_posted",    en: "Not posted in Odoo yet",                   ar: "لم يُرحَّل في أودو بعد" },
  { id: "transfer",      en: "Transfer between branches / kitchen",      ar: "تحويل بين الفروع / المطبخ" },
  { id: "wrong_code",    en: "Wrong product code on one side",           ar: "كود صنف خاطئ في أحد الطرفين" },
  { id: "qty_typo",      en: "Quantity typed wrong",                     ar: "خطأ في إدخال الكمية" },
  { id: "odoo_rule",     en: "Odoo posts it under its own rule",         ar: "أودو يرحّله بقاعدة خاصة" },
  { id: "consumable",    en: "Consumable / never reconciled",            ar: "مستهلكات / لا تُطابق" },
  { id: "other",         en: "Other (write the reason)",                 ar: "سبب آخر (اكتب السبب)" },
];

/** What was fixed — for the "corrected" mark. */
export const CORRECTION_REASONS = [
  { id: "odoo_reversed", en: "Voucher corrected / reversed in Odoo",     ar: "تصحيح / عكس السند في أودو" },
  { id: "return_edited", en: "Return quantity or code edited",           ar: "تعديل الكمية أو الكود في المرتجع" },
  { id: "return_added",  en: "Missing return added",                     ar: "إضافة المرتجع الناقص" },
  { id: "action_fixed",  en: "Return action changed",                    ar: "تعديل إجراء المرتجع" },
  { id: "other",         en: "Other (write what was fixed)",             ar: "أخرى (اكتب ما تم تصحيحه)" },
];

export const EXCLUDE_REASONS = [
  { id: "consumable",    en: "Consumable / packaging",                   ar: "مستهلكات / تغليف" },
  { id: "odoo_rule",     en: "Odoo posts it under its own rule",         ar: "أودو يرحّله بقاعدة خاصة" },
  { id: "not_returned",  en: "Never goes through returns",               ar: "لا يمر عبر المرتجعات أصلاً" },
  { id: "other",         en: "Other (write the reason)",                 ar: "سبب آخر (اكتب السبب)" },
];

const ALL_REASONS = new Map(
  [...REVIEW_REASONS, ...CORRECTION_REASONS, ...EXCLUDE_REASONS].map((r) => [r.id, r])
);

/** Readable reason, whatever list it came from; falls back to the raw text. */
export function reasonLabel(id, lang = "en") {
  const r = ALL_REASONS.get(id);
  if (!r) return id ? String(id) : "";
  return lang === "ar" ? r.ar : r.en;
}

/** "Unit difference — note" / just the note for legacy marks without a code. */
export function describeMark(mark, lang = "en") {
  if (!mark) return "";
  const r = mark.reason ? reasonLabel(mark.reason, lang) : "";
  const n = String(mark.note || "").trim();
  if (r && n) return `${r} — ${n}`;
  return r || n;
}

/* ============================================================
   audit trail
   ============================================================ */
/* Bounded: the config row is read before every write, so it must stay light. */
export const HISTORY_CAP = 1500;

/** Append one event (newest last) and keep the trail bounded. */
export function appendHistory(history, event) {
  const list = safeArr(history).concat([{ ...event, at: event.at || new Date().toISOString() }]);
  return list.length > HISTORY_CAP ? list.slice(list.length - HISTORY_CAP) : list;
}

/** Events that touch a given month (keys and explicit period both count). */
export function historyOfPeriod(history, period) {
  if (!period) return safeArr(history);
  return safeArr(history).filter((h) => {
    if (h.period === period) return true;
    const k = String(h.key || "");
    if (k.startsWith(`M|${period}|`) || k.startsWith(`P|${period}|`)) return true;
    if (k.startsWith(`D|${period}-`) || k.startsWith(`${period}-`)) return true;
    return h.action === "settings";
  });
}

export const HISTORY_LABELS = {
  review:      { en: "Reviewed",              ar: "مراجعة" },
  unreview:    { en: "Review removed",        ar: "إلغاء مراجعة" },
  correct:     { en: "Marked corrected",      ar: "تم التصحيح" },
  uncorrect:   { en: "Corrected mark removed", ar: "إلغاء التصحيح" },
  exclude:     { en: "Product excluded",      ar: "استثناء صنف" },
  unexclude:   { en: "Exclusion removed",     ar: "إلغاء الاستثناء" },
  settings:    { en: "Rules changed",         ar: "تغيير القواعد" },
  approve:     { en: "Month approved",        ar: "اعتماد الشهر" },
  reopen:      { en: "Month reopened",        ar: "إعادة فتح الشهر" },
  resolve:     { en: "Carried item resolved", ar: "إغلاق بند مُرحّل" },
};

/* ============================================================
   scoped exclusions
   ============================================================ */
/** Is this exclusion in force for the month? Old entries (no scope) = all months. */
export function exclusionApplies(e, period) {
  if (!e) return false;
  if (e.scope === "month") return !!period && e.period === period;
  return true;
}

/** Lookup set of excluded product keys for one month. */
export function activeExcludeSet(list, period) {
  const s = new Set();
  for (const e of safeArr(list)) {
    if (!exclusionApplies(e, period)) continue;
    const k = productCodeKey(e?.code, e?.product) || normKey(e?.product);
    if (k) s.add(k);
  }
  return s;
}

export const sameExclusion = (a, b) =>
  String(a?.code || "") === String(b?.code || "") &&
  String(a?.product || "") === String(b?.product || "") &&
  String(a?.scope || "all") === String(b?.scope || "all") &&
  String(a?.scope === "month" ? a?.period : "") === String(b?.scope === "month" ? b?.period : "");

/* ============================================================
   shared comparison rules
   ============================================================ */
export const DEFAULT_SETTINGS = {
  dayWindow: 1,
  tolerance: 0.005,
  tolPct: 0,
  unitMode: "merge",
  useChangeDates: true,
  maxChangeLag: 7,
  matchByRef: true,
  splitByBranch: false,
  actions: DISPOSAL_ACTIONS,
  sources: SOURCES,
};

const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);

/** Server value → a complete, valid settings object. */
export function normalizeSettings(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const n = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const arr = (v, d, allowed) => {
    const list = Array.isArray(v) ? v.filter((x) => allowed.includes(x)) : null;
    return list && list.length ? list : d;
  };
  return {
    dayWindow: Math.max(0, Math.min(7, n(s.dayWindow, DEFAULT_SETTINGS.dayWindow))),
    tolerance: Math.max(0, n(s.tolerance, DEFAULT_SETTINGS.tolerance)),
    tolPct: Math.max(0, n(s.tolPct, DEFAULT_SETTINGS.tolPct)),
    unitMode: s.unitMode === "family" ? "family" : "merge",
    useChangeDates: s.useChangeDates === undefined ? true : !!s.useChangeDates,
    matchByRef: s.matchByRef === undefined ? true : !!s.matchByRef,
    maxChangeLag: Math.max(0, Math.min(90, n(s.maxChangeLag, DEFAULT_SETTINGS.maxChangeLag))),
    splitByBranch: !!s.splitByBranch,
    actions: arr(s.actions, DEFAULT_SETTINGS.actions, DISPOSAL_ACTIONS),
    sources: arr(s.sources, DEFAULT_SETTINGS.sources, SOURCES),
  };
}

const SETTING_TEXT = {
  dayWindow: (v) => (v ? `±${v} day(s)` : "same day"),
  tolerance: (v) => `qty ±${v}`,
  tolPct: (v) => (v ? `month ±${v}%` : "month % off"),
  unitMode: (v) => (v === "merge" ? "units merged" : "weight split from count"),
  useChangeDates: (v) => (v ? "dated by action change" : "dated by report"),
  matchByRef: (v) => (v ? "paired by voucher no." : "voucher no. ignored"),
  maxChangeLag: (v) => (v ? `later changes = corrections after ${v} day(s)` : "no limit on action-change dates"),
  splitByBranch: (v) => (v ? "day × branch × product" : "day × product"),
  actions: (v) => `actions: ${safeArr(v).join(", ")}`,
  sources: (v) => `registers: ${safeArr(v).join(", ")}`,
};

/** One line, human-readable — the rules a figure was produced under. */
export function settingsSummary(s) {
  const v = normalizeSettings(s);
  return SETTING_KEYS.map((k) => SETTING_TEXT[k](v[k])).join(" · ");
}

/** "dayWindow 1 → 2, …" for the audit trail; "" when nothing changed. */
export function settingsDiff(a, b) {
  const x = normalizeSettings(a);
  const y = normalizeSettings(b);
  return SETTING_KEYS.filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k]))
    .map((k) => `${SETTING_TEXT[k](x[k])} → ${SETTING_TEXT[k](y[k])}`)
    .join("; ");
}

/* ============================================================
   month approval
   ============================================================ */
/** Is a day/month row still an open difference? */
export function isOpenRow(r, reviewed, corrected, keys) {
  if (!r || r.status === DAY_STATUS.MATCH) return false;
  if (reviewed?.[keys.review(r)]) return false;
  if (corrected?.[keys.corrected(r)]) return false;
  return true;
}

/** What gets frozen when a month is approved. */
export function buildSnapshot({ cmp, month, settings, openRows, period, excluded = [] }) {
  const t = cmp?.totals || {};
  const p = month?.totals?.product || {};
  return {
    period,
    settings: normalizeSettings(settings),
    /* The exclusions in force, frozen too — a later "every month" exclusion
       must not quietly rewrite an approved month. */
    excluded: safeArr(excluded).map((e) => ({ code: e.code, product: e.product, scope: e.scope || "all", period: e.period || "", reason: e.reason || "" })),
    odooLines: t.odooLines || 0,
    mineLines: t.mineLines || 0,
    dayRows: t.rows || 0,
    dayMatch: t.match || 0,
    dayMatchRate: t.matchRate || 0,
    qtyDiff: t.qtyDiff || 0,
    odooOnly: t.odooOnly || 0,
    returnsOnly: t.returnsOnly || 0,
    monthRows: p.rows || 0,
    monthMatch: p.match || 0,
    monthMatchRate: p.matchRate || 0,
    open: safeArr(openRows).length,
    branches: safeArr(month?.branches).map((b) => ({
      branch: b.branchLabel,
      products: b.products,
      match: b.match,
      matchRate: b.matchRate,
      odooOnly: b.odooOnly,
      returnsOnly: b.returnsOnly,
    })),
    /* The open items carried into later months (bounded). */
    openItems: safeArr(openRows).slice(0, 400).map((r) => ({
      key: `${r.date}|${r.codeKey}|${r.fam}`,
      date: r.date,
      code: r.code,
      product: r.product,
      branches: r.branches,
      status: r.status,
      odooQty: r.odooQty,
      mineQty: r.mineQty,
      diff: r.diff,
      fam: r.fam,
    })),
  };
}

const SNAP_FIELDS = [
  ["odooLines", "Odoo lines"],
  ["mineLines", "our lines"],
  ["monthMatch", "products matched (month)"],
  ["monthRows", "products (month)"],
  ["dayMatch", "day lines matched"],
  ["dayRows", "day lines"],
];
/* "open" is left out on purpose: resolving a carried item after approval is
   the expected follow-up, not a change in the data. */

/** What moved since the approval: [] when the month still reads as approved. */
export function snapshotDrift(snap, now) {
  if (!snap || !now) return [];
  const out = [];
  for (const [k, label] of SNAP_FIELDS) {
    if (Number(snap[k] || 0) !== Number(now[k] || 0)) out.push({ field: k, label, was: snap[k] || 0, now: now[k] || 0 });
  }
  const sd = settingsDiff(snap.settings, now.settings);
  if (sd) out.push({ field: "settings", label: "rules", was: "", now: sd });
  return out;
}

/* ============================================================
   aging
   ============================================================ */
const dayNum = (iso) => Math.floor(Date.parse(`${String(iso).slice(0, 10)}T00:00:00Z`) / 86400000);

export const AGE_BUCKETS = [
  { id: "0-7",   max: 7,        tone: "green", en: "0–7 days",   ar: "0–7 أيام" },
  { id: "8-30",  max: 30,       tone: "amber", en: "8–30 days",  ar: "8–30 يوم" },
  { id: "31-60", max: 60,       tone: "red",   en: "31–60 days", ar: "31–60 يوم" },
  { id: "60+",   max: Infinity, tone: "red",   en: "Over 60 days", ar: "أكثر من 60 يوم" },
];

/** Days since a difference's date, against `today` (YYYY-MM-DD). */
export function ageDays(date, today) {
  if (!date || !today) return 0;
  return Math.max(0, dayNum(today) - dayNum(date));
}

export function bucketOf(age) {
  return AGE_BUCKETS.find((b) => age <= b.max) || AGE_BUCKETS[AGE_BUCKETS.length - 1];
}

/** Open items grouped into age buckets. */
export function agingSummary(items, today) {
  const out = AGE_BUCKETS.map((b) => ({ ...b, n: 0, items: [] }));
  for (const it of safeArr(items)) {
    const age = ageDays(it.date, today);
    const i = out.findIndex((b) => age <= b.max);
    const slot = out[i < 0 ? out.length - 1 : i];
    slot.n += 1;
    slot.items.push({ ...it, age });
  }
  for (const b of out) b.items.sort((a, z) => z.age - a.age);
  return out;
}

/** Items left open in earlier APPROVED months, not resolved since. */
export function carriedItems(closures, period, reviewed, corrected) {
  const out = [];
  for (const [p, c] of Object.entries(closures || {})) {
    if (!c || c.status !== "approved" || !(p < period)) continue;
    for (const it of safeArr(c.snapshot?.openItems)) {
      if (reviewed?.[it.key] || corrected?.[`D|${it.key}`]) continue;
      out.push({ ...it, period: p });
    }
  }
  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

/* ============================================================
   differences by cause
   ============================================================ */
/** Count accepted differences per reason, for one month. */
export function reasonBreakdown(reviewed, corrected, period) {
  const inMonth = (k) => {
    const s = String(k);
    return s.startsWith(`M|${period}|`) || s.startsWith(`${period}-`) || s.startsWith(`D|${period}-`) || s.startsWith(`P|${period}|`);
  };
  const m = new Map();
  const add = (kind, mark) => {
    const id = mark?.reason || "unspecified";
    const g = m.get(`${kind}|${id}`) || { kind, reason: id, n: 0 };
    g.n += 1;
    m.set(`${kind}|${id}`, g);
  };
  for (const [k, v] of Object.entries(reviewed || {})) if (inMonth(k)) add("reviewed", v);
  for (const [k, v] of Object.entries(corrected || {})) if (inMonth(k)) add("corrected", v);
  return [...m.values()].sort((a, b) => b.n - a.n);
}

/* ============================================================
   anomalies
   ============================================================ */
const median = (list) => {
  const a = [...list].sort((x, y) => x - y);
  if (!a.length) return 0;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
};

/**
 * Patterns an auditor looks for, from the day rows of one month:
 *   • frequent — the same product destroyed at the same branch on many days;
 *   • spike    — a day far above that product's usual daily quantity;
 *   • noPhoto  — our destruction lines carrying no photo evidence.
 */
export function detectAnomalies(rows, opts = {}) {
  const minDays = opts.minDays || 8;
  const spikeX = opts.spikeX || 3;
  const minSpikeQty = opts.minSpikeQty || 2;
  const out = { frequent: [], spikes: [], noPhoto: [] };

  /* frequent: per branch × product, the days Odoo posted it. */
  const freq = new Map();
  for (const r of safeArr(rows)) {
    for (const l of safeArr(r.odooLines)) {
      const k = `${l.branch || "—"}||${r.codeKey}`;
      const g = freq.get(k) || { branch: l.branch || "—", code: r.code, product: r.product, fam: r.fam, days: new Set(), qty: 0 };
      g.days.add(String(l.date || r.date).slice(0, 10));
      g.qty += Number(l.qty) || 0;
      freq.set(k, g);
    }
  }
  out.frequent = [...freq.values()]
    .filter((g) => g.days.size >= minDays)
    .map((g) => ({ ...g, days: g.days.size }))
    .sort((a, b) => b.days - a.days)
    .slice(0, 30);

  /* spikes: per product, a day > spikeX × the median day. */
  const byProduct = new Map();
  for (const r of safeArr(rows)) {
    const q = Math.max(Number(r.odooQty) || 0, Number(r.mineQty) || 0);
    if (!q) continue;
    const k = `${r.codeKey}||${r.fam}`;
    if (!byProduct.has(k)) byProduct.set(k, []);
    byProduct.get(k).push({ r, q });
  }
  for (const list of byProduct.values()) {
    if (list.length < 4) continue;
    const med = median(list.map((x) => x.q));
    if (!med) continue;
    for (const { r, q } of list) {
      if (q >= med * spikeX && q >= minSpikeQty) {
        out.spikes.push({ date: r.date, code: r.code, product: r.product, branches: r.branches, fam: r.fam, qty: q, median: med, x: q / med });
      }
    }
  }
  out.spikes.sort((a, b) => b.x - a.x);
  out.spikes = out.spikes.slice(0, 30);

  /* our lines without a photo. */
  for (const r of safeArr(rows)) {
    for (const l of safeArr(r.mineLines)) {
      if (l.source === "condemnation") continue; // the register has its own evidence fields
      if (Number(l.images) > 0) continue;
      out.noPhoto.push({ date: l.date || r.date, code: r.code, product: r.product, branch: l.customer || l.branch || "—", qty: l.qty, uom: l.uom, source: l.source });
    }
  }
  out.noPhoto.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return out;
}

/* ============================================================
   per-branch letter (send the open differences to a branch)
   ============================================================ */
/** Open day differences of one branch, oldest first. */
export function branchOpenItems(openRows, branch) {
  return safeArr(openRows)
    .filter((r) => safeArr(r.branches).includes(branch))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

/* ============================================================
   day-by-day breakdown of one month line (the "compare days" pop-up)
   ============================================================ */
/** Every day of `period` ("YYYY-MM") for one Whole-month line: what Odoo
 *  posted and what we recorded that day, the day difference, the running
 *  balance, and — for a day that disagrees — the nearby day (±`pairWindow`)
 *  that cancels it out, which makes it a timing gap rather than a loss.
 *
 *  `row` is a month row: { codeKey, famKey, bKey? } — a "By product" row has
 *  no bKey (every branch), a "Branch × product" row filters to its branch.
 *  The entries are the same flattened lines the month was built from, so the
 *  pop-up always adds up to the row that opened it. */
export function productDays(odooRows, mineRows, row, opts = {}) {
  /* opts.branch: a branch key to narrow to (null = every branch of the row) */
  const { period = "", tolerance = 0.005, pairWindow = 3, branch = null, exclude = null } = opts;
  const eps = Math.max(Number(tolerance) || 0, 0.0005);
  const zero = (n) => Math.abs(n) <= eps;
  const keyOf = (e) => productCodeKey(e.code, e.product) || normKey(e.product) || "?";
  /* codeKey "*" = every product of the family (the whole-month view);
     excluded products stay out, exactly as in the month table */
  const skip = exclude instanceof Set ? exclude : null;
  const hits = (e) =>
    (row.codeKey === "*" ? !(skip && skip.size && skip.has(keyOf(e))) : keyOf(e) === row.codeKey) &&
    (!row.famKey || row.famKey === "*" || unitFamily(e.uom) === row.famKey) &&
    (row.bKey === undefined || (branchKeyOf(e.branch) || "") === row.bKey);

  /* every branch of the line, with its own totals (before narrowing) */
  const bMap = new Map();
  const tallyBranch = (e, side) => {
    const k = branchKeyOf(e.branch) || "";
    let b = bMap.get(k);
    if (!b) { b = { key: k, label: e.branch || NO_BRANCH_LABEL, odoo: 0, mine: 0, days: new Set() }; bMap.set(k, b); }
    if (side === "odoo") { b.odoo += num(e.qty); b.label = e.branch || b.label; } else b.mine += num(e.qty);
    if (e.date) b.days.add(String(e.date).slice(0, 10));
  };
  const inBranch = (e) => branch === null || branch === undefined || (branchKeyOf(e.branch) || "") === branch;

  const byDay = new Map();
  const dayOf = (d) => {
    let g = byDay.get(d);
    if (!g) { g = { date: d, odoo: 0, mine: 0, odooLines: [], mineLines: [] }; byDay.set(d, g); }
    return g;
  };
  for (const e of safeArr(odooRows)) {
    if (!hits(e)) continue;
    tallyBranch(e, "odoo");
    if (!inBranch(e)) continue;
    const d = String(e.date || "").slice(0, 10);
    if (!d) continue;
    const g = dayOf(d);
    g.odoo += num(e.qty);
    g.odooLines.push(e);
  }
  for (const e of safeArr(mineRows)) {
    if (!hits(e)) continue;
    tallyBranch(e, "mine");
    if (!inBranch(e)) continue;
    const d = String(e.date || "").slice(0, 10);
    if (!d) continue;
    const g = dayOf(d);
    g.mine += num(e.qty);
    g.mineLines.push(e);
  }

  /* the calendar: every day of the month, plus any active day outside it */
  const dates = new Set(byDay.keys());
  const m = /^(\d{4})-(\d{2})$/.exec(period);
  if (m) {
    const last = new Date(Date.UTC(Number(m[1]), Number(m[2]), 0)).getUTCDate();
    for (let i = 1; i <= last; i++) dates.add(`${period}-${String(i).padStart(2, "0")}`);
  }

  let balance = 0;
  const days = [...dates].sort().map((date) => {
    const g = byDay.get(date) || { date, odoo: 0, mine: 0, odooLines: [], mineLines: [] };
    const diff = g.mine - g.odoo;
    balance += diff;
    const hasO = g.odooLines.length > 0;
    const hasM = g.mineLines.length > 0;
    let status = null; // null = nothing that day
    if (hasO && !hasM) status = DAY_STATUS.ODOO_ONLY;
    else if (!hasO && hasM) status = DAY_STATUS.RETURNS_ONLY;
    else if (hasO && hasM) status = zero(diff) ? DAY_STATUS.MATCH : DAY_STATUS.QTY_DIFF;
    return { ...g, diff, balance, status, active: hasO || hasM, inMonth: !m || date.startsWith(period), pairedWith: "" };
  });

  /* timing pairs: a day short by X next to a day over by X */
  const t = (d) => Date.parse(`${d}T00:00:00Z`);
  const open = days.filter((d) => d.active && !zero(d.diff));
  const used = new Set();
  for (const a of open) {
    if (used.has(a.date)) continue;
    const b = open
      .filter((x) => x !== a && !used.has(x.date) && zero(x.diff + a.diff) && Math.abs(t(x.date) - t(a.date)) <= pairWindow * 86400000)
      .sort((x, y) => Math.abs(t(x.date) - t(a.date)) - Math.abs(t(y.date) - t(a.date)))[0];
    if (b) {
      a.pairedWith = b.date;
      b.pairedWith = a.date;
      used.add(a.date);
      used.add(b.date);
    }
  }

  const totals = days.reduce((s, d) => ({ odoo: s.odoo + d.odoo, mine: s.mine + d.mine }), { odoo: 0, mine: 0 });
  totals.diff = totals.mine - totals.odoo;
  const diffDays = days.filter((d) => d.active && !zero(d.diff));
  const branches = [...bMap.values()]
    .map((b) => ({ ...b, days: b.days.size, diff: b.mine - b.odoo }))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff) || String(a.label).localeCompare(String(b.label)));
  return {
    days,
    totals,
    eps,
    branches,
    activeDays: days.filter((d) => d.active).length,
    diffDays,
    /* the days the month's difference really sits on (timing pairs cancel) */
    realDiffDays: diffDays.filter((d) => !d.pairedWith),
    timingDays: diffDays.filter((d) => d.pairedWith),
  };
}
