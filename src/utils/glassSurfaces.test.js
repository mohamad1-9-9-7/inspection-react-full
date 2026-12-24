import {
  classifySurface,
  contrast,
  fillOf,
  inkFor,
  INK_ATTR,
  LOOKS,
  over,
  paintFor,
  paintTree,
  parseColor,
  startGlassSurfaces,
  stopGlassSurfaces,
  SURFACE_ATTR,
} from "./glassSurfaces";
import { GLASS_LOOK_ATTR } from "./theme";

const WHITE = { r: 255, g: 255, b: 255, a: 1 };
const BLACK = { r: 0, g: 0, b: 0, a: 1 };
const DARK_NAVY = { r: 15, g: 23, b: 42, a: 1 };
const SLATE_600 = { r: 100, g: 116, b: 139, a: 1 };

function setLook(look) {
  document.documentElement.setAttribute("data-theme", "glass");
  document.documentElement.setAttribute(GLASS_LOOK_ATTR, look);
}

beforeEach(() => {
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute(GLASS_LOOK_ATTR);
});

describe("colour maths", () => {
  test("parseColor reads rgb, rgba and percent alpha, and rejects anything else", () => {
    expect(parseColor("rgb(255, 255, 255)")).toEqual(WHITE);
    expect(parseColor("rgba(15, 23, 42, 0.5)")).toEqual({ r: 15, g: 23, b: 42, a: 0.5 });
    expect(parseColor("rgba(0, 0, 0, 50%)")).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(parseColor("rgba(0, 0, 0, 0)").a).toBe(0);
    expect(parseColor("")).toBeNull();
    expect(parseColor("linear-gradient(red, blue)")).toBeNull();
  });

  test("over lays a translucent colour on an opaque one", () => {
    expect(over({ r: 255, g: 255, b: 255, a: 0.5 }, BLACK)).toEqual({ r: 127.5, g: 127.5, b: 127.5, a: 1 });
  });

  test("contrast is 21:1 for black on white and 1:1 for a colour on itself", () => {
    expect(contrast(BLACK, WHITE)).toBeCloseTo(21, 0);
    expect(contrast(SLATE_600, SLATE_600)).toBeCloseTo(1, 5);
  });

  test("fillOf: a pale gradient counts as a light surface; a dark or picture background does not", () => {
    const none = (color) => ({ backgroundColor: color, backgroundImage: "none" });
    expect(fillOf(none("rgb(255, 255, 255)"))).toEqual({ color: WHITE, picture: false });
    const pale = fillOf({
      backgroundColor: "rgba(0, 0, 0, 0)",
      backgroundImage: "linear-gradient(rgb(224, 242, 254), rgb(255, 255, 255))",
    });
    expect(pale.picture).toBe(false);
    expect(pale.color.r).toBeCloseTo(239.5, 5);
    expect(fillOf({ backgroundColor: "rgba(0, 0, 0, 0)", backgroundImage: "linear-gradient(rgb(15, 23, 42), rgb(255, 255, 255))" }).picture).toBe(true);
    expect(fillOf({ backgroundColor: "rgba(0, 0, 0, 0)", backgroundImage: 'url("a.png")' }).picture).toBe(true);
    expect(fillOf({ backgroundColor: "rgba(0, 0, 0, 0)", backgroundImage: "linear-gradient(rgba(255, 255, 255, 0.2), rgba(255, 255, 255, 0.2))" }).picture).toBe(true);
  });
});

