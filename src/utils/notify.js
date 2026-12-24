// One way to show a short message to the user.
//
// Replaces the browser's blocking alert(): the message appears as a toast
// (react-hot-toast, mounted once in index.js) and the page keeps working.
//
//   notify("تم الحفظ")            → green, because the wording says it was saved
//   notify("يرجى تعبئة الحقول")   → red, because the wording asks for input
//   notify("Saved at 10:30")      → neutral
//   notify.error("...") / notify.success("...") / notify.info("...") force a tone
//
// The text is shown exactly as given. The tone is only a guess from the wording.
import toast from 'react-hot-toast';

const ERROR_RE =
  /خطأ|فشل|تعذر|لا يمكن|لم يتم|يرجى|الرجاء|يجب|مرفوض|رفض|ممنوع|غير (?:صحيح|مسموح|موجود|متاح|مكتمل)|تحذير|❌|⚠|error|fail|invalid|cannot|can't|unable|denied|not allowed|required|missing|must|please|warning/i;
const SUCCESS_RE =
  /✅|تم (?:ال)?(?:حفظ|إضافة|اضافة|تحديث|ارسال|إرسال|اعتماد|حذف|نسخ|رفع|تسجيل|إنشاء|انشاء)|تمت|نجح|نجاح|saved|success|done|added|deleted|updated|submitted|sent|copied/i;

const STYLE = { whiteSpace: 'pre-line', textAlign: 'start', maxWidth: 'min(92vw, 520px)' };

function textOf(parts) {
  return parts.map((p) => (typeof p === 'string' ? p : String(p))).join(' ');
}

function durationFor(text, tone) {
  if (tone === 'error') return 7000;
  const extra = Math.min(4000, Math.floor(text.length / 40) * 500);
  return 4000 + extra;
}

function show(tone, text) {
  const opts = { duration: durationFor(text, tone), style: STYLE };
  if (tone === 'error') return toast.error(text, opts);
  if (tone === 'success') return toast.success(text, opts);
  return toast(text, opts);
}

export function notify(...parts) {
  const text = textOf(parts);
  const tone = ERROR_RE.test(text) ? 'error' : SUCCESS_RE.test(text) ? 'success' : 'info';
  return show(tone, text);
}

notify.error = (...parts) => show('error', textOf(parts));
notify.success = (...parts) => show('success', textOf(parts));
notify.info = (...parts) => show('info', textOf(parts));
