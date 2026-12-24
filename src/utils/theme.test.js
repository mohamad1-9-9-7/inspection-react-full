// The theme choice: saved in this browser, applied to <html>, glass only on its pages.
import {
  applyGlassPage,
  applyTheme,
  GLASS_PAGE_ATTR,
  getTheme,
  isGlassPage,
  normalizeTheme,
  setTheme,
  THEME_KEY,
} from "./theme";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute(GLASS_PAGE_ATTR);
});

test("only the three looks are accepted; anything else is day", () => {
  expect(normalizeTheme("light")).toBe("light");
  expect(normalizeTheme("dark")).toBe("dark");
  expect(normalizeTheme("glass")).toBe("glass");
  expect(normalizeTheme("neon")).toBe("light");
  expect(normalizeTheme(undefined)).toBe("light");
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
  expect(seen).toEqual(["glass"]);
});

test("a night choice saved earlier still works; a bad stored value falls back to day", () => {
  localStorage.setItem(THEME_KEY, "dark");
  expect(getTheme()).toBe("dark");
  localStorage.setItem(THEME_KEY, "bogus");
  expect(getTheme()).toBe("light");
  applyTheme();
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
});

test("glass is scoped to the home page", () => {
  expect(isGlassPage("/named-dashboard")).toBe(true);
  expect(isGlassPage("/settings")).toBe(false);

  applyGlassPage(true);
  expect(document.documentElement.hasAttribute(GLASS_PAGE_ATTR)).toBe(true);
  applyGlassPage(false);
  expect(document.documentElement.hasAttribute(GLASS_PAGE_ATTR)).toBe(false);
});
