// src/pages/haccp and iso/Kitchen/HaccpManual/khmContentEditor.jsx
// "Edit section" modal: every editable text of one section, both languages,
// Word-style formatting, added paragraphs, a mandatory reason for change and
// this section's change history. Saving is done by the page (fresh read →
// applySectionEdit → PUT), so this component only collects the edit.

import React, { useMemo, useState } from "react";
import { L, tx } from "./khmBase";
import { asPair, editableFields, extraKey, makeOv, pairComplete } from "./khmContent";
import { RichEditor, RichToolbar } from "./khmRich";
import { fmtDate } from "./khmBlocks";

const T = {
  title: L("Edit section", "تعديل القسم"),
  filter: L("Find a field…", "ابحث عن حقل…"),
  english: L("English", "الإنجليزية"),
  arabic: L("Arabic", "العربية"),
  restore: L("Restore original wording", "استرجاع النص الأصلي"),
  edited: L("Edited", "معدّل"),
  changed: L("Changed now", "تغيّر الآن"),
  added: L("Added paragraphs", "فقرات مضافة"),
  addPara: L("+ Add paragraph", "+ إضافة فقرة"),
  remove: L("Remove", "إزالة"),
  reason: L("Reason for change (goes to the amendment record) *", "سبب التعديل (يُسجَّل في سجل التعديلات) *"),
  reasonPh: L("e.g. Supplier changed — new receiving limit agreed by the HACCP team", "مثال: تغيّر المورد — حد استلام جديد اعتمده فريق HACCP"),
  save: L("Save changes", "حفظ التعديلات"),
  saving: L("Saving…", "جارٍ الحفظ…"),
  cancel: L("Cancel", "إلغاء"),
  noChanges: L("No changes yet.", "لا توجد تعديلات بعد."),
  nChanges: L("field(s) changed", "حقل/حقول تغيّرت"),
  needReason: L("Write the reason for the change.", "اكتب سبب التعديل."),
  needBoth: L("Every changed text needs both English and Arabic.", "كل نص معدّل يحتاج الإنجليزية والعربية معاً."),
  approvedWarn: L(
    "This manual is APPROVED. Saving creates the next draft revision and clears the approval dates — it must be re-approved.",
    "هذا الدليل «معتمد». الحفظ ينشئ مراجعة جديدة كمسودة ويمسح تواريخ الاعتماد — ويجب اعتماده من جديد."
  ),
  locked: L(
    "Scores, decisions and decision-tree answers are not edited here — changing the hazard analysis is a HACCP-team decision.",
    "الدرجات والقرارات وإجابات شجرة القرار لا تُعدَّل من هنا — تغيير تحليل المخاطر قرار لفريق HACCP."
  ),
  history: L("Change history of this section", "سجل تغييرات هذا القسم"),
  nothingEditable: L("This section is generated from the register or the system and has no free text to edit.", "هذا القسم يُولَّد من السجل أو من النظام ولا يحتوي نصاً حراً للتعديل."),
};

