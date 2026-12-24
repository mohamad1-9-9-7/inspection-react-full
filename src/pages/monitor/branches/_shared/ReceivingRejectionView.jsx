// src/pages/monitor/branches/_shared/ReceivingRejectionView.jsx
// Receiving Rejection report — the viewer every branch's reports hub uses.
// Date tree on the side (one item per record, opened by id), the day's sheet
// on the right: one row per refused product, its photos, the signatures.
import React, { useEffect, useMemo, useState } from "react";
import API_BASE from "../../../../config/api";
import { canDelete } from "../../../../utils/perms";
import SignatureName from "../../../shared/SignatureName";
import { useLang } from "../pos6/pos6I18n";
import {
  IsoShell, ISO_UI, DateTreeSidebar, SidebarLayout, EmptyState, PERM_SECTION, recordTreeItems,
} from "./branchViewKit";
import { listReportDates, getReportById, getReportRowByDate, reportDateOf } from "./reportApi";
import { reasonLabel, actionLabel } from "./receivingRejection";
import { notify } from '../../../../utils/notify';

const L = (isAr, en, ar) => (isAr ? ar : en);

const theadRow = { background: "#dc2626" };
const thCell = { ...ISO_UI.thCell, padding: "8px 6px" };
const tdCell = { ...ISO_UI.tdCell, padding: "8px 6px" };
const tdStart = { ...tdCell, textAlign: "start" };
const thumb = { width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: "1px solid #fecaca", cursor: "zoom-in" };

const rowsOf = (p = {}) =>
  (Array.isArray(p.rejections) && p.rejections.length ? p.rejections : Array.isArray(p.entries) ? p.entries : [])
    .filter((r) => r && typeof r === "object");

const fmtDMY = (iso) => {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || "—";
};

/**
 * @param {string} type    "pos10_receiving_rejection"
 * @param {string} branch  "POS 10"
 */
