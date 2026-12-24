// src/utils/glassSurfaces.js
// The glass looks (utils/theme.js) on every page, not only on the pages written
// for them. A page's own styles often paint a light background (its wrapper,
// cards, table rows), which hides the glass backdrop. Deep Crystal turns the page
// dark, so those light surfaces would keep light text. This pass walks the live
// DOM and marks each light surface (data-gs) and each text that is unreadable on
// its background (data-gsi), with the colour to show. styles/theme-glass-auto.css
// paints the marks, under html[data-theme="glass"][data-glass-look] only, so the
// light and night looks, printing, and the html2canvas copies (which drop the
// look) keep their own colours.
//
// Left alone on purpose: the pop-ups of the top-right tools (kept light, see
// KEEP_SELECTOR), fixed panels in warm and ice (they are already opaque), dark and
// see-through backgrounds, and text that is only a little low on contrast (the
// owner chose to leave the muted slate text as it is).

import { GLASS_LOOK_ATTR } from "./theme";

export const SURFACE_ATTR = "data-gs";
export const INK_ATTR = "data-gsi";
const BG_VAR = "--gs-bg";
const INK_VAR = "--gs-ink";

const XHTML_NS = "http://www.w3.org/1999/xhtml";
const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "IMG", "PICTURE",
  "VIDEO", "AUDIO", "CANVAS", "IFRAME", "OBJECT",
]);
const FIELD_SELECTOR = "input, textarea, select";
const MARKED_SELECTOR = `[${SURFACE_ATTR}], [${INK_ATTR}]`;
// The pop-ups of the top-right tools (alerts, text size): they are written inline
// and read best on white, so the theme keeps them light.
const KEEP_SELECTOR = ".abl-panel, .a11y-panel";

// Per look: the colour the page sits on (the backdrop's middle tone), how much of
// a light surface's own colour shows (alpha), and whether sticky or absolute
// surfaces must stay opaque. Warm and Ice keep their light surfaces as they are
// there (they are already opaque); Deep Crystal precomposes them onto its base.
export const LOOKS = {
  warm: { base: { r: 239, g: 230, b: 218 }, surface: 0.78, page: 0.2, solidPositioned: false },
  ice: { base: { r: 238, g: 244, b: 251 }, surface: 0.78, page: 0.2, solidPositioned: false },
  crystal: { base: { r: 7, g: 16, b: 34 }, surface: 0.07, page: 0.05, solidPositioned: true },
};

const INK_DARK = { r: 15, g: 23, b: 42, a: 1 }; // #0f172a
const INK_LIGHT = { r: 248, g: 250, b: 252, a: 1 }; // #f8fafc
const TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };

// Text below this contrast is unreadable. 4.5 would also darken the muted slate
// text on the light looks, which the owner decided to leave as it is.
export const MIN_TEXT_CONTRAST = 3;
// Relative luminance above which a background counts as a light surface.
const LIGHT_LUMINANCE = 0.5;
// A page wrapper is a light surface at most this deep, covering most of the view.
const PAGE_MAX_DEPTH = 6;
const PAGE_MIN_WIDTH = 0.6;
const PAGE_MIN_HEIGHT = 0.5;

// "rgb(r, g, b)", "rgba(r, g, b, a)" or the same with % alpha. Null for anything else.
export function parseColor(value) {
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(
    String(value ?? "").trim()
  );
  if (!m) return null;
  let a = 1;
  if (m[4] !== undefined) a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return { r: +m[1], g: +m[2], b: +m[3], a };
}

// The colour `top` (with its alpha) laid over the opaque colour `below`.
export function over(top, below) {
  const a = top.a;
  return {
    r: top.r * a + below.r * (1 - a),
    g: top.g * a + below.g * (1 - a),
    b: top.b * a + below.b * (1 - a),
    a: 1,
  };
}

export function luminance({ r, g, b }) {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a, b) {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

// What to do with one element's own background:
//   "page"    a light wrapper that covers the page (the page paints its own backdrop)
//   "surface" a light card, row, chip or control
//   "solid"   a light sticky, absolute or fixed surface that must stay opaque (Deep Crystal only)
//   null      leave it alone
export function classifySurface(look, info) {
  const c = info.color;
  if (!c || info.hasImage || c.a < 0.9) return null; // no colour, a picture, or already see-through
  if (luminance(c) < LIGHT_LUMINANCE) return null; // dark or mid-tone
  if (info.position === "sticky" || info.position === "absolute" || info.position === "fixed") {
    return look.solidPositioned ? "solid" : null;
  }
  const r = info.rect;
  if (r && info.depth <= PAGE_MAX_DEPTH && r.width >= PAGE_MIN_WIDTH * info.vw && r.height >= PAGE_MIN_HEIGHT * info.vh) {
    return "page";
  }
  return "surface";
}

const GRADIENT_STOP = /rgba?\([^)]*\)/g;

