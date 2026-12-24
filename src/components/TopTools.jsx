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
import ThemeScope from "./ThemeScope";
import AccessibilityMenu from "./AccessibilityMenu";
import LanguageSwitcher from "./LanguageSwitcher";
import { usePageLang, usePageLangSingle, setPageLang } from "../utils/pageLang";
import AlertsBell from "./AlertsBell";
import EntryLogButton from "./EntryLogButton";

const CSS = `
/* ONE look on every page (same as the "Today" card on /monitor):
   a white card, and inside it identical soft square buttons. */
.top-tools {
  position: fixed; top: 8px; right: 10px; z-index: 9990;
  display: flex; align-items: center; gap: 6px;
  padding: 6px; border-radius: 14px;
  background: #fff; border: 1px solid #d6e6f5;
  box-shadow: 0 4px 14px rgba(14,116,144,.09);
  direction: ltr;
}
html[data-theme="dark"] .top-tools { background: #0f172a; border-color: rgba(255,255,255,.14); }

/* buttons: in the row, all the same size, shape and colours */
#root .top-tools .theme-toggle-btn.theme-toggle-btn,
#root .top-tools .lsw.lsw,
#root .top-tools .a11y-fab,
#root .top-tools .elb,
#root .top-tools .abl.abl {
  position: relative !important; top: auto !important; bottom: auto !important;
  left: auto !important; right: auto !important;
  width: 34px !important; height: 34px !important; min-width: 34px !important;
  border-radius: 10px !important; border: 1px solid #e2edf7 !important;
  background: #f5f9fd !important; color: #1e3a5f !important;
  box-shadow: none !important; opacity: 1 !important; transform: none !important;
  font-size: 15px !important; line-height: 1 !important; margin: 0 !important;
  display: grid !important; place-items: center !important; padding: 0 !important;
  cursor: pointer; transition: background .15s, border-color .15s !important;
}
#root .top-tools .theme-toggle-btn.theme-toggle-btn:hover,
#root .top-tools .lsw.lsw:hover,
#root .top-tools .a11y-fab:hover,
#root .top-tools .elb:hover,
#root .top-tools .abl.abl:hover,
#root .top-tools .a11y-fab[aria-expanded="true"] { background: #e8f2fc !important; border-color: #bcd6ef !important; }
#root .top-tools .abl.abl.on { background: #fff1f2 !important; border-color: #fecaca !important; }
html[data-theme="dark"] #root .top-tools .theme-toggle-btn.theme-toggle-btn,
html[data-theme="dark"] #root .top-tools .lsw.lsw,
html[data-theme="dark"] #root .top-tools .a11y-fab,
html[data-theme="dark"] #root .top-tools .elb,
html[data-theme="dark"] #root .top-tools .abl.abl { background: rgba(255,255,255,.06) !important; border-color: rgba(255,255,255,.14) !important; color: #e2e8f0 !important; }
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
  box-shadow: none; flex-shrink: 0;
}
#root .top-tools.docked .a11y-panel,
#root .top-tools.docked .abl-panel.abl-panel { top: var(--tt-panel-top, 52px) !important; }
.top-tools-dock { display: contents; }

@media print { .top-tools { display: none !important; } }
`;

/* Companies with one language per page (EXALTIS): the same round button slot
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
  const pageLangSingle = usePageLangSingle();
  const row = (
    <div className={`top-tools${dock ? " docked" : ""}`} role="toolbar" aria-label="Page tools">
      <style>{CSS}</style>
      <AlertsBell />
      <EntryLogButton />
      {pageLangSingle ? <PageLangToggle /> : <LanguageSwitcher />}
      <AccessibilityMenu />
      <ThemeToggle />
      <ThemeScope />
    </div>
  );
  return dock ? createPortal(row, dock) : row;
}
