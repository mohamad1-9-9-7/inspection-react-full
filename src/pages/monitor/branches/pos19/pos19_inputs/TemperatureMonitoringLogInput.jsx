// src/pages/monitor/branches/pos19/pos19_inputs/TemperatureMonitoringLogInput.jsx
//
// Al Warqa Kitchen — coolers & freezer temperature (CCP), in the same design
// as the butcher shops (POS 10 / 11 / 15): one card per unit with its
// time-grid, remarks and the integrated product matching.
//
//   Units:  Cooler 1 · Cooler 2 · Cooler 3 · Freezer 1
//   Times:  every 3 hours from 8 AM (8 · 11 · 2 · 5) + closing check 7 PM
//
// The product matching (temperature of products inside each unit) replaces
// the chilled part of the retired "Food Temperature Verification Log".
//
// Record shape is now the butchers' "grid" ({ coolers, productVerifications,
// times }). Days saved before the change ({ entries }) still open in the
// viewer. Phone readings (QR on each unit) land on the same day record
// (_shared/branchTempDay + server branch-temp/reading).
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { queuedMessage } from "../../../../../utils/reportOutbox";
import { getReportRowByDate, payloadOf } from "../../_shared/reportApi";
import { loadDay, quickIdsOf, saveBranchDay, stripSavedRows, stripSavedValue, stripSavedList, isSheetFiled } from "../../_shared/branchTempDay";
import TemperatureMatchingReport, { makePV, countValidMatches, MIN_MATCHES } from "../../_shared/TemperatureMatchingReport";
import ReportHeader from "../_shared/AlMawashiHeader";
import useReportDateStatus from "../_shared/useReportDateStatus";
import { todayDubai, usePos19CheckedBy, SignOffFooter } from "../_shared/pos19EntryKit";
import CalibrationExpiryBadge, { useCalibrations } from "../../../../haccp-iso/Calibration/CalibrationExpiryBadge";
import { CALIB_LOGS } from "../../../../haccp-iso/Calibration/calibrationLink";
import { notify } from '../../../../../utils/notify';

import { useReportFormRef } from "../../_shared/reportRules";
import { localDate } from "../../qcs/coolerQuick";
import useCoolerStatus from "../../_shared/coolerStatus/useCoolerStatus";
import { CoolerStatusBar } from "../../_shared/coolerStatus/CoolerStatusUI";
import { isIdleDay, isOffSlot, isOut } from "../../_shared/coolerStatus/coolerStatusCore";
// Calibration records name this site "Al Warqa Kitchen" (old ones "Motor City", mapped in calibrationLink.js).
const CALIB_BRANCH = "Al Warqa Kitchen";

const TYPE     = "pos19_temperature_monitoring";
const BRANCH   = "POS 19";

/* Every 3 hours from 8 AM, then the closing check — keep in step with
   qcs/BranchTempQuick.jsx (pos19) and the server's BRANCH_TEMP slots. */
export const POS19_TIMES = ["8:00 AM", "11:00 AM", "2:00 PM", "5:00 PM", "7:00 PM"];
const TIMES = [...POS19_TIMES, "Corrective Action"];
export const POS19_UNITS = ["Cooler 1", "Cooler 2", "Cooler 3", "Freezer 1"];
const DEFAULT_MATCH_TIME = POS19_TIMES[1];

const isFreezer = (name = "") => /freez/i.test(String(name));
const blankUnits = () => POS19_UNITS.map((name) => ({ name, temps: {}, remarks: "" }));

