// src/pages/monitor/branches/pos15/POS15EquipmentInspectionSanitizingLogView.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import API_BASE from "../../../../config/api";
import { canEdit, canDelete, canWrite } from "../../../../utils/perms";
import SignatureName from "../../../shared/SignatureName";
import { IsoShell, ISO_UI, DateTreeSidebar, SidebarLayout, EmptyState, recordTreeItems } from "../_shared/branchViewKit";
import { listReportDates, getReportRowByDate, getReportById, reportDateOf } from "../_shared/reportApi";
import { escapeHtml } from "../../../../utils/escapeHtml";
import { notify } from '../../../../utils/notify';
import { useRecordFormRef } from "../_shared/reportRules";

const DEFAULT_TYPE   = "pos15_equipment_inspection";
const DEFAULT_BRANCH = "POS 15";

const SLOTS = [
  { key: "s_8_9_AM",  label: "8-9 AM" },
  { key: "s_12_1_PM", label: "12-1 PM" },
  { key: "s_4_5_PM",  label: "4-5 PM" },
  { key: "s_8_9_PM",  label: "8-9 PM" },
  { key: "s_12_1_AM", label: "12-1 AM" },
];

const safe = (v) => v ?? "";
const getId = (r) => r?.id || r?._id || r?.payload?.id || r?.payload?._id;

function normYMD(s) {
  const str = String(s || "").trim();
  if (!str) return null;
  const iso = /^\d{4}-\d{2}$/.test(str) ? `${str}-01` : str;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const y = String(d.getFullYear());
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return { y, m, d: dd, iso: `${y}-${m}-${dd}` };
}

function emptyRow() {
  const base = { equipment: "", freeFromDamage: "", freeFromBrokenPieces: "", correctiveAction: "", checkedByRow: "" };
  SLOTS.forEach(s => (base[s.key] = ""));
  return base;
}

const theadRow = { background: "#0ea5e9" };
const thCell = { border: "1px solid rgba(255,255,255,0.30)", padding: "6px 4px", textAlign: "center", whiteSpace: "pre-line", fontWeight: 800, background: "transparent", color: "#fff" };
const tdCell = { border: "1px solid #e2e8f0", padding: "6px 4px", textAlign: "center", verticalAlign: "middle" };
const gridStyle = { width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontSize: 13 };

