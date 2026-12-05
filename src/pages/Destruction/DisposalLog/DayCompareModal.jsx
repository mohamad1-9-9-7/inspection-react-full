// src/pages/Destruction/DisposalLog/DayCompareModal.jsx
//
// "Which day is the difference on?" — a pop-up for one Whole-month line.
//
// The month table says Odoo 82, ours 74, −8. This window lays the month out
// as a calendar (every day coloured by how the two sides agree), names the
// days the difference really sits on, marks pairs of days that cancel each
// other (a timing gap, not a loss), and opens any day to show every Odoo
// voucher and every line of ours behind it.
//
// Read-only; the figures come from the same entries the month row was built
// from, so the pop-up always adds up to the row that opened it.

import React, { useEffect, useMemo, useState } from "react";
import { DAY_STATUS, DAY_STATUS_META, NO_BRANCH_LABEL, SOURCE_META, fmt3, formatDMY } from "./disposalLogOptions";
import { Pill, Toggle } from "./disposalLogKit";
import { productDays } from "./disposalAudit";
import { useTr } from "./auditUi";

const signed = (n) => `${n > 0 ? "+" : ""}${fmt3(n)}`;
const short = (iso) => formatDMY(iso).slice(0, 5);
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

export default function DayCompareModal({ row, by, period, odooRows, mineRows, tolerance, onClose, onOpenDay }) {
  const { tr, isAr } = useTr();
  const [diffOnly, setDiffOnly] = useState(true);
  const [picked, setPicked] = useState("");

  const scopeRow = useMemo(
    () => (by === "branchProduct" ? row : { codeKey: row.codeKey, famKey: row.famKey }),
    [row, by]
  );
  const data = useMemo(
    () => productDays(odooRows, mineRows, scopeRow, { period, tolerance }),
    [odooRows, mineRows, scopeRow, period, tolerance]
  );
  const zero = (n) => Math.abs(n) <= data.eps;

  /* open on the biggest real difference */
  useEffect(() => {
    const first = [...data.realDiffDays].sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0] || data.diffDays[0];
    setPicked(first?.date || "");
  }, [data]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const sel = data.days.find((d) => d.date === picked);
  const statusText = (st) => (st ? (isAr ? DAY_STATUS_META[st].ar : DAY_STATUS_META[st].label) : "");
  const listed = data.days.filter((d) => d.active && (!diffOnly || !zero(d.diff)));

  /* calendar cells, Monday first, blanks before day 1 */
  const monthDays = data.days.filter((d) => d.inMonth);
  const lead = monthDays.length ? (new Date(`${monthDays[0].date}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;
  const outside = data.days.filter((d) => !d.inMonth && d.active);
  const weekdays = isAr
    ? ["إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت", "أحد"]
    : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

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
      ? tr(
          `The month's ${signed(t.diff)} sits on ${real.length} day(s)`,
          `فرق الشهر ${signed(t.diff)} موجود في ${real.length} يوم`
        ) + (zero(realSum - t.diff) ? "" : tr(" (with other days partly offsetting it)", " (مع أيام أخرى تعوّض جزءاً منه)")) + "."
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

  return (
    <div className="dlx-modalWrap" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dlx-modal dlx-dayModal">
        <div className="dlx-dayHead">
          <div>
            <h4>🔍 {tr("Which day is the difference on?", "بأي يوم الفرق؟")}</h4>
            <div className="dlx-muted">
              <span className="mono">{row.code || "—"}</span> · {row.product} · {row.units?.join(" / ") || row.fam}
              {scopeLabel ? ` · ${scopeLabel === NO_BRANCH_LABEL ? tr("No branch (customer returns)", "بدون فرع (مرتجعات العملاء)") : scopeLabel}` : ""}
            </div>
          </div>
          <button className="dlx-btn dlx-soft" onClick={onClose} aria-label={tr("Close", "إغلاق")}>✕</button>
        </div>

        <div className="dlx-dayPills">
          <Pill tone="slate">Odoo {fmt3(data.totals.odoo)}</Pill>
          <Pill tone="teal">{tr("Ours", "لدينا")} {fmt3(data.totals.mine)}</Pill>
          <Pill tone={zero(data.totals.diff) ? "green" : data.totals.diff < 0 ? "red" : "blue"}>{tr("Difference", "الفرق")} {zero(data.totals.diff) ? "0" : signed(data.totals.diff)}</Pill>
          <Pill tone="slate">{data.activeDays} {tr("active day(s)", "يوم فيه حركة")}</Pill>
          <Pill tone={data.realDiffDays.length ? "amber" : "green"}>{data.realDiffDays.length} {tr("day(s) with a real difference", "يوم بفرق حقيقي")}</Pill>
          {data.timingDays.length > 0 && <Pill tone="violet">⇄ {data.timingDays.length} {tr("timing", "توقيت")}</Pill>}
        </div>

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

        <div className="dlx-dayGrid">
          <div>
            <div className="dlx-dayBar">
              <strong>{tr("Day by day", "يوماً بيوم")}</strong>
              <Toggle checked={diffOnly} onChange={setDiffOnly} label={tr("Only days with a difference", "الأيام التي فيها فرق فقط")} />
            </div>
            <div className="dlx-dayScroll">
              <table className="dlx-subTable">
                <thead>
                  <tr>
                    <th>{tr("Date", "التاريخ")}</th>
                    <th className="num">Odoo</th>
                    <th className="num">{tr("Ours", "لدينا")}</th>
                    <th className="num">{tr("Day diff", "فرق اليوم")}</th>
                    <th className="num" title={tr("Ours minus Odoo, added up day after day", "لدينا ناقص أودو، تراكمياً")}>{tr("Balance", "التراكمي")}</th>
                    <th>{tr("Status", "الحالة")}</th>
                  </tr>
                </thead>
                <tbody>
                  {listed.map((d) => (
                    <tr key={d.date} className={picked === d.date ? "dlx-dayRowOn" : ""} style={{ cursor: "pointer" }} onClick={() => setPicked(d.date)}>
                      <td style={{ whiteSpace: "nowrap" }}>{formatDMY(d.date)}</td>
                      <td className="num">{d.odooLines.length ? fmt3(d.odoo) : ""}</td>
                      <td className="num">{d.mineLines.length ? fmt3(d.mine) : ""}</td>
                      <td className="num" style={{ fontWeight: 900, color: zero(d.diff) ? "#047857" : d.diff < 0 ? "#b91c1c" : "#1d4ed8" }}>{zero(d.diff) ? "0" : signed(d.diff)}</td>
                      <td className="num" style={{ color: zero(d.balance) ? "#047857" : d.balance < 0 ? "#b91c1c" : "#1d4ed8" }}>{zero(d.balance) ? "0" : signed(d.balance)}</td>
                      <td>
                        <Pill tone={TONE[d.status]}>{DAY_STATUS_META[d.status]?.icon} {statusText(d.status)}</Pill>
                        {d.pairedWith && <Pill tone="violet" title={tr("Cancelled by this day — a timing gap", "يلغيه هذا اليوم — فرق توقيت")}>⇄ {short(d.pairedWith)}</Pill>}
                      </td>
                    </tr>
                  ))}
                  {!listed.length && (
                    <tr><td colSpan={6} className="dlx-muted">{tr("No day disagrees.", "لا يوجد يوم مختلف.")}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="dlx-dayDetail">
            {sel && sel.active ? (
              <>
                <div className="dlx-dayBar">
                  <strong>📅 {formatDMY(sel.date)}</strong>
                  <Pill tone={TONE[sel.status]}>{statusText(sel.status)}</Pill>
                  <span style={{ fontWeight: 900, color: zero(sel.diff) ? "#047857" : sel.diff < 0 ? "#b91c1c" : "#1d4ed8" }}>
                    {zero(sel.diff) ? tr("no difference", "بدون فرق") : signed(sel.diff)}
                  </span>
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
                <h5>Odoo — {fmt3(sel.odoo)} ({sel.odooLines.length})</h5>
                {sel.odooLines.length ? (
                  <ul className="dlx-dayLines">
                    {sel.odooLines.map((l, i) => (
                      <li key={i}>
                        <b>{fmt3(l.qty)} {l.uom}</b> · {l.branch || "—"}
                        {l.reference ? <span className="mono"> · {l.reference}</span> : null}
                        {l.remarks ? <span className="dlx-muted"> — {l.remarks}</span> : null}
                      </li>
                    ))}
                  </ul>
                ) : <p className="dlx-muted">{tr("Odoo posted nothing for this product on this day.", "أودو لم يرحّل شيئاً لهذا الصنف في هذا اليوم.")}</p>}
                <h5>{tr("Ours", "لدينا")} — {fmt3(sel.mine)} ({sel.mineLines.length})</h5>
                {sel.mineLines.length ? (
                  <ul className="dlx-dayLines">
                    {sel.mineLines.map((l, i) => (
                      <li key={i}>
                        <b>{fmt3(l.qty)} {l.uom}</b> · {SOURCE_META[l.source]?.mark} {l.customer || l.branch || "—"} · {l.action}
                        {l.transferNo ? <span className="mono"> · {l.transferNo}</span> : null}
                        {l.dateFrom === "late"
                          ? <span title={tr("Action changed late — kept on the report date", "تغيّر الإجراء متأخراً — بقي على تاريخ التقرير")}> ✎ {short(l.changedAt)}</span>
                          : l.dateFrom && l.dateFrom !== "report" && l.reportDate
                            ? <span title={tr("Dated by the day the action changed", "مؤرّخ بيوم تغيير الإجراء")}> ↻ {tr("report", "التقرير")} {short(l.reportDate)}</span>
                            : null}
                        {l.remarks ? <span className="dlx-muted"> — {l.remarks}</span> : null}
                      </li>
                    ))}
                  </ul>
                ) : <p className="dlx-muted">{tr("None of our registers has this product on this day.", "لا يوجد هذا الصنف في سجلاتنا في هذا اليوم.")}</p>}
                {onOpenDay && (
                  <button className="dlx-btn dlx-soft" style={{ marginTop: 8 }} onClick={() => onOpenDay(sel.date)}>
                    📅 {tr("Open this day in the day table", "افتح هذا اليوم في جدول الأيام")}
                  </button>
                )}
              </>
            ) : (
              <p className="dlx-muted">{tr("Pick a day on the calendar or in the list.", "اختر يوماً من التقويم أو من القائمة.")}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
