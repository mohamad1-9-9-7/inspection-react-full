// src/pages/settings/ReportRulesTab.jsx
//
// 📋 Report rules — per Daily Monitor report:
//   • form number and revision (printed on the sheet),
//   • for line-based forms (receiving logs): required line fields, required when
//     a check is NC, hidden columns, default supplier, photo minimum.
// Rules live on the server (report_rules_config) and are enforced there too.
// Admin only. Every change is recorded in the audit trail.
//
// The list comes from the report catalog (daily card). Config records are left out.
// A report marked "not connected" keeps its own number on the page until its
// page is wired to the rules (see WIRED_TYPES in reportRules.js).

import React, { useEffect, useMemo, useState } from "react";
import {
  RULE_HIDEABLE,
  RULE_LINE_FIELDS,
  RULE_PHOTO_OPTIONS,
  RULE_REPORTS,
  RULE_TICK_FIELDS,
  WIRED_TYPES,
  fetchReportRules,
  saveReportRules,
} from "../monitor/branches/_shared/reportRules";
import { BRANCHES } from "./reportTypeCatalog";
import { getCurrentUser } from "../../utils/perms";
import { useSettingsLang } from "./_shared/settingsI18n";
import { Button, PageHeader, StatusMessage, ui } from "./_shared/SettingsUIKit";

/* Config and stock records on the daily card — not printed reports. */
const NOT_A_REPORT = /_config$|^barcode_map$|^cold_rooms_(stock|moves)$/;

const DAILY_REPORTS = BRANCHES
  .filter((b) => b.card === "daily")
  .flatMap((b) => b.types
    .filter(([slug]) => !NOT_A_REPORT.test(slug))
    .map(([slug, label, group]) => ({
      type: slug,
      label,
      branchId: b.id,
      branchLabel: b.label,
      group: group || "",
    })));

const LINE_TYPES = new Set(RULE_REPORTS.map((r) => r.type));
const WIRED = new Set(WIRED_TYPES);

const EMPTY_RULE = () => ({
  lineRequired: [],
  lineRequiredWhen: [],
  hiddenCols: [],
  defaults: { supplier: "" },
  minRemarkPhotos: 0,
  identity: { formRef: "", revision: "" },
});

const toggle = (list, key) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

const chip = (on) => ({
  display: "inline-flex", alignItems: "center", padding: "6px 10px", borderRadius: 999,
  border: `1px solid ${on ? "#0f766e" : "#cbd5e1"}`, background: on ? "#ecfdf5" : "#fff",
  color: on ? "#0f766e" : "#334155", fontWeight: 700, fontSize: 13, cursor: "pointer",
});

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

const section = { ...ui.card, padding: 16, marginBottom: 14 };
const sectionTitle = { fontWeight: 900, fontSize: 14, marginBottom: 10, color: "#0f172a" };
const hint = { color: "#64748b", fontSize: 12.5, marginBottom: 10 };
const input = { display: "block", width: "100%", marginTop: 6, padding: "9px 10px", borderRadius: 10, border: "1px solid #cbd5e1", boxSizing: "border-box" };

