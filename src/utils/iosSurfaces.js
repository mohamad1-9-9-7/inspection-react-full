// src/utils/iosSurfaces.js
// The iOS look (utils/theme.js) on every page, in light and dark. Most pages paint
// their colours inline, so a stylesheet alone cannot reach them. This pass walks the
// live DOM and marks each element whose background is a grey or white surface, a
// solid accent, or a pale status tint, with its colour for the mode (data-ios,
// --ios-bg). Outer cards are glass (data-ios-glass). In dark mode it also sets the
// text colour (data-ios-ink) where the text would be unreadable on its surface.
// styles/theme-ios.css paints the marks, under html[data-theme] only.
//
// What it changes:
//   "p"  a page wrapper (covers the page): the canvas
//   "c"  a card, row, panel or control that is light and neutral: the card colour
//   "f"  a light grey fill inside a card: the secondary fill
//   "a"  a solid app blue (the sky and royal blues the buttons use): iOS blue
//   "t"  (dark only) a pale status tint (amber, sky, red): its hue, dimmed
//
// What it leaves alone: dark and mid-tone backgrounds, translucent colours, and
// pictures and gradients with a dark stop. In light mode the status tints keep their
// colour. Printing keeps the plain page, because the rules are screen-only.

export const IOS_ATTR = "data-ios";
export const GLASS_ATTR = "data-ios-glass";
export const INK_ATTR = "data-ios-ink";
const BG_VAR = "--ios-bg";
const INK_VAR = "--ios-ink";
const MODES = ["light", "dark"];

const XHTML_NS = "http://www.w3.org/1999/xhtml";
const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "IMG", "PICTURE",
  "VIDEO", "AUDIO", "CANVAS", "IFRAME", "OBJECT",
]);

// The colours the pass reasons with (contrast, stacking). They mirror the --ios-*
// tokens in styles/theme-ios.css; the page itself shows the tokens.
export const PALETTE = {
  light: {
    canvas: { r: 242, g: 242, b: 247, a: 1 },
    card: { r: 255, g: 255, b: 255, a: 1 },
    glass: { r: 255, g: 255, b: 255, a: 0.72 },
    fill: { r: 242, g: 242, b: 247, a: 1 },
    accent: { r: 0, g: 122, b: 255, a: 1 },
  },
  dark: {
    canvas: { r: 0, g: 0, b: 0, a: 1 },
    card: { r: 28, g: 28, b: 30, a: 1 },
    glass: { r: 28, g: 28, b: 30, a: 0.72 },
    fill: { r: 44, g: 44, b: 46, a: 1 },
    accent: { r: 10, g: 132, b: 255, a: 1 },
  },
};

// What the page shows for each kind: a token (see theme-ios.css), so it follows the mode.
const SHOW = {
  canvas: "var(--ios-canvas)",
  card: "var(--ios-card)",
  glass: "var(--ios-card-glass)",
  fill: "var(--ios-fill)",
  accent: "var(--ios-accent)",
};

// The solid blues the app paints on buttons and bars. Matched exactly, so a tint
// of them (a pale sky panel) is not moved.
const ACCENT_SOURCES = ["#0ea5e9", "#0284c7", "#2563eb", "#1d4ed8"];

// A neutral colour (a grey, slate or white) has its channels close together and is
// light. Tints such as sky-50 or red-50 are wider, so they keep their colour.
const NEUTRAL_SPREAD = 14;
const NEUTRAL_MIN_CHANNEL = 200;
// Pure white (every channel at least this) is a card already.
const WHITE_MIN_CHANNEL = 250;
// A page wrapper is a surface at most this deep, covering most of the view.
const PAGE_MAX_DEPTH = 6;
const PAGE_MIN_WIDTH = 0.6;
const PAGE_MIN_HEIGHT = 0.5;
// A colour with less alpha than this is see-through: it shows what is behind it.
const OPAQUE_ALPHA = 0.9;
// Dark mode: a pale status tint keeps its hue at this strength over the card.
const TINT_ALPHA = 0.18;
// Dark mode: text below this contrast on its surface gets the light or dark ink.
const DARK_INK_CONTRAST = 4.5;
const INK_LIGHT = { r: 255, g: 255, b: 255, a: 1 };
const INK_DARK = { r: 0, g: 0, b: 0, a: 1 };

