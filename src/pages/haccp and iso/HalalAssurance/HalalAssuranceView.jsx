// src/pages/haccp and iso/HalalAssurance/HalalAssuranceView.jsx
// 🕌 Halal Assurance (HAMS) — the home of the halal system inside ISO 22000 & HACCP.
//
// Tabs (?tab=):
//   manual   — the Halal Assurance Manual (halalManual.js), 19 sections, printable
//   team     — Halal Assurance Team register + the leader's appointment letter
//   meetings — team meetings (target: at least twice a year)
//   records  — live figures + shortcuts to the registers that hold halal records
//              (risk register, internal audits, suppliers, MRM, recall)
//   ihc      — the certification body's 23-document list, each item linked to
//              the page that holds it (ihcChecklist.js)
//
// The team, appointment and meetings live in ONE server record of type
// HALAL_TEAM_TYPE. Nothing is kept only in the browser: until the first save the
// page shows the defaults from halalData.js and says so.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import API_BASE from "../../../config/api";
import { canEdit } from "../../../utils/perms";
import { useHaccpLang } from "../_shared/haccpI18n";
import { HaccpPage, Btn, Stats, Stat, Panel, Field, Pill, Note, Modal, useToast } from "../_shared/pageKit";
import { HALAL_MANUAL, MANUAL_META } from "./halalManual";
import { HALAL_TEAM_TYPE, DEFAULT_TEAM, APPOINTMENT_DUTIES } from "./halalData";
import { IHC_DOCS, IHC_SOURCE } from "./ihcChecklist";
import LabReportsPanel from "./LabReportsPanel";

