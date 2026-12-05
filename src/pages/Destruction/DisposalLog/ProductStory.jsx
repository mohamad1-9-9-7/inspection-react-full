// src/pages/Destruction/DisposalLog/ProductStory.jsx
//
// قصة المنتج — the month of one product, told in order.
//
// A product line in the "Products by day" table says Odoo 12, ours 9, −3. The
// question that follows is always the same: where did the 3 go? This panel
// answers it from the same day rows the page already holds: a few sentences
// that read the month out loud (who posted what, on which days, where the gap
// opened and whether it closed again), then the day-by-day timeline with a
// running balance, every Odoo voucher and every line of ours behind it.
//
// Read-only. Clicking a date opens that day in the Days view.

import React, { useMemo } from "react";
import { DAY_STATUS, DAY_STATUS_META, SOURCE_META, fmt3, formatDMY } from "./disposalLogOptions";
import { Pill } from "./disposalLogKit";
import { useTr } from "./auditUi";

const signed = (n) => `${n > 0 ? "+" : ""}${fmt3(n)}`;
const short = (iso) => formatDMY(iso).slice(0, 5);
const listDays = (days, max = 8) =>
  days.length > max ? `${days.slice(0, max).map(short).join(", ")} … (+${days.length - max})` : days.map(short).join(", ");

const TONE = {
  [DAY_STATUS.MATCH]: "green",
  [DAY_STATUS.QTY_DIFF]: "amber",
  [DAY_STATUS.ODOO_ONLY]: "red",
  [DAY_STATUS.RETURNS_ONLY]: "blue",
};

