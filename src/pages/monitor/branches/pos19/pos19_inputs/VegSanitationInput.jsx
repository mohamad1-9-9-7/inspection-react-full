// src/pages/monitor/branches/pos19/pos19_inputs/VegSanitationInput.jsx
import React, { useMemo, useState } from "react";
import { RowPhotoThumbs } from "../_shared/rowPhotos";
import { queuedMessage, saveReport } from "../../../../../utils/reportOutbox";
import ReportHeader from "../_shared/AlMawashiHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import { useDocMeta, useReportFormRef } from "../../_shared/reportRules";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai, FoodItemInput,
  usePos19CheckedBy, SignOffFooter, Time12Input, nowTime12, ProductCodeInput,
} from "../_shared/pos19EntryKit";
import {
  CHLORINE, CHLORINE_STRIPS, CONTACT_TIMES, SANITIZERS, concOf, concStatus, sanitizerOf,
} from "./vegSanitizers";
import { notify } from '../../../../../utils/notify';

/* PAA test strip (Micro Essential PAA-160): dip 1–2 s, shake, match at 10 s
   (not later than 15 s). Colours read off the vial; the CCP limit is 60–80 ppm. */
export const PAA_STRIPS = [
  { value: "0",   color: "#efeab0", ink: "#57534e" },
  { value: "10",  color: "#c5d3c7", ink: "#334155" },
  { value: "30",  color: "#7d9bb5", ink: "#fff" },
  { value: "60",  color: "#4f5d92", ink: "#fff" },
  { value: "80",  color: "#363a6b", ink: "#fff" },
  { value: "160", color: "#1f2a27", ink: "#fff" },
];
export function paaStatus(v) {
  return concStatus("peratek", v);
}

/** Chlorine strip reading (free chlorine, ppm) — plain scale, strip colours differ by brand. */
function ChlorineStripPicker({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 3, flexWrap: "wrap", justifyContent: "center" }}>
      {CHLORINE_STRIPS.map((v) => {
        const on = String(value) === v;
        return (
          <button key={v} type="button" onClick={() => onChange(on ? "" : v)} title={`${v} ppm`}
            style={{
              width: 40, height: 34, borderRadius: 7, cursor: "pointer",
              background: on ? "#0b1f4d" : "#f1f5f9", color: on ? "#fff" : "#0b1f4d",
              fontWeight: 900, fontSize: 11.5, border: on ? "3px solid #0b1f4d" : "1px solid #cbd5e1",
              boxShadow: on ? "0 0 0 3px #fde68a" : "none",
            }}>
            {v}
          </button>
        );
      })}
    </div>
  );
}

function SanitizerToggle({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 4, justifyContent: "center", marginBottom: 6 }}>
      {Object.values(SANITIZERS).map((s) => {
        const on = value === s.key;
        return (
          <button key={s.key} type="button" onClick={() => onChange(s.key)}
            style={{
              padding: "3px 8px", borderRadius: 999, cursor: "pointer", fontWeight: 800, fontSize: 11,
              border: on ? "2px solid #0b1f4d" : "1px solid #cbd5e1",
              background: on ? (s.key === "chlorine" ? "#e0f2fe" : "#ede9fe") : "#fff", color: "#0b1f4d",
            }}>
            {s.key === "chlorine" ? "💊 " : "🧪 "}{s.label}
          </button>
        );
      })}
    </div>
  );
}
function PaaStripPicker({ value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 3, flexWrap: "wrap", justifyContent: "center" }}>
      {PAA_STRIPS.map((s) => {
        const on = String(value) === s.value;
        return (
          <button key={s.value} type="button" onClick={() => onChange(on ? "" : s.value)} title={`${s.value} ppm`}
            style={{
              width: 40, height: 34, borderRadius: 7, cursor: "pointer", background: s.color, color: s.ink,
              fontWeight: 900, fontSize: 11.5, border: on ? "3px solid #0b1f4d" : "1px solid #cbd5e1",
              boxShadow: on ? "0 0 0 3px #fde68a" : "none", transform: on ? "scale(1.08)" : "none",
            }}>
            {s.value}
          </button>
        );
      })}
    </div>
  );
}

