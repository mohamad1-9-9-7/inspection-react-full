// src/pages/monitor/branches/pos6/POS6CoolersTemperatureInput.jsx
//
// Temperature log where the branch decides its own layout: chillers and
// freezers are added one by one (every other branch hard-codes its unit list),
// and the reading times are editable too, because POS 6 has not settled on a
// round yet. Each unit carries its kind, so the accepted range and the
// out-of-range flagging follow the unit rather than a name-matching guess.
import React, { useEffect, useMemo, useRef, useState } from "react";
import PRDReportHeader from "../production/_shared/PRDReportHeader";
import { useLang } from "./pos6I18n";
import { BRANCH, DOCS, TYPES, todayISO, useSaveReport } from "./pos6Api";
import FormShell, { GuidanceNote, SaveBar, SignatureFooter } from "../_shared/BranchFormShell";
import { GUIDANCE } from "./pos6Guidance";
// The accepted ranges are shared with the viewer and the Excel backup, so all
// three agree on what a failing reading is.
import { RANGES, isOutOfRange, rangeFor } from "./pos6CoolerRanges";
import { notify } from '../../../../utils/notify';
import useCoolerStatus from "../_shared/coolerStatus/useCoolerStatus";
import { CoolerStatusBar, CoolerStatusControl, DecommissionedCoolers } from "../_shared/coolerStatus/CoolerStatusUI";
import { isIdleDay, isOffSlot, isRetired } from "../_shared/coolerStatus/coolerStatusCore";

/** Document control for this sheet — shared with the viewer (pos6Api.DOCS). */
const DOC = DOCS[TYPES.coolers];

const DEFAULT_SLOTS = ["08:00", "11:00", "14:00", "17:00", "20:00", "22:00"];

/* ── Local draft ───────────────────────────────────────────
   This sheet is filled across a whole shift, a reading at a time, so a closed
   tab or a reloaded browser at 4 PM would otherwise throw away the morning.
   The draft is a scratch copy on this device only: the server record is still
   the only one that counts, and it is deleted the moment a save succeeds. It
   is scoped to its report date, so yesterday's leftovers never bleed into
   today's sheet. */
const DRAFT_KEY = "pos6_coolers_draft_v1";

function readDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    const d = raw ? JSON.parse(raw) : null;
    return d && d.reportDate === todayISO() ? d : null;
  } catch {
    return null;
  }
}

function writeDraft(draft) {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (err) { console.warn("POS6CoolersTemperatureInput.jsx: ignored error", err); /* quota — the server save still works */  }
}

function dropDraft() {
  try { localStorage.removeItem(DRAFT_KEY); } catch (err) { console.warn("POS6CoolersTemperatureInput.jsx: ignored error", err); /* ignore */  }
}

let unitSeq = 0;
const makeUnit = (kind, name) => ({
  uid: `u${++unitSeq}`,
  kind,
  name,
  temps: {},
  remarks: "",
});

/** The row of a unit added from the status bar. */
const addedUnit = (a) => makeUnit(a.unitType === "freezer" ? "freezer" : "chiller", a.label);

