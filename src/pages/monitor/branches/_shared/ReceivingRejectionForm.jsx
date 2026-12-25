// src/pages/monitor/branches/_shared/ReceivingRejectionForm.jsx
// Receiving Rejection report — the ONE input every branch uses (POS 6/10/11/
// 15/19, FTR 1/2). A product refused at the door: who brought it, what it was,
// how much, why, and what was done with it, with photos.
//
// One record per branch per day (server unique index on company + type +
// reportDate), so the sheet holds REJECTION cards; opening a date that already
// has a sheet loads it and a second refusal is added as another card.
//
// Saved payload:
//   rejections: [{ supplier, invoiceNo, vehicleNo, driverName, itemCode,
//                  productName, quantity, unit, productTemp, vehicleTemp,
//                  productionDate, expiryDate, reasonKey, reason, reasonDetail,
//                  actionKey, action, supplierInformed, informedWho, photos[],
//                  notes }]
//   entries:    the same rows (the shape viewers / Excel backups read)
import React, { useCallback, useEffect, useRef, useState } from "react";
import PRDReportHeader from "../production/_shared/PRDReportHeader";
import { useLang } from "../pos6/pos6I18n";
import FormShell, { GuidanceNote, SaveBar, SignatureFooter } from "./BranchFormShell";
import { ItemCodeInput, ItemNameInput } from "./CodedProductField";
import { getReportRowByDate, payloadOf, reportId } from "./reportApi";
import { queuedMessage, saveReport } from "../../../../utils/reportOutbox";
import { uploadImage } from "../../../../utils/imageUpload";
import {
  REJECTION_REASONS, REJECTION_ACTIONS, REJECTION_UNITS, REJECTION_GUIDANCE,
} from "./receivingRejection";
import { notify } from '../../../../utils/notify';
import { useReportRules } from "./reportRules";

const MAX_PHOTOS = 6;
const L = (isAr, en, ar) => (isAr ? ar : en);

const FIELD_KEYS = [
  "supplier", "invoiceNo", "vehicleNo", "driverName", "itemCode", "productName",
  "quantity", "unit", "productTemp", "vehicleTemp", "productionDate", "expiryDate",
  "reasonKey", "reasonDetail", "actionKey", "supplierInformed", "informedWho", "notes",
];

const emptyRejection = () => ({
  ...Object.fromEntries(FIELD_KEYS.map((k) => [k, ""])),
  unit: "kg",
  photos: [],
});

/* What the user actually typed — the default unit alone is not a rejection. */
const isFilled = (r) =>
  FIELD_KEYS.some((k) => k !== "unit" && String(r?.[k] ?? "").trim() !== "") || (r?.photos || []).length > 0;

function todayDubai() {
  try { return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }); }
  catch {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
}

const fromPayload = (p = {}) => {
  const list = Array.isArray(p.rejections) && p.rejections.length ? p.rejections : Array.isArray(p.entries) ? p.entries : [];
  const rows = list.filter((e) => e && typeof e === "object").map((e) => {
    const r = emptyRejection();
    FIELD_KEYS.forEach((k) => { if (e[k] != null) r[k] = String(e[k]); });
    r.photos = Array.isArray(e.photos) ? e.photos.filter((x) => typeof x === "string" && x) : [];
    return r;
  });
  return rows.length ? rows : [emptyRejection()];
};

