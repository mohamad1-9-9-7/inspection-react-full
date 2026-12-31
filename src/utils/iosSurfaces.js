// src/utils/iosSurfaces.js
// The iOS look (utils/theme.js) on every page, in light and dark. Most pages paint their
// colours inline or in their own stylesheets, so a stylesheet alone cannot reach them.
// This pass walks the live DOM, reads each element's computed colours, and marks it:
//   data-ios         the surface kind (below); its colour is set in --ios-bg
//   data-ios-glass   frosted glass (light: outer cards; dark: floating cards, not fixed ones)
//   data-ios-pill    a small status tint (a badge): fully rounded, no outline
//   data-ios-border  an outline, set in --ios-border (dark: hairline, tint, or none)
//   data-ios-w       heavy text (dark: 900 becomes 700, 700 to 800 becomes 600)
//   data-ios-ink     text that would not read on its surface, in --ios-ink (dark)
// styles/theme-ios.css paints those marks under html[data-theme]. The pass only writes
// marks and their variables; it never changes the page's DOM, text or behaviour.
//
// Kinds:
//   "p"  a page wrapper (covers most of the view): the canvas (dark: transparent, the glow shows)
//   "c"  a card: light white (outer: glass); dark #1C1C1E (glass when it floats)
//   "f"  a fill inside a card (dark #2C2C2E): inner cards, inputs, buttons and rows in a card
//   "b"  a button that is not in a card (dark: 12% white)
//   "a"  a solid app blue (sky, royal blue): iOS blue
//   "t"  (dark) a pale status tint: its hue at 18% (a badge) or 10% (a large panel)
//   "i"  (dark) a small saturated gradient square (an icon): a solid Apple colour of its hue
//   "x"  (dark) a transparent element, kept transparent: page hover and press colours cannot
//        show through and leave light text unreadable on a light row
// It leaves alone: translucent colours below 50%, pictures, and dark gradients. Exports and
// printing are always light, even when the page is dark: see paintLightCopy and lightForPrint.

export const IOS_ATTR = "data-ios";
export const GLASS_ATTR = "data-ios-glass";
export const PILL_ATTR = "data-ios-pill";
export const BORDER_ATTR = "data-ios-border";
export const WEIGHT_ATTR = "data-ios-w";
export const INK_ATTR = "data-ios-ink";
const BG_VAR = "--ios-bg";
const BORDER_VAR = "--ios-border";
const INK_VAR = "--ios-ink";
const MODES = ["light", "dark"];
const MARK_ATTRS = [IOS_ATTR, GLASS_ATTR, PILL_ATTR, BORDER_ATTR, WEIGHT_ATTR, INK_ATTR];
const MARK_SELECTOR = MARK_ATTRS.map((a) => `[${a}]`).join(", ");

const XHTML_NS = "http://www.w3.org/1999/xhtml";
const SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "LINK", "META", "NOSCRIPT", "TEMPLATE", "IMG", "PICTURE",
  "VIDEO", "AUDIO", "CANVAS", "IFRAME", "OBJECT",
]);

// The colours the pass reasons with (contrast, stacking). They mirror the --ios-* tokens in
// styles/theme-ios.css; the page itself shows the tokens.
export const PALETTE = {
  light: {
    canvas: { r: 242, g: 242, b: 247, a: 1 },
    card: { r: 255, g: 255, b: 255, a: 1 },
    glass: { r: 255, g: 255, b: 255, a: 0.72 },
    fill: { r: 242, g: 242, b: 247, a: 1 },
    button: { r: 255, g: 255, b: 255, a: 1 },
    accent: { r: 0, g: 122, b: 255, a: 1 },
  },
  dark: {
    canvas: { r: 0, g: 0, b: 0, a: 1 },
    card: { r: 28, g: 28, b: 30, a: 1 },
    glass: { r: 28, g: 28, b: 30, a: 0.72 },
    fill: { r: 44, g: 44, b: 46, a: 1 },
    button: { r: 255, g: 255, b: 255, a: 0.12 },
    accent: { r: 10, g: 132, b: 255, a: 1 },
  },
};

