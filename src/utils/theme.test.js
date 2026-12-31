// The look: iOS in light or dark. The choice is saved here; with none saved, the device decides.
import { applyTheme, getTheme, normalizeMode, setTheme, systemMode, THEME_KEY } from "./theme";

function deviceDark(dark) {
  window.matchMedia = jest.fn(() => ({ matches: dark, addEventListener() {}, removeEventListener() {} }));
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  deviceDark(false);
});

test("only light and dark are modes; anything else is not", () => {
  expect(normalizeMode("light")).toBe("light");
  expect(normalizeMode("dark")).toBe("dark");
  expect(normalizeMode("glass")).toBeNull();
  expect(normalizeMode(undefined)).toBeNull();
});

test("with no choice saved, the device's setting decides", () => {
  expect(getTheme()).toBe("light");
  deviceDark(true);
  expect(systemMode()).toBe("dark");
  expect(getTheme()).toBe("dark");
});

test("a saved choice wins over the device; an old saved look falls back to the device", () => {
  deviceDark(true);
  localStorage.setItem(THEME_KEY, "light");
  expect(getTheme()).toBe("light");
  localStorage.setItem(THEME_KEY, "glass");
  expect(getTheme()).toBe("dark");
});

test("setTheme saves the mode, applies it on <html> and announces it", () => {
  const seen = [];
  const onChange = (e) => seen.push(e.detail);
  window.addEventListener("app:theme-changed", onChange);
  setTheme("dark");
  window.removeEventListener("app:theme-changed", onChange);

  expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  expect(seen).toEqual(["dark"]);
});

test("applyTheme puts the mode on <html> at start-up", () => {
  localStorage.setItem(THEME_KEY, "dark");
  applyTheme();
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
});
