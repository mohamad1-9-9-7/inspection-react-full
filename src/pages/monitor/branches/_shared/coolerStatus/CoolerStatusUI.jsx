// src/pages/monitor/branches/_shared/coolerStatus/CoolerStatusUI.jsx
//
// The cooler status controls every temperature screen shares:
//   CoolerStatusControl    beside a unit: its status, Restart, and the sheet
//   CoolerStatusBar        above the units: the counts, + Add cooler, history
//   DecommissionedCoolers  the collapsed list of units out of service
//   CoolerStatusTag        the badge alone, for saved reports
//
// `cs` is what useCoolerStatus(type) returns. Colours come from the iOS
// tokens (styles/theme-ios.css), so light and dark follow the app. The page
// language is the account's (useLangState) unless a screen passes `lang`.

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLangState } from "../../../../../utils/appLang";
import { uploadImage, thumbUrl } from "../../../../../utils/imageUpload";
import { localDate, timeLabel } from "../../qcs/coolerQuick";
import { REASONS_FOR, STATUS_LOGS, limitsText, reasonText, unitNameFor } from "./coolerStatusCore";

/* ══════════════════════════════════════ Words */
const T = {
  en: {
    active: "Running", paused: "Paused", disabled: "Out of service",
    nActive: "running", nPaused: "paused", nDisabled: "out of service",
    restart: "Restart", pause: "Pause…", disable: "Put out of service…", edit: "Change reason or return time…",
    restartHint: "Readings and alerts start again from now.",
    pauseHint: "No alerts, and no reading is expected until it is restarted.",
    disableHint: "Hidden from the daily entry. Its old records stay.",
    pauseTitle: "Pause the cooler", disableTitle: "Put out of service",
    reason: "Reason (required)", note: "Note (optional)", noteNeeded: "Write the reason (required)",
    back: "Expected return (optional)", date: "Date", time: "Time",
    photo: "Add a photo (optional)", photoDone: "Photo attached", photoRemove: "Remove", uploading: "Uploading…",
    confirmPause: "Pause", confirmDisable: "Put out of service", cancel: "Cancel", close: "Close", saving: "Saving…",
    history: "Status history", noHistory: "No status change yet. The cooler has been running.",
    by: "By", since: "Since", backBy: "Expected back", overdue: "Return overdue", added: "Added to the sheet",
    add: "Add cooler", addTitle: "Add a cooler", name: "Name", kind: "Type", addBtn: "Add", namePh: "e.g. Display Chiller 5",
    out: "Decommissioned coolers",
    change: "Change name or limits…", changeHint: "Kept in the log. Old reports stay as they were filed.",
    changeTitle: "Name and limits", limits: "Allowed limits °C", min: "Lowest", max: "Highest", noMin: "No limit", save: "Save",
    minHint: "Leave the lowest empty when there is no lower limit.",
    qrHint: "The new name shows on every screen by itself. Only the paper sticker on the cooler keeps the old name; it still scans, and reprinting it is optional.",
    allowed: "Allowed", nameWas: "Name", limitsWas: "Limits", kindWas: "Type",
    kinds: { chiller: "Chiller", freezer: "Freezer", production: "Production room" },
    err: {
      reason_required: "Pick a reason first.", note_required: "Write the reason in the note.",
      expected_back_past: "The expected return is in the past.", bad_expected_back: "Check the expected return date.",
      supervisor_required: "Only a supervisor or an admin can do this.", not_allowed: "Your account may not change this cooler.",
      name_required: "Type the cooler's name.", unit_exists: "A cooler with this name already exists.",
      name_kind: "The name says another type. Change the name or the type.", unit_limit: "The sheet is full.",
      no_change: "Nothing was changed.", limits_required: "Type the highest temperature allowed.", min_required: "Type both limits.",
      bad_limits: "Check the limits: the lowest must be below the highest.",
      other: "Could not save. Check the connection and try again.",
    },
  },
  ar: {
    active: "يعمل", paused: "موقوف مؤقتاً", disabled: "مُعطّل",
    nActive: "يعمل", nPaused: "موقوف مؤقتاً", nDisabled: "مُعطّل",
    restart: "إعادة تشغيل", pause: "إيقاف مؤقت…", disable: "تعطيل / إلغاء…", edit: "تعديل السبب أو موعد العودة…",
    restartHint: "تعود القراءات والتنبيهات من الآن.",
    pauseHint: "لا تنبيهات ولا قراءات مطلوبة حتى إعادة التشغيل.",
    disableHint: "يختفي من الإدخال اليومي، وتبقى سجلاته القديمة.",
    pauseTitle: "إيقاف المبرد مؤقتاً", disableTitle: "تعطيل المبرد",
    reason: "السبب (إجباري)", note: "ملاحظة (اختياري)", noteNeeded: "اكتب السبب (إجباري)",
    back: "موعد العودة المتوقع (اختياري)", date: "التاريخ", time: "الوقت",
    photo: "إضافة صورة (اختياري)", photoDone: "تم إرفاق الصورة", photoRemove: "إزالة", uploading: "جاري الرفع…",
    confirmPause: "إيقاف", confirmDisable: "تعطيل", cancel: "إلغاء", close: "إغلاق", saving: "جاري الحفظ…",
    history: "سجل الحالة", noHistory: "لا يوجد تغيير بعد. المبرد يعمل.",
    by: "بواسطة", since: "منذ", backBy: "العودة المتوقعة", overdue: "تأخر موعد العودة", added: "أُضيف إلى السجل",
    add: "إضافة مبرد جديد", addTitle: "إضافة مبرد جديد", name: "الاسم", kind: "النوع", addBtn: "إضافة", namePh: "مثال: Display Chiller 5",
    out: "مبردات معطّلة",
    change: "تغيير الاسم أو الحدود…", changeHint: "يُحفظ في السجل، وتبقى التقارير القديمة كما هي.",
    changeTitle: "الاسم والحدود", limits: "الحدود المسموحة °م", min: "الأدنى", max: "الأعلى", noMin: "بلا حد", save: "حفظ",
    minHint: "اترك الأدنى فارغاً إذا لا يوجد حد أدنى.",
    qrHint: "الاسم الجديد يظهر تلقائياً في كل الشاشات. فقط الورقة الملصقة على المبرد يبقى عليها الاسم القديم، ومسحها يبقى يعمل، وإعادة طباعتها اختيارية.",
    allowed: "المسموح", nameWas: "الاسم", limitsWas: "الحدود", kindWas: "النوع",
    kinds: { chiller: "مبرد", freezer: "فريزر", production: "غرفة إنتاج" },
    err: {
      reason_required: "اختر السبب أولاً.", note_required: "اكتب السبب في الملاحظة.",
      expected_back_past: "موعد العودة في الماضي.", bad_expected_back: "تأكد من موعد العودة.",
      supervisor_required: "هذا الإجراء للمشرف أو المدير فقط.", not_allowed: "حسابك غير مسموح له بتغيير هذا المبرد.",
      name_required: "اكتب اسم المبرد.", unit_exists: "يوجد مبرد بهذا الاسم.",
      name_kind: "الاسم يدل على نوع آخر. غيّر الاسم أو النوع.", unit_limit: "السجل ممتلئ.",
      no_change: "لم يتغيّر شيء.", limits_required: "اكتب أعلى حرارة مسموحة.", min_required: "اكتب الحدّين.",
      bad_limits: "تأكد من الحدود: الأدنى يجب أن يكون أقل من الأعلى.",
      other: "تعذر الحفظ. تأكد من الاتصال وحاول مرة أخرى.",
    },
  },
};