// What the page shows for each kind: a token (see theme-ios.css), so it follows the mode.
const SHOW = {
  page: "var(--ios-page)",
  card: "var(--ios-card)",
  glass: "var(--ios-card-glass)",
  fill: "var(--ios-fill)",
  button: "var(--ios-button)",
  accent: "var(--ios-accent)",
};

// The solid blues the app paints on buttons and bars. Matched exactly, so a tint of them
// (a pale sky panel) is not moved.
const ACCENT_SOURCES = ["#0ea5e9", "#0284c7", "#2563eb", "#1d4ed8"];

// A neutral colour (a grey, slate or white) has its channels close together and is light.
// Tints such as sky-50 or red-50 are wider, so they keep their colour.
const NEUTRAL_SPREAD = 14;
const NEUTRAL_MIN_CHANNEL = 200;
// A border this neutral (or narrower) is a grey line; wider is a colour.
const BORDER_NEUTRAL_SPREAD = 24;
// Pure white (every channel at least this) is a card already.
const WHITE_MIN_CHANNEL = 250;
// A page wrapper is a surface at most this deep, covering most of the view.
const PAGE_MAX_DEPTH = 6;
const PAGE_MIN_WIDTH = 0.6;
const PAGE_MIN_HEIGHT = 0.5;
// A colour with less alpha than this is see-through; below GLASS_MIN_ALPHA it is ignored.
const OPAQUE_ALPHA = 0.9;
const GLASS_MIN_ALPHA = 0.5;
// Dark mode status tints: a badge at 18%, a large panel at 10%, its outline at 25%.
const TINT_ALPHA_SMALL = 0.18;
const TINT_ALPHA_LARGE = 0.1;
const TINT_BORDER_ALPHA = 0.25;
const SMALL_TINT_MAX_HEIGHT = 40;
const PILL_MAX_HEIGHT = 32;
// Dark mode: a gradient square this size or smaller is an icon.
const ICON_MAX_SIZE = 96;
// Dark mode: a button taller than this is a card, not a button.
const BUTTON_MAX_HEIGHT = 120;
// Dark mode: a border this dark (after the surface behind it) is left as it is.
const BRIGHT_BORDER_LUMINANCE = 0.02;
// Relative luminance above which a colour counts as light.
const LIGHT_LUMINANCE = 0.5;
// Dark mode: text below this contrast on its surface gets a readable colour.
const DARK_INK_CONTRAST = 4.5;
// Dark mode: text darker than this is primary (light ink); lighter text is secondary.
const PRIMARY_TEXT_LUMINANCE = 0.08;
// Text whose channels spread this far apart is a coloured text (it keeps its hue).
const COLOURED_TEXT_SPREAD = 60;
// Below this saturation a colour is a grey, not a hue.
const FAMILY_MIN_SATURATION = 0.2;
// Dark mode: the descriptions and dates colour (iOS systemGray).
const SECONDARY_INK = { r: 142, g: 142, b: 147, a: 1 };
const INK_PRIMARY = "var(--ios-label)";
const INK_SECONDARY = "var(--ios-label-3)";
// Kinds that are a surface: their outlines are removed in dark mode.
const SURFACE_KINDS = new Set(["p", "c", "f", "b", "a", "t", "i"]);
const SIDES = ["Top", "Right", "Bottom", "Left"];

// Apple's system colours (dark mode), by hue family. Fills for icons; text for status words.
const APPLE_FILL = {
  red: "#ff453a", orange: "#ff9f0a", yellow: "#ffd60a", green: "#30d158", teal: "#64d2ff",
  blue: "#0a84ff", purple: "#bf5af2", pink: "#ff375f", grey: "#8e8e93",
};
const APPLE_TEXT = {
  red: "#ff6961", orange: "#ffb340", yellow: "#ffd60a", green: "#30d158", teal: "#64d2ff",
  blue: "#64d2ff", purple: "#bf5af2", pink: "#ff375f", grey: "#8e8e93",
};

