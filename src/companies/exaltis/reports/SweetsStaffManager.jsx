// src/companies/exaltis/reports/SweetsStaffManager.jsx
//
// 👥 The confectionery staff list editor — opened from the forms that read it
// (Personal Hygiene, Sick Employee). There is no separate settings screen in
// the company-app shell, so the list is kept where it is used.
//
// Edits a working copy; nothing is written until "Save list". A photo goes to
// Cloudinary through uploadImage (never base64). A photo that is dropped is
// deleted from Cloudinary once the save that stops using it has gone through.

import { Bi, bi } from "./bilingual";
import React, { useEffect, useState } from "react";
import { usePageLang } from "../../../utils/pageLang";
import { uploadImage, deleteImage, thumbUrl } from "../../../utils/imageUpload";
import {
  fetchSweetsStaff,
  saveSweetsStaff,
  upsertSweetsStaff,
  removeSweetsStaff,
  normalizeEmpNo,
  COUNTRIES,
} from "./sweetsStaff";

const PHOTO_PURPOSE = "sweets_staff_photo";
const blank = { empNo: "", name: "", job: "", country: "", photo: "", active: true };

const sameEmp = (a, b) => normalizeEmpNo(a) === normalizeEmpNo(b);

const countryByEn = (en) => COUNTRIES.find((c) => c.en === en);

/* The dropdown's entries: sorted in the page's own language, "Other" last. A
   country saved earlier that is not in the list stays as its own entry. */
const countryEntries = (current) => {
  const cur = String(current || "").trim();
  const base = !cur || countryByEn(cur) ? COUNTRIES : [...COUNTRIES, { en: cur, ar: cur }];
  const sorted = base
    .filter((c) => c.en !== "Other")
    .sort((a, b) => bi(a.en, a.ar).localeCompare(bi(b.en, b.ar), undefined, { sensitivity: "base" }));
  return [...sorted, ...base.filter((c) => c.en === "Other")];
};

const countryText = (value) => {
  const hit = countryByEn(value);
  return hit ? bi(hit.en, hit.ar) : value;
};

/* upsertSweetsStaff throws English messages; show them in the page's language. */
const staffError = (e) => {
  const m = String(e?.message || e || "");
  if (/both required/i.test(m)) return bi("Employee number and name are both required.", "الرقم الوظيفي والاسم مطلوبان.");
  if (/already exists/i.test(m)) return bi("This employee number already exists.", "هذا الرقم الوظيفي موجود مسبقاً.");
  return m;
};

