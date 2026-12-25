// src/pages/monitor/branches/production/PRDFreezingRecordView.jsx
// Viewer for the Production freezing record (chilled → frozen). Loads only the
// date index, then the one sheet picked in the date tree.
import React, { useEffect, useMemo, useRef, useState } from "react";
import API_BASE from "../../../../config/api";
import {
  btn, formatDMY, GlassShell, DateTreeSidebar, SidebarLayout, EmptyState,
  listReportDateIndex, getReportByDate, recordTreeItems, getId, safe,
} from "../_shared/branchViewKit";
import { canDelete } from "../../../../utils/perms";
import { escapeHtml } from "../../../../utils/escapeHtml";
import { useLang } from "./_shared/i18n";
import { TYPE, DOC_NO, LIMITS, rowIssues, rowStatus, STATUS_LABEL } from "./prdFreezing";
import { notify } from '../../../../utils/notify';
import { useRecordFormRef } from "../_shared/reportRules";

const th = { border: "1px solid #94a3b8", padding: "6px 5px", background: "#e0f2fe", color: "#075985", fontWeight: 900, textAlign: "center", whiteSpace: "nowrap" };
const td = { border: "1px solid #cbd5e1", padding: "6px 5px", textAlign: "center", verticalAlign: "middle" };
const over = (v, max) => {
  const n = Number(String(v ?? "").trim().replace(",", "."));
  return String(v ?? "").trim() !== "" && Number.isFinite(n) && n > max;
};

