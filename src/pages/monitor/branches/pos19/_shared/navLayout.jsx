// src/pages/monitor/branches/pos19/_shared/navLayout.jsx
//
// Al Warqa Kitchen sidebar — which section each report sits in, in what order,
// and the sections themselves (Daily / As needed / any the admin adds).
//
// Stored on the server as ONE config record:
//   type = pos19_nav_layout , payload.reportDate = "config"
//   payload = { sections: [{ key, label, labelAr, color }], assign: { tabKey: sectionKey }, order: [tabKey…] }
// PUT /api/reports upserts on (type, reportDate) → always one row, the same
// for every account. localStorage only paints the last known layout first.
//
// A report not mentioned in the record (a new form) falls back to its default
// group; a section that was deleted hands its reports to the first section.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import API_BASE from "../../../../../config/api";
import { saveReport } from "../../_shared/reportApi";
import { notify } from '../../../../../utils/notify';

/* Same read as the staff directory: one small listing, the "config" row wins. */
async function fetchLayout() {
  const res = await fetch(`${API_BASE}/api/reports?type=${encodeURIComponent(NAV_TYPE)}&limit=5`, {
    cache: "no-store", headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json().catch(() => null);
  const rows = Array.isArray(json) ? json : json?.data || json?.items || [];
  const row = rows.find((r) => String(r?.payload?.reportDate || "") === NAV_KEY) || rows[0] || null;
  return row?.payload || null;
}

export const NAV_TYPE = "pos19_nav_layout";
const NAV_KEY = "config";
const CACHE_KEY = "pos19_nav_layout_cache_v1";
const PALETTE = ["#38bdf8", "#f59e0b", "#a78bfa", "#34d399", "#f87171", "#f472b6", "#facc15", "#94a3b8"];

const readCache = () => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch { return null; }
};
const writeCache = (v) => {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(v)); } catch (err) { console.warn("navLayout.jsx: ignored error", err); /* private mode */  }
};

/** Resolve the stored layout against the current reports. */
function resolve(stored, tabs, defaultGroups) {
  const sections = Array.isArray(stored?.sections) && stored.sections.length
    ? stored.sections.filter((s) => s && s.key)
    : defaultGroups.map(({ key, label, labelAr, color }) => ({ key, label, labelAr, color }));
  const keys = new Set(sections.map((s) => s.key));
  const assign = {};
  tabs.forEach((t) => {
    const want = stored?.assign?.[t.key] || t.group;
    assign[t.key] = keys.has(want) ? want : keys.has(t.group) ? t.group : sections[0]?.key;
  });
  const known = new Set(tabs.map((t) => t.key));
  const order = (Array.isArray(stored?.order) ? stored.order : []).filter((k) => known.has(k));
  tabs.forEach((t) => { if (!order.includes(t.key)) order.push(t.key); });
  return { sections, assign, order };
}

export function useNavLayout(tabs, defaultGroups) {
  const [stored, setStored] = useState(() => readCache());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let stop = false;
    fetchLayout()
      .then((p) => {
        if (stop) return;
        setStored(p);
        writeCache(p);
      })
      .catch((err) => { console.warn("navLayout.jsx: ignored error", err); })
      .finally(() => { if (!stop) setLoaded(true); });
    return () => { stop = true; };
  }, []);

  const layout = useMemo(() => resolve(stored, tabs, defaultGroups), [stored, tabs, defaultGroups]);

  const save = useCallback(async (next) => {
    const payload = { reportDate: NAV_KEY, sections: next.sections, assign: next.assign, order: next.order, savedAt: Date.now() };
    await saveReport(NAV_TYPE, payload, { reporter: "pos19" });
    setStored(payload);
    writeCache(payload);
  }, []);

  return { layout, loaded, save };
}

/* ══════════════════════════════════════ Settings dialog */

