// The iOS pass: which colours it moves, and to what, in light and dark. The rules are
// checked on their own, and the pass itself on a small DOM (jsdom has no layout, so the
// tests give a size where it matters).
import {
  appleFillFor, appleTextFor, classifyIos, contrast, fillOf, hexToRgb, hueFamily, inkFor,
  isAccent, isNeutralLight, isWhite, lightForPrint, paintIosTree, paintLightCopy, PALETTE,
  parseColor, restoreAfterPrint, tintOf, withoutColour,
} from "./iosSurfaces";

const BIG = { rect: { width: 1200, height: 900 }, depth: 2, vw: 1280, vh: 900, position: "static" };
const SMALL = { rect: { width: 300, height: 120 }, depth: 9, vw: 1280, vh: 900, position: "static" };
const ROW = { rect: { width: 600, height: 36 }, depth: 9, vw: 1280, vh: 900, position: "static" };
const WHITE = hexToRgb("#ffffff");
const CARD_DARK = { r: 28, g: 28, b: 30, a: 1 };

function classify(mode, extra) {
  return classifyIos({ mode, inside: false, ...extra });
}

function sized(el, width, height) {
  el.getBoundingClientRect = () => ({
    width, height, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0, toJSON() {},
  });
  return el;
}

afterEach(() => {
  document.documentElement.removeAttribute("data-theme");
  document.body.innerHTML = "";
});

test("grey and white neutrals are light surfaces; tints and dark colours are not", () => {
  expect(isNeutralLight(hexToRgb("#f8fafc"))).toBe(true); // slate-50
  expect(isNeutralLight(hexToRgb("#e2e8f0"))).toBe(true); // slate-200
  expect(isNeutralLight(hexToRgb("#ffffff"))).toBe(true);
  expect(isNeutralLight(hexToRgb("#f0f9ff"))).toBe(false); // sky tint keeps its colour
  expect(isNeutralLight(hexToRgb("#1e293b"))).toBe(false); // dark slate
  expect(isWhite(hexToRgb("#fafafa"))).toBe(true);
  expect(isWhite(hexToRgb("#f2f2f7"))).toBe(false);
});

test("the app's solid blues are the accent; their tints are not", () => {
  expect(isAccent(hexToRgb("#0ea5e9"))).toBe(true);
  expect(isAccent(hexToRgb("#e0f2fe"))).toBe(false);
});

test("each colour gets its Apple hue family, and Apple's fill and text colours", () => {
  expect(hueFamily(hexToRgb("#ef4444"))).toBe("red");
  expect(hueFamily(hexToRgb("#fef3c7"))).toBe("yellow");
  expect(hueFamily(hexToRgb("#16a34a"))).toBe("green");
  expect(hueFamily(hexToRgb("#0ea5e9"))).toBe("teal");
  expect(hueFamily(hexToRgb("#2563eb"))).toBe("blue");
  expect(hueFamily(hexToRgb("#7c3aed"))).toBe("purple");
  expect(hueFamily(hexToRgb("#475569"))).toBe("grey");
  expect(appleFillFor(hexToRgb("#ef4444"))).toBe("#ff453a");
  expect(appleTextFor(hexToRgb("#dbeafe"))).toBe("#64d2ff");
});

// ── Light: unchanged ──────────────────────────────────────────────────────────

test("light: a page wrapper is the page; an outer card is frosted glass, an inner one is white", () => {
  expect(classify("light", { ...BIG, color: hexToRgb("#f0f4f8") }).kind).toBe("p");

  const card = classify("light", { ...SMALL, color: hexToRgb("#f8fafc") });
  expect(card.kind).toBe("c");
  expect(card.glass).toBe(true);
  expect(card.show).toBe("var(--ios-card-glass)");

  const inner = classify("light", { ...SMALL, inside: true, color: WHITE });
  expect(inner.kind).toBe("c");
  expect(inner.glass).toBe(false);
});

