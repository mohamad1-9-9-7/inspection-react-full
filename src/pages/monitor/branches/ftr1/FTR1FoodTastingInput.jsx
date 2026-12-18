// src/pages/monitor/branches/ftr1/FTR1FoodTastingInput.jsx
// FTR 1 — Food Tasting Record (one sheet per day, one row per dish tasted
// before service). Same look and signatures as the Cooking Temperature Log.
// Only a product received at FTR 1 in the last 3 days (FTR 1 Receiving Log)
// can be chosen, and the save re-checks it.
import React, { useEffect, useMemo, useState } from "react";
import API_BASE from "../../../../config/api";
import { useStaffDirectory } from "../_shared/staffRegistry";
import useDayTaken, { DayTakenNote } from "../_shared/useDayTaken";
import { listReports, reportDateOf } from "../_shared/reportApi";
import { useFtrSignatures, FtrSignatureBlock } from "./ftr1Signatures";
import {
  TASTING_TYPE as TYPE, TASTING_BRANCH as BRANCH, TASTING_DOC_NO as DOC_NO, TASTING_TITLE,
  RECEIVING_TYPE, RECEIVED_DAYS, SENSES, SENSE_OPTIONS, emptyTastingRow, tastingResult,
  shiftISO, productKey, dmy,
} from "./ftr1Tasting";

/* Draft cache only — the server copy is the record. */
const DRAFT_KEY = "ftr1_food_tasting_draft_v1";
const loadDraft = () => {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}") || {}; } catch { return {}; }
};

const todayDubai = () => {
  try { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }); }
  catch {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
};

const isBlankRow = (r) => !Object.values(r).some((v) => String(v || "").trim() !== "");

/** Products received at FTR 1 in the window ending on `date` (the tasting
    day and the two before it), newest receipt per product. */
function useReceivedProducts(date) {
  const [state, setState] = useState({ loading: true, error: "", items: [], from: "", to: "" });
  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return undefined;
    const ctrl = new AbortController();
    const from = shiftISO(date, -(RECEIVED_DAYS - 1));
    setState((s) => ({ ...s, loading: true, error: "", from, to: date }));
    listReports(RECEIVING_TYPE, { from, to: date, signal: ctrl.signal })
      .then((rows) => {
        const map = new Map();
        rows.forEach((row) => {
          const rd = reportDateOf(row);
          if (rd < from || rd > date) return;
          const p = row?.payload || {};
          const lines = Array.isArray(p.entries) && p.entries.length
            ? p.entries
            : (Array.isArray(p.deliveries) ? p.deliveries : []).flatMap((d) => d?.entries || []);
          lines.forEach((e) => {
            const code = String(e?.itemCode || "").trim();
            const name = String(e?.foodItem || e?.productName || "").trim();
            if (!code && !name) return;
            const key = productKey(code, name || code);
            const prev = map.get(key);
            if (!prev || rd > prev.receivedOn) map.set(key, { key, code, name: name || code, receivedOn: rd });
          });
        });
        const items = [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
        setState({ loading: false, error: "", items, from, to: date });
      })
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        console.error(e);
        setState({ loading: false, error: "Could not load the FTR 1 Receiving Log.", items: [], from, to: date });
      });
    return () => ctrl.abort();
  }, [date]);
  return state;
}