const pickLang = (lang) => (lang === "ar" ? "ar" : "en");
function useLang(lang) {
  const [own] = useLangState(() => "en");
  const l = pickLang(lang || own);
  return [l, T[l]];
}
const errText = (t, e) => t.err[e?.code] || t.err.other;

/** "31/12/2026 2:30 PM", UAE time. */
function when(iso, lang) {
  if (!iso) return "";
  const day = localDate(new Date(iso)).split("-").reverse().join("/");
  const time = timeLabel(iso);
  return `${day} ${lang === "ar" ? time.replace("AM", "ص").replace("PM", "م") : time}`;
}
/** The expected return as typed: a UAE date, maybe with a time. */
const backText = (v) => (v ? `${v.slice(0, 10).split("-").reverse().join("/")}${v.length > 10 ? ` ${v.slice(11, 16)}` : ""}` : "");

/* ══════════════════════════════════════ Styles
   globals.css forces font sizes under #root with !important, so sizes sit in
   a doubled-class sheet that also reaches the dialog (rendered in <body>). */
const R = ":is(#root, body) .cst.cst";
const fs = (px) => `font-size: calc(${px}px * var(--app-fs, 1)) !important`;
const CSS = `
.cst { --c-card: var(--ios-card, #fff); --c-fill: var(--ios-fill, #f2f2f7); --c-line: var(--ios-hairline, rgba(60,60,67,.14));
  --c-ink: var(--ios-label, #000); --c-ink2: var(--ios-label-2, #3c3c43); --c-accent: var(--ios-accent, #007aff);
  --c-ok: var(--ios-success, #34c759); --c-warn: var(--ios-warning, #ff9500); --c-bad: var(--ios-danger, #ff3b30); --c-off: #8e8e93; }
${R}, ${R} * { box-sizing: border-box; }
${R} button { font-family: inherit; cursor: pointer; }
${R} button:disabled { opacity: .5; cursor: default; }
${R} button:focus-visible { outline: 2px solid var(--c-accent); outline-offset: 2px; }
${R}.cst-ctl { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
${R} .cst-chip { display: inline-flex; align-items: center; gap: 7px; min-height: 32px; padding: 5px 12px; border: 0; border-radius: 999px;
  background: var(--c-fill); color: var(--c-ink); font-weight: 600; line-height: 1.25; text-align: start; ${fs(13)}; }
${R} .cst-chip.paused { background: color-mix(in srgb, var(--c-warn) 18%, var(--c-card)); }
${R} .cst-chip.disabled { background: color-mix(in srgb, var(--c-off) 22%, var(--c-card)); }
${R} .cst-dot { width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; background: var(--c-ok); }
${R} .cst-dot.paused { background: var(--c-warn); }
${R} .cst-dot.disabled { background: var(--c-off); }
${R} .cst-late { color: var(--c-bad); font-weight: 700; ${fs(12.5)}; }
${R} .cst-go { min-height: 32px; padding: 5px 14px; border: 0; border-radius: 999px; background: var(--c-accent); color: #fff; font-weight: 700; ${fs(13)}; }
${R}.cst-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 10px 14px; margin: 0 0 14px;
  background: var(--c-card); color: var(--c-ink); border-radius: 14px; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
${R}.cst-bar .cst-counts { display: flex; gap: 14px; flex-wrap: wrap; font-weight: 600; ${fs(13.5)}; }
${R}.cst-bar .cst-counts span { display: inline-flex; align-items: center; gap: 6px; ${fs(13.5)}; }
${R} .cst-link { border: 0; background: none; color: var(--c-accent); font-weight: 600; padding: 6px 4px; min-height: 32px; ${fs(14)}; }
${R}.cst-out { margin: 0 0 16px; background: var(--c-card); color: var(--c-ink); border-radius: 14px; box-shadow: 0 1px 3px rgba(0,0,0,.08); overflow: hidden; }
${R}.cst-out > button { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; border: 0; background: none;
  color: var(--c-ink); font-weight: 600; padding: 13px 16px; text-align: start; ${fs(15)}; }
${R}.cst-out .cst-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 11px 16px; border-top: .5px solid var(--c-line); }
${R} .cst-sub { color: var(--c-ink2); line-height: 1.45; ${fs(13)}; }
${R} .cst-strong { font-weight: 600; ${fs(15)}; }

${R}.cst-back { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: flex-end; justify-content: center; background: rgba(0,0,0,.4);
  font-family: var(--font-english, system-ui, sans-serif); animation: cstFade .18s ease-out; }
${R} .cst-sheet { width: 100%; max-width: 520px; max-height: 92vh; max-height: 92dvh; display: flex; flex-direction: column; overflow: hidden;
  background: var(--c-fill); color: var(--c-ink); border-radius: 20px 20px 0 0; box-shadow: 0 -8px 40px rgba(0,0,0,.25); animation: cstUp .24s cubic-bezier(.2,.8,.2,1); }
@media (min-width: 640px) { ${R}.cst-back { align-items: center; padding: 20px; } ${R} .cst-sheet { border-radius: 20px; max-height: 86vh; } ${R} .cst-grab { display: none; } }
html[data-theme="dark"] ${R} .cst-sheet { background: #1c1c1e; --c-card: #2c2c2e; --c-fill: #3a3a3c; }
@keyframes cstFade { from { opacity: 0; } }
@keyframes cstUp { from { transform: translateY(40px); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { ${R}.cst-back, ${R} .cst-sheet { animation: none; } }
${R} .cst-grab { width: 38px; height: 5px; border-radius: 3px; background: var(--c-off); opacity: .5; margin: 8px auto 0; flex: 0 0 auto; }
${R} .cst-head { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; padding: 10px 14px; flex: 0 0 auto; }
${R} .cst-head h2 { margin: 0; text-align: center; font-weight: 700; color: var(--c-ink); ${fs(17)}; }
${R} .cst-head .cst-link:first-child { justify-self: start; }
${R} .cst-body { overflow-y: auto; padding: 4px 16px calc(18px + env(safe-area-inset-bottom)); }
${R} .cst-lbl { display: block; margin: 16px 4px 6px; color: var(--c-ink2); font-weight: 600; ${fs(13)}; }
${R} .cst-group { background: var(--c-card); border-radius: 12px; overflow: hidden; }
${R} .cst-item { width: 100%; min-height: 46px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; border: 0;
  background: none; color: var(--c-ink); text-align: start; font-weight: 500; ${fs(16)}; }
${R} .cst-item + .cst-item, ${R} .cst-ev + .cst-ev { border-top: .5px solid var(--c-line); }
${R} .cst-item .cst-sub { display: block; margin-top: 2px; }
${R} .cst-item.go { color: var(--c-accent); font-weight: 600; }
${R} .cst-item.bad { color: var(--c-bad); }
${R} .cst-check { color: var(--c-accent); font-weight: 700; ${fs(17)}; }
${R} .cst-in, ${R} textarea.cst-in { display: block; width: 100%; min-height: 44px; padding: 11px 14px; border: 0; border-radius: 12px; background: var(--c-card); color: var(--c-ink);
  font-family: inherit; font-weight: 500; resize: vertical; ${fs(16)}; }
${R} input[type="date"].cst-in { background-position: right 12px center !important; }
${R} .cst-in::placeholder { color: var(--c-off); }
${R} .cst-in:focus { outline: 2px solid var(--c-accent); outline-offset: -1px; }
${R} .cst-two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
${R} .cst-err { margin-top: 12px; padding: 10px 14px; border-radius: 12px; font-weight: 600; color: var(--c-bad);
  background: color-mix(in srgb, var(--c-bad) 12%, var(--c-card)); ${fs(14)}; }
${R} .cst-main { width: 100%; min-height: 50px; margin-top: 18px; border: 0; border-radius: 14px; background: var(--c-accent); color: #fff; font-weight: 700; ${fs(17)}; }
${R} .cst-main.bad { background: var(--c-bad); }
${R} .cst-ev { padding: 11px 14px; }
${R} .cst-ev a { color: var(--c-accent); }
${R} .cst-ev img { display: block; width: 72px; height: 72px; object-fit: cover; border-radius: 10px; margin-top: 8px; }
@media print { ${R}.cst-bar, ${R}.cst-out, ${R} .cst-go, ${R}.cst-back { display: none !important; } }
`;
const Style = () => <style>{CSS}</style>;

