// src/pages/monitor/branches/pos11/POS11TemperatureInput.jsx
import React, { useMemo, useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { queuedMessage } from "../../../../utils/reportOutbox";
import { loadDay, quickIdsOf, saveBranchDay, stripSavedRows, stripSavedValue, stripSavedList, isSheetFiled } from "../_shared/branchTempDay";
import TemperatureMatchingReport, { makePV, countValidMatches, MIN_MATCHES } from "../_shared/TemperatureMatchingReport";
import CalibrationExpiryBadge, { useCalibrations } from "../../../haccp-iso/Calibration/CalibrationExpiryBadge";
import { CALIB_LOGS } from "../../../haccp-iso/Calibration/calibrationLink";
import { notify } from '../../../../utils/notify';
import { useReportFormRef } from "../_shared/reportRules";
import { localDate } from "../qcs/coolerQuick";
import useCoolerStatus from "../_shared/coolerStatus/useCoolerStatus";
import { CoolerStatusBar } from "../_shared/coolerStatus/CoolerStatusUI";
import { isIdleDay, isOffSlot, isOut, isChillerName } from "../_shared/coolerStatus/coolerStatusCore";

const CALIB_BRANCH = "Al Ain Butchery";

const API_BASE =
  process.env.REACT_APP_API_URL || "https://inspection-server-4nvj.onrender.com";

/* ===== Draft (localStorage) ===== */
const DRAFT_KEY = "pos11_temperature_draft_v2";
const loadDraft = () => {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

// Times ("Corrective Action" kept in payload for compatibility, not shown as a column)
const times = ["8:00 AM", "12:00 PM", "4:00 PM", "8:00 PM", "Corrective Action"];
const gridTimes = times.filter((t) => t !== "Corrective Action");
const DEFAULT_MATCH_TIME = gridTimes[Math.floor(gridTimes.length / 2)] || gridTimes[0];

// POS 11 units
const defaultRows = [
  "Display Chiller 1",
  "Display Chiller 2",
  "Display Chiller 3",
  "Vertical Display Chiller",
  "Dairy Chiller",
  "Production Room",
  "Storage Chiller",
  "Horizontal Freezer",
  "Display Freezer",
];

// Row classifiers (used by KPI)

// KPI helper (chillers/coolers only, 0–5°C)
function calculateKPI(rows) {
  const all = [];
  let out = 0;
  for (const r of rows) {
    if (!isChillerName(r.name)) continue;
    for (const [key, v] of Object.entries(r.temps || {})) {
      if (key === "Corrective Action" || isOffSlot(r, key)) continue;
      const n = Number(v);
      if (v !== "" && !isNaN(n)) {
        all.push(n);
        if (isOut(r, n, { min: 0, max: 5 })) out += 1;
      }
    }
  }
  const avg = all.length ? (all.reduce((a, b) => a + b, 0) / all.length).toFixed(2) : "—";
  const min = all.length ? Math.min(...all) : "—";
  const max = all.length ? Math.max(...all) : "—";
  return { avg, min, max, out };
}

/* ===== Date helpers ===== */
const toISODate = (s) => {
  try {
    if (!s) return "";
    const m = String(s).match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1] : "";
  } catch {
    return "";
  }
};

/** The row of a unit added from the app. */
const blankRow = (a) => ({ name: a.label, temps: {}, remarks: "" });

export default function POS11TemperatureInput() {
  const FORM_NO = useReportFormRef("pos11_temperature", "FS-QM/REC/TMP");
  const calibrations = useCalibrations();
  const [coolers, setCoolers] = useState(() => {
    const d = loadDraft();
    return Array.isArray(d.coolers) && d.coolers.length
      ? d.coolers
      : Array.from({ length: defaultRows.length }, (_, i) => ({ name: defaultRows[i], temps: {}, remarks: "" }));
  });
  const [productVerifications, setProductVerifications] = useState(() => {
    const d = loadDraft();
    return Array.isArray(d.productVerifications) ? d.productVerifications : [];
  });
  const [reportDate, setReportDate] = useState(() => loadDraft().reportDate || "");
  const [checkedBy, setCheckedBy] = useState(() => loadDraft().checkedBy || "");
  const [verifiedBy, setVerifiedBy] = useState(() => loadDraft().verifiedBy || "");
  const [opMsg, setOpMsg] = useState("");

  // Duplicate-day check state
  const [dateBusy, setDateBusy] = useState(false);
  const [dateTaken, setDateTaken] = useState(false);
  const [dateError, setDateError] = useState("");

  /* Paused / out-of-service coolers: `live` is the sheet's rows with each
     unit's status for the day (hours it was off are not judged). */
  const cs = useCoolerStatus("pos11_temperature");
  const day = toISODate(reportDate) || localDate();
  const live = useMemo(() => cs.withStatus(coolers, day, gridTimes), [cs, coolers, day]);
  // Renamed units take their new name, units added from the app join the sheet.
  const { sync } = cs;
  useEffect(() => { setCoolers((prev) => sync(prev, day, blankRow)); }, [sync, coolers, day]);
  const sameUnit = useRef(cs.same);
  sameUnit.current = cs.same;

  const kpi = useMemo(() => calculateKPI(live), [live]);

  /* 📱 Phone readings (QR on each unit) land on the day's record, so a date
     that already has one is OPENED and saved as an update (_shared/branchTempDay). */
  const seenRef = useRef(new Set());
  const [editingDay, setEditingDay] = useState(false);
  // The day's record holds phone readings only — not filed until the sheet is saved.
  const [phoneOnly, setPhoneOnly] = useState(false);
  // The saved record of the date on screen — its values are the server's, not
  // typed work, so they stay out of the draft and out of the next date.
  const savedRef = useRef(null);

  /* ✅ Auto-save draft */
  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          coolers: stripSavedRows("grid", coolers, savedRef.current, sameUnit.current),
          productVerifications: stripSavedList(productVerifications, savedRef.current?.productVerifications),
          reportDate,
          checkedBy: stripSavedValue(checkedBy, savedRef.current?.checkedBy),
          verifiedBy: stripSavedValue(verifiedBy, savedRef.current?.verifiedBy),
          ts: Date.now(),
        })
      );
    } catch (err) { console.warn("POS11TemperatureInput.jsx: ignored error", err); }
  }, [coolers, productVerifications, reportDate, checkedBy, verifiedBy]);

  const setTemp = (rowIdx, time, value) => {
    setCoolers((prev) => {
      const next = [...prev];
      next[rowIdx] = { ...next[rowIdx], temps: { ...next[rowIdx].temps, [time]: value } };
      return next;
    });
  };
  const setRemarks = (rowIdx, value) => {
    setCoolers((prev) => {
      const next = [...prev];
      next[rowIdx] = { ...next[rowIdx], remarks: value, temps: { ...next[rowIdx].temps, ["Corrective Action"]: value } };
      return next;
    });
  };

  /* ---- Product matching handlers ---- */
  const addPV = (storageKey) => setProductVerifications((prev) => [...prev, makePV(storageKey, DEFAULT_MATCH_TIME)]);
  const updatePV = (idx, key, value) =>
    setProductVerifications((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        if (key === "__product") return { ...r, productName: value.description, itemCode: value.item_code };
        return { ...r, [key]: value };
      })
    );
  const removePV = (idx) => setProductVerifications((prev) => prev.filter((_, i) => i !== idx));

  /* ===================== Duplicate-day prevention ===================== */
  useEffect(() => {
    let abort = false;
    // A new date starts from what the user typed, never from the previous
    // day's saved readings (they used to make an empty day look filled in).
    const prevDay = savedRef.current;
    savedRef.current = null;
    if (prevDay) {
      setCoolers((prev) => stripSavedRows("grid", prev, prevDay, sameUnit.current));
      setProductVerifications((prev) => stripSavedList(prev, prevDay.productVerifications));
      setCheckedBy((prev) => stripSavedValue(prev, prevDay.checkedBy));
      setVerifiedBy((prev) => stripSavedValue(prev, prevDay.verifiedBy));
    }
    async function checkDuplicate() {
      const d = toISODate(reportDate);
      setDateError("");
      setDateTaken(false);
      if (!d) return;
      setDateBusy(true);
      try {
        // Targeted read: the server matches the business date itself and sends
        // back at most one row. Asking for the type alone became limit=5000 on
        // the way out, so the whole archive arrived with full payloads just to
        // answer whether this day was already filed. The type already names the
        // branch, so the branch comparison is dropped with it.
        const res = await fetch(
          `${API_BASE}/api/reports?type=pos11_temperature&reportDate=${encodeURIComponent(d)}`,
          { cache: "no-store" }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const arr = Array.isArray(json) ? json : json?.data || json?.items || json?.rows || [];
        const exists = arr.length > 0;
        if (!abort) {
          setDateTaken(false);
          setEditingDay(exists);
          setPhoneOnly(exists && !isSheetFiled(arr[0]?.payload));
          if (exists) {
            const p = arr[0]?.payload || {};
            seenRef.current = quickIdsOf(p);
            savedRef.current = p;
            setCoolers((prev) => {
              const { rows } = loadDay("grid", prev, p, sameUnit.current);
              return rows.length ? rows : prev;
            });
            setProductVerifications((prev) => (prev.length ? prev : Array.isArray(p.productVerifications) ? p.productVerifications : []));
            setCheckedBy((prev) => prev || p.checkedBy || "");
            setVerifiedBy((prev) => prev || p.verifiedBy || "");
          } else {
            seenRef.current = new Set();
          }
        }
      } catch (e) {
        if (!abort) {
          setDateError("⚠️ Failed to check for an existing report for this day. Try again later.");
          setDateTaken(false);
        }
      } finally {
        if (!abort) setDateBusy(false);
      }
    }
    checkDuplicate();
    return () => { abort = true; };
  }, [reportDate]);

  /* ===== Save ===== */
  const handleSave = useCallback(async () => {
    if (!reportDate) { notify("⚠️ Please choose the report date first."); return; }
    if (!checkedBy.trim() || !verifiedBy.trim()) { notify("⚠️ Checked By and Verified By are required"); return; }
    const matchCount = countValidMatches(productVerifications);
    if (matchCount < MIN_MATCHES && !isIdleDay(live)) {
      notify(`⚠️ At least ${MIN_MATCHES} product matches (product + temperature) are required before saving. You currently have ${matchCount}.`);
      return;
    }
    try {
      setOpMsg("⏳ Saving...");
      const now = await cs.latest(); // a unit may have been renamed or paused meanwhile
      const payload = {
        branch: "POS 11",
        coolers: now.withStatus(now.sync(coolers, day, blankRow), day, gridTimes, { until: Date.now() }),
        productVerifications,
        times,
        reportDate: toISODate(reportDate),
        date: toISODate(reportDate),
        checkedBy,
        verifiedBy,
        savedAt: Date.now(),
        unique_key: `pos11_temperature_${toISODate(reportDate)}`,
      };
      // The day's record is updated when it exists (phone readings merged in).
      const d = toISODate(reportDate);
      const r = await saveBranchDay({
        shape: "grid", type: "pos11_temperature", reporter: "pos11", reportDate: d, payload,
        seenIds: seenRef.current, sameUnit: now.same, label: `POS 11 Temperature ${d}`,
      });
      seenRef.current = r.seenIds;
      savedRef.current = { ...payload, coolers: Array.isArray(r.rows) ? r.rows : payload.coolers };
      if (Array.isArray(r.rows)) setCoolers(r.rows);
      setEditingDay(true);
      setPhoneOnly(false);
      try { localStorage.removeItem(DRAFT_KEY); } catch (err) { console.warn("POS11TemperatureInput.jsx: ignored error", err); }
      setOpMsg(r.queued ? queuedMessage("en") : r.updated ? "✅ Saved — the day's report was updated." : "✅ Saved successfully!");
    } catch (e) {
      console.error(e);
      setOpMsg(`❌ Failed to save. ${e?.message || ""}`);
    } finally {
      setTimeout(() => setOpMsg(""), 4000);
    }
  }, [reportDate, checkedBy, verifiedBy, dateTaken, coolers, productVerifications, cs, day, live]);

  /* ===== Progress indicator ===== */
  const getCompletionPercentage = () => {
    const totalFields = coolers.length * gridTimes.length;
    if (!totalFields) return 0;
    const filledFields = coolers.reduce((acc, c) => acc + gridTimes.filter((t) => (c.temps?.[t] ?? "") !== "").length, 0);
    return Math.round((filledFields / totalFields) * 100);
  };

  return (
    <div style={{ background: "linear-gradient(120deg, #f6f8fa 65%, #e8daef 100%)", padding: "1.5rem", borderRadius: "14px", boxShadow: "0 4px 18px #d2b4de44" }}>
      {/* Document header */}
      <table style={topTable}>
        <tbody>
          <tr>
            <td rowSpan={4} style={{ ...tdHeader, width: 140, textAlign: "center" }}>
              <div style={{ fontWeight: 900, color: "#a00", fontSize: 14, lineHeight: 1.2 }}>AL<br />MAWASHI</div>
            </td>
            <td style={tdHeader}><b>Document Title:</b> Temperature Control Record</td>
            <td style={tdHeader}><b>Document No:</b> {FORM_NO}</td>
          </tr>
          <tr>
            <td style={tdHeader}><b>Issue Date:</b> 05/02/2020</td>
            <td style={tdHeader}><b>Revision No:</b> 0</td>
          </tr>
          <tr>
            <td style={tdHeader}><b>Area:</b> POS 11</td>
            <td style={tdHeader}><b>Issued by:</b> MOHAMAD ABDULLAH</td>
          </tr>
          <tr>
            <td style={tdHeader}><b>Controlling Officer:</b> Quality Controller</td>
            <td style={tdHeader}><b>Approved by:</b> Hussam O. Sarhan</td>
          </tr>
        </tbody>
      </table>

      <div style={band1}>TRANS EMIRATES LIVESTOCK MEAT TRADING LLC</div>
      <div style={band2}>TEMPERATURE CONTROL CHECKLIST (CCP)</div>

      {/* Date */}
      <div style={{ margin: "8px 0 10px", display: "flex", justifyContent: "flex-end", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <Link to="/monitor/branch-temp/pos11" style={{ marginInlineEnd: "auto", background: "#2563eb", color: "#fff", borderRadius: 8, padding: "6px 12px", fontWeight: 800, textDecoration: "none" }}>📱 Phone entry & QR</Link>
        <label style={{ fontWeight: 600 }}>📅 Date:</label>
        <input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #9aa4ae", background: "#fff" }} />
        {reportDate && (
          <>
            {dateBusy && <span style={{ color: "#6b7280", fontWeight: 600 }}>Checking…</span>}
            {!dateBusy && editingDay && phoneOnly && !dateError && <span style={{ color: "#b45309", fontWeight: 700 }}>📱 Phone readings only — this day is NOT filed until you save the sheet</span>}
            {!dateBusy && editingDay && !phoneOnly && !dateError && <span style={{ color: "#1d4ed8", fontWeight: 700 }}>📝 This day's report is open — saving updates it</span>}
            {!dateBusy && !editingDay && !dateError && <span style={{ color: "#065f46", fontWeight: 700 }}>✅ New report for this day</span>}
            {dateError && <span style={{ color: "#b45309", fontWeight: 700 }}>{dateError}</span>}
          </>
        )}
      </div>

      {/* Progress */}
      <div style={{ width: "100%", height: 8, background: "#e5e7eb", borderRadius: 4, overflow: "hidden", marginBottom: 12 }}>
        <div style={{ width: `${getCompletionPercentage()}%`, height: "100%", background: "linear-gradient(90deg, #10b981, #059669)", transition: "width 0.3s ease" }} />
      </div>
      <div style={{ textAlign: "center", fontSize: "0.85rem", color: "#6b7280", marginBottom: 8 }}>📊 Progress: {getCompletionPercentage()}% Complete</div>

      {/* Instructions */}
      <div style={rulesBox}>
        <div>1. If the cooler temp is +5°C or more – corrective action should be taken.</div>
        <div>2. If the loading area is more than +16°C – corrective action should be taken.</div>
        <div>3. If the preparation area is more than +10°C – corrective action should be taken.</div>
        <div style={{ marginTop: 6 }}><b>Note (Freezers):</b> acceptable range -25°C to -12°C.</div>
        <div style={{ marginTop: 6 }}><b>Corrective action:</b> Transfer the meat to another cold room and call maintenance department to check and solve the problem.</div>
      </div>

      {/* Cards: temperatures + integrated product matching */}
      <div style={{ marginTop: 6 }}>
        <h4 style={{ color: "#2980b9", margin: "0 0 4px", fontWeight: 900, textAlign: "center" }}>Temperatures & Product Matching</h4>
        <CoolerStatusBar cs={cs} units={live.map((c) => ({ key: c.name, label: c.name }))} />
        <TemperatureMatchingReport
          units={live}
          cs={cs}
          unitBadge={(unit) => (
            <CalibrationExpiryBadge records={calibrations} branch={CALIB_BRANCH} log={CALIB_LOGS[CALIB_BRANCH].log} unitKey={unit?.name} label={unit?.name} />
          )}
          times={gridTimes}
          productVerifications={productVerifications}
          onTemp={setTemp}
          onRemarks={setRemarks}
          onAddPV={addPV}
          onUpdatePV={updatePV}
          onRemovePV={removePV}
        />
      </div>

      {/* KPI + Checked/Verified + Save */}
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, marginTop: 12, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ fontWeight: 700 }}>
          KPI — Avg: {kpi.avg}°C | Min: {kpi.min}°C | Max: {kpi.max}°C | Out-of-range: {kpi.out}
          <span style={{ marginInlineStart: 10, fontWeight: 600, color: "#374151" }}>(Chillers/Coolers only)</span>
        </div>

        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontWeight: 700 }}>Checked By:-</span>
            <input value={checkedBy} onChange={(e) => setCheckedBy(e.target.value)} placeholder="Enter name" style={miniInput} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontWeight: 700 }}>Verified By:-</span>
            <input value={verifiedBy} onChange={(e) => setVerifiedBy(e.target.value)} placeholder="Enter name" style={miniInput} />
          </div>
          <button onClick={handleSave} style={{ ...saveBtn, opacity: dateTaken ? 0.6 : 1, pointerEvents: dateTaken ? "none" : "auto" }} title={dateTaken ? "Only one report per day is allowed" : "Save to Server"}>
            💾 Save to Server
          </button>
        </div>
      </div>

      {opMsg && (
        <div style={{ marginTop: 10, fontWeight: 700, color: opMsg.startsWith("❌") ? "#b91c1c" : "#065f46" }}>{opMsg}</div>
      )}
    </div>
  );
}