export function NavLayoutSettings({ tabs, layout, defaultGroups = [], onSave, onClose }) {
  const [sections, setSections] = useState(() => layout.sections.map((s) => ({ ...s })));
  const [assign, setAssign] = useState(() => ({ ...layout.assign }));
  const [order, setOrder] = useState(() => [...layout.order]);
  const [saving, setSaving] = useState(false);
  const byKey = useMemo(() => Object.fromEntries(tabs.map((t) => [t.key, t])), [tabs]);

  const addSection = () => {
    const key = `sec_${Date.now().toString(36)}`;
    setSections((prev) => [...prev, { key, label: "NEW SECTION", labelAr: "قسم جديد", color: PALETTE[prev.length % PALETTE.length] }]);
  };
  const editSection = (key, patch) => setSections((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const moveSection = (key, dir) => setSections((prev) => {
    const i = prev.findIndex((s) => s.key === key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= prev.length) return prev;
    const next = [...prev];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
  const removeSection = (key) => {
    if (sections.length <= 1) return;
    const rest = sections.filter((s) => s.key !== key);
    const n = Object.values(assign).filter((v) => v === key).length;
    if (n && !window.confirm(`${n} report(s) in this section will move to "${rest[0].label}". Continue?`)) return;
    setSections(rest);
    setAssign((prev) => Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, v === key ? rest[0].key : v])));
  };
  /** Move a report up/down among the reports of its own section. */
  const moveTab = (tabKey, dir) => setOrder((prev) => {
    const sec = assign[tabKey];
    const same = prev.filter((k) => assign[k] === sec);
    const i = same.indexOf(tabKey);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= same.length) return prev;
    const a = prev.indexOf(same[i]);
    const b = prev.indexOf(same[j]);
    const next = [...prev];
    [next[a], next[b]] = [next[b], next[a]];
    return next;
  });

  async function save() {
    if (sections.some((s) => !String(s.label || "").trim())) { notify("Every section needs a name."); return; }
    setSaving(true);
    try {
      await onSave({ sections, assign, order });
      onClose();
    } catch (e) {
      notify("❌ Save failed: " + (e?.message || String(e)));
    } finally {
      setSaving(false);
    }
  }

  const resetDefaults = () => {
    if (!window.confirm("Back to the default layout (Daily / As needed)?")) return;
    const d = resolve(null, tabs, defaultGroups);
    if (d.sections.length) { setSections(d.sections); setAssign(d.assign); setOrder(tabs.map((t) => t.key)); }
  };

  return (
    <div style={ST.backdrop} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={ST.dialog} role="dialog" aria-label="Sidebar settings">
        <div style={ST.head}>
          <div>
            <div style={{ fontWeight: 900, fontSize: 17 }}>⚙️ Sidebar settings</div>
            <div style={{ fontSize: 12.5, color: "#64748b", fontWeight: 600 }} dir="rtl">ترتيب التقارير داخل الأقسام وإضافة أقسام — يطبَّق على كل الحسابات</div>
          </div>
          <button type="button" onClick={onClose} style={ST.x} aria-label="Close">✕</button>
        </div>

        <div style={ST.body}>
          {/* Sections */}
          <div style={ST.blockTitle}>Sections · الأقسام</div>
          {sections.map((s, i) => (
            <div key={s.key} style={ST.secRow}>
              <input type="color" value={s.color || "#94a3b8"} onChange={(e) => editSection(s.key, { color: e.target.value })} style={ST.color} title="Colour" />
              <input value={s.label} onChange={(e) => editSection(s.key, { label: e.target.value.toUpperCase() })} placeholder="Name (EN)" style={ST.input} />
              <input value={s.labelAr || ""} onChange={(e) => editSection(s.key, { labelAr: e.target.value })} placeholder="الاسم (عربي)" dir="rtl" style={ST.input} />
              <button type="button" onClick={() => moveSection(s.key, -1)} disabled={i === 0} style={ST.mini} title="Up">▲</button>
              <button type="button" onClick={() => moveSection(s.key, 1)} disabled={i === sections.length - 1} style={ST.mini} title="Down">▼</button>
              <button type="button" onClick={() => removeSection(s.key)} disabled={sections.length <= 1} style={{ ...ST.mini, color: "#b91c1c" }} title="Remove section">🗑</button>
            </div>
          ))}
          <button type="button" onClick={addSection} style={ST.add}>+ Add section · إضافة قسم</button>

          {/* Reports per section */}
          <div style={{ ...ST.blockTitle, marginTop: 18 }}>Reports · التقارير</div>
          {sections.map((s) => {
            const list = order.filter((k) => assign[k] === s.key && byKey[k]);
            return (
              <div key={s.key} style={{ ...ST.group, borderColor: s.color || "#cbd5e1" }}>
                <div style={{ fontWeight: 900, color: s.color || "#334155", fontSize: 12, letterSpacing: ".06em", marginBottom: 6 }}>
                  {s.label} · {s.labelAr} <span style={{ color: "#94a3b8" }}>({list.length})</span>
                </div>
                {list.length === 0 && <div style={{ fontSize: 12, color: "#94a3b8", padding: "4px 0" }}>Empty — move reports here with the section menu.</div>}
                {list.map((k, i) => (
                  <div key={k} style={ST.tabRow}>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <b style={{ fontSize: 13 }}>{byKey[k].title}</b>
                      <span style={{ display: "block", fontSize: 11.5, color: "#64748b" }} dir="rtl">{byKey[k].titleAr}</span>
                    </span>
                    <select value={assign[k]} onChange={(e) => setAssign((prev) => ({ ...prev, [k]: e.target.value }))} style={ST.select} title="Section">
                      {sections.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                    </select>
                    <button type="button" onClick={() => moveTab(k, -1)} disabled={i === 0} style={ST.mini} title="Up">▲</button>
                    <button type="button" onClick={() => moveTab(k, 1)} disabled={i === list.length - 1} style={ST.mini} title="Down">▼</button>
                  </div>
                ))}
              </div>
            );
          })}
        </div>

        <div style={ST.foot}>
          <button type="button" onClick={resetDefaults} style={ST.ghost}>↺ Default layout</button>
          <div style={{ flex: 1 }} />
          <button type="button" onClick={onClose} style={ST.ghost}>Cancel</button>
          <button type="button" onClick={save} disabled={saving} style={ST.primary}>{saving ? "Saving…" : "💾 Save"}</button>
        </div>
      </div>
    </div>
  );
}

const ST = {
  backdrop: { position: "fixed", inset: 0, background: "rgba(15,23,42,.45)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 },
  dialog: { background: "#fff", color: "#0f172a", borderRadius: 16, width: "min(760px, 100%)", maxHeight: "90vh", display: "flex", flexDirection: "column", boxShadow: "0 24px 60px rgba(0,0,0,.25)", fontFamily: "inherit" },
  head: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, padding: "16px 18px", borderBottom: "1px solid #e2e8f0" },
  x: { border: "none", background: "#f1f5f9", borderRadius: 8, width: 32, height: 32, cursor: "pointer", fontWeight: 900 },
  body: { padding: "14px 18px", overflowY: "auto" },
  blockTitle: { fontSize: 11, fontWeight: 900, letterSpacing: ".1em", textTransform: "uppercase", color: "#64748b", marginBottom: 8 },
  secRow: { display: "flex", gap: 6, alignItems: "center", marginBottom: 6 },
  color: { width: 34, height: 32, border: "1px solid #e2e8f0", borderRadius: 6, padding: 2, background: "#fff", flex: "0 0 auto" },
  input: { flex: 1, minWidth: 0, border: "1px solid #cbd5e1", borderRadius: 8, padding: "7px 9px", fontSize: 13, fontWeight: 700 },
  mini: { border: "1px solid #e2e8f0", background: "#fff", borderRadius: 6, width: 30, height: 30, cursor: "pointer", fontSize: 12, flex: "0 0 auto" },
  add: { marginTop: 4, border: "1px dashed #94a3b8", background: "#f8fafc", borderRadius: 8, padding: "8px 12px", fontWeight: 800, cursor: "pointer", color: "#334155" },
  group: { border: "1px solid", borderInlineStartWidth: 4, borderRadius: 10, padding: "10px 12px", marginBottom: 10 },
  tabRow: { display: "flex", gap: 6, alignItems: "center", padding: "6px 0", borderTop: "1px solid #f1f5f9" },
  select: { border: "1px solid #cbd5e1", borderRadius: 6, padding: "5px 6px", fontSize: 12, maxWidth: 170 },
  foot: { display: "flex", gap: 8, alignItems: "center", padding: "12px 18px", borderTop: "1px solid #e2e8f0" },
  ghost: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, padding: "8px 14px", fontWeight: 800, cursor: "pointer" },
  primary: { background: "#2563eb", color: "#fff", border: "none", borderRadius: 8, padding: "9px 18px", fontWeight: 800, cursor: "pointer" },
};

export default NavLayoutSettings;
