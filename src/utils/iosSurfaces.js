// src/utils/iosSurfaces.js
// The iOS look (utils/theme.js) on every page. Most pages paint their colours
// inline, so a stylesheet alone cannot reach them. This pass walks the live DOM
// and marks each element whose background is a grey or white surface, or a solid
// accent, with the iOS colour for it (data-ios, --ios-bg). styles/theme-ios.css
// paints the marks, under html[data-theme="ios"] only.
//
// What it changes:
//   "p"  a page wrapper (covers the page): the grey system canvas
//   "c"  a card, row, panel or control that is light and neutral: white
//   "f"  a light grey fill inside a white card: the secondary grey
//   "a"  a solid app blue (the sky and royal blues the buttons use): iOS blue
//
// What it leaves alone on purpose: coloured tints (red, green, amber, sky) because
// they carry status, dark and mid-tone backgrounds, translucent colours, pictures
// and gradients with a dark stop. Text colours are not touched.
//
// Printing and the html2canvas copies (utils/html2canvasPlain.js) carry a light
// data-theme, so the rules never reach them.

import { fillOf, luminance, over } from "./glassSurfaces";

export const IOS_ATTR = "data-ios";
const BG_VAR = "--ios-bg";

const XHTML_NS = "http://www.w3.org/1999/xhtml";
const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "IMG", "PICTURE",
  "VIDEO", "AUDIO", "CANVAS", "IFRAME", "OBJECT",
]);

// iOS system colours.
export const IOS = {
  canvas: { r: 242, g: 242, b: 247, a: 1 }, // systemGroupedBackground #f2f2f7
  card: { r: 255, g: 255, b: 255, a: 1 }, // secondarySystemGroupedBackground
  fill: { r: 242, g: 242, b: 247, a: 1 }, // systemGray6, inside a white card
  accent: { r: 0, g: 122, b: 255, a: 1 }, // systemBlue #007aff
};

// The solid blues the app paints on buttons and bars. Matched exactly, so a tint
// of them (a pale sky panel) is not moved.
const ACCENT_SOURCES = ["#0ea5e9", "#0284c7", "#2563eb", "#1d4ed8"];

// A neutral colour (a grey, slate or white) has its channels close together and is
// light. Tints such as sky-50 or red-50 are wider, so they keep their colour.
const NEUTRAL_SPREAD = 14;
const NEUTRAL_MIN_CHANNEL = 200;
// A background at least this light, under a surface, means the surface sits on white.
const WHITE_LUMINANCE = 0.95;
// Pure white (every channel at least this) is a card already.
const WHITE_MIN_CHANNEL = 250;
// A page wrapper is a surface at most this deep, covering most of the view.
const PAGE_MAX_DEPTH = 6;
const PAGE_MIN_WIDTH = 0.6;
const PAGE_MIN_HEIGHT = 0.5;
// A colour with less alpha than this is see-through: it shows what is behind it.
const OPAQUE_ALPHA = 0.9;

export function hexToRgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
}

const ACCENT_RGB = ACCENT_SOURCES.map(hexToRgb);

function sameRgb(a, b) {
  return Math.round(a.r) === b.r && Math.round(a.g) === b.g && Math.round(a.b) === b.b;
}

export function isAccent(c) {
  return ACCENT_RGB.some((a) => sameRgb(c, a));
}

export function isNeutralLight(c) {
  const hi = Math.max(c.r, c.g, c.b);
  const lo = Math.min(c.r, c.g, c.b);
  return hi - lo <= NEUTRAL_SPREAD && lo >= NEUTRAL_MIN_CHANNEL;
}

export function isWhite(c) {
  return Math.min(c.r, c.g, c.b) >= WHITE_MIN_CHANNEL;
}

// What to paint one element's background with, or null to leave it alone.
//   color     the element's own colour ({r,g,b,a}), or null when unreadable
//   picture   true when it has a picture or a gradient we cannot read
//   position  computed position
//   rect      its box, for the page-wrapper test (null when not measured)
//   below     the opaque colour behind it, after the passes above it
export function classifyIos({ color, picture, position, rect, depth, vw, vh, below }) {
  if (!color || picture || color.a < OPAQUE_ALPHA) return null;
  if (isAccent(color)) return { kind: "a", color: IOS.accent };
  if (!isNeutralLight(color)) return null;
  if (position === "fixed" || position === "sticky" || position === "absolute") {
    return { kind: "c", color: IOS.card };
  }
  if (rect && depth <= PAGE_MAX_DEPTH && rect.width >= PAGE_MIN_WIDTH * vw && rect.height >= PAGE_MIN_HEIGHT * vh) {
    return { kind: "p", color: IOS.canvas };
  }
  if (below && luminance(below) >= WHITE_LUMINANCE && !isWhite(color)) {
    return { kind: "f", color: IOS.fill };
  }
  return { kind: "c", color: IOS.card };
}