export default function ContentEditor({ lang, section, register, approved, saving, onCancel, onSave }) {
  const t = (v) => tx(v, lang);
  const fields = useMemo(() => editableFields(section), [section]);
  const ov = useMemo(() => makeOv(register.content), [register.content]);

  // Starting HTML for every field (current wording, override or original).
  const initial = useMemo(() => {
    const m = {};
    fields.forEach((f) => { m[f.key] = asPair(ov(f.key, f.original)); });
    return m;
  }, [fields, ov]);

  const initialExtra = useMemo(() => {
    const v = register.content?.[extraKey(section.id)];
    return Array.isArray(v) ? v.map((x) => asPair(x)) : [];
  }, [register.content, section.id]);

  const [values, setValues] = useState(initial);
  const [restored, setRestored] = useState({}); // key → true (back to original)
  const [resetKeys, setResetKeys] = useState({});
  const [extra, setExtra] = useState(initialExtra);
  const [extraIds, setExtraIds] = useState(() => initialExtra.map((_, i) => i));
  const [reason, setReason] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const isChanged = (k) =>
    restored[k] ||
    (values[k] && (values[k].en !== initial[k].en || values[k].ar !== initial[k].ar));
  const changedKeys = fields.map((f) => f.key).filter(isChanged);
  const extraChanged = JSON.stringify(extra.map((x) => [x.en, x.ar])) !== JSON.stringify(initialExtra.map((x) => [x.en, x.ar]));
  const changeCount = changedKeys.length + (extraChanged ? 1 : 0);

  const setVal = (key, langKey, html) => {
    setValues((v) => ({ ...v, [key]: { ...v[key], [langKey]: html } }));
    setRestored((r) => (r[key] ? { ...r, [key]: false } : r));
  };

  const restore = (f) => {
    const orig = asPair(f.original);
    setValues((v) => ({ ...v, [f.key]: orig }));
    setRestored((r) => ({ ...r, [f.key]: true }));
    setResetKeys((r) => ({ ...r, [f.key]: (r[f.key] || 0) + 1 }));
  };

  const submit = () => {
    setError("");
    if (!changeCount) { setError(t(T.noChanges)); return; }
    const edits = {};
    for (const k of changedKeys) {
      if (restored[k] && values[k].en === asPair(fields.find((f) => f.key === k).original).en
        && values[k].ar === asPair(fields.find((f) => f.key === k).original).ar) {
        edits[k] = null;
      } else {
        if (!pairComplete(values[k])) { setError(t(T.needBoth)); return; }
        edits[k] = values[k];
      }
    }
    if (extraChanged && extra.some((x) => (x.en || x.ar) && !pairComplete(x))) { setError(t(T.needBoth)); return; }
    if (reason.trim().length < 5) { setError(t(T.needReason)); return; }
    onSave({ edits, extra: extraChanged ? extra : undefined, reason, fields });
  };

  // Group fields for display, filtered by the search box.
  const q = query.trim().toLowerCase();
  const groups = [];
  fields.forEach((f) => {
    if (q) {
      const hay = `${f.label.en} ${f.label.ar} ${f.group?.en || ""} ${f.group?.ar || ""} ${values[f.key].en} ${values[f.key].ar}`.toLowerCase();
      if (!hay.includes(q)) return;
    }
    const gk = f.group ? `${f.group.en}` : "_";
    let g = groups.find((x) => x.k === gk);
    if (!g) { g = { k: gk, title: f.group, items: [] }; groups.push(g); }
    g.items.push(f);
  });

  const history = (register.history || []).filter((h) => h.section === section.id).slice(0, 8);
  const hasDataFields = fields.some((f) => f.key.startsWith("data:hazard"));
  const langOrder = lang === "ar" ? ["ar", "en"] : ["en", "ar"];

  return (
    <div className="khm-modal-back" role="dialog" aria-modal="true">
      <div className="khm-modal">
        <div className="khm-modal-head">
          <b className="fs-md">✏️ {t(T.title)} {section.id} — {t(section.title)}</b>
          <button type="button" className="khm-btn icon" onClick={onCancel} aria-label={t(T.cancel)}>✕</button>
        </div>

        <RichToolbar lang={lang} />

        <div className="khm-modal-body">
          {approved ? <div className="khm-note warn" style={{ marginBottom: 14 }}><span aria-hidden="true">⚠️</span><span>{t(T.approvedWarn)}</span></div> : null}
          {hasDataFields ? <div className="khm-note info" style={{ marginBottom: 14 }}><span aria-hidden="true">🔒</span><span>{t(T.locked)}</span></div> : null}

          {history.length ? (
            <div className="khm-hist fs-sm">
              <b>🕘 {t(T.history)}</b>
              <ul style={{ margin: "6px 0 0", paddingInlineStart: 20 }}>
                {history.map((h, i) => (
                  <li key={i}>
                    <b>{fmtDate(h.date)}</b> · {h.by} · {h.rev} — {h.reason} <span style={{ color: "#8a99ad" }}>({h.changes?.length || 0})</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {fields.length > 12 ? (
            <input className="khm-search" style={{ marginBottom: 14 }} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t(T.filter)} />
          ) : null}

          {!fields.length ? <p className="khm-p" style={{ color: "#8a99ad" }}>{t(T.nothingEditable)}</p> : null}

          {groups.map((g) => (
            <div key={g.k} className="khm-ce-group">
              {g.title ? <h4 className="fs-sm">{t(g.title)}</h4> : null}
              {g.items.map((f) => {
                const overridden = !!register.content?.[f.key];
                const changed = isChanged(f.key);
                return (
                  <div key={f.key} className={`khm-ce-field ${changed ? "changed" : ""} ${overridden ? "overridden" : ""}`}>
                    <div className="khm-ce-head fs-xs">
                      <span>{t(f.label)}</span>
                      {overridden ? <span className="khm-chip oprp fs-xxs">✎ {t(T.edited)}</span> : null}
                      {changed ? <span className="khm-chip info fs-xxs">● {t(T.changed)}</span> : null}
                      <span className="sp" />
                      {overridden && !restored[f.key] ? (
                        <button type="button" className="khm-link fs-xs" onClick={() => restore(f)}>↺ {t(T.restore)}</button>
                      ) : null}
                    </div>
                    <div className="khm-ce-langs">
                      {langOrder.map((lk) => (
                        <div key={lk} className="khm-ce-lang">
                          <span className="fs-xxs">{lk === "en" ? t(T.english) : t(T.arabic)}</span>
                          <RichEditor
                            value={values[f.key][lk]}
                            resetKey={`${f.key}:${resetKeys[f.key] || 0}`}
                            dir={lk === "ar" ? "rtl" : "ltr"}
                            onChange={(html) => setVal(f.key, lk, html)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

          {/* Added paragraphs */}
          <div className="khm-ce-group">
            <h4 className="fs-sm">➕ {t(T.added)}</h4>
            {extra.map((x, i) => (
              <div key={extraIds[i]} className="khm-ce-field changed">
                <div className="khm-ce-head fs-xs">
                  <span>¶ {i + 1}</span>
                  <span className="sp" />
                  <button
                    type="button"
                    className="khm-row-del fs-xs"
                    onClick={() => {
                      setExtra((a) => a.filter((_, j) => j !== i));
                      setExtraIds((a) => a.filter((_, j) => j !== i));
                    }}
                  >
                    {t(T.remove)}
                  </button>
                </div>
                <div className="khm-ce-langs">
                  {langOrder.map((lk) => (
                    <div key={lk} className="khm-ce-lang">
                      <span className="fs-xxs">{lk === "en" ? t(T.english) : t(T.arabic)}</span>
                      <RichEditor
                        value={x[lk]}
                        resetKey={`extra:${extraIds[i]}`}
                        dir={lk === "ar" ? "rtl" : "ltr"}
                        onChange={(html) => setExtra((a) => a.map((y, j) => (j === i ? { ...y, [lk]: html } : y)))}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <button
              type="button"
              className="khm-btn soft"
              onClick={() => {
                setExtra((a) => [...a, { en: "", ar: "", html: true }]);
                setExtraIds((a) => [...a, Date.now()]);
              }}
            >
              {t(T.addPara)}
            </button>
          </div>

          <div className="khm-field" style={{ marginTop: 10 }}>
            <label className="fs-sm">{t(T.reason)}</label>
            <textarea className="khm-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t(T.reasonPh)} />
          </div>
        </div>

        <div className="khm-modal-foot">
          <span className="fs-sm" style={{ color: error ? "#be3455" : "#475569", fontWeight: 800 }}>
            {error || (changeCount ? `${changeCount} ${t(T.nChanges)}` : t(T.noChanges))}
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="khm-btn" onClick={onCancel} disabled={saving}>{t(T.cancel)}</button>
            <button type="button" className="khm-btn primary" onClick={submit} disabled={saving}>
              {saving ? t(T.saving) : `💾 ${t(T.save)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
