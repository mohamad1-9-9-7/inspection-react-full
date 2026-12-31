// src/pages/inspection/BranchBreakdownSheet.jsx
// Branch breakdown — the full report for one branch, opened from the ranking table:
// the open issues (with a link to each), every criterion with its records (expandable),
// the bonuses and penalties, the gaps and strengths, and a clean print/PDF report.
// Scores come from branchScoring.js; the raw records from rankingData.js (metrics).
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiChevronDown, FiChevronUp, FiExternalLink, FiPrinter, FiX } from "react-icons/fi";
import { BONUS_META, criterionName, round1, STATUS_COLOR, statusOf } from "./branchScoring";
import { getInspectionBranchLabel, inspectionBranchIcon } from "./inspectionBranches";

const DAY = 86400000;
const ymd = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const LIST_CAP = 60;
const pct = (n) => (n === null || n === undefined ? "—" : round1(n).toFixed(1));
const ts = (d) => (d instanceof Date && !isNaN(d) ? d.getTime() : 0);

/* ===================== Issues & gaps (pure) ===================== */

/** Every open problem of the branch, critical first. Each one carries a link. */
export function buildIssues(m, asOf, params, tr) {
  const out = [];
  for (const a of m.alertItems || []) {
    if (!a.open) continue;
    out.push({
      severity: a.severity === "critical" ? "critical" : "warning",
      kind: tr("Alert", "تنبيه"),
      title: a.title,
      at: a.at,
      link: a.link || "/alerts",
    });
  }
  for (const f of m.findings || []) {
    if (!f.open || !f.date) continue;
    if ((asOf - f.date) / DAY <= params.slaDays) continue;
    out.push({
      severity: "warning",
      kind: tr("Late finding", "ملاحظة متأخرة"),
      title: `${f.title}${f.ref ? ` · ${f.ref}` : ""}`,
      at: f.date,
      link: f.link || "/monitor",
    });
  }
  const certLine = (name, expiry, link) => {
    if (!expiry) return;
    const days = (expiry - asOf) / DAY;
    if (days < -params.certGraceDays) {
      out.push({ severity: "critical", kind: tr("Expired", "منتهية"), title: name, at: expiry, link });
    } else if (days <= 30) {
      out.push({
        severity: "warning",
        kind: days < 0 ? tr("Expired (in grace)", "منتهية ضمن السماح") : tr("Expiring soon", "قريبة من الانتهاء"),
        title: name,
        at: expiry,
        link,
      });
    }
  };
  for (const o of m.ohc || []) certLine(`${tr("Health card (OHC)", "شهادة صحية (OHC)")} — ${o.name}`, o.expiry, o.link);
  for (const c of m.certs || []) certLine(`${c.name}${c.certNo ? ` · ${c.certNo}` : ""}`, c.validTo, c.link);
  return out.sort((a, b) => (a.severity === "critical" ? 0 : 1) - (b.severity === "critical" ? 0 : 1) || ts(b.at) - ts(a.at));
}

/** Certificate state for display: valid · expiring · grace · expired. */
function certState(validTo, asOf, params) {
  if (!validTo) return "valid";
  const days = (validTo - asOf) / DAY;
  if (days < -params.certGraceDays) return "expired";
  if (days < 0) return "grace";
  if (days <= 30) return "expiring";
  return "valid";
}

const RECOMMEND = {
  daily: { en: "Fill in the missing daily logs.", ar: "استكمال السجلات اليومية الناقصة." },
  findings: { en: "Close the open findings and CAPAs.", ar: "إغلاق الملاحظات والإجراءات التصحيحية المفتوحة." },
  temperature: { en: "Review the out-of-range readings and their corrective actions.", ar: "مراجعة القراءات خارج النطاق وإجراءاتها التصحيحية." },
  certs: { en: "Renew the expired or expiring certificates.", ar: "تجديد الشهادات المنتهية أو القريبة من الانتهاء." },
  maintenance: { en: "Follow up the open maintenance requests.", ar: "متابعة طلبات الصيانة المفتوحة." },
  report: { en: "Review the records of this report type.", ar: "مراجعة السجلات من هذا النوع." },
  alert: { en: "Clear the alerts of this rule.", ar: "معالجة تنبيهات هذه القاعدة." },
};
const recommendKey = (c) => {
  if (!c) return null;
  if (c.mode === "manual") return null;
  const s = String(c.source || "");
  if (s.startsWith("report:")) return "report";
  if (s.startsWith("alert:")) return "alert";
  return s === "daily" || s === "findings" || s === "temperature" || s === "certs" || s === "maintenance" ? s : null;
};

