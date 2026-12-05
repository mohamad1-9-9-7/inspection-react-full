// src/pages/Destruction/DisposalLog/DayCompareModal.jsx
//
// "Which day is the difference on?" — a pop-up for one Whole-month line.
//
// The month table says Odoo 82, ours 74, −8. This window lays the month out
// as a calendar (every day coloured by how the two sides agree), names the
// days the difference really sits on, marks pairs of days that cancel each
// other (a timing gap, not a loss), and opens any day to show every Odoo
// voucher and every line of ours behind it, branch by branch.
//
// Tools: narrow to one branch of the line, choose how far apart two days may
// be and still count as timing, a daily chart with the running balance,
// ◀ ▶ (and the arrow keys) through the active days, full screen, Excel and
// copy-to-clipboard of the breakdown.
//
// Read-only; the figures come from the same entries the month row was built
// from, so the pop-up always adds up to the row that opened it.

import React, { useEffect, useMemo, useState } from "react";
import { DAY_STATUS, DAY_STATUS_META, NO_BRANCH_LABEL, SOURCE_META, fmt3, formatDMY, normKey, productCodeKey } from "./disposalLogOptions";
import { Pill, Toggle, downloadSheets, useCopy, useLocalPref } from "./disposalLogKit";
import { productDays } from "./disposalAudit";
import { useTr } from "./auditUi";

const signed = (n) => `${n > 0 ? "+" : ""}${fmt3(n)}`;
const short = (iso) => formatDMY(iso).slice(0, 5);
const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WD_AR = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
const weekdayOf = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();
const STATUS_CLASS = {
  [DAY_STATUS.MATCH]: "ok",
  [DAY_STATUS.QTY_DIFF]: "qty",
  [DAY_STATUS.ODOO_ONLY]: "odoo",
  [DAY_STATUS.RETURNS_ONLY]: "mine",
};
const TONE = {
  [DAY_STATUS.MATCH]: "green",
  [DAY_STATUS.QTY_DIFF]: "amber",
  [DAY_STATUS.ODOO_ONLY]: "red",
  [DAY_STATUS.RETURNS_ONLY]: "blue",
};
const FAM_NAMES = { COUNT: ["pieces", "حبات"], KG: ["KG", "كغ"], LTR: ["litres", "لتر"] };
const productKeyOf = (l) => productCodeKey(l.code, l.product) || normKey(l.product);
const diffColor = (zero, n) => (zero ? "#047857" : n < 0 ? "#b91c1c" : "#1d4ed8");

/** Daily Odoo / ours bars with the running balance drawn over them. */
function BalanceChart({ days, picked, onPick, eps, tr }) {
  const W = 1000;
  const H = 150;
  const pad = 22;
  const n = Math.max(days.length, 1);
  const step = (W - pad * 2) / n;
  const maxQ = Math.max(1, ...days.map((d) => Math.max(d.odoo, d.mine)));
  const maxB = Math.max(eps, ...days.map((d) => Math.abs(d.balance)));
  const mid = H / 2;
  const barH = (q) => (q / maxQ) * (mid - 12);
  const balY = (b) => mid - (b / maxB) * (mid - 12);
  const line = days.map((d, i) => `${i ? "L" : "M"}${(pad + step * i + step / 2).toFixed(1)},${balY(d.balance).toFixed(1)}`).join(" ");
  return (
    <svg className="dlx-dayChart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={tr("Daily quantities and running balance", "الكميات اليومية والرصيد التراكمي")}>
      <line x1={pad} x2={W - pad} y1={mid} y2={mid} stroke="#cbd5e1" strokeDasharray="4 4" />
      {days.map((d, i) => {
        const x = pad + step * i;
        const w = Math.max(2, step / 2 - 2);
        const on = d.date === picked;
        return (
          <g key={d.date} style={{ cursor: d.active ? "pointer" : "default" }} onClick={() => d.active && onPick(d.date)}>
            <title>{`${formatDMY(d.date)} — Odoo ${fmt3(d.odoo)} · ${tr("ours", "لدينا")} ${fmt3(d.mine)} · ${tr("balance", "التراكمي")} ${signed(d.balance)}`}</title>
            {on && <rect x={x} y={4} width={step} height={H - 8} fill="#cffafe" />}
            <rect x={x} y={4} width={step} height={H - 8} fill="transparent" />
            {d.odoo > 0 && <rect x={x + 1} y={mid - barH(d.odoo)} width={w} height={barH(d.odoo)} fill="#94a3b8" rx="2" />}
            {d.mine > 0 && <rect x={x + 1 + w + 1} y={mid - barH(d.mine)} width={w} height={barH(d.mine)} fill="#14b8a6" rx="2" />}
            {d.active && Math.abs(d.diff) > eps && (
              <rect x={x + 1} y={mid + 2} width={w * 2 + 1} height={Math.min(mid - 14, (Math.abs(d.diff) / maxQ) * (mid - 12))} fill={d.diff < 0 ? "#fca5a5" : "#93c5fd"} rx="2" />
            )}
          </g>
        );
      })}
      <path d={line} fill="none" stroke="#7c3aed" strokeWidth="2.5" />
      {days.map((d, i) => (Number(d.date.slice(8)) % 5 === 1 || i === days.length - 1) && (
        <text key={d.date} x={pad + step * i + step / 2} y={H - 2} fontSize="11" textAnchor="middle" fill="#64748b">{Number(d.date.slice(8))}</text>
      ))}
    </svg>
  );
}

