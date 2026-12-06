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

import { COMMAS, ENDERS, sentences, split, words } from "./khmText";

const ANCHOR_RE = /CCP-\d+|OPRP-\d+|\d+(?:[.,:]\d+)*|[A-Za-z][A-Za-z0-9\-/]*[A-Za-z0-9]|[A-Za-z]/g;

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
 * Inside one aligned unit (sentence or clause), pick the twin words that
 * translate the selected words: lexical association (selected words vs the
 * rest of the unit) blended with the expected position, then the best
 * contiguous run (maximum-sum subarray).
 */
function refineWords(src, a, b, su, dst, du, lex) {
  const sw = words(src, su.s, su.e);
  const dw = words(dst, du.s, du.e);
  const hit = (w) => w.e > a && w.s < b;
  const inSel = sw.filter(hit);
  if (!dw.length || !inSel.length) return null;
  const contentIn = inSel.filter((w) => !w.stop);
  const contentOut = sw.filter((w) => !hit(w) && !w.stop);

  const sa = Math.max(a, su.s);
  const sb = Math.min(b, su.e);
  const span = Math.max(1, su.e - su.s);
  const centre = ((sa + sb) / 2 - su.s) / span;
  const half = Math.max(0.06, (sb - sa) / span / 2) + 0.04;
  const dspan = Math.max(1, du.e - du.s);
  const assoc = lex?.assoc || ((x, y) => (x.norm === y.norm ? 1 : 0));
  const best = (list, w) => list.reduce((m, x) => Math.max(m, assoc(x, w)), 0);

  const weight = dw.map((w) => {
    const rel = ((w.s + w.e) / 2 - du.s) / dspan;
    const prior = Math.max(-1, Math.min(1, 1 - Math.abs(rel - centre) / half));
    if (w.stop) return 0.35 * prior;
    return 0.55 * (best(contentIn, w) - best(contentOut, w)) + 0.45 * prior;
  });

  // Maximum-sum contiguous run of twin words.
  let bestSum = -Infinity;
  let bi = 0;
  let bj = 0;
  let sum = 0;
  let start = 0;
  weight.forEach((x, j) => {
    if (sum <= 0) { sum = x; start = j; } else sum += x;
    if (sum > bestSum) { bestSum = sum; bi = start; bj = j; }
  });
  if (bestSum <= 0) {
    const inside = dw.filter((w) => Math.abs(((w.s + w.e) / 2 - du.s) / dspan - centre) <= half);
    if (!inside.length) return null;
    return { start: inside[0].s, end: inside[inside.length - 1].e };
  }
  // A selection that doesn't cross punctuation shouldn't produce a match that does:
  // keep the strongest punctuation-free stretch.
  const PUNCT = new RegExp("[,\u060C;\u061B:.!?\u061F]");
  if (!PUNCT.test(src.slice(a, b))) {
    let cs = bi;
    let pick = [bi, bj];
    let pickSum = -Infinity;
    for (let k = bi; k <= bj; k += 1) {
      const end = k === bj || PUNCT.test(dst.slice(dw[k].e, dw[k + 1].s));
      if (end) {
        const s = weight.slice(cs, k + 1).reduce((x, y) => x + y, 0);
        if (s > pickSum) { pickSum = s; pick = [cs, k]; }
        cs = k + 1;
      }
    }
    [bi, bj] = pick;
  }
  // Function words at the edges follow the selection: trim them unless the
  // selection itself starts / ends with one.
  const firstSel = inSel[0];
  const lastSel = inSel[inSel.length - 1];
  if (!firstSel.stop) while (bi < bj && dw[bi].stop) bi += 1;
  if (!lastSel.stop) while (bj > bi && dw[bj].stop) bj -= 1;
  return { start: dw[bi].s, end: dw[bj].e };
}

/**
 * @param {string} src     text the user selected in
 * @param {number} a,b     selection [a, b) in src
 * @param {string} dst     the twin text
 * @param {object} [lex]   word lexicon (khmLexicon.getLexicon) for word-level matching
 * @returns {{start:number,end:number,kind:string}|null}
 */
export function alignSelection(src, a, b, dst, lex) {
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

  // 3. Inside one sentence: narrow to the clause, then to the words.
  if (i0 === i1 && d0 === d1) {
    let su = ss[i0];
    let du = ds[d0];
    const coverOf = (u) => (Math.min(b, u.e) - Math.max(a, u.s)) / Math.max(1, u.e - u.s);
    if (coverOf(su) >= 0.85) return { start: du.s, end: du.e, kind };
    const sc = split(src, su.s, su.e, COMMAS);
    const dc = split(dst, du.s, du.e, COMMAS);
    if (sc.length > 1 && sc.length === dc.length) {
      const c0 = indexAt(sc, Math.max(a, su.s));
      const c1 = indexAt(sc, Math.min(b, su.e) - 1);
      if (c0 === c1 && coverOf(sc[c0]) < 0.85) {
        su = sc[c0];
        du = dc[c0];
      } else {
        return { start: dc[c0].s, end: dc[c1].e, kind: "phrase" };
      }
    }
    const w = refineWords(src, a, b, su, dst, du, lex);
    if (w) return { ...w, kind: "words" };
  }

  return { start: ds[Math.min(d0, d1)].s, end: ds[Math.max(d0, d1)].e, kind };
}
