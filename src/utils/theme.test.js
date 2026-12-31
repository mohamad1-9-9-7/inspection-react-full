// The theme choice: saved in this browser, applied to <html>. Each glass look covers every page.
import {
  applyTheme,
  GLASS_LOOK_ATTR,
  getTheme,
  isGlassTheme,
  normalizeTheme,
  setTheme,
  THEME_KEY,
} from "./theme";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute(GLASS_LOOK_ATTR);
});

test("only the six looks are accepted; anything else is day", () => {
  expect(normalizeTheme("light")).toBe("light");
  expect(normalizeTheme("dark")).toBe("dark");
  expect(normalizeTheme("glass")).toBe("glass");
  expect(normalizeTheme("ice")).toBe("ice");
  expect(normalizeTheme("crystal")).toBe("crystal");
  expect(normalizeTheme("ios")).toBe("ios");
  expect(normalizeTheme("neon")).toBe("light");
  expect(normalizeTheme(undefined)).toBe("light");
});

test("glass, ice and crystal are glass looks; day and night are not", () => {
  expect(isGlassTheme("glass")).toBe(true);
  expect(isGlassTheme("ice")).toBe(true);
  expect(isGlassTheme("crystal")).toBe(true);
  expect(isGlassTheme("light")).toBe(false);
  expect(isGlassTheme("dark")).toBe(false);
});

test("setTheme saves the choice, applies it and announces it", () => {
  const seen = [];
  const onChange = (e) => seen.push(e.detail);
  window.addEventListener("app:theme-changed", onChange);
  setTheme("glass");
  window.removeEventListener("app:theme-changed", onChange);

  expect(localStorage.getItem(THEME_KEY)).toBe("glass");
  expect(getTheme()).toBe("glass");
  expect(document.documentElement.getAttribute("data-theme")).toBe("glass");
  expect(document.documentElement.getAttribute(GLASS_LOOK_ATTR)).toBe("warm");
  expect(seen).toEqual(["glass"]);
});

test("Frosted Ice is the glass theme with the ice look, and day drops the look", () => {
  setTheme("ice");
  expect(getTheme()).toBe("ice");
  expect(document.documentElement.getAttribute("data-theme")).toBe("glass");
  expect(document.documentElement.getAttribute(GLASS_LOOK_ATTR)).toBe("ice");

  setTheme("light");
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  expect(document.documentElement.hasAttribute(GLASS_LOOK_ATTR)).toBe(false);
});

test("Deep Crystal is the glass theme with the crystal look", () => {
  setTheme("crystal");
  expect(getTheme()).toBe("crystal");
  expect(document.documentElement.getAttribute("data-theme")).toBe("glass");
  expect(document.documentElement.getAttribute(GLASS_LOOK_ATTR)).toBe("crystal");
});

test("iOS is its own look on <html data-theme=\"ios\">, with no glass look attribute", () => {
  setTheme("crystal");
  setTheme("ios");
  expect(getTheme()).toBe("ios");
  expect(isGlassTheme("ios")).toBe(false);
  expect(document.documentElement.getAttribute("data-theme")).toBe("ios");
  expect(document.documentElement.hasAttribute(GLASS_LOOK_ATTR)).toBe(false);
});

test("a night choice saved earlier still works; a bad stored value falls back to day", () => {
  localStorage.setItem(THEME_KEY, "dark");
  expect(getTheme()).toBe("dark");
  localStorage.setItem(THEME_KEY, "bogus");
  expect(getTheme()).toBe("light");
  applyTheme();
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
});

test("the saved glass look is applied at start-up, with no page check", () => {
  localStorage.setItem(THEME_KEY, "crystal");
  applyTheme();
  expect(document.documentElement.getAttribute("data-theme")).toBe("glass");
  expect(document.documentElement.getAttribute(GLASS_LOOK_ATTR)).toBe("crystal");
});
