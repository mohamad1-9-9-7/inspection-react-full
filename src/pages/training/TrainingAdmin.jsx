// src/pages/training/TrainingAdmin.jsx
// 🛠️ Training Admin — one card per training. The card opens ONE editor that
// holds everything about that training (name, quiz rules, certificate
// validity, training content, questions, links); one Save writes it all.
//
// Data (all in /api/reports):
//   training_config     ONE record { modules, hidden, meta } — the shape is
//                       documented at registerTrainingConfig() in
//                       TrainingSessionsList.helpers.js. Sessions, the quiz
//                       link and certificates read pass mark / quiz size /
//                       shuffle / validity from meta.
//   training_questions  one record per module { module, questions[] }
//   training_reference  per module: the main record carrying `content`
//                       (session sheet + certificate topics) + link records.
// A module KEY never changes after creation: renaming edits labelEn/labelAr,
// so old sessions and question banks stay attached. Deleting only hides the
// key (config.hidden) — sessions, questions and content are kept and the
// training can be restored.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  API_BASE, MODULES_AR, MODULE_DEFAULTS,
  useGlobalLang, getModuleName, registerTrainingConfig, getModuleSettings,
} from "./TrainingSessionsList.helpers";
import { seedQuestions, seedContent, SEED_MODULES, moduleListFor, invalidateTrainingCatalog } from "./trainingCatalog";
import { hideSectionLangToggle } from "../../utils/appLang";
import { uploadImage, deleteImage, thumbUrl } from "../../utils/imageUpload";
import { parseRefSections, addSectionImage, removeSectionImage, imgSrcFor } from "./TrainingReferenceModal";
import { notify } from '../../utils/notify';

const REPORTS_URL = `${API_BASE}/api/reports`;

/* ===================== Text ===================== */
const TXT = {
  en: {
    title: "Training Admin",
    sub: "Every training is one card. Open it to set its questions, quiz rules, certificate and content.",
    btnNew: "➕ New training", btnBackup: "⬇ Backup", btnRestore: "⬆ Import / Restore", btnBack: "↩ Back", btnReload: "🔄",
    search: "Search trainings…", nTrainings: "{0} trainings", nQuestions: "{0} questions",
    qBuiltin: "{0} built-in questions", qCustom: "{0} questions", qNone: "No questions — the trainee link can't be created",
    incomplete: "{0} incomplete", pass: "Pass {0}%", validity: "Certificate {0} mo",
    allQs: "All questions per quiz", perQuiz: "{0} per quiz", shuffled: "🔀 Shuffled",
    hasContent: "📄 Content", noContent: "📄 No content", nLinks: "🔗 {0}",
    open: "Open", up: "Move up", down: "Move down",
    deletedTitle: "Deleted trainings", restoreOne: "↩ Restore", empty: "No trainings match the search.",
    loading: "Loading…", loadFailBanner: "Could not load the training data — editing is disabled so nothing gets overwritten. Press 🔄 to retry.",
    editTitle: "Edit training", newTitle: "New training",
    sBasic: "1 · Name & look", nameEn: "Name (English) *", nameAr: "Name (Arabic)",
    keyHint: "Past sessions stay linked to this training even if you rename it.",
    icon: "Icon", color: "Color", desc: "Short description",
    sRules: "2 · Quiz & certificate", passMark: "Pass mark (%)", quizSize: "Questions per quiz",
    quizSizeHint: "0 = all questions. A session with a level uses this many of that level.",
    shuffle: "Shuffle the questions (each session gets its own order)", validityM: "Certificate valid for (months)",
    sContent: "3 · Training content", contentHint: "Printed on the session sheet; lines starting with A), B)… become the certificate topics.",
    contentBuiltin: "Built-in text — saved only if you change it", resetContent: "Reset to built-in text",
    sPhotos: "📷 Pictures per section", photosHint: "Upload a photo or drawing for any section; it shows inside that section in the Reference window.", addPhoto: "📷 Add picture", uploading: "Uploading…", noSections: "Write sections first (lines starting with A), B)…).", eUpload: "Upload failed: {0}", rmPhoto: "Remove this picture?",
    sQuestions: "4 · Questions", editLang: "Writing in", addQ: "➕ Add question", useBuiltinQs: "Use built-in questions ({0})",
    qSourceBuiltin: "Built-in questions — they become yours when you change them",
    qText: "Question", options: "Answers — tick the correct one", addOpt: "+ Answer", difficulty: "Level",
    missingLang: "{0} missing", noQsHint: "No questions yet. Add at least 3 so the trainee link works.",
    sLinks: "5 · Links & files", addLink: "➕ Add link", linkTitle: "Title", linkUrl: "https://…", noLinks: "No links.",
    save: "💾 Save", saving: "Saving…", cancel: "Cancel", del: "🗑 Delete training",
    dup: "Duplicate", remove: "Remove",
    tSaved: "Saved ✓", tDeleted: "Training removed — restore it from “Deleted trainings”", tRestored: "Restored ✓",
    tLoadFail: "Could not load: {0}", tBackup: "Backup downloaded ✓",
    eName: "The English name is required", eExists: "A training with this name already exists",
    eExistsHidden: "This name belongs to a deleted training — restore it from “Deleted trainings”",
    ePass: "Pass mark must be between 1 and 100", eValid: "Validity must be 1–120 months", eSize: "Questions per quiz must be 0–100",
    eQ: "Question {0}: fill the question and every answer in each language you use, with at least 2 answers",
    cDel: "Remove “{0}”?\n\nPast sessions, its questions and content are kept. You can restore it from “Deleted trainings”.",
    cClose: "Discard the unsaved changes?", cBuiltinQs: "Replace the current questions with the {0} built-in ones?",
    cRestore: "Restore this backup?\n\nTrainings, questions and content in the file overwrite the current ones. Anything not in the file is kept.",
    eBadFile: "This is not a Training Admin backup file",
    cPack: "Add “{0}”?\n\n{1} trainings get Urdu questions and/or pictures. Only what is missing is added — your own edits are kept.",
    tPack: "Added: Urdu for {0} questions, {1} pictures ✓",
    convertNote: "The built-in trainings still run from the program's code. Convert them once into saved data — after that every training (questions, content, Arabic name) is exactly what you see and edit here.",
    btnConvert: "🌱 Convert built-in trainings to data",
    cConvert: "Save the built-in questions and content of every built-in training as data?\n\nTrainings you already edited are not touched. After this, nothing is read from the program's code.",
    tConverted: "Converted ✓ — {0} question banks and {1} contents saved",
  },
  ar: {
    title: "إدارة التدريب",
    sub: "كل تدريب بكرت واحد. افتحه لتضبط أسئلته وشروط الاختبار والشهادة والمحتوى.",
    btnNew: "➕ تدريب جديد", btnBackup: "⬇ نسخة احتياطية", btnRestore: "⬆ استيراد / استعادة", btnBack: "↩ رجوع", btnReload: "🔄",
    search: "ابحث عن تدريب…", nTrainings: "{0} تدريب", nQuestions: "{0} سؤال",
    qBuiltin: "{0} سؤال مدمج", qCustom: "{0} سؤال", qNone: "لا يوجد أسئلة — ما بينعمل رابط للمتدرب",
    incomplete: "{0} ناقص", pass: "النجاح {0}%", validity: "الشهادة {0} شهر",
    allQs: "كل الأسئلة بالاختبار", perQuiz: "{0} بكل اختبار", shuffled: "🔀 عشوائي",
    hasContent: "📄 محتوى", noContent: "📄 بلا محتوى", nLinks: "🔗 {0}",
    open: "فتح", up: "لفوق", down: "لتحت",
    deletedTitle: "تدريبات محذوفة", restoreOne: "↩ استرجاع", empty: "لا يوجد تدريب مطابق للبحث.",
    loading: "جارٍ التحميل…", loadFailBanner: "ما قدرنا نحمّل بيانات التدريب — التعديل موقوف حتى ما ينكتب فوق شي. اضغط 🔄 لإعادة المحاولة.",
    editTitle: "تعديل التدريب", newTitle: "تدريب جديد",
    sBasic: "١ · الاسم والشكل", nameEn: "الاسم (إنكليزي) *", nameAr: "الاسم (عربي)",
    keyHint: "الجلسات السابقة بتضل مربوطة بهالتدريب حتى لو غيّرت اسمه.",
    icon: "الأيقونة", color: "اللون", desc: "وصف مختصر",
    sRules: "٢ · الاختبار والشهادة", passMark: "نسبة النجاح (%)", quizSize: "عدد الأسئلة بالاختبار",
    quizSizeHint: "0 = كل الأسئلة. الجلسة اللي إلها مستوى بتاخد هالعدد من نفس المستوى.",
    shuffle: "ترتيب الأسئلة عشوائي (كل جلسة إلها ترتيبها)", validityM: "صلاحية الشهادة (أشهر)",
    sContent: "٣ · محتوى التدريب", contentHint: "بينطبع على ورقة الجلسة؛ الأسطر اللي بتبلّش بـ A) و B)… بتصير مواضيع الشهادة.",
    contentBuiltin: "نص مدمج — بينحفظ بس إذا عدّلته", resetContent: "رجّع النص المدمج",
    sPhotos: "📷 صور لكل قسم", photosHint: "ارفع صورة أو رسمة لأي قسم؛ بتطلع جوّا هالقسم بنافذة المرجع.", addPhoto: "📷 أضف صورة", uploading: "عم يرفع…", noSections: "اكتب الأقسام أول (أسطر بتبلّش بـ A) و B)…).", eUpload: "فشل الرفع: {0}", rmPhoto: "تشيل هالصورة؟",
    sQuestions: "٤ · الأسئلة", editLang: "لغة الكتابة", addQ: "➕ إضافة سؤال", useBuiltinQs: "استخدم الأسئلة المدمجة ({0})",
    qSourceBuiltin: "أسئلة مدمجة — بتصير أسئلتك أول ما تعدّل عليها",
    qText: "السؤال", options: "الأجوبة — علّم الصحيح", addOpt: "+ جواب", difficulty: "المستوى",
    missingLang: "ناقص {0}", noQsHint: "لا يوجد أسئلة بعد. ضيف 3 أسئلة عالأقل حتى يشتغل رابط المتدرب.",
    sLinks: "٥ · روابط وملفات", addLink: "➕ إضافة رابط", linkTitle: "العنوان", linkUrl: "https://…", noLinks: "لا يوجد روابط.",
    save: "💾 حفظ", saving: "جارٍ الحفظ…", cancel: "إلغاء", del: "🗑 حذف التدريب",
    dup: "نسخ", remove: "إزالة",
    tSaved: "تم الحفظ ✓", tDeleted: "انشال التدريب — بتقدر ترجعه من «تدريبات محذوفة»", tRestored: "تمت الاستعادة ✓",
    tLoadFail: "فشل التحميل: {0}", tBackup: "تم تنزيل النسخة ✓",
    eName: "الاسم الإنكليزي مطلوب", eExists: "في تدريب بنفس الاسم",
    eExistsHidden: "هالاسم لتدريب محذوف — رجّعه من «تدريبات محذوفة»",
    ePass: "نسبة النجاح لازم تكون بين 1 و 100", eValid: "الصلاحية لازم تكون 1–120 شهر", eSize: "عدد الأسئلة لازم يكون 0–100",
    eQ: "السؤال {0}: عبّي السؤال وكل الأجوبة بكل لغة عم تستعملها، وجوابين عالأقل",
    cDel: "حذف «{0}»؟\n\nالجلسات السابقة وأسئلته ومحتواه بيضلّوا محفوظين، وبتقدر ترجعه من «تدريبات محذوفة».",
    cClose: "تجاهل التعديلات غير المحفوظة؟", cBuiltinQs: "استبدال الأسئلة الحالية بالـ {0} سؤال المدمجة؟",
    cRestore: "استعادة هالنسخة؟\n\nالتدريبات والأسئلة والمحتوى اللي بالملف بيحلّوا محل الموجود. أي شي مش بالملف بيضل.",
    eBadFile: "هاد الملف مش نسخة احتياطية لإدارة التدريب",
    cPack: "إضافة «{0}»؟\n\n{1} تدريب رح ياخدوا أسئلة بالأوردو و/أو صور. بينضاف بس الناقص — تعديلاتك بتضل متل ما هي.",
    tPack: "انضاف: أوردو لـ {0} سؤال، و {1} صورة ✓",
    convertNote: "التدريبات الأساسية لسا شغالة من كود البرنامج. حوّلها مرة وحدة لبيانات محفوظة — بعدها كل تدريب (أسئلته ومحتواه واسمه العربي) هو بالضبط اللي بتشوفه وبتعدّله هون.",
    btnConvert: "🌱 حوّل التدريبات الأساسية لبيانات",
    cConvert: "حفظ أسئلة ومحتوى كل تدريب أساسي كبيانات؟\n\nالتدريبات اللي عدّلتها من قبل ما بتنلمس. بعدها ما في شي بينقرأ من كود البرنامج.",
    tConverted: "تم التحويل ✓ — انحفظ {0} بنك أسئلة و{1} محتوى",
  },
};
function fmt(s, args) {
  return args.reduce((acc, a, i) => acc.split(`{${i}}`).join(String(a)), s);
}

