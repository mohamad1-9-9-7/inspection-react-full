// src/pages/Destruction/DisposalLog/auditUi.jsx
//
// The audit screens of the disposal reconciliation:
//   • useTr          — one language per screen, from the account language;
//   • ReasonModal    — every acceptance / undo / approval asks for a reason
//                      from a fixed list (replaces window.prompt);
//   • AuditView      — aging of open differences, items carried from approved
//                      months, branch trend across approved months, anomaly
//                      patterns, differences by cause, and the audit trail;
//   • BranchLetter   — the open differences of one branch, sent through the
//                      shared EmailSendModal (PDF is English-only: jsPDF
//                      cannot shape Arabic).

import React, { useEffect, useMemo, useState } from "react";
import { useLangState, getAppLang } from "../../../utils/appLang";
import EmailSendModal from "../../shared/EmailSendModal";
import { DAY_STATUS, DAY_STATUS_META, SOURCE_META, fmt3, formatDMY, monthLabel, safeArr } from "./disposalLogOptions";
import { EmptyState, Pill, Segmented } from "./disposalLogKit";
import {
  AGE_BUCKETS,
  HISTORY_LABELS,
  agingSummary,
  detectAnomalies,
  historyOfPeriod,
  reasonLabel,
} from "./disposalAudit";

/* ============================================================
   language
   ============================================================ */
/** [lang, tr] — tr("English", "عربي") picks one, never both. */
export function useTr() {
  const [lang] = useLangState(() => getAppLang());
  const isAr = lang === "ar";
  const tr = (en, ar) => (isAr && ar ? ar : en);
  return { lang: isAr ? "ar" : "en", isAr, tr };
}

const signed = (n) => `${n > 0 ? "+" : ""}${fmt3(n)}`;
const STATUS_TONE = {
  [DAY_STATUS.MATCH]: "green",
  [DAY_STATUS.QTY_DIFF]: "amber",
  [DAY_STATUS.ODOO_ONLY]: "red",
  [DAY_STATUS.RETURNS_ONLY]: "blue",
};

/* ============================================================
   reason modal
   ============================================================ */
/**
 * props: { title, body, reasons, noteLabel, noteRequired, scope (bool → show
 * this-month / every-month choice), defaultScope, confirmLabel, danger,
 * onCancel, onConfirm({ reason, note, scope }) }
 * `reasons` empty → note only. A reason is always required when a list is
 * given; the note is required for "other" or when noteRequired.
 */
