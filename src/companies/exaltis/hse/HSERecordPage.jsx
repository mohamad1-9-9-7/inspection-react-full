// src/companies/exaltis/hse/HSERecordPage.jsx
// One EXALTIS HSE form page, driven by its config (hseConfigsA.js, hseConfigsB.js).
// A page is a single form (fields), a table (rows of columns) or a checklist (items
// answered Yes / No / N/A). A singleton page keeps one record and edits it in place
// (a register). Other pages save one record per submission: POSTed when new, PUT by
// id when edited, so a save never overwrites another record.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePageLang } from "../../../utils/pageLang";
import { S } from "../inspection/branchInspectionStyles";
import { fetchRecords, saveRecord } from "./hseRecordApi";
import {
  blankRecord,
  blankRow,
  buildPayload,
  checklistCounts,
  fromRecord,
  primaryText,
  searchText,
  sortNewest,
  validateRecord,
  withComputed,
  wordFor,
} from "./hseRecordModel";

const ANSWERS = [
  ["yes", "Yes", "نعم"],
  ["no", "No", "لا"],
  ["na", "N/A", "لا ينطبق"],
];

const PRINT_CSS = `
  @media print {
    body * { visibility: hidden !important; }
    .hse-print-area, .hse-print-area * { visibility: visible !important; }
    .hse-print-area { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; }
    .hse-no-print { display: none !important; }
  }
`;

const msgOf = (en, ar) => ({ en, ar });
const inputBase = { ...S.input, width: "100%", boxSizing: "border-box" };

function optionLabel(field, value, isAr) {
  const hit = (field.options || []).find(([v]) => v === value);
  if (!hit) return value || "—";
  return isAr ? hit[2] : hit[1];
}