describe("what gets painted", () => {
  const info = (over = {}) => ({
    color: WHITE, hasImage: false, position: "static", rect: null, depth: 3, vw: 1024, vh: 768, ...over,
  });

  test("a light opaque card is a surface", () => {
    expect(classifySurface(LOOKS.warm, info())).toBe("surface");
  });

  test("dark, see-through, pictured and fixed backgrounds are left alone", () => {
    expect(classifySurface(LOOKS.warm, info({ color: DARK_NAVY }))).toBeNull();
    expect(classifySurface(LOOKS.warm, info({ color: { ...WHITE, a: 0.5 } }))).toBeNull();
    expect(classifySurface(LOOKS.warm, info({ hasImage: true }))).toBeNull();
    expect(classifySurface(LOOKS.warm, info({ position: "fixed" }))).toBeNull();
  });

  test("sticky, absolute and fixed surfaces stay opaque: left as they are in warm, solid in Deep Crystal", () => {
    expect(classifySurface(LOOKS.warm, info({ position: "sticky" }))).toBeNull();
    expect(classifySurface(LOOKS.ice, info({ position: "absolute" }))).toBeNull();
    expect(classifySurface(LOOKS.ice, info({ position: "fixed" }))).toBeNull();
    expect(classifySurface(LOOKS.crystal, info({ position: "sticky" }))).toBe("solid");
    expect(classifySurface(LOOKS.crystal, info({ position: "fixed" }))).toBe("solid");
  });

  test("a large light wrapper near the top is a page; a deep one is just a surface", () => {
    const big = { width: 900, height: 600 };
    expect(classifySurface(LOOKS.warm, info({ rect: big }))).toBe("page");
    expect(classifySurface(LOOKS.warm, info({ rect: big, depth: 9 }))).toBe("surface");
  });

  test("Deep Crystal paints surfaces as dark glass and pages almost clear", () => {
    expect(paintFor(LOOKS.crystal, "surface", WHITE).a).toBe(LOOKS.crystal.surface);
    expect(paintFor(LOOKS.crystal, "page", WHITE).a).toBe(LOOKS.crystal.page);
    expect(paintFor(LOOKS.crystal, "solid", WHITE).a).toBe(1);
  });

  test("text is fixed only when it is unreadable (under 3:1), and gets the better of dark or light", () => {
    expect(inkFor(WHITE, LOOKS.warm.base)).toEqual({ r: 15, g: 23, b: 42, a: 1 });
    expect(inkFor(DARK_NAVY, LOOKS.crystal.base)).toEqual({ r: 248, g: 250, b: 252, a: 1 });
    // The muted slate text on white is about 4.8:1: the owner chose to leave it.
    expect(inkFor(SLATE_600, WHITE)).toBeNull();
  });
});