export default function SweetsStaffManager({ open, onClose, inline = false }) {
  usePageLang(); // re-render when the page switches language
  const [list, setList] = useState([]);
  const [saved, setSaved] = useState([]); // the list the server last returned
  const [pendingPhotos, setPendingPhotos] = useState([]); // saved photos to delete after the next save
  const [draft, setDraft] = useState(blank);
  const [editingNo, setEditingNo] = useState("");
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [dirty, setDirty] = useState(false);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    setMsg(bi("Loading…", "جارٍ التحميل…"));
    fetchSweetsStaff(ctrl.signal).then((server) => {
      if (ctrl.signal.aborted) return;
      if (Array.isArray(server)) { setList(server); setSaved(server); setMsg(""); }
      else setMsg(`⚠️ ${bi("Could not reach the server — try again before editing.", "تعذّر الوصول للخادم — حاول مجدداً قبل التعديل.")}`);
      setDirty(false);
    });
    return () => ctrl.abort();
  }, [open]);

  if (!open) return null;

  const original = (no) => (no ? list.find((s) => sameEmp(s.empNo, no)) : null);
  const originalPhoto = original(editingNo)?.photo || "";

  /* A photo no longer in use. One the server still holds waits for the next
     Save (the saved list points at it until then); one never saved goes now. */
  const retirePhoto = (url) => {
    if (!url) return;
    if (saved.some((s) => s.photo === url)) {
      setPendingPhotos((p) => (p.includes(url) ? p : [...p, url]));
    } else {
      deleteImage(url).catch((err) => { console.warn("SweetsStaffManager.jsx: ignored error", err); /* a stray file is harmless */  });
    }
  };

  const apply = () => {
    if (photoBusy) return;
    try {
      // Validate first (throws on a bad entry); never throw inside a state updater.
      const next = upsertSweetsStaff(list, draft, editingNo);
      const before = original(editingNo);
      if (before?.photo && before.photo !== draft.photo) retirePhoto(before.photo);
      setList(next);
      setDraft(blank);
      setEditingNo("");
      setDirty(true);
      setMsg("");
    } catch (e) {
      setMsg(`⚠️ ${staffError(e)}`);
    }
  };

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be picked again
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setMsg(`⚠️ ${bi("Please choose an image file.", "اختر ملف صورة.")}`);
      return;
    }
    const prev = draft.photo;
    setPhotoBusy(true);
    try {
      const url = await uploadImage(file, PHOTO_PURPOSE);
      if (prev && prev !== originalPhoto) retirePhoto(prev);
      setDraft((d) => ({ ...d, photo: url }));
      setMsg("");
    } catch (err) {
      setMsg(`⚠️ ${bi("Photo upload failed.", "فشل رفع الصورة.")} ${err?.message || ""}`.trim());
    } finally {
      setPhotoBusy(false);
    }
  };

  const dropDraftPhoto = () => {
    if (draft.photo && draft.photo !== originalPhoto) retirePhoto(draft.photo);
    setDraft((d) => ({ ...d, photo: "" }));
  };

  const cancelEdit = () => {
    if (draft.photo && draft.photo !== originalPhoto) retirePhoto(draft.photo);
    setDraft(blank);
    setEditingNo("");
  };

  const save = async () => {
    setBusy(true);
    try {
      const stored = await saveSweetsStaff(list);
      setList(stored);
      setSaved(stored);
      setDirty(false);
      const gone = pendingPhotos;
      setPendingPhotos([]);
      gone.forEach((url) => deleteImage(url).catch((err) => { console.warn("SweetsStaffManager.jsx: ignored error", err); /* a stray file is harmless */  }));
      setMsg(`✅ ${bi("Saved", "تم الحفظ")} — ${stored.length} ${bi("people", "موظف")}.`);
    } catch (e) {
      setMsg(`❌ ${bi("Save failed.", "فشل الحفظ.")} ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (dirty && !window.confirm(bi("Close without saving the staff list?", "إغلاق دون حفظ القائمة؟"))) return;
    onClose?.();
  };

  const needle = q.trim().toLowerCase();
  const shown = needle
    ? list.filter((s) => `${s.empNo} ${s.name} ${s.job} ${s.country} ${countryByEn(s.country)?.ar || ""}`.toLowerCase().includes(needle))
    : list;

  // inline: a page section (Settings) — no pop-up, the page has its own Back button.
  const panel = (
    <div style={inline ? { ...S.box, ...S.inline } : S.box} onClick={inline ? undefined : (e) => e.stopPropagation()} role={inline ? "region" : undefined} aria-label={inline ? bi("Staff List", "قائمة الموظفين") : undefined}>
      <div style={S.head}>
        <div>
          <div style={S.title}>👥 <Bi en="Staff List" ar="قائمة الموظفين" /></div>
          <div style={S.sub}>
            <Bi en="Active people fill the Personal Hygiene sheet and the Sick Employee pickers." ar="الموظفون النشطون يظهرون في ورقة النظافة الشخصية واختيار الموظف المريض." />
          </div>
        </div>
        {!inline && <button type="button" style={S.x} onClick={close} aria-label={bi("Close", "إغلاق")}>✕</button>}
      </div>

      <div style={S.form} onKeyDown={(e) => { if (e.key === "Enter" && e.target.tagName !== "SELECT") { e.preventDefault(); apply(); } }}>
        <div style={S.photoBox}>
          {draft.photo
            ? <img src={thumbUrl(draft.photo, 120)} alt={draft.name || bi("Photo", "صورة")} style={S.avatarLg} />
            : <span style={S.avatarLgBlank} aria-hidden="true">👤</span>}
          <label style={{ ...S.ghost, ...S.upload, opacity: photoBusy ? 0.6 : 1 }}>
            {photoBusy ? <Bi en="Uploading…" ar="جارٍ الرفع…" /> : <>📷 <Bi en="Photo" ar="صورة" /></>}
            <input type="file" accept="image/*" hidden disabled={photoBusy} onChange={pickPhoto} />
          </label>
          {draft.photo && (
            <button type="button" style={S.ghost} onClick={dropDraftPhoto}>
              <Bi en="Remove photo" ar="حذف الصورة" />
            </button>
          )}
        </div>
        <input style={S.in} placeholder={bi("Emp. No.", "الرقم الوظيفي")} value={draft.empNo}
          onChange={(e) => setDraft({ ...draft, empNo: e.target.value })} />
        <input style={{ ...S.in, flex: 2 }} placeholder={bi("Full name", "الاسم الكامل")} value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        <input style={{ ...S.in, flex: 1.2 }} placeholder={bi("Position", "المنصب")} value={draft.job}
          onChange={(e) => setDraft({ ...draft, job: e.target.value })} />
        <select style={{ ...S.in, flex: 1.2 }} value={draft.country} aria-label={bi("Country", "الدولة")}
          onChange={(e) => setDraft({ ...draft, country: e.target.value })}>
          <option value="">{bi("Country…", "الدولة…")}</option>
          {countryEntries(draft.country).map((c) => (
            <option key={c.en} value={c.en}>{bi(c.en, c.ar)}</option>
          ))}
        </select>
        <button type="button" style={{ ...S.primary, opacity: photoBusy ? 0.6 : 1 }} disabled={photoBusy} onClick={apply}>
          {editingNo ? <Bi en="Update" ar="تحديث" /> : <>＋ <Bi en="Add" ar="إضافة" /></>}
        </button>
        {editingNo && (
          <button type="button" style={S.ghost} onClick={cancelEdit}><Bi en="Cancel" ar="إلغاء" /></button>
        )}
      </div>

      <input style={{ ...S.in, width: "100%", margin: "0 0 10px" }} placeholder={bi("🔎 Search…", "🔎 بحث…")}
        value={q} onChange={(e) => setQ(e.target.value)} />

      <div style={S.tableWrap}>
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}><Bi en="Photo" ar="الصورة" /></th>
              <th style={S.th}><Bi en="Emp. No." ar="الرقم الوظيفي" /></th>
              <th style={S.th}><Bi en="Name" ar="الاسم" /></th>
              <th style={S.th}><Bi en="Position" ar="المنصب" /></th>
              <th style={S.th}><Bi en="Country" ar="الدولة" /></th>
              <th style={S.th}><Bi en="Active" ar="نشط" /></th>
              <th style={S.th} />
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr><td style={{ ...S.td, textAlign: "center", color: "#64748b" }} colSpan={7}>
                {list.length ? <Bi en="No match." ar="لا توجد نتيجة." /> : <Bi en="No staff yet — add the first person above." ar="لا يوجد موظفون — أضف أول شخص أعلاه." />}
              </td></tr>
            )}
            {shown.map((s) => (
              <tr key={s.empNo} style={s.active ? null : { opacity: 0.55 }}>
                <td style={S.td}>
                  {s.photo
                    ? <img src={thumbUrl(s.photo, 80)} alt={s.name} style={S.avatar} />
                    : <span style={S.avatarBlank} aria-hidden="true">👤</span>}
                </td>
                <td style={S.td}>{s.empNo}</td>
                <td style={{ ...S.td, fontWeight: 800 }}>{s.name}</td>
                <td style={S.td}>{s.job}</td>
                <td style={S.td}>{countryText(s.country)}</td>
                <td style={S.td}>
                  <input type="checkbox" checked={s.active} aria-label={bi("Active", "نشط")}
                    onChange={() => { setList((l) => upsertSweetsStaff(l, { ...s, active: !s.active }, s.empNo)); setDirty(true); }} />
                </td>
                <td style={{ ...S.td, whiteSpace: "nowrap", textAlign: "end" }}>
                  <button type="button" style={S.mini}
                    onClick={() => { setDraft(s); setEditingNo(s.empNo); }}><Bi en="Edit" ar="تعديل" /></button>
                  <button type="button" style={{ ...S.mini, color: "#b91c1c" }}
                    onClick={() => {
                      if (!window.confirm(bi(`Remove ${s.name} from the list?`, `حذف ${s.name} من القائمة؟`))) return;
                      retirePhoto(s.photo);
                      setList((l) => removeSweetsStaff(l, s.empNo));
                      setDirty(true);
                    }}><Bi en="Remove" ar="حذف" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={S.foot}>
        <span style={S.msg}>{msg || (dirty ? bi("Unsaved changes", "تغييرات غير محفوظة") : `${list.length} ${bi("people", "موظف")}`)}</span>
        {!inline && <button type="button" style={S.ghost} onClick={close}><Bi en="Close" ar="إغلاق" /></button>}
        <button type="button" style={{ ...S.primary, opacity: busy || !dirty ? 0.6 : 1 }}
          disabled={busy || !dirty} onClick={save}>
          {busy ? <Bi en="Saving…" ar="جارٍ الحفظ…" /> : <>💾 <Bi en="Save list" ar="حفظ القائمة" /></>}
        </button>
      </div>
    </div>
  );

  if (inline) return panel;
  return (
    <div style={S.backdrop} role="dialog" aria-modal="true" onClick={close}>
      {panel}
    </div>
  );
}

const S = {
  inline: { width: "100%", maxHeight: "none", boxShadow: "none", border: "1px solid #e2e8f0" },
  backdrop: { position: "fixed", inset: 0, background: "rgba(15,23,42,.45)", zIndex: 1000, display: "grid", placeItems: "center", padding: 16 },
  box: { width: "min(860px,100%)", maxHeight: "90vh", display: "flex", flexDirection: "column", background: "#fff", borderRadius: 16, padding: 18, boxShadow: "0 30px 80px rgba(15,23,42,.35)", color: "#0f172a" },
  head: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, marginBottom: 12 },
  title: { fontWeight: 1000, fontSize: 18 },
  sub: { color: "#64748b", fontWeight: 600, fontSize: 13, marginTop: 2 },
  x: { border: "none", background: "#f1f5f9", borderRadius: 8, width: 32, height: 32, cursor: "pointer", fontWeight: 900 },
  form: { display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10, alignItems: "center" },
  photoBox: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  avatarLg: { width: 56, height: 56, borderRadius: "50%", objectFit: "cover", border: "1px solid #e2e8f0", display: "block" },
  avatarLgBlank: { width: 56, height: 56, borderRadius: "50%", background: "#f1f5f9", display: "inline-grid", placeItems: "center", fontSize: 26 },
  avatar: { width: 36, height: 36, borderRadius: "50%", objectFit: "cover", border: "1px solid #e2e8f0", display: "block" },
  avatarBlank: { width: 36, height: 36, borderRadius: "50%", background: "#f1f5f9", display: "inline-grid", placeItems: "center", fontSize: 16 },
  upload: { display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer" },
  in: { flex: 1, minWidth: 190, padding: "9px 11px", borderRadius: 9, border: "1px solid #cbd5e1", fontWeight: 700, boxSizing: "border-box", fontFamily: "inherit" },
  primary: { padding: "9px 16px", borderRadius: 9, border: "none", background: "linear-gradient(135deg,#0f766e,#0891b2)", color: "#fff", fontWeight: 900, cursor: "pointer" },
  ghost: { padding: "9px 14px", borderRadius: 9, border: "1px solid #cbd5e1", background: "#fff", fontWeight: 800, cursor: "pointer" },
  mini: { padding: "4px 10px", marginInlineStart: 6, borderRadius: 7, border: "1px solid #e2e8f0", background: "#fff", fontWeight: 800, cursor: "pointer" },
  tableWrap: { overflow: "auto", flex: 1, border: "1px solid #e2e8f0", borderRadius: 10 },
  table: { width: "100%", borderCollapse: "collapse" },
  th: { position: "sticky", top: 0, background: "#f8fafc", textAlign: "start", padding: "8px 10px", fontSize: 12, color: "#475569", borderBottom: "1px solid #e2e8f0" },
  td: { padding: "7px 10px", borderBottom: "1px solid #f1f5f9", fontSize: 13.5 },
  foot: { display: "flex", alignItems: "center", gap: 8, marginTop: 12 },
  msg: { marginInlineEnd: "auto", color: "#475569", fontWeight: 700, fontSize: 13 },
};