/* ===================== Records per criterion ===================== */

function naReason(c, tr) {
  const s = String(c.source || "");
  if (c.mode === "manual") return tr("No manual grade entered for this branch.", "لم يُدخل تقييم يدوي لهذا الفرع.");
  if (s === "daily") return tr("No daily logs are recorded for this branch in the selected period.", "لا توجد سجلات يومية مسجلة لهذا الفرع في الفترة المختارة.");
  if (s === "findings") return tr("No inspection or NCR reports for this branch in the selected period.", "لا توجد تقارير تفتيش أو NCR لهذا الفرع في الفترة المختارة.");
  if (s === "temperature") return tr("No temperature readings for this branch in the selected period.", "لا توجد قراءات حرارة لهذا الفرع في الفترة المختارة.");
  if (s === "certs") return tr("No certificates are registered for this branch.", "لا توجد شهادات مسجلة لهذا الفرع.");
  if (s === "maintenance") return tr("No maintenance requests for this branch in the selected period.", "لا توجد طلبات صيانة لهذا الفرع في الفترة المختارة.");
  if (s.startsWith("report:")) return tr("This branch has no record of this report type in the selected period.", "لم يُسجَّل لهذا الفرع أي سجل من هذا النوع في الفترة المختارة.");
  return tr("No data for this criterion in the selected period.", "لا توجد بيانات لهذا المعيار في الفترة المختارة.");
}

