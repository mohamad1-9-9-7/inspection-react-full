// src/components/TopTools.jsx
//
// THE top bar of every signed-in page, mounted once in App.jsx (GlobalTopBar).
// Five buttons, always in the same place and the same shape:
// alerts 🔔 · entry log 🕒 · language ع/EN · text size Aa · day/night 🌙.
//
// It is sticky at the top of the page with an iOS-style glass surface that
// follows the day / night mode. Pages do not render it themselves.
//
// Note: the blur lives on the bar's ::before pseudo-element, NOT on the bar.
// A backdrop-filter / transform on the bar would make it the containing block
// of the pop-up panels' `position: fixed`, and they would open in the wrong place.
import React from "react";
import AccessibilityMenu from "./AccessibilityMenu";
import ThemeToggle from "./ThemeToggle";
import LanguageSwitcher from "./LanguageSwitcher";
import { usePageLang, usePageLangSingle, setPageLang } from "../utils/pageLang";
import AlertsBell from "./AlertsBell";
import EntryLogButton from "./EntryLogButton";

const BAR_H = 52; // px — fixed height of the global bar

const CSS = `
/* the bar: sticky at the top, fixed height, buttons at the end of the line
   (right in Arabic / RTL, left in English / LTR — follows the page direction) */
.global-top-bar {
  position: sticky; top: 0; z-index: 100;
  height: ${BAR_H}px; box-sizing: border-box;
  display: flex; align-items: center; justify-content: flex-end;
  padding: 8px 12px; isolation: isolate;
}
/* glass surface, under the buttons */
.global-top-bar::before {
  content: ""; position: absolute; inset: 0; z-index: -1;
  background: rgba(255, 255, 255, .72);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
  backdrop-filter: saturate(180%) blur(20px);
  border-bottom: 1px solid rgba(15, 23, 42, .08);
}
html[data-theme="dark"] .global-top-bar::before {
  background: rgba(28, 28, 30, .72);
  border-bottom-color: rgba(255, 255, 255, .08);
}

/* the five buttons: one row, same gap, same size, same shape */
.global-top-bar .top-tools {
  display: flex; align-items: center; gap: 8px;
  direction: inherit;
}
#root .global-top-bar .theme-toggle-btn.theme-toggle-btn,
#root .global-top-bar .lsw.lsw,
#root .global-top-bar .a11y-fab,
#root .global-top-bar .elb,
#root .global-top-bar .abl.abl {
  position: relative !important; top: auto !important; bottom: auto !important;
  left: auto !important; right: auto !important;
  width: 36px !important; height: 36px !important; min-width: 36px !important;
  border-radius: 10px !important; border: 1px solid var(--ios-hairline, #e2edf7) !important;
  background: var(--ios-fill, #f5f9fd) !important; color: var(--ios-label, #1e3a5f) !important;
  box-shadow: none !important; opacity: 1 !important; transform: none !important;
  font-size: 15px !important; line-height: 1 !important; margin: 0 !important;
  display: grid !important; place-items: center !important; padding: 0 !important;
  cursor: pointer; transition: background .15s, border-color .15s !important;
}
#root .global-top-bar .theme-toggle-btn.theme-toggle-btn:hover,
#root .global-top-bar .lsw.lsw:hover,
#root .global-top-bar .a11y-fab:hover,
#root .global-top-bar .elb:hover,
#root .global-top-bar .abl.abl:hover,
#root .global-top-bar .a11y-fab[aria-expanded="true"] { background: var(--ios-hover-strong, #e8f2fc) !important; }
#root .global-top-bar .abl.abl.on { background: rgba(255, 59, 48, .14) !important; border-color: rgba(255, 59, 48, .35) !important; }
#root .global-top-bar .lsw.lsw, #root .global-top-bar .lsw.lsw[lang] { font-size: 15px !important; font-weight: 900 !important; }
#root .global-top-bar .a11y-fab { font-size: 13px !important; font-weight: 900 !important; }

/* alerts count: a small tag on the corner, never over the bell */
#root .global-top-bar .abl-badge.abl-badge {
  top: -7px !important; right: -9px !important; left: auto !important;
  min-width: 17px !important; height: 17px !important; padding: 0 4px !important;
  font-size: 10px !important; line-height: 17px !important; box-shadow: 0 0 0 2px #fff !important;
}

/* pop-ups: just under the bar, on the end side */
#root .global-top-bar .a11y-panel,
#root .global-top-bar .abl-panel.abl-panel {
  position: fixed !important; top: ${BAR_H + 8}px !important; bottom: auto !important;
  right: 8px !important; left: auto !important;
}

@media print { .global-top-bar { display: none !important; } }
`;

/* Companies with one language per page (EXALTIS): the same button slot
   switches the language of THIS page only. Same row, same size as the others. */
function PageLangToggle() {
  const lang = usePageLang();
  const next = lang === "ar" ? "en" : "ar";
  const label = next === "ar" ? "التبديل إلى العربية" : "Switch to English";
  return (
    <button type="button" className="lsw lsw" lang={next} title={label} aria-label={label} onClick={() => setPageLang(next)}>
      {next === "ar" ? "ع" : "EN"}
    </button>
  );
}

export default function GlobalTopBar() {
  const pageLangSingle = usePageLangSingle();
  return (
    <div className="global-top-bar" role="toolbar" aria-label="Page tools">
      <style>{CSS}</style>
      <div className="top-tools">
        <AlertsBell />
        <EntryLogButton />
        {pageLangSingle ? <PageLangToggle /> : <LanguageSwitcher />}
        <AccessibilityMenu />
        <ThemeToggle />
      </div>
    </div>
  );
}
