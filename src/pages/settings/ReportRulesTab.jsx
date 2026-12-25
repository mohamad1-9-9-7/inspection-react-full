// src/pages/settings/ReportRulesTab.jsx
//
// 📋 Report rules — per report, what must be filled before it saves:
//   • required line fields (every line),
//   • required when a check is NC (e.g. any NC tick → Remarks),
//   • hidden columns, the default supplier, the photo minimum per remark.
// Rules live on the server (report_rules_config) and are enforced there too.
// Admin only. Every change is recorded in the audit trail.

import React, { useEffect, useMemo, useState } from "react";
import {
  RULE_HIDEABLE,
  RULE_LINE_FIELDS,
  RULE_PHOTO_OPTIONS,
  RULE_REPORTS,
  RULE_TICK_FIELDS,
  fetchReportRules,
  saveReportRules,
} from "../monitor/branches/_shared/reportRules";
import { getCurrentUser } from "../../utils/perms";
import { useSettingsLang } from "./_shared/settingsI18n";
import { Button, PageHeader, StatusMessage, ui } from "./_shared/SettingsUIKit";

const EMPTY_RULE = () => ({
  lineRequired: [],
  lineRequiredWhen: [],
  hiddenCols: [],
  defaults: { supplier: "" },
  minRemarkPhotos: 0,
});

const toggle = (list, key) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

function Checks({ items, value, onChange, labelOf }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {items.map((k) => (
        <label key={k} style={chip(value.includes(k))}>
          <input type="checkbox" checked={value.includes(k)} onChange={() => onChange(toggle(value, k))} style={{ marginInlineEnd: 6 }} />
          {labelOf(k)}
        </label>
      ))}
    </div>
  );
}

const chip = (on) => ({
  display: "inline-flex", alignItems: "center", padding: "6px 10px", borderRadius: 999,
  border: `1px solid ${on ? "#0f766e" : "#cbd5e1"}`, background: on ? "#ecfdf5" : "#fff",
  color: on ? "#0f766e" : "#334155", fontWeight: 700, fontSize: 13, cursor: "pointer",
});

const section = {
  ...ui.card, padding: 16, marginBottom: 14,
};
const sectionTitle = { fontWeight: 900, fontSize: 14, marginBottom: 10, color: "#0f172a" };
const hint = { color: "#64748b", fontSize: 12.5, marginBottom: 10 };