function FieldInput({ field, value, onChange, isAr }) {
  const label = isAr ? field.ar : field.en;
  if (field.type === "textarea") {
    return (
      <textarea
        aria-label={label}
        rows={3}
        style={{ ...inputBase, minHeight: 70, resize: "vertical" }}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  if (field.type === "select") {
    return (
      <select aria-label={label} style={inputBase} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {(field.options || []).map(([v, en, ar]) => (
          <option key={v} value={v}>
            {isAr ? ar : en}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === "number") {
    return (
      <input
        aria-label={label}
        type="number"
        min="0"
        step="any"
        style={inputBase}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  const type = field.type === "date" || field.type === "time" ? field.type : "text";
  return <input aria-label={label} type={type} style={inputBase} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
}

export default function HSERecordPage({ config }) {
  const isAr = usePageLang() === "ar";
  const tt = (en, ar) => (isAr ? ar : en);
  const columns = config.columns || [];

  const [records, setRecords] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [screen, setScreen] = useState("form"); // "form" | "list" | "detail"
  const [draft, setDraft] = useState(() => blankRecord(config));
  const [editing, setEditing] = useState(null); // the saved record being edited, if any
  const [viewing, setViewing] = useState(null);
  const [notice, setNotice] = useState(null); // { ok, msg: {en, ar} }
  const [saving, setSaving] = useState(false);
  const [stale, setStale] = useState(false); // saved, but the list could not refresh
  const [query, setQuery] = useState("");
  const savingRef = useRef(false);

  const reload = useCallback(async () => {
    try {
      const fresh = sortNewest(await fetchRecords(config.type));
      setRecords(fresh);
      setLoadError("");
      return fresh;
    } catch (err) {
      setLoadError(err?.message || String(err));
      return null;
    }
  }, [config.type]);

  useEffect(() => {
    let alive = true;
    reload().then((fresh) => {
      if (!alive || !fresh || !config.singleton || !fresh.length) return;
      setEditing(fresh[0]);
      setDraft(fromRecord(config, fresh[0]));
    });
    return () => {
      alive = false;
    };
  }, [config, reload]);

  async function save() {
    if (savingRef.current) return;
    if (stale || (config.singleton && !records)) {
      setNotice({
        ok: false,
        msg: msgOf(
          "The saved record has not loaded. Reload the page before saving.",
          "لم يُحمَّل السجل المحفوظ بعد. أعد تحميل الصفحة قبل الحفظ."
        ),
      });
      return;
    }
    const problem = validateRecord(config, draft);
    if (problem) {
      setNotice({ ok: false, msg: problem });
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      const payload = buildPayload({ config, record: draft, createdAt: editing?.payload?.createdAt });
      await saveRecord({ type: config.type, id: editing?.id, payload });
      const fresh = await reload();
      if (config.singleton) {
        if (fresh?.length) {
          setEditing(fresh[0]);
          setDraft(fromRecord(config, fresh[0]));
        } else if (!fresh) {
          setStale(true);
        }
      } else {
        setEditing(null);
        setDraft(blankRecord(config));
      }
      setNotice({ ok: true, msg: msgOf("Saved.", "تم الحفظ.") });
    } catch (err) {
      setNotice({
        ok: false,
        msg: msgOf(
          `Not saved (${err.message}). Everything you entered is still here.`,
          `لم يُحفظ (${err.message}). كل ما أدخلته ما زال موجوداً.`
        ),
      });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function resetDraft() {
    setDraft(editing ? fromRecord(config, editing) : blankRecord(config));
    setNotice(null);
  }

  function cancelEdit() {
    setEditing(null);
    setDraft(blankRecord(config));
    setNotice(null);
  }

  function startNew() {
    setEditing(null);
    setDraft(blankRecord(config));
    setNotice(null);
    setScreen("form");
  }

  function editRecord(rec) {
    setEditing(rec);
    setDraft(fromRecord(config, rec));
    setNotice(null);
    setScreen("form");
  }

  function openRecord(rec) {
    setViewing(rec);
    setScreen("detail");
  }

  const setHeader = (key, value) => setDraft((d) => ({ ...d, header: { ...d.header, [key]: value } }));
  const setCell = (index, key, value) =>
    setDraft((d) => ({ ...d, rows: d.rows.map((r, i) => (i === index ? { ...r, [key]: value } : r)) }));
  const addRow = () => setDraft((d) => ({ ...d, rows: [...d.rows, blankRow(columns)] }));
  const removeRow = (index) => setDraft((d) => ({ ...d, rows: d.rows.filter((_, i) => i !== index) }));
  const setItem = (key, patch) =>
    setDraft((d) => ({
      ...d,
      items: { ...d.items, [key]: { ...(d.items?.[key] || { answer: "", remark: "" }), ...patch } },
    }));

  const saved = records || [];
  const needle = query.trim().toLowerCase();
  const visible = saved.filter((r) => !needle || searchText(r.payload).includes(needle));

  function summaryText(payload) {
    if (config.items) {
      const c = checklistCounts(payload);
      return tt(`Yes ${c.yes} · No ${c.no} · N/A ${c.na}`, `نعم ${c.yes} · لا ${c.no} · لا ينطبق ${c.na}`);
    }
    if (columns.length) {
      const n = (payload?.rows || []).length;
      return tt(`${n} row(s)`, `${n} سطر`);
    }
    return "";
  }

  function renderRows() {
    return (
      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ ...S.table, minWidth: columns.length * 150 + 80 }}>
            <thead>
              <tr>
                <th style={S.th}>#</th>
                {columns.map((c) => (
                  <th key={c.key} style={S.th}>
                    {tt(c.en, c.ar)}
                    {c.required ? " *" : ""}
                  </th>
                ))}
                <th style={S.th} />
              </tr>
            </thead>
            <tbody>
              {draft.rows.map((row, i) => {
                const shown = withComputed(columns, row);
                return (
                  <tr key={i}>
                    <td style={S.td}>{i + 1}</td>
                    {columns.map((c) => (
                      <td key={c.key} style={S.td}>
                        {c.computed ? (
                          <span>{wordFor(String(shown[c.key] ?? ""), isAr)}</span>
                        ) : (
                          <FieldInput field={c} value={row[c.key]} onChange={(v) => setCell(i, c.key, v)} isAr={isAr} />
                        )}
                      </td>
                    ))}
                    <td style={S.td}>
                      <button type="button" style={S.btnSmall} onClick={() => removeRow(i)}>
                        {tt("Remove row", "إزالة السطر")}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div>
          <button type="button" style={S.btnGhost} onClick={addRow}>
            {tt("+ Add row", "+ إضافة سطر")}
          </button>
        </div>
      </div>
    );
  }

  function renderItems() {
    return (
      <div style={{ display: "grid", gap: 8 }}>
        {config.items.map((it) => {
          const cur = draft.items?.[it.key] || { answer: "", remark: "" };
          return (
            <div key={it.key} style={{ ...S.panel, display: "grid", gap: 6 }}>
              <div style={{ fontWeight: 800 }}>{tt(it.en, it.ar)}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {ANSWERS.map(([v, en, ar]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={cur.answer === v}
                    style={cur.answer === v ? S.btnPrimary : S.btnGhost}
                    onClick={() => setItem(it.key, { answer: v })}
                  >
                    {tt(en, ar)}
                  </button>
                ))}
              </div>
              <input
                style={inputBase}
                placeholder={tt("Remark (optional)", "ملاحظة (اختياري)")}
                value={cur.remark}
                onChange={(e) => setItem(it.key, { remark: e.target.value })}
              />
            </div>
          );
        })}
      </div>
    );
  }

  function renderForm() {
    return (
      <section style={{ ...S.panel, display: "grid", gap: 12 }}>
        {config.singleton && (
          <p style={S.note}>
            {tt("This register is kept as one record: saving updates it.", "هذا السجل يُحفظ كسجل واحد: الحفظ يحدّثه.")}
          </p>
        )}
        {editing && !config.singleton && (
          <p style={S.note}>{tt("Editing a saved record. Saving updates it.", "تعديل سجل محفوظ. الحفظ يحدّثه.")}</p>
        )}
        {(config.fields || []).length > 0 && (
          <div style={S.metaGrid}>
            {config.fields.map((f) => (
              <label key={f.key} style={S.fieldBox}>
                <span style={S.fieldLabel}>
                  {tt(f.en, f.ar)}
                  {f.required ? " *" : ""}
                </span>
                <FieldInput field={f} value={draft.header[f.key]} onChange={(v) => setHeader(f.key, v)} isAr={isAr} />
              </label>
            ))}
          </div>
        )}
        {columns.length > 0 && renderRows()}
        {config.items && renderItems()}
        <div style={S.saveBar} className="hse-no-print">
          <button type="button" style={S.btnSave} disabled={saving} onClick={save}>
            {saving ? tt("Saving…", "جارٍ الحفظ…") : editing ? tt("Save changes", "حفظ التعديلات") : tt("Save", "حفظ")}
          </button>
          <button type="button" style={S.btnGhost} onClick={resetDraft}>
            {tt("Reset", "إعادة تعيين")}
          </button>
          {editing && !config.singleton && (
            <button type="button" style={S.btnGhost} onClick={cancelEdit}>
              {tt("Cancel edit", "إلغاء التعديل")}
            </button>
          )}
        </div>
      </section>
    );
  }

  function renderList() {
    return (
      <section style={{ ...S.panel, display: "grid", gap: 10 }}>
        <div style={S.filters}>
          <input
            style={{ ...S.input, minWidth: 220 }}
            placeholder={tt("Search", "بحث")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <span style={S.kicker}>{tt(`${visible.length} shown`, `${visible.length} معروض`)}</span>
        </div>
        {loadError && (
          <div style={S.errBox}>
            {tt(`Could not load the saved records (${loadError}).`, `تعذّر تحميل السجلات المحفوظة (${loadError}).`)}{" "}
            <button type="button" style={S.btnSmall} onClick={() => reload()}>
              {tt("Try again", "حاول مرة أخرى")}
            </button>
          </div>
        )}
        {records === null && !loadError && <div style={S.emptyBox}>{tt("Loading…", "جارٍ التحميل…")}</div>}
        {records && !visible.length && (
          <div style={S.emptyBox}>
            {saved.length ? tt("No matches.", "لا توجد نتائج.") : tt("Nothing saved yet.", "لا توجد سجلات محفوظة بعد.")}
          </div>
        )}
        {visible.length > 0 && (
          <div style={{ overflowX: "auto" }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>{tt("Date", "التاريخ")}</th>
                  <th style={S.th}>{tt("Item", "البند")}</th>
                  <th style={S.th}>{tt("Summary", "الملخص")}</th>
                  <th style={S.th}>{tt("Saved on", "تاريخ الحفظ")}</th>
                  <th style={S.th} />
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id}>
                    <td style={S.td}>{r.payload?.header?.date || "—"}</td>
                    <td style={S.td}>{primaryText(config, r.payload) || tt(config.title.en, config.title.ar)}</td>
                    <td style={S.td}>{summaryText(r.payload)}</td>
                    <td style={S.td}>{String(r.createdAt || "").slice(0, 10) || "—"}</td>
                    <td style={S.td}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button type="button" style={S.btnSmall} onClick={() => openRecord(r)}>
                          {tt("Open", "فتح")}
                        </button>
                        <button type="button" style={S.btnSmall} onClick={() => editRecord(r)}>
                          {tt("Edit", "تعديل")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  }

  function displayCell(c, v) {
    if (c.computed) return wordFor(String(v ?? ""), isAr) || "—";
    if (c.type === "select") return optionLabel(c, v, isAr);
    return v === undefined || v === "" ? "—" : String(v);
  }

  function renderDetail() {
    const rec = viewing;
    if (!rec) return null;
    const p = rec.payload || {};
    return (
      <section className="hse-print-area" style={{ ...S.panel, display: "grid", gap: 12 }}>
        <div style={S.toolbar} className="hse-no-print">
          <button type="button" style={S.btnGhost} onClick={() => setScreen("list")}>
            {tt("Back to saved", "رجوع إلى المحفوظة")}
          </button>
          <button type="button" style={S.btnGhost} onClick={() => editRecord(rec)}>
            {tt("Edit", "تعديل")}
          </button>
          <button type="button" style={S.btnPrimary} onClick={() => window.print()}>
            {tt("Print", "طباعة")}
          </button>
        </div>
        <h3 style={{ margin: 0 }}>{tt(config.title.en, config.title.ar)}</h3>
        {(config.fields || []).length > 0 && (
          <div style={S.metaGrid}>
            {config.fields.map((f) => (
              <div key={f.key} style={S.fieldBox}>
                <span style={S.fieldLabel}>{tt(f.en, f.ar)}</span>
                <span style={{ whiteSpace: "pre-wrap" }}>{displayCell(f, p.header?.[f.key])}</span>
              </div>
            ))}
          </div>
        )}
        {columns.length > 0 && (
          <div style={{ overflowX: "auto" }}>
            <table style={S.table}>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} style={S.th}>
                      {tt(c.en, c.ar)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(p.rows || []).map((r, i) => (
                  <tr key={i}>
                    {columns.map((c) => (
                      <td key={c.key} style={S.td}>
                        {displayCell(c, r[c.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {config.items && (
          <div style={{ display: "grid", gap: 6 }}>
            {config.items.map((it) => {
              const a = p.items?.[it.key] || {};
              const answer = ANSWERS.find(([k]) => k === a.answer);
              return (
                <div
                  key={it.key}
                  style={{ display: "flex", gap: 10, flexWrap: "wrap", borderBottom: "1px solid #e2e8f0", paddingBottom: 6 }}
                >
                  <span style={{ flex: "1 1 260px", fontWeight: 700 }}>{tt(it.en, it.ar)}</span>
                  <span style={{ fontWeight: 900 }}>{answer ? tt(answer[1], answer[2]) : "—"}</span>
                  {a.remark ? <span style={{ flex: "1 1 220px", color: "#475569" }}>{a.remark}</span> : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <style>{PRINT_CSS}</style>
      <div style={S.titleRow}>
        <div>
          <div style={S.kicker}>{tt(config.sub.en, config.sub.ar)}</div>
          <h2 style={S.title}>{tt(config.title.en, config.title.ar)}</h2>
        </div>
      </div>
      {!config.singleton && (
        <div style={S.toolbar} className="hse-no-print">
          <button type="button" style={screen === "form" ? S.btnPrimary : S.btnGhost} onClick={startNew}>
            {tt("New", "جديد")}
          </button>
          <button
            type="button"
            style={screen !== "form" ? S.btnPrimary : S.btnGhost}
            onClick={() => setScreen("list")}
          >
            {tt(`Saved (${saved.length})`, `المحفوظة (${saved.length})`)}
          </button>
        </div>
      )}
      {notice && (
        <div style={notice.ok ? S.okText : S.errBox} role="status">
          {tt(notice.msg.en, notice.msg.ar)}
        </div>
      )}
      {screen === "form" && renderForm()}
      {screen === "list" && renderList()}
      {screen === "detail" && renderDetail()}
    </div>
  );
}