const STYLES = `
  .rj-card { background:#fff; border:1px solid #fecaca; border-radius:14px; padding:12px 14px 14px; margin:14px 0; box-shadow:0 4px 14px rgba(220,38,38,.06); }
  .rj-head { display:flex; align-items:center; gap:10px; margin-bottom:8px; flex-wrap:wrap; }
  .rj-no { background:#fef2f2; color:#b91c1c; border:1px solid #fca5a5; border-radius:999px; padding:3px 12px; font-weight:900; }
  .rj-sum { color:#64748b; font-weight:700; }
  .rj-head .ph-btn { margin-inline-start:auto; }
  .rj-section { font-weight:900; color:#0f172a; margin:12px 0 6px; font-size:13px; }
  .rj-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(210px, 1fr)); gap:10px 12px; }
  .rj-grid .rj-wide { grid-column: 1 / -1; }
  .rj-field { display:flex; flex-direction:column; gap:4px; }
  .rj-field > span { font-weight:800; color:#334155; font-size:12.5px; }
  .rj-qty { display:flex; gap:6px; }
  .rj-qty .ph-input { flex:1; min-width:0; }
  .rj-qty .ph-select { width:96px; }
  .rj-photos { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
  .rj-photo { width:96px; height:72px; border:1px solid #cbd5e1; border-radius:10px; position:relative; overflow:hidden; background:#f8fafc; }
  .rj-photo img { width:100%; height:100%; object-fit:cover; display:block; }
  .rj-photo button { position:absolute; top:3px; inset-inline-end:3px; border:0; border-radius:6px; background:rgba(15,23,42,.65); color:#fff; cursor:pointer; padding:0 6px; }
  .rj-add-photo { width:96px; height:72px; border:2px dashed #f87171; border-radius:10px; display:grid; place-items:center; cursor:pointer; color:#b91c1c; font-weight:900; background:#fff5f5; }
  .rj-add { width:100%; padding:12px; border:2px dashed #fca5a5; border-radius:14px; background:#fff8f8; color:#b91c1c; font-weight:900; cursor:pointer; }
  .rj-add:hover { background:#fef2f2; }
  .rj-banner { margin:10px 0; padding:10px 14px; border-radius:12px; font-weight:700; }
  .rj-banner.info { background:#eff6ff; border:1px solid #bfdbfe; color:#1e40af; }
  .rj-banner.warn { background:#fef2f2; border:1px solid #fecaca; color:#991b1b; }
  .rj-textarea { min-height:64px; resize:vertical; font-family:inherit; }
`;

/* Module level on purpose: a component declared inside the form is a new type
   every render, so React would remount the inputs and drop focus per keystroke. */
function Field({ label, req, wide, children }) {
  return (
    <label className={`rj-field${wide ? " rj-wide" : ""}`}>
      <span>{label}{req && <span className="ph-req"> *</span>}</span>
      {children}
    </label>
  );
}

/**
 * @param {string} branch      "POS 10"
 * @param {string} type        "pos10_receiving_rejection"
 * @param {string} reporter    "pos10"
 * @param {string} documentNo  default form reference
 */
