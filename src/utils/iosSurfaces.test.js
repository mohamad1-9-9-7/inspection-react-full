// The iOS pass: which colours it moves, and to what. The DOM pass itself runs in the
// browser; these tests cover the rules it decides with.
import { classifyIos, fillOf, hexToRgb, IOS, isAccent, isNeutralLight, isWhite, parseColor } from "./iosSurfaces";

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

const WHITE = { r: 255, g: 255, b: 255, a: 1 };
const CANVAS = IOS.canvas;
const BIG = { position: "static", rect: { width: 1200, height: 900 }, depth: 2, vw: 1280, vh: 900 };

test("grey and white neutrals are light surfaces; tints and dark colours are not", () => {
  expect(isNeutralLight(hexToRgb("#f8fafc"))).toBe(true); // slate-50
  expect(isNeutralLight(hexToRgb("#e2e8f0"))).toBe(true); // slate-200
  expect(isNeutralLight(hexToRgb("#ffffff"))).toBe(true);
  expect(isNeutralLight(hexToRgb("#f0f9ff"))).toBe(false); // sky tint keeps its colour
  expect(isNeutralLight(hexToRgb("#fef3c7"))).toBe(false); // amber tint
  expect(isNeutralLight(hexToRgb("#1e293b"))).toBe(false); // dark slate
});

test("the app's solid blues are the accent; their tints are not", () => {
  expect(isAccent(hexToRgb("#0ea5e9"))).toBe(true);
  expect(isAccent(hexToRgb("#2563eb"))).toBe(true);
  expect(isAccent(hexToRgb("#e0f2fe"))).toBe(false);
});

test("a light neutral page wrapper becomes the grey canvas", () => {
  const hit = classifyIos({ ...BIG, color: hexToRgb("#f0f4f8"), picture: false, below: CANVAS });
  expect(hit.kind).toBe("p");
  expect(hit.color).toEqual(IOS.canvas);
});

test("a light neutral card on the canvas becomes white", () => {
  const hit = classifyIos({
    color: hexToRgb("#f8fafc"), picture: false, position: "static", rect: { width: 300, height: 120 },
    depth: 9, vw: 1280, vh: 900, below: CANVAS,
  });
  expect(hit.kind).toBe("c");
  expect(hit.color).toEqual(IOS.card);
});

test("a grey fill inside a white card becomes the secondary grey, a white one stays white", () => {
  const grey = classifyIos({
    color: hexToRgb("#e2e8f0"), picture: false, position: "static", rect: { width: 80, height: 20 },
    depth: 12, vw: 1280, vh: 900, below: WHITE,
  });
  expect(grey.kind).toBe("f");
  expect(grey.color).toEqual(IOS.fill);

  const white = classifyIos({
    color: hexToRgb("#ffffff"), picture: false, position: "static", rect: { width: 80, height: 20 },
    depth: 12, vw: 1280, vh: 900, below: WHITE,
  });
  expect(white.kind).toBe("c");
});

test("solid app blues move to iOS blue; pictures, gradients and translucent colours are left alone", () => {
  const accent = classifyIos({ color: hexToRgb("#0ea5e9"), picture: false, position: "static", rect: null, depth: 5, vw: 1280, vh: 900, below: WHITE });
  expect(accent).toEqual({ kind: "a", color: IOS.accent });

  expect(classifyIos({ color: null, picture: true, position: "static", rect: null, depth: 5, vw: 1280, vh: 900, below: CANVAS })).toBeNull();
  expect(classifyIos({ color: { r: 255, g: 255, b: 255, a: 0.5 }, picture: false, position: "static", rect: null, depth: 5, vw: 1280, vh: 900, below: CANVAS })).toBeNull();
  expect(classifyIos({ color: hexToRgb("#ef4444"), picture: false, position: "static", rect: null, depth: 5, vw: 1280, vh: 900, below: CANVAS })).toBeNull();
});

test("floating light panels (fixed, sticky, absolute) become white cards", () => {
  for (const position of ["fixed", "sticky", "absolute"]) {
    const hit = classifyIos({ color: hexToRgb("#f1f5f9"), picture: false, position, rect: null, depth: 3, vw: 1280, vh: 900, below: CANVAS });
    expect(hit).toEqual({ kind: "c", color: IOS.card });
  }
});

test("white test is by channel, not by luminance", () => {
  expect(isWhite(hexToRgb("#fafafa"))).toBe(true);
  expect(isWhite(hexToRgb("#f2f2f7"))).toBe(false);
});