// What an element's background is, for the pass: its own colour, or, for a
// gradient whose opaque colours are all light (a pale header), their average.
// Null color for pictures and for gradients with a dark or unreadable stop.
export function fillOf(cs) {
  const own = bgOf(cs);
  const image = cs.backgroundImage;
  if (!image || image === "none") return { color: own, picture: false };
  if (/url\(/.test(image) || !/gradient\(/.test(image)) return { color: null, picture: true };
  const stops = (image.match(GRADIENT_STOP) || []).map(parseColor).filter((c) => c && c.a >= 0.5);
  if (stops.length === 0 || stops.some((c) => luminance(c) < LIGHT_LUMINANCE)) {
    return { color: null, picture: true };
  }
  const n = stops.length;
  const avg = stops.reduce((s, c) => ({ r: s.r + c.r / n, g: s.g + c.g / n, b: s.b + c.b / n }), { r: 0, g: 0, b: 0 });
  return { color: { ...avg, a: 1 }, picture: false };
}

// The colour an element of this kind shows, given its own colour `c`.
export function paintFor(look, kind, c) {
  if (kind === "page") return { r: c.r, g: c.g, b: c.b, a: look.page };
  const glass = { r: c.r, g: c.g, b: c.b, a: look.surface };
  return kind === "solid" ? { ...over(glass, look.base), a: 1 } : glass;
}

// The text colour to use when `text` is unreadable on the opaque `bg`, or null.
export function inkFor(text, bg) {
  if (!text) return null;
  const shown = text.a < 1 ? over(text, bg) : text;
  if (contrast(shown, bg) >= MIN_TEXT_CONTRAST) return null;
  return contrast(INK_LIGHT, bg) >= contrast(INK_DARK, bg) ? INK_LIGHT : INK_DARK;
}

function cssOf({ r, g, b, a }) {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${Math.round(a * 1000) / 1000})`;
}

function lookOf() {
  const el = document.documentElement;
  if (el.getAttribute("data-theme") !== "glass") return null;
  return LOOKS[el.getAttribute(GLASS_LOOK_ATTR)] || null;
}

// Colour from computed style: "" (not set, as in some DOMs) is transparent.
function bgOf(cs) {
  return cs.backgroundColor === "" ? TRANSPARENT : parseColor(cs.backgroundColor);
}

function clearMarks(el) {
  if (!el.hasAttribute(SURFACE_ATTR) && !el.hasAttribute(INK_ATTR)) return;
  el.removeAttribute(SURFACE_ATTR);
  el.removeAttribute(INK_ATTR);
  el.style.removeProperty(BG_VAR);
  el.style.removeProperty(INK_VAR);
}

function clearAll() {
  document.querySelectorAll(MARKED_SELECTOR).forEach(clearMarks);
}

function hasOwnText(el) {
  for (const node of el.childNodes) {
    if (node.nodeType === 3 && node.nodeValue.trim()) return true;
  }
  return false;
}

// Number of elements between `el` and <body> (body itself is 0).
function depthOf(el) {
  let depth = 0;
  for (let p = el; p && p !== document.body; p = p.parentElement) depth += 1;
  return depth;
}

// The colour behind `el`: the look's base under the visible backgrounds of its
// ancestors (the html and body backgrounds are not used: the backdrop sits there).
// Null when an ancestor has a picture or a colour we cannot read.
function belowOf(el, look) {
  const chain = [];
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    chain.push(p);
  }
  let bg = look.base;
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    settleColours(chain[i], false);
    const { color } = fillOf(getComputedStyle(chain[i]));
    if (!color) return null;
    bg = over(color, bg);
  }
  return bg;
}

function paint(el, below, ctx, depth) {
  if (el.namespaceURI !== XHTML_NS || SKIP_TAGS.has(el.tagName)) return;
  clearMarks(el);
  const cs = getComputedStyle(el);
  if (cs.display === "none") return;
  // The top-right tools and their pop-ups keep the look the theme gives them; in
  // warm and ice a fixed panel stays as it is (it is already opaque).
  if (el.matches(KEEP_SELECTOR) || (cs.position === "fixed" && !ctx.look.solidPositioned)) {
    el.querySelectorAll(MARKED_SELECTOR).forEach(clearMarks);
    return;
  }
  let bg = below;
  if (el !== document.body) {
    const { color: own, picture } = fillOf(cs);
    const rect = own && !picture && depth <= PAGE_MAX_DEPTH ? el.getBoundingClientRect() : null;
    const kind = classifySurface(ctx.look, {
      color: own, hasImage: picture, position: cs.position, rect, depth, vw: ctx.vw, vh: ctx.vh,
    });
    const shown = kind ? paintFor(ctx.look, kind, own) : own;
    if (kind) {
      el.setAttribute(SURFACE_ATTR, kind === "page" ? "p" : "s");
      el.style.setProperty(BG_VAR, cssOf(shown));
    }
    bg = !shown || !below ? null : over(shown, below);
  }
  if (bg && (hasOwnText(el) || el.matches(FIELD_SELECTOR))) {
    const ink = inkFor(parseColor(cs.color), bg);
    if (ink) {
      el.setAttribute(INK_ATTR, "1");
      el.style.setProperty(INK_VAR, cssOf(ink));
    }
  }
  for (const child of el.children) paint(child, bg, ctx, depth + 1);
}

let observer = null;

// The pass reads the colours it is about to change, so a colour still fading must not
// be read. The page's own colour transitions (the top-right tools fade in over 0.15 s,
// with !important rules no stylesheet can be made to beat) are cancelled first, so an
// element shows the colour it settles on. Movement and size transitions are left
// running: the pass never reads those.
const COLOUR_PROPERTY = /color|background|fill|stroke/;

// Cancels the colour transitions running on `root` (with its subtree when `subtree`).
function settleColours(root, subtree) {
  if (typeof root.getAnimations !== "function") return;
  for (const anim of root.getAnimations({ subtree })) {
    if ("transitionProperty" in anim && COLOUR_PROPERTY.test(anim.transitionProperty)) {
      anim.cancel();
    }
  }
}

function clearSubtree(root) {
  if (root.matches(MARKED_SELECTOR)) clearMarks(root);
  root.querySelectorAll(MARKED_SELECTOR).forEach(clearMarks);
}

function paintFrom(el) {
  const look = lookOf();
  if (!look || !el.isConnected) return;
  const ctx = { look, vw: window.innerWidth, vh: window.innerHeight };
  paint(el, belowOf(el, look), ctx, depthOf(el));
}

// Mark everything under `el` for the current glass look. Does nothing outside the
// glass looks. The marks under `el` are cleared first, so the colours read are the
// page's own; the colour transitions that change starts are settled before the reads.
export function paintTree(el) {
  if (!el || !lookOf()) return;
  clearSubtree(el);
  settleColours(el, true);
  paintFrom(el);
  // Our own style writes must not feed back into the observer.
  observer?.takeRecords();
}

function repaintAll() {
  clearAll();
  if (lookOf()) settleColours(document.body, true);
  paintFrom(document.body);
  observer?.takeRecords();
}

function hasAncestorIn(el, set) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (set.has(p)) return true;
  }
  return false;
}

let started = false;
let stop = null;

// Start once, after the app has mounted: marks the page now, keeps it marked as
// React changes the DOM, and repaints when the look changes or the window resizes.
export function startGlassSurfaces() {
  if (started || typeof MutationObserver === "undefined" || !document.body) return;
  started = true;
  observer = new MutationObserver((records) => {
    if (lookOf()) {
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
        if (el.isConnected && !hasAncestorIn(el, roots)) paintTree(el);
      }
    }
    observer.takeRecords();
  });
  // Every attribute counts: a panel shown by the hidden attribute, or a tab selected by
  // aria-selected, changes what the page shows, and a hidden panel is not painted.
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
  });
  let resizeTimer = 0;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(repaintAll, 200);
  };
  window.addEventListener("resize", onResize);
  window.addEventListener("app:theme-changed", repaintAll);
  stop = () => {
    observer.disconnect();
    window.clearTimeout(resizeTimer);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("app:theme-changed", repaintAll);
    clearAll();
    observer = null;
  };
  repaintAll();
}

// Stops the pass and removes its marks. The app never calls this; the tests do.
export function stopGlassSurfaces() {
  if (!started) return;
  stop();
  stop = null;
  started = false;
}