/** Row keys the phone screen writes (Pos19QuickForms "veg") — kept from the server on a desk save. */
export const PHONE_SLOTS = ["sanitizer", "productDetails", "productDetailsCode", "quantitySanitized", "contactTime", "peratekConc", "chlorineConc", "postRinse", "time", "remarks", "photos"];

const DEFAULT_TYPE     = "pos19_veg_sanitation_ccp";
const DEFAULT_BRANCH   = "POS 19";
const DEFAULT_FORM_REF = "TELT/CK/QA/SR/1";

const DOC_META_DEFAULT = {
  documentTitle: "Sanitation Record",
  documentNo: "TELT/CK/QA/SR/1",
  issueDate: "01/08/2021",
  revisionNo: "0",
  area: "CENTRAL KITCHEN",
  controllingOfficer: "CHEF",
  approvedBy: "Hussam O. Sarhan / Director",
  companyLine: "AL MAWASHI BRAAI RESTAURANT LLC",
  title: "SANITATION RECORD (CCP) – CENTRAL KITCHEN",
};

const METHODOLOGY_NOTE =
  "Pre-Wash (Fruits & Veg wash with fresh water to remove dirt). " +
  "Disinfect (Soak Fruits & Veg in Peratek solution — contact time: hard skin 90 sec, soft skin 60 sec, leafy 3 min). " +
  "Drain the water. No rinsing required. " +
  `When Peratek is out — Chlorine tablets (${CHLORINE.product}): ${CHLORINE.dose} of potable water, rinse with potable water BEFORE and AFTER, ` +
  `free chlorine ${CHLORINE.min}–${CHLORINE.max} ppm (chlorine strip), soak ${CHLORINE.contact}; fresh solution every 24 h.`;

function emptyRow() {
  return {
    time: "",
    productDetails: "",
    quantitySanitized: "",
    contactTime: "",
    peratekConc: "",
    sanitizer: "",     // "" = Peratek (primary); "chlorine" = back-up tablets
    chlorineConc: "",
    postRinse: "",     // "yes" once rinsed with potable water after chlorine
    remarks: "",
    verifiedBy: "",
  };
}

