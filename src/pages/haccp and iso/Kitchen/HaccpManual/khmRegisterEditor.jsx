// src/pages/haccp and iso/Kitchen/HaccpManual/khmRegisterEditor.jsx
// Modal editor for the manual's register (people, dates, site details).
// Saves ONE server record via saveRegister (POST first, then PUT by id).

import React, { useState } from "react";
import { L, tx } from "./khmBase";
import { REGISTER_TABLES } from "./khmRegister";

const T = {
  title: L("Edit manual register", "تعديل سجل الدليل"),
  doc: L("Document & approval", "الوثيقة والاعتماد"),
  site: L("Site details", "بيانات الموقع"),
  issue: L("Issue no.", "رقم الإصدار"),
  rev: L("Revision no.", "رقم المراجعة"),
  issueDate: L("Issue date", "تاريخ الإصدار"),
  name: L("Name", "الاسم"),
  role: L("Designation", "المسمى الوظيفي"),
  date: L("Signed on", "تاريخ التوقيع"),
  prepared: L("Prepared by", "أعدّه"),
  reviewed: L("Reviewed by", "راجعه"),
  approved: L("Approved by", "اعتمده"),
  addRow: L("+ Add row", "+ إضافة سطر"),
  removeRow: L("Remove", "إزالة"),
  save: L("Save", "حفظ"),
  saving: L("Saving…", "جارٍ الحفظ…"),
  cancel: L("Cancel", "إلغاء"),
  approvedHint: L(
    "The manual shows as APPROVED once the approver's name and date are both filled in.",
    "يظهر الدليل «معتمداً» عند تعبئة اسم المعتمِد وتاريخ الاعتماد معاً."
  ),
  legalName: L("Legal entity", "الكيان القانوني"),
  address: L("Address", "العنوان"),
  tradeLicence: L("Trade licence no.", "رقم الرخصة التجارية"),
  dmPermit: L("DM food establishment permit", "تصريح المنشأة الغذائية من البلدية"),
  phone: L("Telephone", "الهاتف"),
  email: L("E-mail", "البريد الإلكتروني"),
  hours: L("Operating hours", "ساعات التشغيل"),
};

const SITE_KEYS = ["legalName", "address", "tradeLicence", "dmPermit", "phone", "email", "hours"];

function Field({ label, children }) {
  return (
    <div className="khm-field">
      <label className="fs-sm">{label}</label>
      {children}
    </div>
  );
}