function cssOf({ r, g, b }) {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function isIosOn() {
  return document.documentElement.getAttribute("data-theme") === "ios";
}

function clearMark(el) {
  if (!el.hasAttribute(IOS_ATTR)) return;
  el.removeAttribute(IOS_ATTR);
  el.style.removeProperty(BG_VAR);
}

function clearAll() {
  document.querySelectorAll(`[${IOS_ATTR}]`).forEach(clearMark);
}

// Number of elements between `el` and <body> (body itself is 0).
function depthOf(el) {
  let depth = 0;
  for (let p = el; p && p !== document.body; p = p.parentElement) depth += 1;
  return depth;
}

// The colour behind `el`: the canvas under the (already painted) backgrounds of its
// ancestors. Ancestors with a picture are skipped.
function belowOf(el) {
  const chain = [];
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    chain.push(p);
  }
  let bg = IOS.canvas;
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    const { color, picture } = fillOf(getComputedStyle(chain[i]));
    if (color && !picture) bg = over(color, bg);
  }
  return bg;
}

function paint(el, below, vw, vh, depth) {
  if (el.namespaceURI !== XHTML_NS || SKIP_TAGS.has(el.tagName)) return;
  clearMark(el);
  const cs = getComputedStyle(el);
  if (cs.display === "none") return;

  let next = below;
  if (el !== document.body) {
    const { color, picture } = fillOf(cs);
    const rect = color && !picture && depth <= PAGE_MAX_DEPTH ? el.getBoundingClientRect() : null;
    const hit = classifyIos({ color, picture, position: cs.position, rect, depth, vw, vh, below });
    if (hit) {
      el.setAttribute(IOS_ATTR, hit.kind);
      el.style.setProperty(BG_VAR, cssOf(hit.color));
      next = hit.color;
    } else if (color) {
      next = over(color, below);
    }
  }
  for (const child of el.children) paint(child, next, vw, vh, depth + 1);
}

let observer = null;
let started = false;

// Marks everything under `el`. Does nothing outside the iOS look. The marks under
// `el` are cleared first, so the colours read are the page's own.
export function paintIosTree(el) {
  if (!el || !isIosOn() || !el.isConnected) return;
  for (const n of el.querySelectorAll(`[${IOS_ATTR}]`)) clearMark(n);
  paint(el, belowOf(el), window.innerWidth, window.innerHeight, depthOf(el));
  // Our own style writes must not feed back into the observer.
  observer?.takeRecords();
}

function repaintAll() {
  clearAll();
  if (!isIosOn()) return;
  paint(document.body, IOS.canvas, window.innerWidth, window.innerHeight, 0);
  observer?.takeRecords();
}

function hasAncestorIn(el, set) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (set.has(p)) return true;
  }
  return false;
}

// Start once, after the app has mounted: marks the page now, keeps it marked as
// React changes the DOM, and repaints when the look changes or the window resizes.
export function startIosSurfaces() {
  if (started || typeof MutationObserver === "undefined" || !document.body) return;
  started = true;
  observer = new MutationObserver((records) => {
    if (isIosOn()) {
      const roots = new Set();
      for (const r of records) {
        if (r.type === "childList") {
          r.addedNodes.forEach((n) => {
            if (n.nodeType === 1) roots.add(n);
          });
        } else if (r.target.nodeType === 1) {
          roots.add(r.target);
        }
      }
      for (const el of roots) {
        if (el.isConnected && !hasAncestorIn(el, roots)) paintIosTree(el);
      }
    }
    observer.takeRecords();
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true });

  let resizeTimer = 0;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(repaintAll, 200);
  };
  window.addEventListener("resize", onResize);
  window.addEventListener("app:theme-changed", repaintAll);
  repaintAll();
}