export default function PRDFreezingRecordView() {
  const { t, isAr } = useLang();
  const L = (o) => (isAr ? o.ar : o.en);
  const [index, setIndex] = useState([]);
  const [loadingIndex, setLoadingIndex] = useState(false);
  const [activeKey, setActiveKey] = useState(null);
  const [record, setRecord] = useState(null);
  /* Form number: the record's own, else Settings → Report rules, else the literal. */
  const FORM_NO = useRecordFormRef(TYPE, record?.payload, DOC_NO);
  const [loadingRec, setLoadingRec] = useState(false);
  const [error, setError] = useState("");
  const sheetRef = useRef(null);

  async function loadIndex(selectKey) {
    setLoadingIndex(true);
    setError("");
    try {
      const rows = await listReportDateIndex(TYPE);
      setIndex(rows);
      const items = recordTreeItems(rows);
      const pick = items.find((it) => it.key === selectKey) || items.sort((a, b) => b.dateISO.localeCompare(a.dateISO))[0];
      if (pick) openItem(pick); else { setActiveKey(null); setRecord(null); }
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setLoadingIndex(false);
    }
  }

  async function openItem(item) {
    setActiveKey(item.key);
    setLoadingRec(true);
    try {
      setRecord(await getReportByDate(TYPE, item.dateISO));
    } catch (e) {
      setError(e?.message || String(e));
      setRecord(null);
    } finally {
      setLoadingRec(false);
    }
  }

  useEffect(() => { loadIndex(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const treeItems = useMemo(() => recordTreeItems(index), [index]);
  const p = record?.payload || {};
  const entries = Array.isArray(p.entries) ? p.entries : [];
  const counts = useMemo(() => {
    const c = { ok: 0, progress: 0, fail: 0, kg: 0 };
    entries.forEach((r) => {
      const s = rowStatus(r);
      if (c[s] != null) c[s] += 1;
      const n = Number(String(r.quantity || "").replace(",", "."));
      if (Number.isFinite(n)) c.kg += n;
    });
    return c;
  }, [entries]);

  async function handleDelete() {
    const id = getId(record);
    if (!id) return;
    if (!window.confirm(`Delete the freezing record of ${formatDMY(p.reportDate)}?`)) return;
    try {
      const res = await fetch(`${String(API_BASE).replace(/\/$/, "")}/api/reports/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await loadIndex();
    } catch (e) {
      notify("❌ " + (e?.message || String(e)));
    }
  }

  function handlePrint() {
    if (!sheetRef.current) return;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.open();
    w.document.write(`<html><head><meta charset="utf-8"/><title>Freezing Record ${escapeHtml(p.reportDate || "")}</title>
      <style>@page{size:A4 landscape;margin:8mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body{font-family:Inter,Arial,sans-serif;color:#0f172a;font-size:11px}table{border-collapse:collapse;width:100%}
      th,td{border:1px solid #94a3b8;padding:4px}.no-print{display:none}</style></head>
      <body dir="${isAr ? "rtl" : "ltr"}">${sheetRef.current.outerHTML}</body></html>`);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 150);
  }

  const actions = record ? (
    <>
      <button style={btn("#0284c7")} onClick={handlePrint}>🖨️ Print / PDF</button>
      {canDelete("daily") && <button style={btn("#dc2626")} onClick={handleDelete}>🗑️ {t("btn_remove")}</button>}
    </>
  ) : null;

  return (
    <GlassShell icon="🧊" title={t("tab_freezing")} actions={actions}>
      <SidebarLayout
        sidebar={(
          <DateTreeSidebar items={treeItems} activeKey={activeKey} onPick={openItem}
            loading={loadingIndex} title="📅 Date Tree" />
        )}
      >
        {error && <div style={{ color: "#b91c1c", fontWeight: 700, marginBottom: 8 }}>⚠️ {error}</div>}
        {loadingRec ? (
          <div style={{ padding: 20 }}>⏳ {t("status_loading")}</div>
        ) : !record ? (
          <EmptyState />
        ) : (
          <div ref={sheetRef} dir={isAr ? "rtl" : "ltr"}>
            <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 10 }}>
              <tbody>
                <tr>
                  <td style={{ ...td, fontWeight: 900, fontSize: 15 }} colSpan={4}>
                    {isAr ? "سجل تجميد المنتجات المبرّدة" : "FREEZING RECORD — CHILLED PRODUCTS"} · PRODUCTION
                  </td>
                </tr>
                <tr>
                  <td style={td}><b>{t("hdr_document_no")}:</b> {safe(p.header?.documentNo) || FORM_NO}</td>
                  <td style={td}><b>{t("hdr_revision_no")}:</b> {safe(p.header?.revisionNo) || "0"}</td>
                  <td style={td}><b>{t("hdr_report_date")}:</b> {formatDMY(p.reportDate)}</td>
                  <td style={td}>
                    <b>{entries.length}</b> {t("fz_lines")} · <b>{Math.round(counts.kg * 100) / 100}</b> kg
                    {" · "}<span style={{ color: "#166534" }}>✓ {counts.ok}</span>
                    {" · "}<span style={{ color: "#075985" }}>❄ {counts.progress}</span>
                    {" · "}<span style={{ color: "#991b1b" }}>⚠ {counts.fail}</span>
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={{ overflowX: "auto" }}>
              <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 1500 }}>
                <thead>
                  <tr>
                    <th style={th}>#</th>
                    <th style={th}>{t("fz_col_code")}</th>
                    <th style={th}>{t("fz_col_product")}</th>
                    <th style={th}>{t("fz_col_batch")}</th>
                    <th style={th}>{t("fz_col_qty")}</th>
                    <th style={th}>{t("fz_col_prod_date")}</th>
                    <th style={th}>{t("fz_col_chilled_exp")}</th>
                    <th style={th}>{t("fz_grp_start")}</th>
                    <th style={th}>{t("fz_col_product_t")}</th>
                    <th style={th}>{t("fz_col_method")}</th>
                    <th style={th}>{t("fz_col_freezer_t")}</th>
                    <th style={th}>{t("fz_grp_end")}</th>
                    <th style={th}>{t("fz_col_core_t")}</th>
                    <th style={th}>{t("fz_col_frozen_exp")}</th>
                    <th style={th}>{t("fz_col_relabel")}</th>
                    <th style={th}>{t("fz_col_remarks")}</th>
                    <th style={th}>{t("fz_col_status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((r, i) => {
                    const chip = STATUS_LABEL[rowStatus(r)];
                    const { block, ca } = rowIssues(r);
                    const issue = [...block, ...ca][0];
                    const red = { color: "#b91c1c", fontWeight: 800 };
                    return (
                      <tr key={i}>
                        <td style={td}>{i + 1}</td>
                        <td style={td}>{safe(r.itemCode)}</td>
                        <td style={{ ...td, textAlign: isAr ? "right" : "left" }}>{safe(r.productName)}</td>
                        <td style={td}>{safe(r.batchNo)}</td>
                        <td style={td}>{safe(r.quantity)}</td>
                        <td style={td}>{formatDMY(r.productionDate)}</td>
                        <td style={td}>{formatDMY(r.chilledExpiry)}</td>
                        <td style={td}>{formatDMY(r.freezeDate)} {safe(r.freezeTime)}</td>
                        <td style={{ ...td, ...(over(r.startTemp, LIMITS.startMaxC) ? red : null) }}>{safe(r.startTemp)}</td>
                        <td style={td}>{r.method ? t(r.method === "Blast Freezer" ? "fz_method_blast" : "fz_method_room") : ""}</td>
                        <td style={{ ...td, ...(over(r.freezerTemp, LIMITS.freezerMaxC) ? red : null) }}>{safe(r.freezerTemp)}</td>
                        <td style={td}>{r.endDate || r.endTime ? `${formatDMY(r.endDate)} ${safe(r.endTime)}` : <i style={{ color: "#64748b" }}>{t("fz_in_progress")}</i>}</td>
                        <td style={{ ...td, ...(over(r.endTemp, LIMITS.coreMaxC) ? red : null) }}>{safe(r.endTemp)}</td>
                        <td style={td}>{formatDMY(r.frozenExpiry)}</td>
                        <td style={td}>{r.relabelled === "Yes" ? t("fz_yes") : r.relabelled === "No" ? t("fz_no") : ""}</td>
                        <td style={{ ...td, textAlign: isAr ? "right" : "left" }}>{safe(r.remarks)}</td>
                        <td style={td}>
                          {chip && <span style={{ padding: "2px 8px", borderRadius: 999, fontWeight: 800, color: chip.fg, background: chip.bg, whiteSpace: "nowrap" }}>{L(chip)}</span>}
                          {issue && <div style={{ ...red, fontWeight: 700, marginTop: 3 }}>{L(issue)}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <table style={{ borderCollapse: "collapse", width: "100%", marginTop: 10 }}>
              <tbody>
                <tr>
                  <td style={td}><b>{t("sig_checked_by")}:</b> {safe(p.signatures?.checkedBy || p.checkedBy)}</td>
                  <td style={td}><b>{t("sig_verified_by")}:</b> {safe(p.signatures?.verifiedBy || p.verifiedBy)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </SidebarLayout>
    </GlassShell>
  );
}
