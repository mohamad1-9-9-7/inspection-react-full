// src/pages/haccp and iso/Kitchen/HaccpManual/khmContent.js
// Controlled edits to the manual's text.
//
// The manual's original wording lives in code (khmSections*.js, khmHaccp.js).
// An edit never changes that: it is stored as an OVERRIDE in the server
// register (register.content), keyed by a stable path, always with both
// languages. Every save is documented the ISO 7.5.3 way:
//   • the reason for change (optional — an automatic description is used when
//     left empty) lands in the amendment record (0.3);
//   • before/after values are kept in register.history (audit trail);
//   • an APPROVED manual drops back to Draft with the next revision number and
//     must be re-approved — further edits stay under that same draft revision.
//
// Keys
//   "<sectionId>#<blockIndex>.<field path>"   text inside an ordinary block
//   "<sectionId>#extra"                       paragraphs added to a section (array)
//   "data:<kind>:…"                           text inside HACCP annex data
// Scores, decisions and the decision-tree answers are deliberately NOT
// editable here: changing the hazard analysis is a HACCP-team decision.

import { L } from "./khmBase";
import { CCP_PLAN, HAZARDS, OPRP_PLAN, PRODUCTS, VALIDATION } from "./khmHaccp";
import { htmlToText, sanitizeHtml, toHtml } from "./khmRichCore";

const HISTORY_CAP = 400;

/** Any stored/original value → { en, ar, html } — always as safe HTML. */
export function asPair(v) {
  return { en: sanitizeHtml(toHtml(v, "en")), ar: sanitizeHtml(toHtml(v, "ar")), html: true };
}

const samePair = (a, b) => {
  const x = asPair(a);
  const y = asPair(b);
  return x.en.trim() === y.en.trim() && x.ar.trim() === y.ar.trim();
};

/** Editor HTML pair → stored value (sanitised, both languages). */
export const cleanPair = (v) => ({ en: sanitizeHtml(v?.en), ar: sanitizeHtml(v?.ar), html: true });

/** A pair is complete when both languages have visible text. */
export const pairComplete = (v) => !!htmlToText(v?.en).trim() && !!htmlToText(v?.ar).trim();

/** ov(key, original) → the override if one is stored, else the original. */
export function makeOv(content) {
  const c = content && typeof content === "object" ? content : {};
  return (key, original) => (c[key] && typeof c[key] === "object" ? c[key] : original);
}

/** Safe accessor for renderers (tests and print may pass a ctx without ov). */
export const ovOf = (ctx) => ctx?.ov || ((_k, v) => v);

export const extraKey = (sectionId) => `${sectionId}#extra`;

/* ───────────────────────── field catalogue ───────────────────────── */

const BLOCK_NAME = {
  p: L("Paragraph", "فقرة"),
  h: L("Heading", "عنوان"),
  note: L("Note", "ملاحظة"),
  quote: L("Statement", "نص مقتبس"),
  list: L("List", "قائمة"),
  table: L("Table", "جدول"),
  defs: L("Definitions", "التعاريف"),
  limits: L("Limits", "الحدود"),
};

const n = (en, ar) => L(en, ar);

/**
 * Every editable text of a section, in reading order.
 * Each field: { key, group, label, original }  (group/label are bilingual).
 */
