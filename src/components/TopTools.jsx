// src/components/TopTools.jsx
//
// One small row at the TOP-RIGHT of every page for the global buttons:
// alerts 🔔 · language ع/EN · text size Aa · day/night 🌙.
//
// They used to be four round buttons stacked at the bottom-left, which sat
// right on top of the side menus (POS sidebars, QCS hub…). The components
// themselves are unchanged — this wrapper only re-places them: the buttons
// lose their own fixed position and line up here, and their pop-up panels
// open just below the row.
//
// Note: the bar must NOT get a transform / filter / backdrop-filter — that
// would make it the containing block of the panels' `position: fixed`.
import React from "react";
import ThemeToggle from "./ThemeToggle";
import AccessibilityMenu from "./AccessibilityMenu";
import LanguageSwitcher from "./LanguageSwitcher";
import AlertsBell from "./AlertsBell";

const CSS = `
.top-tools {
  position: fixed; top: 6px; right: 8px; z-index: 9990;
  display: flex; align-items: center; gap: 4px;
  padding: 3px 4px; border-radius: 999px;
  background: rgba(255,255,255,.72); border: 1px solid rgba(15,23,42,.08);
  box-shadow: 0 2px 8px rgba(15,23,42,.08);
  opacity: .55; transition: opacity .15s;
  direction: ltr;
}
.top-tools:hover, .top-tools:focus-within { opacity: 1; }
html[data-theme="dark"] .top-tools { background: rgba(15,23,42,.72); border-color: rgba(255,255,255,.12); }

/* buttons: in the row, smaller, no own position */
#root .top-tools .theme-toggle-btn.theme-toggle-btn,
#root .top-tools .lsw.lsw,
#root .top-tools .a11y-fab,
#root .top-tools .abl.abl {
  position: relative !important; top: auto !important; bottom: auto !important;
  left: auto !important; right: auto !important;
  width: 28px !important; height: 28px !important; min-width: 28px !important;
  box-shadow: none !important; opacity: 1 !important;
  font-size: 13px !important; margin: 0 !important;
}

/* pop-ups: just under the row, on the right */
#root .top-tools .a11y-panel,
#root .top-tools .abl-panel.abl-panel {
  position: fixed !important; top: 44px !important; bottom: auto !important;
  right: 8px !important; left: auto !important;
}

@media print { .top-tools { display: none !important; } }
`;

export default function TopTools() {
  return (
    <div className="top-tools" role="toolbar" aria-label="Page tools">
      <style>{CSS}</style>
      <AlertsBell />
      <LanguageSwitcher />
      <AccessibilityMenu />
      <ThemeToggle />
    </div>
  );
}