describe("painting the page", () => {
  test("marks a light card and makes its white text readable on the glass look", () => {
    setLook("warm");
    document.body.innerHTML =
      '<div id="card" style="background-color: rgb(255, 255, 255)">' +
      '<span id="t" style="color: rgb(255, 255, 255)">hi</span></div>';
    paintTree(document.body);
    expect(document.getElementById("card").getAttribute(SURFACE_ATTR)).toBe("s");
    expect(document.getElementById("t").getAttribute(INK_ATTR)).toBe("1");
  });

  test("leaves dark and see-through surfaces unmarked", () => {
    setLook("warm");
    document.body.innerHTML =
      '<div id="dark" style="background-color: rgb(15, 23, 42)"></div>' +
      '<div id="glass" style="background-color: rgba(255, 255, 255, 0.5)"></div>';
    paintTree(document.body);
    expect(document.getElementById("dark").hasAttribute(SURFACE_ATTR)).toBe(false);
    expect(document.getElementById("glass").hasAttribute(SURFACE_ATTR)).toBe(false);
  });

  test("warm keeps a fixed panel and everything inside it as it is", () => {
    setLook("warm");
    document.body.innerHTML =
      '<div id="panel" style="position: fixed; background-color: rgb(255, 255, 255)">' +
      '<div id="row" style="background-color: rgb(254, 242, 242)"></div></div>';
    paintTree(document.body);
    expect(document.getElementById("panel").hasAttribute(SURFACE_ATTR)).toBe(false);
    expect(document.getElementById("row").hasAttribute(SURFACE_ATTR)).toBe(false);
  });

  test("Deep Crystal darkens a fixed sidebar and the top-right badges, but keeps the pop-up panels light", () => {
    setLook("crystal");
    document.body.innerHTML =
      '<aside id="side" style="position: fixed; background-color: rgb(255, 255, 255)">' +
      '<div id="row" style="background-color: rgb(254, 242, 242)"></div></aside>' +
      '<div class="top-tools"><span id="badge" style="background-color: rgb(255, 241, 242)"></span>' +
      '<div class="abl-panel"><div id="pop" style="background-color: rgb(255, 255, 255)"></div></div></div>';
    paintTree(document.body);
    expect(document.getElementById("side").getAttribute(SURFACE_ATTR)).toBe("s");
    expect(document.getElementById("row").getAttribute(SURFACE_ATTR)).toBe("s");
    expect(document.getElementById("badge").getAttribute(SURFACE_ATTR)).toBe("s");
    expect(document.getElementById("pop").hasAttribute(SURFACE_ATTR)).toBe(false);
  });

  test("a page-sized light wrapper is marked as a page", () => {
    setLook("warm");
    document.body.innerHTML = '<div id="page" style="background-color: rgb(244, 248, 253)"></div>';
    const page = document.getElementById("page");
    page.getBoundingClientRect = () => ({ width: 1000, height: 900 });
    paintTree(document.body);
    expect(page.getAttribute(SURFACE_ATTR)).toBe("p");
  });

  test("Deep Crystal marks a light card and its dark text", () => {
    setLook("crystal");
    document.body.innerHTML =
      '<div id="card" style="background-color: rgb(241, 245, 249)">' +
      '<p id="t" style="color: rgb(15, 23, 42)">row</p></div>';
    paintTree(document.body);
    expect(document.getElementById("card").getAttribute(SURFACE_ATTR)).toBe("s");
    expect(document.getElementById("t").getAttribute(INK_ATTR)).toBe("1");
  });

  test("a colour still fading is settled before it is read; movement keeps running", () => {
    setLook("warm");
    document.body.innerHTML = '<div id="card" style="background-color: rgb(255, 255, 255)"></div>';
    const fade = { transitionProperty: "background-color", cancel: jest.fn() };
    const move = { transitionProperty: "transform", cancel: jest.fn() };
    document.body.getAnimations = () => [fade, move];
    paintTree(document.body);
    delete document.body.getAnimations;
    expect(fade.cancel).toHaveBeenCalledTimes(1);
    expect(move.cancel).not.toHaveBeenCalled();
    expect(document.getElementById("card").getAttribute(SURFACE_ATTR)).toBe("s");
  });

  test("the html and body elements are never marked", () => {
    setLook("warm");
    document.body.style.backgroundColor = "rgb(255, 255, 255)";
    paintTree(document.body);
    expect(document.body.hasAttribute(SURFACE_ATTR)).toBe(false);
  });

  test("nothing is marked in day or night mode", () => {
    document.documentElement.setAttribute("data-theme", "light");
    document.body.innerHTML = '<div id="card" style="background-color: rgb(255, 255, 255)"></div>';
    paintTree(document.body);
    expect(document.getElementById("card").hasAttribute(SURFACE_ATTR)).toBe(false);
  });
});

describe("the pass follows the page as it changes", () => {
  // Stop the observer and its listeners, or they run after jsdom has closed.
  afterEach(() => stopGlassSurfaces());

  test("a panel shown by the hidden attribute, and a tab selected by aria-selected, are painted again", async () => {
    setLook("crystal");
    startGlassSurfaces();
    const style = document.createElement("style");
    style.textContent =
      "#panel[hidden] { display: none; }" +
      " #card, #tab { background-color: rgb(255, 255, 255); }" +
      ' #tab[aria-selected="true"] { background-color: rgb(15, 23, 42); }';
    document.head.appendChild(style);
    document.body.innerHTML =
      '<section id="panel" hidden><div id="card"><span>row</span></div></section>' +
      '<div id="tab" aria-selected="false">tab</div>';
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    await settle();
    expect(document.getElementById("card").hasAttribute(SURFACE_ATTR)).toBe(false); // not shown yet
    expect(document.getElementById("tab").getAttribute(SURFACE_ATTR)).toBe("s");
    document.getElementById("panel").hidden = false;
    document.getElementById("tab").setAttribute("aria-selected", "true");
    await settle();
    expect(document.getElementById("card").getAttribute(SURFACE_ATTR)).toBe("s");
    expect(document.getElementById("tab").hasAttribute(SURFACE_ATTR)).toBe(false); // the dark selected colour shows
    style.remove();
  });
});