const TXT = {
  en: {
    title: "Halal Assurance (HAMS)", sub: "Halal manual, team, meetings and the live halal records — integrated with the FSMS.",
    tabs: { manual: "📕 Manual", team: "👥 Team", meetings: "🗓️ Meetings", records: "🔗 Records", ihc: "📋 IHC list" },
    print: "🖨️ Print", contents: "Contents", docNo: "Doc. No.", rev: "Revision", issued: "Issue date",
    approved: "Approved by", prepared: "Prepared by", fsms: "Integrated with",
    members: "Team members", leader: "Team leader", meetingsYear: (y) => `Meetings in ${y}`, target: "target 2",
    halalRisks: "Halal risks", highRisks: "high", halalAudits: "Halal audits", openNc: "open findings",
    defaults: "Showing the team from the controlled documents — it is saved to the server the first time you edit it.",
    no: "No.", name: "Name", designation: "Designation", qualification: "Qualification", experience: "Experience",
    duties: "Responsibilities", authority: "Authority", edit: "Edit", add: "+ Add member", remove: "Remove",
    save: "💾 Save", cancel: "Cancel", saved: "Saved", saveErr: "Save failed",
    dutiesHint: "One responsibility per line.", leaderTag: "Team leader", makeLeader: "Team leader",
    frequency: "Meeting frequency", appointment: "Appointment of the Halal Assurance Team Leader",
    apptDate: "Date", apptMember: "Appointed member", apptSigned: "Signed by", apptRole: "Signatory role",
    apptBody: (co, name) => `The Top Management of ${co} hereby appoints ${name} as the Halal Assurance Team Leader. Irrespective of other responsibilities, the Team Leader has the responsibility and authority to:`,
    apptOrder: "The appointment date must come before the first halal internal audit the leader conducts.",
    newMeeting: "+ New meeting", mDate: "Meeting date", mAttendees: "Attendees", mAgenda: "Agenda / topics",
    mDecisions: "Decisions", mActions: "Actions (owner — due date)", noMeetings: "No team meeting recorded yet.",
    confirmRemove: "Remove this entry?", recordsHint: "The halal records stay in the registers that already hold them — filtered to halal.",
    company: "Trans Emirates Livestock Trading LLC", openPolicy: "📜 Open the Food Safety & Halal Policy",
    loading: "Loading…", required: "Name and date are required.",
    ihcHint: "Every document the auditor asked for, and the page that holds it.",
    ihcDoc: "Required document", ihcWhere: "Where it is", ihcSrc: "Type", open: "Open", upload: "⬆ Upload", fullPage: "↗ Full page",
    src: { system: "Live records", manual: "Manual / procedure", external: "External certificate" },
    ihcExternal: (n) => `${n} items are certificates issued by others — make sure the current copy is attached before the audit.`,
  },
  ar: {
    title: "ضمان الحلال (HAMS)", sub: "دليل الحلال والفريق والاجتماعات وسجلات الحلال الحيّة — متكاملة مع نظام سلامة الغذاء.",
    tabs: { manual: "📕 الدليل", team: "👥 الفريق", meetings: "🗓️ الاجتماعات", records: "🔗 السجلات", ihc: "📋 قائمة IHC" },
    print: "🖨️ طباعة", contents: "المحتويات", docNo: "رقم الوثيقة", rev: "المراجعة", issued: "تاريخ الإصدار",
    approved: "اعتمدها", prepared: "أعدّها", fsms: "متكامل مع",
    members: "أعضاء الفريق", leader: "قائد الفريق", meetingsYear: (y) => `اجتماعات ${y}`, target: "المستهدف 2",
    halalRisks: "مخاطر الحلال", highRisks: "عالية", halalAudits: "تدقيقات الحلال", openNc: "ملاحظات مفتوحة",
    defaults: "يُعرض الفريق كما في الوثائق المضبوطة — ويُحفظ على الخادم عند أول تعديل.",
    no: "م", name: "الاسم", designation: "المسمى الوظيفي", qualification: "المؤهل", experience: "الخبرة",
    duties: "المسؤوليات", authority: "الصلاحيات", edit: "تعديل", add: "+ إضافة عضو", remove: "إزالة",
    save: "💾 حفظ", cancel: "إلغاء", saved: "تم الحفظ", saveErr: "تعذّر الحفظ",
    dutiesHint: "مسؤولية واحدة في كل سطر.", leaderTag: "قائد الفريق", makeLeader: "قائد الفريق",
    frequency: "دورية الاجتماعات", appointment: "تعيين قائد فريق ضمان الحلال",
    apptDate: "التاريخ", apptMember: "العضو المعيَّن", apptSigned: "الموقِّع", apptRole: "صفة الموقِّع",
    apptBody: (co, name) => `تعيّن الإدارة العليا لشركة ${co} بموجب هذا ${name} قائداً لفريق ضمان الحلال. وبصرف النظر عن مسؤولياته الأخرى، يتولى قائد الفريق مسؤولية وصلاحية:`,
    apptOrder: "يجب أن يسبق تاريخ التعيين أول تدقيق داخلي للحلال يجريه القائد.",
    newMeeting: "+ اجتماع جديد", mDate: "تاريخ الاجتماع", mAttendees: "الحاضرون", mAgenda: "جدول الأعمال / المواضيع",
    mDecisions: "القرارات", mActions: "الإجراءات (المسؤول — الموعد)", noMeetings: "لم يُسجَّل أي اجتماع للفريق بعد.",
    confirmRemove: "إزالة هذا البند؟", recordsHint: "تبقى سجلات الحلال في السجلات التي تحفظها أصلاً — مفلترة على الحلال.",
    company: "ترانس إميرتس لتجارة المواشي ذ.م.م", openPolicy: "📜 فتح سياسة سلامة الغذاء والحلال",
    loading: "جارٍ التحميل…", required: "الاسم والتاريخ مطلوبان.",
    ihcHint: "كل مستند طلبه المدقق، والصفحة التي تحفظه.",
    ihcDoc: "المستند المطلوب", ihcWhere: "مكانه", ihcSrc: "النوع", open: "فتح", upload: "⬆ رفع", fullPage: "↗ صفحة كاملة",
    src: { system: "سجلات حيّة", manual: "الدليل / إجراء", external: "شهادة خارجية" },
    ihcExternal: (n) => `${n} بنود هي شهادات تصدرها جهات أخرى — تأكد من إرفاق النسخة السارية قبل التدقيق.`,
  },
};

const TABS = ["manual", "team", "meetings", "records", "ihc"];