test("light: a grey fill inside a card is the fill; no dark-only kind appears", () => {
  const grey = classify("light", { ...SMALL, inside: true, color: hexToRgb("#e2e8f0") });
  expect(grey.kind).toBe("f");
  expect(grey.show).toBe("var(--ios-fill)");
  expect(classify("light", { ...ROW, control: "button", color: WHITE }).kind).toBe("c");
  expect(classify("light", { ...SMALL, color: hexToRgb("#fee2e2") })).toBeNull();
});

test("light: a fixed card is not glass (a backdrop blur would trap its fixed children)", () => {
  const fixed = classify("light", { ...SMALL, position: "fixed", color: hexToRgb("#f1f5f9") });
  expect(fixed.kind).toBe("c");
  expect(fixed.glass).toBe(false);
});

// ── Dark: the iOS Settings look ───────────────────────────────────────────────

test("dark: an outer card is solid #1C1C1E; a floating one is glass, a fixed one is not", () => {
  const card = classify("dark", { ...SMALL, color: hexToRgb("#f8fafc") });
  expect(card.kind).toBe("c");
  expect(card.glass).toBe(false);
  expect(card.show).toBe("var(--ios-card)");

  const absolute = classify("dark", { ...SMALL, position: "absolute", color: WHITE });
  expect(absolute.glass).toBe(true);
  expect(absolute.show).toBe("var(--ios-card-glass)");

  const fixed = classify("dark", { ...SMALL, position: "fixed", color: WHITE });
  expect(fixed.glass).toBe(false);
});

test("dark: an inner card, a field and a button in a card are #2C2C2E; a button alone is 12% white", () => {
  expect(classify("dark", { ...SMALL, inside: true, color: WHITE }).kind).toBe("f");
  expect(classify("dark", { ...SMALL, control: "field", color: WHITE }).kind).toBe("f");
  expect(classify("dark", { ...ROW, inside: true, control: "button", color: WHITE }).kind).toBe("f");

  const alone = classify("dark", { ...ROW, control: "button", color: WHITE });
  expect(alone.kind).toBe("b");
  expect(alone.show).toBe("var(--ios-button)");
  expect(PALETTE.dark.fill).toEqual({ r: 44, g: 44, b: 46, a: 1 });
  expect(PALETTE.dark.card).toEqual({ r: 28, g: 28, b: 30, a: 1 });
});

test("dark: a translucent white panel (a popover) is frosted glass; a faint one is left alone", () => {
  const popover = classify("dark", { ...SMALL, position: "absolute", color: { r: 255, g: 255, b: 255, a: 0.86 } });
  expect(popover.kind).toBe("c");
  expect(popover.glass).toBe(true);
  expect(classify("dark", { ...SMALL, color: { r: 255, g: 255, b: 255, a: 0.3 } })).toBeNull();
});

test("dark: the solid app blues become iOS blue", () => {
  const hit = classify("dark", { ...SMALL, color: hexToRgb("#0ea5e9") });
  expect(hit.kind).toBe("a");
  expect(hit.show).toBe("var(--ios-accent)");
});

test("dark: a pale tint is its hue at 18% when small (a pill), at 10% when large", () => {
  const small = classify("dark", { ...ROW, rect: { width: 60, height: 24 }, color: hexToRgb("#fee2e2") });
  expect(small.kind).toBe("t");
  expect(small.pill).toBe(true);
  expect(small.show.endsWith(", 0.18)")).toBe(true);

  const large = classify("dark", { ...SMALL, color: hexToRgb("#fee2e2") });
  expect(large.kind).toBe("t");
  expect(large.pill).toBe(false);
  expect(large.show.endsWith(", 0.1)")).toBe(true);
});

test("tints keep their hue: a pale red is a red, a pale blue is a blue", () => {
  const red = tintOf(hexToRgb("#fee2e2"), 0.18);
  expect(red.r).toBeGreaterThan(red.g + 100);
  const blue = tintOf(hexToRgb("#dbeafe"), 0.18);
  expect(blue.b).toBeGreaterThan(blue.r + 60);
});