/* ===== Draft (localStorage — a cache of unsaved typing only) ===== */
const DRAFT_KEY = "pos19_temperature_grid_draft_v1";
const loadDraft = () => {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

// KPI (coolers only, 0–5°C)
function calculateKPI(coolers) {
  const all = [];
  let out = 0;
  for (const c of coolers) {
    if (isFreezer(c.name)) continue;
    for (const [key, v] of Object.entries(c.temps || {})) {
      if (key === "Corrective Action" || isOffSlot(c, key)) continue;
      const n = Number(v);
      if (v !== "" && v != null && !isNaN(n)) {
        all.push(n);
        if (isOut(c, n, { min: 0, max: 5 })) out += 1;
      }
    }
  }
  const avg = all.length ? (all.reduce((a, b) => a + b, 0) / all.length).toFixed(2) : "—";
  const min = all.length ? Math.min(...all) : "—";
  const max = all.length ? Math.max(...all) : "—";
  return { avg, min, max, out, count: all.length };
}

/** The row of a unit added from the app. */
const blankRow = (a) => ({ name: a.label, temps: {}, remarks: "" });

export default function TemperatureMonitoringLogInput() {
  const FORM_REF = useReportFormRef("pos19_temperature_monitoring", "FS-QM/REC/TMP");
  const calibrations = useCalibrations();
  const [reportDate, setReportDate] = useState(() => loadDraft().reportDate || todayDubai());
  const [coolers, setCoolers] = useState(() => {
    const d = loadDraft();
    return Array.isArray(d.coolers) && d.coolers.length ? d.coolers : blankUnits();
  });
  const [productVerifications, setProductVerifications] = useState(() => {
    const d = loadDraft();
    return Array.isArray(d.productVerifications) ? d.productVerifications : [];
  });
  const [verifiedBy, setVerifiedBy] = useState(() => loadDraft().verifiedBy || "");
  const [saving, setSaving] = useState(false);
  const [opMsg, setOpMsg] = useState("");

  const sig = usePos19CheckedBy();
  const sigRef = useRef(sig);
  sigRef.current = sig;

  /* 📱 Phone readings land on the day's record, so a date that already has
     one is OPENED here and saved as an update (_shared/branchTempDay). */
  const [editingDay, setEditingDay] = useState(false);
  const [phoneOnly, setPhoneOnly] = useState(false);
  const seenRef = useRef(new Set());
  const savedRef = useRef(null);
  const dateStatus = useReportDateStatus(TYPE, reportDate, { editing: editingDay });
  const dateNote = phoneOnly
    ? { text: "📱 Phone readings only — this day is NOT filed until you save the sheet", tone: "warn" }
    : dateStatus.note;

  /* Paused / out-of-service units: `live` is the sheet's rows with each
     unit's status for the day (hours it was off are not judged). */
  const cs = useCoolerStatus(TYPE);
  const day = reportDate || localDate();
  const live = useMemo(() => cs.withStatus(coolers, day, POS19_TIMES), [cs, coolers, day]);
  // Renamed units take their new name, units added from the app join the sheet.
  const { sync } = cs;
  useEffect(() => { setCoolers((prev) => sync(prev, day, blankRow)); }, [sync, coolers, day]);
  const sameUnit = useRef(cs.same);
  sameUnit.current = cs.same;

  const kpi = useMemo(() => calculateKPI(live), [live]);

  useEffect(() => {
    let stop = false;
    setEditingDay(false);
    setPhoneOnly(false);
    seenRef.current = new Set();
    // A new date starts from what the user typed, never from the previous day's saved readings.
    const prevDay = savedRef.current;
    savedRef.current = null;
    if (prevDay) {
      setCoolers((prev) => stripSavedRows("grid", prev, prevDay, sameUnit.current));
      setProductVerifications((prev) => stripSavedList(prev, prevDay.productVerifications));
      sigRef.current.reset();
      setVerifiedBy((prev) => stripSavedValue(prev, prevDay.verifiedBy));
    }
    if (!reportDate) return undefined;
    getReportRowByDate(TYPE, reportDate)
      .then((row) => {
        if (stop || !row) return;
        const p = payloadOf(row) || {};
        seenRef.current = quickIdsOf(p);
        savedRef.current = p;
        // A day saved in the old layout (entries) has no grid to open.
        if (Array.isArray(p.coolers) && p.coolers.length) {
          setCoolers((prev) => {
            const { rows } = loadDay("grid", prev, p, sameUnit.current);
            return rows.length ? rows : prev;
          });
        }
        setProductVerifications((prev) => (prev.length ? prev : Array.isArray(p.productVerifications) ? p.productVerifications : []));
        if (!String(sigRef.current.empNo || "").trim()) sigRef.current.load(p);
        setVerifiedBy((prev) => prev || p.verifiedBy || "");
        setEditingDay(true);
        setPhoneOnly(!isSheetFiled(p));
      })
      .catch((err) => { console.warn("TemperatureMonitoringLogInput.jsx: ignored error", err); });
    return () => { stop = true; };
  }, [reportDate]);

  /* Draft: only what the user typed (saved values are the server's). */
  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          reportDate,
          coolers: stripSavedRows("grid", coolers, savedRef.current, sameUnit.current),
          productVerifications: stripSavedList(productVerifications, savedRef.current?.productVerifications),
          verifiedBy: stripSavedValue(verifiedBy, savedRef.current?.verifiedBy),
          ts: Date.now(),
        })
      );
    } catch (err) { console.warn("TemperatureMonitoringLogInput.jsx: ignored error", err); }
  }, [reportDate, coolers, productVerifications, verifiedBy]);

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
      next[rowIdx] = { ...next[rowIdx], remarks: value, temps: { ...next[rowIdx].temps, "Corrective Action": value } };
      return next;
    });
  };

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

  async function handleSave() {
    if (!reportDate) { notify("⚠️ Please choose the report date first."); return; }
    // An out-of-range reading needs the corrective action in that unit's remarks.
    for (const c of live) {
      const fz = isFreezer(c.name);
      const bad = POS19_TIMES.some((t) => {
        return !isOffSlot(c, t) && isOut(c, c.temps?.[t], fz ? { min: -25, max: -12 } : { min: 0, max: 5 });
      });
      if (bad && !String(c.remarks || "").trim()) {
        notify(`⚠️ ${c.name}: a reading is out of range — write the corrective action in its remarks.`);
        return;
      }
    }
    const matchCount = countValidMatches(productVerifications);
    if (matchCount < MIN_MATCHES && !isIdleDay(live)) {
      notify(`⚠️ At least ${MIN_MATCHES} product matches (product + temperature) are required before saving. You currently have ${matchCount}.`);
      return;
    }
    if (sig.errors.length) { notify("⚠️ " + sig.errors.join("\n")); return; }
    setSaving(true);
    try {
      setOpMsg("⏳ Saving...");
      const now = await cs.latest(); // a unit may have been renamed or paused meanwhile
      const payload = {
        branch: BRANCH,
        formRef: FORM_REF,
        layout: "grid",
        coolers: now.withStatus(now.sync(coolers, day, blankRow), day, POS19_TIMES, { until: Date.now() }),
        productVerifications,
        times: TIMES,
        reportDate,
        date: reportDate,
        ...sig.fields(),
        verifiedBy,
        savedAt: Date.now(),
        unique_key: `${TYPE}_${reportDate}`,
      };
      const r = await saveBranchDay({
        shape: "grid", type: TYPE, reporter: "pos19", reportDate, payload,
        seenIds: seenRef.current, sameUnit: now.same, label: `Al Warqa Kitchen Temperature ${reportDate}`,
      });
      seenRef.current = r.seenIds;
      savedRef.current = { ...payload, coolers: Array.isArray(r.rows) ? r.rows : payload.coolers };
      if (Array.isArray(r.rows)) setCoolers(r.rows);
      setEditingDay(true);
      setPhoneOnly(false);
      try { localStorage.removeItem(DRAFT_KEY); } catch (err) { console.warn("TemperatureMonitoringLogInput.jsx: ignored error", err); }
      setOpMsg(r.queued ? queuedMessage("en") : r.updated ? "✅ Saved — the day's report was updated." : "✅ Saved successfully!");
      dateStatus.refresh();
    } catch (e) {
      console.error(e);
      setOpMsg(`❌ Failed to save. ${e?.message || ""}`);
    } finally {
      setSaving(false);
      setTimeout(() => setOpMsg(""), 4000);
    }
  }

  return (
    <div style={{ background: "linear-gradient(120deg, #f6f8fa 65%, #e0f2fe 100%)", padding: "1.25rem", borderRadius: 14, boxShadow: "0 4px 18px #bae6fd55", color: "#0b1f4d" }}>
      <ReportHeader
        title="Temperature Control Record"
        subtitle="Coolers & Freezer — CCP"
        bilingual={false}
        fields={[
          { label: "Document No", value: FORM_REF },
          { label: "Branch", value: BRANCH },
          { label: "Section", value: "Kitchen" },
          { label: "Report Date", type: "date", value: reportDate, onChange: setReportDate, note: dateNote },
          { label: "Units", value: `${coolers.filter((c) => !isFreezer(c.name)).length} coolers + ${coolers.filter((c) => isFreezer(c.name)).length} freezer` },
        ]}
      />

      <div style={{ margin: "8px 0 10px", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <Link to="/monitor/branch-temp/pos19" style={{ background: "#2563eb", color: "#fff", borderRadius: 8, padding: "6px 12px", fontWeight: 800, textDecoration: "none" }}>📱 Phone entry & QR</Link>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#475569" }}>
          Readings: {POS19_TIMES.join(" · ")}
        </span>
      </div>

      <div style={rulesBox}>
        <div>1. Coolers: <b>0°C to 5°C</b> — a reading above +5°C needs corrective action.</div>
        <div>2. Freezer: <b>-25°C to -12°C</b>.</div>
        <div>3. Check every 3 hours from 8:00 AM, and once more at closing (7:00 PM).</div>
        <div style={{ marginTop: 6 }}><b>Product matching:</b> probe at least {MIN_MATCHES} products stored in the units (chilled 0–5°C, frozen ≤ -18°C).</div>
        <div style={{ marginTop: 6 }}><b>Corrective action:</b> move the food to another unit, call maintenance, and assess the food's safety before use.</div>
      </div>

      <div style={{ marginTop: 6 }}>
        <CoolerStatusBar cs={cs} units={live.map((c) => ({ key: c.name, label: c.name }))} kinds={["chiller", "freezer"]} />
        <TemperatureMatchingReport
          units={live}
          cs={cs}
          unitBadge={(unit) => (
            <CalibrationExpiryBadge records={calibrations} branch={CALIB_BRANCH} log={CALIB_LOGS[CALIB_BRANCH].log} unitKey={unit?.name} label={unit?.name} />
          )}
          times={POS19_TIMES}
          productVerifications={productVerifications}
          onTemp={setTemp}
          onRemarks={setRemarks}
          onAddPV={addPV}
          onUpdatePV={updatePV}
          onRemovePV={removePV}
        />
      </div>

      <div style={{ marginTop: 12, fontWeight: 700 }}>
        KPI — Avg: {kpi.avg}°C | Min: {kpi.min}°C | Max: {kpi.max}°C | Out-of-range: {kpi.out}
        <span style={{ marginInlineStart: 10, fontWeight: 600, color: "#374151" }}>(Coolers only)</span>
      </div>

      <SignOffFooter sig={sig} verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />

      <div style={{ display: "flex", gap: 10, marginTop: 14, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={handleSave} disabled={saving || dateStatus.blocked} style={saveBtn}>
          {saving ? "Saving…" : editingDay ? "💾 Update the day's sheet" : "💾 Save to Server"}
        </button>
        {opMsg && <span style={{ fontWeight: 700, color: opMsg.startsWith("❌") ? "#b91c1c" : "#065f46" }}>{opMsg}</span>}
      </div>
    </div>
  );
}

/* ==== Styles ==== */
const rulesBox = { border: "1px solid #9aa4ae", background: "#f1f5f9", padding: "8px 10px", fontSize: "0.92rem", marginBottom: 10 };
const saveBtn = { background: "linear-gradient(180deg,#10b981,#059669)", color: "#fff", border: "none", padding: "10px 18px", borderRadius: 10, cursor: "pointer", fontWeight: 800, fontSize: "0.95rem", boxShadow: "0 6px 14px rgba(16,185,129,.3)" };