const CSS = `
.hal-tabs { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
.hal-tab { min-height:42px; padding:8px 16px; border-radius:11px; border:1px solid #cfe0f3; background:#fff; color:#1e3a5f; font-weight:800; cursor:pointer; font-family:inherit; }
.hal-tab.on { background:#047857; border-color:#047857; color:#fff; }
.hal-meta { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:8px 16px; padding:12px 14px; border:1.5px solid #a7f3d0; border-radius:12px; background:#f0fdf4; }
.hal-meta b { display:block; color:#047857; font-weight:800; }
.hal-toc { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:6px; }
.hal-toc button { text-align:start; border:1px solid #e2e8f0; background:#fff; border-radius:10px; padding:8px 10px; cursor:pointer; font-family:inherit; font-weight:700; color:#0f172a; }
.hal-toc button:hover { border-color:#6ee7b7; background:#f0fdf4; }
.hal-sec h2 { color:#065f46; }
.hal-h { margin:14px 0 6px; font-weight:900; color:#047857; }
.hal-p { margin:6px 0; line-height:1.75; color:#0f172a; }
.hal-list { margin:6px 0; padding-inline-start:22px; line-height:1.7; }
.hal-list li { margin:3px 0; }
.hal-note { margin:10px 0; padding:10px 14px; border-radius:10px; background:#fffbeb; border:1px solid #fde68a; border-inline-start:4px solid #d97706; font-weight:700; }
.hal-ref { margin:10px 0; padding:8px 12px; border-radius:10px; background:#eff6ff; border:1px dashed #93c5fd; color:#1e3a8a; font-weight:700; }
.hal-kv { width:100%; border-collapse:collapse; margin:8px 0; }
.hal-kv th, .hal-kv td { border:1px solid #d1fae5; padding:7px 10px; text-align:start; vertical-align:top; }
.hal-kv th { background:#ecfdf5; color:#065f46; width:32%; font-weight:800; }
.hal-links { display:flex; flex-wrap:wrap; gap:8px; margin:10px 0 2px; }
.hal-member { border:1px solid #d1fae5; border-radius:12px; padding:12px 14px; margin:8px 0; background:#fff; }
.hal-member.lead { border-color:#34d399; background:#f0fdf4; }
.hal-member-h { display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; align-items:center; font-weight:900; }
.hal-auth { margin-top:6px; padding:7px 10px; border-radius:9px; background:#f8fafc; border:1px solid #e2e8f0; }
.hal-letter { max-width:760px; margin:0 auto; padding:26px 30px; border:2px solid #047857; border-radius:14px; background:#fff; line-height:1.8; }
.hal-letter h3 { text-align:center; color:#065f46; margin:6px 0 14px; letter-spacing:.02em; }
.hal-sign { margin-top:26px; display:flex; justify-content:space-between; gap:16px; flex-wrap:wrap; }
.hal-sign div { min-width:200px; border-top:1.5px dashed #94a3b8; padding-top:6px; font-weight:800; }
.hal-mtg { border:1px solid #e2e8f0; border-radius:12px; padding:12px 14px; margin-top:10px; background:#fff; }
.pgk-modal:has(.hal-frame) { width:min(1400px,100%); }
.hal-frame { width:100%; height:78vh; border:1px solid #cfe0f3; border-radius:12px; background:#fff; }
.hal-links-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:10px; }
@media print {
  .hal-tabs, .hal-toc-panel { display:none !important; }
  .hal-sec { break-inside:auto; }
  .hal-sec h2 { break-after:avoid; }
}
`;

const pickT = (v, lang) => (v && typeof v === "object" && !Array.isArray(v) ? (v[lang] ?? v.en ?? "") : (v ?? ""));
const fmtDate = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso || "—");
};

/* ── server record ──────────────────────────────────────────────────────── */
async function loadTeamRecord() {
  const res = await fetch(`${API_BASE}/api/reports?type=${encodeURIComponent(HALAL_TEAM_TYPE)}`, { cache: "no-store" });
  const json = await res.json().catch(() => null);
  const arr = Array.isArray(json) ? json : json?.data || json?.items || [];
  if (!arr.length) return null;
  const latest = [...arr].sort((a, b) => (Number(b?.payload?.savedAt) || 0) - (Number(a?.payload?.savedAt) || 0))[0];
  return { id: latest.id, payload: latest.payload || {} };
}