/* ===================== API ===================== */
async function apiGet(type) {
  const res = await fetch(`${REPORTS_URL}?type=${encodeURIComponent(type)}&limit=500`, { cache: "no-store" });
  // Throw instead of returning [] — an empty answer after a failed load would
  // make the next save create a second config record over the real one.
  if (!res.ok) throw new Error(`${type}: HTTP ${res.status}`);
  const d = await res.json();
  if (Array.isArray(d)) return d;
  return d?.data ?? d?.items ?? d?.rows ?? [];
}
async function apiSend(method, url, type, payload) {
  const res = await fetch(url, {
    method, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reporter: "admin", type, payload }),
  });
  if (!res.ok) throw new Error((await res.text().catch(() => "")) || `HTTP ${res.status}`);
  const data = await res.json().catch(() => ({}));
  return data?.report || data; // server answers { ok, report }
}
const apiPost = (type, payload) => apiSend("POST", REPORTS_URL, type, payload);
const apiPut = (id, type, payload) => apiSend("PUT", `${REPORTS_URL}/${id}`, type, payload);
async function apiDel(id) {
  const res = await fetch(`${REPORTS_URL}/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error((await res.text().catch(() => "")) || `HTTP ${res.status}`);
}

/* ===================== Questions ===================== */
const DIFFICULTY = ["Easy", "Medium", "Hard"];
const DIFF_LABEL = { en: { Easy: "Easy", Medium: "Medium", Hard: "Hard" }, ar: { Easy: "سهل", Medium: "متوسط", Hard: "صعب" } };
const MAX_OPTIONS = 6;

// Built-in = seed material (trainingSeed.js / QUIZ_BANK / MODULE_DETAILS_BI).
// Used to fill a training only until "convert to data"; afterwards it is just
// an optional "start from the built-in questions" button.
const builtInQuestions = (mod) => seedQuestions(mod);

// Quiz languages. EN/AR are the base (at least one is required); Urdu is an
// extra the trainee can pick on the quiz link, and must be complete if used.
const Q_LANGS = ["en", "ar", "ur"];
const BASE_LANGS = ["en", "ar"];
const Q_LANG_LABEL = { en: "EN", ar: "ع", ur: "اردو" };

/** Editor shape: paired answer rows so EN/AR/UR stay aligned. */
function toEditable(q) {
  const en = Array.isArray(q?.options_en) ? q.options_en : [];
  const ar = Array.isArray(q?.options_ar) ? q.options_ar : [];
  const ur = Array.isArray(q?.options_ur) ? q.options_ur : [];
  const n = Math.max(en.length, ar.length, ur.length, 2);
  return {
    q_en: String(q?.q_en || ""), q_ar: String(q?.q_ar || ""), q_ur: String(q?.q_ur || ""),
    options_en: Array.from({ length: n }, (_, i) => String(en[i] || "")),
    options_ar: Array.from({ length: n }, (_, i) => String(ar[i] || "")),
    options_ur: Array.from({ length: n }, (_, i) => String(ur[i] || "")),
    correct: Number.isFinite(Number(q?.correct)) ? Number(q.correct) : 0,
    difficulty: DIFFICULTY.includes(q?.difficulty) ? q.difficulty : "Medium",
  };
}
function blankQuestion() {
  return toEditable({ options_en: ["", "", ""], options_ar: ["", "", ""], options_ur: ["", "", ""], correct: 0 });
}
function langUsed(q, L) {
  return Boolean(String(q[`q_${L}`] || "").trim() || (q[`options_${L}`] || []).some((o) => String(o).trim()));
}
/** A language in use must have its question and EVERY answer row filled. */
function langComplete(q, L, rows) {
  if (!String(q[`q_${L}`] || "").trim()) return false;
  return rows.length >= 2 && rows.every((i) => String(q[`options_${L}`][i] || "").trim());
}
function keptRows(q) {
  const n = Math.max(...Q_LANGS.map((L) => (q[`options_${L}`] || []).length));
  const rows = [];
  for (let i = 0; i < n; i++) if (Q_LANGS.some((L) => String((q[`options_${L}`] || [])[i] || "").trim())) rows.push(i);
  return rows;
}
function questionStatus(q) {
  const rows = keptRows(q);
  const used = Q_LANGS.filter((L) => langUsed(q, L));
  const ok = used.some((L) => BASE_LANGS.includes(L)) && rows.includes(q.correct) && used.every((L) => langComplete(q, L, rows));
  return { ok, missing: BASE_LANGS.filter((L) => !used.includes(L)), hasUr: used.includes("ur") };
}
/** Saved shape. An unused language is stored EMPTY ([] / "") — the quiz link
    only falls back to the other language when the array is empty, so
    ["","",""] used to show Arabic trainees blank answers. */
function toStored(q) {
  const rows = keptRows(q);
  const out = { correct: Math.max(0, rows.indexOf(q.correct)), difficulty: q.difficulty || "Medium" };
  for (const L of Q_LANGS) {
    const used = langUsed(q, L);
    if (L === "ur" && !used) continue; // Urdu is optional — no empty keys
    out[`q_${L}`] = used ? q[`q_${L}`].trim() : "";
    out[`options_${L}`] = used ? rows.map((i) => String(q[`options_${L}`][i] || "").trim()) : [];
  }
  return out;
}

/* ===================== Look ===================== */
const ICONS = ["📋","🧼","📦","🥩","🌡️","🎯","🚨","🚷","⚗️","🐛","🗑️","🦺","🔪","🏋️","🔥","🚑","🛢️","💻","📊","📝","🎓","⚙️","🔬","🧪","🧯","💧","🍳","🧊"];
const COLORS = {
  sky:     { bg: "#f0f9ff", fg: "#0369a1", border: "#bae6fd", solid: "#38bdf8" },
  blue:    { bg: "#eff6ff", fg: "#1d4ed8", border: "#bfdbfe", solid: "#60a5fa" },
  indigo:  { bg: "#eef2ff", fg: "#4338ca", border: "#c7d2fe", solid: "#818cf8" },
  violet:  { bg: "#f5f3ff", fg: "#6d28d9", border: "#ddd6fe", solid: "#a78bfa" },
  teal:    { bg: "#f0fdfa", fg: "#0f766e", border: "#99f6e4", solid: "#2dd4bf" },
  emerald: { bg: "#ecfdf5", fg: "#047857", border: "#a7f3d0", solid: "#34d399" },
  lime:    { bg: "#f7fee7", fg: "#4d7c0f", border: "#d9f99d", solid: "#a3e635" },
  amber:   { bg: "#fffbeb", fg: "#b45309", border: "#fde68a", solid: "#fbbf24" },
  orange:  { bg: "#fff7ed", fg: "#c2410c", border: "#fed7aa", solid: "#fb923c" },
  rose:    { bg: "#fff1f2", fg: "#be123c", border: "#fecdd3", solid: "#fb7185" },
  pink:    { bg: "#fdf2f8", fg: "#be185d", border: "#fbcfe8", solid: "#f472b6" },
};
const colorOf = (k) => COLORS[k] || COLORS.sky;
const REF_TYPES = ["Link", "PDF", "Video", "SOP", "Policy", "Standard", "Document", "Other"];
const REF_ICONS = { Link: "🔗", PDF: "📄", Video: "🎬", SOP: "📘", Policy: "📜", Standard: "📐", Document: "📑", Other: "📌" };

/* globals.css forces `#root * { font-size: 14px*scale !important }`, so every
   size here is a class under `#root` with calc() — inline fontSize is ignored
   and a class without the id loses to that rule. */
const CSS = `
#root .ta{min-height:100vh;background:linear-gradient(180deg,#f5f9ff 0%,#eef5ff 100%);color:#1e293b;font-family:Cairo,system-ui,-apple-system,"Segoe UI",sans-serif;padding:18px clamp(12px,2.4vw,28px) 40px;box-sizing:border-box}
#root .ta *{box-sizing:border-box}
#root .ta .ta-shell{width:100%;display:grid;gap:16px}
#root .ta .ta-h1{font-size:calc(22px * var(--app-fs,1)) !important;font-weight:900;color:#0f172a;margin:0}
#root .ta .ta-h2{font-size:calc(16px * var(--app-fs,1)) !important;font-weight:900;color:#0f172a;margin:0}
#root .ta .ta-sm{font-size:calc(12px * var(--app-fs,1)) !important}
#root .ta .ta-xs{font-size:calc(11px * var(--app-fs,1)) !important}
#root .ta .ta-icon{font-size:calc(26px * var(--app-fs,1)) !important;line-height:1}
#root .ta .ta-muted{color:#64748b}
#root .ta .ta-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;background:#fff;border:1px solid #dbe7f5;border-radius:16px;padding:16px 18px;box-shadow:0 8px 24px rgba(30,64,175,.05)}
#root .ta .ta-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#root .ta .ta-btn{border:1px solid #dbe7f5;background:#fff;color:#1e293b;border-radius:10px;padding:8px 13px;font-weight:800;cursor:pointer;font-family:inherit;white-space:nowrap}
#root .ta .ta-btn:hover{background:#f0f7ff;border-color:#bcd6f5}
#root .ta .ta-btn:disabled{opacity:.5;cursor:not-allowed}
#root .ta .ta-btn.pri{background:#2563eb;border-color:#2563eb;color:#fff}
#root .ta .ta-btn.pri:hover{background:#1d4ed8}
#root .ta .ta-btn.soft{background:#eaf3ff;border-color:#cfe3fb;color:#1d4ed8}
#root .ta .ta-btn.danger{background:#fff;border-color:#fecaca;color:#dc2626}
#root .ta .ta-btn.danger:hover{background:#fef2f2}
#root .ta .ta-btn.mini{padding:4px 9px;border-radius:8px}
#root .ta .ta-input{width:100%;border:1px solid #dbe7f5;border-radius:10px;padding:9px 11px;background:#fff;color:#1e293b;font-family:inherit;outline:none}
#root .ta .ta-input:focus{border-color:#60a5fa;box-shadow:0 0 0 3px rgba(96,165,250,.18)}
#root .ta textarea.ta-input{min-height:70px;resize:vertical;line-height:1.6}
#root .ta .ta-label{display:block;font-weight:800;color:#475569;margin-bottom:5px}
#root .ta .ta-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
#root .ta .ta-card{background:#fff;border:1px solid #dbe7f5;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 6px 18px rgba(30,64,175,.05);transition:transform .15s,box-shadow .15s;cursor:pointer;text-align:start;padding:0;font-family:inherit;color:inherit}
#root .ta .ta-card:hover{transform:translateY(-2px);box-shadow:0 12px 28px rgba(30,64,175,.10)}
#root .ta .ta-card-top{display:flex;align-items:center;gap:12px;padding:14px 16px 10px}
#root .ta .ta-badge{width:46px;height:46px;border-radius:12px;display:grid;place-items:center;flex-shrink:0}
#root .ta .ta-name{font-weight:900;color:#0f172a;line-height:1.3}
#root .ta .ta-chips{display:flex;gap:6px;flex-wrap:wrap;padding:0 16px 12px}
#root .ta .ta-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-weight:800;border:1px solid #dbe7f5;background:#f8fbff;color:#475569;white-space:nowrap}
#root .ta .ta-chip.warn{background:#fff7ed;border-color:#fed7aa;color:#c2410c}
#root .ta .ta-chip.bad{background:#fef2f2;border-color:#fecaca;color:#b91c1c}
#root .ta .ta-chip.good{background:#ecfdf5;border-color:#a7f3d0;color:#047857}
#root .ta .ta-card-foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:6px;padding:10px 16px;border-top:1px solid #eef3fa;background:#fbfdff}
#root .ta .ta-panel{background:#fff;border:1px solid #dbe7f5;border-radius:16px;padding:16px 18px}
#root .ta .ta-banner{border-radius:12px;padding:12px 14px;font-weight:800;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c}
#root .ta .ta-overlay{position:fixed;inset:0;background:rgba(15,23,42,.35);backdrop-filter:blur(3px);z-index:20000;display:flex;justify-content:center;align-items:flex-start;overflow-y:auto;padding:24px 12px}
#root .ta .ta-modal{width:min(920px,100%);background:#f8fbff;border:1px solid #dbe7f5;border-radius:18px;box-shadow:0 30px 80px rgba(15,23,42,.25);overflow:hidden}
#root .ta .ta-modal-head{display:flex;align-items:center;gap:12px;padding:14px 18px;background:#fff;border-bottom:1px solid #dbe7f5;position:sticky;top:0;z-index:2}
#root .ta .ta-modal-body{padding:16px 18px;display:grid;gap:14px}
#root .ta .ta-modal-foot{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:12px 18px;background:#fff;border-top:1px solid #dbe7f5;position:sticky;bottom:0}
#root .ta .ta-sec{background:#fff;border:1px solid #dbe7f5;border-radius:14px;padding:14px 16px;display:grid;gap:12px}
#root .ta .ta-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#root .ta .ta-4{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
#root .ta .ta-pick{display:flex;flex-wrap:wrap;gap:5px}
#root .ta .ta-pick button{width:34px;height:34px;border-radius:9px;border:1px solid #dbe7f5;background:#fff;cursor:pointer;display:grid;place-items:center;padding:0}
#root .ta .ta-pick button.on{border:2px solid #2563eb;background:#eaf3ff}
#root .ta .ta-q{border:1px solid #dbe7f5;border-radius:12px;background:#fbfdff}
#root .ta .ta-q-row{display:flex;align-items:center;gap:8px;padding:9px 12px;cursor:pointer}
#root .ta .ta-q-body{padding:4px 12px 12px;display:grid;gap:10px;border-top:1px dashed #dbe7f5}
#root .ta .ta-opt{display:flex;gap:8px;align-items:center}
#root .ta .ta-opt input[type=radio]{width:18px;height:18px;accent-color:#059669;flex-shrink:0}
#root .ta .ta-seg{display:inline-flex;border:1px solid #dbe7f5;border-radius:10px;overflow:hidden}
#root .ta .ta-seg button{border:0;background:#fff;padding:6px 12px;font-weight:800;cursor:pointer;font-family:inherit;color:#475569}
#root .ta .ta-seg button.on{background:#2563eb;color:#fff}
#root .ta .ta-toggle{display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid #dbe7f5;border-radius:10px;background:#fbfdff;cursor:pointer;font-weight:800}
#root .ta .ta-toggle input{width:17px;height:17px;accent-color:#2563eb}
#root .ta .ta-toasts{position:fixed;bottom:18px;display:flex;flex-direction:column;gap:8px;z-index:30000}
#root .ta .ta-toast{padding:10px 16px;border-radius:10px;font-weight:800;box-shadow:0 10px 30px rgba(0,0,0,.12);min-width:240px;max-width:420px;white-space:pre-line}
@media (max-width:640px){
  #root .ta .ta-2,#root .ta .ta-4{grid-template-columns:1fr}
  #root .ta .ta-overlay{padding:0}
  #root .ta .ta-modal{border-radius:0;min-height:100vh}
}
`;

const today = () => new Date().toISOString().slice(0, 10);

/* ===================== MAIN ===================== */
export default function TrainingAdmin() {
  const navigate = useNavigate();
  const [lang, setLang] = useGlobalLang();
  const isAr = lang === "ar";
  const L = isAr ? "ar" : "en";
  const tt = (k, ...a) => fmt(TXT[L][k] ?? TXT.en[k] ?? k, a);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  // Until the server answers, the list would be only the built-in modules
  // (no custom ones like an imported training, deleted ones still showing),
  // then jump a second later — so nothing is drawn before the first load.
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cfgRec, setCfgRec] = useState(null);
  const [qRecs, setQRecs] = useState([]);
  const [refRecs, setRefRecs] = useState([]);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState(null);
  const startRef = useRef(null); // the draft as it was opened — to detect changes
  const [toasts, setToasts] = useState([]);
  const fileRef = useRef(null);

  function toast(text, kind = "ok") {
    const id = Date.now() + Math.random();
    setToasts((p) => [...p, { id, text, kind }]);
    setTimeout(() => setToasts((p) => p.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
  }

  // Register synchronously so getModuleName / getModuleSettings below already
  // see the saved labels and rules on this render.
  const cfg = useMemo(() => {
    const p = cfgRec?.payload && typeof cfgRec.payload === "object" ? cfgRec.payload : {};
    registerTrainingConfig(p);
    return p;
  }, [cfgRec]);
  const converted = Boolean(cfg.seededAt);
  const modules = useMemo(() => moduleListFor(cfg), [cfg]);
  const hidden = useMemo(() => (Array.isArray(cfg.hidden) ? cfg.hidden.filter(Boolean) : []), [cfg]);

  async function loadAll() {
    // Any save here changes what the session pages must show next time.
    invalidateTrainingCatalog();
    setLoading(true);
    try {
      const [c, q, r] = await Promise.all([apiGet("training_config"), apiGet("training_questions"), apiGet("training_reference")]);
      setCfgRec(c[0] || null); setQRecs(q); setRefRecs(r); setLoadError(""); setLoadedOnce(true);
    } catch (e) {
      setLoadError(String(e?.message || e));
      toast(tt("tLoadFail", e?.message || e), "error");
    } finally { setLoading(false); }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadAll(); }, []);

  /* ---------- per-module lookups (same picks the session pages make) ---------- */
  function bankFor(mod) {
    const recs = qRecs.filter((r) => r?.payload?.module === mod);
    // Readers take the newest record that HAS questions; edit that same one.
    const filled = recs.find((r) => Array.isArray(r.payload?.questions) && r.payload.questions.length);
    const rec = filled || recs[0] || null;
    if (filled) return { rec, questions: filled.payload.questions, source: "custom" };
    // After conversion a training has only what is saved — same as the session pages
    const b = converted ? [] : builtInQuestions(mod);
    return { rec, questions: b, source: b.length ? "builtin" : "none" };
  }
  function refsFor(mod) {
    const list = refRecs.filter((r) => r?.payload?.module === mod);
    const main = list.find((r) => String(r.payload?.content || "").trim()) || list.find((r) => r.payload?.isMain) || null;
    return { main, links: list.filter((r) => r !== main) };
  }
  const builtinContent = (mod) => (converted ? "" : seedContent(mod));

  const cards = useMemo(() => modules.map((mod) => {
    const bank = bankFor(mod);
    const { main, links } = refsFor(mod);
    const editable = bank.questions.map(toEditable);
    return {
      mod,
      meta: cfg.meta?.[mod] || {},
      set: getModuleSettings(mod),
      qCount: bank.questions.length,
      qSource: bank.source,
      incomplete: editable.filter((q) => !questionStatus(q).ok).length,
      hasContent: Boolean(main || builtinContent(mod)),
      links: links.length,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [modules, qRecs, refRecs, cfg]);

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return cards;
    return cards.filter((c) => [c.mod, getModuleName(c.mod, "en"), getModuleName(c.mod, "ar"), c.meta.description].join(" ").toLowerCase().includes(s));
  }, [cards, search]);
  const totalQ = cards.reduce((n, c) => n + c.qCount, 0);

  /* ---------- config writes ---------- */
  async function saveConfig(payload) {
    const saved = cfgRec?.id ? await apiPut(cfgRec.id, "training_config", payload) : await apiPost("training_config", payload);
    setCfgRec({ ...(cfgRec || {}), id: saved?.id ?? cfgRec?.id, payload });
  }
  async function moveModule(idx, dir) {
    const ni = idx + dir;
    if (ni < 0 || ni >= modules.length || busy) return;
    const list = [...modules]; [list[idx], list[ni]] = [list[ni], list[idx]];
    setBusy(true);
    try { await saveConfig({ ...cfg, modules: list, hidden }); } catch (e) { toast(e.message, "error"); } finally { setBusy(false); }
  }
  async function restoreModule(mod) {
    setBusy(true);
    try {
      await saveConfig({ ...cfg, modules: [...modules.filter((m) => m !== mod), mod], hidden: hidden.filter((h) => h !== mod) });
      toast(tt("tRestored"));
    } catch (e) { toast(e.message, "error"); } finally { setBusy(false); }
  }
  async function deleteModule(mod) {
    if (!window.confirm(tt("cDel", getModuleName(mod, L)))) return;
    setBusy(true);
    try {
      // Hide, don't erase: a built-in module would come back from the code
      // otherwise, and past sessions keep pointing at this key.
      await saveConfig({ ...cfg, modules: modules.filter((m) => m !== mod), hidden: [...hidden.filter((h) => h !== mod), mod] });
      setDraft(null);
      toast(tt("tDeleted"));
    } catch (e) { toast(e.message, "error"); } finally { setBusy(false); }
  }

  /* ---------- editor ---------- */
  function openEditor(mod) {
    if (loadError) return;
    const meta = cfg.meta?.[mod] || {};
    const set = getModuleSettings(mod);
    const bank = bankFor(mod);
    const { main, links } = refsFor(mod);
    const d = {
      isNew: false, key: mod,
      labelEn: String(meta.labelEn || mod), labelAr: String(meta.labelAr || MODULES_AR[mod] || ""),
      icon: meta.icon || "📋", color: COLORS[meta.color] ? meta.color : "sky", description: String(meta.description || ""),
      passMark: set.passMark, quizSize: set.quizSize, shuffle: set.shuffle, validityMonths: set.validityMonths,
      questions: bank.questions.map(toEditable), qSource: bank.source,
      content: main ? String(main.payload.content || "") : builtinContent(mod), contentBuiltin: !main,
      links: links.map((r) => ({ id: r.id, title: String(r.payload?.title || ""), refType: r.payload?.refType || "Link", url: String(r.payload?.url || "") })),
    };
    startRef.current = JSON.parse(JSON.stringify(d));
    setDraft(d);
  }
  function openNew() {
    if (loadError) return;
    const d = {
      isNew: true, key: "", labelEn: "", labelAr: "", icon: "📋", color: "sky", description: "",
      passMark: MODULE_DEFAULTS.passMark, quizSize: 0, shuffle: false, validityMonths: MODULE_DEFAULTS.validityMonths,
      questions: [blankQuestion()], qSource: "custom", content: "", contentBuiltin: false, links: [],
    };
    startRef.current = JSON.parse(JSON.stringify(d));
    setDraft(d);
  }
  const isDirty = () => draft && JSON.stringify(draft) !== JSON.stringify(startRef.current);
  function closeEditor() {
    if (busy) return;
    if (isDirty() && !window.confirm(tt("cClose"))) return;
    // Pictures uploaded in this editor that were never saved: drop the files.
    const kept = new Set(imgUrlsOf(startRef.current?.content || ""));
    for (const u of draft?.uploaded || []) if (!kept.has(u)) deleteImage(u).catch((err) => { console.warn("TrainingAdmin.jsx: ignored error", err); });
    setDraft(null);
  }

  async function saveDraft() {
    const d = draft, start = startRef.current;
    if (!d || busy) return;
    const labelEn = d.labelEn.trim();
    if (!labelEn) return toast(tt("eName"), "error");
    const key = d.isNew ? labelEn : d.key;
    if (d.isNew) {
      const low = key.toLowerCase();
      if (modules.some((m) => m.toLowerCase() === low)) return toast(tt("eExists"), "error");
      if (hidden.some((m) => m.toLowerCase() === low)) return toast(tt("eExistsHidden"), "error");
    }
    const passMark = Number(d.passMark), quizSize = Number(d.quizSize), validityMonths = Number(d.validityMonths);
    if (!Number.isInteger(passMark) || passMark < 1 || passMark > 100) return toast(tt("ePass"), "error");
    if (!Number.isInteger(quizSize) || quizSize < 0 || quizSize > 100) return toast(tt("eSize"), "error");
    if (!Number.isInteger(validityMonths) || validityMonths < 1 || validityMonths > 120) return toast(tt("eValid"), "error");
    // A question left completely empty (e.g. the starter row) is just dropped.
    const isBlank = (q) => !Q_LANGS.some((L) => langUsed(q, L));
    const badQ = d.questions.findIndex((q) => !isBlank(q) && !questionStatus(q).ok);
    if (badQ >= 0) return toast(tt("eQ", badQ + 1), "error");
    const finalQs = d.questions.filter((q) => !isBlank(q));

    setBusy(true);
    try {
      // 1 · name, look and rules
      const meta = {
        ...(cfg.meta || {}),
        [key]: {
          ...(cfg.meta?.[key] || {}),
          labelEn, labelAr: d.labelAr.trim(), icon: d.icon, color: d.color, description: d.description.trim(),
          passMark, quizSize, shuffle: Boolean(d.shuffle), validityMonths, updatedAt: new Date().toISOString(),
        },
      };
      await saveConfig({ ...cfg, modules: d.isNew ? [...modules, key] : modules, hidden: hidden.filter((h) => h !== key), meta });

      // 2 · questions — only when changed, so untouched built-ins stay built-in
      if (JSON.stringify(d.questions) !== JSON.stringify(start.questions)) {
        const body = { module: key, questions: finalQs.map(toStored) };
        const rec = d.isNew ? null : bankFor(key).rec;
        if (rec?.id) await apiPut(rec.id, "training_questions", body);
        else if (body.questions.length) await apiPost("training_questions", body);
      }

      // 3 · training content
      if (d.content !== start.content) {
        const { main } = d.isNew ? { main: null } : refsFor(key);
        const content = d.content;
        if (main) await apiPut(main.id, "training_reference", { ...main.payload, content, isMain: true });
        else if (content.trim()) {
          await apiPost("training_reference", {
            title: `${labelEn} — Reference`, module: key, refType: "Document", url: "",
            description: content.split("\n")[0].trim().slice(0, 120), content, tags: [], isBuiltIn: false, isMain: true, addedAt: today(),
          });
        }
        // Hosted pictures no longer in the text: delete the stored files.
        const now = new Set(imgUrlsOf(content));
        const had = new Set([...imgUrlsOf(start.content), ...(d.uploaded || [])]);
        for (const u of had) if (!now.has(u) && isHostedUrl(u)) deleteImage(u).catch((err) => { console.warn("TrainingAdmin.jsx: ignored error", err); });
      }

      // 4 · links
      const keepIds = new Set(d.links.filter((l) => l.id).map((l) => l.id));
      for (const l of start.links) if (l.id && !keepIds.has(l.id)) await apiDel(l.id);
      for (const l of d.links) {
        const title = l.title.trim(), url = l.url.trim();
        if (!l.id) {
          if (title || url) await apiPost("training_reference", { title: title || url, module: key, refType: l.refType, url, description: "", content: "", tags: [], addedAt: today() });
          continue;
        }
        const was = start.links.find((x) => x.id === l.id);
        if (was && (was.title !== l.title || was.url !== l.url || was.refType !== l.refType)) {
          const rec = refRecs.find((r) => r.id === l.id);
          await apiPut(l.id, "training_reference", { ...(rec?.payload || {}), module: key, title: title || url, refType: l.refType, url });
        }
      }

      toast(tt("tSaved"));
      setDraft(null);
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
      loadAll();
    }
  }

  /* ---------- one-time: built-in trainings → saved data ---------- */
  async function convertBuiltins() {
    if (converted || busy || loadError) return;
    if (!window.confirm(tt("cConvert"))) return;
    setBusy(true);
    let nQ = 0, nC = 0;
    try {
      // Visible trainings + deleted built-ins (so restoring one later has data)
      const all = [...new Set([...modules, ...hidden.filter((h) => SEED_MODULES.includes(h))])];
      for (const mod of all) {
        const recs = qRecs.filter((r) => r?.payload?.module === mod);
        const filled = recs.find((r) => Array.isArray(r.payload?.questions) && r.payload.questions.length);
        const seedQs = seedQuestions(mod).map((q) => toStored(toEditable(q)));
        if (!filled && seedQs.length) {
          const body = { module: mod, questions: seedQs };
          if (recs[0]?.id) await apiPut(recs[0].id, "training_questions", body);
          else await apiPost("training_questions", body);
          nQ++;
        }
        const sc = seedContent(mod);
        if (!refsFor(mod).main && sc) {
          await apiPost("training_reference", {
            title: `${mod} — Reference`, module: mod, refType: "Document", url: "",
            description: sc.split("\n")[0].trim().slice(0, 120), content: sc, tags: [], isBuiltIn: true, isMain: true, addedAt: today(),
          });
          nC++;
        }
      }
      const meta = { ...(cfg.meta || {}) };
      for (const mod of all) {
        if (!meta[mod]?.labelAr && MODULES_AR[mod]) meta[mod] = { ...(meta[mod] || {}), labelAr: MODULES_AR[mod] };
      }
      // seededAt LAST: if anything above failed, the seed still fills the gaps
      // and pressing the button again finishes the job (already-saved ones are skipped).
      await saveConfig({ ...cfg, modules, hidden, meta, seededAt: new Date().toISOString() });
      toast(tt("tConverted", nQ, nC));
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
      loadAll();
    }
  }

  /* ---------- backup / restore ---------- */
  function downloadBackup() {
    const data = {
      kind: "training-admin-backup", version: 2, generatedAt: new Date().toISOString(),
      config: cfg, questions: qRecs.map((r) => r.payload), references: refRecs.map((r) => r.payload),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `training_backup_${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(tt("tBackup"));
  }
  /* ---------- add-on pack: Urdu questions + section pictures ----------
     { kind: "training-pack", name, urdu: { [module]: [{ q_en, q_ur, options_ur }] },
       pictures: { [module]: { [letter]: ["<url> | caption", …] } } }
     Merges only what is missing into the saved data (or the built-in text
     before conversion) — it never replaces an edited question or text. */
  async function applyPack(data) {
    const urdu = data.urdu && typeof data.urdu === "object" ? data.urdu : {};
    const pics = data.pictures && typeof data.pictures === "object" ? data.pictures : {};
    const known = [...new Set([...modules, ...hidden, ...SEED_MODULES])];
    const keyOf = (m) => known.find((k) => k.toLowerCase().trim() === String(m).toLowerCase().trim());
    const mods = [...new Set([...Object.keys(urdu), ...Object.keys(pics)].map(keyOf).filter(Boolean))];
    if (!mods.length) return toast(tt("eBadFile"), "error");
    if (!window.confirm(tt("cPack", data.name || "pack", mods.length))) return;

    const normQ = (t) => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
    setBusy(true);
    let nU = 0, nP = 0;
    try {
      for (const [fileMod, list] of Object.entries(urdu)) {
        const mod = keyOf(fileMod);
        if (!mod || !Array.isArray(list)) continue;
        const { rec, questions } = bankFor(mod);
        if (!questions.length) continue;
        const byEn = new Map(list.map((u) => [normQ(u.q_en), u]));
        let changed = 0;
        const next = questions.map((q) => {
          const u = byEn.get(normQ(q.q_en));
          if (!u || String(q.q_ur || "").trim()) return q;            // keep an existing Urdu
          const opts = Array.isArray(u.options_ur) ? u.options_ur.map((o) => String(o || "").trim()) : [];
          const n = (q.options_en?.length ? q.options_en : q.options_ar || []).length;
          if (!String(u.q_ur || "").trim() || opts.length !== n || opts.some((o) => !o)) return q;
          changed++;
          return { ...q, q_ur: String(u.q_ur).trim(), options_ur: opts };
        });
        if (!changed) continue;
        const body = { module: mod, questions: next };
        if (rec?.id) await apiPut(rec.id, "training_questions", { ...(rec.payload || {}), ...body });
        else await apiPost("training_questions", body);
        nU += changed;
      }
      for (const [fileMod, byLetter] of Object.entries(pics)) {
        const mod = keyOf(fileMod);
        if (!mod || !byLetter || typeof byLetter !== "object") continue;
        const { main } = refsFor(mod);
        const before = main ? String(main.payload?.content || "") : builtinContent(mod);
        if (!before.trim()) continue;
        let content = before;
        for (const [letter, lines] of Object.entries(byLetter)) {
          const have = new Set(imgUrlsOf(content));
          for (const line of Array.isArray(lines) ? lines : [lines]) {
            const url = String(line || "").split("|")[0].trim();
            if (!url || have.has(url)) continue;
            const caption = String(line).includes("|") ? String(line).split("|").slice(1).join("|").trim() : "";
            content = addSectionImage(content, letter, caption ? `${url} | ${caption}` : url);
            if (content.includes(url)) { have.add(url); nP++; }
          }
        }
        if (content === before) continue;
        if (main) await apiPut(main.id, "training_reference", { ...main.payload, content, isMain: true });
        else {
          await apiPost("training_reference", {
            title: `${mod} — Reference`, module: mod, refType: "Document", url: "",
            description: content.split("\n")[0].trim().slice(0, 120), content, tags: [], isBuiltIn: true, isMain: true, addedAt: today(),
          });
        }
      }
      toast(tt("tPack", nU, nP));
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
      loadAll();
    }
  }

  async function restoreFile(file) {
    let data;
    try { data = JSON.parse(await file.text()); } catch { return toast(tt("eBadFile"), "error"); }
    if (data?.kind === "training-pack") return applyPack(data);
    let config, questions, references;
    if (data?.kind === "training-admin-backup" && data.config) {
      ({ config, questions = [], references = [] } = data);
    } else if (Array.isArray(data?.modules)) {
      // v1 files (old console): modules + modulesMeta + questions + references
      config = { modules: data.modules, hidden: [], meta: data.modulesMeta || {} };
      questions = data.questions || []; references = data.references || [];
    } else return toast(tt("eBadFile"), "error");
    if (!Array.isArray(questions) || !Array.isArray(references)) return toast(tt("eBadFile"), "error");
    if (!window.confirm(tt("cRestore"))) return;

    setBusy(true);
    try {
      // MERGE into the current config: a file holding one training (an import)
      // must add it, not wipe every other training's name, order and rules.
      const fileMods = (Array.isArray(config.modules) ? config.modules : []).filter(Boolean);
      const fileHidden = (Array.isArray(config.hidden) ? config.hidden : []).filter((h) => h && !fileMods.includes(h));
      await saveConfig({
        ...cfg,
        modules: [...modules, ...fileMods.filter((m) => !modules.includes(m))],
        hidden: [...new Set([...hidden.filter((h) => !fileMods.includes(h)), ...fileHidden])],
        meta: { ...(cfg.meta || {}), ...(config.meta && typeof config.meta === "object" ? config.meta : {}) },
      });
      for (const q of questions) {
        if (!q?.module || !Array.isArray(q.questions)) continue;
        const rec = bankFor(q.module).rec;
        const body = { module: q.module, questions: q.questions };
        if (rec?.id) await apiPut(rec.id, "training_questions", body);
        else if (q.questions.length) await apiPost("training_questions", body);
      }
      for (const p of references) {
        if (!p?.module || !(p.title || p.content || p.url)) continue;
        const match = refRecs.find((r) => r.payload?.module === p.module && String(r.payload?.title || "") === String(p.title || ""));
        if (match) await apiPut(match.id, "training_reference", p);
        else await apiPost("training_reference", p);
      }
      toast(tt("tRestored"));
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
      loadAll();
    }
  }

  const locked = Boolean(loadError) || loading;

  return (
    <div className="ta" dir={isAr ? "rtl" : "ltr"}>
      <style>{CSS}</style>
      <div className="ta-shell">
        {/* ===== Header ===== */}
        <div className="ta-head">
          <div style={{ minWidth: 0 }}>
            <h1 className="ta-h1">🛠️ {tt("title")}</h1>
            <div className="ta-sm ta-muted" style={{ marginTop: 4, fontWeight: 700 }}>{tt("sub")}</div>
            {loadedOnce && (
              <div className="ta-row" style={{ marginTop: 10 }}>
                <span className="ta-chip ta-xs">📋 {tt("nTrainings", modules.length)}</span>
                <span className="ta-chip ta-xs">❓ {tt("nQuestions", totalQ)}</span>
              </div>
            )}
          </div>
          <div className="ta-row">
            <button className="ta-btn pri" onClick={openNew} disabled={locked}>{tt("btnNew")}</button>
            <button className="ta-btn" onClick={downloadBackup} disabled={locked}>{tt("btnBackup")}</button>
            <button className="ta-btn" onClick={() => fileRef.current?.click()} disabled={locked || busy}>{tt("btnRestore")}</button>
            {!hideSectionLangToggle() && (
              <button className="ta-btn" onClick={() => setLang(isAr ? "en" : "ar")}>🌐 {isAr ? "EN" : "ع"}</button>
            )}
            <button className="ta-btn" onClick={loadAll} title="Reload">{loading ? "⏳" : tt("btnReload")}</button>
            <button className="ta-btn" onClick={() => navigate("/training")}>{tt("btnBack")}</button>
          </div>
        </div>

        {loadError && <div className="ta-banner ta-sm">⚠️ {tt("loadFailBanner")}<div className="ta-xs" style={{ marginTop: 4, fontWeight: 600 }}>{loadError}</div></div>}

        {loadedOnce && !converted && !loadError && (
          <div className="ta-panel" style={{ borderColor: "#bfdbfe", background: "#f0f7ff", display: "flex", gap: 12, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
            <div className="ta-sm" style={{ fontWeight: 700, color: "#1e3a8a", flex: "1 1 320px", lineHeight: 1.6 }}>🌱 {tt("convertNote")}</div>
            <button className="ta-btn pri" onClick={convertBuiltins} disabled={busy}>{busy ? tt("saving") : tt("btnConvert")}</button>
          </div>
        )}

        <input className="ta-input" style={{ maxWidth: 360 }} placeholder={`🔍 ${tt("search")}`} value={search} onChange={(e) => setSearch(e.target.value)} />

        {/* ===== Cards ===== */}
        {!loadedOnce ? (
          !loadError && <div className="ta-panel ta-muted" style={{ textAlign: "center", fontWeight: 800 }}>⏳ {tt("loading")}</div>
        ) : (
          <div className="ta-grid">
            {shown.map((c) => {
              const col = colorOf(c.meta.color);
              const idx = modules.indexOf(c.mod);
              return (
                <div key={c.mod} className="ta-card" role="button" tabIndex={0}
                  onClick={() => openEditor(c.mod)}
                  onKeyDown={(e) => { if (e.key === "Enter") openEditor(c.mod); }}
                  style={{ borderTop: `4px solid ${col.solid}` }}>
                  <div className="ta-card-top">
                    <div className="ta-badge" style={{ background: col.bg, border: `1px solid ${col.border}` }}><span className="ta-icon">{c.meta.icon || "📋"}</span></div>
                    <div style={{ minWidth: 0 }}>
                      <div className="ta-name">{getModuleName(c.mod, L)}</div>
                      {c.meta.description && <div className="ta-xs ta-muted" style={{ marginTop: 2, lineHeight: 1.5 }}>{c.meta.description}</div>}
                    </div>
                  </div>
                  <div className="ta-chips">
                    {c.qSource === "none"
                      ? <span className="ta-chip bad ta-xs">⚠ {tt("qNone")}</span>
                      : <span className={`ta-chip ta-xs ${c.qSource === "custom" ? "good" : ""}`}>❓ {tt(c.qSource === "custom" ? "qCustom" : "qBuiltin", c.qCount)}</span>}
                    {c.incomplete > 0 && <span className="ta-chip warn ta-xs">⚠ {tt("incomplete", c.incomplete)}</span>}
                    <span className="ta-chip ta-xs">✅ {tt("pass", c.set.passMark)}</span>
                    <span className="ta-chip ta-xs">🎓 {tt("validity", c.set.validityMonths)}</span>
                    {c.set.quizSize > 0 && <span className="ta-chip ta-xs">🎯 {tt("perQuiz", c.set.quizSize)}</span>}
                    {c.set.shuffle && <span className="ta-chip ta-xs">{tt("shuffled")}</span>}
                    <span className={`ta-chip ta-xs ${c.hasContent ? "" : "warn"}`}>{tt(c.hasContent ? "hasContent" : "noContent")}</span>
                    {c.links > 0 && <span className="ta-chip ta-xs">{tt("nLinks", c.links)}</span>}
                  </div>
                  <div className="ta-card-foot" onClick={(e) => e.stopPropagation()}>
                    <div className="ta-row">
                      <button className="ta-btn mini" title={tt("up")} disabled={busy || locked || !!search || idx === 0} onClick={() => moveModule(idx, -1)}>↑</button>
                      <button className="ta-btn mini" title={tt("down")} disabled={busy || locked || !!search || idx === modules.length - 1} onClick={() => moveModule(idx, 1)}>↓</button>
                    </div>
                    <button className="ta-btn soft mini" onClick={() => openEditor(c.mod)} disabled={locked}>✏️ {tt("open")}</button>
                  </div>
                </div>
              );
            })}
            {!shown.length && <div className="ta-panel ta-muted" style={{ gridColumn: "1/-1", textAlign: "center", fontWeight: 800 }}>{tt("empty")}</div>}
          </div>
        )}

        {/* ===== Deleted trainings ===== */}
        {loadedOnce && hidden.length > 0 && (
          <div className="ta-panel">
            <div className="ta-h2" style={{ marginBottom: 10 }}>🗂️ {tt("deletedTitle")} ({hidden.length})</div>
            <div className="ta-row">
              {hidden.map((m) => (
                <span key={m} className="ta-chip ta-sm" style={{ gap: 8 }}>
                  {getModuleName(m, L)}
                  <button className="ta-btn mini soft" disabled={busy || locked} onClick={() => restoreModule(m)}>{tt("restoreOne")}</button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <input ref={fileRef} type="file" accept=".json,application/json" style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) restoreFile(f); e.target.value = ""; }} />

      {draft && (
        <ModuleEditor
          draft={draft} setDraft={setDraft} tt={tt} L={L} busy={busy}
          builtinQs={draft.isNew ? [] : builtInQuestions(draft.key)}
          builtinText={draft.isNew ? "" : builtinContent(draft.key)}
          onSave={saveDraft} onClose={closeEditor} onDelete={() => deleteModule(draft.key)}
        />
      )}

      <div className="ta-toasts" style={{ [isAr ? "left" : "right"]: 18 }}>
        {toasts.map((x) => (
          <div key={x.id} className="ta-toast ta-sm" style={x.kind === "error"
            ? { background: "#fef2f2", color: "#b91c1c", border: "1px solid #fecaca" }
            : { background: "#ecfdf5", color: "#047857", border: "1px solid #a7f3d0" }}>
            {x.kind === "error" ? "❌" : "✅"} {x.text}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ===================== Pictures per section ===================== */
// Every picture is a line "IMG: <url>" inside its section of the content
// text, so it is plain data the admin can also edit by hand.
const imgUrlsOf = (text) => parseRefSections(text).flatMap((s) => (s.images || []).map((im) => im.url));
const isHostedUrl = (u) => /^https?:\/\//i.test(String(u || ""));

function SectionPhotos({ content, onChange, onUploaded, tt, L, busy }) {
  const [upAt, setUpAt] = useState(null); // section letter being uploaded
  const sections = parseRefSections(content);
  if (!sections.length) return <div className="ta-xs ta-muted">{tt("noSections")}</div>;

  async function pick(letter, file) {
    if (!file) return;
    setUpAt(letter);
    try {
      const url = await uploadImage(file, "training_reference");
      onUploaded(url);
      onChange(addSectionImage(content, letter, url));
    } catch (e) {
      notify(tt("eUpload", e?.message || e));
    } finally {
      setUpAt(null);
    }
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      {sections.map((s) => (
        <div key={s.letter} style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: "8px 10px", background: "#fbfdff" }}>
          <div className="ta-row" style={{ justifyContent: "space-between", gap: 8 }}>
            <div className="ta-sm" style={{ fontWeight: 700, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }} dir="auto">
              {s.letter}) {L === "ar" && s.ar ? s.ar : s.en}
            </div>
            <label className="ta-btn mini" style={{ cursor: busy || upAt ? "wait" : "pointer", opacity: busy || (upAt && upAt !== s.letter) ? 0.5 : 1 }}>
              {upAt === s.letter ? tt("uploading") : tt("addPhoto")}
              <input type="file" accept="image/*" hidden disabled={busy || Boolean(upAt)}
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; pick(s.letter, f); }} />
            </label>
          </div>
          {s.images.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              {s.images.map((im) => {
                const src = imgSrcFor(im.url, L);
                return (
                  <div key={im.url} style={{ position: "relative" }}>
                    <img src={isHostedUrl(src) ? thumbUrl(src, 240) : src} alt="" style={{ width: 120, height: 80, objectFit: "contain", borderRadius: 8, border: "1px solid #dbe7f5", background: "#fff", display: "block" }} />
                    <button type="button" className="ta-btn mini" title="✕" disabled={busy}
                      style={{ position: "absolute", top: 2, insetInlineEnd: 2, padding: "0 6px" }}
                      onClick={() => { if (window.confirm(tt("rmPhoto"))) onChange(removeSectionImage(content, s.letter, im.url)); }}>✕</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ===================== Editor: everything about one training ===================== */
function ModuleEditor({ draft, setDraft, tt, L, busy, builtinQs, builtinText, onSave, onClose, onDelete }) {
  const [qLang, setQLang] = useState(L);
  const [openQ, setOpenQ] = useState(draft.isNew ? 0 : -1);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const col = colorOf(draft.color);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  /* questions */
  const setQ = (i, patch) => setDraft((d) => ({ ...d, questions: d.questions.map((q, k) => (k === i ? { ...q, ...patch } : q)) }));
  const setOpt = (i, row, value) => setDraft((d) => ({
    ...d,
    questions: d.questions.map((q, k) => {
      if (k !== i) return q;
      const key = `options_${qLang}`;
      const arr = [...q[key]]; arr[row] = value;
      return { ...q, [key]: arr };
    }),
  }));
  const addOpt = (i) => setDraft((d) => ({
    ...d, questions: d.questions.map((q, k) => (k === i ? { ...q, options_en: [...q.options_en, ""], options_ar: [...q.options_ar, ""], options_ur: [...(q.options_ur || []), ""] } : q)),
  }));
  const removeOpt = (i, row) => setDraft((d) => ({
    ...d,
    questions: d.questions.map((q, k) => {
      if (k !== i) return q;
      const correct = q.correct === row ? 0 : q.correct > row ? q.correct - 1 : q.correct;
      return { ...q, options_en: q.options_en.filter((_, r) => r !== row), options_ar: q.options_ar.filter((_, r) => r !== row), options_ur: (q.options_ur || []).filter((_, r) => r !== row), correct };
    }),
  }));
  const moveQ = (i, dir) => setDraft((d) => {
    const j = i + dir;
    if (j < 0 || j >= d.questions.length) return d;
    const a = [...d.questions]; [a[i], a[j]] = [a[j], a[i]];
    setOpenQ((o) => (o === i ? j : o === j ? i : o));
    return { ...d, questions: a };
  });
  const dupQ = (i) => setDraft((d) => {
    const a = [...d.questions]; a.splice(i + 1, 0, JSON.parse(JSON.stringify(a[i])));
    return { ...d, questions: a };
  });
  const removeQ = (i) => { setDraft((d) => ({ ...d, questions: d.questions.filter((_, k) => k !== i) })); setOpenQ(-1); };
  const addQ = () => { setDraft((d) => ({ ...d, questions: [...d.questions, blankQuestion()] })); setOpenQ(draft.questions.length); };
  const useBuiltin = () => {
    if (!window.confirm(tt("cBuiltinQs", builtinQs.length))) return;
    set({ questions: builtinQs.map(toEditable) }); setOpenQ(-1);
  };

  /* links */
  const setLink = (i, patch) => setDraft((d) => ({ ...d, links: d.links.map((l, k) => (k === i ? { ...l, ...patch } : l)) }));
  const addLink = () => setDraft((d) => ({ ...d, links: [...d.links, { id: null, title: "", refType: "Link", url: "" }] }));
  const removeLink = (i) => setDraft((d) => ({ ...d, links: d.links.filter((_, k) => k !== i) }));

  const otherLang = { en: L === "ar" ? "الإنكليزي" : "English", ar: L === "ar" ? "العربي" : "Arabic" };
  // Opened on the built-in questions and not changed yet?
  const onBuiltinQs = draft.qSource === "builtin" && JSON.stringify(draft.questions) === JSON.stringify(builtinQs.map(toEditable));

  return (
    <div className="ta-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ta-modal" role="dialog" aria-modal="true">
        <div className="ta-modal-head">
          <div className="ta-badge" style={{ background: col.bg, border: `1px solid ${col.border}` }}><span className="ta-icon">{draft.icon}</span></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="ta-xs ta-muted" style={{ fontWeight: 800 }}>{tt(draft.isNew ? "newTitle" : "editTitle")}</div>
            <div className="ta-h2">{(L === "ar" ? draft.labelAr : "") || draft.labelEn || "—"}</div>
          </div>
          <button className="ta-btn" onClick={onClose} disabled={busy}>✕</button>
        </div>

        <div className="ta-modal-body">
          {/* 1 · name & look */}
          <div className="ta-sec">
            <div className="ta-h2">{tt("sBasic")}</div>
            <div className="ta-2">
              <div>
                <label className="ta-label ta-sm">{tt("nameEn")}</label>
                <input className="ta-input" dir="ltr" value={draft.labelEn} onChange={(e) => set({ labelEn: e.target.value })} />
              </div>
              <div>
                <label className="ta-label ta-sm">{tt("nameAr")}</label>
                <input className="ta-input" dir="rtl" value={draft.labelAr} onChange={(e) => set({ labelAr: e.target.value })} />
              </div>
            </div>
            {!draft.isNew && <div className="ta-xs ta-muted">ℹ️ {tt("keyHint")}</div>}
            <div>
              <label className="ta-label ta-sm">{tt("desc")}</label>
              <input className="ta-input" value={draft.description} onChange={(e) => set({ description: e.target.value })} />
            </div>
            <div className="ta-2">
              <div>
                <label className="ta-label ta-sm">{tt("icon")}</label>
                <div className="ta-pick">
                  {ICONS.map((ic) => (
                    <button key={ic} type="button" className={draft.icon === ic ? "on" : ""} onClick={() => set({ icon: ic })}><span className="ta-sm">{ic}</span></button>
                  ))}
                </div>
              </div>
              <div>
                <label className="ta-label ta-sm">{tt("color")}</label>
                <div className="ta-pick">
                  {Object.keys(COLORS).map((k) => (
                    <button key={k} type="button" className={draft.color === k ? "on" : ""} onClick={() => set({ color: k })} title={k}>
                      <span style={{ width: 18, height: 18, borderRadius: "50%", background: COLORS[k].solid, display: "block" }} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 2 · quiz & certificate */}
          <div className="ta-sec">
            <div className="ta-h2">{tt("sRules")}</div>
            <div className="ta-4">
              <div>
                <label className="ta-label ta-sm">{tt("passMark")}</label>
                <input className="ta-input" type="number" min={1} max={100} value={draft.passMark} onChange={(e) => set({ passMark: e.target.value })} />
              </div>
              <div>
                <label className="ta-label ta-sm">{tt("quizSize")}</label>
                <input className="ta-input" type="number" min={0} max={100} value={draft.quizSize} onChange={(e) => set({ quizSize: e.target.value })} />
              </div>
              <div>
                <label className="ta-label ta-sm">{tt("validityM")}</label>
                <input className="ta-input" type="number" min={1} max={120} value={draft.validityMonths} onChange={(e) => set({ validityMonths: e.target.value })} />
              </div>
            </div>
            <div className="ta-xs ta-muted">ℹ️ {tt("quizSizeHint")}</div>
            <label className="ta-toggle ta-sm">
              <input type="checkbox" checked={Boolean(draft.shuffle)} onChange={(e) => set({ shuffle: e.target.checked })} />
              {tt("shuffle")}
            </label>
          </div>

          {/* 3 · content */}
          <div className="ta-sec">
            <div className="ta-row" style={{ justifyContent: "space-between" }}>
              <div className="ta-h2">{tt("sContent")}</div>
              {builtinText && draft.content !== builtinText && (
                <button className="ta-btn mini" onClick={() => set({ content: builtinText })}>{tt("resetContent")}</button>
              )}
            </div>
            <div className="ta-xs ta-muted">ℹ️ {tt("contentHint")}</div>
            {draft.contentBuiltin && draft.content === builtinText && builtinText && (
              <span className="ta-chip ta-xs" style={{ justifySelf: "start" }}>📥 {tt("contentBuiltin")}</span>
            )}
            <textarea className="ta-input ta-sm" dir="auto" style={{ minHeight: 180 }} value={draft.content} onChange={(e) => set({ content: e.target.value })} />
            <div className="ta-h2" style={{ marginTop: 6 }}>{tt("sPhotos")}</div>
            <div className="ta-xs ta-muted">ℹ️ {tt("photosHint")}</div>
            <SectionPhotos
              content={draft.content} tt={tt} L={L} busy={busy}
              onChange={(content) => set({ content })}
              onUploaded={(url) => setDraft((d) => ({ ...d, uploaded: [...(d.uploaded || []), url] }))}
            />
          </div>

          {/* 4 · questions */}
          <div className="ta-sec">
            <div className="ta-row" style={{ justifyContent: "space-between" }}>
              <div className="ta-h2">{tt("sQuestions")} ({draft.questions.length})</div>
              <div className="ta-row">
                <span className="ta-xs ta-muted" style={{ fontWeight: 800 }}>{tt("editLang")}</span>
                <div className="ta-seg">
                  <button className={qLang === "en" ? "on" : ""} onClick={() => setQLang("en")}><span className="ta-xs">EN</span></button>
                  <button className={qLang === "ar" ? "on" : ""} onClick={() => setQLang("ar")}><span className="ta-xs">ع</span></button>
                  <button className={qLang === "ur" ? "on" : ""} onClick={() => setQLang("ur")}><span className="ta-xs">اردو</span></button>
                </div>
              </div>
            </div>
            {onBuiltinQs && (
              <span className="ta-chip ta-xs" style={{ justifySelf: "start" }}>📥 {tt("qSourceBuiltin")}</span>
            )}
            {!draft.questions.length && (
              <div className="ta-chip warn ta-xs" style={{ justifySelf: "start", whiteSpace: "normal" }}>⚠ {tt("noQsHint")}</div>
            )}

            <div style={{ display: "grid", gap: 8 }}>
              {draft.questions.map((q, i) => {
                const st = questionStatus(q);
                const open = openQ === i;
                const text = q[`q_${qLang}`] || q.q_en || q.q_ar || "—";
                return (
                  <div key={i} className="ta-q" style={st.ok ? null : { borderColor: "#fed7aa" }}>
                    <div className="ta-q-row" onClick={() => setOpenQ(open ? -1 : i)}>
                      <span className="ta-chip ta-xs">Q{i + 1}</span>
                      <span className="ta-sm" style={{ flex: 1, minWidth: 0, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} dir="auto">{text}</span>
                      <span className="ta-chip ta-xs">{DIFF_LABEL[L][q.difficulty] || q.difficulty}</span>
                      {!st.ok && <span className="ta-chip warn ta-xs">⚠</span>}
                      {st.ok && st.missing.map((m) => <span key={m} className="ta-chip ta-xs">{tt("missingLang", otherLang[m])}</span>)}
                      {st.hasUr && <span className="ta-chip ta-xs">اردو ✓</span>}
                      <span className="ta-xs ta-muted">{open ? "▲" : "▼"}</span>
                    </div>
                    {open && (
                      <div className="ta-q-body">
                        <div>
                          <label className="ta-label ta-sm">{tt("qText")} ({Q_LANG_LABEL[qLang]})</label>
                          <textarea className="ta-input" dir={qLang === "en" ? "ltr" : "rtl"} value={q[`q_${qLang}`]} onChange={(e) => setQ(i, { [`q_${qLang}`]: e.target.value })} />
                        </div>
                        <div>
                          <label className="ta-label ta-sm">{tt("options")}</label>
                          <div style={{ display: "grid", gap: 6 }}>
                            {(q[`options_${qLang}`] || []).map((opt, row) => (
                              <div key={row} className="ta-opt">
                                <input type="radio" name={`correct-${i}`} checked={q.correct === row} onChange={() => setQ(i, { correct: row })} />
                                <input className="ta-input" dir={qLang === "en" ? "ltr" : "rtl"} value={opt} onChange={(e) => setOpt(i, row, e.target.value)}
                                  style={q.correct === row ? { borderColor: "#6ee7b7", background: "#f0fdf4" } : null} />
                                {q.options_en.length > 2 && (
                                  <button className="ta-btn mini" title={tt("remove")} onClick={() => removeOpt(i, row)}>✕</button>
                                )}
                              </div>
                            ))}
                          </div>
                          {q.options_en.length < MAX_OPTIONS && (
                            <button className="ta-btn mini" style={{ marginTop: 6 }} onClick={() => addOpt(i)}>{tt("addOpt")}</button>
                          )}
                        </div>
                        <div className="ta-row" style={{ justifyContent: "space-between" }}>
                          <div className="ta-row">
                            <span className="ta-sm" style={{ fontWeight: 800, color: "#475569" }}>{tt("difficulty")}</span>
                            <select className="ta-input" style={{ width: "auto" }} value={q.difficulty} onChange={(e) => setQ(i, { difficulty: e.target.value })}>
                              {DIFFICULTY.map((dv) => <option key={dv} value={dv}>{DIFF_LABEL[L][dv]}</option>)}
                            </select>
                          </div>
                          <div className="ta-row">
                            <button className="ta-btn mini" onClick={() => moveQ(i, -1)} disabled={i === 0}>↑</button>
                            <button className="ta-btn mini" onClick={() => moveQ(i, 1)} disabled={i === draft.questions.length - 1}>↓</button>
                            <button className="ta-btn mini" onClick={() => dupQ(i)}>⎘ {tt("dup")}</button>
                            {/* Editing the draft, not deleting stored data → no data-delete-action */}
                            <button className="ta-btn mini danger" onClick={() => removeQ(i)}>✕ {tt("remove")}</button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="ta-row">
              <button className="ta-btn soft" onClick={addQ}>{tt("addQ")}</button>
              {builtinQs.length > 0 && <button className="ta-btn" onClick={useBuiltin}>📥 {tt("useBuiltinQs", builtinQs.length)}</button>}
            </div>
          </div>

          {/* 5 · links */}
          <div className="ta-sec">
            <div className="ta-h2">{tt("sLinks")}</div>
            {!draft.links.length && <div className="ta-xs ta-muted">{tt("noLinks")}</div>}
            {draft.links.map((l, i) => (
              <div key={l.id || `new-${i}`} className="ta-opt" style={{ flexWrap: "wrap" }}>
                <select className="ta-input" style={{ width: 120 }} value={l.refType} onChange={(e) => setLink(i, { refType: e.target.value })}>
                  {REF_TYPES.map((tp) => <option key={tp} value={tp}>{REF_ICONS[tp]} {tp}</option>)}
                </select>
                <input className="ta-input" style={{ flex: "1 1 160px", width: "auto" }} placeholder={tt("linkTitle")} value={l.title} onChange={(e) => setLink(i, { title: e.target.value })} />
                <input className="ta-input" style={{ flex: "2 1 220px", width: "auto" }} dir="ltr" placeholder={tt("linkUrl")} value={l.url} onChange={(e) => setLink(i, { url: e.target.value })} />
                {l.url && /^https?:\/\//i.test(l.url) && <a className="ta-btn mini" href={l.url} target="_blank" rel="noopener noreferrer">↗</a>}
                {/* A stored link is deleted on Save → keep the delete gate; a new row is only a draft */}
                <button className="ta-btn mini danger" title={tt("remove")} onClick={() => removeLink(i)} {...(l.id ? { "data-delete-action": "true" } : {})}>✕</button>
              </div>
            ))}
            <div><button className="ta-btn soft" onClick={addLink}>{tt("addLink")}</button></div>
          </div>
        </div>

        <div className="ta-modal-foot">
          <div>
            {!draft.isNew && <button className="ta-btn danger" onClick={onDelete} disabled={busy} data-delete-action="true">{tt("del")}</button>}
          </div>
          <div className="ta-row">
            <button className="ta-btn" onClick={onClose} disabled={busy}>{tt("cancel")}</button>
            <button className="ta-btn pri" onClick={onSave} disabled={busy}>{busy ? tt("saving") : tt("save")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