// ── Colour reading (the computed colours of the page) ─────────────────────────

const TRANSPARENT = { r: 0, g: 0, b: 0, a: 0 };
const GRADIENT_STOP = /rgba?\([^)]*\)/g;

// "rgb(r, g, b)", "rgba(r, g, b, a)" (or the same with % alpha) and "#rrggbb" / "#rgb".
// Null for anything else. Browsers report rgb; some DOMs leave a colour as written.
export function parseColor(value) {
  const v = String(value ?? "").trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const digits = hex[1].length === 3 ? hex[1].split("").map((c) => c + c).join("") : hex[1];
    const n = parseInt(digits, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(v);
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

function spreadOf({ r, g, b }) {
  return Math.max(r, g, b) - Math.min(r, g, b);
}

// Hue (degrees), saturation and lightness of an opaque colour.
export function hslOf({ r, g, b }) {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rr) h = (gg - bb) / d + (gg < bb ? 6 : 0);
    else if (max === gg) h = (bb - rr) / d + 2;
    else h = (rr - gg) / d + 4;
    h *= 60;
  }
  return { h, s, l };
}

// The opaque colour for a hue (degrees), saturation and lightness.
export function fromHsl({ h, s, l }) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hp < 1) [r1, g1] = [c, x];
  else if (hp < 2) [r1, g1] = [x, c];
  else if (hp < 3) [g1, b1] = [c, x];
  else if (hp < 4) [g1, b1] = [x, c];
  else if (hp < 5) [r1, b1] = [x, c];
  else [r1, b1] = [c, x];
  const m = l - c / 2;
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255, a: 1 };
}

// Background colour from computed style: "" or "transparent" is transparent.
function bgOf(cs) {
  const v = cs.backgroundColor;
  if (!v || v === "transparent") return TRANSPARENT;
  return parseColor(v);
}