export default function ReportRulesTab() {
  const { dir, lang } = useSettingsLang();
  const isAr = lang === "ar";
  const L = (en, ar) => (isAr ? ar : en);
  const labelOf = (key) => RULE_LINE_FIELDS.find((f) => f.key === key)?.label || key;

  const [rules, setRules] = useState({});       // the saved set, as read
  const [draft, setDraft] = useState({});       // what the admin is editing
  const [type, setType] = useState(RULE_REPORTS[0].type);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let alive = true;
    fetchReportRules().then((r) => {
      if (!alive) return;
      setRules(r || {});
      setDraft(r || {});
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  const rule = useMemo(() => ({ ...EMPTY_RULE(), ...(draft[type] || {}), defaults: { ...EMPTY_RULE().defaults, ...(draft[type]?.defaults || {}) } }), [draft, type]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(rules);

  const patch = (p) => setDraft((d) => ({ ...d, [type]: { ...rule, ...p } }));
  const addWhen = () => patch({ lineRequiredWhen: [...rule.lineRequiredWhen, { fields: [], values: ["NC"], require: [] }] });
  const patchWhen = (i, p) => patch({
    lineRequiredWhen: rule.lineRequiredWhen.map((c, j) => (j === i ? { ...c, ...p } : c)),
  });
  const removeWhen = (i) => patch({ lineRequiredWhen: rule.lineRequiredWhen.filter((_, j) => j !== i) });

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      // Keep only what is set; the server cleans the rest again.
      const clean = {};
      for (const [k, r] of Object.entries(draft)) {
        const x = { ...EMPTY_RULE(), ...r };
        const empty = !x.lineRequired.length && !x.lineRequiredWhen.length && !x.hiddenCols.length
          && !x.defaults?.supplier && !x.minRemarkPhotos;
        if (!empty) clean[k] = x;
      }
      const saved = await saveReportRules(clean, getCurrentUser()?.username || getCurrentUser()?.name || "");
      setRules(saved || clean);
      setDraft(saved || clean);
      setMessage({ kind: "ok", text: L("Saved. The forms use the new rules now.", "تم الحفظ. الشاشات تستخدم القواعد الجديدة الآن.") });
    } catch (e) {
      setMessage({ kind: "err", text: L("Not saved: ", "ما انحفظ: ") + (e?.message || e) });
    } finally {
      setSaving(false);
    }
  }

  const current = RULE_REPORTS.find((r) => r.type === type);

  return (
    <div dir={dir} style={ui.page}>
      <PageHeader
        title={L("Report rules", "قواعد التقارير")}
        subtitle={L(
          "Choose what must be filled in each report before it saves. Changes apply to every new save.",
          "حدّد شو لازم ينملى بكل تقرير قبل ما ينحفظ. التغييرات تنطبق على كل حفظ جديد."
        )}
      />
      <StatusMessage message={message} />

      {loading ? (
        <div style={{ color: "#64748b" }}>{L("Loading…", "عم نحمّل…")}</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(200px, 260px) 1fr", gap: 16, alignItems: "start" }}>
          <div style={{ ...section, padding: 8 }}>
            {RULE_REPORTS.map((r) => {
              const on = r.type === type;
              const has = !!draft[r.type];
              return (
                <button key={r.type} type="button" onClick={() => setType(r.type)}
                  style={{
                    display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center",
                    padding: "10px 12px", marginBottom: 4, borderRadius: 10, cursor: "pointer",
                    border: "1px solid " + (on ? "#0f766e" : "transparent"),
                    background: on ? "#ecfdf5" : "transparent", color: "#0f172a", fontWeight: on ? 900 : 700,
                    textAlign: dir === "rtl" ? "right" : "left",
                  }}>
                  <span>{isAr ? r.labelAr : r.label}</span>
                  {has && <span style={{ color: "#0f766e", fontSize: 12 }}>●</span>}
                </button>
              );
            })}
          </div>

          <div>
            <div style={section}>
              <div style={sectionTitle}>{L("Required on every line", "مطلوب في كل سطر")}</div>
              <div style={hint}>{L("A line that has any value must fill these.", "السطر اللي فيه أي قيمة لازم يملّي هدول.")}</div>
              <Checks items={RULE_LINE_FIELDS.map((f) => f.key)} value={rule.lineRequired}
                onChange={(v) => patch({ lineRequired: v })} labelOf={labelOf} />
            </div>

            <div style={section}>
              <div style={sectionTitle}>{L("Required when a check is NC", "مطلوب إذا فحص فيه NC")}</div>
              <div style={hint}>{L(
                "Example: if Vehicle clean or Handler hygiene is NC, Remarks must be filled on that line.",
                "مثال: إذا Vehicle clean أو Handler hygiene صار NC، لازم Remarks يتملى على هالسطر."
              )}</div>
              {rule.lineRequiredWhen.map((c, i) => (
                <div key={i} style={{ border: "1px dashed #cbd5e1", borderRadius: 12, padding: 12, marginBottom: 10 }}>
                  <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>{L("When any of", "إذا أي وحدة من")}</div>
                  <Checks items={RULE_TICK_FIELDS} value={c.fields}
                    onChange={(v) => patchWhen(i, { fields: v })} labelOf={labelOf} />
                  <div style={{ fontWeight: 800, fontSize: 13, margin: "10px 0 6px" }}>{L("is NC, then these must be filled", "صارت NC، لازم يتملّوا هدول")}</div>
                  <Checks items={RULE_LINE_FIELDS.map((f) => f.key)} value={c.require}
                    onChange={(v) => patchWhen(i, { require: v })} labelOf={labelOf} />
                  <div style={{ marginTop: 10 }}>
                    <Button tone="danger" onClick={() => removeWhen(i)}>{L("Remove rule", "حذف القاعدة")}</Button>
                  </div>
                </div>
              ))}
              <Button onClick={addWhen}>＋ {L("Add a rule", "إضافة قاعدة")}</Button>
            </div>

            <div style={section}>
              <div style={sectionTitle}>{L("Hidden columns", "أعمدة مخفية")}</div>
              <Checks items={RULE_HIDEABLE} value={rule.hiddenCols}
                onChange={(v) => patch({ hiddenCols: v })} labelOf={labelOf} />
            </div>

            <div style={section}>
              <div style={sectionTitle}>{L("Defaults and photos", "القيم الافتراضية والصور")}</div>
              <div style={{ display: "grid", gap: 12, gridTemplateColumns: "1fr 1fr" }}>
                <label style={{ fontWeight: 700, fontSize: 13 }}>
                  {L("Default supplier for a new delivery", "المورد الافتراضي للتوريدة الجديدة")}
                  <input value={rule.defaults.supplier} maxLength={200}
                    onChange={(e) => patch({ defaults: { ...rule.defaults, supplier: e.target.value } })}
                    style={{ display: "block", width: "100%", marginTop: 6, padding: "9px 10px", borderRadius: 10, border: "1px solid #cbd5e1" }} />
                </label>
                <label style={{ fontWeight: 700, fontSize: 13 }}>
                  {L("Photos per remark line", "عدد صور كل سطر فيه ملاحظة")}
                  <select value={rule.minRemarkPhotos} onChange={(e) => patch({ minRemarkPhotos: Number(e.target.value) })}
                    style={{ display: "block", width: "100%", marginTop: 6, padding: "9px 10px", borderRadius: 10, border: "1px solid #cbd5e1" }}>
                    {RULE_PHOTO_OPTIONS.map((n) => (
                      <option key={n} value={n}>{n === 0 ? L("Default (2)", "الافتراضي (2)") : n}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <Button tone="primary" disabled={!dirty || saving} onClick={save}>
                {saving ? L("Saving…", "عم نحفظ…") : L("Save rules", "حفظ القواعد")}
              </Button>
              <Button disabled={!dirty || saving} onClick={() => setDraft(rules)}>{L("Discard changes", "تجاهل التغييرات")}</Button>
              <span style={{ color: "#64748b", fontSize: 12.5 }}>
                {current && (isAr ? current.labelAr : current.label)}
                {dirty ? " · " + L("unsaved changes", "تغييرات غير محفوظة") : ""}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