export default function DayCompareModal({ row, by, period, odooRows, mineRows, tolerance, exclude, onClose, onOpenDay }) {
  const all = !!row.all; // every product of one unit family
  const { tr, isAr } = useTr();
  const [diffOnly, setDiffOnly] = useState(true);
  const [picked, setPicked] = useState("");
  const [branch, setBranch] = useState(null);
  const [full, setFull] = useLocalPref("disposalLog.dayModal.full", false);
  const [pairWindow, setPairWindow] = useLocalPref("disposalLog.dayModal.pairWindow", 3);
  const [showChart, setShowChart] = useLocalPref("disposalLog.dayModal.chart", true);
  const [copied, copy] = useCopy();

  const scopeRow = useMemo(
    () => (by === "branchProduct" ? row : { codeKey: row.codeKey, famKey: row.famKey }),
    [row, by]
  );
  const data = useMemo(
    () => productDays(odooRows, mineRows, scopeRow, { period, tolerance, pairWindow, branch, exclude }),
    [odooRows, mineRows, scopeRow, period, tolerance, pairWindow, branch, exclude]
  );
  const zero = (n) => Math.abs(n) <= data.eps;
  const active = useMemo(() => data.days.filter((d) => d.active), [data]);

  /* open on the biggest real difference (again whenever the scope changes) */
  useEffect(() => {
    const first = [...data.realDiffDays].sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0] || data.diffDays[0] || active[0];
    setPicked(first?.date || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branch, pairWindow, scopeRow]);

  const move = (dir) => {
    if (!active.length) return;
    const i = active.findIndex((d) => d.date === picked);
    const next = active[Math.min(active.length - 1, Math.max(0, (i < 0 ? 0 : i) + dir))];
    if (next) setPicked(next.date);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.target?.tagName === "SELECT" || e.target?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") { e.preventDefault(); move(isAr ? -1 : 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); move(isAr ? 1 : -1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const sel = data.days.find((d) => d.date === picked);
  const selIdx = active.findIndex((d) => d.date === picked);
  const statusText = (st) => (st ? (isAr ? DAY_STATUS_META[st].ar : DAY_STATUS_META[st].label) : "");
  const listed = active.filter((d) => !diffOnly || !zero(d.diff));
  const branchLabel = (b) => (b === NO_BRANCH_LABEL ? tr("No branch (customer returns)", "بدون فرع (مرتجعات العملاء)") : b);
  const famName = (f) => (FAM_NAMES[f] ? tr(FAM_NAMES[f][0], FAM_NAMES[f][1]) : f);
  const wd = (iso) => (isAr ? WD_AR : WD_EN)[weekdayOf(iso)];

  /* calendar cells, Monday first, blanks before day 1 */
  const monthDays = data.days.filter((d) => d.inMonth);
  const lead = monthDays.length ? (weekdayOf(monthDays[0].date) + 6) % 7 : 0;
  const outside = data.days.filter((d) => !d.inMonth && d.active);
  const weekdays = [1, 2, 3, 4, 5, 6, 0].map((i) => (isAr ? WD_AR : WD_EN)[i]);

  /* the selected day, side by side per branch */
  const selBranches = useMemo(() => {
    if (!sel) return [];
    const m = new Map();
    const get = (l) => {
      const k = all ? (productKeyOf(l) || "?") : (l.branch || NO_BRANCH_LABEL);
      if (!m.has(k)) m.set(k, { label: all ? `${l.code ? l.code + " · " : ""}${l.product || ""}` : k, odoo: 0, mine: 0, odooLines: [], mineLines: [] });
      return m.get(k);
    };
    sel.odooLines.forEach((l) => { const g = get(l); g.odoo += Number(l.qty) || 0; g.odooLines.push(l); });
    sel.mineLines.forEach((l) => { const g = get(l); g.mine += Number(l.qty) || 0; g.mineLines.push(l); });
    return [...m.values()].map((g) => ({ ...g, diff: g.mine - g.odoo })).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  }, [sel, all]);

  /* whole-month view: the products the difference is made of */
  const topProducts = useMemo(() => {
    if (!all) return [];
    const m = new Map();
    for (const d of data.days) {
      for (const [side, list] of [["odoo", d.odooLines], ["mine", d.mineLines]]) {
        for (const l of list) {
          const k = productKeyOf(l) || "?";
          const g = m.get(k) || { key: k, code: l.code || "", product: l.product || "", odoo: 0, mine: 0 };
          g[side] += Number(l.qty) || 0;
          if (!g.product && l.product) g.product = l.product;
          m.set(k, g);
        }
      }
    }
    return [...m.values()].map((g) => ({ ...g, diff: g.mine - g.odoo })).filter((g) => Math.abs(g.diff) > data.eps)
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  }, [all, data]);

  const where = (() => {
    const t = data.totals;
    if (zero(t.diff) && !data.diffDays.length) return tr("Every day agrees — nothing to find.", "كل الأيام متطابقة — لا يوجد فرق.");
    if (zero(t.diff)) {
      return tr(
        `The month balances. The ${data.diffDays.length} day(s) that disagree cancel each other — the same quantity written on different days.`,
        `الشهر متوازن. الأيام المختلفة (${data.diffDays.length}) تلغي بعضها — نفس الكمية مكتوبة بأيام مختلفة.`
      );
    }
    const real = data.realDiffDays;
    const realSum = real.reduce((s, d) => s + d.diff, 0);
    let txt = real.length
      ? tr(`The month's ${signed(t.diff)} sits on ${real.length} day(s)`, `فرق الشهر ${signed(t.diff)} موجود في ${real.length} يوم`) +
        (zero(realSum - t.diff) ? "" : tr(" (with other days partly offsetting it)", " (مع أيام أخرى تعوّض جزءاً منه)")) + "."
      : tr("No single day explains it.", "لا يوجد يوم واحد يفسّره.");
    if (data.timingDays.length) {
      txt += " " + tr(
        `${data.timingDays.length} other day(s) only differ in timing (⇄) and cancel out.`,
        `و${data.timingDays.length} يوم آخر فرقه توقيت فقط (⇄) ويلغي بعضه.`
      );
    }
    return txt;
  })();

  const scopeLabel = by === "branchProduct" ? row.branchLabel : (row.branches || []).filter(Boolean).join(", ");
  const fileTag = `${all ? `all-${row.famKey}` : row.code || "product"}-${period || "month"}${branch !== null ? `-${branch || "nobranch"}` : ""}`.replace(/[^a-z0-9_-]+/gi, "_");

  const dayRows = () => [
    ["Date", "Weekday", "Odoo", "Ours", "Day diff", "Running balance", "Status", "Timing pair"],
    ...active.map((d) => [
      formatDMY(d.date), WD_EN[weekdayOf(d.date)], d.odoo, d.mine, Number(d.diff.toFixed(3)), Number(d.balance.toFixed(3)),
      DAY_STATUS_META[d.status]?.label || "", d.pairedWith ? formatDMY(d.pairedWith) : "",
    ]),
  ];
  const exportExcel = () => {
    const lines = [["Date", "Side", "Code", "Product", "Branch", "Qty", "Unit", "Voucher / transfer", "Register", "Action", "Remarks"]];
    active.forEach((d) => {
      d.odooLines.forEach((l) => lines.push([formatDMY(d.date), "Odoo", l.code || "", l.product || "", l.branch || "", l.qty, l.uom || "", l.reference || "", "", "", l.remarks || ""]));
      d.mineLines.forEach((l) => lines.push([formatDMY(d.date), "Ours", l.code || "", l.product || "", l.customer || l.branch || "", l.qty, l.uom || "", l.transferNo || "", SOURCE_META[l.source]?.label || l.source || "", l.action || "", l.remarks || ""]));
    });
    downloadSheets(
      [
        { name: "Summary", aoa: [
          ["Product", all ? `Every product (${row.famKey})` : `${row.code || ""} ${row.product || ""}`.trim()],
          ["Month", period],
          ["Branch", branch === null ? (scopeLabel || "All") : (data.branches.find((b) => b.key === branch)?.label || branch)],
          ["Odoo", data.totals.odoo], ["Ours", data.totals.mine], ["Difference", Number(data.totals.diff.toFixed(3))],
          ["Days with a real difference", data.realDiffDays.map((d) => `${formatDMY(d.date)} (${signed(d.diff)})`).join(", ")],
          ["Timing days (±" + pairWindow + "d)", data.timingDays.map((d) => `${formatDMY(d.date)} ⇄ ${formatDMY(d.pairedWith)}`).join(", ")],
        ] },
        { name: "Days", aoa: dayRows() },
        { name: "Lines", aoa: lines },
        { name: "Branches", aoa: [["Branch", "Odoo", "Ours", "Difference", "Days"], ...data.branches.map((b) => [b.label, b.odoo, b.mine, Number(b.diff.toFixed(3)), b.days])] },
      ],
      `day-compare-${fileTag}.xlsx`
    );
  };

  return (
    <div className="dlx-modalWrap" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`dlx-modal dlx-dayModal${full ? " full" : ""}`}>
        {/* ── head ── */}
        <div className="dlx-dayHead">
          <div>
            <h4>🔍 {all ? tr("The whole month, day by day", "الشهر كله، يوماً بيوم") : tr("Which day is the difference on?", "بأي يوم الفرق؟")}</h4>
            <div className="dlx-muted">
              {all ? (
                <>{tr("Every product", "كل الأصناف")} · {famName(row.famKey)} · {period}</>
              ) : (
                <>
                  <span className="mono">{row.code || "—"}</span> · {row.product} · {row.units?.join(" / ") || row.fam}
                  {scopeLabel ? ` · ${branchLabel(scopeLabel)}` : ""}
                </>
              )}
            </div>
          </div>
          <div className="dlx-dayTools">
            <button className="dlx-btn dlx-soft" onClick={exportExcel} title={tr("Days, lines and branches to Excel", "الأيام والأسطر والفروع إلى Excel")}>⬇ Excel</button>
            <button className="dlx-btn dlx-soft" onClick={() => copy(dayRows().map((r) => r.join("\t")).join("\n"), "days")} title={tr("Copy the day table (paste into Excel or an e-mail)", "نسخ جدول الأيام (للصق في Excel أو بريد)")}>
              {copied === "days" ? "✓" : "⧉"} {tr("Copy", "نسخ")}
            </button>
            <button className="dlx-btn dlx-soft" onClick={() => setFull((v) => !v)} title={full ? tr("Exit full screen", "إنهاء ملء الشاشة") : tr("Full screen", "ملء الشاشة")}>{full ? "🗗" : "⛶"}</button>
            <button className="dlx-btn dlx-soft" onClick={onClose} aria-label={tr("Close", "إغلاق")}>✕</button>
          </div>
        </div>

        {/* ── totals + controls ── */}
        <div className="dlx-dayPills">
          <Pill tone="slate">Odoo {fmt3(data.totals.odoo)}</Pill>
          <Pill tone="teal">{tr("Ours", "لدينا")} {fmt3(data.totals.mine)}</Pill>
          <Pill tone={zero(data.totals.diff) ? "green" : data.totals.diff < 0 ? "red" : "blue"}>{tr("Difference", "الفرق")} {zero(data.totals.diff) ? "0" : signed(data.totals.diff)}</Pill>
          <Pill tone="slate">{data.activeDays} {tr("active day(s)", "يوم فيه حركة")}</Pill>
          <Pill tone={data.realDiffDays.length ? "amber" : "green"}>{data.realDiffDays.length} {tr("day(s) with a real difference", "يوم بفرق حقيقي")}</Pill>
          {data.timingDays.length > 0 && <Pill tone="violet">⇄ {data.timingDays.length} {tr("timing", "توقيت")}</Pill>}
          <span className="dlx-daySpacer" />
          <label className="dlx-dayCtl" title={tr("Two opposite differences this close together count as timing, not a loss", "فرقان متعاكسان بهذا القرب يُعتبران توقيتاً وليس فقداً")}>
            ⇄ {tr("Timing window", "نافذة التوقيت")}
            <select value={pairWindow} onChange={(e) => setPairWindow(Number(e.target.value))}>
              {[1, 2, 3, 5, 7, 14].map((n) => <option key={n} value={n}>±{n} {tr("d", "يوم")}</option>)}
            </select>
          </label>
          <Toggle checked={showChart} onChange={setShowChart} label={tr("Chart", "الرسم")} />
        </div>

        {data.branches.length > 1 && (
          <div className="dlx-dayBranches">
            <span className="dlx-muted">{tr("Branch:", "الفرع:")}</span>
            <button className={`dlx-dayBr${branch === null ? " on" : ""}`} onClick={() => setBranch(null)}>
              {tr("All", "الكل")} {(() => { const t = data.branches.reduce((x, b) => x + b.diff, 0); return <b style={{ color: diffColor(zero(t), t) }}>{zero(t) ? "✓" : signed(t)}</b>; })()}
            </button>
            {data.branches.map((b) => (
              <button key={b.key || "—"} className={`dlx-dayBr${branch === b.key ? " on" : ""}`} onClick={() => setBranch(branch === b.key ? null : b.key)}
                title={`Odoo ${fmt3(b.odoo)} · ${tr("ours", "لدينا")} ${fmt3(b.mine)} · ${b.days} ${tr("day(s)", "يوم")}`}>
                {branchLabel(b.label)} <b style={{ color: diffColor(zero(b.diff), b.diff) }}>{zero(b.diff) ? "✓" : signed(b.diff)}</b>
              </button>
            ))}
          </div>
        )}

        <div className="dlx-dayWhere">
          <p>{where}</p>
          {data.realDiffDays.length > 0 && (
            <div className="dlx-dayChips">
              {[...data.realDiffDays].sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).map((d) => (
                <button key={d.date} className={`dlx-dayChip ${d.diff < 0 ? "neg" : "pos"}${picked === d.date ? " on" : ""}`} onClick={() => setPicked(d.date)}>
                  {short(d.date)} <b>{signed(d.diff)}</b>
                </button>
              ))}
            </div>
          )}
        </div>

        {all && topProducts.length > 0 && (
          <div className="dlx-dayWhere" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
            <p style={{ color: "#92400e" }}>
              {tr(`${topProducts.length} product(s) carry the difference — biggest first:`, `${topProducts.length} صنف فيه فرق — الأكبر أولاً:`)}
            </p>
            <div className="dlx-dayChips">
              {topProducts.slice(0, 12).map((p) => (
                <span key={p.key} className={`dlx-dayChip ${p.diff < 0 ? "neg" : "pos"}`} title={`Odoo ${fmt3(p.odoo)} · ${tr("ours", "لدينا")} ${fmt3(p.mine)}`}>
                  {p.code ? `${p.code} ` : ""}{String(p.product).slice(0, 28)} <b>{signed(p.diff)}</b>
                </span>
              ))}
              {topProducts.length > 12 && <span className="dlx-muted">+{topProducts.length - 12}</span>}
            </div>
          </div>
        )}

        {/* ── calendar + chart | the picked day ── */}
        <div className="dlx-dayMain">
          <div className="dlx-dayLeft">
            <div className="dlx-cal">
              {weekdays.map((w) => <div key={w} className="dlx-calWd">{w}</div>)}
              {Array.from({ length: lead }, (_, i) => <div key={`b${i}`} />)}
              {monthDays.map((d) => (
                <button
                  key={d.date}
                  disabled={!d.active}
                  className={`dlx-calDay ${d.status ? STATUS_CLASS[d.status] : "idle"}${d.pairedWith ? " pair" : ""}${picked === d.date ? " on" : ""}`}
                  title={d.active ? `${formatDMY(d.date)} — Odoo ${fmt3(d.odoo)} · ${tr("ours", "لدينا")} ${fmt3(d.mine)}${d.pairedWith ? ` · ⇄ ${short(d.pairedWith)}` : ""}` : formatDMY(d.date)}
                  onClick={() => setPicked(d.date)}
                >
                  <span className="n">{Number(d.date.slice(8))}</span>
                  {d.active && (
                    <>
                      <span className="q">{fmt3(d.odoo)} / {fmt3(d.mine)}</span>
                      <span className="d">{zero(d.diff) ? "✓" : `${d.pairedWith ? "⇄ " : ""}${signed(d.diff)}`}</span>
                    </>
                  )}
                </button>
              ))}
            </div>
            <div className="dlx-calLegend">
              <span><i className="ok" /> {tr("match", "متطابق")}</span>
              <span><i className="qty" /> {tr("quantity differs", "فرق بالكمية")}</span>
              <span><i className="odoo" /> {tr("Odoo only", "أودو فقط")}</span>
              <span><i className="mine" /> {tr("ours only", "لدينا فقط")}</span>
              <span><i className="pair" /> ⇄ {tr("cancels a nearby day (timing)", "يلغي يوماً قريباً (توقيت)")}</span>
              <span className="dlx-muted">{tr("Cell = Odoo / ours", "الخانة = أودو / لدينا")}</span>
            </div>
            {outside.length > 0 && (
              <p className="dlx-muted" style={{ margin: "4px 0 0" }}>
                {tr("Also outside the month:", "وأيضاً خارج الشهر:")} {outside.map((d) => (
                  <button key={d.date} className="dlx-rowBtn" onClick={() => setPicked(d.date)}>{formatDMY(d.date)} ({signed(d.diff)})</button>
                ))}
              </p>
            )}
            {showChart && (
              <div className="dlx-dayChartBox">
                <BalanceChart days={monthDays} picked={picked} onPick={setPicked} eps={data.eps} tr={tr} />
                <div className="dlx-calLegend">
                  <span><i style={{ background: "#94a3b8", borderColor: "#94a3b8" }} /> Odoo</span>
                  <span><i style={{ background: "#14b8a6", borderColor: "#14b8a6" }} /> {tr("Ours", "لدينا")}</span>
                  <span><i style={{ background: "#fca5a5", borderColor: "#fca5a5" }} /> {tr("day short", "نقص اليوم")}</span>
                  <span><i style={{ background: "#93c5fd", borderColor: "#93c5fd" }} /> {tr("day over", "زيادة اليوم")}</span>
                  <span><i style={{ background: "#7c3aed", borderColor: "#7c3aed", height: 4 }} /> {tr("running balance", "الرصيد التراكمي")}</span>
                </div>
              </div>
            )}
          </div>

          <div className="dlx-dayDetail">
            {sel && sel.active ? (
              <>
                <div className="dlx-dayBar">
                  <button className="dlx-btn dlx-soft dlx-navBtn" disabled={selIdx <= 0} onClick={() => move(-1)} title={tr("Previous active day (←)", "اليوم السابق (←)")}>{isAr ? "▶" : "◀"}</button>
                  <strong>📅 {wd(sel.date)} {formatDMY(sel.date)}</strong>
                  <button className="dlx-btn dlx-soft dlx-navBtn" disabled={selIdx < 0 || selIdx >= active.length - 1} onClick={() => move(1)} title={tr("Next active day (→)", "اليوم التالي (→)")}>{isAr ? "◀" : "▶"}</button>
                  <Pill tone={TONE[sel.status]}>{statusText(sel.status)}</Pill>
                  <span style={{ fontWeight: 900, color: diffColor(zero(sel.diff), sel.diff) }}>
                    {zero(sel.diff) ? tr("no difference", "بدون فرق") : signed(sel.diff)}
                  </span>
                  <span className="dlx-muted">{tr("balance", "التراكمي")} {zero(sel.balance) ? "0" : signed(sel.balance)}</span>
                </div>
                {sel.pairedWith && (
                  <p className="dlx-dayNote">
                    ⇄ {tr(
                      `${formatDMY(sel.pairedWith)} has the opposite difference — the same quantity was written on a different day on each side. Not a loss.`,
                      `يوم ${formatDMY(sel.pairedWith)} فيه الفرق المعاكس — نفس الكمية كُتبت بيوم مختلف في كل طرف. ليس فقداً.`
                    )}{" "}
                    <button className="dlx-rowBtn" onClick={() => setPicked(sel.pairedWith)}>{tr("Show it", "اعرضه")}</button>
                  </p>
                )}

                {selBranches.map((g) => (
                  <div key={g.label} className="dlx-dayBrBox">
                    <div className="dlx-dayBrHead">
                      <b>{branchLabel(g.label)}</b>
                      <span>Odoo {fmt3(g.odoo)}</span>
                      <span>{tr("Ours", "لدينا")} {fmt3(g.mine)}</span>
                      <b style={{ color: diffColor(zero(g.diff), g.diff) }}>{zero(g.diff) ? "✓" : signed(g.diff)}</b>
                    </div>
                    <div className="dlx-dayTwo">
                      <div>
                        <h5>Odoo ({g.odooLines.length})</h5>
                        {g.odooLines.length ? (
                          <ul className="dlx-dayLines">
                            {g.odooLines.map((l, i) => (
                              <li key={i}>
                                <b>{fmt3(l.qty)} {l.uom}</b>
                                {all ? <span> · {branchLabel(l.branch || NO_BRANCH_LABEL)}</span> : null}
                                {l.reference ? <span className="mono"> · {l.reference}</span> : null}
                                {l.reference && sel.mineLines.some((x) => x.refMatch === l.reference) ? <span className="dlx-refTag" title={tr("One of our lines names this voucher", "أحد أسطرنا يذكر هذا السند")}>🔗</span> : null}
                                {l.remarks ? <span className="dlx-muted"> — {l.remarks}</span> : null}
                              </li>
                            ))}
                          </ul>
                        ) : <p className="dlx-muted">{tr("nothing posted", "لا يوجد ترحيل")}</p>}
                      </div>
                      <div>
                        <h5>{tr("Ours", "لدينا")} ({g.mineLines.length})</h5>
                        {g.mineLines.length ? (
                          <ul className="dlx-dayLines">
                            {g.mineLines.map((l, i) => (
                              <li key={i}>
                                <b>{fmt3(l.qty)} {l.uom}</b> · {SOURCE_META[l.source]?.mark} {all ? `${l.customer || l.branch || "—"} · ` : l.customer ? `${l.customer} · ` : ""}{l.action}
                                {l.transferNo ? <span className="mono"> · {l.transferNo}</span> : null}
                                {l.refMatch && (
                                  <span className="dlx-refTag" title={tr(`Paired with Odoo ${l.refMatch} by the voucher no. in the remarks`, `مطابق مع أودو ${l.refMatch} برقم السند بالملاحظات`)}>
                                    🔗 {String(l.refMatch).split("/").pop()}{l.refFromDate ? ` · ${tr("written", "مكتوب")} ${short(l.refFromDate)}` : ""}
                                  </span>
                                )}
                                {l.dateFrom === "ref"
                                  ? null
                                  : l.dateFrom === "late"
                                  ? <span title={tr("Action changed late — kept on the report date", "تغيّر الإجراء متأخراً — بقي على تاريخ التقرير")}> ✎ {short(l.changedAt)}</span>
                                  : l.dateFrom && l.dateFrom !== "report" && l.reportDate
                                    ? <span title={tr("Dated by the day the action changed", "مؤرّخ بيوم تغيير الإجراء")}> ↻ {tr("report", "التقرير")} {short(l.reportDate)}</span>
                                    : null}
                                {l.remarks ? <span className="dlx-muted"> — {l.remarks}</span> : null}
                              </li>
                            ))}
                          </ul>
                        ) : <p className="dlx-muted">{tr("nothing recorded", "لا يوجد تسجيل")}</p>}
                      </div>
                    </div>
                  </div>
                ))}

                {onOpenDay && (
                  <button className="dlx-btn dlx-soft" style={{ marginTop: 8 }} onClick={() => onOpenDay(sel.date)}>
                    📅 {tr("Open this day in the day table", "افتح هذا اليوم في جدول الأيام")}
                  </button>
                )}
              </>
            ) : (
              <p className="dlx-muted">{tr("Pick a day on the calendar, the chart or the list.", "اختر يوماً من التقويم أو الرسم أو القائمة.")}</p>
            )}
          </div>
        </div>

        {/* ── day by day ── */}
        <div>
          <div className="dlx-dayBar">
            <strong>{tr("Day by day", "يوماً بيوم")}</strong>
            <Toggle checked={diffOnly} onChange={setDiffOnly} label={tr("Only days with a difference", "الأيام التي فيها فرق فقط")} />
            <span className="dlx-muted">{listed.length} / {active.length}</span>
          </div>
          <div className="dlx-dayScroll">
            <table className="dlx-subTable">
              <thead>
                <tr>
                  <th>{tr("Date", "التاريخ")}</th>
                  <th>{tr("Day", "اليوم")}</th>
                  <th className="num">Odoo</th>
                  <th className="num">{tr("Ours", "لدينا")}</th>
                  <th className="num">{tr("Day diff", "فرق اليوم")}</th>
                  <th className="num" title={tr("Ours minus Odoo, added up day after day", "لدينا ناقص أودو، تراكمياً")}>{tr("Balance", "التراكمي")}</th>
                  <th>{tr("Branches that day", "فروع ذلك اليوم")}</th>
                  <th>{tr("Status", "الحالة")}</th>
                </tr>
              </thead>
              <tbody>
                {listed.map((d) => {
                  const brs = [...new Set([...d.odooLines, ...d.mineLines].map((l) => l.branch || NO_BRANCH_LABEL))];
                  return (
                    <tr key={d.date} className={picked === d.date ? "dlx-dayRowOn" : ""} style={{ cursor: "pointer" }} onClick={() => setPicked(d.date)}>
                      <td style={{ whiteSpace: "nowrap" }}>{formatDMY(d.date)}</td>
                      <td>{wd(d.date)}</td>
                      <td className="num">{d.odooLines.length ? fmt3(d.odoo) : ""}</td>
                      <td className="num">{d.mineLines.length ? fmt3(d.mine) : ""}</td>
                      <td className="num" style={{ fontWeight: 900, color: diffColor(zero(d.diff), d.diff) }}>{zero(d.diff) ? "0" : signed(d.diff)}</td>
                      <td className="num" style={{ color: diffColor(zero(d.balance), d.balance) }}>{zero(d.balance) ? "0" : signed(d.balance)}</td>
                      <td className="wrap">{brs.map(branchLabel).join(" · ")}</td>
                      <td>
                        <Pill tone={TONE[d.status]}>{DAY_STATUS_META[d.status]?.icon} {statusText(d.status)}</Pill>
                        {d.pairedWith && <Pill tone="violet" title={tr("Cancelled by this day — a timing gap", "يلغيه هذا اليوم — فرق توقيت")}>⇄ {short(d.pairedWith)}</Pill>}
                      </td>
                    </tr>
                  );
                })}
                {!listed.length && (
                  <tr><td colSpan={8} className="dlx-muted">{tr("No day disagrees.", "لا يوجد يوم مختلف.")}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