test("dark: a small saturated gradient square is an icon in a solid Apple colour; a wide one is not", () => {
  const icon = classify("dark", {
    ...SMALL, picture: true, color: null, gradient: [hexToRgb("#ef4444"), hexToRgb("#dc2626")],
    rect: { width: 50, height: 50 },
  });
  expect(icon.kind).toBe("i");
  expect(icon.show).toBe("#ff453a");

  const wide = classify("dark", {
    ...SMALL, picture: true, color: null, gradient: [hexToRgb("#ef4444")], rect: { width: 400, height: 100 },
  });
  expect(wide).toBeNull();
});

test("pictures, translucent colours and dark colours are left alone in both modes", () => {
  for (const mode of ["light", "dark"]) {
    expect(classify(mode, { ...SMALL, color: null, picture: true })).toBeNull();
    expect(classify(mode, { ...SMALL, color: { r: 255, g: 255, b: 255, a: 0.3 } })).toBeNull();
    expect(classify(mode, { ...SMALL, color: hexToRgb("#1e293b") })).toBeNull();
  }
});

test("each mode has its own canvas and card, and dark stacks cards on black", () => {
  expect(PALETTE.light.canvas).toEqual({ r: 242, g: 242, b: 247, a: 1 });
  expect(PALETTE.dark.canvas).toEqual({ r: 0, g: 0, b: 0, a: 1 });
});

test("dark: readable text is left alone; primary text gets the label; muted text the secondary grey", () => {
  expect(inkFor(WHITE, CARD_DARK)).toBeNull();
  expect(inkFor({ r: 15, g: 23, b: 42, a: 1 }, CARD_DARK)).toBe("var(--ios-label)"); // slate-900 heading
  expect(inkFor(hexToRgb("#64748b"), CARD_DARK)).toBe("var(--ios-label-3)"); // slate-500 description
  expect(inkFor(null, CARD_DARK)).toBeNull();
});

