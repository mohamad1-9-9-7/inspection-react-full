// src/pages/haccp and iso/Kitchen/HaccpManual/khmText.js
// Text splitting shared by the matching-text helpers (khmAlign, khmLexicon):
// sentences, comma clauses and words with comparable (normalised) forms.

export const ENDERS = new Set([".", "!", "?", "؟", ";", "؛"]);
export const COMMAS = new Set([",", "،"]);

/** Split [from, to) of text into trimmed parts at the given punctuation (followed by space/end) and newlines. */
export function split(text, from, to, marks) {
  const parts = [];
  let s = from;
  const push = (a, b) => {
    while (a < b && /\s/.test(text[a])) a += 1;
    while (b > a && /\s/.test(text[b - 1])) b -= 1;
    if (b > a) parts.push({ s: a, e: b });
  };
  for (let i = from; i < to; i += 1) {
    const ch = text[i];
    if (ch === "\n") { push(s, i); s = i + 1; continue; }
    if (marks.has(ch) && (i + 1 >= to || /\s/.test(text[i + 1]))) { push(s, i + 1); s = i + 1; }
  }
  push(s, to);
  return parts;
}

export const sentences = (text) => split(text, 0, text.length, ENDERS);


/* ───────────────────────── normalisation ───────────────────────── */

const EN_STOP = new Set(
  "the a an of and or to in on at by for with is are was be been it its this that these those which as from into than then there their they we our us".split(" ")
);
const AR_STOP = new Set(
  ["في", "من", "على", "الى", "إلى", "عن", "مع", "ان", "أن", "إن", "او", "أو", "التي", "الذي", "الذين", "هذا", "هذه", "ذلك", "تلك", "هو", "هي", "ما", "لا", "قد", "كما", "ثم", "عند", "بعد", "قبل", "حتى", "اذا", "إذا"].map((w) => normAr(w))
);

function normAr(w) {
  let s = w
    .replace(/[ً-ْٰـ]/g, "") // diacritics, tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
  for (const p of ["وال", "بال", "كال", "فال", "لل", "ال", "و", "ف", "ب", "ل"]) {
    if (s.startsWith(p) && s.length - p.length >= 3) { s = s.slice(p.length); break; }
  }
  for (const x of ["ات", "ون", "ين", "ها", "هم", "ه"]) {
    if (s.endsWith(x) && s.length - x.length >= 3) { s = s.slice(0, -x.length); break; }
  }
  return s;
}

function normEn(w) {
  let s = w.toLowerCase();
  if (s.length > 4 && s.endsWith("ies")) s = `${s.slice(0, -3)}y`;
  else if (s.length > 5 && s.endsWith("ing")) s = s.slice(0, -3);
  else if (s.length > 4 && s.endsWith("ed")) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss")) s = s.slice(0, -1);
  return s;
}

const isArabic = (w) => /[\u0621-\u063A\u0640-\u0652\u0670-\u06D3\u06FA-\u06FC\u0750-\u077F]/.test(w);
// Arabic letters + diacritics only — Arabic punctuation (، ؛ ؟) is not part of a word.
const WORD_RE = /[\u0621-\u063A\u0640-\u0652\u0670-\u06D3\u06FA-\u06FC\u0750-\u077F]+|[A-Za-z][A-Za-z'-]*|\d+(?:[.,]\d+)?/g;

/** Words of [from, to) with positions; norm = comparable key, stop = function word. */
export function words(text, from = 0, to = text.length) {
  const out = [];
  const re = new RegExp(WORD_RE.source, "g");
  const slice = text.slice(from, to);
  let m;
  while ((m = re.exec(slice))) {
    const raw = m[0];
    const ar = isArabic(raw);
    const norm = /^\d/.test(raw) ? raw.replace(",", ".") : ar ? normAr(raw) : normEn(raw);
    const stop = ar ? AR_STOP.has(norm) || norm.length < 2 : EN_STOP.has(raw.toLowerCase());
    out.push({ s: from + m.index, e: from + m.index + raw.length, norm, stop, ar });
  }
  return out;
}