export function editableFields(section) {
  const out = [];
  const counters = {};
  section.blocks.forEach((b, i) => {
    const base = `${section.id}#${i}`;
    const name = BLOCK_NAME[b.type];
    if (name) counters[b.type] = (counters[b.type] || 0) + 1;
    const group = name ? n(`${name.en} ${counters[b.type]}`, `${name.ar} ${counters[b.type]}`) : null;
    const add = (path, label, original) => out.push({ key: `${base}.${path}`, group, label, original });

    switch (b.type) {
      case "p":
      case "h":
      case "note":
      case "quote":
        add("text", n("Text", "النص"), b.text);
        break;
      case "list":
        b.items.forEach((it, j) => add(`items.${j}`, n(`Item ${j + 1}`, `البند ${j + 1}`), it));
        break;
      case "table":
        (b.head || []).forEach((h, c) => add(`head.${c}`, n(`Header ${c + 1}`, `رأس العمود ${c + 1}`), h));
        b.rows.forEach((r, ri) =>
          r.forEach((cell, c) => add(`rows.${ri}.${c}`, n(`Row ${ri + 1} · column ${c + 1}`, `السطر ${ri + 1} · العمود ${c + 1}`), cell))
        );
        break;
      case "defs":
        b.items.forEach(([term, def], j) => {
          add(`items.${j}.0`, n(`Term ${j + 1}`, `المصطلح ${j + 1}`), term);
          add(`items.${j}.1`, n(`Definition ${j + 1}`, `التعريف ${j + 1}`), def);
        });
        break;
      case "limits":
        b.items.forEach((it, j) => {
          add(`items.${j}.label`, n(`Limit ${j + 1} — label`, `الحد ${j + 1} — الوصف`), it.label);
          add(`items.${j}.value`, n(`Limit ${j + 1} — value`, `الحد ${j + 1} — القيمة`), it.value);
          if (it.sub) add(`items.${j}.sub`, n(`Limit ${j + 1} — note`, `الحد ${j + 1} — ملاحظة`), it.sub);
        });
        break;
      case "product": {
        const p = PRODUCTS[b.id];
        p?.rows.forEach(([k, v], r) =>
          out.push({ key: `data:product:${b.id}:${r}`, group: p.title, label: k, original: v })
        );
        break;
      }
      case "hazards": {
        const d = HAZARDS[b.id];
        d?.steps.forEach((st, si) => {
          const g = n(`${si + 1}. ${st.step.en}`, `${si + 1}. ${st.step.ar}`);
          st.hazards.forEach((hz, hi) => {
            const k = `data:hazard:${b.id}:${si}:${hi}`;
            const tag = `${hz.type}${hi + 1}`;
            out.push({ key: `${k}:hazard`, group: g, label: n(`${tag} — hazard`, `${tag} — الخطر`), original: hz.hazard });
            out.push({ key: `${k}:measure`, group: g, label: n(`${tag} — control measure`, `${tag} — إجراء التحكم`), original: hz.measure });
            out.push({ key: `${k}:why`, group: g, label: n(`${tag} — justification`, `${tag} — التبرير`), original: hz.why });
          });
        });
        break;
      }
      case "ccpPlan":
        CCP_PLAN.forEach((p) => {
          const g = n(`${p.code} — ${p.step.en}`, `${p.code} — ${p.step.ar}`);
          [
            ["hazard", n("Significant hazard", "الخطر الجوهري")],
            ["limit", n("Critical limit", "الحد الحرج")],
            ["what", n("Monitoring — what", "المراقبة — ماذا")],
            ["how", n("Monitoring — how", "المراقبة — كيف")],
            ["freq", n("Monitoring — when", "المراقبة — متى")],
            ["who", n("Monitoring — who", "المراقبة — من")],
            ["action", n("Correction & corrective action", "التصحيح والإجراء التصحيحي")],
            ["verify", n("Verification", "التحقق")],
          ].forEach(([f, label]) => out.push({ key: `data:ccp:${p.code}:${f}`, group: g, label, original: p[f] }));
        });
        break;
      case "oprpPlan":
        OPRP_PLAN.forEach((p) => {
          const g = n(`${p.code} — ${p.step.en}`, `${p.code} — ${p.step.ar}`);
          [
            ["criterion", n("Action criterion", "معيار الإجراء")],
            ["monitoring", n("Monitoring", "المراقبة")],
            ["action", n("When not met", "عند عدم الاستيفاء")],
          ].forEach(([f, label]) => out.push({ key: `data:oprp:${p.code}:${f}`, group: g, label, original: p[f] }));
        });
        break;
      case "validation":
        VALIDATION.forEach(([code, limit, basis], r) => {
          const g = n(code, code);
          out.push({ key: `data:val:${r}:limit`, group: g, label: n("Critical limit", "الحد الحرج"), original: limit });
          out.push({ key: `data:val:${r}:basis`, group: g, label: n("Validation basis", "أساس المصادقة"), original: basis });
        });
        break;
      default:
        break;
    }
  });
  return out;
}

/* ───────────────────────── applying overrides ───────────────────────── */

function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (cur[parts[i]] == null) return;
    cur = cur[parts[i]];
  }
  if (cur && parts[parts.length - 1] in cur) cur[parts[parts.length - 1]] = value;
}

const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));