export default function POS15EquipmentInspectionSanitizingLogView({
  reportType = DEFAULT_TYPE,
  branch = DEFAULT_BRANCH,
  reporter = "pos15",
} = {}) {
  const sheetRef = useRef(null);
  const fileInputRef = useRef(null);

  const todayDubai = useMemo(() => {
    try { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }); }
    catch { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
  }, []);

  const [date, setDate] = useState(""); // empty = nothing open until a date is picked
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [record, setRecord] = useState(null);
  const FORM_REF = useRecordFormRef("pos15_equipment_inspection", record?.payload, "FSMS/BR/F17");
  const [editing, setEditing] = useState(false);
  const [editRows, setEditRows] = useState([]);
  const [allDates, setAllDates] = useState([]);
  // One tree item per record: a day with two records used to open only the
  // newest. pickedId = the record chosen in the tree ("" = newest of `date`).
  const [index, setIndex] = useState([]);
  const [pickedId, setPickedId] = useState("");

  async function fetchAllDates() {
    try {
      // Lightweight index (dates only, no payloads); the record loads on demand.
      const rows = await listReportDates(reportType);
      const uniq = Array.from(new Set(rows.map((r) => reportDateOf(r)).filter(Boolean)))
        .sort((a, b) => String(b).localeCompare(String(a)));
      setAllDates(uniq);
      setIndex(rows);
      // Nothing opens by default; the user picks a date from the tree.
    } catch (e) { console.warn("Failed to fetch dates", e); }
  }

  async function fetchRecord(d = date, id = pickedId) {
    setLoading(true); setErr(""); setRecord(null); setEditRows([]);
    try {
      let match = id ? await getReportById(id).catch(() => null) : null;
      if (!match) match = await getReportRowByDate(reportType, d);
      if (match?.payload) match.payload.formRef = FORM_REF;
      setRecord(match);
      const rows = match?.payload?.entries ?? [];
      setEditRows(rows.length ? JSON.parse(JSON.stringify(rows)) : [emptyRow()]);
      setEditing(false);
    } catch (e) { console.error(e); setErr("Failed to fetch data."); }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchAllDates(); }, []);
  useEffect(() => { if (date) fetchRecord(date, pickedId); }, [date, pickedId]);

  const treeItems = useMemo(() => recordTreeItems(index, (r) => normYMD(reportDateOf(r))?.iso), [index]);

  const askPass = (label = "") => (window.prompt(`${label}\nEnter password:`) || "") === "9999";

  function toggleEdit() {
    if (editing) { setEditing(false); setEditRows(record?.payload?.entries || []); return; }

    setEditRows(record?.payload?.entries ? JSON.parse(JSON.stringify(record.payload.entries)) : [emptyRow()]);
    setEditing(true);
  }

  async function saveEdit() {
    if (!askPass("Save changes")) return notify("❌ Wrong password");
    if (!record) return;
    for (const r of editRows) {
      const risky = r.freeFromDamage === "No" || r.freeFromBrokenPieces === "No" || SLOTS.some((s) => r[s.key] === "✗");
      if (risky && !String(r.correctiveAction || "").trim()) { notify("هناك صف به (✗ أو No) بدون Corrective Action."); return; }
    }
    const rid = getId(record);
    const payload = { ...(record?.payload || {}), formRef: FORM_REF, branch, reportDate: record?.payload?.reportDate, entries: editRows, savedAt: Date.now() };
    try {
      setLoading(true);
      if (rid) { try { await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, { method: "DELETE" }); } catch (e) { console.warn("DELETE ignored:", e); } }
      const postRes = await fetch(`${API_BASE}/api/reports`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reporter, type: reportType, payload }) });
      if (!postRes.ok) throw new Error(`HTTP ${postRes.status}`);
      notify("✅ Changes saved"); setEditing(false); await fetchRecord(payload.reportDate, ""); await fetchAllDates();
    } catch (e) { console.error(e); notify("❌ Saving failed.\n" + String(e?.message || e)); }
    finally { setLoading(false); }
  }

  async function handleDelete() {
    if (!record) return;
    if (!askPass("Delete confirmation")) return notify("❌ Wrong password");
    if (!window.confirm("Are you sure you want to delete this report?")) return;
    const rid = getId(record);
    if (!rid) return notify("⚠️ Missing record id.");
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      notify("✅ Deleted"); await fetchAllDates();
      const next = allDates.find((d) => d !== record?.payload?.reportDate) || todayDubai;
      setPickedId(""); setDate(next);
    } catch (e) { console.error(e); notify("❌ Delete failed."); }
    finally { setLoading(false); }
  }

  function exportJSON() {
    if (!record) return;
    const out = { type: reportType, payload: { ...record.payload, formRef: FORM_REF } };
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `POS15_EquipmentInspection_${record?.payload?.reportDate || date}.json`; a.click(); URL.revokeObjectURL(a.href);
  }

  async function exportXLSX() {
    try {
      const ExcelJS = (await import("exceljs")).default;
      const p = record?.payload || {}; const rows = Array.isArray(p.entries) ? p.entries : []; const reportDate = p.reportDate || date;
      const HEADERS = ["Equipment's", "Free from damage (yes/no)", "Free from broken metal/plastic pieces (yes/no)", ...SLOTS.map((s) => s.label), "Corrective Action (if any)", "Checked by"];
      const lastCol = HEADERS.length; const BLUE = "1F3B70"; const SKY = "E9F0FF"; const HEAD = "F5F8FF"; const BLACK = "000000";
      const thinBorder = { top: { style: "thin", color: { argb: BLUE } }, left: { style: "thin", color: { argb: BLUE } }, bottom: { style: "thin", color: { argb: BLUE } }, right: { style: "thin", color: { argb: BLUE } } };
      const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet("Equipment Log", { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 } });
      ws.columns = [{ width: 40 }, { width: 18 }, { width: 32 }, ...SLOTS.map(() => ({ width: 10 })), { width: 28 }, { width: 14 }];
      ws.getRow(1).height = 26; ws.getRow(2).height = 26; ws.getRow(3).height = 24;
      ws.getCell(1, 9).value = `Form Ref: ${FORM_REF}`; ws.getCell(1, 10).value = `Branch: ${safe(p.branch || branch)}`;
      [ws.getCell(1, 9), ws.getCell(1, 10)].forEach((c) => { c.font = { bold: true, size: 11 }; c.alignment = { vertical: "middle" }; });
      ws.getCell(3, 9).value = `Section: ${safe(p.section || "")}`; ws.getCell(3, 10).value = `Date: ${safe(reportDate)}`;
      [ws.getCell(3, 9), ws.getCell(3, 10)].forEach((c) => { c.font = { bold: true, size: 11 }; c.alignment = { vertical: "middle" }; });
      ws.mergeCells(4, 1, 4, lastCol); const title = ws.getCell(4, 1); title.value = `AL MAWASHI — ${branch} | Equipment Inspection & Sanitizing Log`; title.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; title.font = { bold: true, size: 14, color: { argb: BLACK } };
      ws.mergeCells(5, 1, 5, lastCol); const band = ws.getCell(5, 1); band.value = "Sanitize every 4 hours"; band.alignment = { horizontal: "center", vertical: "middle" }; band.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SKY } }; band.font = { bold: true, color: { argb: BLUE } }; band.border = thinBorder;
      ws.mergeCells(6, 1, 6, lastCol); const legend = ws.getCell(6, 1); legend.value = "(LEGEND: (√) – For Satisfactory & (✗) – For Needs Improvement)"; legend.alignment = { horizontal: "center", vertical: "middle" }; legend.font = { size: 11 }; legend.border = thinBorder;
      const headerRowIdx = 7; HEADERS.forEach((txt, i) => { const cell = ws.getCell(headerRowIdx, i + 1); cell.value = txt; cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }; cell.font = { bold: true, color: { argb: BLUE } }; cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEAD } }; cell.border = thinBorder; ws.getRow(headerRowIdx).height = 28; });
      let rIdx = headerRowIdx + 1;
      const put = (r, c, v, align = "center") => { const cell = ws.getCell(r, c); cell.value = v; cell.alignment = { horizontal: align, vertical: "middle", wrapText: true }; cell.border = thinBorder; return cell; };
      if (!rows.length) { for (let c = 1; c <= lastCol; c++) put(rIdx, c, "—"); rIdx++; }
      else { rows.forEach((row) => { let c = 1; put(rIdx, c++, safe(row.equipment), "left"); put(rIdx, c++, safe(row.freeFromDamage)); put(rIdx, c++, safe(row.freeFromBrokenPieces)); SLOTS.forEach((s) => { const v = safe(row[s.key]); const cell = put(rIdx, c++, v); if (v === "√") cell.font = { bold: true, color: { argb: "166534" } }; if (v === "✗" || v === "X" || v === "x") cell.font = { bold: true, color: { argb: "B91C1C" } }; }); put(rIdx, c++, safe(row.correctiveAction), "left"); put(rIdx, c++, safe(row.checkedByRow), "center"); rIdx++; }); }
      rIdx += 1; ws.mergeCells(rIdx, 1, rIdx, Math.ceil(lastCol/2)); ws.mergeCells(rIdx, Math.ceil(lastCol/2)+1, rIdx, lastCol);
      const fLeft = ws.getCell(rIdx, 1); fLeft.value = `Checked by (footer): ${safe(p.checkedBy)}`; fLeft.alignment = { horizontal: "left", vertical: "middle" }; fLeft.border = thinBorder; fLeft.font = { bold: true };
      const fRight = ws.getCell(rIdx, Math.ceil(lastCol/2)+1); fRight.value = `Verified by: ${safe(p.verifiedBy)}`; fRight.alignment = { horizontal: "left", vertical: "middle" }; fRight.border = thinBorder; fRight.font = { bold: true };
      const buf = await wb.xlsx.writeBuffer(); const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `POS15_EquipmentInspection_${reportDate}.xlsx`; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { console.error(e); notify("⚠️ فشل إنشاء XLSX (ExcelJS).\n" + (e?.message || e)); }
  }

  async function importJSON(file) {
    if (!file) return;
    try {
      const text = await file.text(); const parsed = JSON.parse(text); const payload = parsed?.payload || parsed;
      if (!payload?.reportDate) throw new Error("Invalid payload: missing reportDate");
      payload.formRef = FORM_REF; setLoading(true);
      const res = await fetch(`${API_BASE}/api/reports`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reporter, type: reportType, payload }) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      notify("✅ Imported and saved"); setPickedId(""); setDate(payload.reportDate); await fetchAllDates(); await fetchRecord(payload.reportDate, "");
    } catch (e) { console.error(e); notify("❌ Invalid JSON or save failed"); }
    finally { if (fileInputRef.current) fileInputRef.current.value = ""; setLoading(false); }
  }

  function exportPDF() {
    if (!sheetRef.current || !record) return;
    const titleDate = record?.payload?.reportDate || date;
    const PRINT_CSS = `
      @page { size: A4 landscape; margin: 10mm; }
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { margin:0; font-family: Inter, Arial, sans-serif; color:#0f172a; }
      table { border-collapse: collapse; width:100%; }
      th, td { border:1.5px solid #94a3b8; padding:6px; font-size:11px; }
      thead th { background:#e2e8f0; font-weight:900; }
      tbody tr:nth-child(2n) td { background:#f8fafc; }
    `;
    const html = `<html><head><meta charset="utf-8"/><title>${escapeHtml(branch)} Equipment Inspection - ${escapeHtml(titleDate)}</title><style>${PRINT_CSS}</style></head><body>${sheetRef.current.outerHTML}</body></html>`;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.open(); w.document.write(html); w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 100);
  }

  const metaBadge = ISO_UI.metaBadge;

  return (
    <IsoShell
      icon="🧪"
      title={`Equipment Inspection & Sanitizing Log — ${branch}`}
      subtitle="View, search and export equipment inspection records"
      actions={
        <>
          {canEdit("daily") && <button onClick={toggleEdit} style={ISO_UI.btn(editing ? "secondary" : "violet")}>{editing ? "Cancel Edit" : "Edit"}</button>}
          {canEdit("daily") && editing && <button onClick={saveEdit} style={ISO_UI.btn("success")}>Save Changes</button>}
          {canDelete("daily") && <button onClick={handleDelete} style={ISO_UI.btn("danger", !record)} disabled={!record} data-delete-action="true">Delete</button>}
          <button onClick={exportXLSX} disabled={!record?.payload?.entries?.length} style={ISO_UI.btn("primary", !record?.payload?.entries?.length)}>Export XLSX</button>
          <button onClick={exportPDF} disabled={!record} style={ISO_UI.btn("secondary", !record)}>Export PDF</button>
          <button onClick={exportJSON} disabled={!record} style={ISO_UI.btn("secondary", !record)}>Export JSON</button>
          {canWrite("daily") && (
            <label style={{ ...ISO_UI.btn("success"), display: "inline-block" }}>
              Import JSON
              <input ref={fileInputRef} type="file" accept="application/json" onChange={(e) => importJSON(e.target.files?.[0])} style={{ display: "none" }} />
            </label>
          )}
        </>
      }
    >
      <SidebarLayout
        sidebarWidth={280}
        sidebar={
          <DateTreeSidebar
            items={treeItems}
            activeKey={pickedId || null}
            onPick={(it) => { setPickedId(String(getId(it.data) || "")); setDate(it.dateISO); }}
            loading={loading && !allDates.length}
          />
        }
      >
        {loading && <p>Loading…</p>}
        {err && <p style={{ color: "#b91c1c" }}>{err}</p>}
        {!loading && !err && !record && <EmptyState text="No report for this date." />}

        {record && (
          <div style={{ overflowX: "auto" }}>
            <div ref={sheetRef}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                <span style={metaBadge}><strong>Date:</strong> {safe(record.payload?.reportDate)}</span>
                <span style={metaBadge}><strong>Section:</strong> {safe(record.payload?.section)}</span>
                <span style={metaBadge}><strong>Form Ref:</strong> {FORM_REF}</span>
                <span style={metaBadge}><strong>Branch:</strong> {branch}</span>
              </div>

              <div style={{ ...ISO_UI.band, marginBottom: 6 }}>
                🧪 EQUIPMENT INSPECTION & SANITIZING LOG — {branch}
              </div>
              <div style={{ textAlign: "center", background: "#e0f2fe", border: "1px solid #e2e8f0", borderRadius: 8, padding: "5px 0", fontWeight: 700, fontSize: 13, color: "#0c4a6e", marginBottom: 4 }}>
                Sanitize every 4 hours
              </div>
              <div style={{ textAlign: "center", fontSize: 12, fontWeight: 600, color: "#334155", marginBottom: 10 }}>
                (LEGEND: (√) – For Satisfactory &nbsp; (✗) – For Needs Improvement)
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={gridStyle}>
                  <colgroup>
                    <col style={{ width: 280 }} /><col style={{ width: 140 }} /><col style={{ width: 160 }} />
                    {SLOTS.map((_, i) => <col key={i} style={{ width: 90 }} />)}
                    <col style={{ width: 220 }} /><col style={{ width: 140 }} />
                  </colgroup>
                  <thead>
                    <tr style={theadRow}>
                      <th style={thCell}>Equipment's</th>
                      <th style={thCell}>Free from{"\n"}damage{"\n"}(yes/no)</th>
                      <th style={thCell}>Free from{"\n"}broken metal/plastic pieces{"\n"}(yes/no)</th>
                      {SLOTS.map((s) => <th key={s.key} style={thCell}>{s.label}</th>)}
                      <th style={thCell}>Corrective{"\n"}Action{"\n"}(if any)</th>
                      <th style={thCell}>Checked{"\n"}by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!editing ? (
                      record.payload?.entries?.length ? (
                        record.payload.entries.map((r, idx) => (
                          <tr key={idx} style={{ background: idx % 2 ? "#f0f9ff" : "#fff" }}>
                            <td style={{ ...tdCell, textAlign: "left" }}>{safe(r.equipment)}</td>
                            <td style={tdCell}>{safe(r.freeFromDamage)}</td>
                            <td style={tdCell}>{safe(r.freeFromBrokenPieces)}</td>
                            {SLOTS.map((s) => (<td key={s.key} style={tdCell}>{safe(r[s.key])}</td>))}
                            <td style={{ ...tdCell, textAlign: "left" }}>{safe(r.correctiveAction)}</td>
                            <td style={tdCell}>{safe(r.checkedByRow)}</td>
                          </tr>
                        ))
                      ) : (
                        <tr><td style={{ ...tdCell, textAlign: "center" }} colSpan={3 + SLOTS.length + 2}>— No data —</td></tr>
                      )
                    ) : (
                      editRows.map((r, i) => {
                        const risky = r.freeFromDamage === "No" || r.freeFromBrokenPieces === "No" || SLOTS.some((s) => r[s.key] === "✗");
                        return (
                          <tr key={i}>
                            <td style={tdCell}>
                              <input value={r.equipment || ""} onChange={(e) => { const next = [...editRows]; next[i] = { ...next[i], equipment: e.target.value }; setEditRows(next); }} style={{ width: "100%", border: "1px solid #c7d2fe", borderRadius: 6, padding: "4px 6px" }} />
                            </td>
                            <td style={tdCell}>
                              <select value={r.freeFromDamage || ""} onChange={(e) => { const next = [...editRows]; next[i] = { ...next[i], freeFromDamage: e.target.value }; setEditRows(next); }} style={{ width: "100%", border: "1px solid #c7d2fe", borderRadius: 6, padding: "4px 6px" }}>
                                <option value=""></option><option value="Yes">Yes</option><option value="No">No</option>
                              </select>
                            </td>
                            <td style={tdCell}>
                              <select value={r.freeFromBrokenPieces || ""} onChange={(e) => { const next = [...editRows]; next[i] = { ...next[i], freeFromBrokenPieces: e.target.value }; setEditRows(next); }} style={{ width: "100%", border: "1px solid #c7d2fe", borderRadius: 6, padding: "4px 6px" }}>
                                <option value=""></option><option value="Yes">Yes</option><option value="No">No</option>
                              </select>
                            </td>
                            {SLOTS.map((s) => (
                              <td key={s.key} style={tdCell}>
                                <select value={r[s.key] || ""} onChange={(e) => { const next = [...editRows]; next[i] = { ...next[i], [s.key]: e.target.value }; setEditRows(next); }} style={{ width: "100%", border: "1px solid #c7d2fe", borderRadius: 6, padding: "4px 6px", background: r[s.key] === "√" ? "#e7f7ec" : r[s.key] === "✗" ? "#fde8e8" : "#fff" }} title="√ = Satisfactory, ✗ = Needs Improvement">
                                  <option value=""></option><option value="√">√</option><option value="✗">✗</option>
                                </select>
                              </td>
                            ))}
                            <td style={tdCell}>
                              <input value={r.correctiveAction || ""} onChange={(e) => { const next = [...editRows]; next[i] = { ...next[i], correctiveAction: e.target.value }; setEditRows(next); }} placeholder={risky ? "Required when ✗ or No" : ""} style={{ width: "100%", border: "1px solid #c7d2fe", borderRadius: 6, padding: "4px 6px", background: risky ? "#fff7ed" : "#fff" }} />
                            </td>
                            <td style={tdCell}>
                              <input value={r.checkedByRow || ""} onChange={(e) => { const next = [...editRows]; next[i] = { ...next[i], checkedByRow: e.target.value }; setEditRows(next); }} style={{ width: "100%", border: "1px solid #c7d2fe", borderRadius: 6, padding: "4px 6px" }} />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginTop: 12, fontSize: 12 }}>
                <div><strong>Checked by:</strong> <SignatureName name={safe(record.payload?.checkedBy)} underline={false} /></div>
                <div><strong>Verified by:</strong> <SignatureName name={safe(record.payload?.verifiedBy)} underline={false} /></div>
                <div><strong>Date:</strong> {safe(record.payload?.reportDate)}</div>
                <div><strong>Branch:</strong> {branch}</div>
              </div>
            </div>
          </div>
        )}
      </SidebarLayout>
    </IsoShell>
  );
}
