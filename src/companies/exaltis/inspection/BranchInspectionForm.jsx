// src/companies/exaltis/inspection/BranchInspectionForm.jsx
// The branch inspection form, for a new report and for editing a saved one.
// Header, the findings table (before and correction photos) and the footer.
//
// Saving: a new report is POSTed; an edited one is PUT by its id. Never by date,
// so a second report on the same day is not overwritten.
//
// Photos are uploaded as they are picked, so the form holds only URLs. A photo
// removed before saving is deleted at once. A photo of a saved report that the
// edit removes is deleted only after the save succeeds, so a failed save never
// leaves the saved report pointing at a deleted file.
// A new report is kept as a draft in this browser until it is saved or reset.
import React, { useEffect, useRef, useState } from "react";
import { usePageLang } from "../../../utils/pageLang";
import { deleteImage, uploadImage } from "../../../utils/imageUpload";
import BranchInspectionTable from "./BranchInspectionTable";
import { saveBranchInspection } from "./branchInspectionApi";
import { S } from "./branchInspectionStyles";
import {
  DEFAULT_BRANCH,
  MAX_PHOTOS,
  REPORT_TYPE,
  allPhotoUrls,
  buildPayload,
  isUsedFinding,
  isoDate,
  kpisOf,
  makeFinding,
  makeFooter,
  makeHeader,
  validateReport,
} from "./branchInspectionModel";

const DRAFT_KEY = "sweets_branch_inspection_draft_v1";
const BLANK_ROWS = 3;

const dropPhoto = (url) => deleteImage(url).catch((err) => console.warn("Photo not deleted:", err));

function currentUserName() {
  try {
    const u = JSON.parse(localStorage.getItem("currentUser") || "{}");
    return u.displayName || u.username || "";
  } catch {
    return "";
  }
}

function blankForm() {
  return {
    header: makeHeader({ date: isoDate(), branch: DEFAULT_BRANCH, auditedBy: currentUserName() }),
    findings: Array.from({ length: BLANK_ROWS }, () => makeFinding()),
    footer: makeFooter(),
  };
}

function fromSaved(report) {
  return {
    header: report.header,
    findings: report.findings.length ? report.findings : [makeFinding()],
    footer: report.footer,
  };
}

function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    if (!d || !d.header || !Array.isArray(d.findings)) return null;
    return {
      header: makeHeader(d.header),
      findings: d.findings.length ? d.findings.map((f) => makeFinding(f)) : [makeFinding()],
      footer: makeFooter(d.footer),
    };
  } catch {
    return null;
  }
}

function writeDraft(form) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
  } catch (err) { console.warn("BranchInspectionForm.jsx: ignored error", err);
    /* storage full or blocked: the form still works, it is just not kept */
   }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch (err) { console.warn("BranchInspectionForm.jsx: ignored error", err);
    /* nothing to clear */
   }
}

/** A form with nothing typed in is not kept as a draft. */
function hasContent({ header, findings, footer }) {
  return (
    findings.some(isUsedFinding) ||
    header.reportNo.trim() !== "" ||
    header.branchSupervisor.trim() !== "" ||
    footer.commentForNext.trim() !== "" ||
    footer.reviewedBy.trim() !== ""
  );
}

function startState(report) {
  if (report) return { form: fromSaved(report), restored: false };
  const draft = readDraft();
  return draft ? { form: draft, restored: true } : { form: blankForm(), restored: false };
}

function validationMessage(check, tt) {
  switch (check.code) {
    case "date":
      return tt("Choose the inspection date.", "اختر تاريخ التفتيش.");
    case "branch":
      return tt("Enter the branch name.", "اكتب اسم الفرع.");
    case "no-findings":
      return tt("Add at least one finding before saving.", "أضف ملاحظة واحدة على الأقل قبل الحفظ.");
    case "no-description":
      return tt(`Row ${check.row}: describe the finding.`, `السطر ${check.row}: اكتب وصف الملاحظة.`);
    default:
      return tt("Check the form.", "راجع النموذج.");
  }
}

function Field({ label, children }) {
  return (
    <label style={S.fieldBox}>
      <span style={S.fieldLabel}>{label}</span>
      {children}
    </label>
  );
}

