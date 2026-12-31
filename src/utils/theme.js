// src/utils/theme.js
// The look of the app: iOS, in two modes, light and dark.
//
// The mode is one attribute on <html>: data-theme="light" or data-theme="dark".
// styles/theme-ios.css holds the tokens of both modes, and utils/iosSurfaces.js
// paints the pages' own colours for the mode.
//
// The mode is saved in this browser (THEME_KEY, kept across sign-out by
// authFetch.js). With no saved choice, the mode follows the device's setting.

export const THEME_KEY = "ui_theme";
export const MODES = ["light", "dark"];

export function normalizeMode(value) {
  return MODES.includes(value) ? value : null;
}

// The device's own choice: dark when the system is in dark mode.
export function systemMode() {
  try {
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    return query && query.matches ? "dark" : "light";
  } catch (err) {
    console.warn("theme.js: ignored error", err);
    return "light";
  }
}

export function getTheme() {
  try {
    const saved = normalizeMode(localStorage.getItem(THEME_KEY));
    if (saved) return saved;
  } catch (err) {
    console.warn("theme.js: ignored error", err);
  }
  return systemMode();
}

export function applyTheme(mode = getTheme()) {
  try {
    const m = normalizeMode(mode) || systemMode();
    document.documentElement.setAttribute("data-theme", m);
  } catch (err) {
    console.warn("theme.js: ignored error", err); /* no DOM */
  }
}

export function setTheme(mode) {
  const m = normalizeMode(mode) || "light";
  try {
    localStorage.setItem(THEME_KEY, m);
  } catch (err) {
    console.warn("theme.js: ignored error", err); /* storage blocked: still applies for this visit */
  }
  applyTheme(m);
  try {
    window.dispatchEvent(new CustomEvent("app:theme-changed", { detail: m }));
  } catch (err) {
    console.warn("theme.js: ignored error", err);
  }
}
