// src/utils/pageLang.js
// One language per PAGE, with a switch on that page. Used by companies that
// show Arabic and English as separate screens (EXALTIS): English alone or
// Arabic alone, never both side by side.
//
// Each page remembers its own choice (localStorage, keyed by the page's
// path + query). A page that was never switched opens in English.
//
// The store holds the language of the page on screen. The company shell calls
// loadPageLang(pageKey) when the route changes; every bilingual label reads the
// store through usePageLang() / getPageLang(), so a switch re-renders them.

import { useSyncExternalStore } from "react";

const STORAGE_PREFIX = "page_lang:";
const DEFAULT_LANG = "en";

let state = { key: "", lang: DEFAULT_LANG, single: false };
const listeners = new Set();

function emit() {
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function readStored(key) {
  try {
    const v = localStorage.getItem(STORAGE_PREFIX + key);
    return v === "ar" || v === "en" ? v : null;
  } catch {
    return null;
  }
}

function writeStored(key, lang) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, lang);
  } catch (err) { console.warn("pageLang.js: ignored error", err);
    /* storage blocked: the switch lasts for this page view only */
   }
}

/** Language of the page on screen: "en" or "ar". */
export function getPageLang() {
  return state.lang;
}

/** Whether the company shell shows one language per page (true) or both (false). */
export function isSingleLanguage() {
  return state.single;
}

/** Sets the page on screen to its own saved language (English if never switched). */
export function loadPageLang(key) {
  const lang = readStored(key) || DEFAULT_LANG;
  if (key === state.key && lang === state.lang) return;
  state = { ...state, key, lang };
  emit();
}

/** Marks whether the company uses one language per page. */
export function setSingleLanguage(single) {
  const next = !!single;
  if (next === state.single) return;
  state = { ...state, single: next };
  emit();
}

/** Switches the page on screen and remembers the choice for that page. */
export function setPageLang(next) {
  const lang = next === "ar" || next === "AR" ? "ar" : "en";
  if (lang === state.lang) return;
  state = { ...state, lang };
  if (state.key) writeStored(state.key, lang);
  emit();
}

/** React hook: the language of the page on screen; re-renders on a switch. */
export function usePageLang() {
  return useSyncExternalStore(subscribe, getPageLang, getPageLang);
}

/** React hook: whether the company runs one language per page. */
export function usePageLangSingle() {
  return useSyncExternalStore(subscribe, isSingleLanguage, isSingleLanguage);
}