export default function VegSanitationInput({
  reportType = DEFAULT_TYPE,
  branch = DEFAULT_BRANCH,
  formRef = DEFAULT_FORM_REF,
  reporter = "pos19",
  docMeta = null,
  areaLabel = "Central Kitchen",
  showEntryDateTime = false,
  initialRowCount = 1,
  allowRowDelete = true,
  // Sanitizer toggle (Peratek / chlorine tablets) + strip pickers. Always on
  // for POS 19; other branches opt in (Production).
  withChlorine = false,
} = {}) {
  const TYPE = reportType;
  const BRANCH = branch;
  const FORM_REF = useReportFormRef(TYPE, formRef);
  const DOC_META = useDocMeta(TYPE, DOC_META_DEFAULT);
  const RESOLVED_DOC_META = { ...DOC_META, ...(docMeta || {}), documentNo: FORM_REF };
  // Shared with other branches; the quicker entry (open the day's report here,
  // catalog product picker) is POS 19 only.
  const isPos19 = reporter === "pos19";
  const strips = isPos19 || withChlorine;
  const [reportDate, setReportDate] = useState(todayDubai);

  const [rows, setRows] = useState(() => Array.from({ length: initialRowCount }, () => emptyRow()));
  const [saving, setSaving] = useState(false);
  // Al Warqa Kitchen: one Checked by + one Verified by at the end of the sheet
  const [verifiedBy, setVerifiedBy] = useState("");
  const sig = usePos19CheckedBy();
  const showTime = showEntryDateTime || isPos19;
  const rowVerified = !isPos19;
  const day = usePos19Day(isPos19 ? TYPE : null, reportDate, {
    onLoad: (p) => {
      const list = Array.isArray(p.entries) ? p.entries.map((e) => ({ ...emptyRow(), ...e })) : [];
      setRows(list.length ? list : Array.from({ length: initialRowCount }, () => emptyRow()));
      setVerifiedBy(p.verifiedBy || list.find((r) => r.verifiedBy)?.verifiedBy || "");
      sig.load(p);
    },
    onBlank: () => {
      setRows(Array.from({ length: initialRowCount }, () => emptyRow()));
      setVerifiedBy("");
      sig.reset();
    },
  });
  const dateStatus = useReportDateStatus(TYPE, reportDate, { editing: day.editing });

  const monthText = useMemo(() => {
    const m = String(reportDate || "").match(/^(\d{4})-(\d{2})-\d{2}$/);
    return m ? `${m[2]}/${m[1]}` : "";
  }, [reportDate]);

  const gridStyle = useMemo(() => ({
    width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontSize: 12,
  }), []);

  const thCell = {
    border: "1px solid #1f3b70", padding: "6px 4px",
    textAlign: "center", whiteSpace: "pre-line",
    fontWeight: 700, background: "#f5f8ff", color: "#0b1f4d",
  };
  const tdCell = {
    border: "1px solid #1f3b70", padding: "6px 4px",
    textAlign: "center", verticalAlign: "middle",
  };
  const inputStyle = {
    width: "100%", boxSizing: "border-box",
    border: "1px solid #c7d2fe", borderRadius: 6,
    padding: "4px 6px", display: "block",
    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0,
  };
  const btn = (bg) => ({
    background: bg, color: "#fff", border: "none",
    borderRadius: 10, padding: "10px 14px", fontWeight: 700,
    cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.15)",
  });

  const colDefs = useMemo(() => ([
    <col key="sl"    style={{ width: 50 }} />,
    ...(showTime ? [
      <col key="time" style={{ width: isPos19 ? 170 : 100 }} />,
    ] : []),
    ...(isPos19 ? [<col key="code" style={{ width: 120 }} />] : []),
    <col key="prod"  style={{ width: 220 }} />,
    <col key="qty"   style={{ width: 130 }} />,
    <col key="ct"    style={{ width: 110 }} />,
    <col key="conc"  style={{ width: strips ? 280 : 130 }} />,
    <col key="rem"   style={{ width: 180 }} />,
    ...(rowVerified ? [<col key="ver" style={{ width: 150 }} />] : []),
    ...(allowRowDelete ? [<col key="del" style={{ width: 70 }} />] : []),
  ]), [showTime, isPos19, strips, rowVerified, allowRowDelete]);

  function updateRow(idx, key, val) {
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [key]: val };
      return next;
    });
  }

  function addRow() {
    setRows((prev) => [...prev, emptyRow()]);
  }

  function removeRow(index) {
    setRows((prev) => prev.length === 1 ? prev : prev.filter((_, rowIndex) => rowIndex !== index));
  }

  async function handleSave() {
    const entries = rows.filter((r) =>
      Object.values(r).some((v) => String(v || "").trim() !== "")
    );
    if (entries.length === 0) {
      notify("لا يوجد بيانات للحفظ.");
      return;
    }
    if (strips) {
      const noConc = entries.findIndex((r) => String(concOf(r) ?? "").trim() === "");
      if (noConc >= 0) { notify(`Row ${noConc + 1}: pick the strip reading (ppm).`); return; }
      const off = entries.findIndex((r) => concStatus(sanitizerOf(r), concOf(r))?.key !== "ok" && !String(r.remarks || "").trim());
      if (off >= 0) {
        const s = SANITIZERS[sanitizerOf(entries[off])];
        notify(`Row ${off + 1}: the ${s.label} reading is outside ${s.min}–${s.max} ppm — write the corrective action in Remarks / CA.`);
        return;
      }
      const noRinse = entries.findIndex((r) => sanitizerOf(r) === "chlorine" && r.postRinse !== "yes");
      if (noRinse >= 0) { notify(`Row ${noRinse + 1}: chlorine needs a potable-water rinse after sanitising — tick "Rinsed after".`); return; }
    }
    if (isPos19) {
      if (sig.errors.length) { notify("⚠️ " + sig.errors.join("\n")); return; }
    }
    const payload = {
      branch: BRANCH,
      formRef: FORM_REF,
      docMeta: RESOLVED_DOC_META,
      methodologyNote: METHODOLOGY_NOTE,
      reportDate,
      month: monthText,
      entries,
      ...(strips ? {
        method: entries.some((r) => sanitizerOf(r) === "chlorine")
          ? "PAA test strips (Peratek) / chlorine test strips (chlorine tablets), ppm"
          : "PAA test strips (ppm)",
      } : {}),
      ...(isPos19 ? { ...sig.fields(), verifiedBy } : {}),
      savedAt: Date.now(),
    };
    if (isPos19) {
      setSaving(true);
      try {
        await savePos19Report({
          type: TYPE, day, dateStatus, label: `Al Warqa Kitchen Veg Sanitation ${reportDate}`, payload,
          merge: { slots: PHONE_SLOTS, onMerged: (p) => setRows((p.entries || []).map((e) => ({ ...emptyRow(), ...e }))) },
        });
      } finally { setSaving(false); }
      return;
    }
    try {
      setSaving(true);
      // Without a connection the report waits on this device and is sent
      // later (utils/reportOutbox.js).
      let queued = false;
      try {
        ({ queued } = await saveReport({ body: { reporter, type: TYPE, payload }, label: `POS 19 Veg Sanitation ${payload.reportDate || ""}` }));
      } catch (err) {
        if (err?.status === 409) { notify("⚠️ يوجد تقرير محفوظ لنفس التاريخ. عدّل التقرير من شاشة العرض (View) أو غيّر التاريخ."); return; }
        throw err;
      }
      notify(queued ? queuedMessage("ar") : "✅ تم الحفظ بنجاح!");
      dateStatus.refresh();
    } catch (e) {
      console.error(e);
      notify("❌ فشل الحفظ. تحقق من السيرفر أو الشبكة.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ background: "#fff", border: "1px solid #dbe3f4", borderRadius: 12, padding: 16, color: "#0b1f4d" }}>
      <ReportHeader
        title="Sanitation Record (CCP)"
        subtitle={`Fruits & Vegetables — ${areaLabel}`}
        fields={[
          { label: "Document No", value: RESOLVED_DOC_META.documentNo },
          { label: "Issue Date", value: RESOLVED_DOC_META.issueDate },
          { label: "Revision No", value: RESOLVED_DOC_META.revisionNo },
          { label: "Area", value: RESOLVED_DOC_META.area },
          { label: "Controlling Officer", value: RESOLVED_DOC_META.controllingOfficer },
          { label: "Approved By", value: RESOLVED_DOC_META.approvedBy },
          { label: "Branch", value: BRANCH },
          { label: "Report Date", type: "date", value: reportDate, onChange: setReportDate, note: dateStatus.note },
        ]}
      />

      {/* Company / report title banner */}
      <div style={{
        textAlign: "center", padding: "10px 12px", marginBottom: 10,
        background: "#1e3a5f", color: "#fff", borderRadius: 8,
        fontWeight: 800, letterSpacing: 0.3,
      }}>
        <div style={{ fontSize: 13 }}>{RESOLVED_DOC_META.companyLine}</div>
        <div style={{ fontSize: 15, marginTop: 4 }}>{RESOLVED_DOC_META.title}</div>
      </div>

      {/* CCP critical limit banner */}
      <div style={{
        display: "flex", gap: 10, alignItems: "flex-start",
        padding: "12px 14px", background: "#fffbeb",
        border: "1px solid #fde68a", borderLeft: "4px solid #f59e0b",
        borderRadius: 8, color: "#78350f", fontSize: 13, lineHeight: 1.5, marginBottom: 12,
      }}>
        <div style={{ fontSize: 18, lineHeight: 1 }}>⚠️</div>
        <div>
          <strong>CCP — Critical Limit:</strong> Peratek concentration must be between <b>60–80 ppm</b>.
          {isPos19 && <> Test with the <b>PAA strip</b>: dip 1–2 s, shake off, match the colour at <b>10 s</b> (not later than 15 s).</>}
          <span dir="rtl"> يجب أن تكون القراءة بين <b>60–80 ppm</b>.</span>
          Contact times: <b>hard-skin 90 sec</b>, <b>soft-skin 60 sec</b>, <b>leafy 3 min</b>.
          Any deviation requires re-sanitizing and a Corrective Action.
          {strips && (
            <div style={{ marginTop: 6, paddingTop: 6, borderTop: "1px dashed #fcd34d" }}>
              💊 <strong>When Peratek is out — Chlorine tablets ({CHLORINE.product}):</strong> {CHLORINE.dose} of potable water,
              free chlorine <b>{CHLORINE.min}–{CHLORINE.max} ppm</b> (chlorine strip), soak <b>{CHLORINE.contact}</b>.
              Rinse with potable water <b>before and after</b>. Fresh solution every 24 h or when dirty.
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div style={{ overflowX: "auto" }}>
        <table style={gridStyle}>
          <colgroup>{colDefs}</colgroup>
          <thead>
            <tr>
              <th style={thCell}>SL NO</th>
              {showTime && <th style={thCell}>Time</th>}
              {isPos19 && <th style={thCell}>Item Code</th>}
              <th style={thCell}>{isPos19 ? "Product" : "RM / Product Details"}</th>
              <th style={thCell}>Quantity Sanitized</th>
              <th style={thCell}>Contact Time</th>
              <th style={thCell}>{strips ? "Sanitizer & Conc. — strip (ppm)" : "Conc. of Peratek (ppm)"}</th>
              <th style={thCell}>Remarks / CA</th>
              {rowVerified && <th style={thCell}>Verified By / Signature</th>}
              {allowRowDelete && <th style={thCell}>Action</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={idx}>
                <td style={{ ...tdCell, fontWeight: 700, background: "#f8fafc" }}>{idx + 1}</td>
                {showTime && (
                  <td style={tdCell}>
                    {isPos19
                      ? <Time12Input value={r.time} onChange={(v) => updateRow(idx, "time", v)} />
                      : <input type="time" value={r.time} onChange={(e) => updateRow(idx, "time", e.target.value)} style={inputStyle} />}
                  </td>
                )}
                {isPos19 && (
                  <td style={tdCell}>
                    <ProductCodeInput code={r.productDetailsCode || ""} name={r.productDetails} style={inputStyle} placeholder="Code"
                      onChange={({ code, name }) => setRows((prev) => prev.map((row, i) => i === idx ? { ...row, productDetailsCode: code, productDetails: name || (code ? "" : row.productDetails) } : row))} />
                  </td>
                )}
                <td style={tdCell}>
                  {isPos19
                    ? <FoodItemInput value={r.productDetails} code={r.productDetailsCode || ""} onChange={(name, code) => setRows((prev) => prev.map((row, i) => i === idx ? { ...row, productDetails: name, productDetailsCode: code } : row))} style={inputStyle} placeholder="e.g., Lettuce, Tomato" />
                    : <input type="text" value={r.productDetails} onChange={(e) => updateRow(idx, "productDetails", e.target.value)} style={inputStyle} placeholder="e.g., Lettuce, Tomato" />}
                </td>
                <td style={tdCell}><input type="text" value={r.quantitySanitized} onChange={(e) => updateRow(idx, "quantitySanitized", e.target.value)} style={inputStyle} placeholder="kg / pcs" /></td>
                <td style={tdCell}>
                  <select value={r.contactTime} onChange={(e) => updateRow(idx, "contactTime", e.target.value)} style={inputStyle}>
                    <option value=""></option>
                    {CONTACT_TIMES[strips ? sanitizerOf(r) : "peratek"].map((o) => <option key={o} value={o}>{o}</option>)}
                    {r.contactTime && !CONTACT_TIMES[strips ? sanitizerOf(r) : "peratek"].includes(r.contactTime)
                      ? <option value={r.contactTime}>{r.contactTime}</option> : null}
                  </select>
                </td>
                <td style={{ ...tdCell, background: strips && concStatus(sanitizerOf(r), concOf(r)) ? concStatus(sanitizerOf(r), concOf(r)).bg : "" }}>
                  {strips ? ((() => {
                    const kind = sanitizerOf(r);
                    const field = SANITIZERS[kind].field;
                    const st = concStatus(kind, concOf(r));
                    const setReading = (v) => setRows((prev) => prev.map((row, i) => i === idx ? { ...row, [field]: v, ...(isPos19 && v && !row.time ? { time: nowTime12() } : null) } : row));
                    // Switching sanitizer clears the other one's reading and contact time.
                    const setKind = (k) => k !== kind && setRows((prev) => prev.map((row, i) => i === idx
                      ? { ...row, sanitizer: k === "chlorine" ? "chlorine" : "", peratekConc: "", chlorineConc: "", postRinse: "", contactTime: k === "chlorine" ? CONTACT_TIMES.chlorine[0] : "" }
                      : row));
                    return (
                      <>
                        <SanitizerToggle value={kind} onChange={setKind} />
                        {kind === "chlorine"
                          ? <ChlorineStripPicker value={r.chlorineConc} onChange={setReading} />
                          : <PaaStripPicker value={r.peratekConc} onChange={setReading} />}
                        {st && (
                          <div style={{ marginTop: 4, fontWeight: 800, fontSize: 11.5, color: st.fg }}>
                            {concOf(r)} ppm — {st.label}
                          </div>
                        )}
                        {kind === "chlorine" && (
                          <label style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 5, fontWeight: 800, fontSize: 11.5, cursor: "pointer" }}>
                            <input type="checkbox" checked={r.postRinse === "yes"} onChange={(e) => updateRow(idx, "postRinse", e.target.checked ? "yes" : "")} />
                            Rinsed after (potable water)
                          </label>
                        )}
                      </>
                    );
                  })()
                  ) : (
                    <input type="number" step="1" value={r.peratekConc} onChange={(e) => updateRow(idx, "peratekConc", e.target.value)} style={inputStyle} placeholder="ppm" />
                  )}
                </td>
                <td style={tdCell}><input type="text" value={r.remarks} onChange={(e) => updateRow(idx, "remarks", e.target.value)} style={inputStyle} /><RowPhotoThumbs photos={r.photos} /></td>
                {rowVerified && <td style={tdCell}><input type="text" value={r.verifiedBy} onChange={(e) => updateRow(idx, "verifiedBy", e.target.value)} style={inputStyle} /></td>}
                {allowRowDelete && <td style={tdCell}><button type="button" onClick={() => removeRow(idx)} disabled={rows.length === 1} style={{ ...btn("#dc2626"), padding: "6px 9px", opacity: rows.length === 1 ? 0.5 : 1, cursor: rows.length === 1 ? "not-allowed" : "pointer" }}>Delete</button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add row */}
      <div style={{ marginTop: 8 }}>
        <button onClick={addRow} style={{ ...btn("#0ea5e9"), padding: "6px 10px", fontSize: 12 }}>+ Add Row</button>
      </div>

      {/* Methodology note */}
      <div style={{ marginTop: 14, padding: "10px 12px", background: "#f0f9ff", border: "1px solid #bae6fd", borderRadius: 8, fontSize: 12, color: "#0c4a6e" }}>
        <strong>Sanitizing Methodology:</strong> {METHODOLOGY_NOTE}
      </div>

      {isPos19 && <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />}

      {/* Save */}
      <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
        <button onClick={handleSave} disabled={saving || day.loading || dateStatus.blocked} style={btn("#2563eb")}>
          {saving ? "Saving…" : day.editing ? "Update Sanitation Record" : dateStatus.blocked ? "🔒 محفوظ مسبقاً" : "Save Sanitation Record"}
        </button>
        {isPos19 && <DayStatus day={day} />}
      </div>
    </div>
  );
}