export default function ReceivingRejectionView({ type, branch }) {
  const { isAr, dir } = useLang();
  const [index, setIndex] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState("");
  const [activeKey, setActiveKey] = useState("");
  const [selected, setSelected] = useState(null);
  const [opening, setOpening] = useState(false);
  const [preview, setPreview] = useState("");

  async function openRow(row) {
    if (!row) { setSelected(null); setActiveKey(""); return; }
    const id = row.id ? String(row.id) : "";
    setActiveKey(id);
    setOpening(true);
    try {
      let full = id ? await getReportById(id).catch(() => null) : null;
      if (!full) full = await getReportRowByDate(type, reportDateOf(row));
      setSelected(full);
    } finally {
      setOpening(false);
    }
  }

  async function load() {
    setLoading(true);
    setLoadErr("");
    try {
      const rows = await listReportDates(type);
      rows.sort((a, b) => String(reportDateOf(b)).localeCompare(String(reportDateOf(a))));
      setIndex(rows);
      await openRow(rows[0] || null); // newest sheet opens by itself
    } catch (e) {
      setLoadErr(String(e?.message || e));
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [type]);

  const treeItems = useMemo(() => recordTreeItems(index, (r) => reportDateOf(r)), [index]);
  const p = selected?.payload || {};
  const rows = rowsOf(p);
  const total = useMemo(() => {
    const byUnit = {};
    rows.forEach((r) => {
      const q = Number(r.quantity);
      if (Number.isFinite(q) && q > 0) byUnit[r.unit || ""] = (byUnit[r.unit || ""] || 0) + q;
    });
    return Object.entries(byUnit).map(([u, q]) => `${Math.round(q * 100) / 100} ${u}`).join(" + ");
  }, [rows]);

  async function handleDelete() {
    const id = selected?.id;
    if (!id) return;
    if (!window.confirm(L(isAr, `Delete the rejection sheet of ${fmtDMY(p.reportDate)}? This cannot be undone.`, `حذف ورقة الرفض بتاريخ ${fmtDMY(p.reportDate)}؟ ما فيك ترجعها.`))) return;
    try {
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await load();
    } catch (e) {
      notify(L(isAr, "Delete failed: ", "فشل الحذف: ") + (e?.message || e));
    }
  }

  const actions = selected && canDelete(PERM_SECTION) ? (
    <button type="button" style={ISO_UI.btn("danger")} onClick={handleDelete} data-delete-action="true">
      🗑 {L(isAr, "Delete", "حذف")}
    </button>
  ) : null;

  const meta = (label, value) => (
    <span style={ISO_UI.metaBadge}><strong>{label}:</strong> {value || "—"}</span>
  );

  return (
    <IsoShell
      icon="🚫"
      title={L(isAr, "Receiving Rejection Report", "تقرير رفض استلام المنتج")}
      subtitle={branch}
      actions={actions}
    >
      <SidebarLayout
        sidebarWidth={280}
        sidebar={
          <DateTreeSidebar
            items={treeItems}
            activeKey={activeKey || null}
            onPick={(it) => openRow(it.data)}
            loading={loading && !index.length}
            emptyText={L(isAr, "No rejections recorded yet.", "ما في حالات رفض مسجلة لسا.")}
          />
        }
      >
        <div dir={dir}>
          {loadErr && <p style={{ color: "#b91c1c", fontWeight: 800 }}>⚠️ {loadErr}</p>}
          {(loading || opening) && <p>⏳ {L(isAr, "Loading…", "عم يحمّل…")}</p>}
          {!loading && !opening && !selected && !loadErr && (
            <EmptyState text={L(isAr, "No rejection sheet selected.", "ما في ورقة رفض مختارة.")} />
          )}

          {!opening && selected && (
            <div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                {meta(L(isAr, "Document", "الوثيقة"), "Receiving Rejection Report")}
                {meta(L(isAr, "Form ref.", "مرجع النموذج"), p.formRef || p.documentNo)}
                {meta(L(isAr, "Branch", "الفرع"), p.branch || branch)}
                {meta(L(isAr, "Date", "التاريخ"), fmtDMY(p.reportDate))}
                {meta(L(isAr, "Rejections", "حالات الرفض"), String(rows.length))}
                {total && meta(L(isAr, "Total rejected", "مجموع المرفوض"), total)}
              </div>

              <div style={{ ...ISO_UI.band, background: "#fef2f2", color: "#991b1b" }}>
                🚫 {L(isAr, "PRODUCTS REJECTED ON RECEIVING", "منتجات مرفوضة عند الاستلام")} — {p.branch || branch}
              </div>

              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", minWidth: 1100, borderCollapse: "collapse", fontSize: 13.5 }}>
                  <thead>
                    <tr style={theadRow}>
                      <th style={{ ...thCell, width: 40 }}>#</th>
                      <th style={thCell}>{L(isAr, "Supplier / invoice", "المورد / الفاتورة")}</th>
                      <th style={thCell}>{L(isAr, "Product", "المنتج")}</th>
                      <th style={thCell}>{L(isAr, "Qty", "الكمية")}</th>
                      <th style={thCell}>{L(isAr, "Product °C", "حرارة المنتج")}</th>
                      <th style={thCell}>{L(isAr, "Vehicle °C", "حرارة المركبة")}</th>
                      <th style={thCell}>{L(isAr, "Production / expiry", "الإنتاج / الانتهاء")}</th>
                      <th style={thCell}>{L(isAr, "Reason", "السبب")}</th>
                      <th style={thCell}>{L(isAr, "Action", "الإجراء")}</th>
                      <th style={thCell}>{L(isAr, "Supplier informed", "إبلاغ المورد")}</th>
                      <th style={thCell}>{L(isAr, "Photos", "الصور")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => {
                      const photos = Array.isArray(r.photos) ? r.photos.filter(Boolean) : [];
                      const informed = r.supplierInformed === "yes" ? L(isAr, "Yes", "نعم") : r.supplierInformed === "no" ? L(isAr, "No", "لا") : "—";
                      return (
                        <React.Fragment key={i}>
                          <tr style={{ background: i % 2 ? "#fff7f7" : "#fff" }}>
                            <td style={tdCell}>{i + 1}</td>
                            <td style={tdStart}>
                              <b>{r.supplier || "—"}</b>
                              {r.invoiceNo && <div style={{ color: "#64748b" }}>#{r.invoiceNo}</div>}
                              {(r.vehicleNo || r.driverName) && (
                                <div style={{ color: "#64748b", fontSize: 12 }}>{[r.vehicleNo, r.driverName].filter(Boolean).join(" · ")}</div>
                              )}
                            </td>
                            <td style={tdStart}>
                              {r.itemCode && <span dir="ltr" style={{ color: "#4f46e5", fontWeight: 800 }}>{r.itemCode} · </span>}
                              {r.productName || "—"}
                            </td>
                            <td style={tdCell}><b>{r.quantity ? `${r.quantity} ${r.unit || ""}` : "—"}</b></td>
                            <td style={tdCell}>{r.productTemp !== "" && r.productTemp != null ? r.productTemp : "—"}</td>
                            <td style={tdCell}>{r.vehicleTemp !== "" && r.vehicleTemp != null ? r.vehicleTemp : "—"}</td>
                            <td style={tdCell}>{fmtDMY(r.productionDate)} / {fmtDMY(r.expiryDate)}</td>
                            <td style={tdStart}><b style={{ color: "#b91c1c" }}>{reasonLabel(r.reasonKey, isAr, r.reason || "—")}</b></td>
                            <td style={tdStart}>{actionLabel(r.actionKey, isAr, r.action || "—")}</td>
                            <td style={tdCell}>{informed}{r.informedWho ? <div style={{ fontSize: 12, color: "#64748b" }}>{r.informedWho}</div> : null}</td>
                            <td style={tdCell}>
                              {photos.length ? (
                                <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "center" }}>
                                  {photos.map((src, k) => (
                                    <img key={k} src={src} alt="" style={thumb} onClick={() => setPreview(src)} />
                                  ))}
                                </div>
                              ) : "—"}
                            </td>
                          </tr>
                          {(r.reasonDetail || r.notes) && (
                            <tr style={{ background: i % 2 ? "#fff7f7" : "#fff" }}>
                              <td style={tdCell} />
                              <td colSpan={10} style={{ ...tdStart, color: "#334155" }}>
                                {r.reasonDetail && <div><b>{L(isAr, "Reason details", "تفاصيل السبب")}:</b> {r.reasonDetail}</div>}
                                {r.notes && <div><b>{L(isAr, "Notes", "ملاحظات")}:</b> {r.notes}</div>}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                    {!rows.length && (
                      <tr><td colSpan={11} style={{ ...tdCell, color: "#64748b", fontWeight: 800 }}>{L(isAr, "No rejections on this sheet.", "ما في حالات رفض بهالورقة.")}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                <SignatureName label={L(isAr, "Checked By", "فحص بواسطة")} name={p.checkedBy} align="start" />
                <SignatureName label={L(isAr, "Verified By", "اعتمد بواسطة")} name={p.verifiedBy} align="end" />
              </div>
            </div>
          )}
        </div>
      </SidebarLayout>

      {preview && (
        <div onClick={() => setPreview("")}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, cursor: "zoom-out" }}>
          <img src={preview} alt="" style={{ maxWidth: "92vw", maxHeight: "92vh", borderRadius: 12 }} />
        </div>
      )}
    </IsoShell>
  );
}