export default function FTR1FoodTastingInput() {
  const [reportDate, setReportDate] = useState(() => loadDraft().reportDate || todayDubai());
  const [rows, setRows] = useState(() => {
    const d = loadDraft();
    return Array.isArray(d.rows) && d.rows.length ? d.rows : Array.from({ length: 3 }, emptyTastingRow);
  });
  const [saving, setSaving] = useState(false);
  const sig = useFtrSignatures(useStaffDirectory(), { verifiedKey: "verifiedBy" });
  const day = useDayTaken(TYPE, reportDate);
  const received = useReceivedProducts(reportDate);
  const receivedByKey = useMemo(() => new Map(received.items.map((it) => [it.key, it])), [received.items]);
  const keyOf = (r) => (String(r.productName || "").trim() ? productKey(r.itemCode, r.productName) : "");

  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ reportDate, rows, ts: Date.now() })); } catch {}
  }, [reportDate, rows]);

  const updateRow = (i, key, val) =>
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, [key]: val } : r)));
  const pickProduct = (i, key) => {
    const it = receivedByKey.get(key);
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, itemCode: it ? it.code : "", productName: it ? it.name : "" } : r)));
  };
  const addRow = () => setRows((prev) => [...prev, emptyTastingRow()]);
  const removeRow = (i) => setRows((prev) => (prev.length > 1 ? prev.filter((_, j) => j !== i) : prev));
  /* One click marks all five senses OK — the usual case. */
  const allOk = (i) =>
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...Object.fromEntries(SENSES.map((s) => [s.key, "ok"])) } : r)));

  async function handleSave() {
    if (saving) return;
    const entries = rows.filter((r) => !isBlankRow(r));
    if (!entries.length) return alert("لا يوجد بيانات للحفظ.");
    if (received.loading) return alert("⏳ Still loading the FTR 1 Receiving Log — try again in a moment.");
    if (received.error) return alert("⚠️ " + received.error + " The products cannot be checked, so nothing was saved.");
    const rowErrors = [];
    entries.forEach((r) => {
      const i = rows.indexOf(r) + 1;
      const key = keyOf(r);
      if (!key) rowErrors.push(`Row ${i}: choose the product.`);
      else if (!receivedByKey.has(key))
        rowErrors.push(`Row ${i}: "${r.productName}" was not received at FTR 1 between ${dmy(received.from)} and ${dmy(received.to)} — only products received in the last ${RECEIVED_DAYS} days can be tasted.`);
      if (!String(r.time || "").trim()) rowErrors.push(`Row ${i}: enter the tasting time.`);
      const res = tastingResult(r);
      if (!res.key) rowErrors.push(`Row ${i}: mark all five checks (appearance, colour, odour, taste, texture).`);
      if (res.key === "reject" && !String(r.correctiveAction || "").trim())
        rowErrors.push(`Row ${i}: rejected — write the corrective action (do not serve; discard or re-prepare).`);
    });
    if (day.errors.length) return alert("⚠️ " + day.errors.join("\n"));
    if (rowErrors.length) return alert("⚠️ Please fix:\n\n- " + rowErrors.join("\n- "));
    if (sig.errors.length) return alert("⚠️ Please fix:\n\n- " + sig.errors.join("\n- "));
    const signed = sig.fields();

    const payload = {
      company: "Trans Emirates Livestock Trading L.L.C. (Al Mawashi)",
      documentTitle: TASTING_TITLE,
      documentNo: DOC_NO,
      branch: BRANCH,
      reportDate,
      receivedWindow: { from: received.from, to: received.to },
      entries: entries.map((r) => ({
        time: r.time || "",
        itemCode: String(r.itemCode || "").trim(),
        productName: String(r.productName || "").trim(),
        receivedOn: receivedByKey.get(keyOf(r))?.receivedOn || "",
        temp: r.temp || "",
        ...Object.fromEntries(SENSES.map((s) => [s.key, r[s.key] || ""])),
        result: tastingResult(r).key,
        remarks: String(r.remarks || "").trim(),
        correctiveAction: String(r.correctiveAction || "").trim(),
        checkedBy: signed.checkedBy,
      })),
      ...signed,
      savedAt: Date.now(),
    };

    try {
      setSaving(true);
      const res = await fetch(`${API_BASE}/api/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reporter: "ftr1", type: TYPE, payload }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      day.markTaken();
      try { localStorage.removeItem(DRAFT_KEY); } catch {}
      alert("✅ تم الحفظ بنجاح!");
    } catch (e) {
      console.error(e);
      alert("❌ فشل الحفظ. تحقق من السيرفر أو الشبكة.");
    } finally {
      setSaving(false);
    }
  }

  const accepted = rows.filter((r) => tastingResult(r).key === "accept").length;
  const rejected = rows.filter((r) => tastingResult(r).key === "reject").length;

  return (
    <div style={{ background: "#fff", border: "1px solid #dbe3f4", borderRadius: 12, padding: 16, color: "#0b1f4d" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "1rem", background: "#f7fbff" }}>
        <tbody>
          <tr>
            <td rowSpan={5} style={tdBrand}>AL<br />MAWASHI</td>
            <td style={tdHead}><strong>Document Title:</strong> {TASTING_TITLE}</td>
            <td style={tdHead}><strong>Document No:</strong> {DOC_NO}</td>
          </tr>
          <tr>
            <td style={tdHead}><strong>Issue Date:</strong> 18/12/2026</td>
            <td style={tdHead}><strong>Revision No:</strong> 0</td>
          </tr>
          <tr>
            <td style={tdHead}><strong>Area:</strong> QA</td>
            <td style={tdHead}><strong>Issued by:</strong> MOHAMAD ABDULLAH</td>
          </tr>
          <tr>
            <td style={tdHead}><strong>Controlling Officer:</strong> Quality Controller</td>
            <td style={tdHead}><strong>Approved by:</strong> Hussam O. Sarhan</td>
          </tr>
          <tr>
            <td style={tdHead}><strong>Branch:</strong> {BRANCH}</td>
            <td style={tdHead}><strong>Company:</strong> Trans Emirates Livestock Trading L.L.C.</td>
          </tr>
        </tbody>
      </table>

      <div style={{ marginBottom: "0.8rem", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <label style={{ fontWeight: 700 }}>Report Date:</label>
        <input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} style={{ ...inputStyle, maxWidth: 220 }} />
        <span style={pill("#dcfce7", "#166534")}>Accepted: {accepted}</span>
        <span style={pill("#fee2e2", "#991b1b")}>Rejected: {rejected}</span>
        <div style={{ flexBasis: "100%" }}><DayTakenNote day={day} date={reportDate} /></div>
        <div style={{ flexBasis: "100%", fontSize: 12, fontWeight: 700, color: received.error || (!received.loading && !received.items.length) ? "#991b1b" : "#334155" }}>
          {received.loading
            ? "⏳ Loading products received at FTR 1…"
            : received.error
              ? "⚠️ " + received.error
              : received.items.length
                ? `📦 ${received.items.length} product(s) received ${dmy(received.from)} – ${dmy(received.to)} can be tasted.`
                : `⚠️ Nothing was received at FTR 1 between ${dmy(received.from)} and ${dmy(received.to)} — file the Receiving Log first.`}
        </div>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontSize: 12 }}>
          <thead>
            <tr>
              <th style={thW(40)}>#</th>
              <th style={thW(105)}>Time</th>
              <th style={thW(330)}>Product{"\n"}(received last {RECEIVED_DAYS} days)</th>
              <th style={thW(100)}>Received on</th>
              <th style={thW(90)}>Temp (°C)</th>
              {SENSES.map((s) => <th key={s.key} style={thW(100)}>{s.label}</th>)}
              <th style={thW(105)}>Result</th>
              <th style={thW(180)}>Remarks</th>
              <th style={thW(220)}>Corrective action{"\n"}(if rejected)</th>
              <th style={thW(90)}></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const res = tastingResult(r);
              const key = keyOf(r);
              const hit = key ? receivedByKey.get(key) : null;
              const stale = !!key && !hit && !received.loading;
              return (
                <tr key={i} style={{ background: res.key === "reject" ? "#fff5f5" : undefined }}>
                  <td style={tdCell}>{i + 1}</td>
                  <td style={tdCell}>
                    <input type="time" value={r.time} onChange={(e) => updateRow(i, "time", e.target.value)} style={inputStyle} />
                  </td>
                  <td style={{ ...tdCell, background: stale ? "#fee2e2" : undefined }}>
                    <select value={stale ? "__stale" : hit ? key : ""} onChange={(e) => pickProduct(i, e.target.value)} style={inputStyle} disabled={received.loading}>
                      <option value="">{received.loading ? "Loading…" : "— choose —"}</option>
                      {stale && <option value="__stale" disabled>{r.itemCode ? `${r.itemCode} — ` : ""}{r.productName} (not received)</option>}
                      {received.items.map((it) => (
                        <option key={it.key} value={it.key}>{it.code ? `${it.code} — ` : ""}{it.name}</option>
                      ))}
                    </select>
                  </td>
                  <td style={tdCell}>{hit ? dmy(hit.receivedOn) : stale ? "✗" : ""}</td>
                  <td style={tdCell}>
                    <input type="number" step="0.1" value={r.temp} onChange={(e) => updateRow(i, "temp", e.target.value)} style={inputStyle} placeholder="°C" />
                  </td>
                  {SENSES.map((s) => (
                    <td key={s.key} style={{ ...tdCell, background: r[s.key] === "nok" ? "#fee2e2" : r[s.key] === "ok" ? "#f0fdf4" : undefined }}>
                      <select value={r[s.key]} onChange={(e) => updateRow(i, s.key, e.target.value)} style={inputStyle}>
                        {SENSE_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
                      </select>
                    </td>
                  ))}
                  <td style={tdCell}>
                    <span style={{ display: "inline-block", minWidth: 80, padding: "3px 10px", borderRadius: 999, background: res.bg, color: res.color, fontWeight: 800 }}>{res.label}</span>
                  </td>
                  <td style={tdCell}>
                    <input type="text" value={r.remarks} onChange={(e) => updateRow(i, "remarks", e.target.value)} style={inputStyle} placeholder="e.g. a bit salty" />
                  </td>
                  <td style={tdCell}>
                    <input type="text" value={r.correctiveAction} onChange={(e) => updateRow(i, "correctiveAction", e.target.value)} style={inputStyle} placeholder={res.key === "reject" ? "Required" : ""} />
                  </td>
                  <td style={tdCell}>
                    <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
                      <button type="button" onClick={() => allOk(i)} title="Mark all five checks OK" style={miniBtn("#16a34a")}>✓ All</button>
                      <button type="button" onClick={() => removeRow(i)} title="Remove row" style={miniBtn("#94a3b8")}>✕</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-start", marginTop: 10 }}>
        <button onClick={addRow} style={btn("#16a34a")}>➕ Add Row</button>
      </div>

      <div style={{ marginTop: 12, border: "1px solid #1f3b70", borderRadius: 8, padding: "10px 12px", background: "#f9fbff", lineHeight: 1.5 }}>
        <div style={{ fontWeight: 800, marginBottom: 4 }}>Direction / التوجيه:</div>
        <div style={{ fontSize: 12 }}>
          <div>
            Taste every dish before it is served. Only products received at FTR 1 in the last {RECEIVED_DAYS} days can be
            chosen. Record the time, the product and its temperature, then check appearance, colour, odour, taste and
            texture. Use a clean disposable spoon once only — never put a used spoon back into the food.
          </div>
          <div dir="rtl" style={{ marginTop: 4 }}>
            تذوّق كل طبق قبل تقديمه. لا يُختار إلا صنف استُلم في FTR 1 خلال آخر {RECEIVED_DAYS} أيام. سجّل الوقت والصنف
            ودرجة حرارته، ثم افحص الشكل واللون والرائحة والطعم والقوام. استعمل ملعقة نظيفة تُستعمل مرة واحدة فقط — ولا ترجع
            ملعقة مستعملة للأكل.
          </div>
        </div>
        <div style={{ fontWeight: 800, marginTop: 10, marginBottom: 4 }}>Limit / الحد:</div>
        <div style={{ fontSize: 12 }}>
          All five checks must be <strong>OK</strong>. One <strong>Not OK</strong> = the dish is rejected: do not serve it,
          discard or re-prepare, and write the corrective action.
          <div dir="rtl" style={{ marginTop: 4 }}>
            لازم الفحوصات الخمسة تكون <strong>سليمة</strong>. فحص واحد <strong>غير سليم</strong> = الطبق مرفوض: لا يُقدَّم،
            يُتلف أو يُعاد تحضيره، ويُكتب الإجراء التصحيحي.
          </div>
        </div>
      </div>

      <FtrSignatureBlock sig={sig} />

      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 14 }}>
        <button onClick={handleSave} disabled={saving || day.taken || day.busy} style={btn("#1d4ed8")}>
          {saving ? "Saving…" : "💾 Save to Server"}
        </button>
      </div>
    </div>
  );
}

/* ===== Styles ===== */
const thCell = {
  border: "1px solid #1f3b70", padding: "6px 4px", textAlign: "center", whiteSpace: "pre-line",
  fontWeight: 700, background: "#f5f8ff", color: "#0b1f4d",
};
/* globals.css wipes <col> widths — widths sit on the header cells. */
const thW = (w) => ({ ...thCell, width: w, minWidth: w, maxWidth: w });
const tdCell = { border: "1px solid #1f3b70", padding: "6px 4px", textAlign: "center", verticalAlign: "middle" };
const inputStyle = {
  width: "100%", boxSizing: "border-box", border: "1px solid #c7d2fe", borderRadius: 6, padding: "4px 6px",
  display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0,
};
const btn = (bg) => ({
  background: bg, color: "#fff", border: "none", borderRadius: 10, padding: "10px 14px",
  fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.15)",
});
const miniBtn = (bg) => ({ background: bg, color: "#fff", border: "none", borderRadius: 6, padding: "4px 7px", fontWeight: 700, cursor: "pointer" });
const pill = (bg, color) => ({ background: bg, color, borderRadius: 999, padding: "3px 12px", fontWeight: 800 });
const tdHead = { border: "1px solid #98a6c3", padding: "6px 8px", fontSize: "0.9rem", background: "#f2f6ff" };
const tdBrand = {
  width: 90, minWidth: 90, textAlign: "center", verticalAlign: "middle", color: "#b91c1c", fontWeight: 800,
  letterSpacing: 1, border: "1px solid #98a6c3", background: "#ffffff", fontSize: "0.9rem",
};