export default function POS6CoolersTemperatureInput() {
  const { t, dir, isAr } = useLang();
  const { saving, opMsg, save } = useSaveReport();

  const draft = useRef(readDraft()).current;

  const [date, setDate] = useState(() => draft?.reportDate || todayISO());
  const [slots, setSlots] = useState(() => draft?.slots || DEFAULT_SLOTS);
  const [units, setUnits] = useState(() =>
    draft?.units?.length
      ? draft.units.map((u) => ({ ...u, uid: `${++unitSeq}` }))
      : [makeUnit("chiller", "Chiller 1")]
  );
  const [checkedBy, setCheckedBy] = useState(() => draft?.checkedBy || "");
  const [verifiedBy, setVerifiedBy] = useState(() => draft?.verifiedBy || "");
  const [draftAt, setDraftAt] = useState(() => draft?.at || null);
  const [restored, setRestored] = useState(Boolean(draft));

  /* Keep the draft a step behind the keystrokes rather than on every one. */
  useEffect(() => {
    const id = setTimeout(() => {
      writeDraft({
        reportDate: date,
        slots,
        units: units.map(({ uid, ...u }) => u),
        checkedBy,
        verifiedBy,
        at: Date.now(),
      });
      setDraftAt(Date.now());
    }, 600);
    return () => clearTimeout(id);
  }, [date, slots, units, checkedBy, verifiedBy]);

  const discardDraft = () => {
    dropDraft();
    setSlots(DEFAULT_SLOTS);
    setUnits([makeUnit("chiller", "Chiller 1")]);
    setCheckedBy("");
    setVerifiedBy("");
    setDraftAt(null);
    setRestored(false);
  };

  /* ── units ── */
  const addUnit = (kind) =>
    setUnits((prev) => {
      const label = kind === "freezer" ? "Freezer" : "Chiller";
      const n = prev.filter((u) => u.kind === kind).length + 1;
      return [...prev, makeUnit(kind, cs.freeName(label, n, prev.map((u) => u.name)))];
    });

  const removeUnit = (uid) => setUnits((prev) => prev.filter((u) => u.uid !== uid));

  const setUnitField = (uid, field, value) =>
    setUnits((prev) => prev.map((u) => (u.uid === uid ? { ...u, [field]: value } : u)));

  const setTemp = (uid, slot, value) =>
    setUnits((prev) =>
      prev.map((u) => (u.uid === uid ? { ...u, temps: { ...u.temps, [slot]: value } } : u))
    );

  /* ── time slots ── */
  const addSlot = () =>
    setSlots((prev) => {
      // Walk forward to the first free hour rather than giving up on the first
      // clash: a blank heading is a column whose readings have nowhere to go.
      for (let h = 6 + prev.length; h < 30; h += 1) {
        const next = `${String(h % 24).padStart(2, "0")}:00`;
        if (!prev.includes(next)) return [...prev, next];
      }
      return prev;
    });

  /* A reading is stored under its slot's time, so renaming the column has to
     carry the readings over with it — otherwise correcting "14:00" to "15:00"
     at the end of a shift emptied that whole column, on the sheet and in the
     saved record alike. Two columns may not share a time either: they would be
     one key, so the second would overwrite the first. */
  const renameSlot = (idx, value) => {
    const from = slots[idx];
    if (value === from) return;
    if (value && slots.some((s, i) => i !== idx && s === value)) {
      notify("⚠️ " + t("cl_slot_duplicate"));
      return;
    }
    setSlots((prev) => prev.map((s, i) => (i === idx ? value : s)));
    setUnits((prev) =>
      prev.map((u) => {
        if (!(from in (u.temps || {}))) return u;
        const { [from]: moved, ...rest } = u.temps;
        return { ...u, temps: value ? { ...rest, [value]: moved } : rest };
      })
    );
  };

  const removeSlot = (idx) => {
    const slot = slots[idx];
    setSlots((prev) => prev.filter((_, i) => i !== idx));
    setUnits((prev) =>
      prev.map((u) => {
        const { [slot]: _dropped, ...rest } = u.temps;
        return { ...u, temps: rest };
      })
    );
  };

  /* ── status ──
     `live` is the sheet's units with each one's status for the day: hours a
     unit was paused or out of service are not judged. A unit added from the
     status bar stays on every day's sheet; one from the toolbar is today's. */
  const cs = useCoolerStatus(TYPES.coolers);
  const live = useMemo(() => cs.withStatus(units, date, slots), [cs, units, date, slots]);
  /* Not while a name is being typed: it may pass through one a unit had before
     ("Chiller 1" on the way to "Chiller 12"). */
  const [typing, setTyping] = useState(null); // uid
  const { sync } = cs;
  useEffect(() => { if (!typing) setUnits((prev) => sync(prev, date, addedUnit)); }, [sync, units, date, typing]);
  const retired = live.filter((u) => isRetired(u, slots));
  // A unit the log knows is renamed from its status button, so the change is logged.
  const isLocked = (u) => typing !== u.uid && cs.known(u.name);

  /* ── stats ── */
  const stats = useMemo(() => {
    let readings = 0;
    let out = 0;
    let sum = 0;
    live.forEach((u) => {
      slots.forEach((s) => {
        if (isOffSlot(u, s)) return;
        const v = u.temps[s];
        const n = Number(v);
        if (v === "" || v === undefined || Number.isNaN(n)) return;
        readings += 1;
        sum += n;
        if (isOutOfRange(u.kind, v, u.limits)) out += 1;
      });
    });
    return {
      readings,
      out,
      avg: readings ? (sum / readings).toFixed(1) : "—",
    };
  }, [live, slots]);

  const handleSave = async () => {
    if (!date) return notify("⚠️ " + t("hdr_report_date"));
    if (stats.readings === 0 && !isIdleDay(live)) return notify("⚠️ " + t("cl_req_unit"));
    if (!checkedBy.trim() || !verifiedBy.trim())
      return notify("⚠️ " + t("sig_checked_by") + " / " + t("sig_verified_by"));

    const now = await cs.latest(); // a unit may have been renamed or paused meanwhile
    const ok = await save(TYPES.coolers, {
      branch: BRANCH,
      documentNo: DOC.documentNo,
      reportDate: date,
      slots,
      // uid is a client-side key only — it has no meaning once stored.
      units: now.withStatus(now.sync(units, date, addedUnit), date, slots, { until: Date.now() }).map(({ uid, ...unit }) => unit),
      summary: stats,
      checkedBy,
      verifiedBy,
    });

    // The server now holds the day; the scratch copy has nothing left to protect.
    if (ok) {
      dropDraft();
      setDraftAt(null);
      setRestored(false);
    }
  };

  const alignStart = isAr ? "right" : "left";
  const draftTime = draftAt
    ? new Date(draftAt).toLocaleTimeString(isAr ? "ar-AE" : "en-GB", { hour: "2-digit", minute: "2-digit" })
    : "";

  return (
    <FormShell dir={dir}>
      <PRDReportHeader
        title="Coolers Temperatures"
        titleAr="سجل درجات حرارة البرادات"
        subtitle={t("cl_subtitle")}
        accent="#0284c7"
        fields={[
          { labelKey: "hdr_document_no", value: DOC.documentNo },
          { labelKey: "hdr_revision_no", value: DOC.revision },
          { label: t("hdr_branch"),      value: BRANCH },
          { label: `${t("cl_chiller")} — ${t("cl_range")}`, value: RANGES.chiller.label },
          { label: `${t("cl_freezer")} — ${t("cl_range")}`, value: RANGES.freezer.label },
          { labelKey: "hdr_report_date", type: "date", value: date, onChange: setDate },
        ]}/>

      <GuidanceNote isAr={isAr} accent="#0284c7" items={GUIDANCE.coolers} />

      {draftAt && (
        <div className="ph-draft">
          <span className="ph-draft-dot" />
          <span className="ph-draft-text">
            <b>{restored ? t("dr_restored") : t("dr_saved")}</b>
            {draftTime ? " · " + draftTime : ""}
            <span className="ph-draft-note">{t("dr_note")}</span>
          </span>
          <button onClick={discardDraft} className="ph-btn ph-btn-ghost">
            {t("dr_discard")}
          </button>
        </div>
      )}

      <div className="ph-toolbar">
        <div className="ph-toolbar-note">{t("cl_subtitle")}</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={() => addUnit("chiller")} className="ph-btn ph-btn-soft">
            + {t("cl_add_chiller")}
          </button>
          <button onClick={() => addUnit("freezer")} className="ph-btn ph-btn-amber">
            + {t("cl_add_freezer")}
          </button>
          <button onClick={addSlot} className="ph-btn ph-btn-ghost">
            + {t("cl_add_slot")}
          </button>
        </div>
      </div>

      <div className="ph-stats">
        <div className="ph-stat">
          <div className="ph-stat-label">{t("cl_unit")}</div>
          <div className="ph-stat-value">{units.length}</div>
        </div>
        <div className="ph-stat">
          <div className="ph-stat-label">{t("cl_readings")}</div>
          <div className="ph-stat-value">{stats.readings}</div>
        </div>
        <div className="ph-stat">
          <div className="ph-stat-label">{t("cl_avg")}</div>
          <div className="ph-stat-value">{stats.avg}</div>
        </div>
        <div className={`ph-stat ${stats.out ? "ph-stat-bad" : ""}`}>
          <div className="ph-stat-label">{t("cl_out_of_range")}</div>
          <div className="ph-stat-value">{stats.out}</div>
        </div>
      </div>

      <CoolerStatusBar cs={cs} units={live.map((u) => ({ key: u.name, label: u.name }))} kinds={["chiller", "freezer"]} lang={isAr ? "ar" : "en"} />

      {units.length === 0 ? (
        <div className="ph-empty">{t("cl_no_units")}</div>
      ) : (
        <div className="ph-table-wrap ph-scroll-x">
          <table className="ph-table">
            <thead>
              <tr>
                <th style={{ width: 44 }}>{t("ph_col_no")}</th>
                <th style={{ minWidth: 210, textAlign: alignStart }}>{t("cl_unit")}</th>
                {slots.map((slot, idx) => (
                  <th key={idx} style={{ minWidth: 104 }}>
                    <input
                      type="time"
                      value={slot}
                      onChange={(e) => renameSlot(idx, e.target.value)}
                      className="ph-input"
                      style={{ background: "transparent", color: "#fff", borderColor: "rgba(255,255,255,.25)" }}/>
                    <button
                      onClick={() => removeSlot(idx)}
                      className="ph-btn-icon ph-btn-danger no-print"
                      title={t("cl_remove_slot")}
                      style={{ marginTop: 4, width: 22, height: 20, fontSize: 13 }}
                      disabled={slots.length === 1}>
                      ×
                    </button>
                  </th>
                ))}
                <th style={{ minWidth: 200, textAlign: alignStart }}>{t("cl_remarks")}</th>
                <th style={{ width: 52 }} className="no-print" />
              </tr>
            </thead>
            <tbody>
              {live.map((u, i) => retired.includes(u) ? null : (
                <tr key={u.uid}>
                  <td className="ph-num">{i + 1}</td>
                  <td>
                    <div className="ph-unit-name">
                      <span className={`ph-tag ph-tag-${u.kind}`}>
                        {u.kind === "freezer" ? t("cl_freezer") : t("cl_chiller")}
                      </span>
                      <input
                        type="text"
                        value={u.name}
                        onChange={(e) => setUnitField(u.uid, "name", e.target.value)}
                        onFocus={() => setTyping(u.uid)}
                        onBlur={() => setTyping(null)}
                        disabled={isLocked(u)}
                        className="ph-input"/>
                    </div>
                    {u.name.trim() && (
                      <div style={{ marginTop: 6 }}>
                        <CoolerStatusControl cs={cs} unit={u.name} label={u.name} lang={isAr ? "ar" : "en"}
                          setup={{ limits: rangeFor(u.kind, u.limits), kind: u.kind }} />
                        {u.limits && <span dir="ltr" style={{ margin: "0 8px", fontWeight: 700 }}>{rangeFor(u.kind, u.limits).label}</span>}
                      </div>
                    )}
                  </td>

                  {slots.map((slot, idx) => {
                    const v = u.temps[slot] ?? "";
                    const off = isOffSlot(u, slot);
                    const bad = !off && isOutOfRange(u.kind, v, u.limits);
                    return (
                      <td key={idx}>
                        <input
                          type="number"
                          step="0.1"
                          value={v}
                          disabled={off && v === ""}
                          onChange={(e) => setTemp(u.uid, slot, e.target.value)}
                          className={`ph-input ph-temp ${bad ? "ph-temp-bad" : ""}`}
                          title={bad ? `${t("cl_out_of_range")} — ${rangeFor(u.kind, u.limits).label}` : ""}
                          placeholder={off ? "—" : "°C"}/>
                      </td>
                    );
                  })}

                  <td>
                    <input
                      type="text"
                      value={u.remarks}
                      onChange={(e) => setUnitField(u.uid, "remarks", e.target.value)}
                      className="ph-input"
                      placeholder={t("ph_optional")}/>
                  </td>
                  <td className="no-print">
                    <button
                      onClick={() => removeUnit(u.uid)}
                      disabled={isLocked(u)}
                      className="ph-btn-icon ph-btn-danger"
                      title={t("btn_remove")}>
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <DecommissionedCoolers cs={cs} units={retired.map((u) => ({ key: u.name, label: u.name }))} lang={isAr ? "ar" : "en"} />

      <SignatureFooter
        t={t}
        checkedBy={checkedBy}
        setCheckedBy={setCheckedBy}
        verifiedBy={verifiedBy}
        setVerifiedBy={setVerifiedBy}/>
      <SaveBar t={t} opMsg={opMsg} saving={saving} onSave={handleSave} />
    </FormShell>
  );
}
