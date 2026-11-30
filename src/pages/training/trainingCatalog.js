// src/pages/training/trainingCatalog.js
// 📚 The ONE place training pages get their trainings from.
//
// Source of truth = the server:
//   training_config     { modules, hidden, meta, seededAt }
//   training_questions  { module, questions[] }   (newest non-empty per module)
//   training_reference  { module, content, … }    (newest with content per module)
//
// `seededAt` is set by Training Admin's "convert built-in trainings to data".
// Before it, the seed in trainingSeed.js / QUIZ_BANK / MODULE_DETAILS_BI fills
// any gap so nothing breaks; after it, the seed is never read here — a
// training has exactly the questions and content saved for it.
import {
  REPORTS_URL, QUIZ_BANK, fetchJson, normalizeToArray,
  registerTrainingConfig, resolveModuleList,
} from "./TrainingSessionsList.helpers";
import { MODULE_DETAILS_BI } from "./TrainingReferenceModal";
import { SEED_MODULES, SEED_QUESTION_BANK } from "./trainingSeed";

/* ===================== Seed (only before conversion) ===================== */
/** Built-in questions for a module, flat bilingual shape. */
export function seedQuestions(mod) {
  const quiz = QUIZ_BANK[mod];
  if (Array.isArray(quiz) && quiz.length) {
    return quiz.map((q) => ({
      q_en: q.q_en || "", q_ar: q.q_ar || "",
      options_en: [...(q.options_en || [])], options_ar: [...(q.options_ar || [])],
      correct: typeof q.correct === "number" ? q.correct : 0,
      difficulty: q.difficulty || "Medium",
    }));
  }
  const pack = SEED_QUESTION_BANK[mod];
  if (!pack) return [];
  const en = pack.en || [], ar = pack.ar || [];
  return Array.from({ length: Math.max(en.length, ar.length) }, (_, i) => {
    const e = en[i] || {}, a = ar[i] || {};
    return {
      q_en: e.q || "", q_ar: a.q || "",
      options_en: [...(e.options || [])], options_ar: [...(a.options || [])],
      correct: typeof e.correct === "number" ? e.correct : (typeof a.correct === "number" ? a.correct : 0),
      difficulty: "Medium",
    };
  });
}
export function seedContent(mod) {
  return MODULE_DETAILS_BI[mod] || "";
}
export { SEED_MODULES };

/* ===================== Registry ===================== */
let CAT = { loaded: false, converted: false, config: {}, modules: [...SEED_MODULES], bank: {}, content: {}, links: {} };

const norm = (s) => String(s || "").trim().toLowerCase();
function lookup(map, mod) {
  if (!mod) return undefined;
  if (map[mod] !== undefined) return map[mod];
  const k = Object.keys(map).find((x) => norm(x) === norm(mod));
  return k === undefined ? undefined : map[k];
}

export function isCatalogConverted() { return CAT.converted; }
export function isCatalogLoaded() { return CAT.loaded; }

/** Visible trainings, in the admin's order. */
export function catalogModules() { return CAT.modules; }

/** Questions a training runs on (server; seed only before conversion). */
export function catalogQuestions(mod) {
  const saved = lookup(CAT.bank, mod);
  if (Array.isArray(saved) && saved.length) return saved;
  return CAT.converted ? [] : seedQuestions(mod);
}

/** Training content text (server; seed only before conversion). */
export function catalogContent(mod) {
  const saved = lookup(CAT.content, mod);
  if (saved) return saved;
  return CAT.converted ? "" : seedContent(mod);
}

/** Links & files the admin attached to a training: [{ title, url, refType }]. */
export function catalogLinks(mod) {
  return lookup(CAT.links, mod) || [];
}

/** { [module]: questions[] } for every visible training — the shape the
    session pages already pass around as their "live bank". */
export function catalogBankMap() {
  const out = {};
  for (const m of CAT.modules) {
    const qs = catalogQuestions(m);
    if (qs.length) out[m] = qs;
  }
  // Keep banks of hidden/renamed keys too, so old sessions still find theirs.
  for (const [m, qs] of Object.entries(CAT.bank)) if (!out[m] && qs.length) out[m] = qs;
  return out;
}

/** Module list for a config payload (used by Training Admin before saving). */
export function moduleListFor(config) {
  const converted = Boolean(config?.seededAt);
  return resolveModuleList(config, converted ? [] : SEED_MODULES);
}

/** Build the registry from the three record lists (rows newest-first). */
export function setCatalogFromRecords(cfgRows, qRows, refRows) {
  const config = normalizeToArray(cfgRows)[0]?.payload || {};
  registerTrainingConfig(config);
  const bank = {};
  for (const r of normalizeToArray(qRows)) {
    const mod = String(r?.payload?.module || "").trim();
    const qs = r?.payload?.questions;
    if (mod && Array.isArray(qs) && qs.length && !bank[mod]) bank[mod] = qs;
  }
  const content = {};
  for (const r of normalizeToArray(refRows)) {
    const mod = String(r?.payload?.module || "").trim();
    const c = String(r?.payload?.content || "").trim();
    if (mod && c && !content[mod]) content[mod] = r.payload.content;
  }
  const links = {};
  for (const r of normalizeToArray(refRows)) {
    const p = r?.payload || {};
    const mod = String(p.module || "").trim();
    const url = String(p.url || "").trim();
    if (!mod || !url || p.isMain) continue;
    if (!links[mod]) links[mod] = [];
    links[mod].push({ title: String(p.title || url), url, refType: p.refType || "Link" });
  }
  CAT = { loaded: true, converted: Boolean(config.seededAt), config, modules: moduleListFor(config), bank, content, links };
  return CAT;
}

/* ===================== Loader ===================== */
// One fetch shared by every page opened within a short window.
let inflight = null;
let fetchedAt = 0;
const TTL_MS = 30 * 1000;

export async function loadTrainingCatalog({ force = false } = {}) {
  if (!force && inflight && Date.now() - fetchedAt < TTL_MS) return inflight;
  fetchedAt = Date.now();
  inflight = Promise.all([
    fetchJson(`${REPORTS_URL}?type=training_config`),
    fetchJson(`${REPORTS_URL}?type=training_questions`),
    fetchJson(`${REPORTS_URL}?type=training_reference`),
  ]).then(([c, q, r]) => setCatalogFromRecords(c, q, r))
    .catch((e) => { inflight = null; throw e; });
  return inflight;
}

/** Forget the cached fetch (Training Admin calls it after a save). */
export function invalidateTrainingCatalog() { inflight = null; fetchedAt = 0; }