test("dark: coloured text keeps its hue and gets lighter until it reads", () => {
  const ink = inkFor(hexToRgb("#991b1b"), CARD_DARK); // red-800 on dark: unreadable
  expect(ink).toMatch(/^rgb\(/);
  const c = parseColor(ink);
  expect(c.r).toBeGreaterThan(c.g);
  expect(contrast(c, CARD_DARK)).toBeGreaterThanOrEqual(4.5);
});

test("computed colours are read: rgb and rgba, a pale gradient averages, a picture is skipped", () => {
  expect(parseColor("rgb(242, 242, 247)")).toEqual({ r: 242, g: 242, b: 247, a: 1 });
  expect(parseColor("rgba(255, 255, 255, 0.5)").a).toBe(0.5);
  expect(parseColor("transparent")).toBeNull();

  const pale = fillOf({
    backgroundColor: "rgba(0, 0, 0, 0)",
    backgroundImage: "linear-gradient(rgb(250, 250, 250), rgb(240, 240, 240))",
  });
  expect(pale.picture).toBe(false);
  expect(pale.color.r).toBe(245);

  const dark = fillOf({
    backgroundColor: "rgba(0, 0, 0, 0)",
    backgroundImage: "linear-gradient(rgb(15, 23, 42), rgb(250, 250, 250))",
  });
  expect(dark.picture).toBe(true);
  expect(dark.gradient.length).toBe(2);

  const photo = fillOf({ backgroundColor: "rgb(255, 255, 255)", backgroundImage: 'url("a.png")' });
  expect(photo.picture).toBe(true);
  expect(photo.gradient).toBeNull();
});

// ── The pass on a small DOM ───────────────────────────────────────────────────

const CARD_HTML = `
  <div id="card" style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; position: relative;">
    <span id="title" style="color: #0f172a; font-weight: 900;">Title</span>
    <span id="muted" style="color: #64748b;">Muted</span>
    <span id="alert" style="background: #fee2e2; color: #991b1b; border: 1px solid #fecaca;">3</span>
  </div>`;

test("dark: a card loses its light outline, the title is lighter, the alert keeps a red tint and Apple's red", () => {
  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = CARD_HTML;
  const card = document.getElementById("card");
  const alert = sized(document.getElementById("alert"), 60, 24);
  paintIosTree(card);

  expect(card.getAttribute("data-ios")).toBe("c");
  expect(card.hasAttribute("data-ios-glass")).toBe(false);
  expect(card.style.getPropertyValue("--ios-border").trim()).toBe("transparent");

  expect(document.getElementById("title").getAttribute("data-ios-w")).toBe("title");
  expect(document.getElementById("muted").hasAttribute("data-ios-ink")).toBe(true);

  expect(alert.getAttribute("data-ios")).toBe("t");
  expect(alert.hasAttribute("data-ios-pill")).toBe(true);
  expect(alert.style.getPropertyValue("--ios-border").trim()).toBe("transparent"); // a badge has no outline
  expect(alert.style.getPropertyValue("--ios-ink").trim()).toBe("#ff6961");
});

test("dark: a large critical panel is a 10% red tint with a 25% red outline; a badge has none", () => {
  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = `
    <div id="list" style="background: #ffffff; border-radius: 16px;">
      <div id="panel" style="background: #fee2e2; border: 1px solid #fecaca; border-radius: 16px;">
        <span id="msg" style="color: #991b1b;">OHC expired</span>
      </div>
    </div>`;
  const panel = sized(document.getElementById("panel"), 300, 90);
  paintIosTree(document.getElementById("list"));

  expect(panel.getAttribute("data-ios")).toBe("t");
  expect(panel.hasAttribute("data-ios-pill")).toBe(false);
  expect(panel.style.getPropertyValue("--ios-bg").trim()).toMatch(/, 0\.1\)$/);
  expect(panel.style.getPropertyValue("--ios-border").trim()).toMatch(/^rgba\(/);
});

test("dark: list rows keep a horizontal hairline; vertical cell lines are dropped", () => {
  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = `
    <div id="list" style="background: #ffffff; border-radius: 16px;">
      <div id="row" style="border-bottom: 1px solid #e2e8f0; display: grid;">
        <div id="cell" style="border-left: 1px solid #e2e8f0;">A</div>
      </div>
    </div>`;
  paintIosTree(document.getElementById("list"));

  expect(document.getElementById("row").style.getPropertyValue("--ios-border").trim()).toBe("var(--ios-hairline)");
  expect(document.getElementById("cell").style.getPropertyValue("--ios-border").trim()).toBe("transparent");
});

test("dark: a transparent row is kept transparent, and its text reads on the card behind it", () => {
  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = `
    <div id="list" style="background: #ffffff; border-radius: 16px;">
      <div id="row" style="display: grid;">
        <div id="cell" style="color: #0f172a; padding: 10px;">Text</div>
      </div>
    </div>`;
  paintIosTree(document.getElementById("list"));

  const row = document.getElementById("row");
  expect(row.getAttribute("data-ios")).toBe("x");
  expect(row.style.getPropertyValue("--ios-bg").trim()).toBe("transparent");
  expect(document.getElementById("cell").style.getPropertyValue("--ios-ink").trim()).toBe("var(--ios-label)");
});

test("dark: heavy text is lightened; regular text is left alone", () => {
  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = `
    <div id="card" style="background: #ffffff; border-radius: 16px;">
      <span id="black" style="font-weight: 900; color: #ffffff;">Title</span>
      <span id="bold" style="font-weight: 800; color: #ffffff;">Label</span>
      <span id="plain" style="font-weight: 400; color: #ffffff;">Body</span>
    </div>`;
  paintIosTree(document.getElementById("card"));

  expect(document.getElementById("black").getAttribute("data-ios-w")).toBe("title");
  expect(document.getElementById("bold").getAttribute("data-ios-w")).toBe("strong");
  expect(document.getElementById("plain").hasAttribute("data-ios-w")).toBe(false);
});

test("light: the same DOM gets no dark marks at all", () => {
  document.documentElement.setAttribute("data-theme", "light");
  document.body.innerHTML = CARD_HTML;
  paintIosTree(document.getElementById("card"));

  const card = document.getElementById("card");
  expect(card.getAttribute("data-ios")).toBe("c");
  expect(card.hasAttribute("data-ios-border")).toBe(false);
  expect(document.getElementById("title").hasAttribute("data-ios-w")).toBe(false);
  expect(document.getElementById("alert").getAttribute("data-ios")).toBeNull();
  expect(document.querySelector('[data-ios="x"]')).toBeNull();
});

test("a glass panel with a fixed child stays solid: a backdrop blur would trap the fixed child", () => {
  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = `
    <div id="pop" style="position: absolute; background: rgba(255, 255, 255, 0.86);">
      <div id="modal" style="position: fixed; top: 0;">Dialog</div>
    </div>`;
  paintIosTree(document.getElementById("pop"));

  const pop = document.getElementById("pop");
  expect(pop.getAttribute("data-ios")).toBe("c");
  expect(pop.hasAttribute("data-ios-glass")).toBe(false);
  expect(pop.style.getPropertyValue("--ios-bg").trim()).toBe("var(--ios-card)");
});

test("an export of a dark page is painted light, in the copy's own document", () => {
  const frame = document.createElement("iframe");
  document.body.appendChild(frame);
  const copy = frame.contentDocument;
  copy.documentElement.setAttribute("data-theme", "dark");
  copy.body.innerHTML = CARD_HTML;
  paintIosTree(copy.getElementById("card"));
  expect(copy.getElementById("title").getAttribute("data-ios-w")).toBe("title");

  paintLightCopy(copy);

  expect(copy.documentElement.getAttribute("data-theme")).toBe("light");
  const card = copy.getElementById("card");
  expect(card.getAttribute("data-ios")).toBe("c");
  expect(card.hasAttribute("data-ios-glass")).toBe(true); // a light outer card is glass
  expect(copy.getElementById("title").hasAttribute("data-ios-w")).toBe(false);
  expect(card.style.getPropertyValue("--ios-border")).toBe("");
  frame.remove();
});

test("printing is light: a dark page turns light for the print, and dark again after it", () => {
  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = CARD_HTML;
  paintIosTree(document.getElementById("card"));
  expect(document.getElementById("title").getAttribute("data-ios-w")).toBe("title");

  lightForPrint();
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  expect(document.getElementById("title").hasAttribute("data-ios-w")).toBe(false);
  expect(document.getElementById("card").hasAttribute("data-ios-glass")).toBe(true);

  restoreAfterPrint();
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  expect(document.getElementById("title").getAttribute("data-ios-w")).toBe("title");
});

test("a print with nothing to restore changes nothing, and a light page is not switched", () => {
  document.documentElement.setAttribute("data-theme", "light");
  document.body.innerHTML = CARD_HTML;
  restoreAfterPrint();
  lightForPrint();
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  restoreAfterPrint();
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
});

test("colour transitions are held while the pass reads, movement is not, and both come back", () => {
  expect(withoutColour("all")).toMatch(/^transform/);
  expect(withoutColour("all")).not.toMatch(/background|color/);
  expect(withoutColour("transform, background-color, opacity")).toBe("transform, --ios-still, opacity");
  expect(withoutColour("transform")).toBeNull();

  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = `<div id="a" style="background-color: #ffffff; transition-property: background-color; transition-duration: 0.3s">x</div>`;
  const a = sized(document.getElementById("a"), 300, 120);
  paintIosTree(a);
  expect(a.getAttribute("data-ios")).toBe("c");
  expect(a.style.getPropertyValue("transition-property")).toBe("background-color");
});
