// src/utils/theme.js
// The look of the app on this device. A per-browser UI preference (like
// settings_lang and ui_font_scale), so it lives in localStorage under THEME_KEY
// and survives logout (authFetch.js PRESERVE_KEYS).
//
// Five looks, each one on every page:
//   "light"   Day: the default light palette (Soft Sky). Nothing extra.
//   "dark"    Night: one filter on <html data-theme="dark">, see styles/theme-dark.css.
//   "glass"   Glass: a warm frosted look, see styles/theme-glass.css.
//   "ice"     Frosted Ice: a cool frosted look, see styles/theme-ice.css.
//   "crystal" Deep Crystal: a dark frosted look, see styles/theme-crystal.css.
//   "ios"     iPhone look: grey canvas, white rounded cards, iOS blue, see
//             styles/theme-ios.css and utils/iosSurfaces.js.
// The three glass looks paint <html data-theme="glass"> with <html data-glass-look>
// set to "warm", "ice" or "crystal", so one set of glass rules serves them all.
// Printing and the PDF exports always use the plain light page (utils/html2canvasPlain.js).

export const THEME_KEY = "ui_theme";
export const THEMES = ["light", "dark", "glass", "ice", "crystal", "ios"];

// The glass looks: the chosen theme -> the look attribute on <html>.
const GLASS_LOOKS = { glass: "warm", ice: "ice", crystal: "crystal" };
export const GLASS_LOOK_ATTR = "data-glass-look";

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
  } catch (err) { console.warn("theme.js: ignored error", err); /* no DOM */  }
}

export function setTheme(theme) {
  const t = normalizeTheme(theme);
  try { localStorage.setItem(THEME_KEY, t); } catch (err) { console.warn("theme.js: ignored error", err); /* storage blocked — still applies for this visit */  }
  applyTheme(t);
  try { window.dispatchEvent(new CustomEvent("app:theme-changed", { detail: t })); } catch (err) { console.warn("theme.js: ignored error", err); /* ignore */  }
}
