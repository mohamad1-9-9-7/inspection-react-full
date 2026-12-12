// src/pages/haccp and iso/HalalAssurance/IhcTab.jsx
// The certification body's 23-document list as an audit-readiness tracker.
//
//   • every item: status (ready / partial / missing), a note, who checked it and when
//   • certificates (src "external"): an expiry date → expired / expiring-soon flags
//   • item 19 (lab report) is NOT ticked by hand: it reads the uploaded lab reports —
//     a passing report from the last 12 months = ready
//   • progress, filters (type / status / attention) and search
//   • "Open" shows the target page in a popup (same-origin iframe), not a navigation
//
//   • audit header: the certification audits (date, type — initial / surveillance /
//     re-certification / follow-up — auditor, body, result, next audit), newest first
//
// Everything is stored in `ihc` + `ihcAudits` ({ [n]: { status, expiry, note, by, at } }) inside the
// halal team record, through the page's own save (POST first, PUT :id after).
import React, { useMemo, useState } from "react";
import { getCurrentUser } from "../../../utils/perms";
import { Btn, Panel, Field, Pill, Note, Modal } from "../_shared/pageKit";
import { IHC_DOCS, IHC_SOURCE } from "./ihcChecklist";
import LabReportsPanel from "./LabReportsPanel";

const SOON_DAYS = 30;
const LAB_VALID_MONTHS = 12;

const TXT = {
  en: {
    title: "IHC document list", hint: "Every document the auditor asked for, where it lives, and whether it is ready.",
    no: "No.", doc: "Required document", where: "Where it is", type: "Type", status: "Status", expiry: "Expiry",
    open: "Open", upload: "⬆ Upload", fullPage: "↗ Full page", edit: "✎", save: "💾 Save", cancel: "Cancel",
    src: { system: "Live records", manual: "Manual / procedure", external: "External certificate" },
    st: { ready: "Ready", partial: "Partial", missing: "Missing" },
    ready: "Ready for audit", missingN: "Missing", partialN: "Partial", attention: "Needs attention",
    all: "All", search: "Search documents…", onlyAttention: "⚠ Needs attention", noMatch: "No document matches the filter.",
    expired: "Expired", soon: (d) => `Expires in ${d} d`, note: "Note", checked: "Checked",
    expiryHint: "Certificates only — leave empty if it does not expire.",
    labAuto: "Set automatically from the uploaded lab reports (a passing report from the last 12 months).",
    labNone: "No lab report uploaded", labOld: "Last report is older than 12 months", labFail: "Last report failed",
    labOk: (d) => `Passing report of ${d}`, labPending: "Last report: result pending",
    print: "🖨️ Print checklist",
    audit: "Certification audit", lastAudit: "Last audit", auditType: "Audit type", auditor: "Auditor",
    body: "Certification body", certNo: "Certificate no.", result: "Result", nextAudit: "Next audit / renewal",
    addAudit: "+ Record audit", noAudit: "No audit recorded yet.", history: "Audit history", remove: "Remove",
    confirmRemove: "Remove this audit?", needAudit: "Date, type and auditor are required.",
    at: { initial: "Initial certification", surveillance: "Surveillance", recert: "Re-certification (re-issue)", followup: "Follow-up / special" },
    rs: { certified: "Certified / passed", conditional: "Passed with findings", pending: "Pending decision", failed: "Not certified" },
    dueIn: (d) => (d < 0 ? `overdue by ${-d} d` : `in ${d} d`),
  },
  ar: {
    title: "قائمة مستندات IHC", hint: "كل مستند طلبه المدقق، ومكانه، وهل هو جاهز.",
    no: "م", doc: "المستند المطلوب", where: "مكانه", type: "النوع", status: "الحالة", expiry: "الانتهاء",
    open: "فتح", upload: "⬆ رفع", fullPage: "↗ صفحة كاملة", edit: "✎", save: "💾 حفظ", cancel: "إلغاء",
    src: { system: "سجلات حيّة", manual: "الدليل / إجراء", external: "شهادة خارجية" },
    st: { ready: "جاهز", partial: "جزئي", missing: "ناقص" },
    ready: "جاهز للتدقيق", missingN: "ناقص", partialN: "جزئي", attention: "يحتاج متابعة",
    all: "الكل", search: "ابحث في المستندات…", onlyAttention: "⚠ يحتاج متابعة", noMatch: "لا يوجد مستند مطابق للفلتر.",
    expired: "منتهية", soon: (d) => `تنتهي خلال ${d} يوم`, note: "ملاحظة", checked: "آخر تحقق",
    expiryHint: "للشهادات فقط — اتركه فارغاً إن لم يكن لها انتهاء.",
    labAuto: "تُحدَّد تلقائياً من تقارير المختبر المرفوعة (تقرير مطابق خلال آخر 12 شهراً).",
    labNone: "لم يُرفع تقرير مختبر", labOld: "آخر تقرير أقدم من 12 شهراً", labFail: "آخر تقرير غير مطابق",
    labOk: (d) => `تقرير مطابق بتاريخ ${d}`, labPending: "آخر تقرير: النتيجة قيد الانتظار",
    print: "🖨️ طباعة القائمة",
    audit: "تدقيق الشهادة", lastAudit: "آخر تدقيق", auditType: "نوع التدقيق", auditor: "المدقق",
    body: "جهة الشهادة", certNo: "رقم الشهادة", result: "النتيجة", nextAudit: "التدقيق القادم / التجديد",
    addAudit: "+ تسجيل تدقيق", noAudit: "لم يُسجَّل أي تدقيق بعد.", history: "سجل التدقيقات", remove: "إزالة",
    confirmRemove: "إزالة هذا التدقيق؟", needAudit: "التاريخ والنوع والمدقق مطلوبة.",
    at: { initial: "منح أولي", surveillance: "تدقيق دوري (مراقبة)", recert: "إعادة إصدار (تجديد)", followup: "متابعة / خاص" },
    rs: { certified: "مُنحت / ناجح", conditional: "ناجح مع ملاحظات", pending: "بانتظار القرار", failed: "لم تُمنح" },
    dueIn: (d) => (d < 0 ? `متأخر ${-d} يوم` : `بعد ${d} يوم`),
  },
};

