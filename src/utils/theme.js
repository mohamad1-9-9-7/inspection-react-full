// src/utils/theme.js
// The look of the app: iOS, on every page, by default. It is the only look now:
// the earlier day, night, glass, frosted ice and deep crystal looks are removed.
//
// The look is one attribute on <html>: data-theme="ios". The styles
// (styles/theme-ios.css) and the surface pass (utils/iosSurfaces.js) work under it.
// The PDF / PNG exports are captured from the screen, so they carry it too
// (utils/html2canvasPlain.js). Printing keeps the plain page (the rules are screen-only).

export const THEME = "ios";

export function applyTheme() {
  try {
    document.documentElement.setAttribute("data-theme", THEME);
  } catch (err) { console.warn("theme.js: ignored error", err); /* no DOM */ }
}