/** The month of one product as sentences, most telling first. */
function buildStory(p, rows, eps, tr = (en) => en) {
  const zero = (n) => Math.abs(n) <= eps;
  const odooDays = rows.filter((r) => r.odooQty || r.odooLines.length).map((r) => r.odooDate || r.date);
  const mineDays = rows.filter((r) => r.mineLines.length).map((r) => r.mineDate || r.date);
  const odooRefs = new Set(rows.flatMap((r) => r.odooLines.map((l) => l.ref).filter(Boolean)));
  const odooBranches = new Set(rows.flatMap((r) => r.odooLines.map((l) => l.branch).filter(Boolean)));
  const mineBranches = new Set(rows.flatMap((r) => r.mineLines.map((l) => l.customer || l.branch).filter(Boolean)));
  const odooUnits = new Set(rows.flatMap((r) => r.odooLines.map((l) => l.uom)));
  const mineUnits = new Set(rows.flatMap((r) => r.mineLines.map((l) => l.uom)));
  const actions = new Map();
  rows.forEach((r) => r.mineLines.forEach((l) => actions.set(l.action, (actions.get(l.action) || 0) + 1)));
  const changed = rows.flatMap((r) => r.mineLines.filter((l) => l.dateFrom === "log" || l.dateFrom === "stamp"));

  const lines = [];
  const unit = [...new Set([...odooUnits, ...mineUnits])].filter((u) => u && u !== "—").join("/") || p.fam;

  /* 1 — the two sides in one sentence each */
  lines.push({
    tone: "slate",
    text: odooDays.length
      ? tr(`Odoo destroyed ${fmt3(p.odooQty)} ${unit} on ${odooDays.length} day(s) (${listDays(odooDays)})`, `أعدم أودو ${fmt3(p.odooQty)} ${unit} في ${odooDays.length} يوم (${listDays(odooDays)})`) +
        `${odooRefs.size ? tr(` across ${odooRefs.size} voucher(s)`, ` عبر ${odooRefs.size} سند`) : ""}${odooBranches.size ? tr(`, posted under ${[...odooBranches].join(", ")}`, `، مرحّل باسم ${[...odooBranches].join("، ")}`) : ""}.`
      : tr("Odoo has no disposal of this product in the month.", "لا يوجد إعدام لهذا الصنف في أودو خلال الشهر."),
  });
  lines.push({
    tone: "slate",
    text: mineDays.length
      ? tr(`Our registers hold ${fmt3(p.mineQty)} ${unit} on ${mineDays.length} day(s) (${listDays(mineDays)})`, `سجلاتنا فيها ${fmt3(p.mineQty)} ${unit} في ${mineDays.length} يوم (${listDays(mineDays)})`) +
        `${mineBranches.size ? tr(`, from ${[...mineBranches].join(", ")}`, `، من ${[...mineBranches].join("، ")}`) : ""}` +
        `${actions.size ? ` — ${[...actions].map(([a, n]) => `${n}× ${a}`).join(", ")}` : ""}.`
      : tr("None of our registers records this product being destroyed in the month.", "لا يوجد في سجلاتنا إعدام لهذا الصنف خلال الشهر."),
  });

  /* 2 — the verdict */
  if (!odooDays.length) {
    lines.push({ tone: "blue", text: tr(`Verdict: returned for destruction but never posted in Odoo — the ${fmt3(p.mineQty)} is still standing in Odoo stock.`, `الحكم: أُرتجع للإعدام ولم يُرحّل في أودو — الكمية ${fmt3(p.mineQty)} ما زالت في مخزون أودو.`) });
  } else if (!mineDays.length) {
    lines.push({ tone: "red", text: tr(`Verdict: destroyed in Odoo with no return behind it — ${fmt3(p.odooQty)} is unaccounted for on our side.`, `الحكم: أُعدم في أودو بدون مرتجع — الكمية ${fmt3(p.odooQty)} غير مبرّرة من جهتنا.`) });
  } else if (zero(p.diff)) {
    lines.push({
      tone: "green",
      text: p.issues
        ? tr(`Verdict: the month balances (difference 0); the ${p.issues} day(s) that disagree are timing only — the same quantity, written on different days.`, `الحكم: الشهر متوازن (فرق 0)؛ الأيام المختلفة (${p.issues}) فرق توقيت فقط — نفس الكمية بأيام مختلفة.`)
        : tr("Verdict: the month balances and every day agrees.", "الحكم: الشهر متوازن وكل الأيام متطابقة."),
    });
  } else {
    lines.push({
      tone: p.diff < 0 ? "red" : "blue",
      text: p.diff < 0
        ? tr(`Verdict: Odoo destroyed ${fmt3(-p.diff)} more than we recorded (${fmt3(p.odooQty)} against ${fmt3(p.mineQty)}).`, `الحكم: أعدم أودو ${fmt3(-p.diff)} أكثر مما سجّلنا (${fmt3(p.odooQty)} مقابل ${fmt3(p.mineQty)}).`)
        : tr(`Verdict: we recorded ${fmt3(p.diff)} more than Odoo posted (${fmt3(p.mineQty)} against ${fmt3(p.odooQty)}).`, `الحكم: سجّلنا ${fmt3(p.diff)} أكثر مما رحّل أودو (${fmt3(p.mineQty)} مقابل ${fmt3(p.odooQty)}).`),
    });
  }

  /* 3 — where the gap opened, and whether it stayed */
  let bal = 0;
  let openedOn = "";
  let peak = { at: "", v: 0 };
  for (const r of rows) {
    bal += r.mineQty - r.odooQty;
    if (zero(bal)) openedOn = "";
    else if (!openedOn) openedOn = r.date;
    if (Math.abs(bal) > Math.abs(peak.v)) peak = { at: r.date, v: bal };
  }
  if (!zero(p.diff) && openedOn && odooDays.length && mineDays.length) {
    lines.push({ tone: "amber", text: tr(`The running balance last left zero on ${formatDMY(openedOn)} and never came back — start the investigation there.`, `الرصيد التراكمي خرج من الصفر آخر مرة بتاريخ ${formatDMY(openedOn)} ولم يعد — ابدأ التحقيق من هناك.`) });
  }
  if (peak.at && !zero(peak.v) && Math.abs(peak.v) > Math.abs(p.diff) + eps) {
    lines.push({
      tone: "violet",
      text: tr(`Mid-month the gap reached ${signed(peak.v)} on ${formatDMY(peak.at)} before narrowing again — a late posting caught up.`, `وصل الفرق في منتصف الشهر إلى ${signed(peak.v)} بتاريخ ${formatDMY(peak.at)} ثم تقلّص — ترحيل متأخر لحق به.`),
    });
  }

  /* 4 — the biggest single day */
  const worst = rows.filter((r) => r.status !== DAY_STATUS.MATCH).sort((a, b) => b.absDiff - a.absDiff)[0];
  if (worst && !zero(worst.diff)) {
    lines.push({
      tone: "amber",
      text: tr(`Biggest single day: ${formatDMY(worst.date)} — Odoo ${fmt3(worst.odooQty)} against ours ${fmt3(worst.mineQty)} (${signed(worst.diff)}, ${DAY_STATUS_META[worst.status].label.toLowerCase()}).`, `أكبر يوم: ${formatDMY(worst.date)} — أودو ${fmt3(worst.odooQty)} مقابل ${fmt3(worst.mineQty)} لدينا (${signed(worst.diff)}، ${DAY_STATUS_META[worst.status].ar}).`),
    });
  }

  /* 5 — the things that explain gaps without being stock problems */
  const shifted = rows.filter((r) => r.shiftDays);
  if (shifted.length) {
    lines.push({ tone: "violet", text: tr(`${shifted.length} day(s) paired across dates`, `${shifted.length} يوم طوبق بفارق أيام`) + ` (${shifted.map((r) => `${short(r.date)} ${r.shiftDays > 0 ? "+" : ""}${r.shiftDays}d`).join(", ")}) — ` + tr("the normal lag between the return and the voucher.", "التأخير الطبيعي بين المرتجع والسند.") });
  }
  if (changed.length) {
    lines.push({ tone: "blue", text: tr(`${changed.length} of our line(s) are dated by the day their action was changed, not the day of the return.`, `${changed.length} من أسطرنا مؤرّخة بيوم تغيير الإجراء وليس بيوم المرتجع.`) });
  }
  if (odooUnits.size && mineUnits.size && [...odooUnits].sort().join() !== [...mineUnits].sort().join()) {
    lines.push({ tone: "violet", text: tr(`Units disagree: Odoo uses ${[...odooUnits].join("/")}, our registers ${[...mineUnits].join("/")}. If one plate is not one unit of ours, the difference is a conversion, not a loss.`, `الوحدات مختلفة: أودو يستخدم ${[...odooUnits].join("/")} وسجلاتنا ${[...mineUnits].join("/")}. إذا لم يكن الصحن يساوي وحدة عندنا فالفرق تحويل وليس فقداً.`) });
  }
  const onlyOdoo = rows.filter((r) => r.status === DAY_STATUS.ODOO_ONLY);
  const onlyMine = rows.filter((r) => r.status === DAY_STATUS.RETURNS_ONLY);
  if (onlyOdoo.length && onlyMine.length) {
    lines.push({ tone: "amber", text: tr(`It sits on one side only on ${onlyOdoo.length} Odoo day(s) and ${onlyMine.length} day(s) of ours — widening the day window may pair some of them.`, `موجود في طرف واحد فقط في ${onlyOdoo.length} يوم بأودو و${onlyMine.length} يوم لدينا — توسيع تسامح الأيام قد يطابق بعضها.`) });
  }
  if (odooBranches.size && mineBranches.size && ![...odooBranches].some((b) => mineBranches.has(b))) {
    lines.push({ tone: "amber", text: tr(`Odoo posts it under ${[...odooBranches].join(", ")}, but our returns come from ${[...mineBranches].join(", ")} — check which site the voucher belongs to.`, `أودو يرحّله باسم ${[...odooBranches].join("، ")} لكن مرتجعاتنا من ${[...mineBranches].join("، ")} — تحقق لأي فرع يعود السند.`) });
  }
  return lines;
}