// What an element's background is, for the pass. Its own colour; or, for a gradient whose
// opaque stops are all light (a pale header), their average. Pictures and dark gradients
// have no colour: `picture` is true, and a gradient keeps its stops (for icons, in dark).
export function fillOf(cs) {
  const own = bgOf(cs);
  const image = cs.backgroundImage;
  if (!image || image === "none") return { color: own, picture: false, gradient: null };
  if (/url\(/.test(image) || !/gradient\(/.test(image)) return { color: null, picture: true, gradient: null };
  const stops = (image.match(GRADIENT_STOP) || []).map(parseColor).filter((c) => c && c.a >= GLASS_MIN_ALPHA);
  if (stops.length === 0) return { color: null, picture: true, gradient: null };
  if (stops.some((c) => luminance(c) < LIGHT_LUMINANCE)) return { color: null, picture: true, gradient: stops };
  const n = stops.length;
  const avg = stops.reduce((s, c) => ({ r: s.r + c.r / n, g: s.g + c.g / n, b: s.b + c.b / n }), { r: 0, g: 0, b: 0 });
  return { color: { ...avg, a: 1 }, picture: false, gradient: null };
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

// A pale colour with a hue: a status tint (not a grey, not a solid blue).
export function isPaleTint(c) {
  return c.a >= OPAQUE_ALPHA && !isNeutralLight(c) && !isAccent(c) && luminance(c) >= LIGHT_LUMINANCE;
}

export function isWhite(c) {
  return Math.min(c.r, c.g, c.b) >= WHITE_MIN_CHANNEL;
}

// The hue of a colour at full strength (saturated to at least 90%, mid lightness), dimmed
// to `alpha`: a pale red becomes a red tint.
export function tintOf(c, alpha) {
  const { h, s } = hslOf(c);
  const t = fromHsl({ h, s: Math.max(s, 0.9), l: 0.6 });
  return { r: t.r, g: t.g, b: t.b, a: alpha };
}

function rgbaOf({ r, g, b, a }) {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;
}

function rgbOf({ r, g, b }) {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

// The Apple hue family of a colour: red, orange, yellow, green, teal, blue, purple, pink,
// or grey for a colour without a hue.
export function hueFamily(c) {
  const { h, s } = hslOf(c);
  if (s < FAMILY_MIN_SATURATION) return "grey";
  const hue = ((h % 360) + 360) % 360;
  if (hue < 15 || hue >= 345) return "red";
  if (hue < 40) return "orange";
  if (hue < 70) return "yellow";
  if (hue < 165) return "green";
  if (hue < 200) return "teal";
  if (hue < 250) return "blue";
  if (hue < 300) return "purple";
  return "pink";
}

export function appleTextFor(c) {
  return APPLE_TEXT[hueFamily(c)];
}

export function appleFillFor(c) {
  return APPLE_FILL[hueFamily(c)];
}

// The text colour for text on the surface `bg` (dark mode), or null when the text already
// reads (contrast at least 4.5). Coloured text keeps its hue and gets lighter until it
// reads; neutral text becomes the primary label or the secondary grey, whichever reads.
export function inkFor(text, bg) {
  if (!text) return null;
  const shown = text.a < 1 ? over(text, bg) : text;
  if (contrast(shown, bg) >= DARK_INK_CONTRAST) return null;
  const { h, s, l } = hslOf(shown);
  if (spreadOf(shown) >= COLOURED_TEXT_SPREAD) {
    for (let lt = Math.max(l, 0.5); lt <= 0.95; lt += 0.02) {
      const c = fromHsl({ h, s, l: lt });
      if (contrast(c, bg) >= DARK_INK_CONTRAST) return rgbOf(c);
    }
  }
  if (luminance(shown) <= PRIMARY_TEXT_LUMINANCE) return INK_PRIMARY;
  return contrast(SECONDARY_INK, bg) >= DARK_INK_CONTRAST ? INK_SECONDARY : INK_PRIMARY;
}

// The ink for an element's own text on `bg`. A status tint takes the Apple colour of its
// text's hue, so a red badge reads #FF6961, not a lifted red.
function inkForSurface(cs, bg, kind) {
  const text = parseColor(cs.color);
  if (!text) return null;
  const shown = text.a < 1 ? over(text, bg) : text;
  if (contrast(shown, bg) >= DARK_INK_CONTRAST) return null;
  if (kind === "t" && spreadOf(shown) >= COLOURED_TEXT_SPREAD) return appleTextFor(shown);
  return inkFor(text, bg);
}

// ── Classification ────────────────────────────────────────────────────────────

// What to paint one element's background with, or null to leave it alone.
//   mode      "light" or "dark"
//   color     the element's own colour ({r,g,b,a}), or null when unreadable
//   picture   true when it has a picture or a gradient we cannot paint as a colour
//   gradient  the colour stops of a gradient (for icons), or null
//   position  computed position
//   rect      its box, for the size tests (null when not measured)
//   depth     elements between it and <body>
//   inside    true when an ancestor is a surface (a card, fill or tint)
//   control   "field" for an input, select or textarea; "button" for a button
// Returns { kind, show, paint, glass, pill, inside } or null. `show` is the CSS colour the
// page shows; `paint` is the colour used to stack the element over what is behind it.
export function classifyIos({
  mode = "light", color, picture = false, gradient = null, position, rect, depth, vw, vh, inside, control = null,
}) {
  const dark = mode === "dark";
  const P = PALETTE[mode] || PALETTE.light;
  const floating = position === "fixed" || position === "sticky" || position === "absolute";
  const fixed = position === "fixed";
  if (dark && picture && gradient && isIconRect(rect)) {
    const hex = APPLE_FILL[hueFamily(gradient[0])];
    return { kind: "i", show: hex, paint: hexToRgb(hex), glass: false, pill: false, inside: true };
  }
  if (!color || picture || color.a < GLASS_MIN_ALPHA) return null;
  if (color.a < OPAQUE_ALPHA) {
    // A translucent white or grey panel (a popover): frosted dark glass in dark mode.
    return dark && isNeutralLight(color) ? cardHit(mode, P, inside, true, fixed) : null;
  }
  if (isAccent(color)) return { kind: "a", show: SHOW.accent, paint: P.accent, glass: false, pill: false, inside: true };
  if (!isNeutralLight(color)) {
    if (dark && isPaleTint(color)) {
      const small = !!rect && rect.height <= SMALL_TINT_MAX_HEIGHT;
      const tint = tintOf(color, small ? TINT_ALPHA_SMALL : TINT_ALPHA_LARGE);
      const pill = !!rect && rect.height > 0 && rect.height <= PILL_MAX_HEIGHT;
      return { kind: "t", show: rgbaOf(tint), paint: tint, glass: false, pill, inside: true };
    }
    return null;
  }
  if (dark && control === "field") {
    return { kind: "f", show: SHOW.fill, paint: P.fill, glass: false, pill: false, inside: true };
  }
  if (dark && control === "button" && !(rect && rect.height > BUTTON_MAX_HEIGHT)) {
    return inside
      ? { kind: "f", show: SHOW.fill, paint: P.fill, glass: false, pill: false, inside: true }
      : { kind: "b", show: SHOW.button, paint: P.button, glass: false, pill: false, inside: true };
  }
  if (floating) return cardHit(mode, P, inside, true, fixed);
  if (rect && depth <= PAGE_MAX_DEPTH && rect.width >= PAGE_MIN_WIDTH * vw && rect.height >= PAGE_MIN_HEIGHT * vh) {
    return { kind: "p", show: SHOW.page, paint: P.canvas, glass: false, pill: false, inside: false };
  }
  if (inside && !isWhite(color)) {
    return { kind: "f", show: SHOW.fill, paint: P.fill, glass: false, pill: false, inside: true };
  }
  return cardHit(mode, P, inside, false, false);
}

// A card. Light: an outer card is frosted glass, one inside another is white. Dark: a card
// is solid #1C1C1E, a card inside another (or a sub-element) is #2C2C2E, and a floating
// card is glass (never backdrop blur on a fixed one: that would trap its fixed children).
function cardHit(mode, P, inside, floating, fixed) {
  if (mode === "dark") {
    if (inside) return { kind: "f", show: SHOW.fill, paint: P.fill, glass: false, pill: false, inside: true };
    if (floating) return { kind: "c", show: SHOW.glass, paint: P.glass, glass: !fixed, pill: false, inside: true };
    return { kind: "c", show: SHOW.card, paint: P.card, glass: false, pill: false, inside: true };
  }
  if (inside) return { kind: "c", show: SHOW.card, paint: P.card, glass: false, pill: false, inside: true };
  return { kind: "c", show: SHOW.glass, paint: P.glass, glass: !fixed, pill: false, inside: true };
}

function isIconRect(rect) {
  if (!rect || !(rect.width > 0) || !(rect.height > 0)) return false;
  return rect.width <= ICON_MAX_SIZE && rect.height <= ICON_MAX_SIZE
    && Math.abs(rect.width - rect.height) <= 0.25 * rect.height;
}

// ── The DOM pass ──────────────────────────────────────────────────────────────

function currentMode(doc = document) {
  const m = doc.documentElement.getAttribute("data-theme");
  return MODES.includes(m) ? m : null;
}

function controlOf(el) {
  const tag = el.tagName;
  if (tag === "BUTTON" || el.getAttribute("role") === "button") return "button";
  if (tag === "SELECT" || tag === "TEXTAREA") return "field";
  if (tag === "INPUT") {
    const type = (el.getAttribute("type") || "text").toLowerCase();
    if (type === "button" || type === "submit" || type === "reset") return "button";
    return type === "checkbox" || type === "radio" ? null : "field";
  }
  return null;
}

function clearMark(el) {
  for (const attr of MARK_ATTRS) {
    if (el.hasAttribute(attr)) el.removeAttribute(attr);
  }
  el.style.removeProperty(BG_VAR);
  el.style.removeProperty(BORDER_VAR);
  el.style.removeProperty(INK_VAR);
}

function clearAll() {
  document.querySelectorAll(MARK_SELECTOR).forEach(clearMark);
}

// Number of elements between `el` and <body> (body itself is 0).
function depthOf(el) {
  let depth = 0;
  const body = el.ownerDocument.body;
  for (let p = el; p && p !== body; p = p.parentElement) depth += 1;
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
  const doc = el.ownerDocument;
  const chain = [];
  for (let p = el.parentElement; p && p !== doc.body && p !== doc.documentElement; p = p.parentElement) {
    chain.push(p);
  }
  let bg = PALETTE[mode].canvas;
  let inside = false;
  for (let i = chain.length - 1; i >= 0; i -= 1) {
    const anc = chain[i];
    const { color, picture } = fillOf(doc.defaultView.getComputedStyle(anc));
    if (color && !picture) bg = over(color, bg);
    const mark = anc.getAttribute(IOS_ATTR);
    if (mark && mark !== "x") inside = mark !== "p";
  }
  return { bg, inside };
}

// Dark mode outlines. A coloured outline of a status panel keeps its hue at 25%. A pill has
// none. A grey or pale line: a horizontal one (between list rows, in a table) is a 0.08
// hairline; a vertical one is dropped; a box around a surface is dropped; any other box
// is a hairline. A dark outline is left as it is.
function markBorder(el, cs, below, hit) {
  const seen = [];
  let first = null;
  for (const side of SIDES) {
    if (!(parseFloat(cs[`border${side}Width`]) > 0)) continue;
    const style = cs[`border${side}Style`];
    if (style === "none" || style === "hidden") continue;
    const col = parseColor(cs[`border${side}Color`]);
    if (!col || col.a < 0.05) continue;
    seen.push(side);
    if (!first) first = col;
  }
  if (!first) return;
  if (luminance(over(first, below)) < BRIGHT_BORDER_LUMINANCE) return;
  const coloured = spreadOf(first) > BORDER_NEUTRAL_SPREAD;
  const horizontal = seen.every((s) => s === "Top" || s === "Bottom");
  const vertical = seen.every((s) => s === "Left" || s === "Right");
  const surface = !!hit && SURFACE_KINDS.has(hit.kind);
  let show;
  if (hit && hit.pill) show = "transparent";
  else if (coloured && (hit?.kind === "t" || luminance(first) < LIGHT_LUMINANCE)) {
    show = rgbaOf(tintOf(first, TINT_BORDER_ALPHA));
  } else if (horizontal) show = "var(--ios-hairline)";
  else if (vertical) show = "transparent";
  else show = surface ? "transparent" : "var(--ios-hairline)";
  el.setAttribute(BORDER_ATTR, "");
  el.style.setProperty(BORDER_VAR, show);
}

// Dark mode: heavy text is lightened. A title (900 and up) is 700; other heavy text
// (700 to 800) is 600. Only elements with their own text are marked.
function markWeight(el, cs) {
  if (!hasOwnText(el)) return;
  const w = parseInt(cs.fontWeight, 10);
  if (!(w >= 700)) return;
  el.setAttribute(WEIGHT_ATTR, w >= 900 ? "title" : "strong");
}

function markInk(el, cs, bg, kind) {
  if (!hasOwnText(el)) return;
  const ink = inkForSurface(cs, bg, kind);
  if (!ink) return;
  el.setAttribute(INK_ATTR, "");
  el.style.setProperty(INK_VAR, ink);
}

// True when some element inside `el` is position: fixed (a modal, popup or overlay).
function hasFixedDescendant(el, win) {
  for (const node of el.getElementsByTagName("*")) {
    if (win.getComputedStyle(node).position === "fixed") return true;
  }
  return false;
}

function paint(el, state, ctx, depth) {
  if (el.namespaceURI !== XHTML_NS || SKIP_TAGS.has(el.tagName)) return;
  clearMark(el);
  const cs = ctx.win.getComputedStyle(el);
  if (cs.display === "none") return;
  holdColour(el, cs, ctx);
  const dark = ctx.mode === "dark";

  let next = state;
  let hit = null;
  if (el !== ctx.body) {
    const { color, picture, gradient } = fillOf(cs);
    const measure = dark
      ? (picture ? !!gradient : !!color && (depth <= PAGE_MAX_DEPTH || isPaleTint(color)))
      : !!color && !picture && depth <= PAGE_MAX_DEPTH;
    const rect = measure ? el.getBoundingClientRect() : null;
    hit = classifyIos({
      mode: ctx.mode,
      color,
      picture,
      gradient,
      position: cs.position,
      rect,
      depth,
      vw: ctx.vw,
      vh: ctx.vh,
      inside: state.inside,
      control: controlOf(el),
    });
    // A glass card (backdrop-filter) becomes the containing block of any position:fixed
    // element inside it, so a modal there would cover only the card. Such a card stays solid.
    if (hit && hit.glass && hasFixedDescendant(el, ctx.win)) {
      hit = { ...hit, glass: false, show: SHOW.card, paint: (PALETTE[ctx.mode] || PALETTE.light).card };
    }
    if (hit) {
      el.setAttribute(IOS_ATTR, hit.kind);
      if (hit.glass) el.setAttribute(GLASS_ATTR, "");
      if (hit.pill) el.setAttribute(PILL_ATTR, "");
      el.style.setProperty(BG_VAR, hit.show);
      next = { bg: over(hit.paint, state.bg), inside: hit.inside };
    } else if (dark && !picture && color && color.a === 0) {
      // No colour of its own: keep it transparent, so the page's hover or press colour
      // cannot show through under light text.
      el.setAttribute(IOS_ATTR, "x");
      el.style.setProperty(BG_VAR, "transparent");
    } else if (color) {
      next = { bg: over(color, state.bg), inside: state.inside };
    }
    if (dark) markBorder(el, cs, next.bg, hit);
  }

  if (dark) {
    markWeight(el, cs);
    markInk(el, cs, next.bg, hit ? hit.kind : null);
  }
  for (const child of el.children) paint(child, next, ctx, depth + 1);
}

// A surface with a colour transition is read in the middle of it: clearing its mark starts the
// transition back to the page's own colour, so the computed value is still the dark one, the
// element looks dark already, and it is left white. So while the pass reads and marks, colours
// do not transition. Movement (transform, opacity, size) keeps running.
const MOVEMENT = "transform, translate, rotate, scale, opacity, width, height, max-width, max-height, "
  + "top, right, bottom, left, inset, margin, padding, flex-basis, grid-template-rows, box-shadow, visibility";
const COLOUR_PROPERTY = /^(all|background.*|color|border.*|fill|stroke|outline.*|text-decoration.*)$/;

export function withoutColour(property) {
  const list = String(property || "all").split(",").map((p) => p.trim());
  if (list.length === 1 && list[0] === "all") return MOVEMENT;
  if (!list.some((p) => COLOUR_PROPERTY.test(p))) return null;
  // Same length and order, so each property keeps its own duration.
  return list.map((p) => (COLOUR_PROPERTY.test(p) ? "--ios-still" : p)).join(", ");
}

function holdColour(el, cs, ctx) {
  if (!/[1-9]/.test(cs.transitionDuration || "")) return;
  const still = withoutColour(cs.transitionProperty);
  if (!still) return;
  ctx.held.push([el, el.style.getPropertyValue("transition-property"), el.style.getPropertyPriority("transition-property")]);
  el.style.setProperty("transition-property", still, "important");
}

// Lets the held elements go, once the new colours are in place (reading a layout value applies
// them), so putting the transition back does not start one.
function releaseColours(ctx) {
  if (!ctx.held.length) return;
  void ctx.body.offsetHeight;
  for (const [el, value, priority] of ctx.held) {
    if (value) el.style.setProperty("transition-property", value, priority);
    else el.style.removeProperty("transition-property");
  }
  ctx.held = [];
}

let observer = null;
let started = false;

// The context of one paint: the document's own window (its styles) and body, and the size of
// the live window. An export's copy is sized by the live viewport, so its page-sized surfaces
// are the ones the user sees on screen.
function ctxFor(mode, doc = document, viewWin = window) {
  return { mode, win: doc.defaultView, body: doc.body, vw: viewWin.innerWidth, vh: viewWin.innerHeight, held: [] };
}

// Marks everything under `el` for the mode of its document. Does nothing without a mode. The
// marks under `el` are cleared first, so the colours read are the page's own.
export function paintIosTree(el) {
  if (!el || !el.isConnected) return;
  const doc = el.ownerDocument;
  const mode = currentMode(doc);
  if (!mode) return;
  el.querySelectorAll(MARK_SELECTOR).forEach(clearMark);
  const ctx = ctxFor(mode, doc);
  paint(el, stateAbove(el, mode), ctx, depthOf(el));
  releaseColours(ctx);
  // Our own writes must not feed back into the observer, which watches the live page only.
  if (doc === document) observer?.takeRecords();
}

function repaintAll() {
  clearAll();
  const mode = currentMode();
  if (!mode) return;
  const ctx = ctxFor(mode);
  paint(document.body, { bg: PALETTE[mode].canvas, inside: false }, ctx, 0);
  releaseColours(ctx);
  observer?.takeRecords();
}

// ── Exports and printing are always light ─────────────────────────────────────
// A PNG or PDF export is drawn from a copy of the page (html2canvas, see html2canvasPlain.js).
// When the page is dark, that copy is turned light and repainted in its own document, so the
// export is light. A light page's copy is already right and is left as it is. The live page
// is never touched here.
export function paintLightCopy(doc) {
  if (!doc || !doc.documentElement || !doc.body || !doc.defaultView) return;
  if (currentMode(doc) !== "dark") return;
  doc.documentElement.setAttribute("data-theme", "light");
  doc.querySelectorAll(MARK_SELECTOR).forEach(clearMark);
  const ctx = ctxFor("light", doc);
  paint(doc.body, { bg: PALETTE.light.canvas, inside: false }, ctx, 0);
  releaseColours(ctx);
}

// Printing is light too: the browser prints the live page as it is, so a dark page would print
// dark. The page turns light for the print and dark again after it. A page printed in its own
// window (a new document) is light already.
let printedFrom = null;

export function lightForPrint() {
  const mode = currentMode();
  if (mode !== "dark" || printedFrom) return;
  printedFrom = mode;
  document.documentElement.setAttribute("data-theme", "light");
  repaintAll();
}

export function restoreAfterPrint() {
  if (!printedFrom) return;
  document.documentElement.setAttribute("data-theme", printedFrom);
  printedFrom = null;
  repaintAll();
}

function hasAncestorIn(el, set) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (set.has(p)) return true;
  }
  return false;
}

// Start once, after the app has mounted: marks the page now, keeps it marked as React
// changes the DOM, and repaints when the mode changes or the window resizes.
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
  window.addEventListener("beforeprint", lightForPrint);
  window.addEventListener("afterprint", restoreAfterPrint);
  repaintAll();
}
