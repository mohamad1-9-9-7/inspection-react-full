// src/pages/monitor/branches/production/PRDFreezingRecordInput.jsx
// Freezing of chilled products — one sheet per freezing day. A line is started
// when the product goes into the freezer and finished (end date/time + core
// temperature + frozen expiry) when it is frozen, which may be the next day:
// opening the same date loads the sheet back for that.
import React, { useCallback, useEffect, useRef, useState } from "react";
import PRDReportHeader from "./_shared/PRDReportHeader";
import { useLang } from "./_shared/i18n";
import FormShell, { GuidanceNote, SaveBar, SignatureFooter } from "../_shared/BranchFormShell";
import { ItemCodeInput, ItemNameInput } from "../_shared/CodedProductField";
import RawLotPicker from "./_shared/RawLotPicker";
import { getReportRowByDate, payloadOf, reportId } from "../_shared/reportApi";
import { queuedMessage, saveReport } from "../../../../utils/reportOutbox";
import {
  TYPE, DOC_NO, LIMITS, METHODS, EMPTY_ROW, GUIDANCE,
  isFilled, rowIssues, rowStatus, STATUS_LABEL,
} from "./prdFreezing";
import { notify } from '../../../../utils/notify';

const ACCENT = "#0284c7";
const todayISO = () => {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
};
const blankRows = () => [EMPTY_ROW(), EMPTY_ROW(), EMPTY_ROW()];