// ── Colour reading (the computed colours of the page) ─────────────────────────

const TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };
const GRADIENT_STOP = /rgba?\([^)]*\)/g;
// Relative luminance above which a colour or gradient counts as a light one.
const LIGHT_LUMINANCE = 0.5;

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

// The colour `top` (with its alpha) laid over the colour `below`.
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

// Colour from computed style: "" (not set, as in some DOMs) is transparent.
function bgOf(cs) {
  return cs.backgroundColor === "" ? TRANSPARENT : parseColor(cs.backgroundColor);
}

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

function rgbaOf({ r, g, b, a }) {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;
}

// The text colour for text on `bg` in dark mode, or null when the text already reads.
// Only the two inks: the light token and black.
export function inkFor(text, bg) {
  if (!text) return null;
  const shown = text.a < 1 ? over(text, bg) : text;
  if (contrast(shown, bg) >= DARK_INK_CONTRAST) return null;
  return contrast(INK_LIGHT, bg) >= contrast(INK_DARK, bg) ? "var(--ios-label)" : "#000000";
}

// What to paint one element's background with, or null to leave it alone.
//   mode      "light" or "dark"
//   color     the element's own colour ({r,g,b,a}), or null when unreadable
//   picture   true when it has a picture or a gradient we cannot read
//   position  computed position
//   rect      its box, for the page-wrapper test (null when not measured)
//   inside    true when an ancestor is a surface (a card, fill or tint)
// Returns { kind, show, paint, glass, inside } or null. `show` is the CSS colour the
// page shows; `paint` is the colour used to stack the element over what is behind it.
export function classifyIos({ mode = "light", color, picture, position, rect, depth, vw, vh, inside }) {
  const P = PALETTE[mode] || PALETTE.light;
  if (!color || picture || color.a < OPAQUE_ALPHA) return null;
  if (isAccent(color)) return { kind: "a", show: SHOW.accent, paint: P.accent, glass: false, inside: true };
  if (!isNeutralLight(color)) {
    if (mode === "dark" && luminance(color) >= LIGHT_LUMINANCE) {
      const tint = { r: color.r, g: color.g, b: color.b, a: TINT_ALPHA };
      return { kind: "t", show: rgbaOf(tint), paint: tint, glass: false, inside: true };
    }
    return null;
  }
  if (position === "fixed" || position === "sticky" || position === "absolute") {
    return cardHit(P, inside);
  }
  if (rect && depth <= PAGE_MAX_DEPTH && rect.width >= PAGE_MIN_WIDTH * vw && rect.height >= PAGE_MIN_HEIGHT * vh) {
    return { kind: "p", show: SHOW.canvas, paint: P.canvas, glass: false, inside: false };
  }
  if (inside && !isWhite(color)) {
    return { kind: "f", show: SHOW.fill, paint: P.fill, glass: false, inside: true };
  }
  return cardHit(P, inside);
}

// A card: frosted glass when it is an outer one, the plain card colour inside another.
function cardHit(P, inside) {
  if (inside) return { kind: "c", show: SHOW.card, paint: P.card, glass: false, inside: true };
  return { kind: "c", show: SHOW.glass, paint: P.glass, glass: true, inside: true };
}

function currentMode() {
  const m = document.documentElement.getAttribute("data-theme");
  return MODES.includes(m) ? m : null;
}

function clearMark(el) {
  if (el.hasAttribute(IOS_ATTR)) el.removeAttribute(IOS_ATTR);
  if (el.hasAttribute(GLASS_ATTR)) el.removeAttribute(GLASS_ATTR);
  if (el.hasAttribute(INK_ATTR)) el.removeAttribute(INK_ATTR);
  el.style.removeProperty(BG_VAR);
  el.style.removeProperty(INK_VAR);
}

