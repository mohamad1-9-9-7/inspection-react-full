// src/pages/haccp and iso/Kitchen/HaccpManual/khmInline.jsx
// Record the register data right where it is shown: site details, approval,
// cover (issue / revision) and every register table get a "📝 Record" button
// that turns the block into inputs on the same page.
//
// Each save writes ONLY that part of the register (fresh read → patch → PUT),
// so recording the site details can never overwrite someone else's team list
// or text edits. Plugged in through ctx.blockOverrides (see SectionBody).

import React, { useState } from "react";
import { L, tx } from "./khmBase";
import { APPROVAL_LABEL, ApprovalBlock, CoverBlock, RegisterBlock, SITE_FIELDS, SiteInfoBlock } from "./khmBlocks";
import { REGISTER_TABLES } from "./khmRegister";

const T = {
  record: L("Record data", "تسجيل البيانات"),
  loading: L("Loading the register…", "جارٍ تحميل السجل…"),
  notLoaded: L(
    "The register could not be loaded from the server, so recording is disabled. Refresh the page; if it persists, check the connection.",
    "تعذّر تحميل السجل من الخادم لذلك التسجيل معطّل. حدّث الصفحة؛ وإذا استمر افحص الاتصال."
  ),
  save: L("Save", "حفظ"),
  saving: L("Saving…", "جارٍ الحفظ…"),
  cancel: L("Cancel", "إلغاء"),
  addRow: L("+ Add row", "+ إضافة سطر"),
  remove: L("Remove", "إزالة"),
  failed: L("Save failed — nothing was changed. Try again.", "فشل الحفظ — لم يتغيّر شيء. حاول مرة أخرى."),
  name: L("Name", "الاسم"),
  role: L("Designation", "المسمى الوظيفي"),
  date: L("Signed on", "تاريخ التوقيع"),
  issue: L("Issue no.", "رقم الإصدار"),
  rev: L("Revision no.", "رقم المراجعة"),
  issueDate: L("Issue date", "تاريخ الإصدار"),
  approvedHint: L(
    "The manual shows as APPROVED once the approver's name and date are both filled in.",
    "يظهر الدليل «معتمداً» عند تعبئة اسم المعتمِد وتاريخ الاعتماد معاً."
  ),
};

const clone = (v) => JSON.parse(JSON.stringify(v ?? null));

/**
 * View ⇄ edit wrapper.
 *  start(reg)            → initial draft from the current register
 *  apply(latest, draft)  → next register built from the LATEST saved one
 *  Editor({draft, set})  → the inputs
 */
function Recordable({ ctx, View, block, start, apply, Editor }) {
  const t = (v) => tx(v, ctx.lang);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  // No permission, printing, or no saver → plain view.
  if (ctx.printing || !ctx.saveRegisterPart || !ctx.mayRecord) return <View block={block} ctx={ctx} />;

  // Permitted but the register isn't loaded: show the button disabled, with the reason.
  if (!ctx.canRecord) {
    const why = ctx.registerState === "failed" ? T.notLoaded : T.loading;
    return (
      <div>
        <div className="khm-rec-bar top">
          <button type="button" className="khm-btn primary fs-sm" disabled title={t(why)}>📝 {t(T.record)}</button>
          <span className="fs-xs" style={{ color: ctx.registerState === "failed" ? "#be3455" : "#8a99ad", fontWeight: 800 }}>{t(why)}</span>
        </div>
        <View block={block} ctx={ctx} />
      </div>
    );
  }

  const begin = () => { setErr(""); setDraft(start(ctx.reg)); };

  if (draft == null) {
    return (
      <div>
        <div className="khm-rec-bar top">
          <button type="button" className="khm-btn primary fs-sm" onClick={begin}>📝 {t(T.record)}</button>
        </div>
        <View block={block} ctx={{ ...ctx, startRecord: begin }} />
      </div>
    );
  }

  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      await ctx.saveRegisterPart((latest) => apply(latest, draft));
      setDraft(null);
    } catch {
      setErr(t(T.failed));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="khm-recording">
      <Editor draft={draft} set={setDraft} lang={ctx.lang} />
      <div className="khm-rec-bar">
        {err ? <span className="fs-sm" style={{ color: "#be3455", fontWeight: 800, marginInlineEnd: "auto" }}>{err}</span> : null}
        <button type="button" className="khm-btn" onClick={() => setDraft(null)} disabled={busy}>{t(T.cancel)}</button>
        <button type="button" className="khm-btn primary" onClick={save} disabled={busy}>
          {busy ? t(T.saving) : `💾 ${t(T.save)}`}
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="khm-field">
      <label className="fs-sm">{label}</label>
      {children}
    </div>
  );
}

/* ───────────────────────── site details ───────────────────────── */

function SiteEditor({ draft, set, lang }) {
  return (
    <div className="khm-form-grid">
      {SITE_FIELDS.map(([k, label]) => (
        <Field key={k} label={tx(label, lang)}>
          <input className="khm-input" value={draft[k] || ""} onChange={(e) => set({ ...draft, [k]: e.target.value })} />
        </Field>
      ))}
    </div>
  );
}

function SiteInfoRecord({ block, ctx }) {
  return (
    <Recordable
      ctx={ctx}
      View={SiteInfoBlock}
      block={block}
      start={(reg) => clone(reg.site || {})}
      apply={(latest, d) => ({ ...latest, site: { ...latest.site, ...d } })}
      Editor={SiteEditor}
    />
  );
}