export default function ReceivingRejectionForm({ branch, type, reporter, documentNo = "FSMS/BR/F01B" }) {
  const { t, dir, isAr } = useLang();

  const [date, setDate] = useState(todayDubai);
  const [formRef, setFormRef] = useState(documentNo);
  /* Form number from Settings → Report rules for this type (when set, read-only). */
  const ruleRef = useReportRules(type)?.identity?.formRef || "";
  const shownRef = ruleRef || formRef;
  const [rows, setRows] = useState(() => [emptyRejection()]);
  const [checkedBy, setCheckedBy] = useState("");
  const [verifiedBy, setVerifiedBy] = useState("");

  const [recordId, setRecordId] = useState(null);
  const [loadingDay, setLoadingDay] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [opMsg, setOpMsg] = useState("");
  const [uploading, setUploading] = useState(-1);
  const msgTimer = useRef(null);

  const flash = (text, keep = 4000) => {
    setOpMsg(text);
    clearTimeout(msgTimer.current);
    if (keep) msgTimer.current = setTimeout(() => setOpMsg(""), keep);
  };

  const loadDay = useCallback(async (d) => {
    setLoadingDay(true);
    setLoadError("");
    try {
      const row = await getReportRowByDate(type, d);
      if (row) {
        const p = payloadOf(row) || {};
        setRecordId(reportId(row));
        setRows(fromPayload(p));
        if (p.formRef) setFormRef(p.formRef);
        setCheckedBy(p.checkedBy || "");
        setVerifiedBy(p.verifiedBy || "");
      } else {
        setRecordId(null);
        setRows([emptyRejection()]);
        setCheckedBy("");
        setVerifiedBy("");
      }
    } catch (e) {
      // Not knowing whether the day has a sheet, a save could file a second one.
      setRecordId(null);
      setLoadError(String(e?.message || e));
    } finally {
      setLoadingDay(false);
    }
  }, [type]);

  useEffect(() => { if (date) loadDay(date); }, [date, loadDay]);

  const patch = (i, p) => setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const addRejection = () => setRows((prev) => [...prev, emptyRejection()]);
  const removeRejection = (i) => {
    if (isFilled(rows[i]) && !window.confirm(L(isAr, "Remove this rejection from the sheet?", "حذف حالة الرفض هاي من الورقة؟"))) return;
    setRows((prev) => (prev.length > 1 ? prev.filter((_, j) => j !== i) : [emptyRejection()]));
  };

  async function addPhotos(i, fileList) {
    const files = Array.from(fileList || []).filter((f) => String(f.type || "").startsWith("image/"));
    if (!files.length) return;
    setUploading(i);
    try {
      for (const file of files) {
        const url = await uploadImage(file, `${type}_photo`);
        setRows((prev) => prev.map((r, j) => (j !== i ? r : { ...r, photos: [...r.photos, url].slice(0, MAX_PHOTOS) })));
      }
    } catch (e) {
      notify(L(isAr, "Photo upload failed: ", "فشل رفع الصورة: ") + (e?.message || e));
    } finally {
      setUploading(-1);
    }
  }
  const removePhoto = (i, k) => setRows((prev) => prev.map((r, j) => (j !== i ? r : { ...r, photos: r.photos.filter((_, x) => x !== k) })));

  async function handleSave() {
    if (!date) return flash("⚠️ " + t("hdr_report_date"));
    if (date > todayDubai()) {
      return flash("⚠️ " + L(isAr, `${date} is in the future — check the report date.`, `التاريخ ${date} بالمستقبل — تأكد من تاريخ التقرير.`), 6000);
    }
    if (loadError) return flash("⚠️ " + L(isAr, "Couldn't check this date's sheet — reload and try again.", "ما قدرنا نتأكد من ورقة هاليوم — حدّث الصفحة وجرّب مرة تانية."), 6000);

    const used = rows.filter(isFilled);
    if (!used.length) return flash("⚠️ " + L(isAr, "Add at least one rejected product.", "ضيف منتج مرفوض واحد على الأقل."));

    for (let i = 0; i < used.length; i++) {
      const r = used[i];
      const n = `${L(isAr, "Rejection", "حالة الرفض")} ${i + 1}`;
      const missing = [
        !String(r.supplier).trim() && L(isAr, "supplier", "المورد"),
        !(String(r.productName).trim() || String(r.itemCode).trim()) && L(isAr, "product", "المنتج"),
        !String(r.quantity).trim() && L(isAr, "quantity", "الكمية"),
        !r.reasonKey && L(isAr, "reason", "سبب الرفض"),
        !r.actionKey && L(isAr, "action taken", "الإجراء المتخذ"),
      ].filter(Boolean);
      if (missing.length) return flash(`⚠️ ${n}: ${missing.join(" · ")}`, 7000);
      if (r.reasonKey === "other" && !String(r.reasonDetail).trim()) {
        return flash(`⚠️ ${n}: ${L(isAr, "describe the reason", "اكتب تفاصيل السبب")}`, 6000);
      }
      if (r.reasonKey === "temp" && !String(r.productTemp).trim()) {
        return flash(`⚠️ ${n}: ${L(isAr, "product temperature", "حرارة المنتج")}`, 6000);
      }
      if (r.productionDate && r.expiryDate && r.expiryDate <= r.productionDate) {
        return flash(`⚠️ ${n}: ${L(isAr, "expiry must be after production", "تاريخ الانتهاء لازم يكون بعد الإنتاج")}`, 6000);
      }
    }
    const noPhoto = used.filter((r) => !r.photos.length).length;
    if (noPhoto && !window.confirm(L(isAr,
      `${noPhoto} rejection(s) have no photo of the product.\nSave anyway?`,
      `في ${noPhoto} حالة رفض بدون صورة للمنتج.\nبدك تحفظ هيك؟`))) return;
    if (!checkedBy.trim() || !verifiedBy.trim()) {
      return flash("⚠️ " + t("sig_checked_by") + " / " + t("sig_verified_by"));
    }

    const enOf = (list, key) => list.find((x) => x.key === key)?.en || "";
    const rejections = used.map((r) => ({
      ...Object.fromEntries(FIELD_KEYS.map((k) => [k, typeof r[k] === "string" ? r[k].trim() : r[k]])),
      reason: enOf(REJECTION_REASONS, r.reasonKey),
      action: enOf(REJECTION_ACTIONS, r.actionKey),
      photos: r.photos,
    }));
    const uniq = (k) => [...new Set(rejections.map((r) => r[k]).filter(Boolean))].join(" / ");

    const payload = {
      branch,
      documentNo,
      formRef: shownRef,
      reportDate: date,
      rejections,
      entries: rejections,
      supplier: uniq("supplier"),
      count: rejections.length,
      checkedBy,
      verifiedBy,
      savedAt: Date.now(),
    };

    setSaving(true);
    setOpMsg("⏳");
    try {
      const { queued, report } = await saveReport({
        body: { reporter, type, payload },
        id: recordId || null,
        label: `${branch} Receiving Rejection ${date}`,
      });
      if (!queued && !recordId) {
        const newId = report?.id ?? report?._id ?? null;
        if (newId) setRecordId(newId);
      }
      flash(queued ? queuedMessage(isAr ? "ar" : "en") : "✅", queued ? 7000 : 4000);
    } catch (e) {
      if (e?.status === 409) {
        flash("⚠️ " + L(isAr,
          "A sheet for this date was just saved from another device. It is loaded now — add your rejection to it and save again.",
          "انحفظت ورقة لهاليوم من جهاز تاني هلّق. فتحناها — ضيف حالة الرفض عليها واحفظ مرة تانية."), 9000);
        loadDay(date);
      } else {
        flash("❌ " + (e?.message || t("msg_failed")), 7000);
      }
    } finally {
      setSaving(false);
    }
  }

  const text = (i, key, extra = {}) => (
    <input type={extra.type || "text"} value={rows[i][key]} className="ph-input"
      onChange={(e) => patch(i, { [key]: e.target.value })} {...(extra.step ? { step: extra.step } : {})} />
  );

  return (
    <FormShell dir={dir}>
      <style>{STYLES}</style>
      <PRDReportHeader
        title="Receiving Rejection Report"
        titleAr="تقرير رفض استلام المنتج"
        subtitle={L(isAr, "Products refused on arrival", "منتجات مرفوضة عند الاستلام")}
        accent="#dc2626"
        fields={[
          { label: "Form ref.",          value: shownRef, onChange: ruleRef ? undefined : setFormRef },
          { labelKey: "hdr_revision_no", value: "0" },
          { label: t("hdr_branch"),      value: branch },
          { labelKey: "hdr_issued_by",   value: "QA" },
          { labelKey: "hdr_controlling", value: "Quality Controller" },
          { labelKey: "hdr_report_date", type: "date", value: date, onChange: setDate },
        ]}/>

      <GuidanceNote isAr={isAr} accent="#dc2626" items={REJECTION_GUIDANCE} />

      {loadingDay ? (
        <div className="rj-banner info">⏳ {L(isAr, "Checking this date…", "عم نتأكد من هاليوم…")}</div>
      ) : loadError ? (
        <div className="rj-banner warn">⚠️ {L(isAr, "Couldn't check whether this date already has a sheet. Reload before saving.", "ما قدرنا نتأكد إذا هاليوم إله ورقة. حدّث الصفحة قبل الحفظ.")}</div>
      ) : recordId ? (
        <div className="rj-banner info">📄 {L(isAr,
          "This date already has a rejection sheet — it is open below. Add a new refusal with “Add rejection”; saving updates the same sheet.",
          "هاليوم إله ورقة رفض محفوظة — فتحناها تحت. ضيف الرفض الجديد من «إضافة حالة رفض»، والحفظ بيحدّث نفس الورقة.")}</div>
      ) : (
        <div className="ph-hint">🧾 {L(isAr,
          "One sheet per day. Each refused product gets its own card.",
          "ورقة وحدة لكل يوم. كل منتج مرفوض إله بطاقة لحاله.")}</div>
      )}

      {rows.map((r, i) => (
        <section className="rj-card" key={i}>
          <div className="rj-head">
            <span className="rj-no">🚫 {L(isAr, "Rejection", "حالة رفض")} {i + 1}</span>
            <span className="rj-sum">
              {[r.supplier, r.productName, r.quantity && `${r.quantity} ${r.unit}`].filter(Boolean).join(" · ")}
            </span>
            {rows.length > 1 && (
              <button type="button" onClick={() => removeRejection(i)} className="ph-btn ph-btn-ghost">
                ✕ {L(isAr, "Remove", "حذف")}
              </button>
            )}
          </div>

          <div className="rj-section">🚚 {L(isAr, "Delivery", "التوريدة")}</div>
          <div className="rj-grid">
            <Field label={L(isAr, "Supplier", "المورد")} req>{text(i, "supplier")}</Field>
            <Field label={L(isAr, "Invoice / DN no.", "رقم الفاتورة / الإرسالية")}>{text(i, "invoiceNo")}</Field>
            <Field label={L(isAr, "Vehicle no.", "رقم المركبة")}>{text(i, "vehicleNo")}</Field>
            <Field label={L(isAr, "Driver name", "اسم السائق")}>{text(i, "driverName")}</Field>
          </div>

          <div className="rj-section">📦 {L(isAr, "Rejected product", "المنتج المرفوض")}</div>
          <div className="rj-grid">
            <Field label={L(isAr, "Item code", "كود الصنف")}>
              <ItemCodeInput code={r.itemCode} name={r.productName} className="ph-input"
                onChange={({ code, name }) => patch(i, { itemCode: code, productName: name })} />
            </Field>
            <Field label={L(isAr, "Product", "المنتج")} req>
              <ItemNameInput code={r.itemCode} name={r.productName} className="ph-input"
                placeholder={L(isAr, "Search code or product…", "ابحث بالكود أو اسم المنتج…")}
                onChange={({ code, name }) => patch(i, { itemCode: code, productName: name })} />
            </Field>
            <Field label={L(isAr, "Quantity rejected", "الكمية المرفوضة")} req>
              <div className="rj-qty">
                {text(i, "quantity", { type: "number", step: "0.01" })}
                <select value={r.unit} className="ph-select" onChange={(e) => patch(i, { unit: e.target.value })}>
                  {REJECTION_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </Field>
            <Field label={L(isAr, "Product °C", "حرارة المنتج °C")} req={r.reasonKey === "temp"}>{text(i, "productTemp", { type: "number", step: "0.1" })}</Field>
            <Field label={L(isAr, "Vehicle °C", "حرارة المركبة °C")}>{text(i, "vehicleTemp", { type: "number", step: "0.1" })}</Field>
            <Field label={L(isAr, "Production date", "تاريخ الإنتاج")}>{text(i, "productionDate", { type: "date" })}</Field>
            <Field label={L(isAr, "Expiry date", "تاريخ الانتهاء")}>{text(i, "expiryDate", { type: "date" })}</Field>
          </div>

          <div className="rj-section">⚠️ {L(isAr, "Reason & action", "السبب والإجراء")}</div>
          <div className="rj-grid">
            <Field label={L(isAr, "Reason for rejection", "سبب الرفض")} req>
              <select value={r.reasonKey} className="ph-select" onChange={(e) => patch(i, { reasonKey: e.target.value })}>
                <option value="">—</option>
                {REJECTION_REASONS.map((x) => <option key={x.key} value={x.key}>{isAr ? x.ar : x.en}</option>)}
              </select>
            </Field>
            <Field label={L(isAr, "Action taken", "الإجراء المتخذ")} req>
              <select value={r.actionKey} className="ph-select" onChange={(e) => patch(i, { actionKey: e.target.value })}>
                <option value="">—</option>
                {REJECTION_ACTIONS.map((x) => <option key={x.key} value={x.key}>{isAr ? x.ar : x.en}</option>)}
              </select>
            </Field>
            <Field label={L(isAr, "Supplier informed?", "تم إبلاغ المورد؟")}>
              <select value={r.supplierInformed} className="ph-select" onChange={(e) => patch(i, { supplierInformed: e.target.value })}>
                <option value="">—</option>
                <option value="yes">{L(isAr, "Yes", "نعم")}</option>
                <option value="no">{L(isAr, "No", "لا")}</option>
              </select>
            </Field>
            <Field label={L(isAr, "Informed whom", "تم إبلاغ مين")}>{text(i, "informedWho")}</Field>
            <Field wide label={L(isAr, "Reason details", "تفاصيل السبب")} req={r.reasonKey === "other"}>
              <textarea value={r.reasonDetail} className="ph-input rj-textarea"
                onChange={(e) => patch(i, { reasonDetail: e.target.value })} />
            </Field>
          </div>

          <div className="rj-section">📷 {L(isAr, "Photos of the product and label", "صور المنتج والملصق")}</div>
          <div className="rj-photos">
            {r.photos.map((src, k) => (
              <span key={k} className="rj-photo">
                <a href={src} target="_blank" rel="noreferrer"><img src={src} alt="" /></a>
                <button type="button" onClick={() => removePhoto(i, k)} title={t("btn_remove")}>×</button>
              </span>
            ))}
            {r.photos.length < MAX_PHOTOS && (
              <label className="rj-add-photo" title={L(isAr, "Add photos", "إضافة صور")}>
                {uploading === i ? "⏳" : "📷 +"}
                <input type="file" accept="image/*" multiple hidden
                  onChange={(e) => { addPhotos(i, e.target.files); e.target.value = ""; }} />
              </label>
            )}
            <span className="rj-sum">{r.photos.length} / {MAX_PHOTOS}</span>
          </div>

          <div className="rj-grid" style={{ marginTop: 10 }}>
            <Field wide label={L(isAr, "Notes", "ملاحظات")}>
              <textarea value={r.notes} className="ph-input rj-textarea" onChange={(e) => patch(i, { notes: e.target.value })} />
            </Field>
          </div>
        </section>
      ))}

      <button type="button" className="rj-add" onClick={addRejection}>
        ＋ {L(isAr, "Add rejection (another product)", "إضافة حالة رفض (منتج تاني)")}
      </button>

      <SignatureFooter t={t} checkedBy={checkedBy} setCheckedBy={setCheckedBy}
        verifiedBy={verifiedBy} setVerifiedBy={setVerifiedBy} />
      <SaveBar t={t} opMsg={opMsg} saving={saving || uploading >= 0} disabled={loadingDay} onSave={handleSave} />
    </FormShell>
  );
}