export default function PRDFreezingRecordInput() {
  const { t, dir, isAr } = useLang();
  const L = (o) => (isAr ? o.ar : o.en);

  const [date, setDate] = useState(todayISO);
  const [rows, setRows] = useState(blankRows);
  const [checkedBy, setCheckedBy] = useState("");
  const [verifiedBy, setVerifiedBy] = useState("");
  const [recordId, setRecordId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [opMsg, setOpMsg] = useState("");
  const [linkRow, setLinkRow] = useState(null); // row index the RAW picker fills
  const reqRef = useRef(0);
  const msgTimer = useRef(null);

  const flash = (m, ms = 4000) => {
    setOpMsg(m);
    clearTimeout(msgTimer.current);
    if (ms) msgTimer.current = setTimeout(() => setOpMsg(""), ms);
  };
  useEffect(() => () => clearTimeout(msgTimer.current), []);

  const loadDay = useCallback(async (d) => {
    const my = ++reqRef.current;
    setLoading(true);
    try {
      const row = await getReportRowByDate(TYPE, d);
      if (my !== reqRef.current) return;
      if (row) {
        const p = payloadOf(row);
        const list = Array.isArray(p.entries) && p.entries.length
          ? p.entries.map((e) => ({ ...EMPTY_ROW(), ...e }))
          : blankRows();
        setRows(list);
        setCheckedBy(p.signatures?.checkedBy || p.checkedBy || "");
        setVerifiedBy(p.signatures?.verifiedBy || p.verifiedBy || "");
        setRecordId(reportId(row) || null);
        flash("📝 " + t("fz_loaded"), 5000);
      } else {
        setRows(blankRows());
        setCheckedBy("");
        setVerifiedBy("");
        setRecordId(null);
        setOpMsg("");
      }
    } catch (e) {
      if (my === reqRef.current) flash("⚠️ " + (e?.message || t("status_fail")), 6000);
    } finally {
      if (my === reqRef.current) setLoading(false);
    }
  }, [t]);

  useEffect(() => { if (date) loadDay(date); }, [date, loadDay]);

  const setField = (i, k, v) =>
    setRows((prev) => prev.map((r, ix) => {
      if (ix !== i) return r;
      const next = { ...r, [k]: v };
      // A new line starts today unless told otherwise.
      if (k !== "freezeDate" && !r.freezeDate && isFilled(next)) next.freezeDate = date;
      return next;
    }));
  const setProduct = (i, { code, name }) =>
    setRows((prev) => prev.map((r, ix) => (ix === i
      ? { ...r, itemCode: code || "", productName: name || "", freezeDate: r.freezeDate || date }
      : r)));
  // A lot picked from the QCS shipments: product, lot no. and the chilled dates.
  const applyLot = (i, lot) => {
    setRows((prev) => prev.map((r, ix) => (ix === i
      ? {
          ...r,
          itemCode: lot.code || r.itemCode,
          productName: lot.name || r.productName,
          batchNo: lot.lotNo,
          rawLotNo: lot.lotNo,
          shipmentNo: lot.shipmentNo,
          productionDate: lot.productionDate || r.productionDate,
          chilledExpiry: lot.expiryDate || r.chilledExpiry,
          freezeDate: r.freezeDate || date,
        }
      : r)));
    setLinkRow(null);
  };
  const addRow = () => setRows((p) => [...p, EMPTY_ROW()]);
  const removeRow = (i) => setRows((p) => (p.length > 1 ? p.filter((_, ix) => ix !== i) : p));

  async function handleSave() {
    if (!date) return notify("⚠️ " + t("hdr_report_date"));
    const entries = rows.filter(isFilled);
    if (!entries.length) return notify("⚠️ " + t("fz_req_row"));

    for (let i = 0; i < entries.length; i++) {
      const r = entries[i];
      const n = `${t("ph_col_no")}${i + 1}`;
      if (!String(r.productName || r.itemCode).trim() || !String(r.quantity).trim()
        || !r.chilledExpiry || !r.freezeDate || !String(r.startTemp).trim()) {
        return notify(`⚠️ ${n}: ${t("fz_req_fields")}`);
      }
      const { block, ca } = rowIssues(r);
      if (block.length) return notify(`⛔ ${n}: ${L(block[0])}`);
      if (ca.length && !String(r.remarks || "").trim()) {
        return notify(`⚠️ ${n}: ${L(ca[0])} — ${t("fz_req_action")}`);
      }
      if (String(r.endTemp).trim() && !r.frozenExpiry) {
        return notify(`⚠️ ${n}: ${t("fz_req_frozen_exp")}`);
      }
    }
    if (!checkedBy.trim() || !verifiedBy.trim()) return notify("⚠️ " + t("fz_req_sigs"));

    const payload = {
      branch: "PRODUCTION",
      reportDate: date,
      header: {
        documentTitle: "Freezing Record — Chilled Products",
        documentNo: DOC_NO,
        revisionNo: "0",
        area: "PRODUCTION",
        controllingOfficer: "Production Officer",
        reportDate: date,
      },
      limits: LIMITS,
      entries,
      signatures: { checkedBy: checkedBy.trim(), verifiedBy: verifiedBy.trim() },
      checkedBy: checkedBy.trim(),
      verifiedBy: verifiedBy.trim(),
      savedAt: Date.now(),
    };

    setSaving(true);
    setOpMsg("⏳");
    try {
      const { queued, report } = await saveReport({
        body: { reporter: "production", type: TYPE, payload },
        id: recordId || null,
        label: `Production Freezing ${date}`,
      });
      if (!queued && !recordId) {
        const id = report?.id ?? report?._id ?? null;
        if (id) setRecordId(id);
      }
      flash(queued ? queuedMessage(isAr ? "ar" : "en") : "✅", queued ? 7000 : 4000);
    } catch (e) {
      if (e?.status === 409) {
        flash("⚠️ " + t("fz_taken"), 9000);
        loadDay(date);
      } else {
        flash("❌ " + (e?.message || t("msg_failed")), 7000);
      }
    } finally {
      setSaving(false);
    }
  }

  const alignStart = isAr ? "right" : "left";
  const tempClass = (v, max) => {
    const s = String(v ?? "").trim();
    if (!s) return "ph-input";
    const n = Number(s.replace(",", "."));
    return Number.isFinite(n) && n > max ? "ph-input fz-bad" : "ph-input fz-ok";
  };

  return (
    <FormShell dir={dir}>
      <style>{STYLES}</style>
      <PRDReportHeader
        title="Freezing Record — Chilled Products"
        titleAr="سجل تجميد المنتجات المبرّدة"
        subtitle={t("tab_freezing_sub")}
        accent={ACCENT}
        fields={[
          { labelKey: "hdr_document_no", value: DOC_NO },
          { labelKey: "hdr_revision_no", value: "0" },
          { labelKey: "hdr_area", value: "PRODUCTION" },
          { labelKey: "hdr_controlling", value: "Production Officer" },
          { labelKey: "hdr_report_date", type: "date", value: date, onChange: setDate },
        ]}
      />

      <GuidanceNote isAr={isAr} accent={ACCENT} items={GUIDANCE} />

      <div className="ph-toolbar">
        <div className="ph-legend">
          <span>❄️ {t("fz_col_product_t")} ≤ {LIMITS.startMaxC}</span>
          <span>🧊 {t("fz_col_core_t")} ≤ {LIMITS.coreMaxC}</span>
          <span>🏭 {t("fz_col_freezer_t")} ≤ {LIMITS.freezerMaxC}</span>
          {loading && <span>⏳ {t("status_loading")}</span>}
        </div>
        <button onClick={addRow} className="ph-btn ph-btn-ghost">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 5v14M5 12h14" /></svg>
          {t("btn_add_row")}
        </button>
      </div>

      <div className="ph-table-wrap ph-scroll-x">
        <table className="ph-table" style={{ minWidth: 2150 }}>
          <thead>
            <tr>
              <th rowSpan={2} style={{ width: 40 }}>{t("ph_col_no")}</th>
              <th colSpan={6} className="fz-grp">{t("fz_grp_product")}</th>
              <th colSpan={5} className="fz-grp">{t("fz_grp_start")}</th>
              <th colSpan={3} className="fz-grp">{t("fz_grp_end")}</th>
              <th colSpan={4} className="fz-grp">{t("fz_grp_after")}</th>
              <th rowSpan={2} style={{ width: 48 }} className="no-print" />
            </tr>
            <tr>
              <th style={{ width: 110 }}>{t("fz_col_code")}</th>
              <th style={{ minWidth: 220, textAlign: alignStart }}>{t("fz_col_product")}</th>
              <th style={{ width: 170 }}>{t("fz_col_batch")}</th>
              <th style={{ width: 80 }}>{t("fz_col_qty")}</th>
              <th style={{ width: 130 }}>{t("fz_col_prod_date")}</th>
              <th style={{ width: 130 }}>{t("fz_col_chilled_exp")}</th>
              <th style={{ width: 130 }}>{t("fz_col_date")}</th>
              <th style={{ width: 100 }}>{t("fz_col_time")}</th>
              <th style={{ width: 90 }}>{t("fz_col_product_t")}</th>
              <th style={{ width: 130 }}>{t("fz_col_method")}</th>
              <th style={{ width: 90 }}>{t("fz_col_freezer_t")}</th>
              <th style={{ width: 130 }}>{t("fz_col_date")}</th>
              <th style={{ width: 100 }}>{t("fz_col_time")}</th>
              <th style={{ width: 90 }}>{t("fz_col_core_t")}</th>
              <th style={{ width: 130 }}>{t("fz_col_frozen_exp")}</th>
              <th style={{ width: 90 }}>{t("fz_col_relabel")}</th>
              <th style={{ minWidth: 200, textAlign: alignStart }}>{t("fz_col_remarks")}</th>
              <th style={{ width: 120 }}>{t("fz_col_status")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const st = rowStatus(r);
              const chip = STATUS_LABEL[st];
              const { block, ca } = rowIssues(r);
              const issues = [...block, ...ca];
              const expBad = r.freezeDate && r.chilledExpiry && r.freezeDate >= r.chilledExpiry;
              return (
                <tr key={i}>
                  <td className="ph-num">{i + 1}</td>
                  <td>
                    <ItemCodeInput code={r.itemCode} name={r.productName} className="ph-input"
                      onChange={(pair) => setProduct(i, pair)} />
                  </td>
                  <td>
                    <ItemNameInput code={r.itemCode} name={r.productName} className="ph-input"
                      placeholder={t("fz_col_product")} onChange={(pair) => setProduct(i, pair)} />
                  </td>
                  <td>
                    <div className="fz-lot">
                      <input className="ph-input" value={r.batchNo} onChange={(e) => setField(i, "batchNo", e.target.value)} />
                      <button type="button" className="fz-link" onClick={() => setLinkRow(i)}
                        title={isAr ? "ربط من شحنات RAW" : "Link from RAW"}>🔗</button>
                    </div>
                  </td>
                  <td><input className="ph-input" inputMode="decimal" value={r.quantity} onChange={(e) => setField(i, "quantity", e.target.value)} /></td>
                  <td><input className="ph-input" type="date" value={r.productionDate} onChange={(e) => setField(i, "productionDate", e.target.value)} /></td>
                  <td><input className={`ph-input${expBad ? " fz-bad" : ""}`} type="date" value={r.chilledExpiry} onChange={(e) => setField(i, "chilledExpiry", e.target.value)} /></td>
                  <td><input className={`ph-input${expBad ? " fz-bad" : ""}`} type="date" value={r.freezeDate} onChange={(e) => setField(i, "freezeDate", e.target.value)} /></td>
                  <td><input className="ph-input" type="time" value={r.freezeTime} onChange={(e) => setField(i, "freezeTime", e.target.value)} /></td>
                  <td><input className={tempClass(r.startTemp, LIMITS.startMaxC)} inputMode="decimal" placeholder="°C" value={r.startTemp} onChange={(e) => setField(i, "startTemp", e.target.value)} /></td>
                  <td>
                    <select className="ph-select ph-select-empty" value={r.method} onChange={(e) => setField(i, "method", e.target.value)}>
                      <option value="">—</option>
                      {METHODS.map((m) => (
                        <option key={m} value={m}>{t(m === "Blast Freezer" ? "fz_method_blast" : "fz_method_room")}</option>
                      ))}
                    </select>
                  </td>
                  <td><input className={tempClass(r.freezerTemp, LIMITS.freezerMaxC)} inputMode="decimal" placeholder="°C" value={r.freezerTemp} onChange={(e) => setField(i, "freezerTemp", e.target.value)} /></td>
                  <td><input className="ph-input" type="date" value={r.endDate} onChange={(e) => setField(i, "endDate", e.target.value)} /></td>
                  <td><input className="ph-input" type="time" value={r.endTime} onChange={(e) => setField(i, "endTime", e.target.value)} /></td>
                  <td><input className={tempClass(r.endTemp, LIMITS.coreMaxC)} inputMode="decimal" placeholder="°C" value={r.endTemp} onChange={(e) => setField(i, "endTemp", e.target.value)} /></td>
                  <td><input className="ph-input" type="date" value={r.frozenExpiry} onChange={(e) => setField(i, "frozenExpiry", e.target.value)} /></td>
                  <td className="ph-cell-select">
                    <select value={r.relabelled} onChange={(e) => setField(i, "relabelled", e.target.value)}
                      className={`ph-select ph-select-${r.relabelled === "Yes" ? "ok" : r.relabelled === "No" ? "bad" : "empty"}`}>
                      <option value="">—</option>
                      <option value="Yes">{t("fz_yes")}</option>
                      <option value="No">{t("fz_no")}</option>
                    </select>
                  </td>
                  <td>
                    <input className="ph-input" value={r.remarks} onChange={(e) => setField(i, "remarks", e.target.value)}
                      placeholder={ca.length ? t("fz_req_action") : t("ph_optional")} />
                  </td>
                  <td>
                    {chip && (
                      <span className="fz-chip" style={{ color: chip.fg, background: chip.bg }} title={issues.map(L).join("\n")}>
                        {L(chip)}
                      </span>
                    )}
                    {issues.length > 0 && <div className="fz-issue">{L(issues[0])}</div>}
                  </td>
                  <td className="no-print">
                    <button onClick={() => removeRow(i)} className="ph-btn-icon ph-btn-danger"
                      title={t("btn_remove")} disabled={rows.length === 1}>×</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {linkRow !== null && rows[linkRow] && (
        <RawLotPicker isAr={isAr} accent={ACCENT}
          code={rows[linkRow].itemCode} name={rows[linkRow].productName}
          onPick={(lot) => applyLot(linkRow, lot)} onClose={() => setLinkRow(null)} />
      )}

      <SignatureFooter t={t} checkedBy={checkedBy} setCheckedBy={setCheckedBy}
        verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />
      <SaveBar t={t} opMsg={opMsg} saving={saving} disabled={loading} onSave={handleSave} />
    </FormShell>
  );
}

const STYLES = `
  .fz-grp { background: #e0f2fe !important; color: #075985 !important; font-weight: 900 !important; letter-spacing: .04em; }
  .ph-input.fz-bad { background: #fef2f2 !important; border-color: #fca5a5 !important; color: #b91c1c !important; font-weight: 800; }
  .ph-input.fz-ok { background: #f0fdf4 !important; border-color: #86efac !important; color: #166534 !important; font-weight: 800; }
  .fz-chip { display: inline-block; padding: 3px 9px; border-radius: 999px; font-weight: 800; white-space: nowrap; }
  .fz-lot { display: flex; gap: 4px; align-items: center; }
  .fz-link { flex: none; width: 32px; height: 32px; border: 1px solid #bae6fd; border-radius: 7px; background: #f0f9ff; cursor: pointer; }
  .fz-link:hover { background: #e0f2fe; }
  .fz-issue { margin-top: 4px; color: #b91c1c; font-weight: 700; line-height: 1.3; }
`;
