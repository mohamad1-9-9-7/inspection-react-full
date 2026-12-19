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
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import ThemeToggle from "./ThemeToggle";
import AccessibilityMenu from "./AccessibilityMenu";
import LanguageSwitcher from "./LanguageSwitcher";
import AlertsBell from "./AlertsBell";
import EntryLogButton from "./EntryLogButton";

const CSS = `
.top-tools {
  position: fixed; top: 6px; right: 8px; z-index: 9990;
  display: flex; align-items: center; gap: 8px;
  padding: 4px 8px; border-radius: 999px;
  background: rgba(255,255,255,.72); border: 1px solid rgba(15,23,42,.08);
  box-shadow: 0 2px 8px rgba(15,23,42,.08);
  opacity: .9; transition: opacity .15s;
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
  width: 32px !important; height: 32px !important; min-width: 32px !important;
  box-shadow: none !important; opacity: 1 !important; transform: none !important;
  font-size: 15px !important; line-height: 1 !important; margin: 0 !important;
  display: grid !important; place-items: center !important; padding: 0 !important;
}
#root .top-tools .lsw.lsw, #root .top-tools .lsw.lsw[lang] { font-size: 15px !important; font-weight: 900 !important; }
#root .top-tools .a11y-fab { font-size: 13px !important; font-weight: 900 !important; }
#root .top-tools .theme-toggle-btn.theme-toggle-btn { font-size: 14px !important; }

/* alerts count: a small tag on the corner, never over the bell */
#root .top-tools .abl-badge.abl-badge {
  top: -7px !important; right: -9px !important; left: auto !important;
  min-width: 17px !important; height: 17px !important; padding: 0 4px !important;
  font-size: 10px !important; line-height: 17px !important; box-shadow: 0 0 0 2px #fff !important;
}

/* pop-ups: just under the row, on the right */
#root .top-tools .a11y-panel,
#root .top-tools .abl-panel.abl-panel {
  position: fixed !important; top: 52px !important; bottom: auto !important;
  right: 8px !important; left: auto !important;
}

/* docked: inside a page's own header (dashboard, report hubs) instead of
   floating over the content */
.top-tools.docked {
  position: static; top: auto; right: auto; z-index: auto;
  opacity: 1; box-shadow: none; flex-shrink: 0;
}
#root .top-tools.docked .a11y-panel,
#root .top-tools.docked .abl-panel.abl-panel { top: var(--tt-panel-top, 52px) !important; }
.top-tools-dock { display: contents; }

@media print { .top-tools { display: none !important; } }
`;

const DOCK_ID = "top-tools-dock";

/* A page with its own header puts <TopToolsDock /> where the buttons should
   sit; the row then lives there instead of floating over the content. */
export function TopToolsDock() {
  return <div id={DOCK_ID} className="top-tools-dock" />;
}

function useDock() {
  const [dock, setDock] = useState(() => document.getElementById(DOCK_ID));
  useEffect(() => {
    let raf = 0;
    const sync = () => {
      raf = 0;
      const el = document.getElementById(DOCK_ID);
      setDock((cur) => (cur === el ? cur : el));
      // pop-up panels open just under the docked row, wherever it is
      if (el) {
        const row = el.querySelector(".top-tools");
        if (row) {
          const top = Math.max(8, Math.round(row.getBoundingClientRect().bottom + 8));
          document.documentElement.style.setProperty("--tt-panel-top", `${top}px`);
        }
      }
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(sync); };
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    sync();
    return () => {
      mo.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return dock;
}

export default function TopTools() {
  const dock = useDock();
  const row = (
    <div className={`top-tools${dock ? " docked" : ""}`} role="toolbar" aria-label="Page tools">
      <style>{CSS}</style>
      <AlertsBell />
      <EntryLogButton />
      <LanguageSwitcher />
      <AccessibilityMenu />
      <ThemeToggle />
    </div>
  );
  return dock ? createPortal(row, dock) : row;
}