/* ══════════════════════════════════════ Badge */
export function CoolerStatusTag({ status, reason, lang = "en" }) {
  const t = T[pickLang(lang)];
  if (status !== "paused" && status !== "disabled") return null;
  const why = reasonText(reason, lang);
  return (
    <span className="cst">
      <Style />
      <span className={`cst-chip ${status}`}>
        <span className={`cst-dot ${status}`} aria-hidden="true" />
        {t[status]}{why ? ` — ${why}` : ""}
      </span>
    </span>
  );
}

/* ══════════════════════════════════════ Dialog */
function Sheet({ title, lang, onClose, onBack, children }) {
  const t = T[lang];
  const box = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") close.current(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);
  return createPortal(
    <div className="cst cst-back" dir={lang === "ar" ? "rtl" : "ltr"} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <Style />
      <div className="cst-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box} style={{ outline: "none" }}>
        <div className="cst-grab" />
        <div className="cst-head">
          <button type="button" className="cst-link" onClick={onBack || onClose}>{onBack ? t.cancel : t.close}</button>
          <h2>{title}</h2>
          <span />
        </div>
        <div className="cst-body">{children}</div>
      </div>
    </div>,
    document.body
  );
}

const QCS_KIND_WORDS = {
  chilled: { en: "Chilled", ar: "تبريد" }, frozen: { en: "Freezer", ar: "تجميد" }, production: { en: "Production", ar: "إنتاج" },
  dry: { en: "Dry store", ar: "مخزن جاف" }, ambient: { en: "Loading / ambient", ar: "تحميل / حرارة الجو" },
};
/** What an "edited" event changed, one line per field: before → after. */
function Changes({ detail, lang }) {
  const t = T[lang];
  const show = {
    name: (v) => v,
    limits: (v) => (v ? limitsText(v, lang) : "—"),
    kind: (v) => t.kinds[v] || QCS_KIND_WORDS[v]?.[lang] || v,
  };
  const title = { name: t.nameWas, limits: t.limitsWas, kind: t.kindWas };
  return ["name", "limits", "kind"].filter((f) => Array.isArray(detail?.[f])).map((f) => (
    <span key={f} style={{ display: "block" }}>
      {title[f]}: <bdi>{show[f](detail[f][0])}</bdi> <span aria-hidden="true">{lang === "ar" ? "←" : "→"}</span> <bdi>{show[f](detail[f][1])}</bdi>
    </span>
  ));
}

