// src/pages/calendar/VisitForm.jsx
// The form that saves a visit: a new visit, the confirmation of a proposal, or an edit.
// Nothing is written until Save is pressed; the page does the writing.
import React, { useState } from "react";
import { VISIT_TYPES, checklistRoute } from "./engine/geo";

const REMIND_OPTIONS = [0, 15, 30, 60, 120, 1440];

export default function VisitForm({ mode, initial, branches, inspectors, t, lang, branchText, busy, error, onSave, onClose }) {
  const [v, setV] = useState(() => ({ ...initial }));
  const set = (key) => (e) => setV((cur) => ({ ...cur, [key]: e.target.value }));
  const title = mode === "edit" ? t.edit : mode === "confirm" ? t.form.fromProposal : t.form.title;
  const route = checklistRoute(v.visitType, v.branch);
  const checklistName = route.startsWith("/inspection")
    ? t.checklistInspection
    : route
      ? t.checklistHalal
      : t.form.noChecklist;
  const lk = lang === "ar" ? "ar" : "en";
  const remindLabel = (n) => (n === 1440 ? `1 ${t.form.day}` : `${n} ${t.form.minutes}`);

  return (
    <div className="cal2-modal-bg" onClick={onClose}>
      <form
        className="cal2-modal cal2-form"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onSave(v);
        }}
      >
        <h3>{title}</h3>
        <label>
          {t.form.titleLabel}
          <input value={v.title} onChange={set("title")} />
        </label>
        <div className="two">
          <label>
            {t.form.branch}
            <select value={v.branch} onChange={set("branch")} required>
              <option value="">{t.form.pickBranch}</option>
              {branches.map((b) => (
                <option key={b.code} value={b.code}>
                  {branchText(b.code)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.form.inspector}
            <input list="cal2-inspectors" value={v.inspector} onChange={set("inspector")} />
            <datalist id="cal2-inspectors">
              {inspectors.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
        </div>
        <div className="two">
          <label>
            {t.form.date}
            <input type="date" value={v.date} onChange={set("date")} required />
          </label>
          <label>
            {t.form.time}
            <input type="time" value={v.time} onChange={set("time")} />
          </label>
        </div>
        <div className="two">
          <label>
            {t.form.remind}
            <select value={v.remindMinutes} onChange={set("remindMinutes")}>
              {REMIND_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {remindLabel(n)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.form.visitType}
            <select value={v.visitType} onChange={set("visitType")}>
              {VISIT_TYPES.map((vt) => (
                <option key={vt.id} value={vt.id}>
                  {vt[lk]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          {t.form.notes}
          <textarea rows={3} value={v.notes} onChange={set("notes")} />
        </label>
        <p className="cal2-hint">
          {t.form.checklist}: {checklistName}
        </p>
        {error ? (
          <div className="cal2-err" role="alert">
            {error}
          </div>
        ) : null}
        <div className="cal2-row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="cal2-btn" onClick={onClose}>
            {t.form.cancel}
          </button>
          <button type="submit" className="cal2-btn cal2-btn-primary" disabled={busy}>
            {t.form.save}
          </button>
        </div>
      </form>
    </div>
  );
}
