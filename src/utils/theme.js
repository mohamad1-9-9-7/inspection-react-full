// src/utils/theme.js
// The look of the app on this device. A per-browser UI preference (like
// settings_lang and ui_font_scale), so it lives in localStorage under THEME_KEY
// and survives logout (authFetch.js PRESERVE_KEYS).
//
// Five looks:
//   "light"   Day: the default light palette (Soft Sky). Nothing extra.
//   "dark"    Night: one filter on <html data-theme="dark">, see styles/theme-dark.css.
//   "glass"   Glass: a warm frosted look, see styles/theme-glass.css.
//   "ice"     Frosted Ice: a cool frosted look, see styles/theme-ice.css.
//   "crystal" Deep Crystal: a dark frosted look, see styles/theme-crystal.css.
// The three glass looks paint <html data-theme="glass"> with <html data-glass-look>
// set to "warm", "ice" or "crystal", so one set of glass rules serves them all.
// They show only on the pages in GLASS_PAGES, while <html data-glass-page> is set
// (components/ThemeScope.jsx).

export const THEME_KEY = "ui_theme";
export const THEMES = ["light", "dark", "glass", "ice", "crystal"];

// The glass looks: the chosen theme -> the look attribute on <html>.
const GLASS_LOOKS = { glass: "warm", ice: "ice", crystal: "crystal" };
export const GLASS_LOOK_ATTR = "data-glass-look";

// Pages that show the glass look. For now the home page, so it can be previewed.
// Add a route here to widen it.
export const GLASS_PAGES = ["/named-dashboard"];
export const GLASS_PAGE_ATTR = "data-glass-page";

export function normalizeTheme(value) {
  return THEMES.includes(value) ? value : "light";
}

export function isGlassTheme(theme) {
  return Object.prototype.hasOwnProperty.call(GLASS_LOOKS, theme);
}

export function getTheme() {
  try {
    return normalizeTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return "light";
  }
}

export function applyTheme(theme = getTheme()) {
  try {
    const t = normalizeTheme(theme);
    const el = document.documentElement;
    if (isGlassTheme(t)) {
      el.setAttribute("data-theme", "glass");
      el.setAttribute(GLASS_LOOK_ATTR, GLASS_LOOKS[t]);
    } else {
      el.setAttribute("data-theme", t);
      el.removeAttribute(GLASS_LOOK_ATTR);
    }
  } catch { /* no DOM */ }
}

export function setTheme(theme) {
  const t = normalizeTheme(theme);
  try { localStorage.setItem(THEME_KEY, t); } catch { /* storage blocked — still applies for this visit */ }
  applyTheme(t);
  try { window.dispatchEvent(new CustomEvent("app:theme-changed", { detail: t })); } catch { /* ignore */ }
}

export function isGlassPage(pathname) {
  return GLASS_PAGES.includes(pathname);
}

export function applyGlassPage(on) {
  try {
    const el = document.documentElement;
    if (on) el.setAttribute(GLASS_PAGE_ATTR, "");
    else el.removeAttribute(GLASS_PAGE_ATTR);
  } catch { /* no DOM */ }
}