function clearAll() {
  document.querySelectorAll(`[${IOS_ATTR}], [${INK_ATTR}]`).forEach(clearMark);
}

// Number of elements between `el` and <body> (body itself is 0).
function depthOf(el) {
  let depth = 0;
  for (let p = el; p && p !== document.body; p = p.parentElement) depth += 1;
  return depth;
}

function hasOwnText(el) {
  for (const node of el.childNodes) {
    if (node.nodeType === 3 && node.nodeValue.trim()) return true;
  }
  return false;
}

// What lies behind `el`: the canvas under the (already painted) backgrounds of its
// ancestors, and whether an ancestor is a surface (so `el` sits inside a card).
function stateAbove(el, mode) {
  const chain = [];
  for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    chain.push(p);
  }
  let bg = PALETTE[mode].canvas;
  let inside = false;
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    const anc = chain[i];
    const { color, picture } = fillOf(getComputedStyle(anc));
    if (color && !picture) bg = over(color, bg);
    const mark = anc.getAttribute(IOS_ATTR);
    if (mark) inside = mark !== "p";
  }
  return { bg, inside };
}

function paint(el, state, ctx, depth) {
  if (el.namespaceURI !== XHTML_NS || SKIP_TAGS.has(el.tagName)) return;
  clearMark(el);
  const cs = getComputedStyle(el);
  if (cs.display === "none") return;

  let next = state;
  if (el !== document.body) {
    const { color, picture } = fillOf(cs);
    const rect = color && !picture && depth <= PAGE_MAX_DEPTH ? el.getBoundingClientRect() : null;
    const hit = classifyIos({
      mode: ctx.mode, color, picture, position: cs.position, rect, depth, vw: ctx.vw, vh: ctx.vh, inside: state.inside,
    });
    if (hit) {
      el.setAttribute(IOS_ATTR, hit.kind);
      if (hit.glass) el.setAttribute(GLASS_ATTR, "");
      el.style.setProperty(BG_VAR, hit.show);
      next = { bg: over(hit.paint, state.bg), inside: hit.inside };
    } else if (color) {
      next = { bg: over(color, state.bg), inside: state.inside };
    }
  }

  if (ctx.mode === "dark" && hasOwnText(el)) {
    const ink = inkFor(parseColor(cs.color), next.bg);
    if (ink) {
      el.setAttribute(INK_ATTR, "");
      el.style.setProperty(INK_VAR, ink);
    }
  }

  for (const child of el.children) paint(child, next, ctx, depth + 1);
}

let observer = null;
let started = false;

function ctxFor(mode) {
  return { mode, vw: window.innerWidth, vh: window.innerHeight };
}

// Marks everything under `el` for the current mode. Does nothing without a mode. The
// marks under `el` are cleared first, so the colours read are the page's own.
export function paintIosTree(el) {
  const mode = currentMode();
  if (!el || !mode || !el.isConnected) return;
  for (const n of el.querySelectorAll(`[${IOS_ATTR}], [${INK_ATTR}]`)) clearMark(n);
  paint(el, stateAbove(el, mode), ctxFor(mode), depthOf(el));
  // Our own style writes must not feed back into the observer.
  observer?.takeRecords();
}

function repaintAll() {
  clearAll();
  const mode = currentMode();
  if (!mode) return;
  paint(document.body, { bg: PALETTE[mode].canvas, inside: false }, ctxFor(mode), 0);
  observer?.takeRecords();
}

function hasAncestorIn(el, set) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (set.has(p)) return true;
  }
  return false;
}

// Start once, after the app has mounted: marks the page now, keeps it marked as
// React changes the DOM, and repaints when the mode changes or the window resizes.
export function startIosSurfaces() {
  if (started || typeof MutationObserver === "undefined" || !document.body) return;
  started = true;
  observer = new MutationObserver((records) => {
    if (currentMode()) {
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
