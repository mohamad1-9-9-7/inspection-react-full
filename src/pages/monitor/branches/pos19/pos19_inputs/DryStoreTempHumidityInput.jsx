// src/pages/monitor/branches/pos19/pos19_inputs/DryStoreTempHumidityInput.jsx
// Dry Store — Temp & Humidity Monitoring Record (Al Warqa Kitchen).
//
// Most readings come from a phone: a QR sticker on the dry-store door opens
// /monitor/pos19-quick/form/dryStore (Pos19QuickForms "dryStore"), which adds
// or completes a row of the SAME day record. This desk sheet starts with two
// rows (8 AM check + spare), rows can be added / removed, and a save keeps
// every reading taken on a phone meanwhile (merge slots below).
import React, { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import ReportHeader from "../_shared/AlMawashiHeader";
import { useKitchenLang } from "../_shared/ReportHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import { buildPublicUrl } from "../../../../../config/publicOrigin";
import {
  usePos19Day, savePos19Report, DayStatus, todayDubai, TwoChoice, BRANCH_LABEL,
  usePos19CheckedBy, SignOffFooter, usePos19EmployeeFinder, EmpNoCell, resolveEmpNames, unknownEmpErrors,
} from "../_shared/pos19EntryKit";

const TYPE     = "pos19_dry_store_temp_humidity";
const BRANCH   = "POS 19";
const FORM_REF = "TELT/CK/QA/DR/1";
const DEFAULT_ROWS = 2;
/** The phone screen for this sheet (Pos19QuickForms key "dryStore"). */
const PHONE_PATH = "/monitor/pos19-quick/form/dryStore";

const DOC_META = {
  documentTitle: "Dry Storage Record",
  documentNo: "TELT/CK/QA/DR/1",
  issueDate: "01/08/2021",
  revisionNo: "2",
  area: "Kitchen",
  issuedBy: "Jaseem P",
  controllingOfficer: "CHEF",
  approvedBy: "Hussam O. Sarhan / Director",
  companyLine: "AL MAWASHI BRAAI RESTAURANT LLC",
  title: "DRY STORE TEMP & HUMIDITY MONITORING RECORD",
};

// HACCP common practice for dry storage:
//   Temp: ≤ 25°C (cool, dry conditions)
//   Humidity: ≤ 60% RH (to inhibit mould / pest activity)
const LIMITS = { tempMaxC: 25, humidityMaxPct: 60 };

/** Row keys the phone screen writes — kept from the server on a desk save. */
const PHONE_SLOTS = ["tempAM", "humidityAM", "stacked", "properLabel", "clean", "tempPM", "humidityPM", "correctiveAction", "monitoredBy"];

const YES_NO = [{ value: "Yes", label: "Yes", tone: "ok" }, { value: "No", label: "No", tone: "bad" }];
const YES_NO_AR = [{ value: "Yes", label: "نعم", tone: "ok" }, { value: "No", label: "لا", tone: "bad" }];

function emptyRow() {
  return {
    tempAM: "", humidityAM: "",
    tempPM: "", humidityPM: "",
    stacked: "",       // Yes / No
    properLabel: "",   // Yes / No
    clean: "",         // Yes / No
    correctiveAction: "",
    monitoredBy: "",
    monitoredByEmpNo: "",
  };
}
const blankRows = () => Array.from({ length: DEFAULT_ROWS }, () => emptyRow());
const isFilled = (r) => Object.entries(r).some(([k, v]) => !k.startsWith("_") && String(v || "").trim() !== "");

function outOfLimit(val, kind) {
  const n = parseFloat(val);
  if (Number.isNaN(n)) return false;
  return kind === "temp" ? n > LIMITS.tempMaxC : n > LIMITS.humidityMaxPct;
}
/** "" = fine; otherwise why the row needs a corrective action. */
function rowProblem(r) {
  const p = [];
  if (outOfLimit(r.tempAM, "temp") || outOfLimit(r.tempPM, "temp")) p.push(`temperature above ${LIMITS.tempMaxC}°C`);
  if (outOfLimit(r.humidityAM, "hum") || outOfLimit(r.humidityPM, "hum")) p.push(`humidity above ${LIMITS.humidityMaxPct}%`);
  if ([r.stacked, r.properLabel, r.clean].includes("No")) p.push("storage condition = No");
  return p.join(", ");
}

export default function DryStoreTempHumidityInput() {
  const ar = useKitchenLang() === "ar";
  const [reportDate, setReportDate] = useState(todayDubai);
  const [rows, setRows] = useState(blankRows);
  const [saving, setSaving] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const qrRef = useRef(null);
  const sig = usePos19CheckedBy();
  const sigRef = useRef(sig);
  sigRef.current = sig;
  const [verifiedBy, setVerifiedBy] = useState("");
  const staff = usePos19EmployeeFinder();
  const day = usePos19Day(TYPE, reportDate, {
    onLoad: (p) => {
      const list = Array.isArray(p.entries) ? p.entries.map((e) => ({ ...emptyRow(), ...e })) : [];
      setRows(list.length ? list : blankRows());
      sigRef.current.load(p);
      setVerifiedBy(p.verifiedBy || "");
    },
    onBlank: () => {
      setRows(blankRows());
      sigRef.current.reset();
      setVerifiedBy("");
    },
  });
  const dateStatus = useReportDateStatus(TYPE, reportDate, { editing: day.editing });

  const monthText = useMemo(() => {
    const m = String(reportDate || "").match(/^(\d{4})-(\d{2})-\d{2}$/);
    return m ? `${m[2]}/${m[1]}` : "";
  }, [reportDate]);

  const phoneUrl = buildPublicUrl(PHONE_PATH);
  const filledCount = rows.filter(isFilled).length;
  const issueCount = rows.filter((r) => rowProblem(r)).length;

  /* ── styles ── */
  const thBase = { padding: "10px 6px", textAlign: "center", whiteSpace: "pre-line", fontWeight: 800, borderBottom: "1px solid #dbe3f4", color: "#0b1f4d", background: "#f1f5fb" };
  const thAM = { ...thBase, background: "#fff7ed", color: "#9a3412" };
  const thPM = { ...thBase, background: "#eef2ff", color: "#3730a3" };
  const td = { padding: "8px 6px", textAlign: "center", verticalAlign: "middle", borderBottom: "1px solid #eef2f7" };
  const numInput = (bad) => ({
    width: "100%", boxSizing: "border-box", height: 42, borderRadius: 10, textAlign: "center", fontWeight: 900,
    border: `1.5px solid ${bad ? "#ef4444" : "#c7d2fe"}`, background: bad ? "#fef2f2" : "#fff", color: bad ? "#b91c1c" : "#0b1f4d",
  });
  const textInput = (bad) => ({
    width: "100%", boxSizing: "border-box", height: 42, borderRadius: 10, padding: "0 10px",
    border: `1.5px solid ${bad ? "#ef4444" : "#c7d2fe"}`, background: "#fff", color: "#0b1f4d",
  });
  const btn = (bg) => ({ background: bg, color: "#fff", border: "none", borderRadius: 12, padding: "11px 16px", fontWeight: 800, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,0,0,.12)" });
  const ghostBtn = { background: "#fff", color: "#1d4ed8", border: "1px solid #bfdbfe", borderRadius: 12, padding: "10px 14px", fontWeight: 800, cursor: "pointer", textDecoration: "none" };

  function updateRow(idx, patch) {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }
  function addRow() { setRows((prev) => [...prev, emptyRow()]); }
  function removeRow(idx) {
    setRows((prev) => (prev.length <= 1 ? [emptyRow()] : prev.filter((_, i) => i !== idx)));
  }

  function printSticker() {
    const svg = qrRef.current?.querySelector("svg")?.outerHTML;
    if (!svg) return;
    const w = window.open("", "_blank", "width=420,height=560");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>Dry Store QR</title>
      <style>body{font-family:Arial,sans-serif;display:grid;place-items:center;margin:0;padding:24px}
      .s{border:3px solid #0b1f4d;border-radius:16px;padding:18px 22px;text-align:center;width:300px}
      .t{font-weight:900;font-size:20px;margin:4px 0 12px}.n{font-size:12px;color:#334155;margin-top:10px}
      svg{width:240px;height:240px}</style></head><body><div class="s">
      <div style="font-weight:900">📦 Quick entry</div><div class="t">Dry Store<br/>Temp &amp; Humidity</div>
      ${svg}<div class="n">${BRANCH_LABEL} · scan with your phone to record</div></div>
      <script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  }

  async function handleSave() {
    const entries = resolveEmpNames(rows.filter(isFilled), "monitoredBy", staff);
    if (entries.length === 0) {
      alert(ar ? "لا يوجد بيانات للحفظ." : "Nothing to save yet.");
      return;
    }
    const missingCa = rows.findIndex((r) => isFilled(r) && rowProblem(r) && !String(r.correctiveAction || "").trim());
    if (missingCa >= 0) {
      alert(`⚠️ ${ar ? "سطر" : "Row"} ${missingCa + 1}: ${rowProblem(rows[missingCa])} — ${ar ? "اكتب الإجراء التصحيحي." : "enter the corrective action."}`);
      return;
    }
    const errs = [...sig.errors, ...unknownEmpErrors(entries, "monitoredBy", staff, "Monitored by")];
    if (errs.length) {
      alert("⚠️ " + errs.join("\n"));
      return;
    }
    try {
      setSaving(true);
      await savePos19Report({
        type: TYPE,
        day,
        dateStatus,
        label: `POS 19 Dry Store ${reportDate}`,
        // rows / readings saved from the phone screen meanwhile are kept
        merge: { slots: PHONE_SLOTS, onMerged: (p) => setRows((p.entries || []).map((e) => ({ ...emptyRow(), ...e }))) },
        payload: {
          branch: BRANCH,
          formRef: FORM_REF,
          docMeta: DOC_META,
          limits: LIMITS,
          reportDate,
          month: monthText,
          entries,
          ...sig.fields(),
          verifiedBy,
        },
      });
    } finally {
      setSaving(false);
    }
  }

  const yesNo = ar ? YES_NO_AR : YES_NO;

  return (
    <div style={{ background: "#fff", border: "1px solid #dbe3f4", borderRadius: 14, padding: 16, color: "#0b1f4d" }}>
      <ReportHeader
        title="Dry Store — Temp & Humidity Monitoring Record"
        subtitle="Central Kitchen — Dry Storage Area"
        fields={[
          { label: "Document No", value: DOC_META.documentNo },
          { label: "Issue Date", value: DOC_META.issueDate },
          { label: "Revision No", value: DOC_META.revisionNo },
          { label: "Area", value: DOC_META.area },
          { label: "Issued By", value: DOC_META.issuedBy },
          { label: "Controlling Officer", value: DOC_META.controllingOfficer },
          { label: "Approved By", value: DOC_META.approvedBy },
          { label: "Branch", value: BRANCH },
          { label: "Report Month / Date", type: "date", value: reportDate, onChange: setReportDate, note: dateStatus.note },
        ]}
      />

      {/* Phone entry — the main way this sheet gets filled */}
      <div style={{
        display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap",
        padding: "14px 16px", marginBottom: 12, borderRadius: 14,
        background: "linear-gradient(135deg,#eff6ff,#f0fdf4)", border: "1px solid #bfdbfe",
      }}>
        <div style={{ fontSize: 34, lineHeight: 1 }}>📱</div>
        <div style={{ flex: "1 1 260px", minWidth: 0 }}>
          <div style={{ fontWeight: 900, fontSize: 15 }}>{ar ? "التسجيل من الجوال بالباركود" : "Record from a phone — scan the QR"}</div>
          <div style={{ fontSize: 13, color: "#475569", marginTop: 3, lineHeight: 1.5 }}>
            {ar
              ? "الصق الباركود على باب المخزن الجاف. الموظف يمسحه بالجوال ويسجل القراءة، وتنزل مباشرة بسجل اليوم هنا."
              : "Stick the QR on the dry-store door. Staff scan it, enter the reading, and it lands in today's record here."}
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" onClick={() => setShowQr((v) => !v)} style={ghostBtn}>{showQr ? (ar ? "إخفاء الباركود" : "Hide QR") : (ar ? "عرض الباركود" : "Show QR")}</button>
          <Link to={PHONE_PATH} style={ghostBtn}>{ar ? "فتح شاشة الجوال" : "Open phone screen"}</Link>
        </div>
        {showQr && (
          <div style={{ flexBasis: "100%", display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", paddingTop: 8 }}>
            <div ref={qrRef} style={{ background: "#fff", padding: 10, borderRadius: 12, border: "2px solid #0b1f4d" }}>
              <QRCodeSVG value={phoneUrl} size={150} level="M" />
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 12, color: "#64748b", wordBreak: "break-all", maxWidth: 360 }}>{phoneUrl}</div>
              <button type="button" onClick={printSticker} style={{ ...btn("#0f172a"), justifySelf: "start" }}>🖨️ {ar ? "طباعة الملصق" : "Print sticker"}</button>
            </div>
          </div>
        )}
      </div>

      {/* Limits — short chips instead of a paragraph */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12, fontSize: 13 }}>
        <span style={{ fontWeight: 800, color: "#78350f" }}>{ar ? "الحدود المقبولة:" : "Limits:"}</span>
        <span style={{ padding: "5px 10px", borderRadius: 999, background: "#fff7ed", border: "1px solid #fed7aa", fontWeight: 800 }}>🌡️ ≤ {LIMITS.tempMaxC}°C</span>
        <span style={{ padding: "5px 10px", borderRadius: 999, background: "#eff6ff", border: "1px solid #bfdbfe", fontWeight: 800 }}>💧 ≤ {LIMITS.humidityMaxPct}% RH</span>
        <span style={{ color: "#64748b" }}>{ar ? "أي «لا» أو قراءة خارج الحد تحتاج إجراء تصحيحي." : "Any “No” or reading over the limit needs a corrective action."}</span>
        <span style={{ marginInlineStart: "auto", fontWeight: 800, color: issueCount ? "#b91c1c" : "#15803d" }}>
          {filledCount} {ar ? "قراءة" : filledCount === 1 ? "check" : "checks"}{issueCount ? ` · ⚠️ ${issueCount}` : ""}
        </span>
      </div>

      {/* Table (PhoneCards turns each row into a card on a narrow screen) */}
      <div style={{ overflowX: "auto", borderRadius: 14, border: "1px solid #dbe3f4", boxShadow: "0 6px 18px rgba(30,58,138,.07)" }}>
        <table style={{ width: "100%", minWidth: 1080, borderCollapse: "collapse", tableLayout: "fixed", fontSize: 13 }}>
          <colgroup>
            <col style={{ width: 54 }} />
            <col style={{ width: 92 }} /><col style={{ width: 92 }} />
            <col style={{ width: 92 }} /><col style={{ width: 92 }} />
            <col style={{ width: 112 }} /><col style={{ width: 112 }} /><col style={{ width: 112 }} />
            <col style={{ width: 200 }} />
            <col style={{ width: 150 }} />
            <col style={{ width: 56 }} />
          </colgroup>
          <thead>
            <tr>
              <th style={thBase} rowSpan={2}>SL</th>
              <th style={thAM} colSpan={2}>☀️ 8:00 AM</th>
              <th style={thPM} colSpan={2}>🌤️ 2:00 PM</th>
              <th style={thBase} rowSpan={2}>Items Stacked{"\n"}on Shelves</th>
              <th style={thBase} rowSpan={2}>Proper{"\n"}Labelling</th>
              <th style={thBase} rowSpan={2}>Clean</th>
              <th style={thBase} rowSpan={2}>Corrective Action</th>
              <th style={thBase} rowSpan={2}>Monitored By</th>
              <th style={thBase} rowSpan={2}>—</th>
            </tr>
            <tr>
              <th style={thAM}>Temp (°C)</th>
              <th style={thAM}>Humidity (%)</th>
              <th style={thPM}>Temp (°C)</th>
              <th style={thPM}>Humidity (%)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => {
              const problem = rowProblem(r);
              const needCa = !!problem && !String(r.correctiveAction || "").trim();
              return (
                <tr key={r._rowId || idx} style={{ background: problem ? "#fef2f2" : idx % 2 ? "#f8fafc" : "#fff" }}>
                  <td style={td} title={r._src === "qr" ? "Saved from a phone" : ""}>
                    <span style={{ display: "inline-grid", placeItems: "center", width: 30, height: 30, borderRadius: 999, background: problem ? "#dc2626" : "#1e3a8a", color: "#fff", fontWeight: 900 }}>{idx + 1}</span>
                    {r._src === "qr" && <div style={{ fontSize: 11, marginTop: 2 }}>📱</div>}
                  </td>
                  <td style={td}><input type="number" step="0.1" inputMode="decimal" value={r.tempAM} onChange={(e) => updateRow(idx, { tempAM: e.target.value })} style={numInput(outOfLimit(r.tempAM, "temp"))} placeholder="°C" /></td>
                  <td style={td}><input type="number" step="0.1" inputMode="decimal" value={r.humidityAM} onChange={(e) => updateRow(idx, { humidityAM: e.target.value })} style={numInput(outOfLimit(r.humidityAM, "hum"))} placeholder="%" /></td>
                  <td style={td}><input type="number" step="0.1" inputMode="decimal" value={r.tempPM} onChange={(e) => updateRow(idx, { tempPM: e.target.value })} style={numInput(outOfLimit(r.tempPM, "temp"))} placeholder="°C" /></td>
                  <td style={td}><input type="number" step="0.1" inputMode="decimal" value={r.humidityPM} onChange={(e) => updateRow(idx, { humidityPM: e.target.value })} style={numInput(outOfLimit(r.humidityPM, "hum"))} placeholder="%" /></td>
                  <td style={td}><TwoChoice value={r.stacked} onChange={(v) => updateRow(idx, { stacked: v })} options={yesNo} /></td>
                  <td style={td}><TwoChoice value={r.properLabel} onChange={(v) => updateRow(idx, { properLabel: v })} options={yesNo} /></td>
                  <td style={td}><TwoChoice value={r.clean} onChange={(v) => updateRow(idx, { clean: v })} options={yesNo} /></td>
                  <td style={td}>
                    <input type="text" value={r.correctiveAction} onChange={(e) => updateRow(idx, { correctiveAction: e.target.value })}
                      style={textInput(needCa)} placeholder={problem ? (ar ? "مطلوب: الإجراء التصحيحي" : "Required: corrective action") : ""} title={problem} />
                  </td>
                  <td style={td}>
                    <EmpNoCell
                      empNo={r.monitoredByEmpNo}
                      name={r.monitoredBy}
                      finder={staff}
                      onChange={({ empNo, name }) => updateRow(idx, { monitoredByEmpNo: empNo, monitoredBy: name })}
                    />
                  </td>
                  <td style={td}>
                    <button type="button" onClick={() => removeRow(idx)} title={ar ? "حذف السطر" : "Delete this row"} style={{ width: 40, height: 40, borderRadius: 10, border: "1px solid #fecaca", background: "#fff", color: "#dc2626", fontWeight: 900, cursor: "pointer" }}>🗑</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: 10 }}>
        <button type="button" onClick={addRow} style={btn("#0ea5e9")}>＋ {ar ? "إضافة سطر" : "Add Row"}</button>
      </div>

      <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />

      <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap", alignItems: "center" }}>
        <button onClick={handleSave} disabled={saving || day.loading || dateStatus.blocked} style={btn("#2563eb")}>
          {saving ? "Saving…" : day.editing ? "Update Dry Store Record" : "Save Dry Store Record"}
        </button>
        <DayStatus day={day} />
      </div>
    </div>
  );
}