async function saveTeamRecord(id, payload) {
  // POST the first time, PUT :id after — never the generic PUT (it upserts by type+date).
  const url = id ? `${API_BASE}/api/reports/${encodeURIComponent(id)}` : `${API_BASE}/api/reports`;
  const res = await fetch(url, {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reporter: "halal-team", type: HALAL_TEAM_TYPE, payload: { ...payload, savedAt: Date.now() } }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json().catch(() => ({}));
  return id || j?.id || j?.report?.id || j?.data?.id || null;
}

async function fetchType(type) {
  try {
    const res = await fetch(`${API_BASE}/api/reports?type=${encodeURIComponent(type)}`, { cache: "no-store" });
    const json = await res.json().catch(() => null);
    return Array.isArray(json) ? json : json?.data || json?.items || [];
  } catch { return []; }
}

/* ── manual blocks ──────────────────────────────────────────────────────── */
function TeamBlock({ team, lang, t }) {
  return (team.members || []).map((m) => (
    <div key={m.id} className={`hal-member${m.leader ? " lead" : ""}`}>
      <div className="hal-member-h">
        <span>{m.name} — {pickT(m.designation, lang)}</span>
        {m.leader && <Pill tone="green">{t.leaderTag}</Pill>}
      </div>
      <ul className="hal-list">
        {(pickT(m.duties, lang) || []).map((d, i) => <li key={i}>{d}</li>)}
      </ul>
      {pickT(m.authority, lang) && <div className="hal-auth"><b>{t.authority}:</b> {pickT(m.authority, lang)}</div>}
    </div>
  ));
}

function Block({ b, lang, t, team, navigate }) {
  if (b.h) return <h3 className="hal-h">{b.h}</h3>;
  if (b.p) return <p className="hal-p">{b.p}</p>;
  if (b.ul) return <ul className="hal-list">{b.ul.map((x, i) => <li key={i}>{x}</li>)}</ul>;
  if (b.ol) return <ol className="hal-list">{b.ol.map((x, i) => <li key={i}>{x}</li>)}</ol>;
  if (b.note) return <div className="hal-note">⚠️ {b.note}</div>;
  if (b.ref) return <div className="hal-ref">📎 {b.ref}</div>;
  if (b.kv) return (
    <table className="hal-kv"><tbody>
      {b.kv.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}
    </tbody></table>
  );
  if (b.team) return <TeamBlock team={team} lang={lang} t={t} />;
  if (b.policy) return <div className="hal-links pgk-noprint"><Btn onClick={() => navigate("/haccp-iso/food-safety-policy")}>{t.openPolicy}</Btn></div>;
  if (b.links) return (
    <div className="hal-links pgk-noprint">
      {b.links.map((l) => <Btn key={l.to} small onClick={() => navigate(l.to)}>{l.icon} {l.label}</Btn>)}
    </div>
  );
  return null;
}

function ManualTab({ lang, t, team, navigate }) {
  const go = (id) => document.getElementById(`hal-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <>
      <Panel title={lang === "ar" ? "دليل ضمان الحلال" : "Halal Assurance Manual"}>
        <div className="hal-meta">
          <div><b>{t.docNo}</b>{MANUAL_META.docNo}</div>
          <div><b>{t.rev}</b>{MANUAL_META.revision}</div>
          <div><b>{t.issued}</b>{MANUAL_META.issueDate}</div>
          <div><b>{t.prepared}</b>{MANUAL_META.preparedBy} — {pickT(MANUAL_META.preparedRole, lang)}</div>
          <div><b>{t.approved}</b>{MANUAL_META.approvedBy} — {pickT(MANUAL_META.approvedRole, lang)}</div>
          <div><b>{t.fsms}</b>{MANUAL_META.fsmsManual} · {MANUAL_META.policyDoc}</div>
        </div>
      </Panel>
      <Panel title={t.contents} className="hal-toc-panel">
        <div className="hal-toc">
          {HALAL_MANUAL.map((s) => (
            <button type="button" key={s.id} onClick={() => go(s.id)}>{s.n}. {s[lang].title}</button>
          ))}
        </div>
      </Panel>
      {HALAL_MANUAL.map((s) => (
        <Panel key={s.id} title={`${s.n}. ${s[lang].title}`} className="hal-sec">
          <div id={`hal-${s.id}`} />
          {s[lang].blocks.map((b, i) => <Block key={i} b={b} lang={lang} t={t} team={team} navigate={navigate} />)}
        </Panel>
      ))}
    </>
  );
}

/* ── team tab ───────────────────────────────────────────────────────────── */
function MemberModal({ open, member, lang, t, onClose, onSave }) {
  const [f, setF] = useState(null);
  useEffect(() => {
    if (!member) { setF(null); return; }
    setF({
      name: member.name || "",
      leader: !!member.leader,
      designation: pickT(member.designation, lang),
      qualification: pickT(member.qualification, lang),
      experience: pickT(member.experience, lang),
      duties: (pickT(member.duties, lang) || []).join("\n"),
      authority: pickT(member.authority, lang),
    });
  }, [member, lang]);
  if (!open || !f) return null;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  // Only the current language is edited; the other language keeps its text.
  const put = (orig, v) => ({ ...(orig && typeof orig === "object" ? orig : {}), [lang]: v });
  const submit = () => {
    if (!f.name.trim()) return;
    onSave({
      ...member,
      name: f.name.trim(),
      leader: f.leader,
      designation: put(member.designation, f.designation),
      qualification: put(member.qualification, f.qualification),
      experience: put(member.experience, f.experience),
      duties: put(member.duties, f.duties.split("\n").map((s) => s.trim()).filter(Boolean)),
      authority: put(member.authority, f.authority),
    });
  };
  return (
    <Modal open title={member.name || t.add} onClose={onClose} lang={lang}
      actions={<Btn kind="ok" small onClick={submit}>{t.save}</Btn>}>
      <div className="pgk-grid">
        <Field label={t.name} required><input className="pgk-in" value={f.name} onChange={set("name")} /></Field>
        <Field label={t.designation}><input className="pgk-in" value={f.designation} onChange={set("designation")} /></Field>
        <Field label={t.qualification}><input className="pgk-in" value={f.qualification} onChange={set("qualification")} /></Field>
        <Field label={t.makeLeader}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 42 }}>
            <input type="checkbox" checked={f.leader} onChange={set("leader")} /> {t.leaderTag}
          </label>
        </Field>
        <Field label={t.experience} wide><textarea className="pgk-in" value={f.experience} onChange={set("experience")} /></Field>
        <Field label={`${t.duties} — ${t.dutiesHint}`} wide><textarea className="pgk-in" rows={7} value={f.duties} onChange={set("duties")} /></Field>
        <Field label={t.authority} wide><textarea className="pgk-in" value={f.authority} onChange={set("authority")} /></Field>
      </div>
    </Modal>
  );
}

function TeamTab({ team, lang, t, editable, onChange, firstAudit }) {
  const [editing, setEditing] = useState(null);
  const members = team.members || [];
  const appt = team.appointment || {};
  const leader = members.find((m) => m.id === appt.memberId) || members.find((m) => m.leader);
  const apptLate = firstAudit && appt.date && appt.date > firstAudit;

  const saveMember = (m) => {
    let list = members.some((x) => x.id === m.id) ? members.map((x) => (x.id === m.id ? m : x)) : [...members, m];
    if (m.leader) list = list.map((x) => (x.id === m.id ? x : { ...x, leader: false }));
    const appointment = m.leader ? { ...appt, memberId: m.id } : appt;
    onChange({ ...team, members: list, appointment });
    setEditing(null);
  };
  const removeMember = (m) => {
    if (!window.confirm(t.confirmRemove)) return;
    onChange({ ...team, members: members.filter((x) => x.id !== m.id) });
  };
  const setAppt = (k, v) => onChange({ ...team, appointment: { ...appt, [k]: v } });
  // Leaders first, then the order they were added — numbered 1..n.
  const ordered = [...members].sort((a, b) => (b.leader ? 1 : 0) - (a.leader ? 1 : 0));

  return (
    <>
      <Panel title={lang === "ar" ? "سجل فريق ضمان الحلال" : "Halal Assurance Team Register"}
        hint={`${t.frequency}: ${pickT(team.meetingFrequency, lang)}`}
        actions={editable && <Btn small kind="primary" onClick={() => setEditing({ id: `m-${Date.now()}`, name: "" })}>{t.add}</Btn>}>
        <div className="pgk-tablewrap">
          <table className="pgk-table">
            <thead><tr>
              <th>{t.no}</th><th>{t.name}</th><th>{t.designation}</th><th>{t.qualification}</th><th>{t.experience}</th>
              {editable && <th className="pgk-noprint" />}
            </tr></thead>
            <tbody>
              {ordered.map((m, i) => (
                <tr key={m.id}>
                  <td>{i + 1}</td>
                  <td><b>{m.name}</b>{m.leader && <> <Pill tone="green">{t.leaderTag}</Pill></>}</td>
                  <td>{pickT(m.designation, lang)}</td>
                  <td>{pickT(m.qualification, lang)}</td>
                  <td>{pickT(m.experience, lang)}</td>
                  {editable && (
                    <td className="pgk-noprint" style={{ whiteSpace: "nowrap" }}>
                      <Btn small onClick={() => setEditing(m)}>{t.edit}</Btn>{" "}
                      <Btn small kind="danger" onClick={() => removeMember(m)}>{t.remove}</Btn>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title={t.appointment}>
        {editable && (
          <div className="pgk-grid pgk-noprint" style={{ marginBottom: 14 }}>
            <Field label={t.apptDate}><input type="date" className="pgk-in" value={appt.date || ""} onChange={(e) => setAppt("date", e.target.value)} /></Field>
            <Field label={t.apptMember}>
              <select className="pgk-in" value={appt.memberId || ""} onChange={(e) => setAppt("memberId", e.target.value)}>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </Field>
            <Field label={t.apptSigned}><input className="pgk-in" value={appt.signedBy || ""} onChange={(e) => setAppt("signedBy", e.target.value)} /></Field>
          </div>
        )}
        {apptLate && <Note error>⚠️ {t.apptOrder} ({fmtDate(appt.date)} &gt; {fmtDate(firstAudit)})</Note>}
        <div className="hal-letter">
          <div style={{ textAlign: "end", fontWeight: 800 }}>{t.apptDate}: {fmtDate(appt.date)}</div>
          <h3>{t.appointment.toUpperCase()}</h3>
          <p>{t.apptBody(t.company, leader?.name || "—")}</p>
          <ol className="hal-list">{(pickT(APPOINTMENT_DUTIES, lang) || []).map((d, i) => <li key={i}>{d}</li>)}</ol>
          <div className="hal-sign">
            <div>{appt.signedBy || "—"}<br />{pickT(appt.signedRole, lang)}<br />{t.company}</div>
            <div>{leader?.name || "—"}<br />{t.leaderTag}</div>
          </div>
        </div>
      </Panel>

      <MemberModal open={!!editing} member={editing} lang={lang} t={t} onClose={() => setEditing(null)} onSave={saveMember} />
    </>
  );
}

/* ── meetings tab ───────────────────────────────────────────────────────── */
function MeetingsTab({ team, lang, t, editable, onChange }) {
  const blank = { date: new Date().toISOString().slice(0, 10), attendees: "", agenda: "", decisions: "", actions: "" };
  const [draft, setDraft] = useState(null);
  const meetings = [...(team.meetings || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const save = () => {
    if (!draft.date) return;
    const list = team.meetings || [];
    const next = draft.id ? list.map((m) => (m.id === draft.id ? draft : m)) : [...list, { ...draft, id: `mtg-${Date.now()}` }];
    onChange({ ...team, meetings: next });
    setDraft(null);
  };
  const remove = (m) => {
    if (!window.confirm(t.confirmRemove)) return;
    onChange({ ...team, meetings: (team.meetings || []).filter((x) => x.id !== m.id) });
  };
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  return (
    <Panel title={t.tabs.meetings.replace(/^\S+\s/, "")} hint={`${t.frequency}: ${pickT(team.meetingFrequency, lang)}`}
      actions={editable && <Btn small kind="primary" onClick={() => setDraft(blank)}>{t.newMeeting}</Btn>}>
      {meetings.length === 0 && <Note>{t.noMeetings}</Note>}
      {meetings.map((m) => (
        <div key={m.id} className="hal-mtg">
          <div className="hal-member-h">
            <span>🗓️ {fmtDate(m.date)}</span>
            {editable && <span className="pgk-noprint"><Btn small onClick={() => setDraft(m)}>{t.edit}</Btn> <Btn small kind="danger" onClick={() => remove(m)}>{t.remove}</Btn></span>}
          </div>
          {m.attendees && <p className="hal-p"><b>{t.mAttendees}:</b> {m.attendees}</p>}
          {m.agenda && <p className="hal-p" style={{ whiteSpace: "pre-wrap" }}><b>{t.mAgenda}:</b> {m.agenda}</p>}
          {m.decisions && <p className="hal-p" style={{ whiteSpace: "pre-wrap" }}><b>{t.mDecisions}:</b> {m.decisions}</p>}
          {m.actions && <p className="hal-p" style={{ whiteSpace: "pre-wrap" }}><b>{t.mActions}:</b> {m.actions}</p>}
        </div>
      ))}
      <Modal open={!!draft} title={draft?.id ? t.edit : t.newMeeting} onClose={() => setDraft(null)} lang={lang}
        actions={<Btn kind="ok" small onClick={save}>{t.save}</Btn>}>
        {draft && (
          <div className="pgk-grid">
            <Field label={t.mDate} required><input type="date" className="pgk-in" value={draft.date} onChange={set("date")} /></Field>
            <Field label={t.mAttendees} wide><textarea className="pgk-in" value={draft.attendees} onChange={set("attendees")} /></Field>
            <Field label={t.mAgenda} wide><textarea className="pgk-in" value={draft.agenda} onChange={set("agenda")} /></Field>
            <Field label={t.mDecisions} wide><textarea className="pgk-in" value={draft.decisions} onChange={set("decisions")} /></Field>
            <Field label={t.mActions} wide><textarea className="pgk-in" value={draft.actions} onChange={set("actions")} /></Field>
          </div>
        )}
      </Modal>
    </Panel>
  );
}

/* ── records tab ────────────────────────────────────────────────────────── */
const RECORD_LINKS = [
  { to: "/haccp-iso/risk-register/view?cat=halal", icon: "🎯", en: ["Halal risks", "FSMS Risk Register filtered to the Halal category"], ar: ["مخاطر الحلال", "سجل مخاطر النظام مفلتراً على فئة الحلال"] },
  { to: "/haccp-iso/internal-audit/view?type=halal", icon: "🔍", en: ["Halal internal audits", "29-item halal checklist, findings and corrective actions"], ar: ["التدقيقات الداخلية للحلال", "قائمة فحص الحلال (29 بنداً) والملاحظات والإجراءات التصحيحية"] },
  { to: "/haccp-iso/internal-audit?type=halal", icon: "➕", en: ["New halal audit", "Opens the audit form with the halal checklist loaded"], ar: ["تدقيق حلال جديد", "يفتح نموذج التدقيق مع قائمة فحص الحلال"] },
  { to: "/haccp-iso/supplier-evaluation", icon: "🤝", en: ["Suppliers & halal declarations", "Approved suppliers, certificates and halal declarations"], ar: ["الموردون وإقرارات الحلال", "الموردون المعتمدون والشهادات وإقرارات الحلال"] },
  { to: "/haccp-iso/mrm", icon: "🗓️", en: ["Management review", "MRM input 11 pulls the halal summary"], ar: ["مراجعة الإدارة", "المدخل 11 في الاجتماع يسحب ملخص الحلال"] },
  { to: "/haccp-iso/mock-recall/view", icon: "🔁", en: ["Mock recall", "Traceability drills including halal documents"], ar: ["الاستدعاء الوهمي", "تمارين التتبع بما فيها وثائق الحلال"] },
  { to: "/haccp-iso/food-safety-policy", icon: "📜", en: ["Food Safety & Halal Policy", "FS-QM/ANX-01 — controlled policy and acknowledgements"], ar: ["سياسة سلامة الغذاء والحلال", "FS-QM/ANX-01 — السياسة المضبوطة وإقرارات الاطلاع"] },
];

function RecordsTab({ lang, t, navigate }) {
  return (
    <Panel title={t.tabs.records.replace(/^\S+\s/, "")} hint={t.recordsHint}>
      <div className="hal-links-grid">
        {RECORD_LINKS.map((l) => (
          <button type="button" key={l.to} className="pgk-rec" onClick={() => navigate(l.to)}>
            <span className="pgk-rec-t">{l.icon} {l[lang][0]}</span>
            <span className="pgk-rec-m">{l[lang][1]}</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}

/* ── IHC document list tab ──────────────────────────────────────────────── */
const SRC_TONE = { system: "green", manual: "blue", external: "amber" };

function IhcTab({ lang, t, navigate, team, editable, onChange, loading }) {
  const ext = IHC_DOCS.filter((d) => d.src === "external").length;
  // "Open" shows the page in a popup over this tab (same-origin iframe, so the
  // signed-in session carries over) instead of leaving the checklist.
  const [popup, setPopup] = useState(null);
  const open = (d) => (d.to.startsWith("/haccp-iso/halal-assurance") ? navigate(d.to) : setPopup(d));
  return (
    <Panel title={`${t.tabs.ihc.replace(/^\S+\s/, "")} — ${IHC_DOCS.length}`} hint={`${t.ihcHint} (${IHC_SOURCE})`}>
      <Note>⚠️ {t.ihcExternal(ext)}</Note>
      <div className="pgk-tablewrap">
        <table className="pgk-table">
          <thead><tr><th>{t.no}</th><th>{t.ihcDoc}</th><th>{t.ihcWhere}</th><th>{t.ihcSrc}</th><th className="pgk-noprint" /></tr></thead>
          <tbody>
            {IHC_DOCS.map((d) => (
              <tr key={d.n}>
                <td>{d.n}</td>
                <td><b>{d.title[lang] || d.title.en}</b></td>
                <td>{d.where[lang] || d.where.en}</td>
                <td><Pill tone={SRC_TONE[d.src]}>{t.src[d.src]}</Pill></td>
                <td className="pgk-noprint">{d.upload
                  ? <Btn small kind="primary" onClick={() => document.getElementById("hal-lab")?.scrollIntoView({ behavior: "smooth" })}>{t.upload}{(team.labReports || []).length ? ` · ${team.labReports.length}` : ""}</Btn>
                  : <Btn small onClick={() => open(d)}>{t.open}</Btn>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div id="hal-lab" style={{ marginTop: 16 }}>
        {!loading && <LabReportsPanel team={team} lang={lang} editable={editable} onChange={onChange} />}
      </div>
      <Modal open={!!popup} lang={lang} onClose={() => setPopup(null)}
        title={popup ? `${popup.n}. ${popup.title[lang] || popup.title.en}` : ""}
        actions={popup && <Btn small onClick={() => navigate(popup.to)}>{t.fullPage}</Btn>}>
        {popup && <iframe className="hal-frame" src={popup.to} title={popup.title.en} />}
      </Modal>
    </Panel>
  );
}

/* ── page ───────────────────────────────────────────────────────────────── */
export default function HalalAssuranceView() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { lang } = useHaccpLang();
  const t = TXT[lang] || TXT.en;
  const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "manual";
  const editable = useMemo(() => canEdit("iso"), []);
  const [toast, say] = useToast();

  const [rec, setRec] = useState({ id: null, team: DEFAULT_TEAM, saved: false, loading: true });
  const [figures, setFigures] = useState({ risks: 0, high: 0, audits: 0, openNc: 0, firstAudit: null });

  useEffect(() => {
    let alive = true;
    loadTeamRecord()
      .then((r) => { if (alive) setRec(r ? { id: r.id, team: { ...DEFAULT_TEAM, ...r.payload }, saved: true, loading: false } : { id: null, team: DEFAULT_TEAM, saved: false, loading: false }); })
      .catch(() => { if (alive) setRec((x) => ({ ...x, loading: false })); });
    Promise.all([fetchType("fsms_risk_register_item"), fetchType("internal_audit_record")]).then(([risks, audits]) => {
      if (!alive) return;
      const hr = risks.map((r) => r?.payload || {}).filter((p) => p.category === "halal");
      const seen = new Map(); hr.forEach((p) => seen.set(p.id || Math.random(), p));
      const uniq = [...seen.values()];
      const ha = audits.map((r) => r?.payload || {}).filter((p) => p.auditType === "halal");
      const dates = ha.map((p) => p.auditDate).filter(Boolean).sort();
      setFigures({
        risks: uniq.length,
        high: uniq.filter((p) => (Number(p.likelihood) || 0) * (Number(p.severity) || 0) >= 13).length,
        audits: ha.length,
        openNc: ha.reduce((n, p) => n + (p.findings || []).filter((f) => !f.closed).length, 0),
        firstAudit: dates[0] || null,
      });
    });
    return () => { alive = false; };
  }, []);

  const update = useCallback(async (team) => {
    const prev = rec;
    setRec((x) => ({ ...x, team }));
    try {
      const id = await saveTeamRecord(prev.id, team);
      setRec({ id, team, saved: true, loading: false });
      say(t.saved, "ok");
    } catch (e) {
      setRec(prev);
      say(`${t.saveErr}: ${e?.message || e}`, "err");
    }
  }, [rec, say, t]);

  const year = new Date().getFullYear();
  const team = rec.team;
  const leader = (team.members || []).find((m) => m.leader);
  const mtgYear = (team.meetings || []).filter((m) => String(m.date || "").startsWith(String(year))).length;

  return (
    <HaccpPage lang={lang} icon="🕌" title={t.title} sub={t.sub} clause="UAE.S 2055-1"
      actions={<Btn onClick={() => window.print()}>{t.print}</Btn>}>
      <style>{CSS}</style>
      <Stats>
        <Stat label={t.members} value={(team.members || []).length} tone="green" onClick={() => setParams({ tab: "team" })} />
        <Stat label={t.leader} value={leader ? leader.name.replace(/^Mr\.?\s*/i, "") : "—"} />
        <Stat label={`${t.meetingsYear(year)} · ${t.target}`} value={mtgYear} tone={mtgYear >= 2 ? "green" : "amber"} onClick={() => setParams({ tab: "meetings" })} />
        <Stat label={`${t.halalRisks} · ${figures.high} ${t.highRisks}`} value={figures.risks} tone="blue" onClick={() => navigate("/haccp-iso/risk-register/view?cat=halal")} />
        <Stat label={`${t.halalAudits} · ${figures.openNc} ${t.openNc}`} value={figures.audits} tone={figures.openNc ? "red" : ""} onClick={() => navigate("/haccp-iso/internal-audit/view?type=halal")} />
      </Stats>

      <div className="hal-tabs pgk-noprint" role="tablist">
        {TABS.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`hal-tab${tab === k ? " on" : ""}`}
            onClick={() => setParams({ tab: k })}>{t.tabs[k]}</button>
        ))}
      </div>

      {!rec.loading && !rec.saved && (tab === "team" || tab === "meetings") && <Note>ℹ️ {t.defaults}</Note>}
      {rec.loading && tab !== "manual" && <Note>{t.loading}</Note>}

      {tab === "manual" && <ManualTab lang={lang} t={t} team={team} navigate={navigate} />}
      {tab === "team" && !rec.loading && <TeamTab team={team} lang={lang} t={t} editable={editable} onChange={update} firstAudit={figures.firstAudit} />}
      {tab === "meetings" && !rec.loading && <MeetingsTab team={team} lang={lang} t={t} editable={editable} onChange={update} />}
      {tab === "records" && <RecordsTab lang={lang} t={t} navigate={navigate} />}
      {tab === "ihc" && <IhcTab lang={lang} t={t} navigate={navigate} team={team} editable={editable} onChange={update} loading={rec.loading} />}
      {toast}
    </HaccpPage>
  );
}