function Records({ c, m, asOf, params, tr, isAr, goTo, fmtD, fmtDT }) {
  const s = String(c.source || "");
  const linkBtn = (link, label) => (
    <button type="button" className="bd-link" onClick={() => goTo(link)}>{label} <FiExternalLink size={12} /></button>
  );

  if (c.mode === "manual") {
    return <div className="bd-note">{tr("Manual grade — edit it in the manual grades section below.", "تقييم يدوي — عدّله من قسم التقييم اليدوي أدناه.")}</div>;
  }

  if (s === "daily") {
    const d = m.dailyLogs;
    if (!d) return <div className="bd-note">{naReason(c, tr)}</div>;
    const miss = d.missing || [];
    return (
      <>
        <div className="bd-note">{tr("Filed", "المرفوع")}: <b>{d.done}</b> / {d.expected} · {tr("Missing", "الناقص")}: <b>{miss.length}</b></div>
        {miss.slice(0, LIST_CAP).map((x, i) => (
          <div key={`${x.type}-${x.day}-${i}`} className="bd-item"><span>{x.day}</span><small>{x.type}</small></div>
        ))}
        {miss.length > LIST_CAP && <div className="bd-note">+{miss.length - LIST_CAP} {tr("more", "إضافية")}</div>}
        {linkBtn("/monitor", tr("Open the daily monitor", "فتح المراقبة اليومية"))}
      </>
    );
  }

  if (s === "findings") {
    const list = [...(m.findings || [])].sort((a, b) => Number(b.open) - Number(a.open) || ts(b.date) - ts(a.date));
    if (!list.length) return <div className="bd-note">{naReason(c, tr)}</div>;
    const openN = list.filter((f) => f.open).length;
    return (
      <>
        <div className="bd-note">{tr("Open", "مفتوحة")}: <b>{openN}</b> / {list.length}</div>
        {list.slice(0, LIST_CAP).map((f, i) => (
          <div key={`${f.reportId}-${i}`} className="bd-item">
            <span>{f.title}{f.ref ? <small> · {f.ref}</small> : null}</span>
            <span><small>{fmtD(f.date)}</small> <span className={`bd-pill ${f.open ? "warning" : "ok"}`}>{f.open ? tr("Open", "مفتوحة") : tr("Closed", "مغلقة")}</span></span>
            {linkBtn(f.link, tr("Open", "فتح"))}
          </div>
        ))}
      </>
    );
  }

  if (s === "temperature") {
    const t = m.temperature;
    if (!t) return <div className="bd-note">{naReason(c, tr)}</div>;
    const items = (m.alertItems || []).filter((a) => a.rule === "temperature").sort((a, b) => ts(b.at) - ts(a.at));
    const last = items.find((a) => a.at);
    return (
      <>
        <div className="bd-note">{tr("Readings", "القراءات")}: <b>{t.readings}</b> · {tr("Out of range", "خارج النطاق")}: <b>{t.outOfRange}</b>
          {last ? <> · {tr("Last out-of-range", "آخر مخالفة")}: <b>{fmtDT(last.at)}</b></> : null}</div>
        {items.slice(0, LIST_CAP).map((a, i) => (
          <div key={`${a.id}-${i}`} className="bd-item">
            <span>{a.title}{a.body ? <small> — {a.body}</small> : null}</span>
            <span><small>{fmtDT(a.at)}</small> <span className={`bd-pill ${a.severity === "critical" ? "critical" : "warning"}`}>{a.severity === "critical" ? "Critical" : "Warning"}</span></span>
            {linkBtn(a.link || "/monitor", tr("Open", "فتح"))}
          </div>
        ))}
        {linkBtn("/monitor", tr("Open the temperature log", "فتح سجل الحرارة"))}
      </>
    );
  }

  if (s === "certs") {
    const branchCerts = m.certs || [];
    const staff = [...(m.ohc || [])].sort((a, b) => ts(a.expiry) - ts(b.expiry));
    if (!branchCerts.length && !staff.length) return <div className="bd-note">{naReason(c, tr)}</div>;
    const stateLabel = { valid: tr("Valid", "سارية"), expiring: tr("Expiring soon", "قريبة الانتهاء"), grace: tr("Expired (grace)", "منتهية (سماح)"), expired: tr("Expired", "منتهية") };
    const stateTone = { valid: "ok", expiring: "warning", grace: "warning", expired: "critical" };
    return (
      <>
        <div className="bd-note">{tr("The score uses the branch certificates. Staff health cards are listed for follow-up.", "الدرجة تُحسب من شهادات الفرع. شهادات الموظفين الصحية معروضة للمتابعة.")}</div>
        {branchCerts.map((cert, i) => {
          const st = certState(cert.validTo, asOf, params);
          return (
            <div key={`cert-${i}`} className="bd-item">
              <span>{cert.name}{cert.certNo ? <small> · {cert.certNo}</small> : null}</span>
              <span><small>{tr("Valid to", "صالحة حتى")} {fmtD(cert.validTo)}</small> <span className={`bd-pill ${stateTone[st]}`}>{stateLabel[st]}</span></span>
              {linkBtn(cert.link, tr("Open", "فتح"))}
            </div>
          );
        })}
        {staff.length > 0 && <div className="bd-sec" style={{ margin: "10px 0 4px" }}>{tr("Staff health cards (OHC)", "الشهادات الصحية للموظفين (OHC)")}</div>}
        {staff.slice(0, LIST_CAP).map((o, i) => {
          const st = certState(o.expiry, asOf, params);
          return (
            <div key={`ohc-${o.id ?? i}`} className="bd-item">
              <span>{o.name}</span>
              <span><small>{tr("Expires", "تنتهي")} {fmtD(o.expiry)}</small> <span className={`bd-pill ${stateTone[st]}`}>{stateLabel[st]}</span></span>
              {linkBtn(o.link, tr("Open", "فتح"))}
            </div>
          );
        })}
      </>
    );
  }

  if (s === "maintenance") {
    const mt = m.maintenance;
    if (!mt) return <div className="bd-note">{naReason(c, tr)}</div>;
    const open = [...(mt.open || [])].sort((a, b) => ts(a.date) - ts(b.date));
    const oldest = open.find((x) => x.date);
    return (
      <>
        <div className="bd-note">{tr("Open requests", "طلبات مفتوحة")}: <b>{open.length}</b> / {mt.total}
          {oldest ? <> · {tr("Oldest", "الأقدم")}: <b>{fmtD(oldest.date)}</b></> : null}</div>
        {open.slice(0, LIST_CAP).map((x, i) => (
          <div key={`${x.id}-${i}`} className="bd-item">
            <span>{x.title}{x.ref ? <small> · {x.ref}</small> : null}</span>
            <span><small>{fmtD(x.date)}</small> <span className="bd-pill warning">{x.status}</span></span>
            {linkBtn(x.link, tr("Open", "فتح"))}
          </div>
        ))}
      </>
    );
  }

  if (s.startsWith("report:")) {
    const type = s.slice("report:".length);
    if (!m.reports) return <div className="bd-note">{naReason(c, tr)}</div>;
    const items = [...(m.reportItems?.[type] || [])].sort((a, b) => ts(b.date) - ts(a.date));
    return (
      <>
        <div className="bd-note">{tr("Records in the period", "السجلات في الفترة")}: <b>{m.reports[type] || 0}</b></div>
        {items.slice(0, LIST_CAP).map((x, i) => (
          <div key={`${x.id}-${i}`} className="bd-item">
            <span>{x.title}</span>
            <span><small>{fmtD(x.date)}</small></span>
            {linkBtn(x.link, tr("Open", "فتح"))}
          </div>
        ))}
      </>
    );
  }

  if (s.startsWith("alert:")) {
    const rule = s.slice("alert:".length);
    const items = (m.alertItems || []).filter((a) => a.rule === rule).sort((a, b) => ts(b.at) - ts(a.at));
    return (
      <>
        <div className="bd-note">{tr("Alerts in the period", "التنبيهات في الفترة")}: <b>{m.alerts?.[rule] || 0}</b></div>
        {items.slice(0, LIST_CAP).map((a, i) => (
          <div key={`${a.id}-${i}`} className="bd-item">
            <span>{a.title}</span>
            <span><small>{fmtDT(a.at)}</small> <span className={`bd-pill ${a.severity === "critical" ? "critical" : "warning"}`}>{a.status}</span></span>
            {linkBtn(a.link || "/alerts", tr("Open", "فتح"))}
          </div>
        ))}
      </>
    );
  }

  return <div className="bd-note">{naReason(c, tr)}</div>;
}