/** The section as it should be shown: overrides applied + added paragraphs. */
export function applyOverrides(section, content) {
  const c = content && typeof content === "object" ? content : {};
  const prefix = `${section.id}#`;
  const keys = Object.keys(c).filter((k) => k.startsWith(prefix));
  if (!keys.length) return section;
  const blocks = section.blocks.map((b) => clone(b));
  keys.forEach((k) => {
    const rest = k.slice(prefix.length);
    if (rest === "extra") return;
    const dot = rest.indexOf(".");
    const idx = Number(rest.slice(0, dot));
    if (!blocks[idx] || dot < 0) return;
    setPath(blocks[idx], rest.slice(dot + 1), c[k]);
  });
  const extra = Array.isArray(c[extraKey(section.id)]) ? c[extraKey(section.id)] : [];
  extra.forEach((text) => blocks.push({ type: "p", text, added: true }));
  // (added paragraphs are stored as { en, ar, html } and render formatted)
  return { ...section, blocks };
}

/** Does this section carry any edit (its own text or annex data it shows)? */
export function sectionIsEdited(section, content) {
  const c = content && typeof content === "object" ? content : {};
  const keys = Object.keys(c);
  if (!keys.length) return false;
  if (keys.some((k) => k.startsWith(`${section.id}#`))) return true;
  const dataKeys = new Set(editableFields(section).map((f) => f.key).filter((k) => k.startsWith("data:")));
  return keys.some((k) => dataKeys.has(k));
}

/* ───────────────────────── saving a section edit ───────────────────────── */

const nextRev = (rev) => String((parseInt(rev, 10) || 0) + 1).padStart(String(rev || "00").length, "0");
const todayIso = () => {
  const d = new Date();
  const p = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/**
 * Build the next register from the latest saved one.
 *  edits  : { key: {en, ar} | null }   null = back to the original wording
 *  extra  : array of {en, ar} | undefined (undefined = untouched)
 * Returns { register, changes, revisedTo } — changes = [] means nothing to save.
 */
/** Description used in the amendment record when no reason is written. */
export const autoReason = (sectionId) => `Text edited in section ${sectionId}`;

export function applySectionEdit(latest, { section, edits, extra, reason, by, fields }) {
  const why = String(reason || "").trim() || autoReason(section.id);
  const reg = clone(latest);
  reg.content = { ...(reg.content || {}) };
  const originals = Object.fromEntries((fields || []).map((f) => [f.key, f.original]));
  const ov = makeOv(latest.content);
  const changes = [];

  Object.entries(edits || {}).forEach(([key, val]) => {
    const original = originals[key];
    const before = ov(key, original);
    const after = val == null ? original : cleanPair(val);
    if (samePair(before, after)) return;
    if (val == null || samePair(after, original)) delete reg.content[key];
    else reg.content[key] = after;
    changes.push({ key, before: asPair(before), after: asPair(after) });
  });

  if (extra !== undefined) {
    const k = extraKey(section.id);
    const before = Array.isArray(latest.content?.[k]) ? latest.content[k] : [];
    const after = extra.map(cleanPair).filter((x) => htmlToText(x.en).trim() || htmlToText(x.ar).trim());
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      if (after.length) reg.content[k] = after;
      else delete reg.content[k];
      changes.push({ key: k, before, after });
    }
  }

  if (!changes.length) return { register: latest, changes, revisedTo: null };

  // Document control: an approved manual becomes the next draft revision.
  let revisedTo = null;
  const approved = !!(reg.approval?.approved?.name && reg.approval?.approved?.date);
  if (approved) {
    reg.docRevision = nextRev(reg.docRevision);
    revisedTo = reg.docRevision;
    ["prepared", "reviewed", "approved"].forEach((w) => {
      if (reg.approval?.[w]) reg.approval[w] = { ...reg.approval[w], date: "" };
    });
  }

  const date = todayIso();
  reg.amendments = [
    ...(Array.isArray(reg.amendments) ? reg.amendments : []),
    { issue: `${reg.docIssue} / ${reg.docRevision}`, section: section.id, description: why, date, by },
  ];
  reg.history = [
    { at: Date.now(), date, by, section: section.id, rev: `${reg.docIssue} / ${reg.docRevision}`, reason: why, changes },
    ...(Array.isArray(reg.history) ? reg.history : []),
  ].slice(0, HISTORY_CAP);

  return { register: reg, changes, revisedTo };
}
