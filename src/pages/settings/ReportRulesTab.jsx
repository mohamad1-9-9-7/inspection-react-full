// src/pages/settings/ReportRulesTab.jsx
//
// 📋 Report rules — every report in the catalog, two tabs:
//   • Reports: the English / Arabic name, the form identity printed on the sheet
//     (form number, revision, issue date, issued by), the header fields that must be
//     filled, and — for line-based forms (receiving logs) — the line rules.
//   • Reference numbers: the brand mark and the prefix of every reference (RET, NCR…).
//     A change applies to the numbers from now on; the counters keep running.
// Rules live on the server (report_rules_config, report_refs_config) and are enforced
// there. Admin only. Every change is recorded in the audit trail.
//
// A report marked "not connected" keeps its own printed header until its page is
// wired to the rules (WIRED_TYPES in _shared/reportRules.js).

import React, { useEffect, useMemo, useState } from "react";
import {
  RULE_HEADER_FIELDS,
  RULE_HIDEABLE,
  RULE_LINE_FIELDS,
  RULE_PHOTO_OPTIONS,
  RULE_REPORTS,
  RULE_TICK_FIELDS,
  WIRED_TYPES,
  fetchReportRefs,
  fetchReportRules,
  saveReportRefs,
  saveReportRules,
} from "../monitor/branches/_shared/reportRules";
import { ALL_BRANCHES, CARDS, describeReportType } from "./reportTypeCatalog";
import { getCurrentUser } from "../../utils/perms";
import { useSettingsLang } from "./_shared/settingsI18n";
import { Button, PageHeader, StatusMessage, ui } from "./_shared/SettingsUIKit";

/* Config and stock records — not printed reports. */
const NOT_A_REPORT = /_config$|^barcode_map$|^cold_rooms_(stock|moves)$|^cold_rooms_/;

const REPORTS = ALL_BRANCHES.flatMap((b) => b.types
  .filter(([slug]) => !NOT_A_REPORT.test(slug))
  .map(([slug, label, group]) => ({
    type: slug,
    label,
    branchId: b.id,
    branchLabel: b.label,
    cardId: b.card,
    group: group || "",
  })));

const cardOrder = (id) => {
  const i = CARDS.findIndex((c) => c.id === id);
  return i < 0 ? 999 : CARDS[i].order ?? i;
};
const cardLabelOf = (id) => CARDS.find((c) => c.id === id)?.label || id;

const LINE_TYPES = new Set(RULE_REPORTS.map((r) => r.type));
const WIRED = new Set(WIRED_TYPES);
const MARK_RE = /^[A-Z0-9]{0,12}$/;
const PREFIX_RE = /^[A-Z0-9][A-Z0-9-]{0,23}$/;

const EMPTY_RULE = () => ({
  names: { en: "", ar: "" },
  identity: { formRef: "", revision: "", issueDate: "", issuedBy: "" },
  requiredFields: [],
  lineRequired: [],
  lineRequiredWhen: [],
  hiddenCols: [],
  defaults: { supplier: "" },
  minRemarkPhotos: 0,
});

/* A rule with every part present, so the editor can read any field. */
function normRule(r) {
  const base = EMPTY_RULE();
  return {
    ...base,
    ...(r || {}),
    names: { ...base.names, ...(r?.names || {}) },
    identity: { ...base.identity, ...(r?.identity || {}) },
    defaults: { ...base.defaults, ...(r?.defaults || {}) },
  };
}

const isEmptyRule = (x) => !x.names.en && !x.names.ar
  && !x.identity.formRef && !x.identity.revision && !x.identity.issueDate && !x.identity.issuedBy
  && !x.requiredFields.length && !x.lineRequired.length && !x.lineRequiredWhen.length
  && !x.hiddenCols.length && !x.defaults.supplier && !x.minRemarkPhotos;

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
const label = { fontWeight: 700, fontSize: 13 };
const grid2 = { display: "grid", gap: 12, gridTemplateColumns: "1fr 1fr" };
const grid3 = { display: "grid", gap: 12, gridTemplateColumns: "2fr 1fr 1fr" };
const tab = (on) => ({
  padding: "8px 14px", borderRadius: 10, cursor: "pointer", fontWeight: 800, fontSize: 13.5,
  border: `1px solid ${on ? "#0f766e" : "#cbd5e1"}`, background: on ? "#0f766e" : "#fff", color: on ? "#fff" : "#334155",
});