const SRC_TONE = { system: "green", manual: "blue", external: "amber" };
const RS_TONE = { certified: "green", conditional: "amber", pending: "blue", failed: "red" };
const ST_TONE = { ready: "green", partial: "amber", missing: "red" };

const CSS = `
.ihc-bar { height:12px; border-radius:99px; background:#fee2e2; overflow:hidden; display:flex; }
.ihc-bar > span { height:100%; }
.ihc-sum { display:flex; flex-wrap:wrap; gap:8px 18px; align-items:center; margin:6px 0 10px; font-weight:800; color:#334155; }
.ihc-sum b { font-size:1.35em; color:#047857; }
.ihc-tools { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin:10px 0; }
.ihc-chip { min-height:34px; padding:5px 12px; border-radius:99px; border:1px solid #cfe0f3; background:#fff; color:#1e3a5f; font-weight:800; cursor:pointer; font-family:inherit; }
.ihc-chip.on { background:#1e3a5f; border-color:#1e3a5f; color:#fff; }
.ihc-sep { width:1px; align-self:stretch; background:#e2e8f0; margin:0 4px; }
.ihc-search { flex:1 1 200px; min-width:180px; min-height:36px; padding:6px 12px; border:1px solid #cfe0f3; border-radius:10px; font-family:inherit; }
.ihc-row-warn td { background:#fffbeb; }
.ihc-sub { color:#64748b; font-size:.92em; margin-top:2px; }
.ihc-audit { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:8px 16px; padding:12px 14px; border:1.5px solid #bfdbfe; border-radius:12px; background:#eff6ff; margin-bottom:12px; }
.ihc-audit b { display:block; color:#1d4ed8; font-weight:800; }
.ihc-acts { white-space:nowrap; display:flex; gap:6px; }
@media print { .ihc-tools { display:none !important; } }
`;

const today = () => new Date().toISOString().slice(0, 10);
const daysTo = (iso) => Math.ceil((new Date(`${iso}T00:00:00`) - new Date(`${today()}T00:00:00`)) / 86400000);

/** Item 19 status from the uploaded lab reports. */
function labStatus(reports, t) {
  const list = [...(reports || [])].sort((a, b) => String(b.reportDate).localeCompare(String(a.reportDate)));
  if (!list.length) return { status: "missing", why: t.labNone };
  const last = list[0];
  const cutoff = new Date(); cutoff.setMonth(cutoff.getMonth() - LAB_VALID_MONTHS);
  if (new Date(`${last.reportDate}T00:00:00`) < cutoff) return { status: "partial", why: t.labOld };
  if (last.result === "fail") return { status: "missing", why: t.labFail };
  if (last.result !== "pass") return { status: "partial", why: t.labPending };
  return { status: "ready", why: t.labOk(last.reportDate) };
}