function History({ list, lang, showUnit }) {
  const t = T[lang];
  if (!list.length) return <div className="cst-group"><div className="cst-ev cst-sub">{t.noHistory}</div></div>;
  return (
    <div className="cst-group">
      {list.map((e) => (
        <div className="cst-ev" key={e.id}>
          <div className="cst-strong">
            {showUnit ? `${e.label} · ` : ""}
            {e.event === "edited" ? <Changes detail={e.detail} lang={lang} />
              : e.event === "added" ? t.added : `${t[e.status]}${e.reason ? ` — ${reasonText(e.reason, lang)}` : ""}`}
          </div>
          <div className="cst-sub">{when(e.at, lang)} · {t.by}: {e.byName || e.by || "—"}</div>
          {e.note && <div className="cst-sub">{e.note}</div>}
          {e.expectedBack && <div className="cst-sub">{t.backBy}: {backText(e.expectedBack)}</div>}
          {e.photoUrl && (
            <a href={e.photoUrl} target="_blank" rel="noreferrer"><img src={thumbUrl(e.photoUrl, 160)} alt={e.label} /></a>
          )}
        </div>
      ))}
    </div>
  );
}

/** Pause / put out of service: the reason, a note, the return, a photo. */
function StatusForm({ status, cur, lang, onSave }) {
  const t = T[lang];
  const same = cur.status === status;
  const [reason, setReason] = useState(same ? cur.reason : "");
  const [note, setNote] = useState(same ? cur.note : "");
  const [day, setDay] = useState(same && !cur.overdue ? cur.expectedBack.slice(0, 10) : "");
  const [time, setTime] = useState(same && !cur.overdue ? cur.expectedBack.slice(11, 16) : "");
  const [photoUrl, setPhotoUrl] = useState(same ? cur.photoUrl : "");
  const [busy, setBusy] = useState(""); // "photo" | "save"
  const [error, setError] = useState("");

  const onPhoto = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy("photo");
    setError("");
    try { setPhotoUrl(await uploadImage(f, "cooler_status")); }
    catch (err) { console.warn("[cooler-status] photo:", err); setError(t.err.other); }
    finally { setBusy(""); }
  };
  const save = async () => {
    if (!reason) return setError(t.err.reason_required);
    if (reason === "other" && !note.trim()) return setError(t.err.note_required);
    if (day && day < localDate()) return setError(t.err.expected_back_past);
    setBusy("save");
    setError("");
    try {
      await onSave({ status, reason, note: note.trim(), photoUrl, expectedBack: status === "paused" && day ? (time ? `${day}T${time}` : day) : "" });
    } catch (e) {
      setError(errText(t, e));
      setBusy("");
    }
    return undefined;
  };

  return (
    <>
      <div className="cst-sub" style={{ padding: "0 4px" }}>{status === "paused" ? t.pauseHint : t.disableHint}</div>
      <span className="cst-lbl">{t.reason}</span>
      <div className="cst-group" role="radiogroup" aria-label={t.reason}>
        {REASONS_FOR[status].map((r) => (
          <button key={r} type="button" className="cst-item" role="radio" aria-checked={reason === r} onClick={() => { setReason(r); setError(""); }}>
            <span>{reasonText(r, lang)}</span>
            {reason === r && <span className="cst-check" aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
      <label className="cst-lbl" htmlFor="cst-note">{reason === "other" ? t.noteNeeded : t.note}</label>
      <textarea id="cst-note" className="cst-in" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      {status === "paused" && (
        <>
          <span className="cst-lbl">{t.back}</span>
          <div className="cst-two">
            <input type="date" className="cst-in" aria-label={t.date} min={localDate()} value={day} onChange={(e) => setDay(e.target.value)} />
            <input type="time" className="cst-in" aria-label={t.time} value={time} disabled={!day} onChange={(e) => setTime(e.target.value)} />
          </div>
        </>
      )}
      <div className="cst-group" style={{ marginTop: 16 }}>
        <label className="cst-item go" style={{ cursor: "pointer" }}>
          <span>{busy === "photo" ? t.uploading : photoUrl ? `✓ ${t.photoDone}` : t.photo}</span>
          <input type="file" accept="image/*" hidden disabled={!!busy} onChange={onPhoto} />
        </label>
        {photoUrl && <button type="button" className="cst-item bad" onClick={() => setPhotoUrl("")}>{t.photoRemove}</button>}
      </div>
      {error && <div className="cst-err" role="alert">{error}</div>}
      <button type="button" className={`cst-main${status === "disabled" ? " bad" : ""}`} onClick={save} disabled={!!busy}>
        {busy === "save" ? t.saving : status === "paused" ? t.confirmPause : t.confirmDisable}
      </button>
    </>
  );
}

/** Name and limits (and the kind, where the row keeps one). */
function EditForm({ label, setup, qr, lang, onSave }) {
  const t = T[lang];
  const txt = (v) => (v == null || !Number.isFinite(Number(v)) ? "" : String(v));
  const [name, setName] = useState(label);
  const [kind, setKind] = useState(setup.kind || "");
  const [min, setMin] = useState(txt(setup.limits?.min));
  const [max, setMax] = useState(txt(setup.limits?.max));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const kinds = setup.kinds || [];
  const pickKind = (k) => {
    setKind(k.key);
    setMin(txt(k.min));
    setMax(txt(k.max));
    setError("");
  };
  const save = async () => {
    const [a, b] = [min.trim(), max.trim()];
    if (!name.trim()) return setError(t.err.name_required);
    if (b === "") return setError(t.err.limits_required);
    if (setup.needMin && a === "") return setError(t.err.min_required);
    if (!Number.isFinite(Number(b)) || (a !== "" && !(Number(a) < Number(b)))) return setError(t.err.bad_limits);
    // Only what was touched: the server compares with the unit as it is now.
    const change = {};
    if (name.trim() !== label) change.name = name.trim();
    if (kinds.length && kind !== setup.kind) change.kind = kind;
    if (a !== txt(setup.limits?.min) || b !== txt(setup.limits?.max) || change.kind) change.limits = { min: a, max: b };
    if (!Object.keys(change).length) return setError(t.err.no_change);
    setBusy(true);
    setError("");
    try { await onSave({ ...change, ...(setup.kind ? { kindHint: setup.kind } : {}) }); }
    catch (e) { setError(errText(t, e)); setBusy(false); }
    return undefined;
  };
  const limit = (id, title, v, set, ph) => (
    <div>
      <label className="cst-lbl" style={{ marginTop: 6 }} htmlFor={id}>{title}</label>
      <input id={id} type="number" step="0.5" className="cst-in" dir="ltr" value={v} placeholder={ph} onChange={(e) => { set(e.target.value); setError(""); }} />
    </div>
  );
  return (
    <>
      <label className="cst-lbl" htmlFor="cst-ename">{t.name}</label>
      <input id="cst-ename" className="cst-in" dir="auto" value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setError(""); }} />
      {kinds.length > 0 && (
        <>
          <span className="cst-lbl">{t.kind}</span>
          <div className="cst-group" role="radiogroup" aria-label={t.kind}>
            {kinds.map((k) => (
              <button key={k.key} type="button" className="cst-item" role="radio" aria-checked={kind === k.key} onClick={() => pickKind(k)}>
                <span>{t.kinds[k.key] || k.key}</span>
                {kind === k.key && <span className="cst-check" aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        </>
      )}
      <span className="cst-lbl">{t.limits}</span>
      <div className="cst-two">
        {limit("cst-min", t.min, min, setMin, setup.needMin ? "" : t.noMin)}
        {limit("cst-max", t.max, max, setMax, "")}
      </div>
      <div className="cst-sub" style={{ padding: "10px 4px 0" }}>
        {!setup.needMin && <div>{t.minHint}</div>}
        {qr && <div>{t.qrHint}</div>}
        <div>{t.changeHint}</div>
      </div>
      {error && <div className="cst-err" role="alert">{error}</div>}
      <button type="button" className="cst-main" onClick={save} disabled={busy}>{busy ? t.saving : t.save}</button>
    </>
  );
}

function StatusSheet({ cs, unit, label, setup, lang, onClose }) {
  const t = T[lang];
  const cur = cs.of(unit);
  const [form, setForm] = useState(null); // null | "paused" | "disabled" | "edit"
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const restart = async () => {
    setBusy(true);
    setError("");
    try { await cs.setStatus(unit, label, { status: "active" }); onClose(); }
    catch (e) { setError(errText(t, e)); setBusy(false); }
  };
  if (form === "edit") {
    return (
      <Sheet title={t.changeTitle} lang={lang} onClose={onClose} onBack={() => setForm(null)}>
        <EditForm label={label} setup={setup} qr={STATUS_LOGS[cs.type]?.qr !== false} lang={lang}
          onSave={async (x) => { const out = await cs.editUnit(unit, x); setup.onEdited?.(out); onClose(); }} />
      </Sheet>
    );
  }
  if (form) {
    return (
      <Sheet title={form === "paused" ? t.pauseTitle : t.disableTitle} lang={lang} onClose={onClose} onBack={() => setForm(null)}>
        <div className="cst-strong" style={{ padding: "0 4px 4px" }}>{label}</div>
        <StatusForm status={form} cur={cur} lang={lang} onSave={async (x) => { await cs.setStatus(unit, label, x); onClose(); }} />
      </Sheet>
    );
  }
  const mayRestart = cur.status === "paused" ? cs.canOperate : cur.status === "disabled" && cs.canManage;
  const mayPause = cs.canOperate && cur.status !== "disabled";
  const item = (key, text, hint, onClick, cls) => (
    <button key={key} type="button" className={`cst-item ${cls}`} disabled={busy} onClick={onClick}>
      <span>{text}<span className="cst-sub">{hint}</span></span>
    </button>
  );
  return (
    <Sheet title={label} lang={lang} onClose={onClose}>
      <div className="cst-group">
        <div className="cst-ev">
          <div className="cst-strong">
            <span className={`cst-dot ${cur.status}`} style={{ display: "inline-block", marginInlineEnd: 8 }} aria-hidden="true" />
            {t[cur.status]}{cur.reason ? ` — ${reasonText(cur.reason, lang)}` : ""}
          </div>
          {cur.status !== "active" && <div className="cst-sub">{t.since}: {when(cur.since, lang)} · {t.by}: {cur.by || "—"}</div>}
          {cur.status !== "active" && cur.note && <div className="cst-sub">{cur.note}</div>}
          {cur.expectedBack && cur.status === "paused" && (
            <div className={cur.overdue ? "cst-late" : "cst-sub"}>{cur.overdue ? t.overdue : t.backBy}: {backText(cur.expectedBack)}</div>
          )}
          {setup?.limits && <div className="cst-sub">{t.allowed}: {limitsText(setup.limits, lang)}</div>}
        </div>
      </div>
      {(mayRestart || mayPause || cs.canManage) && (
        <div className="cst-group" style={{ marginTop: 14 }}>
          {mayRestart && item("go", busy ? t.saving : t.restart, t.restartHint, restart, "go")}
          {mayPause && cur.status === "active" && item("pause", t.pause, t.pauseHint, () => setForm("paused"), "")}
          {mayPause && cur.status === "paused" && item("edit", t.edit, t.pauseHint, () => setForm("paused"), "")}
          {cs.canManage && setup?.limits && item("change", t.change, t.changeHint, () => setForm("edit"), "")}
          {cs.canManage && cur.status !== "disabled" && item("off", t.disable, t.disableHint, () => setForm("disabled"), "bad")}
        </div>
      )}
      {error && <div className="cst-err" role="alert">{error}</div>}
      <span className="cst-lbl">{t.history}</span>
      <History list={cs.history(unit)} lang={lang} />
    </Sheet>
  );
}

/* ══════════════════════════════════════ Beside a unit */
/* `setup` = { limits, kind?, kinds?, needMin?, onEdited? }: what the unit is
   judged by now; with it the dialog also offers a new name and new limits.
   kinds = [{ key, min, max }] where the row itself says what the unit is. */
export function CoolerStatusControl({ cs, unit, label, setup, lang: langProp }) {
  const [lang, t] = useLang(langProp);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cur = cs.of(unit);
  const name = label || unit;
  // Running, and this account cannot change it: nothing to show.
  if (cur.status === "active" && !cs.canOperate && !open) return null;

  const restart = async () => {
    setBusy(true);
    setError("");
    try { await cs.setStatus(unit, name, { status: "active" }); }
    catch (e) { setError(errText(t, e)); }
    finally { setBusy(false); }
  };
  const mayRestart = cur.status === "paused" ? cs.canOperate : cur.status === "disabled" && cs.canManage;
  return (
    <span className="cst cst-ctl" dir={lang === "ar" ? "rtl" : "ltr"}>
      <Style />
      <button type="button" className={`cst-chip ${cur.status}`} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className={`cst-dot ${cur.status}`} aria-hidden="true" />
        <span>{t[cur.status]}{cur.reason ? ` — ${reasonText(cur.reason, lang)}` : ""}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {mayRestart && (
        <button type="button" className="cst-go" onClick={restart} disabled={busy}>{busy ? t.saving : t.restart}</button>
      )}
      {cur.overdue && <span className="cst-late">{t.overdue}: {backText(cur.expectedBack)}</span>}
      {error && <span className="cst-late" role="alert">{error}</span>}
      {open && <StatusSheet cs={cs} unit={unit} label={name} setup={setup} lang={lang} onClose={() => setOpen(false)} />}
    </span>
  );
}

/* ══════════════════════════════════════ A new unit */
function AddSheet({ kinds, lang, onAdd, onClose }) {
  const t = T[lang];
  const [name, setName] = useState("");
  const [kind, setKind] = useState(kinds[0].key);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const add = async () => {
    if (!name.trim()) return setError(t.err.name_required);
    setBusy(true);
    setError("");
    try { await onAdd(kind, name.trim()); onClose(); }
    catch (e) { setError(errText(t, e)); setBusy(false); }
    return undefined;
  };
  return (
    <Sheet title={t.addTitle} lang={lang} onClose={onClose}>
      <label className="cst-lbl" htmlFor="cst-name">{t.name}</label>
      <input id="cst-name" className="cst-in" value={name} maxLength={60} placeholder={t.namePh}
        onChange={(e) => { setName(e.target.value); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
      <span className="cst-lbl">{t.kind}</span>
      <div className="cst-group" role="radiogroup" aria-label={t.kind}>
        {kinds.map((k) => (
          <button key={k.key} type="button" className="cst-item" role="radio" aria-checked={kind === k.key} onClick={() => { setKind(k.key); setError(""); }}>
            <span>{k[lang] || t.kinds[k.key] || k.key}</span>
            {kind === k.key && <span className="cst-check" aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
      {error && <div className="cst-err" role="alert">{error}</div>}
      <button type="button" className="cst-main" onClick={add} disabled={busy}>{busy ? t.saving : t.addBtn}</button>
    </Sheet>
  );
}

const fail = (code) => Object.assign(new Error(code), { code });

/**
 * Above the units. `units` = [{ key, label }].
 * `kinds` + `onAdd(kind, name)`: how this sheet stores a new unit. Without
 * onAdd the unit goes to the status log and joins the sheet from there (the
 * sheets whose unit list is fixed in the code). `kinds={[]}` = no adding here.
 */
export function CoolerStatusBar({ cs, units, lang: langProp, kinds, onAdd }) {
  const [lang, t] = useLang(langProp);
  const [open, setOpen] = useState(""); // "" | "add" | "history"
  if (!cs.ready && !cs.events.length) return null; // the log could not be read
  const n = { active: 0, paused: 0, disabled: 0 };
  units.forEach((u) => { n[cs.of(u.key).status] += 1; });
  const list = (kinds || ["chiller", "freezer", "production"]).map((k) => (typeof k === "string" ? { key: k } : k));
  const add = async (kind, raw) => {
    const labels = units.map((u) => u.label);
    if (cs.known(raw)) throw fail("unit_exists"); // also a name a unit had before
    if (onAdd) {
      const same = raw.toLowerCase();
      if (labels.some((l) => String(l || "").trim().toLowerCase() === same)) throw fail("unit_exists");
      await onAdd(kind, raw);
      return;
    }
    const r = unitNameFor(kind, raw, labels);
    if (r.error) throw fail(r.error);
    await cs.addUnit(r.name, r.name, kind);
  };
  return (
    <div className="cst cst-bar" dir={lang === "ar" ? "rtl" : "ltr"}>
      <Style />
      <div className="cst-counts">
        <span><i className="cst-dot" aria-hidden="true" />{n.active} {t.nActive}</span>
        {n.paused > 0 && <span><i className="cst-dot paused" aria-hidden="true" />{n.paused} {t.nPaused}</span>}
        {n.disabled > 0 && <span><i className="cst-dot disabled" aria-hidden="true" />{n.disabled} {t.nDisabled}</span>}
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
        <button type="button" className="cst-link" onClick={() => setOpen("history")}>{t.history}</button>
        {cs.canManage && list.length > 0 && <button type="button" className="cst-link" onClick={() => setOpen("add")}>+ {t.add}</button>}
      </div>
      {open === "add" && <AddSheet kinds={list} lang={lang} onAdd={add} onClose={() => setOpen("")} />}
      {open === "history" && (
        <Sheet title={t.history} lang={lang} onClose={() => setOpen("")}>
          <History list={[...cs.events].reverse()} lang={lang} showUnit />
        </Sheet>
      )}
    </div>
  );
}

/* ══════════════════════════════════════ Out of service */
export function DecommissionedCoolers({ cs, units, lang: langProp }) {
  const [lang, t] = useLang(langProp);
  const [open, setOpen] = useState(false);
  if (!units.length) return null;
  return (
    <div className="cst cst-out" dir={lang === "ar" ? "rtl" : "ltr"}>
      <Style />
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span>{t.out} ({units.length})</span>
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open && units.map((u) => {
        const cur = cs.of(u.key);
        return (
          <div className="cst-row" key={u.key}>
            <div>
              <div className="cst-strong">{u.label}</div>
              <div className="cst-sub">{t.since}: {when(cur.since, lang)} · {t.by}: {cur.by || "—"}</div>
            </div>
            <CoolerStatusControl cs={cs} unit={u.key} label={u.label} lang={lang} />
          </div>
        );
      })}
    </div>
  );
}