export default function ReportRulesTab() {
  const { dir, lang } = useSettingsLang();
  const isAr = lang === "ar";
  const L = (en, ar) => (isAr ? ar : en);
  const labelOf = (key) => RULE_LINE_FIELDS.find((f) => f.key === key)?.label
    || RULE_HEADER_FIELDS.find((f) => f.key === key)?.label || key;

  const [view, setView] = useState("reports");
  const [rules, setRules] = useState({});
  const [draft, setDraft] = useState({});
  const [type, setType] = useState(REPORTS[0]?.type || "");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const [refs, setRefs] = useState(null);      // server: { mark, prefixes, types, primary }
  const [markInput, setMarkInput] = useState("");
  const [markDefault, setMarkDefault] = useState(true);
  const [prefixDraft, setPrefixDraft] = useState({});
  const [refsSaving, setRefsSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchReportRules().then((r) => {
      if (!alive) return;
      if (r) {
        setRules(r);
        setDraft(r);
      } else {
        setMessage({ kind: "err", text: L("The saved report rules could not be read. Reload the page before changing them.", "تعذّرت قراءة قواعد التقارير المحفوظة. حدّث الصفحة قبل ما تغيّر شي.") });
      }
      setLoading(false);
    });
    fetchReportRefs().then((j) => {
      if (!alive) return;
      setRefs(j);
      setMarkDefault(j.mark === undefined);
      setMarkInput(j.mark || "");
      setPrefixDraft(j.prefixes || {});
    }).catch((e) => {
      if (alive) setMessage({ kind: "err", text: L("Reference numbers could not be read: ", "تعذّر قراءة أرقام المراجع: ") + (e?.message || e) });
    });
    return () => { alive = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const picked = REPORTS.find((r) => r.type === type);
  const isLine = LINE_TYPES.has(type);
  const rule = normRule(draft[type]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(rules);
  const pickedName = rules[type]?.names?.en || picked?.label || describeReportType(type).label;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? REPORTS.filter((r) => r.label.toLowerCase().includes(q) || r.branchLabel.toLowerCase().includes(q) || r.type.toLowerCase().includes(q))
      : REPORTS;
    return list;
  }, [query]);

  // card → branch → reports, in catalog order
  const groups = useMemo(() => {
    const out = [];
    visible.forEach((r) => {
      let card = out.find((c) => c.cardId === r.cardId);
      if (!card) { card = { cardId: r.cardId, label: cardLabelOf(r.cardId), order: cardOrder(r.cardId), branches: [] }; out.push(card); }
      let br = card.branches.find((b) => b.branchId === r.branchId);
      if (!br) { br = { branchId: r.branchId, branchLabel: r.branchLabel, items: [] }; card.branches.push(br); }
      br.items.push(r);
    });
    return out.sort((a, b) => a.order - b.order);
  }, [visible]);

  const patch = (p) => setDraft((d) => ({ ...d, [type]: { ...rule, ...p } }));
  const patchIdentity = (p) => patch({ identity: { ...rule.identity, ...p } });
  const patchNames = (p) => patch({ names: { ...rule.names, ...p } });
  const addWhen = () => patch({ lineRequiredWhen: [...rule.lineRequiredWhen, { fields: [], values: ["NC"], require: [] }] });
  const patchWhen = (i, p) => patch({
    lineRequiredWhen: rule.lineRequiredWhen.map((c, j) => (j === i ? { ...c, ...p } : c)),
  });
  const removeWhen = (i) => patch({ lineRequiredWhen: rule.lineRequiredWhen.filter((_, j) => j !== i) });

  async function saveRules() {
    setSaving(true);
    setMessage(null);
    try {
      // The save replaces every rule of the company. Start from the rules the server
      // holds now (this tab may be older than another admin's last save, or may never
      // have read them) and lay over only the reports edited here.
      const fresh = await fetchReportRules();
      if (!fresh) throw new Error(L("the saved rules could not be read", "تعذّرت قراءة القواعد المحفوظة"));
      const next = { ...fresh };
      for (const t of new Set([...Object.keys(draft), ...Object.keys(rules)])) {
        if (JSON.stringify(normRule(draft[t])) === JSON.stringify(normRule(rules[t]))) continue;
        const x = normRule(draft[t]);
        if (isEmptyRule(x)) delete next[t];
        else next[t] = x;
      }
      const saved = await saveReportRules(next, getCurrentUser()?.username || getCurrentUser()?.name || "");
      setRules(saved || next);
      setDraft(saved || next);
      setMessage({ kind: "ok", text: L("Saved.", "تم الحفظ.") });
    } catch (e) {
      setMessage({ kind: "err", text: L("Not saved: ", "ما انحفظ: ") + (e?.message || e) });
    } finally {
      setSaving(false);
    }
  }

  const markValid = MARK_RE.test(markInput.trim().toUpperCase());
  const prefixBad = Object.entries(prefixDraft).filter(([, p]) => p && !PREFIX_RE.test(String(p).trim().toUpperCase()));
  const refsDirty = !!refs && (
    (markDefault ? undefined : markInput.trim().toUpperCase()) !== refs.mark
    || JSON.stringify(cleanPrefixes(prefixDraft)) !== JSON.stringify(refs.prefixes || {})
  );

  function cleanPrefixes(p) {
    const out = {};
    for (const [k, v] of Object.entries(p || {})) {
      const x = String(v || "").trim().toUpperCase();
      if (x) out[k] = x;
    }
    return out;
  }

  async function saveRefs() {
    setRefsSaving(true);
    setMessage(null);
    try {
      const mark = markDefault ? undefined : markInput.trim().toUpperCase();
      await saveReportRefs({ mark, prefixes: cleanPrefixes(prefixDraft) }, getCurrentUser()?.username || getCurrentUser()?.name || "");
      const fresh = await fetchReportRefs();
      setRefs(fresh);
      setMarkDefault(fresh.mark === undefined);
      setMarkInput(fresh.mark || "");
      setPrefixDraft(fresh.prefixes || {});
      setMessage({ kind: "ok", text: L("Saved. New references use these settings; the numbers already given stay.", "تم الحفظ. المراجع الجديدة تستخدم هذه الإعدادات؛ الأرقام اللي انعطت تبقى.") });
    } catch (e) {
      setMessage({ kind: "err", text: L("Not saved: ", "ما انحفظ: ") + (e?.message || e) });
    } finally {
      setRefsSaving(false);
    }
  }

  return (
    <div dir={dir} style={ui.page}>
      <PageHeader
        title={L("Report rules", "قواعد التقارير")}
        subtitle={L(
          "Names, form numbers, required fields and reference numbers for every report.",
          "الأسماء وأرقام النماذج والحقول الإلزامية وأرقام المراجع لكل تقرير."
        )}
      />
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
        <button type="button" style={tab(view === "reports")} onClick={() => setView("reports")}>{L("Reports", "التقارير")}</button>
        <button type="button" style={tab(view === "refs")} onClick={() => setView("refs")}>{L("Reference numbers", "أرقام المراجع")}</button>
      </div>
      <StatusMessage message={message} />

      {view === "refs" ? (
        <div style={section}>
          {!refs ? (
            <div style={{ color: "#64748b" }}>{L("Loading…", "عم نحمّل…")}</div>
          ) : (
            <>
              <div style={sectionTitle}>{L("Brand mark", "علامة الشركة")}</div>
              <div style={hint}>{L(
                "Led on the reference numbers that carry the mark, for example AM-RET-000087. Empty = no mark.",
                "تتقدّم على أرقام المراجع اللي فيها العلامة، مثل AM-RET-000087. فاضي = بدون علامة."
              )}</div>
              <label style={{ ...label, display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
                <input type="checkbox" checked={markDefault} onChange={(e) => setMarkDefault(e.target.checked)} />
                {L("Use the default mark of this system", "استخدم العلامة الافتراضية للنظام")}
              </label>
              {!markDefault && (
                <label style={{ ...label, display: "block", maxWidth: 320 }}>
                  {L("Mark (A–Z, 0–9, up to 12)", "العلامة (A–Z و 0–9 حتى 12)")}
                  <input value={markInput} maxLength={12} onChange={(e) => setMarkInput(e.target.value.toUpperCase())} style={input} />
                  {!markValid && <span style={{ color: "#b91c1c", fontSize: 12 }}>{L("Only letters and digits.", "أحرف وأرقام فقط.")}</span>}
                </label>
              )}

              <div style={{ ...sectionTitle, marginTop: 18 }}>{L("Prefix of each reference", "بادئة كل مرجع")}</div>
              <div style={hint}>{L(
                "Leave a prefix empty to keep the default. A change applies to the numbers from now on.",
                "اتركها فاضية لتبقى الافتراضية. التغيير ينطبق على الأرقام من الآن."
              )}</div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: dir === "rtl" ? "right" : "left", color: "#64748b", fontSize: 12 }}>
                      <th style={{ padding: 6 }}>{L("Report", "التقرير")}</th>
                      <th style={{ padding: 6 }}>{L("Default", "الافتراضية")}</th>
                      <th style={{ padding: 6 }}>{L("Your prefix", "بادئتك")}</th>
                      <th style={{ padding: 6 }}>{L("Example", "مثال")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(refs.types || []).map((t) => {
                      // the industry mark is used by the primary company only (server: globalLead)
                      const defMark = refs.primary ? (t.mark || "") : "";
                      const mark = markDefault ? defMark : markInput.trim().toUpperCase();
                      const prefix = (prefixDraft[t.type] || "").trim().toUpperCase() || t.prefix;
                      const lead = t.kind === "global" && mark ? `${mark}-${prefix}` : prefix;
                      return (
                        <tr key={t.type} style={{ borderTop: "1px solid #e2e8f0" }}>
                          <td style={{ padding: 6 }}>
                            <div style={{ fontWeight: 700 }}>{describeReportType(t.type).label}</div>
                            <div style={{ color: "#64748b", fontSize: 11.5 }}><code>{t.type}</code></div>
                          </td>
                          <td style={{ padding: 6 }}><code>{t.prefix}</code></td>
                          <td style={{ padding: 6 }}>
                            <input value={prefixDraft[t.type] || ""} maxLength={24} placeholder={t.prefix}
                              onChange={(e) => setPrefixDraft((d) => ({ ...d, [t.type]: e.target.value.toUpperCase() }))}
                              style={{ ...input, marginTop: 0, width: 150 }} />
                          </td>
                          <td style={{ padding: 6, fontFamily: "monospace" }}>{`${lead}-000001`}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {prefixBad.length > 0 && (
                <div style={{ color: "#b91c1c", fontSize: 12.5, marginTop: 8 }}>
                  {L("Use letters, digits and dashes only (start with a letter or digit).", "استخدم أحرف وأرقام وشرطات فقط (وتبدأ بحرف أو رقم).")}
                </div>
              )}
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 14 }}>
                <Button tone="primary" disabled={!refsDirty || refsSaving || !markValid || prefixBad.length > 0} onClick={saveRefs}>
                  {refsSaving ? L("Saving…", "عم نحفظ…") : L("Save", "حفظ")}
                </Button>
                {refsDirty && <span style={{ color: "#b45309", fontSize: 12.5, fontWeight: 700 }}>{L("unsaved changes", "تغييرات غير محفوظة")}</span>}
              </div>
            </>
          )}
        </div>
      ) : loading ? (
        <div style={{ color: "#64748b" }}>{L("Loading…", "عم نحمّل…")}</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(230px, 300px) 1fr", gap: 16, alignItems: "start" }}>
          <div style={{ ...section, padding: 10, maxHeight: "75vh", overflowY: "auto" }}>
            <input value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={L("Search a report or branch…", "ابحث عن تقرير أو فرع…")}
              style={{ ...input, marginTop: 0, marginBottom: 8 }} />
            {groups.map((c) => (
              <div key={c.cardId} style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 900, color: "#0f172a", padding: "6px 6px 2px" }}>{c.label}</div>
                {c.branches.map((b) => (
                  <div key={b.branchId} style={{ marginBottom: 6 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", padding: "4px 6px 2px", textTransform: "uppercase" }}>{b.branchLabel}</div>
                    {b.items.map((r) => {
                      const on = r.type === type;
                      const hasRule = !!draft[r.type];
                      const shown = rules[r.type]?.names?.en || r.label;
                      return (
                        <button key={r.type} type="button" onClick={() => setType(r.type)}
                          style={{
                            display: "flex", width: "100%", justifyContent: "space-between", alignItems: "center", gap: 6,
                            padding: "7px 10px", marginBottom: 2, borderRadius: 10, cursor: "pointer",
                            border: "1px solid " + (on ? "#0f766e" : "transparent"),
                            background: on ? "#ecfdf5" : "transparent", color: "#0f172a", fontWeight: on ? 900 : 700,
                            fontSize: 13, textAlign: dir === "rtl" ? "right" : "left",
                          }}>
                          <span>{shown}</span>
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
              </div>
            ))}
            {!groups.length && <div style={{ color: "#64748b", padding: 8 }}>{L("No report matches.", "ما في تقرير مطابق.")}</div>}
          </div>

          {picked && (
            <div>
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontWeight: 900, fontSize: 18 }}>{pickedName}</div>
                <div style={{ color: "#64748b", fontSize: 12.5 }}>
                  {picked.branchLabel}{picked.group ? " · " + picked.group : ""} · <code>{picked.type}</code>
                </div>
                <div style={{ marginTop: 6, fontSize: 12.5, fontWeight: 700, color: WIRED.has(type) ? "#15803d" : "#b45309" }}>
                  {WIRED.has(type)
                    ? L("Connected: the sheet uses these settings.", "مربوط: الورقة تستخدم هالإعدادات.")
                    : L("Not connected yet: the page keeps its own printed header until it is wired.", "غير مربوط بعد: الصفحة تحتفظ بترويستها لحد ما ينربط.")}
                </div>
              </div>

              <div style={section}>
                <div style={sectionTitle}>{L("Name", "الاسم")}</div>
                <div style={grid2}>
                  <label style={label}>
                    {L("English name", "الاسم بالإنجليزي")}
                    <input value={rule.names.en} maxLength={160} placeholder={picked.label}
                      onChange={(e) => patchNames({ en: e.target.value })} style={input} />
                  </label>
                  <label style={label}>
                    {L("Arabic name", "الاسم بالعربي")}
                    <input value={rule.names.ar} maxLength={160}
                      onChange={(e) => patchNames({ ar: e.target.value })} style={input} />
                  </label>
                </div>
                <div style={{ ...hint, marginTop: 10, marginBottom: 0 }}>
                  {L("Empty = the report keeps its own name.", "فاضي = التقرير يحتفظ باسمه.")}
                </div>
              </div>

              <div style={section}>
                <div style={sectionTitle}>{L("Form number, revision and issue", "رقم النموذج والمراجعة والإصدار")}</div>
                <div style={grid3}>
                  <label style={label}>
                    {L("Form ref.", "رقم النموذج")}
                    <input value={rule.identity.formRef} maxLength={80}
                      onChange={(e) => patchIdentity({ formRef: e.target.value })}
                      placeholder={L("the sheet's own", "حسب الورقة")} style={input} />
                  </label>
                  <label style={label}>
                    {L("Revision", "المراجعة")}
                    <input value={rule.identity.revision} maxLength={16}
                      onChange={(e) => patchIdentity({ revision: e.target.value })}
                      placeholder={L("the sheet's own", "حسب الورقة")} style={input} />
                  </label>
                  <label style={label}>
                    {L("Issue date", "تاريخ الإصدار")}
                    <input value={rule.identity.issueDate} maxLength={40}
                      onChange={(e) => patchIdentity({ issueDate: e.target.value })}
                      placeholder={L("the sheet's own", "حسب الورقة")} style={input} />
                  </label>
                </div>
                <div style={{ marginTop: 12, ...grid2 }}>
                  <label style={label}>
                    {L("Issued by", "أصدره")}
                    <input value={rule.identity.issuedBy} maxLength={120}
                      onChange={(e) => patchIdentity({ issuedBy: e.target.value })} style={input} />
                  </label>
                </div>
                <div style={{ ...hint, marginTop: 10, marginBottom: 0 }}>
                  {L(
                    "Empty = the sheet keeps its own. A saved record keeps the number it was made with.",
                    "فاضي = الورقة تحتفظ برقمها. السجل المحفوظ يحتفظ بالرقم اللي انعمل فيه."
                  )}
                </div>
              </div>

              <div style={section}>
                <div style={sectionTitle}>{L("Required header fields", "حقول الترويسة الإلزامية")}</div>
                <div style={hint}>{L(
                  "Checked only in a sheet that saves the field. A field the sheet does not have is never blocked.",
                  "تنفحص فقط في الورقة اللي تحفظ الحقل. الحقل اللي ما إلو وجود بالورقة ما بينحجب."
                )}</div>
                <Checks items={RULE_HEADER_FIELDS.map((f) => f.key)} value={rule.requiredFields}
                  onChange={(v) => patch({ requiredFields: v })} labelOf={labelOf} />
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
                    <div style={grid2}>
                      <label style={label}>
                        {L("Default supplier for a new delivery", "المورد الافتراضي للتوريدة الجديدة")}
                        <input value={rule.defaults.supplier} maxLength={200}
                          onChange={(e) => patch({ defaults: { ...rule.defaults, supplier: e.target.value } })} style={input} />
                      </label>
                      <label style={label}>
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
              ) : null}

              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <Button tone="primary" disabled={!dirty || saving} onClick={saveRules}>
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