export default function ReportRulesTab() {
  const { dir, lang } = useSettingsLang();
  const isAr = lang === "ar";
  const L = (en, ar) => (isAr ? ar : en);
  const labelOf = (key) => RULE_LINE_FIELDS.find((f) => f.key === key)?.label || key;

  const [rules, setRules] = useState({});
  const [draft, setDraft] = useState({});
  const [type, setType] = useState(DAILY_REPORTS[0]?.type || "");
  const [query, setQuery] = useState("");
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

  const picked = DAILY_REPORTS.find((r) => r.type === type);
  const isLine = LINE_TYPES.has(type);
  const base = EMPTY_RULE();
  const rule = {
    ...base,
    ...(draft[type] || {}),
    defaults: { ...base.defaults, ...(draft[type]?.defaults || {}) },
    identity: { ...base.identity, ...(draft[type]?.identity || {}) },
  };
  const dirty = JSON.stringify(draft) !== JSON.stringify(rules);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? DAILY_REPORTS.filter((r) => r.label.toLowerCase().includes(q) || r.branchLabel.toLowerCase().includes(q) || r.type.includes(q))
      : DAILY_REPORTS;
    return list;
  }, [query]);

  const patch = (p) => setDraft((d) => ({ ...d, [type]: { ...rule, ...p } }));
  const patchIdentity = (p) => patch({ identity: { ...rule.identity, ...p } });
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
        const x = { ...base, ...r, identity: { ...base.identity, ...(r?.identity || {}) } };
        const empty = !x.lineRequired.length && !x.lineRequiredWhen.length && !x.hiddenCols.length
          && !x.defaults?.supplier && !x.minRemarkPhotos && !x.identity.formRef && !x.identity.revision;
        if (!empty) clean[k] = x;
      }
      const saved = await saveReportRules(clean, getCurrentUser()?.username || getCurrentUser()?.name || "");
      setRules(saved || clean);
      setDraft(saved || clean);
      setMessage({ kind: "ok", text: L("Saved.", "تم الحفظ.") });
    } catch (e) {
      setMessage({ kind: "err", text: L("Not saved: ", "ما انحفظ: ") + (e?.message || e) });
    } finally {
      setSaving(false);
    }
  }

  // group the visible list by branch, keeping catalog order
  const groups = [];
  visible.forEach((r) => {
    const g = groups.find((x) => x.branchId === r.branchId);
    if (g) g.items.push(r);
    else groups.push({ branchId: r.branchId, branchLabel: r.branchLabel, items: [r] });
  });

  return (
    <div dir={dir} style={ui.page}>
      <PageHeader
        title={L("Report rules", "قواعد التقارير")}
        subtitle={L(
          "Form number, revision and required fields for each Daily Monitor report.",
          "رقم النموذج والمراجعة والحقول الإلزامية لكل تقرير في المراقبة اليومية."
        )}
      />
      <StatusMessage message={message} />

      {loading ? (
        <div style={{ color: "#64748b" }}>{L("Loading…", "عم نحمّل…")}</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 280px) 1fr", gap: 16, alignItems: "start" }}>
          <div style={{ ...section, padding: 10, maxHeight: "75vh", overflowY: "auto" }}>
            <input value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={L("Search a report or branch…", "ابحث عن تقرير أو فرع…")}
              style={{ ...input, marginTop: 0, marginBottom: 8 }} />
            {groups.map((g) => (
              <div key={g.branchId} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 11.5, fontWeight: 900, color: "#64748b", padding: "6px 6px 2px", textTransform: "uppercase" }}>{g.branchLabel}</div>
                {g.items.map((r) => {
                  const on = r.type === type;
                  const hasRule = !!draft[r.type];
                  return (
                    <button key={r.type} type="button" onClick={() => setType(r.type)}
                      style={{
                        display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", gap: 6,
                        padding: "8px 10px", marginBottom: 2, borderRadius: 10, cursor: "pointer",
                        border: "1px solid " + (on ? "#0f766e" : "transparent"),
                        background: on ? "#ecfdf5" : "transparent", color: "#0f172a", fontWeight: on ? 900 : 700,
                        fontSize: 13, textAlign: dir === "rtl" ? "right" : "left",
                      }}>
                      <span>{r.label}</span>
                      <span style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                        {LINE_TYPES.has(r.type) && <span title={L("Line rules", "قواعد الأسطر")} style={{ fontSize: 11, color: "#7c3aed" }}>▤</span>}
                        {hasRule && <span title={L("Has rules", "فيه قواعد")} style={{ fontSize: 11, color: "#0f766e" }}>●</span>}
                        {WIRED.has(r.type) && <span title={L("Connected", "مربوط")} style={{ fontSize: 11, color: "#15803d" }}>✓</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
            {!groups.length && <div style={{ color: "#64748b", padding: 8 }}>{L("No report matches.", "ما في تقرير مطابق.")}</div>}
          </div>

          {picked && (
            <div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontWeight: 900, fontSize: 18 }}>{picked.label}</div>
                <div style={{ color: "#64748b", fontSize: 12.5 }}>
                  {picked.branchLabel}{picked.group ? " · " + picked.group : ""} · <code>{picked.type}</code>
                </div>
                <div style={{ marginTop: 6, fontSize: 12.5, fontWeight: 700, color: WIRED.has(type) ? "#15803d" : "#b45309" }}>
                  {WIRED.has(type)
                    ? L("Connected: the sheet uses these settings.", "مربوط: الورقة تستخدم هالإعدادات.")
                    : L("Not connected yet: the page keeps its own form number until it is wired.", "غير مربوط بعد: الصفحة تحتفظ برقمها لحد ما ينربط.")}
                </div>
              </div>

              <div style={section}>
                <div style={sectionTitle}>{L("Form number and revision", "رقم النموذج والمراجعة")}</div>
                <div style={{ display: "grid", gap: 12, gridTemplateColumns: "2fr 1fr" }}>
                  <label style={{ fontWeight: 700, fontSize: 13 }}>
                    {L("Form ref.", "رقم النموذج")}
                    <input value={rule.identity.formRef} maxLength={80}
                      onChange={(e) => patchIdentity({ formRef: e.target.value })}
                      placeholder="FS-QM/REC/CAL" style={input} />
                  </label>
                  <label style={{ fontWeight: 700, fontSize: 13 }}>
                    {L("Revision", "المراجعة")}
                    <input value={rule.identity.revision} maxLength={16}
                      onChange={(e) => patchIdentity({ revision: e.target.value })}
                      placeholder="0" style={input} />
                  </label>
                </div>
                <div style={{ ...hint, marginTop: 10, marginBottom: 0 }}>
                  {L("Empty = the form keeps its own number.", "فاضي = النموذج يحتفظ برقمه.")}
                </div>
              </div>

              {isLine ? (
                <>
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
                          onChange={(e) => patch({ defaults: { ...rule.defaults, supplier: e.target.value } })} style={input} />
                      </label>
                      <label style={{ fontWeight: 700, fontSize: 13 }}>
                        {L("Photos per remark line", "عدد صور كل سطر فيه ملاحظة")}
                        <select value={rule.minRemarkPhotos} onChange={(e) => patch({ minRemarkPhotos: Number(e.target.value) })} style={input}>
                          {RULE_PHOTO_OPTIONS.map((n) => (
                            <option key={n} value={n}>{n === 0 ? L("Default (2)", "الافتراضي (2)") : n}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                </>
              ) : (
                <div style={{ ...section, color: "#64748b", fontSize: 13 }}>
                  {L(
                    "Required fields for this report are added with its page (line rules apply to line-based sheets such as the receiving logs).",
                    "الحقول الإلزامية لهذا التقرير تنضاف مع صفحته (قواعد الأسطر تنطبق على الأوراق اللي فيها أسطر مثل سجلات الاستلام)."
                  )}
                </div>
              )}

              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <Button tone="primary" disabled={!dirty || saving} onClick={save}>
                  {saving ? L("Saving…", "عم نحفظ…") : L("Save", "حفظ")}
                </Button>
                <Button disabled={!dirty || saving} onClick={() => setDraft(rules)}>{L("Discard changes", "تجاهل التغييرات")}</Button>
                {dirty && <span style={{ color: "#b45309", fontSize: 12.5, fontWeight: 700 }}>{L("unsaved changes", "تغييرات غير محفوظة")}</span>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