/* ===================== Sheet ===================== */

export default function BranchBreakdownSheet({ detail, metrics, criteria, params, asOf, manualScores, isAr, periodLabel, onClose, onSetManual }) {
  const navigate = useNavigate();
  const tr = (en, ar) => (isAr ? ar : en);
  const code = detail.code;
  const m = metrics[code] || {};
  const label = getInspectionBranchLabel(code, isAr ? "ar" : "en");
  const crit = (key) => criteria.find((c) => c.key === key);
  const [openKeys, setOpenKeys] = useState({});
  const toggle = (k) => setOpenKeys((s) => ({ ...s, [k]: !s[k] }));

  const goTo = (link) => {
    if (!link) return;
    if (link.startsWith("/")) { navigate(link); return; }
    if (/^https:\/\//.test(link)) window.open(link, "_blank", "noopener,noreferrer");
  };
  const fmtD = (d) => (d ? ymd(d) : "—");
  const fmtDT = (d) => (d instanceof Date && !isNaN(d)
    ? d.toLocaleString(isAr ? "ar-AE" : "en-GB", { timeZone: "Asia/Dubai", dateStyle: "medium", timeStyle: "short" })
    : "—");

  const issues = buildIssues(m, asOf, params, tr);
  const criticalIssues = issues.filter((i) => i.severity === "critical");
  const scoredParts = detail.parts.filter((p) => !p.na);
  const naParts = detail.parts.filter((p) => p.na);
  const lows = scoredParts.filter((p) => p.score < 70).sort((a, b) => a.score - b.score);
  const strengths = scoredParts.filter((p) => p.score >= 90);
  const mostlyNA = detail.parts.length > 0 && naParts.length > detail.parts.length / 2;

  const nameOf = (key) => criterionName(crit(key), isAr);
  const recs = [];
  for (const p of [...lows, ...naParts]) {
    const k = recommendKey(crit(p.key));
    if (k && !recs.includes(k)) recs.push(k);
  }

  const statusTone = (score) => STATUS_COLOR[statusOf(score)];
  const manualCriteria = criteria.filter((c) => c.enabled && c.mode === "manual");

  return (
    <>
      <div className="bd-overlay" onClick={onClose} role="dialog" aria-modal="true">
        <style>{`
          .bd-overlay{position:fixed;inset:0;background:rgba(0,0,0,.42);z-index:1000;display:flex;justify-content:center;align-items:flex-end;padding:12px;box-sizing:border-box}
          @media (min-width:800px){.bd-overlay{align-items:center}}
          .bd-sheet{background:var(--ir-card,#fff);color:var(--ir-ink,#0f172a);border:1px solid var(--ir-line,#dbe4e2);border-radius:18px;width:min(980px,100%);max-height:92vh;overflow:auto;padding:16px;box-shadow:0 30px 70px rgba(0,0,0,.25);box-sizing:border-box;font-family:Cairo,Arial,sans-serif}
          .bd-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px}
          .bd-head h2{margin:0;font-size:17px;font-weight:1000}
          .bd-btns{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
          .bd-btn{min-height:34px;padding:6px 12px;border-radius:10px;border:1px solid var(--ir-line,#dbe4e2);background:var(--ir-fill,#f8fafc);color:var(--ir-ink,#0f172a);font-family:inherit;font-size:13px;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
          .bd-btn.primary{background:linear-gradient(135deg,#0f766e,#14b8a6);border-color:transparent;color:#fff}
          .bd-x{width:34px;height:34px;border-radius:50%;border:1px solid var(--ir-line,#dbe4e2);background:var(--ir-fill,#f8fafc);color:var(--ir-ink,#0f172a);display:grid;place-items:center;cursor:pointer}
          .bd-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:6px}
          .bd-kpi{background:var(--ir-fill,#f8fafc);border:1px solid var(--ir-line,#dbe4e2);border-radius:12px;padding:10px}
          .bd-kpi b{display:block;font-size:18px;font-weight:1000}
          .bd-kpi span{font-size:11px;font-weight:800;color:var(--ir-sub,#475569)}
          .bd-sec{font-size:14px;font-weight:1000;margin:16px 0 6px}
          .bd-item{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid var(--ir-line,#dbe4e2);font-size:12px;font-weight:700}
          .bd-item:last-child{border-bottom:0}
          .bd-item small{color:var(--ir-sub,#475569);font-weight:700}
          .bd-issue{padding:9px 10px;border-radius:12px;background:var(--ir-fill,#f8fafc);border:1px solid var(--ir-line,#dbe4e2);margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
          .bd-pill{display:inline-block;font-size:11px;font-weight:900;padding:3px 8px;border-radius:999px;white-space:nowrap}
          .bd-pill.critical{background:rgba(220,38,38,.14);color:#dc2626}
          .bd-pill.warning{background:rgba(217,119,6,.14);color:#b45309}
          .bd-pill.ok{background:rgba(5,150,105,.14);color:#059669}
          .bd-crit{border:1px solid var(--ir-line,#dbe4e2);border-radius:12px;padding:9px 10px;margin-bottom:6px;background:var(--ir-fill,#f8fafc)}
          .bd-critRow{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) auto auto;gap:8px;align-items:center;font-size:13px;font-weight:800}
          .bd-bar{height:6px;border-radius:999px;background:var(--ir-line,#dbe4e2);overflow:hidden}
          .bd-bar>i{display:block;height:100%;border-radius:999px}
          .bd-more{background:none;border:1px solid var(--ir-line,#dbe4e2);border-radius:8px;padding:4px 8px;font-size:12px;font-weight:900;color:var(--ir-ink,#0f172a);cursor:pointer;font-family:inherit;display:inline-flex;align-items:center;gap:4px}
          .bd-records{margin-top:8px;border-top:1px dashed var(--ir-line,#dbe4e2);padding-top:8px}
          .bd-link{background:none;border:0;color:var(--ir-accent,#0f766e);font-weight:900;font-size:12px;cursor:pointer;font-family:inherit;padding:4px 0;display:inline-flex;align-items:center;gap:4px}
          .bd-note{font-size:12px;font-weight:800;color:var(--ir-sub,#475569);margin:4px 0;line-height:1.6}
          .bd-warn{background:rgba(217,119,6,.14);color:#b45309;border-radius:10px;padding:8px 10px;font-size:12px;font-weight:800;margin:6px 0}
          .bd-ok{color:#059669;font-weight:900;font-size:13px}
          .bd-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--ir-line,#dbe4e2);font-size:13px;font-weight:800}
          .bd-row:last-child{border-bottom:0}
          .bd-report{display:none}
          @media (max-width:720px){.bd-kpis{grid-template-columns:1fr 1fr}.bd-critRow{grid-template-columns:1fr auto}}
          @media print{
            .ir-shell,.bd-overlay{display:none!important}
            .bd-report{display:block!important;background:#fff!important;color:#000!important;font-size:11px;padding:0}
            .bd-report h1{font-size:16px;margin:0 0 4px;color:#000}
            .bd-report h2{font-size:13px;margin:12px 0 4px;color:#000;border-bottom:1px solid #000;padding-bottom:2px}
            .bd-report table{width:100%;border-collapse:collapse}
            .bd-report th,.bd-report td{border:1px solid #000;padding:4px 6px;text-align:start;color:#000;background:#fff}
            .bd-report li{margin:2px 0}
          }
        `}</style>

        <div className="bd-sheet" onClick={(e) => e.stopPropagation()}>
          <div className="bd-head">
            <h2>{inspectionBranchIcon(code)} {label}</h2>
            <div className="bd-btns">
              <button type="button" className="bd-btn primary" onClick={() => window.print()}>
                <FiPrinter size={14} /> {tr("Branch report (PDF)", "تقرير الفرع (PDF)")}
              </button>
              <button type="button" className="bd-x" onClick={onClose} aria-label="close"><FiX size={16} /></button>
            </div>
          </div>
          <div className="bd-note">{tr("Period", "الفترة")}: {periodLabel}</div>

          <div className="bd-kpis">
            <div className="bd-kpi"><b style={{ color: statusTone(detail.final) }}>{pct(detail.final)}</b><span>{tr("final /100", "النتيجة النهائية /100")}</span></div>
            <div className="bd-kpi"><b>{pct(detail.base)}</b><span>{tr("base (criteria)", "الأساس (المعايير)")}</span></div>
            <div className="bd-kpi"><b>{detail.bonus > 0 ? `+${detail.bonus}` : detail.bonus}</b><span>{tr("bonus / penalty", "بونص / خصم")}</span></div>
            <div className="bd-kpi"><b>#{detail.rank ?? "—"}</b><span>{tr("rank", "الترتيب")}</span></div>
          </div>

          {/* 1 — open issues */}
          <div className="bd-sec">{tr("Open alerts & issues", "التنبيهات والمشاكل المفتوحة")} ({issues.length})</div>
          {issues.length === 0 ? (
            <div className="bd-ok">{tr("No open issues for this branch.", "لا توجد مشاكل مفتوحة لهذا الفرع.")}</div>
          ) : issues.map((x, i) => (
            <div key={`${x.link}-${i}`} className="bd-issue">
              <div>
                <span className={`bd-pill ${x.severity}`}>{x.severity === "critical" ? "Critical" : "Warning"}</span>{" "}
                <b>{x.title}</b>
                <div className="bd-note" style={{ margin: "2px 0 0" }}>{x.kind} · {x.at instanceof Date ? fmtDT(x.at) : "—"}</div>
              </div>
              <button type="button" className="bd-link" onClick={() => goTo(x.link)}>{tr("Open", "فتح")} <FiExternalLink size={12} /></button>
            </div>
          ))}

          {/* 2 — criteria with their records */}
          <div className="bd-sec">{tr("Per criterion", "تفصيل كل معيار")}</div>
          {detail.parts.map((p) => {
            const c = crit(p.key);
            const color = p.na ? "#94a3b8" : statusTone(p.score);
            const isOpen = !!openKeys[p.key];
            return (
              <div key={p.key} className="bd-crit">
                <div className="bd-critRow">
                  <div>{criterionName(c, isAr)} <span style={{ color: "var(--ir-sub,#475569)", fontSize: 11 }}>{p.weight}%</span></div>
                  <div className="bd-bar"><i style={{ width: `${p.na ? 0 : p.score}%`, background: color }} /></div>
                  <div>{p.na ? <span className="bd-pill grey">N/A</span> : <b style={{ color }}>{pct(p.score)}</b>}</div>
                  <button type="button" className="bd-more" onClick={() => toggle(p.key)} aria-expanded={isOpen}>
                    {tr("Records", "السجلات")} {isOpen ? <FiChevronUp size={12} /> : <FiChevronDown size={12} />}
                  </button>
                </div>
                {p.na && <div className="bd-note" style={{ marginTop: 4 }}>{naReason(c, tr)}</div>}
                {isOpen && (
                  <div className="bd-records">
                    <Records c={c} m={m} asOf={asOf} params={params} tr={tr} isAr={isAr} goTo={goTo} fmtD={fmtD} fmtDT={fmtDT} />
                  </div>
                )}
              </div>
            );
          })}
          {naParts.length > 0 && (
            <div className="bd-note">{tr("N/A criteria are left out: the rest are re-weighted, so a missing feed does not count as zero.", "المعايير N/A مستبعدة: الباقي يُعاد توزيعه، فغياب مصدر لا يُحسب صفراً.")}</div>
          )}

          {/* 3 — bonuses */}
          <div className="bd-sec">{tr("Bonus & penalties", "البونص والخصم")}</div>
          {detail.bonuses.length === 0 ? (
            <div className="bd-note">{tr("None applied this period.", "لا شيء في هذه الفترة.")}</div>
          ) : detail.bonuses.map((b) => (
            <div key={b.key} className="bd-row">
              <div>{isAr ? BONUS_META[b.key].labelAr : BONUS_META[b.key].labelEn} <small>×{b.count}</small></div>
              <b style={{ color: b.kind === "bonus" ? "#059669" : "#dc2626" }}>{b.kind === "bonus" ? "+" : "−"}{b.points * b.count}</b>
            </div>
          ))}

          {/* 4 — gaps & strengths */}
          <div className="bd-sec">{tr("Gaps & strengths", "الفجوات ونقاط القوة")}</div>
          {mostlyNA && (
            <div className="bd-warn">⚠️ {tr(
              `${naParts.length} of ${detail.parts.length} criteria have no data for this branch — the score is not a fair comparison yet.`,
              `${naParts.length} من ${detail.parts.length} معايير بلا بيانات لهذا الفرع — الدرجة لا تصلح لمقارنة عادلة بعد.`
            )}</div>
          )}
          <div className="bd-note"><b>{tr("Gaps", "الفجوات")}:</b></div>
          {criticalIssues.length === 0 && lows.length === 0 && !mostlyNA ? (
            <div className="bd-ok">{tr("No gaps found.", "لا توجد فجوات.")}</div>
          ) : (
            <ul style={{ margin: "4px 0 8px", paddingInlineStart: 18, fontSize: 13, fontWeight: 800 }}>
              {criticalIssues.map((x, i) => <li key={`ci-${i}`} style={{ color: "#dc2626" }}>🚩 {x.title}</li>)}
              {lows.map((p) => <li key={`lo-${p.key}`}>📉 {nameOf(p.key)}: {pct(p.score)} /100</li>)}
              {naParts.map((p) => <li key={`na-${p.key}`} style={{ color: "var(--ir-sub,#475569)" }}>ℹ️ {nameOf(p.key)}: N/A</li>)}
            </ul>
          )}
          <div className="bd-note"><b>{tr("Strengths", "نقاط القوة")}:</b> {strengths.map((p) => nameOf(p.key)).join(" · ") || "—"}</div>

          {/* 5 — manual grades */}
          {manualCriteria.length > 0 && (
            <>
              <div className="bd-sec">{tr("Manual grades (0–100)", "التقييم اليدوي (0–100)")}</div>
              {manualCriteria.map((c) => (
                <div key={c.key} className="bd-row">
                  <div>{criterionName(c, isAr)} {c.direction === "lower" && <small>({tr("problem level", "مستوى الخلل")})</small>}</div>
                  <input type="number" min={0} max={100} className="bd-btn" style={{ width: 90 }}
                    defaultValue={manualScores?.[c.key]?.[code] ?? ""}
                    key={`${code}-${c.key}`}
                    onBlur={(e) => {
                      const prev = manualScores?.[c.key]?.[code] ?? "";
                      if (String(e.target.value) !== String(prev)) onSetManual(c.key, code, e.target.value);
                    }} />
                </div>
              ))}
              <div className="bd-note">{tr("Saved when you leave the box.", "يُحفظ عند الخروج من الخانة.")}</div>
            </>
          )}
        </div>
      </div>

      {/* Print-only branch report (hidden on screen) */}
      <div className="bd-report" aria-hidden="true">
        <h1>{tr("Branch report", "تقرير الفرع")} — {label}</h1>
        <div>{tr("Period", "الفترة")}: {periodLabel} · {tr("Generated", "تاريخ الإنشاء")}: {new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Dubai" })}</div>
        <h2>{tr("Result", "النتيجة")}</h2>
        <div>{tr("Final score", "النتيجة النهائية")}: <b>{pct(detail.final)} / 100</b> · {tr("Base", "الأساس")}: {pct(detail.base)} · {tr("Bonus / penalty", "بونص / خصم")}: {detail.bonus} · {tr("Rank", "الترتيب")}: {detail.rank ?? "—"}</div>
        <h2>{tr("Criteria", "المعايير")}</h2>
        <table>
          <thead><tr><th>{tr("Criterion", "المعيار")}</th><th>{tr("Weight", "الوزن")}</th><th>{tr("Score", "النتيجة")}</th></tr></thead>
          <tbody>
            {detail.parts.map((p) => (
              <tr key={p.key}>
                <td>{nameOf(p.key)}</td>
                <td>{p.weight}%</td>
                <td>{p.na ? `N/A — ${naReason(crit(p.key), tr)}` : `${pct(p.score)} /100`}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2>{tr("Open alerts & issues", "التنبيهات والمشاكل المفتوحة")}</h2>
        {issues.length === 0 ? <div>{tr("None.", "لا شيء.")}</div> : (
          <table>
            <thead><tr><th>{tr("Severity", "الخطورة")}</th><th>{tr("Issue", "المشكلة")}</th><th>{tr("Date", "التاريخ")}</th><th>{tr("Link", "الرابط")}</th></tr></thead>
            <tbody>
              {issues.map((x, i) => (
                <tr key={`p-${i}`}>
                  <td>{x.severity === "critical" ? "Critical" : "Warning"}</td>
                  <td>{x.title}</td>
                  <td>{x.at instanceof Date ? fmtDT(x.at) : "—"}</td>
                  <td>{x.link}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <h2>{tr("Gaps & strengths", "الفجوات ونقاط القوة")}</h2>
        <ul>
          {criticalIssues.map((x, i) => <li key={`pc-${i}`}>{tr("Critical", "حرج")}: {x.title}</li>)}
          {lows.map((p) => <li key={`pl-${p.key}`}>{nameOf(p.key)}: {pct(p.score)} /100</li>)}
          {naParts.map((p) => <li key={`pn-${p.key}`}>{nameOf(p.key)}: N/A</li>)}
          {mostlyNA && <li>{tr("Most criteria have no data: the score is not a fair comparison yet.", "أغلب المعايير بلا بيانات: الدرجة لا تصلح لمقارنة عادلة بعد.")}</li>}
          {strengths.length > 0 && <li>{tr("Strengths", "نقاط القوة")}: {strengths.map((p) => nameOf(p.key)).join(" · ")}</li>}
        </ul>
        <h2>{tr("Recommendations", "التوصيات")}</h2>
        <ul>
          {recs.map((k) => <li key={k}>{isAr ? RECOMMEND[k].ar : RECOMMEND[k].en}</li>)}
          {recs.length === 0 && <li>{tr("Keep the current routine.", "حافظ على الروتين الحالي.")}</li>}
        </ul>
      </div>
    </>
  );
}