export default function ProductStory({ product, rows, tolerance = 0.005, onOpenDay, children }) {
  const { tr, isAr, lang } = useTr();
  const eps = Math.max(Number(tolerance) || 0, 0.0005);

  const timeline = useMemo(() => {
    let bal = 0;
    return [...rows]
      .sort((a, b) => a.date.localeCompare(b.date) || String(a.mineDate).localeCompare(String(b.mineDate)))
      .map((r) => {
        bal += r.mineQty - r.odooQty;
        return { ...r, balance: bal };
      });
  }, [rows]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const story = useMemo(() => buildStory(product, timeline, eps, tr), [product, timeline, eps, lang]);

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <strong>📖 {product.code ? `${product.code} · ` : ""}{product.product}</strong>
        <Pill tone="slate">{product.fam}</Pill>
        <Pill tone="slate">Odoo {fmt3(product.odooQty)}</Pill>
        <Pill tone="teal">{tr("Ours", "لدينا")} {fmt3(product.mineQty)}</Pill>
        <Pill tone={Math.abs(product.diff) <= eps ? "green" : product.diff < 0 ? "red" : "blue"}>{tr("Difference", "الفرق")} {signed(product.diff)}</Pill>
        <Pill tone="slate">{product.match}/{product.days} {tr("clean day(s)", "يوم سليم")}</Pill>
      </div>

      <div className="dlx-findings" style={{ gridTemplateColumns: "1fr" }}>
        <div className="dlx-finding dlx-fi-slate" style={{ padding: "10px 14px" }}>
          <strong>{tr("The story", "قصة المنتج")}</strong>
          {story.map((s, i) => (
            <p key={i} style={{ margin: "4px 0", display: "flex", gap: 8, alignItems: "baseline" }}>
              <span className={`dlx-dot dlx-dot-${s.tone === "violet" ? "blue" : s.tone}`} style={{ flex: "none", marginTop: 6 }} />
              <span>{s.text}</span>
            </p>
          ))}
        </div>
      </div>

      <table className="dlx-subTable">
        <thead>
          <tr>
            <th>{tr("Date", "التاريخ")}</th>
            <th>{tr("Odoo — what was posted", "أودو — ما تم ترحيله")}</th>
            <th className="num">Odoo</th>
            <th>{tr("Ours — what was recorded", "لدينا — ما تم تسجيله")}</th>
            <th className="num">{tr("Ours", "لدينا")}</th>
            <th className="num">{tr("Day diff", "فرق اليوم")}</th>
            <th className="num" title={tr("Ours minus Odoo, added up day after day", "لدينا ناقص أودو، تراكمياً يوماً بعد يوم")}>{tr("Running balance", "الرصيد التراكمي")}</th>
            <th>{tr("Status", "الحالة")}</th>
          </tr>
        </thead>
        <tbody>
          {timeline.map((r) => (
            <tr key={r.key} style={{ verticalAlign: "top" }}>
              <td style={{ whiteSpace: "nowrap" }}>
                <button className="dlx-rowBtn" style={{ padding: 0 }} title={tr("Open this day", "افتح هذا اليوم")} onClick={() => onOpenDay?.(r.date)}>
                  {formatDMY(r.date)}
                </button>
                {r.shiftDays ? <div className="dlx-muted">{tr("ours", "لدينا")} {short(r.mineDate)} ({r.shiftDays > 0 ? "+" : ""}{r.shiftDays}d)</div> : null}
              </td>
              <td>
                {r.odooLines.length
                  ? r.odooLines.map((l, i) => (
                      <div key={i}>
                        {fmt3(l.qty)} {l.uom} · {l.branch || "—"}{l.ref ? <span className="mono"> · {l.ref}</span> : null}
                      </div>
                    ))
                  : <span className="dlx-muted">—</span>}
              </td>
              <td className="num">{r.odooQty ? fmt3(r.odooQty) : ""}</td>
              <td>
                {r.mineLines.length
                  ? r.mineLines.map((l, i) => (
                      <div key={i}>
                        {fmt3(l.qty)} {l.uom} · {SOURCE_META[l.source]?.mark} {l.customer || l.branch || "—"} · {l.action}
                        {l.refMatch ? <span title={tr(`Paired with Odoo ${l.refMatch} by the voucher no.${l.refFromDate ? ` (written ${formatDMY(l.refFromDate)})` : ""}`, `مطابق مع أودو ${l.refMatch} برقم السند${l.refFromDate ? ` (مكتوب ${formatDMY(l.refFromDate)})` : ""}`)}> 🔗 {String(l.refMatch).split("/").pop()}{l.refFromDate ? ` ← ${short(l.refFromDate)}` : ""}</span> : null}
                        {l.refMatch && l.dateFrom === "ref" ? null : l.dateFrom === "late" ? <span title={tr(`Action changed late (${formatDMY(l.changedAt)}) — kept on the report date`, `تغيّر الإجراء متأخراً (${formatDMY(l.changedAt)}) — بقي على تاريخ التقرير`)}> ✎ {short(l.changedAt)}</span> : l.dateFrom !== "report" ? <span title={`Report dated ${formatDMY(l.reportDate)}; action changed on ${formatDMY(l.date)}`}> ↻ {short(l.reportDate)}</span> : null}
                        {l.remarks ? <span className="dlx-muted"> — {l.remarks}</span> : null}
                      </div>
                    ))
                  : <span className="dlx-muted">—</span>}
              </td>
              <td className="num">{r.mineLines.length ? fmt3(r.mineQty) : ""}</td>
              <td className="num" style={{ color: Math.abs(r.diff) <= eps ? undefined : r.diff < 0 ? "#b91c1c" : "#1d4ed8" }}>
                {Math.abs(r.diff) <= eps ? "0" : signed(r.diff)}
              </td>
              <td className="num" style={{ fontWeight: 900, color: Math.abs(r.balance) <= eps ? "#047857" : r.balance < 0 ? "#b91c1c" : "#1d4ed8" }}>
                {Math.abs(r.balance) <= eps ? "0" : signed(r.balance)}
              </td>
              <td>
                <Pill tone={TONE[r.status]}>{DAY_STATUS_META[r.status].icon} {isAr ? DAY_STATUS_META[r.status].ar : DAY_STATUS_META[r.status].label}</Pill>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {children}
    </div>
  );
}