export default function BranchInspectionForm({ report = null, onSaved, onCancel }) {
  const isAr = usePageLang() === "ar";
  const tt = (en, ar) => (isAr ? ar : en);
  const editing = report !== null;

  const [start] = useState(() => startState(report));
  const [form, setForm] = useState(start.form);
  const [restored, setRestored] = useState(start.restored);
  const [uploading, setUploading] = useState({});
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const formRef = useRef(form);
  formRef.current = form;
  const savingRef = useRef(false);
  const hoverRef = useRef(null);
  const addRef = useRef(null);

  // Photos already on the saved report (empty for a new one).
  const savedUrls = () => new Set(editing ? allPhotoUrls(report.findings) : []);

  useEffect(() => {
    if (editing) return;
    if (hasContent(form)) writeDraft(form);
    else clearDraft();
  }, [form, editing]);

  // Ctrl+V while the pointer is over a photo cell puts the picture in that cell.
  useEffect(() => {
    function onPaste(e) {
      const target = hoverRef.current;
      if (!target) return;
      const files = Array.from(e.clipboardData?.files || []).filter((f) => /^image\//.test(f.type));
      if (!files.length) return;
      e.preventDefault();
      addRef.current(target.idx, target.field, files);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  function setFindings(update) {
    setForm((f) => ({ ...f, findings: update(f.findings) }));
  }
  function setHeader(patch) {
    setForm((f) => ({ ...f, header: { ...f.header, ...patch } }));
  }
  function setFooter(patch) {
    setForm((f) => ({ ...f, footer: { ...f.footer, ...patch } }));
  }
  function changeRow(idx, patch) {
    setFindings((rows) => rows.map((row, r) => (r === idx ? { ...row, ...patch } : row)));
  }
  function addRow() {
    setFindings((rows) => [...rows, makeFinding()]);
  }
  function markAllClosed() {
    setFindings((rows) => rows.map((row) => (isUsedFinding(row) ? { ...row, status: "Closed" } : row)));
  }

  async function addPhotos(idx, field, files) {
    const key = `${idx}:${field}`;
    const have = formRef.current.findings[idx]?.[field]?.length ?? 0;
    const room = Math.max(0, MAX_PHOTOS - have);
    if (room === 0) {
      setNotice({ kind: "err", text: tt(`This cell already holds ${MAX_PHOTOS} photos.`, `هذه الخانة تحتوي على ${MAX_PHOTOS} صور بالفعل.`) });
      return;
    }
    const picked = files.slice(0, room);
    const urls = [];
    setUploading((u) => ({ ...u, [key]: true }));
    try {
      for (const file of picked) urls.push(await uploadImage(file, REPORT_TYPE));
    } catch (err) {
      setNotice({ kind: "err", text: tt("Photo upload failed: ", "فشل رفع الصورة: ") + (err?.message || "") });
    } finally {
      // Photos that did upload are kept even if a later one failed.
      if (urls.length) {
        setFindings((rows) =>
          rows.map((row, r) => (r === idx ? { ...row, [field]: [...row[field], ...urls].slice(0, MAX_PHOTOS) } : row))
        );
      }
      setUploading((u) => {
        const next = { ...u };
        delete next[key];
        return next;
      });
    }
    if (picked.length < files.length) {
      setNotice({
        kind: "err",
        text: tt(
          `Only ${room} more photo(s) fit in this cell (maximum ${MAX_PHOTOS}).`,
          `يتسع لـ ${room} صور أخرى فقط في هذه الخانة (الحد الأقصى ${MAX_PHOTOS}).`
        ),
      });
    }
  }
  addRef.current = addPhotos;

  function removePhoto(idx, field, i) {
    const url = formRef.current.findings[idx]?.[field]?.[i];
    setFindings((rows) =>
      rows.map((row, r) => (r === idx ? { ...row, [field]: row[field].filter((_, k) => k !== i) } : row))
    );
    if (url && !savedUrls().has(url)) dropPhoto(url);
  }

  function removeRow(idx) {
    const row = formRef.current.findings[idx];
    if (!row) return;
    if (isUsedFinding(row) && !window.confirm(tt("Remove this row and its photos?", "حذف هذا السطر وصوره؟"))) return;
    const keep = savedUrls();
    allPhotoUrls([row])
      .filter((u) => !keep.has(u))
      .forEach((u) => dropPhoto(u));
    setFindings((rows) => rows.filter((_, r) => r !== idx));
  }

  // Deletes the photos this form added that no saved report uses.
  function discardUnsavedPhotos() {
    const keep = savedUrls();
    allPhotoUrls(formRef.current.findings)
      .filter((u) => !keep.has(u))
      .forEach((u) => dropPhoto(u));
  }

  function resetForm() {
    const question = editing
      ? tt("Undo every change made since the report was saved?", "التراجع عن كل التعديلات منذ آخر حفظ للتقرير؟")
      : tt("Clear the whole form? Photos added here that are not saved will be deleted.", "مسح النموذج كله؟ ستُحذف الصور المضافة هنا وغير المحفوظة.");
    if (!window.confirm(question)) return;
    discardUnsavedPhotos();
    setForm(editing ? fromSaved(report) : blankForm());
    setRestored(false);
    setNotice(null);
  }

  function cancelEdit() {
    if (!window.confirm(tt("Leave without saving? Changes made here will be lost.", "المغادرة دون حفظ؟ التغييرات هنا ستضيع."))) return;
    discardUnsavedPhotos();
    onCancel?.();
  }

  async function save() {
    if (savingRef.current) return;
    const check = validateReport({ header: form.header, findings: form.findings });
    if (!check.ok) {
      setNotice({ kind: "err", text: validationMessage(check, tt) });
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setNotice(null);
    try {
      const payload = buildPayload({
        header: form.header,
        findings: form.findings,
        footer: form.footer,
        createdAt: report?.createdAt,
      });
      await saveBranchInspection({ id: report?.id, payload });
      if (editing) {
        const kept = new Set(allPhotoUrls(payload.table));
        savedUrls().forEach((u) => {
          if (!kept.has(u)) dropPhoto(u);
        });
      } else {
        clearDraft();
      }
      onSaved?.({ header: payload.header, kpis: payload.kpis });
    } catch (err) {
      setNotice({
        kind: "err",
        text: tt(
          `Not saved (${err?.message || "connection problem"}). Everything you entered is still here.`,
          `لم يُحفظ (${err?.message || "مشكلة في الاتصال"}). كل ما أدخلته ما زال في النموذج.`
        ),
      });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const k = kpisOf(form.findings);
  const tiles = [
    [tt("Findings", "الملاحظات"), k.total],
    [tt("Open", "مفتوح"), k.open],
    [tt("In progress", "قيد التنفيذ"), k.inProgress],
    [tt("Closed", "مغلق"), k.closed],
    [tt("High risk", "خطر عالٍ"), k.highRisk],
    [tt("Closed %", "نسبة الإغلاق"), `${k.percentClosed}%`],
  ];

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {restored && (
        <div style={S.note}>
          {tt(
            "A draft saved in this browser was restored. It stays here until you save the report or reset the form.",
            "استُعيدت مسودة محفوظة في هذا المتصفح، وتبقى حتى تحفظ التقرير أو تمسح النموذج."
          )}
        </div>
      )}

      <div style={S.metaGrid}>
        <Field label={tt("Inspection date *", "تاريخ التفتيش *")}>
          <input type="date" style={S.input} value={form.header.date} onChange={(e) => setHeader({ date: e.target.value })} />
        </Field>
        <Field label={tt("Report no.", "رقم التقرير")}>
          <input
            style={S.input}
            value={form.header.reportNo}
            placeholder={tt("Optional", "اختياري")}
            onChange={(e) => setHeader({ reportNo: e.target.value })}
          />
        </Field>
        <Field label={tt("Branch *", "الفرع *")}>
          <input style={S.input} value={form.header.branch} onChange={(e) => setHeader({ branch: e.target.value })} />
        </Field>
        <Field label={tt("Audited by", "قام بالتفتيش")}>
          <input style={S.input} value={form.header.auditedBy} onChange={(e) => setHeader({ auditedBy: e.target.value })} />
        </Field>
        <Field label={tt("Branch supervisor", "مشرف الفرع")}>
          <input
            style={S.input}
            value={form.header.branchSupervisor}
            onChange={(e) => setHeader({ branchSupervisor: e.target.value })}
          />
        </Field>
      </div>

      <div style={S.kpiRow}>
        {tiles.map(([label, value]) => (
          <div key={label} style={S.kpi}>
            <span style={S.kpiLabel}>{label}</span>
            <span style={S.kpiValue}>{value}</span>
          </div>
        ))}
      </div>

      <div style={S.toolbar}>
        <button type="button" style={S.btnPrimary} onClick={addRow}>
          {tt("+ Add row", "+ إضافة سطر")}
        </button>
        <button type="button" style={S.btnSuccess} onClick={markAllClosed}>
          {tt("Mark all closed", "إغلاق الكل")}
        </button>
        <button type="button" style={S.btnDanger} onClick={resetForm}>
          {editing ? tt("Undo changes", "التراجع عن التعديلات") : tt("Reset form", "مسح النموذج")}
        </button>
      </div>

      <BranchInspectionTable
        findings={form.findings}
        uploading={uploading}
        onChange={changeRow}
        onAddPhotos={addPhotos}
        onRemovePhoto={removePhoto}
        onRemoveRow={removeRow}
        onCellHover={(idx, field) => {
          hoverRef.current = { idx, field };
        }}
        onCellLeave={() => {
          hoverRef.current = null;
        }}
      />

      <div style={S.metaGrid}>
        <Field label={tt("Comment for the next inspection", "ملاحظات للتفتيش القادم")}>
          <textarea
            rows={3}
            style={{ ...S.input, resize: "vertical" }}
            value={form.footer.commentForNext}
            onChange={(e) => setFooter({ commentForNext: e.target.value })}
          />
        </Field>
        <Field label={tt("Reviewed and verified by", "تمت المراجعة والتحقق بواسطة")}>
          <input
            style={S.input}
            value={form.footer.reviewedBy}
            onChange={(e) => setFooter({ reviewedBy: e.target.value })}
          />
        </Field>
      </div>

      <div style={S.saveBar}>
        <button type="button" style={S.btnSave} disabled={saving} onClick={save}>
          {saving ? tt("Saving…", "جارٍ الحفظ…") : editing ? tt("Save changes", "حفظ التعديلات") : tt("Save report", "حفظ التقرير")}
        </button>
        {onCancel && (
          <button type="button" style={S.btnGhost} onClick={cancelEdit}>
            {tt("Cancel", "إلغاء")}
          </button>
        )}
        {notice && <span style={S.errText}>{notice.text}</span>}
      </div>
    </div>
  );
}
