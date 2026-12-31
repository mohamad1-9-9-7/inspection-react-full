// The iOS pass: which colours it moves, and to what, in light and dark. The DOM pass
// itself runs in the browser; these tests cover the rules it decides with.
import {
  classifyIos, contrast, fillOf, hexToRgb, inkFor, isAccent, isNeutralLight, isWhite, PALETTE, parseColor,
} from "./iosSurfaces";

const BIG = { rect: { width: 1200, height: 900 }, depth: 2, vw: 1280, vh: 900, position: "static", picture: false };
const SMALL = { rect: { width: 300, height: 120 }, depth: 9, vw: 1280, vh: 900, position: "static", picture: false };

function classify(mode, extra) {
  return classifyIos({ mode, inside: false, ...extra });
}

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

test("a page wrapper is the canvas; an outer card is frosted glass, an inner one is the card", () => {
  const page = classify("light", { ...BIG, color: hexToRgb("#f0f4f8") });
  expect(page.kind).toBe("p");
  expect(page.show).toBe("var(--ios-canvas)");

  const card = classify("light", { ...SMALL, color: hexToRgb("#f8fafc") });
  expect(card.kind).toBe("c");
  expect(card.glass).toBe(true);
  expect(card.show).toBe("var(--ios-card-glass)");

  const inner = classify("light", { ...SMALL, inside: true, color: hexToRgb("#ffffff") });
  expect(inner.kind).toBe("c");
  expect(inner.glass).toBe(false);
});

test("a grey fill inside a card is the fill, a white one stays the card", () => {
  const grey = classify("light", { ...SMALL, inside: true, color: hexToRgb("#e2e8f0") });
  expect(grey.kind).toBe("f");
  expect(grey.show).toBe("var(--ios-fill)");
});

test("the solid app blues become iOS blue in both modes", () => {
  const hit = classify("dark", { ...SMALL, color: hexToRgb("#0ea5e9") });
  expect(hit.kind).toBe("a");
  expect(hit.show).toBe("var(--ios-accent)");
});

test("pale status tints keep their colour in light, and take a dimmed hue in dark", () => {
  const amber = hexToRgb("#fef3c7");
  expect(classify("light", { ...SMALL, color: amber })).toBeNull();

  const dark = classify("dark", { ...SMALL, color: amber });
  expect(dark.kind).toBe("t");
  expect(dark.show).toBe("rgba(254, 243, 199, 0.18)");
});

test("pictures, translucent colours and dark colours are left alone in both modes", () => {
  for (const mode of ["light", "dark"]) {
    expect(classify(mode, { ...SMALL, color: null, picture: true })).toBeNull();
    expect(classify(mode, { ...SMALL, color: { r: 255, g: 255, b: 255, a: 0.5 } })).toBeNull();
    expect(classify(mode, { ...SMALL, color: hexToRgb("#1e293b") })).toBeNull();
  }
});

test("floating light panels (fixed, sticky, absolute) are cards", () => {
  for (const position of ["fixed", "sticky", "absolute"]) {
    const hit = classify("light", { ...SMALL, position, color: hexToRgb("#f1f5f9") });
    expect(hit.kind).toBe("c");
  }
});

test("each mode has its own canvas and card, and dark stacks cards on black", () => {
  expect(PALETTE.light.canvas).toEqual({ r: 242, g: 242, b: 247, a: 1 });
  expect(PALETTE.dark.canvas).toEqual({ r: 0, g: 0, b: 0, a: 1 });
  expect(PALETTE.dark.card).toEqual({ r: 28, g: 28, b: 30, a: 1 });
});

test("dark mode: dark text on a dark surface gets the light ink; readable text is left alone", () => {
  const dark = { r: 28, g: 28, b: 30, a: 1 };
  expect(inkFor({ r: 15, g: 23, b: 42, a: 1 }, dark)).toBe("var(--ios-label)");
  expect(inkFor({ r: 255, g: 255, b: 255, a: 1 }, dark)).toBeNull();
  expect(contrast({ r: 255, g: 255, b: 255, a: 1 }, dark)).toBeGreaterThan(4.5);
  expect(inkFor(null, dark)).toBeNull();
});

test("computed colours are read: rgb and rgba, a pale gradient averages, a picture or dark gradient is skipped", () => {
  expect(parseColor("rgb(242, 242, 247)")).toEqual({ r: 242, g: 242, b: 247, a: 1 });
  expect(parseColor("rgba(255, 255, 255, 0.5)").a).toBe(0.5);
  expect(parseColor("transparent")).toBeNull();

  const pale = fillOf({ backgroundColor: "rgba(0, 0, 0, 0)", backgroundImage: "linear-gradient(rgb(250, 250, 250), rgb(240, 240, 240))" });
  expect(pale.picture).toBe(false);
  expect(pale.color.r).toBe(245);

  const dark = fillOf({ backgroundColor: "rgba(0, 0, 0, 0)", backgroundImage: "linear-gradient(rgb(15, 23, 42), rgb(250, 250, 250))" });
  expect(dark.picture).toBe(true);

  const photo = fillOf({ backgroundColor: "rgb(255, 255, 255)", backgroundImage: 'url("a.png")' });
  expect(photo.picture).toBe(true);
});
