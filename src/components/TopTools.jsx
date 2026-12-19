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
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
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
/* auto-hosted: pinned to the right end of the page's own top banner, which
   gets matching right padding so nothing of its own sits under the row */
.top-tools-auto { position: absolute; right: 10px; z-index: 5; direction: ltr; }
@media print { .top-tools-auto { display: none !important; } }

@media print { .top-tools { display: none !important; } }
`;

const DOCK_ID = "top-tools-dock";

/* A page with its own header puts <TopToolsDock /> where the buttons should
   sit; the row then lives there instead of floating over the content. */
export function TopToolsDock() {
  return <div id={DOCK_ID} className="top-tools-dock" />;
}

/* ---------- automatic hosting in the page's own top banner ----------
   Pages without a <TopToolsDock /> still have a banner of their own (a
   <header>, a "…-header" / "…-topbar" / "…-hero" block). The row is pinned
   to its right end and the banner gets extra right padding, so the buttons
   become part of it instead of floating over its content. */
const BANNER_SEL = [
  "header", "[role='banner']",
  "[class*='header' i]", "[class*='topbar' i]", "[class*='top-bar' i]",
  "[class*='hero' i]", "[class*='banner' i]", "[class*='masthead' i]",
].join(",");

// An element with one of these makes `position: fixed` children relative to
// it — the pop-up panels would land in the wrong place, so skip such hosts.
function makesFixedContainer(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if ((cs.transform && cs.transform !== "none") || (cs.filter && cs.filter !== "none")
      || (cs.backdropFilter && cs.backdropFilter !== "none")
      || (cs.webkitBackdropFilter && cs.webkitBackdropFilter !== "none")
      || (cs.perspective && cs.perspective !== "none")
      || /paint|layout|strict|content/.test(cs.contain || "")) return true;
  }
  return false;
}

function findBanner() {
  const root = document.getElementById("root");
  if (!root) return null;
  const vw = window.innerWidth;
  for (const el of root.querySelectorAll(BANNER_SEL)) {
    if (el.closest(".top-tools, .top-tools-auto, [role='dialog'], .no-tools-host")) continue;
    if (el.tagName === "TABLE" || el.tagName === "THEAD" || el.tagName === "TR" || el.tagName === "TH") continue;
    const r = el.getBoundingClientRect();
    if (r.width < vw * 0.45 || r.height < 34 || r.height > 280) continue;
    if (r.top < -4 || r.top > 170 || r.right < vw - 120) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.display === "contents") continue;
    if (makesFixedContainer(el)) continue;
    return el;
  }
  return null;
}

function releaseHost(h) {
  if (!h) return;
  const { el, box, pos, pad } = h;
  if (box.parentNode) box.parentNode.removeChild(box);
  el.style.position = pos;
  el.style.paddingRight = pad;
}

function claimHost(el) {
  const box = document.createElement("div");
  box.className = "top-tools-auto";
  const h = { el, box, pos: el.style.position, pad: el.style.paddingRight, basePad: 0 };
  if (getComputedStyle(el).position === "static") el.style.position = "relative";
  h.basePad = parseFloat(getComputedStyle(el).paddingRight) || 0;
  el.appendChild(box);
  return h;
}

function useDock() {
  const [dock, setDock] = useState(() => document.getElementById(DOCK_ID));
  const { pathname } = useLocation();
  const hostRef = useRef(null);
  const pathRef = useRef(pathname);
  const resyncRef = useRef(() => {});

  useEffect(() => {
    let raf = 0;
    const sync = () => {
      raf = 0;
      const explicit = document.getElementById(DOCK_ID);
      let target = explicit;
      if (explicit) {
        if (hostRef.current) { releaseHost(hostRef.current); hostRef.current = null; }
      } else {
        const h = hostRef.current;
        const stale = !h || !h.el.isConnected || !h.box.isConnected || h.path !== pathRef.current;
        if (stale) {
          const el = findBanner();
          if (!h || el !== h.el || !h.box.isConnected) {
            releaseHost(h);
            hostRef.current = el ? Object.assign(claimHost(el), { path: pathRef.current }) : null;
          } else {
            h.path = pathRef.current;
          }
        }
        target = hostRef.current ? hostRef.current.box : null;
      }
      setDock((cur) => (cur === target ? cur : target));

      const row = target && target.querySelector(".top-tools");
      const h = hostRef.current;
      if (h && row && !explicit) {
        // room for the row inside the banner, row centred on short banners
        const want = `${Math.round(h.basePad + row.offsetWidth + 16)}px`;
        if (h.el.style.paddingRight !== want) h.el.style.paddingRight = want;
        const bh = h.el.clientHeight;
        const top = bh > 96 ? 12 : Math.max(0, Math.round((bh - row.offsetHeight) / 2));
        if (h.box.style.top !== `${top}px`) h.box.style.top = `${top}px`;
      }
      // pop-up panels open just under the row, wherever it is
      if (row) {
        const top = Math.max(8, Math.round(row.getBoundingClientRect().bottom + 8));
        document.documentElement.style.setProperty("--tt-panel-top", `${top}px`);
      }
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(sync); };
    resyncRef.current = schedule;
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
      releaseHost(hostRef.current);
      hostRef.current = null;
    };
  }, []);

  // a new page: look for its banner again
  useEffect(() => {
    pathRef.current = pathname;
    resyncRef.current();
  }, [pathname]);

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
