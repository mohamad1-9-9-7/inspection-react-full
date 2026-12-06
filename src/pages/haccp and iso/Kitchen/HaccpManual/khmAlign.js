// src/pages/haccp and iso/Kitchen/HaccpManual/khmAlign.js
// "Matching text": given a selection in one language, find the part of the
// twin text (other language) that says the same thing.
//
// Deterministic and offline — no external service. It relies on how the
// manual is written: every Arabic text is a parallel translation of the
// English, sentence by sentence, with the same numbers and codes.
//   1. Anchors  — numbers, CCP/OPRP codes and Latin terms (HACCP, ISO,
//                 E. coli, Peratek…) found in both texts. A selection that is
//                 just an anchor maps to that exact token.
//   2. Sentences — selection → same sentence index (proportional when the
//                 two texts have a different number of sentences).
//   3. Clauses  — inside one sentence, comma-separated parts map by index
//                 when both sentences have the same number of parts.
// Result: { start, end, kind } with kind exact | phrase | sentence | approx.

const ENDERS = new Set([".", "!", "?", "؟", ";", "؛"]);
const COMMAS = new Set([",", "،"]);
const ANCHOR_RE = /CCP-\d+|OPRP-\d+|\d+(?:[.,:]\d+)*|[A-Za-z][A-Za-z0-9\-/]*[A-Za-z0-9]|[A-Za-z]/g;

/** Split [from, to) of text into trimmed parts at the given punctuation (followed by space/end) and newlines. */
function split(text, from, to, marks) {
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

function indexAt(parts, pos) {
  let best = 0;
  for (let i = 0; i < parts.length; i += 1) {
    if (pos >= parts[i].s && pos < parts[i].e) return i;
    if (parts[i].s <= pos) best = i;
  }
  return best;
}

const mapIndex = (i, from, to) => (from <= 1 || to <= 1 ? 0 : Math.round((i * (to - 1)) / (from - 1)));

function tokens(text, from = 0, to = text.length) {
  const out = [];
  const re = new RegExp(ANCHOR_RE.source, "g");
  const slice = text.slice(from, to);
  let m;
  while ((m = re.exec(slice))) out.push({ v: m[0], s: from + m.index, e: from + m.index + m[0].length });
  return out;
}

const norm = (v) => v.toLowerCase().replace(/,/g, ".");

/** Occurrences of an anchor value in text (whole-token match). */
function occurrences(text, value) {
  const want = norm(value);
  return tokens(text).filter((t) => norm(t.v) === want);
}

/**
 * @param {string} src     text the user selected in
 * @param {number} a,b     selection [a, b) in src
 * @param {string} dst     the twin text
 * @returns {{start:number,end:number,kind:string}|null}
 */
export function alignSelection(src, a, b, dst) {
  if (!src || !dst || b <= a) return null;
  const sel = src.slice(a, b);
  if (!sel.trim()) return null;

  const relPos = (a + b) / 2 / Math.max(1, src.length);
  const nearest = (cands) =>
    cands.reduce((best, c) =>
      Math.abs((c.s + c.e) / 2 / dst.length - relPos) < Math.abs((best.s + best.e) / 2 / dst.length - relPos) ? c : best
    );

  // 1. Anchors present in both texts.
  const anchors = tokens(src, a, b).filter((t) => occurrences(dst, t.v).length);
  const selCore = sel.replace(/[\s°%()\-–—:.,،]/g, "");
  const anchorChars = anchors.reduce((n, t) => n + t.v.replace(/[\s.,:-]/g, "").length, 0);
  if (anchors.length === 1 && selCore.length && anchorChars / selCore.length >= 0.6) {
    const hit = nearest(occurrences(dst, anchors[0].v));
    return { start: hit.s, end: hit.e, kind: "exact" };
  }

  const ss = sentences(src);
  const ds = sentences(dst);
  if (!ss.length || !ds.length) return null;
  const i0 = indexAt(ss, a);
  const i1 = indexAt(ss, Math.max(a, b - 1));
  const same = ss.length === ds.length;

  let d0 = same ? i0 : mapIndex(i0, ss.length, ds.length);
  let d1 = same ? i1 : mapIndex(i1, ss.length, ds.length);
  let kind = same ? "sentence" : "approx";

  // Anchors can pick the right sentence when the structure differs.
  if (anchors.length && i0 === i1) {
    const scored = ds.map((d, i) => ({
      i,
      n: anchors.filter((t) => occurrences(dst.slice(d.s, d.e), t.v).length).length,
    }));
    const top = Math.max(...scored.map((x) => x.n));
    if (top > 0) {
      const best = scored.filter((x) => x.n === top).reduce((p, c) => (Math.abs(c.i - d0) < Math.abs(p.i - d0) ? c : p));
      d0 = best.i;
      d1 = best.i;
      kind = "sentence";
    }
  }

  // 3. Clause refinement inside one sentence.
  if (i0 === i1 && d0 === d1 && kind === "sentence") {
    const sSeg = ss[i0];
    const covered = (Math.min(b, sSeg.e) - Math.max(a, sSeg.s)) / Math.max(1, sSeg.e - sSeg.s);
    if (covered < 0.85) {
      const sc = split(src, sSeg.s, sSeg.e, COMMAS);
      const dc = split(dst, ds[d0].s, ds[d0].e, COMMAS);
      if (sc.length > 1 && sc.length === dc.length) {
        const c0 = indexAt(sc, Math.max(a, sSeg.s));
        const c1 = indexAt(sc, Math.min(b, sSeg.e) - 1);
        return { start: dc[c0].s, end: dc[c1].e, kind: "phrase" };
      }
    }
  }

  return { start: ds[Math.min(d0, d1)].s, end: ds[Math.max(d0, d1)].e, kind };
}