export function ReasonModal({
  title, body, reasons = [], noteLabel, noteRequired = false, noteOptional = false, scope = false, defaultScope = "month",
  confirmLabel, danger = false, onCancel, onConfirm,
}) {
  const { lang, tr, isAr } = useTr();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [sc, setSc] = useState(defaultScope);
  const needNote = noteRequired || reason === "other" || (!reasons.length && !noteOptional);
  const ok = (!reasons.length || !!reason) && (!needNote || note.trim().length >= 3);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onCancel?.(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="dlx-modalWrap" role="dialog" aria-modal="true">
      <div className="dlx-modal" dir={isAr ? "rtl" : "ltr"} style={{ width: "min(560px, 94vw)" }}>
        <h4>{title}</h4>
        {body && <p>{body}</p>}

        {reasons.length > 0 && (
          <div className="dlx-reasonList" role="radiogroup" aria-label={tr("Reason", "السبب")}>
            {reasons.map((r) => (
              <label key={r.id} className={`dlx-reason ${reason === r.id ? "on" : ""}`}>
                <input type="radio" name="dlx-reason" checked={reason === r.id} onChange={() => setReason(r.id)} />
                <span>{lang === "ar" ? r.ar : r.en}</span>
              </label>
            ))}
          </div>
        )}

        {scope && (
          <div className="dlx-reasonList" role="radiogroup" aria-label={tr("Applies to", "يُطبّق على")} style={{ gridTemplateColumns: "1fr 1fr" }}>
            {[
              { id: "month", en: "This month only", ar: "هذا الشهر فقط" },
              { id: "all", en: "Every month", ar: "كل الأشهر" },
            ].map((o) => (
              <label key={o.id} className={`dlx-reason ${sc === o.id ? "on" : ""}`}>
                <input type="radio" name="dlx-scope" checked={sc === o.id} onChange={() => setSc(o.id)} />
                <span>{tr(o.en, o.ar)}</span>
              </label>
            ))}
          </div>
        )}

        <label className="dlx-field" style={{ marginTop: 10, display: "grid", gap: 4 }}>
          <span>
            {noteLabel || tr("Note", "ملاحظة")}
            {needNote ? ` — ${tr("required", "مطلوبة")}` : ` — ${tr("optional", "اختيارية")}`}
          </span>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            autoFocus={!reasons.length}
            style={{ width: "100%", resize: "vertical" }}
          />
        </label>

        <div className="dlx-modalBtns">
          <button className="dlx-btn dlx-soft" onClick={onCancel}>{tr("Cancel", "إلغاء")}</button>
          <button
            className={`dlx-btn ${danger ? "dlx-danger" : "dlx-primary"}`}
            disabled={!ok}
            onClick={() => onConfirm?.({ reason, note: note.trim(), scope: sc })}
          >
            {confirmLabel || tr("Save", "حفظ")}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   audit view
   ============================================================ */
function Box({ title, sub, children, right }) {
  return (
    <div className="dlx-panel" style={{ marginBottom: 12 }}>
      <div className="dlx-panelHead">
        <h3>{title}</h3>
        {sub && <span className="dlx-muted">{sub}</span>}
        {right && <div className="dlx-sp" style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>{right}</div>}
      </div>
      <div style={{ padding: 10 }}>{children}</div>
    </div>
  );
}

export function AuditView({
  period, today, openRows, cmpRows, carried, closures, history,
  reasons, locked, onResolveCarried, onOpenDay, onSendBranch, branchOptions,
}) {
  const { lang, tr } = useTr();
  const [tab, setTab] = useState("aging");
  const [bucket, setBucket] = useState("");

  const aging = useMemo(() => agingSummary(openRows, today), [openRows, today]);
  const anomalies = useMemo(() => detectAnomalies(cmpRows), [cmpRows]);
  const trail = useMemo(() => historyOfPeriod(history, period).slice().reverse(), [history, period]);

  /* Trend: approved months (frozen) — branch match % month by month. */
  const trend = useMemo(() => {
    const months = Object.entries(closures || {})
      .filter(([, c]) => c?.status === "approved" && c.snapshot)
      .map(([p, c]) => ({ period: p, snap: c.snapshot }))
      .sort((a, b) => a.period.localeCompare(b.period))
      .slice(-12);
    const branches = new Set();
    months.forEach((m) => safeArr(m.snap.branches).forEach((b) => branches.add(b.branch)));
    const table = [...branches].sort().map((b) => ({
      branch: b,
      cells: months.map((m) => safeArr(m.snap.branches).find((x) => x.branch === b) || null),
    }));
    return { months, table };
  }, [closures]);

  const tabs = [
    { value: "aging", label: `${tr("Aging", "عمر الفروقات")} (${openRows.length})` },
    { value: "carried", label: `${tr("Carried from earlier months", "مُرحّل من أشهر سابقة")} (${carried.length})` },
    { value: "trend", label: tr("Trend", "الاتجاه الشهري") },
    { value: "anomalies", label: `${tr("Patterns", "أنماط غير طبيعية")} (${anomalies.frequent.length + anomalies.spikes.length})` },
    { value: "causes", label: tr("Causes", "الأسباب") },
    { value: "trail", label: `${tr("Audit trail", "سجل التدقيق")} (${trail.length})` },
  ];

  const itemRow = (it, extra) => (
    <tr key={`${it.period || ""}${it.key || it.date}${it.codeKey || it.code}`}>
      <td>{formatDMY(it.date)}</td>
      <td className="mono">{it.code || "—"}</td>
      <td className="wrap">{it.product}</td>
      <td className="wrap">{safeArr(it.branches).map((b) => <Pill key={b} tone="teal">{b}</Pill>)}</td>
      <td className="num">{fmt3(it.odooQty)}</td>
      <td className="num">{fmt3(it.mineQty)}</td>
      <td className={`num ${it.diff > 0 ? "pos" : it.diff < 0 ? "neg" : ""}`}>{signed(it.diff)}</td>
      <td><Pill tone={STATUS_TONE[it.status] || "slate"}>{DAY_STATUS_META[it.status]?.icon} {lang === "ar" ? DAY_STATUS_META[it.status]?.ar : DAY_STATUS_META[it.status]?.label}</Pill></td>
      {extra}
    </tr>
  );
  const itemHead = (extra) => (
    <thead>
      <tr>
        <th>{tr("DATE", "التاريخ")}</th><th>{tr("CODE", "الكود")}</th><th>{tr("PRODUCT", "الصنف")}</th>
        <th>{tr("BRANCH", "الفرع")}</th><th className="num">ODOO</th><th className="num">{tr("OURS", "لدينا")}</th>
        <th className="num">{tr("DIFFERENCE", "الفرق")}</th><th>{tr("STATUS", "الحالة")}</th>{extra}
      </tr>
    </thead>
  );

  return (
    <>
      <div className="dlx-tools">
        <Segmented value={tab} onChange={setTab} options={tabs} />
      </div>

      {tab === "aging" && (
        <Box
          title={tr("Open differences by age", "الفروقات المفتوحة حسب العمر")}
          sub={tr("Open = not matched, not reviewed, not corrected. Age counts from the line's date to today.",
            "المفتوح = غير مطابق ولم يُراجع ولم يُصحَّح. العمر من تاريخ السطر حتى اليوم.")}
          right={onSendBranch && branchOptions.length > 0 && (
            <select className="dlx-iconBtn" value="" onChange={(e) => e.target.value && onSendBranch(e.target.value)}>
              <option value="">✉ {tr("Send a branch its open differences…", "إرسال الفروقات المفتوحة لفرع…")}</option>
              {branchOptions.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          )}
        >
          <div className="dlx-kpis" style={{ marginBottom: 10 }}>
            {aging.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`dlx-kpi dlx-tone-${b.n ? b.tone : "green"}`}
                style={{ textAlign: "start", cursor: "pointer", fontFamily: "inherit", outline: bucket === b.id ? "2px solid #0e7490" : "none" }}
                onClick={() => setBucket(bucket === b.id ? "" : b.id)}
              >
                <div className="dlx-kpiLbl">{lang === "ar" ? b.ar : b.en}</div>
                <div className="dlx-kpiVal">{b.n}</div>
              </button>
            ))}
          </div>
          {openRows.length === 0 ? (
            <EmptyState icon="✅" title={tr("No open differences", "لا توجد فروقات مفتوحة")} hint={tr("Every difference of the month is reviewed or corrected.", "كل فروقات الشهر تمت مراجعتها أو تصحيحها.")} />
          ) : (
            <div className="dlx-tableWrap">
              <table className="dlx-table">
                {itemHead(<><th className="num">{tr("AGE (DAYS)", "العمر (يوم)")}</th><th /></>)}
                <tbody>
                  {aging
                    .filter((b) => !bucket || b.id === bucket)
                    .flatMap((b) => b.items)
                    .sort((a, z) => z.age - a.age)
                    .map((it) => itemRow(it, (
                      <>
                        <td className="num"><Pill tone={AGE_BUCKETS.find((x) => it.age <= x.max)?.tone || "red"}>{it.age}</Pill></td>
                        <td><button className="dlx-iconBtn" title={tr("Open this day", "افتح هذا اليوم")} onClick={() => onOpenDay(it.date, it.code || it.product)}>📅</button></td>
                      </>
                    )))}
                </tbody>
              </table>
            </div>
          )}
        </Box>
      )}

      {tab === "carried" && (
        <Box
          title={tr("Open items carried from approved months", "بنود مفتوحة مُرحّلة من أشهر معتمدة")}
          sub={tr("A month approved with open differences hands them forward until each one is resolved with a reason.",
            "الشهر المعتمد وفيه فروقات مفتوحة يرحّلها للأشهر التالية حتى يُغلق كل بند بسبب.")}
        >
          {carried.length === 0 ? (
            <EmptyState icon="✅" title={tr("Nothing carried", "لا يوجد شيء مُرحّل")} hint={tr("No approved month left an open difference behind.", "لا يوجد شهر معتمد ترك فرقاً مفتوحاً.")} />
          ) : (
            <div className="dlx-tableWrap">
              <table className="dlx-table">
                {itemHead(<><th>{tr("MONTH", "الشهر")}</th><th className="num">{tr("AGE", "العمر")}</th><th /></>)}
                <tbody>
                  {carried.map((it) => itemRow(it, (
                    <>
                      <td>{monthLabel(it.period)}</td>
                      <td className="num">{Math.max(0, Math.round((Date.parse(today) - Date.parse(it.date)) / 86400000))}</td>
                      <td>
                        <button className="dlx-btn dlx-soft" disabled={locked} onClick={() => onResolveCarried(it)}>
                          ✓ {tr("Resolve", "إغلاق")}
                        </button>
                      </td>
                    </>
                  )))}
                </tbody>
              </table>
            </div>
          )}
        </Box>
      )}

      {tab === "trend" && (
        <Box
          title={tr("Branch match rate, month by month", "نسبة مطابقة الفروع شهراً بشهر")}
          sub={tr("Read from approved months only — their figures are frozen at approval.", "تُقرأ من الأشهر المعتمدة فقط — أرقامها مجمّدة عند الاعتماد.")}
        >
          {trend.months.length === 0 ? (
            <EmptyState icon="📈" title={tr("No approved month yet", "لا يوجد شهر معتمد بعد")} hint={tr("Approve a month to start the trend.", "اعتمد شهراً ليبدأ الاتجاه.")} />
          ) : (
            <div className="dlx-tableWrap">
              <table className="dlx-table">
                <thead>
                  <tr>
                    <th>{tr("BRANCH", "الفرع")}</th>
                    {trend.months.map((m) => <th key={m.period} className="num">{monthLabel(m.period)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><b>{tr("Whole month (products)", "الشهر كاملاً (أصناف)")}</b></td>
                    {trend.months.map((m) => <td key={m.period} className="num"><b>{m.snap.monthMatchRate}%</b></td>)}
                  </tr>
                  {trend.table.map((row) => (
                    <tr key={row.branch}>
                      <td><Pill tone="teal">{row.branch}</Pill></td>
                      {row.cells.map((c, i) => {
                        const prev = i > 0 ? row.cells[i - 1] : null;
                        const delta = c && prev ? c.matchRate - prev.matchRate : 0;
                        return (
                          <td key={trend.months[i].period} className="num" title={c ? `${c.match}/${c.products} · only Odoo ${c.odooOnly} · only ours ${c.returnsOnly}` : ""}>
                            {c ? (
                              <Pill tone={c.matchRate >= 80 ? "green" : c.matchRate >= 60 ? "amber" : "red"}>
                                {c.matchRate}%{delta ? ` ${delta > 0 ? "▲" : "▼"}${Math.abs(delta)}` : ""}
                              </Pill>
                            ) : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Box>
      )}

      {tab === "anomalies" && (
        <>
          <Box
            title={tr("Destroyed again and again", "إعدام متكرر لنفس الصنف")}
            sub={tr("Same product, same branch, posted by Odoo on 8 or more days of the month.", "نفس الصنف ونفس الفرع، رحّله أودو في 8 أيام أو أكثر من الشهر.")}
          >
            {anomalies.frequent.length === 0 ? <span className="dlx-muted">{tr("None this month.", "لا يوجد هذا الشهر.")}</span> : (
              <table className="dlx-table">
                <thead><tr><th>{tr("BRANCH", "الفرع")}</th><th>{tr("CODE", "الكود")}</th><th>{tr("PRODUCT", "الصنف")}</th><th className="num">{tr("DAYS", "أيام")}</th><th className="num">{tr("QTY", "الكمية")}</th></tr></thead>
                <tbody>
                  {anomalies.frequent.map((g) => (
                    <tr key={`${g.branch}${g.code}${g.product}`}>
                      <td><Pill tone="teal">{g.branch}</Pill></td><td className="mono">{g.code || "—"}</td><td className="wrap">{g.product}</td>
                      <td className="num"><Pill tone="red">{g.days}</Pill></td><td className="num">{fmt3(g.qty)} {g.fam}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Box>
          <Box
            title={tr("Unusually large days", "أيام بكميات غير طبيعية")}
            sub={tr("A day at three times or more that product's usual daily quantity.", "يوم بكمية تساوي ثلاثة أضعاف المعدل اليومي للصنف أو أكثر.")}
          >
            {anomalies.spikes.length === 0 ? <span className="dlx-muted">{tr("None this month.", "لا يوجد هذا الشهر.")}</span> : (
              <table className="dlx-table">
                <thead><tr><th>{tr("DATE", "التاريخ")}</th><th>{tr("CODE", "الكود")}</th><th>{tr("PRODUCT", "الصنف")}</th><th>{tr("BRANCH", "الفرع")}</th><th className="num">{tr("QTY", "الكمية")}</th><th className="num">{tr("USUAL DAY", "اليوم المعتاد")}</th><th className="num">×</th><th /></tr></thead>
                <tbody>
                  {anomalies.spikes.map((s) => (
                    <tr key={`${s.date}${s.code}${s.product}`}>
                      <td>{formatDMY(s.date)}</td><td className="mono">{s.code || "—"}</td><td className="wrap">{s.product}</td>
                      <td className="wrap">{safeArr(s.branches).map((b) => <Pill key={b} tone="teal">{b}</Pill>)}</td>
                      <td className="num">{fmt3(s.qty)}</td><td className="num">{fmt3(s.median)}</td>
                      <td className="num"><Pill tone="amber">{Math.round(s.x * 10) / 10}×</Pill></td>
                      <td><button className="dlx-iconBtn" onClick={() => onOpenDay(s.date, s.code || s.product)}>📅</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Box>
          <Box
            title={tr("Destroyed without a photo", "إعدام بدون صورة")}
            sub={`${anomalies.noPhoto.length} ${tr("line(s) of our registers carry no photo evidence.", "سطر من سجلاتنا بدون صورة إثبات.")}`}
          >
            {anomalies.noPhoto.length === 0 ? <span className="dlx-muted">{tr("Every line has a photo.", "كل الأسطر فيها صورة.")}</span> : (
              <div className="dlx-tableWrap">
                <table className="dlx-table">
                  <thead><tr><th>{tr("DATE", "التاريخ")}</th><th>{tr("REGISTER", "السجل")}</th><th>{tr("BRANCH", "الفرع")}</th><th>{tr("CODE", "الكود")}</th><th>{tr("PRODUCT", "الصنف")}</th><th className="num">{tr("QTY", "الكمية")}</th></tr></thead>
                  <tbody>
                    {anomalies.noPhoto.slice(0, 300).map((l, i) => (
                      <tr key={i}>
                        <td>{formatDMY(l.date)}</td><td>{SOURCE_META[l.source]?.mark} {SOURCE_META[l.source]?.label}</td>
                        <td>{l.branch}</td><td className="mono">{l.code || "—"}</td><td className="wrap">{l.product}</td>
                        <td className="num">{fmt3(l.qty)} {l.uom}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Box>
        </>
      )}

      {tab === "causes" && (
        <Box
          title={tr("Accepted differences by cause", "الفروقات المقبولة حسب السبب")}
          sub={tr("Counted from the reason chosen when a line was reviewed or corrected this month.", "محسوبة من السبب المختار عند المراجعة أو التصحيح هذا الشهر.")}
        >
          {reasons.length === 0 ? <span className="dlx-muted">{tr("Nothing reviewed or corrected this month yet.", "لم تتم مراجعة أو تصحيح أي شيء هذا الشهر بعد.")}</span> : (
            <table className="dlx-table">
              <thead><tr><th>{tr("KIND", "النوع")}</th><th>{tr("CAUSE", "السبب")}</th><th className="num">{tr("LINES", "أسطر")}</th><th>{tr("SHARE", "النسبة")}</th></tr></thead>
              <tbody>
                {(() => {
                  const total = reasons.reduce((s, r) => s + r.n, 0) || 1;
                  return reasons.map((r) => (
                    <tr key={`${r.kind}${r.reason}`}>
                      <td><Pill tone={r.kind === "reviewed" ? "green" : "teal"}>{r.kind === "reviewed" ? tr("Reviewed", "مراجعة") : tr("Corrected", "تصحيح")}</Pill></td>
                      <td>{r.reason === "unspecified" ? tr("No reason (older mark)", "بدون سبب (علامة قديمة)") : reasonLabel(r.reason, lang)}</td>
                      <td className="num">{r.n}</td>
                      <td>
                        <span style={{ display: "inline-block", height: 8, borderRadius: 999, background: "#0d9488", width: `${Math.max(4, (r.n / total) * 160)}px`, verticalAlign: "middle" }} />{" "}
                        {Math.round((r.n / total) * 100)}%
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          )}
        </Box>
      )}

      {tab === "trail" && (
        <Box
          title={tr("Audit trail", "سجل التدقيق")}
          sub={tr("Append-only: every mark, unmark, exclusion, rules change, approval and reopening.", "سجل لا يُحذف: كل مراجعة وإلغاء واستثناء وتغيير قواعد واعتماد وإعادة فتح.")}
        >
          {trail.length === 0 ? <span className="dlx-muted">{tr("Nothing recorded for this month yet.", "لا يوجد شيء مسجّل لهذا الشهر بعد.")}</span> : (
            <div className="dlx-tableWrap">
              <table className="dlx-table">
                <thead><tr><th>{tr("WHEN", "متى")}</th><th>{tr("WHO", "من")}</th><th>{tr("ACTION", "الإجراء")}</th><th>{tr("ITEM", "البند")}</th><th>{tr("REASON", "السبب")}</th></tr></thead>
                <tbody>
                  {trail.slice(0, 500).map((h, i) => (
                    <tr key={i}>
                      <td style={{ whiteSpace: "nowrap" }}>{formatDMY(String(h.at).slice(0, 10))} {String(h.at).slice(11, 16)}</td>
                      <td>{h.by || "—"}</td>
                      <td><Pill tone={/^un|reopen/.test(h.action) ? "amber" : h.action === "approve" ? "green" : "slate"}>{tr(HISTORY_LABELS[h.action]?.en || h.action, HISTORY_LABELS[h.action]?.ar)}</Pill></td>
                      <td className="wrap">{h.label || "—"}</td>
                      <td className="wrap">{[h.reason ? reasonLabel(h.reason, lang) : "", h.note || ""].filter(Boolean).join(" — ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Box>
      )}
    </>
  );
}

/* ============================================================
   branch letter
   ============================================================ */
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const statusText = (s) => DAY_STATUS_META[s]?.label || s;

function letterHtml(p, opts = {}) {
  const intro = String(opts.intro || "").trim();
  const note = String(opts.note || "").trim();
  const rows = safeArr(p.items).map((r) => `
    <tr>
      <td style="padding:6px 8px;border-top:1px solid #e2e8f0">${esc(formatDMY(r.date))}</td>
      <td style="padding:6px 8px;border-top:1px solid #e2e8f0;font-family:Consolas,monospace">${esc(r.code || "—")}</td>
      <td style="padding:6px 8px;border-top:1px solid #e2e8f0">${esc(r.product)}</td>
      <td style="padding:6px 8px;border-top:1px solid #e2e8f0;text-align:right">${esc(fmt3(r.odooQty))}</td>
      <td style="padding:6px 8px;border-top:1px solid #e2e8f0;text-align:right">${esc(fmt3(r.mineQty))}</td>
      <td style="padding:6px 8px;border-top:1px solid #e2e8f0;text-align:right;font-weight:700">${esc(signed(r.diff))}</td>
      <td style="padding:6px 8px;border-top:1px solid #e2e8f0">${esc(statusText(r.status))}</td>
    </tr>`).join("");
  return `<!doctype html><html><body style="font-family:Segoe UI,Arial,sans-serif;color:#0f172a">
    ${intro ? `<p style="white-space:pre-wrap">${esc(intro)}</p>` : ""}
    <h2 style="margin:0 0 4px">Disposal reconciliation — ${esc(p.branch)}</h2>
    <p style="margin:0 0 12px;color:#475569">${esc(monthLabel(p.period))} · ${safeArr(p.items).length} open difference(s) between the Odoo disposal log and your returns.
    Please check each line and correct the return or tell us why it differs.</p>
    ${opts.includeTable === false ? "" : `
    <table cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:1px solid #e2e8f0;font-size:13px">
      <thead><tr style="background:#f1f5f9">
        <th style="padding:6px 8px;text-align:left">Date</th><th style="padding:6px 8px;text-align:left">Code</th>
        <th style="padding:6px 8px;text-align:left">Product</th><th style="padding:6px 8px;text-align:right">Odoo</th>
        <th style="padding:6px 8px;text-align:right">Returns</th><th style="padding:6px 8px;text-align:right">Difference</th>
        <th style="padding:6px 8px;text-align:left">Status</th>
      </tr></thead><tbody>${rows}</tbody></table>`}
    ${note ? `<p style="white-space:pre-wrap;margin-top:12px">${esc(note)}</p>` : ""}
  </body></html>`;
}

function letterText(p, opts = {}) {
  const lines = safeArr(p.items).map((r) =>
    `${formatDMY(r.date)} · ${r.code || "—"} ${r.product}: Odoo ${fmt3(r.odooQty)} / returns ${fmt3(r.mineQty)} (${signed(r.diff)}) — ${statusText(r.status)}`
  );
  return [
    String(opts.intro || "").trim(),
    `Disposal reconciliation — ${p.branch} — ${monthLabel(p.period)}`,
    `${lines.length} open difference(s):`,
    ...(opts.includeTable === false ? [] : lines),
    opts.pdfUrl ? `PDF: ${opts.pdfUrl}` : "",
    String(opts.note || "").trim(),
  ].filter(Boolean).join("\n");
}

async function letterPdf(p) {
  const [{ jsPDF }, autoTableMod] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const autoTable = autoTableMod.default || autoTableMod.autoTable;
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setFontSize(15);
  doc.text(`Disposal reconciliation — ${p.branch}`, 40, 42);
  doc.setFontSize(10);
  doc.text(`${monthLabel(p.period)} · ${safeArr(p.items).length} open difference(s) · issued ${formatDMY(p.today)}`, 40, 60);
  /* Product names may hold Arabic, which jsPDF cannot shape — code + Latin only. */
  const latin = (s) => String(s || "").replace(/[؀-ۿ]+/g, "").replace(/\s+/g, " ").trim();
  autoTable(doc, {
    startY: 74,
    head: [["Date", "Code", "Product", "Odoo", "Returns", "Difference", "Status"]],
    body: safeArr(p.items).map((r) => [formatDMY(r.date), r.code || "-", latin(r.product) || "-", fmt3(r.odooQty), fmt3(r.mineQty), signed(r.diff), statusText(r.status)]),
    styles: { fontSize: 9, cellPadding: 4 },
    headStyles: { fillColor: [15, 118, 110] },
    columnStyles: { 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
  });
  const blob = doc.output("blob");
  return { blob, filename: `disposal-differences-${String(p.branch).replace(/[^\w-]+/g, "_")}-${p.period}.pdf` };
}

export function BranchLetter({ letter, onClose }) {
  const config = useMemo(() => ({
    reportTitle: "Disposal reconciliation",
    reportType: "disposal_compare_letter",
    allowServerSend: true,
    getSubject: (p) => `[Disposal reconciliation] ${p?.branch || ""} — ${monthLabel(p?.period)} — ${safeArr(p?.items).length} open difference(s)`,
    getDefaultIntro: () => "Dear team,\n\nThe Odoo disposal log and your returns differ on the lines below for {date}.",
    generatePdf: (p) => letterPdf(p),
    buildHtml: letterHtml,
    buildText: letterText,
    getImages: () => [],
    getCertificate: () => null,
    getSummary: (p) => ({
      fields: [
        { label: "Branch", value: p?.branch || "—" },
        { label: "Month", value: monthLabel(p?.period) },
        { label: "Open differences", value: String(safeArr(p?.items).length) },
      ],
    }),
    getReportDate: (p) => p?.today || null,
  }), []);
  return <EmailSendModal open={!!letter} onClose={onClose} payload={letter} config={config} />;
}
