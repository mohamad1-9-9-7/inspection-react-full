// src/pages/haccp and iso/Kitchen/HaccpManual/khmLexicon.js
// A word-association table learned from the manual itself.
//
// Every text of the manual exists in English and Arabic. Counting which
// words appear together across those ~2 000 parallel texts gives, for each
// Arabic word, the English words that translate it (and vice-versa) — e.g.
// «ضابط» ↔ "control", «السجلات» ↔ "records". Scored with the Dice
// coefficient. Built once, offline, in the browser.

import { KHM_RECORDS } from "./khmBase";
import { CCP_PLAN, FLOWS, HAZARDS, OPRP_PLAN, PRODUCTS, VALIDATION } from "./khmHaccp";
import { SECTIONS_ANNEX } from "./khmSectionsAnnex";
import { SECTIONS_GENERAL } from "./khmSectionsGeneral";
import { SECTIONS_OPS } from "./khmSectionsOps";
import { SECTIONS_SYSTEM } from "./khmSectionsSystem";
import { sentences, words } from "./khmText";

/* ───────────────────────── corpus + table ───────────────────────── */

function collectPairs() {
  const pairs = [];
  const seen = new WeakSet();
  const walk = (v) => {
    if (!v || typeof v !== "object" || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (typeof v.en === "string" && typeof v.ar === "string") { pairs.push([v.en, v.ar]); return; }
    Object.values(v).forEach(walk);
  };
  walk([SECTIONS_GENERAL, SECTIONS_OPS, SECTIONS_SYSTEM, SECTIONS_ANNEX, HAZARDS, PRODUCTS, FLOWS, CCP_PLAN, OPRP_PLAN, VALIDATION, KHM_RECORDS]);
  // Sentence-level pairs are sharper evidence when both sides split the same way.
  const out = [];
  pairs.forEach(([en, ar]) => {
    const se = sentences(en);
    const sa = sentences(ar);
    if (se.length > 1 && se.length === sa.length) se.forEach((x, i) => out.push([en.slice(x.s, x.e), ar.slice(sa[i].s, sa[i].e)]));
    else out.push([en, ar]);
  });
  return out;
}

export function buildLexicon(pairs = collectPairs()) {
  const cEn = new Map();
  const cAr = new Map();
  const cBoth = new Map();
  const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  pairs.forEach(([en, ar]) => {
    const we = [...new Set(words(en).filter((w) => !w.stop && !w.ar).map((w) => w.norm))];
    const wa = [...new Set(words(ar).filter((w) => !w.stop && w.ar).map((w) => w.norm))];
    we.forEach((w) => inc(cEn, w));
    wa.forEach((w) => inc(cAr, w));
    wa.forEach((a) => we.forEach((e) => inc(cBoth, `${a}|${e}`)));
  });
  /** Dice association 0..1 between two normalised words (any order of languages). */
  const assoc = (x, y) => {
    if (x.norm === y.norm) return 1; // same number / Latin term on both sides
    if (x.ar === y.ar) return 0;
    const a = x.ar ? x.norm : y.norm;
    const e = x.ar ? y.norm : x.norm;
    const both = cBoth.get(`${a}|${e}`) || 0;
    if (!both) return 0;
    return (2 * both) / ((cAr.get(a) || 0) + (cEn.get(e) || 0));
  };
  return { assoc, size: pairs.length };
}

let cached = null;
/** The manual's lexicon, built on first use. */
export function getLexicon() {
  if (!cached) cached = buildLexicon();
  return cached;
}