export default function RegisterEditor({ lang, register, onCancel, onSave, saving }) {
  const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify(register)));
  const [tab, setTab] = useState("doc");
  const t = (v) => tx(v, lang);

  const setTop = (key, value) => setDraft((d) => ({ ...d, [key]: value }));
  const setSite = (key, value) => setDraft((d) => ({ ...d, site: { ...d.site, [key]: value } }));
  const setApproval = (who, key, value) =>
    setDraft((d) => ({ ...d, approval: { ...d.approval, [who]: { ...d.approval[who], [key]: value } } }));
  const setCell = (table, i, key, value) =>
    setDraft((d) => ({ ...d, [table]: d[table].map((r, j) => (j === i ? { ...r, [key]: value } : r)) }));
  const addRow = (table) =>
    setDraft((d) => ({
      ...d,
      [table]: [...(d[table] || []), Object.fromEntries(REGISTER_TABLES[table].cols.map((c) => [c.key, ""]))],
    }));
  const removeRow = (table, i) => setDraft((d) => ({ ...d, [table]: d[table].filter((_, j) => j !== i) }));

  const tabs = [
    ["doc", T.doc],
    ["site", T.site],
    ...Object.entries(REGISTER_TABLES).map(([k, def]) => [k, def.title]),
  ];

  return (
    <div className="khm-modal-back" role="dialog" aria-modal="true">
      <div className="khm-modal">
        <div className="khm-modal-head">
          <b className="fs-md">✏️ {t(T.title)}</b>
          <button type="button" className="khm-btn icon" onClick={onCancel} aria-label={t(T.cancel)}>✕</button>
        </div>

        <div className="khm-tabs">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" className={`khm-tab fs-sm ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}>
              {t(label)}
            </button>
          ))}
        </div>

        <div className="khm-modal-body">
          {tab === "doc" ? (
            <>
              <div className="khm-form-grid">
                <Field label={t(T.issue)}>
                  <input className="khm-input" value={draft.docIssue} onChange={(e) => setTop("docIssue", e.target.value)} />
                </Field>
                <Field label={t(T.rev)}>
                  <input className="khm-input" value={draft.docRevision} onChange={(e) => setTop("docRevision", e.target.value)} />
                </Field>
                <Field label={t(T.issueDate)}>
                  <input type="date" className="khm-input" value={draft.issueDate || ""} onChange={(e) => setTop("issueDate", e.target.value)} />
                </Field>
              </div>
              {["prepared", "reviewed", "approved"].map((who) => (
                <div key={who} style={{ marginTop: 18 }}>
                  <h4 className="khm-h fs-sm" style={{ margin: "0 0 8px" }}>{t(T[who])}</h4>
                  <div className="khm-form-grid">
                    <Field label={t(T.name)}>
                      <input className="khm-input" value={draft.approval[who].name} onChange={(e) => setApproval(who, "name", e.target.value)} />
                    </Field>
                    <Field label={t(T.role)}>
                      <input className="khm-input" value={draft.approval[who].role} onChange={(e) => setApproval(who, "role", e.target.value)} />
                    </Field>
                    <Field label={t(T.date)}>
                      <input type="date" className="khm-input" value={draft.approval[who].date || ""} onChange={(e) => setApproval(who, "date", e.target.value)} />
                    </Field>
                  </div>
                </div>
              ))}
              <div className="khm-note info" style={{ marginTop: 18 }}>
                <span aria-hidden="true">ℹ️</span><span>{t(T.approvedHint)}</span>
              </div>
            </>
          ) : tab === "site" ? (
            <div className="khm-form-grid">
              {SITE_KEYS.map((k) => (
                <Field key={k} label={t(T[k])}>
                  <input className="khm-input" value={draft.site[k] || ""} onChange={(e) => setSite(k, e.target.value)} />
                </Field>
              ))}
            </div>
          ) : (
            <>
              <div className="khm-table-wrap">
                <table className="khm-table">
                  <thead>
                    <tr>
                      {REGISTER_TABLES[tab].cols.map((c) => <th key={c.key}>{t(c.label)}</th>)}
                      <th style={{ width: 90 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {(draft[tab] || []).map((row, i) => (
                      <tr key={i}>
                        {REGISTER_TABLES[tab].cols.map((c) => (
                          <td key={c.key} style={c.wide ? { minWidth: 320 } : { minWidth: c.width || 150 }}>
                            {c.wide ? (
                              <textarea className="khm-input" value={row[c.key] || ""} onChange={(e) => setCell(tab, i, c.key, e.target.value)} />
                            ) : (
                              <input
                                type={c.type === "date" ? "date" : "text"}
                                className="khm-input"
                                value={row[c.key] || ""}
                                onChange={(e) => setCell(tab, i, c.key, e.target.value)}
                              />
                            )}
                          </td>
                        ))}
                        <td>
                          <button type="button" className="khm-row-del fs-xs" onClick={() => removeRow(tab, i)}>{t(T.removeRow)}</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button type="button" className="khm-btn soft" style={{ marginTop: 12 }} onClick={() => addRow(tab)}>{t(T.addRow)}</button>
            </>
          )}
        </div>

        <div className="khm-modal-foot">
          <button type="button" className="khm-btn" onClick={onCancel} disabled={saving}>{t(T.cancel)}</button>
          <button type="button" className="khm-btn primary" onClick={() => onSave(draft)} disabled={saving}>
            {saving ? t(T.saving) : `💾 ${t(T.save)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