/* ==== Styles ==== */
const topTable = { width: "100%", borderCollapse: "collapse", marginBottom: "8px", fontSize: "0.9rem", border: "1px solid #9aa4ae", background: "#f8fbff" };
const tdHeader = { border: "1px solid #9aa4ae", padding: "6px 8px", verticalAlign: "middle" };
const band1 = { width: "100%", textAlign: "center", background: "#bfc7cf", color: "#2c3e50", fontWeight: 700, padding: "6px 4px", border: "1px solid #9aa4ae", borderTop: "none" };
const band2 = { width: "100%", textAlign: "center", background: "#dde3e9", color: "#2c3e50", fontWeight: 700, padding: "6px 4px", border: "1px solid #9aa4ae", borderTop: "none", marginBottom: "8px" };
const rulesBox = { border: "1px solid #9aa4ae", background: "#f1f5f9", padding: "8px 10px", fontSize: "0.92rem", marginBottom: "10px" };
const miniInput = { border: "1px solid #aaa", borderRadius: 6, padding: "4px 8px", minWidth: 160, background: "#fff" };
const saveBtn = { background: "linear-gradient(180deg,#10b981,#059669)", color: "#fff", border: "none", padding: "10px 18px", borderRadius: 10, cursor: "pointer", fontWeight: 800, fontSize: "0.95rem", boxShadow: "0 6px 14px rgba(16,185,129,.3)" };