export default function IhcTab({ lang, navigate, team, editable, onChange, loading, onPrint }) {
  const t = TXT[lang] || TXT.en;
  const [popup, setPopup] = useState(null);
  const [draft, setDraft] = useState(null);
  const [fType, setFType] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [onlyWarn, setOnlyWarn] = useState(false);
  const [q, setQ] = useState("");
  const [aDraft, setADraft] = useState(null);
  const [aErr, setAErr] = useState("");
  const audits = [...(team.ihcAudits || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const last = audits[0];
  const nextLeft = last?.nextDate ? daysTo(last.nextDate) : null;
  const blankAudit = () => ({ date: today(), type: last ? "surveillance" : "initial", auditor: "", body: last?.body || "IHC", certNo: last?.certNo || "", result: "certified", nextDate: "", note: "" });
  const saveAudit = () => {
    if (!aDraft.date || !aDraft.type || !aDraft.auditor.trim()) { setAErr(t.needAudit); return; }
    const list = team.ihcAudits || [];
    const next = aDraft.id ? list.map((a) => (a.id === aDraft.id ? aDraft : a)) : [...list, { ...aDraft, id: `aud-${Date.now()}` }];
    onChange({ ...team, ihcAudits: next });
    setADraft(null);
  };
  const removeAudit = (a) => {
    if (!window.confirm(t.confirmRemove)) return;
    onChange({ ...team, ihcAudits: (team.ihcAudits || []).filter((x) => x.id !== a.id) });
  };
  const setA = (k) => (e) => setADraft((d) => ({ ...d, [k]: e.target.value }));

  const rows = useMemo(() => {
    const saved = team.ihc || {};
    return IHC_DOCS.map((d) => {
      const s = saved[d.n] || {};
      const lab = d.upload ? labStatus(team.labReports, t) : null;
      const status = lab ? lab.status : (s.status || "missing");
      const left = d.src === "external" && s.expiry ? daysTo(s.expiry) : null;
      const expired = left !== null && left < 0;
      const soon = left !== null && left >= 0 && left <= SOON_DAYS;
      return { ...d, s, lab, status, left, expired, soon, warn: status !== "ready" || expired || soon };
    });
  }, [team.ihc, team.labReports, t]);

  const n = (pred) => rows.filter(pred).length;
  const ready = n((r) => r.status === "ready" && !r.expired);
  const partial = n((r) => r.status === "partial");
  const warnN = n((r) => r.warn);
  const pct = Math.round((ready / rows.length) * 100);

  const needle = q.trim().toLowerCase();
  const shown = rows.filter((r) =>
    (!fType || r.src === fType)
    && (!fStatus || r.status === fStatus)
    && (!onlyWarn || r.warn)
    && (!needle || `${r.n} ${r.title.en} ${r.title.ar} ${r.where.en} ${r.where.ar} ${r.s.note || ""}`.toLowerCase().includes(needle)));

  const open = (d) => (d.to.startsWith("/haccp-iso/halal-assurance") ? navigate(d.to) : setPopup(d));

  const saveDraft = () => {
    const u = getCurrentUser() || {};
    const { n: no, ...rest } = draft;
    onChange({ ...team, ihc: { ...(team.ihc || {}), [no]: { ...rest, by: u.name || u.username || "—", at: new Date().toISOString() } } });
    setDraft(null);
  };
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));

  const chip = (on, label, onClick) => <button type="button" className={`ihc-chip${on ? " on" : ""}`} onClick={onClick}>{label}</button>;

  return (
    <Panel title={`${t.title} — ${IHC_DOCS.length}`} hint={`${t.hint} (${IHC_SOURCE})`}
      actions={<Btn small className="pgk-noprint" onClick={onPrint}>{t.print}</Btn>}>
      <style>{CSS}</style>

      <div className="ihc-audit">
        <div><b>{t.lastAudit}</b>{last ? last.date : "—"}</div>
        <div><b>{t.auditType}</b>{last ? t.at[last.type] || last.type : "—"}</div>
        <div><b>{t.auditor}</b>{last?.auditor || "—"}</div>
        <div><b>{t.body}</b>{last?.body || "—"}{last?.certNo ? ` · ${last.certNo}` : ""}</div>
        <div><b>{t.result}</b>{last ? <Pill tone={RS_TONE[last.result] || "grey"}>{t.rs[last.result] || last.result}</Pill> : "—"}</div>
        <div><b>{t.nextAudit}</b>{last?.nextDate || "—"}
          {nextLeft !== null && <> <Pill tone={nextLeft < 0 ? "red" : nextLeft <= 60 ? "amber" : "green"}>{t.dueIn(nextLeft)}</Pill></>}</div>
        {editable && !loading && (
          <div className="pgk-noprint" style={{ display: "flex", gap: 6, alignItems: "end" }}>
            <Btn small kind="primary" onClick={() => { setAErr(""); setADraft(blankAudit()); }}>{t.addAudit}</Btn>
            {last && <Btn small onClick={() => { setAErr(""); setADraft(last); }}>{t.edit}</Btn>}
          </div>
        )}
      </div>
      {audits.length > 1 && (
        <details className="pgk-noprint" style={{ marginBottom: 12 }}>
          <summary style={{ cursor: "pointer", fontWeight: 800 }}>{t.history} ({audits.length})</summary>
          <div className="pgk-tablewrap" style={{ marginTop: 8 }}>
            <table className="pgk-table">
              <thead><tr><th>{t.lastAudit}</th><th>{t.auditType}</th><th>{t.auditor}</th><th>{t.body}</th><th>{t.result}</th><th>{t.nextAudit}</th>{editable && <th />}</tr></thead>
              <tbody>
                {audits.map((a) => (
                  <tr key={a.id}>
                    <td>{a.date}</td><td>{t.at[a.type] || a.type}</td><td>{a.auditor}</td>
                    <td>{a.body}{a.certNo ? ` · ${a.certNo}` : ""}</td>
                    <td><Pill tone={RS_TONE[a.result] || "grey"}>{t.rs[a.result] || a.result}</Pill></td>
                    <td>{a.nextDate || "—"}</td>
                    {editable && <td className="ihc-acts"><Btn small onClick={() => { setAErr(""); setADraft(a); }}>{t.edit}</Btn><Btn small kind="danger" onClick={() => removeAudit(a)}>{t.remove}</Btn></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      <div className="ihc-sum">
        <span><b>{pct}%</b> {t.ready} ({ready}/{rows.length})</span>
        <span>🟠 {t.partialN}: {partial}</span>
        <span>🔴 {t.missingN}: {n((r) => r.status === "missing")}</span>
        <span>⚠ {t.attention}: {warnN}</span>
      </div>
      <div className="ihc-bar" aria-hidden="true">
        <span style={{ width: `${pct}%`, background: "#10b981" }} />
        <span style={{ width: `${Math.round((partial / rows.length) * 100)}%`, background: "#f59e0b" }} />
      </div>

      <div className="ihc-tools">
        {chip(!fType, t.all, () => setFType(""))}
        {["system", "manual", "external"].map((k) => <React.Fragment key={k}>{chip(fType === k, t.src[k], () => setFType(fType === k ? "" : k))}</React.Fragment>)}
        <span className="ihc-sep" />
        {["ready", "partial", "missing"].map((k) => <React.Fragment key={k}>{chip(fStatus === k, t.st[k], () => setFStatus(fStatus === k ? "" : k))}</React.Fragment>)}
        <span className="ihc-sep" />
        {chip(onlyWarn, `${t.onlyAttention} · ${warnN}`, () => setOnlyWarn(!onlyWarn))}
        <input className="ihc-search" value={q} placeholder={t.search} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="pgk-tablewrap">
        <table className="pgk-table">
          <thead><tr><th>{t.no}</th><th>{t.doc}</th><th>{t.where}</th><th>{t.type}</th><th>{t.status}</th><th>{t.expiry}</th><th className="pgk-noprint" /></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.n} className={r.expired || r.soon ? "ihc-row-warn" : ""}>
                <td>{r.n}</td>
                <td>
                  <b>{r.title[lang] || r.title.en}</b>
                  {r.s.note && <div className="ihc-sub">📝 {r.s.note}</div>}
                  {r.s.at && <div className="ihc-sub">{t.checked}: {r.s.at.slice(0, 10)} · {r.s.by}</div>}
                </td>
                <td>{r.where[lang] || r.where.en}</td>
                <td><Pill tone={SRC_TONE[r.src]}>{t.src[r.src]}</Pill></td>
                <td>
                  <Pill tone={ST_TONE[r.status]}>{t.st[r.status]}</Pill>
                  {r.lab && <div className="ihc-sub">{r.lab.why}</div>}
                </td>
                <td>
                  {r.s.expiry || "—"}
                  {r.expired && <div><Pill tone="red">{t.expired}</Pill></div>}
                  {r.soon && <div><Pill tone="amber">{t.soon(r.left)}</Pill></div>}
                </td>
                <td className="pgk-noprint">
                  <span className="ihc-acts">
                    {r.upload
                      ? <Btn small kind="primary" onClick={() => document.getElementById("hal-lab")?.scrollIntoView({ behavior: "smooth" })}>{t.upload}{(team.labReports || []).length ? ` · ${team.labReports.length}` : ""}</Btn>
                      : <Btn small onClick={() => open(r)}>{t.open}</Btn>}
                    {editable && !loading && <Btn small title={t.status} onClick={() => setDraft({ n: r.n, status: r.s.status || "missing", expiry: r.s.expiry || "", note: r.s.note || "" })}>{t.edit}</Btn>}
                  </span>
                </td>
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={7}><Note>{t.noMatch}</Note></td></tr>}
          </tbody>
        </table>
      </div>

      <div id="hal-lab" style={{ marginTop: 16 }}>
        {!loading && <LabReportsPanel team={team} lang={lang} editable={editable} onChange={onChange} />}
      </div>

      <Modal open={!!draft} narrow lang={lang} onClose={() => setDraft(null)}
        title={draft ? `${draft.n}. ${(() => { const d = IHC_DOCS.find((x) => x.n === draft.n); return d.title[lang] || d.title.en; })()}` : ""}
        actions={<Btn kind="ok" small onClick={saveDraft}>{t.save}</Btn>}>
        {draft && (() => {
          const d = IHC_DOCS.find((x) => x.n === draft.n);
          return (
            <div className="pgk-grid">
              {d.upload
                ? <div style={{ gridColumn: "1 / -1" }}><Note>ℹ️ {t.labAuto}</Note></div>
                : (
                  <Field label={t.status} wide>
                    <select className="pgk-in" value={draft.status} onChange={set("status")}>
                      {["ready", "partial", "missing"].map((k) => <option key={k} value={k}>{t.st[k]}</option>)}
                    </select>
                  </Field>
                )}
              {d.src === "external" && (
                <Field label={t.expiry} wide>
                  <input type="date" className="pgk-in" value={draft.expiry} onChange={set("expiry")} />
                  <div className="ihc-sub">{t.expiryHint}</div>
                </Field>
              )}
              <Field label={t.note} wide><textarea className="pgk-in" value={draft.note} onChange={set("note")} /></Field>
            </div>
          );
        })()}
      </Modal>

      <Modal open={!!aDraft} lang={lang} onClose={() => setADraft(null)} title={aDraft?.id ? t.audit : t.addAudit}
        actions={<Btn kind="ok" small onClick={saveAudit}>{t.save}</Btn>}>
        {aDraft && (
          <div className="pgk-grid">
            <Field label={t.lastAudit} required><input type="date" className="pgk-in" value={aDraft.date} onChange={setA("date")} /></Field>
            <Field label={t.auditType} required>
              <select className="pgk-in" value={aDraft.type} onChange={setA("type")}>
                {Object.keys(t.at).map((k) => <option key={k} value={k}>{t.at[k]}</option>)}
              </select>
            </Field>
            <Field label={t.auditor} required><input className="pgk-in" value={aDraft.auditor} onChange={setA("auditor")} /></Field>
            <Field label={t.body}><input className="pgk-in" value={aDraft.body} onChange={setA("body")} /></Field>
            <Field label={t.certNo}><input className="pgk-in" value={aDraft.certNo} onChange={setA("certNo")} /></Field>
            <Field label={t.result}>
              <select className="pgk-in" value={aDraft.result} onChange={setA("result")}>
                {Object.keys(t.rs).map((k) => <option key={k} value={k}>{t.rs[k]}</option>)}
              </select>
            </Field>
            <Field label={t.nextAudit}><input type="date" className="pgk-in" value={aDraft.nextDate} onChange={setA("nextDate")} /></Field>
            <Field label={t.note} wide><textarea className="pgk-in" value={aDraft.note || ""} onChange={setA("note")} /></Field>
            {aErr && <div style={{ gridColumn: "1 / -1" }}><Note error>{aErr}</Note></div>}
          </div>
        )}
      </Modal>

      <Modal open={!!popup} lang={lang} onClose={() => setPopup(null)}
        title={popup ? `${popup.n}. ${popup.title[lang] || popup.title.en}` : ""}
        actions={popup && <Btn small onClick={() => navigate(popup.to)}>{t.fullPage}</Btn>}>
        {popup && <iframe className="hal-frame" src={popup.to} title={popup.title.en} />}
      </Modal>
    </Panel>
  );
}