/* ───────────────────────── approval ───────────────────────── */

function ApprovalEditor({ draft, set, lang }) {
  const t = (v) => tx(v, lang);
  const upd = (who, k, v) => set({ ...draft, [who]: { ...draft[who], [k]: v } });
  return (
    <>
      {["prepared", "reviewed", "approved"].map((who) => (
        <div key={who} style={{ marginBottom: 14 }}>
          <h4 className="khm-h fs-sm" style={{ margin: "0 0 8px" }}>{t(APPROVAL_LABEL[who])}</h4>
          <div className="khm-form-grid">
            <Field label={t(T.name)}>
              <input className="khm-input" value={draft[who]?.name || ""} onChange={(e) => upd(who, "name", e.target.value)} />
            </Field>
            <Field label={t(T.role)}>
              <input className="khm-input" value={draft[who]?.role || ""} onChange={(e) => upd(who, "role", e.target.value)} />
            </Field>
            <Field label={t(T.date)}>
              <input type="date" className="khm-input" value={draft[who]?.date || ""} onChange={(e) => upd(who, "date", e.target.value)} />
            </Field>
          </div>
        </div>
      ))}
      <div className="khm-note info"><span aria-hidden="true">ℹ️</span><span>{t(T.approvedHint)}</span></div>
    </>
  );
}

function ApprovalRecord({ block, ctx }) {
  return (
    <Recordable
      ctx={ctx}
      View={ApprovalBlock}
      block={block}
      start={(reg) => clone(reg.approval || {})}
      apply={(latest, d) => ({ ...latest, approval: { ...latest.approval, ...d } })}
      Editor={ApprovalEditor}
    />
  );
}

/* ───────────────────────── cover (issue / revision) ───────────────────────── */

function CoverEditor({ draft, set, lang }) {
  const t = (v) => tx(v, lang);
  return (
    <div className="khm-form-grid">
      <Field label={t(T.issue)}>
        <input className="khm-input" value={draft.docIssue || ""} onChange={(e) => set({ ...draft, docIssue: e.target.value })} />
      </Field>
      <Field label={t(T.rev)}>
        <input className="khm-input" value={draft.docRevision || ""} onChange={(e) => set({ ...draft, docRevision: e.target.value })} />
      </Field>
      <Field label={t(T.issueDate)}>
        <input type="date" className="khm-input" value={draft.issueDate || ""} onChange={(e) => set({ ...draft, issueDate: e.target.value })} />
      </Field>
    </div>
  );
}

function CoverRecord({ block, ctx }) {
  return (
    <Recordable
      ctx={ctx}
      View={CoverBlock}
      block={block}
      start={(reg) => ({ docIssue: reg.docIssue, docRevision: reg.docRevision, issueDate: reg.issueDate })}
      apply={(latest, d) => ({ ...latest, ...d })}
      Editor={CoverEditor}
    />
  );
}

/* ───────────────────────── register tables ───────────────────────── */

function makeTableEditor(key) {
  const def = REGISTER_TABLES[key];
  return function TableEditor({ draft, set, lang }) {
    const t = (v) => tx(v, lang);
    const cell = (i, k, v) => set(draft.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
    return (
      <>
        <div className="khm-table-wrap">
          <table className="khm-table">
            <thead>
              <tr>
                {def.cols.map((c) => <th key={c.key}>{t(c.label)}</th>)}
                <th style={{ width: 90 }} />
              </tr>
            </thead>
            <tbody>
              {draft.map((row, i) => (
                <tr key={i}>
                  {def.cols.map((c) => (
                    <td key={c.key} style={c.wide ? { minWidth: 300 } : { minWidth: c.width || 140 }}>
                      {c.wide ? (
                        <textarea className="khm-input" value={row[c.key] || ""} onChange={(e) => cell(i, c.key, e.target.value)} />
                      ) : (
                        <input
                          type={c.type === "date" ? "date" : "text"}
                          className="khm-input"
                          value={row[c.key] || ""}
                          onChange={(e) => cell(i, c.key, e.target.value)}
                        />
                      )}
                    </td>
                  ))}
                  <td>
                    <button type="button" className="khm-row-del fs-xs" onClick={() => set(draft.filter((_, j) => j !== i))}>{t(T.remove)}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          className="khm-btn soft"
          style={{ marginTop: 10 }}
          onClick={() => set([...draft, Object.fromEntries(def.cols.map((c) => [c.key, ""]))])}
        >
          {t(T.addRow)}
        </button>
      </>
    );
  };
}

const TABLE_EDITORS = Object.fromEntries(Object.keys(REGISTER_TABLES).map((k) => [k, makeTableEditor(k)]));

function RegisterRecord({ block, ctx }) {
  const Editor = TABLE_EDITORS[block.key];
  if (!Editor) return <RegisterBlock block={block} ctx={ctx} />;
  return (
    <Recordable
      ctx={ctx}
      View={RegisterBlock}
      block={block}
      start={(reg) => clone(reg[block.key] || [])}
      apply={(latest, d) => ({ ...latest, [block.key]: d })}
      Editor={Editor}
    />
  );
}

/** Blocks that can be recorded in place. */
export const RECORDABLE_BLOCKS = {
  siteInfo: SiteInfoRecord,
  approval: ApprovalRecord,
  cover: CoverRecord,
  register: RegisterRecord,
};
