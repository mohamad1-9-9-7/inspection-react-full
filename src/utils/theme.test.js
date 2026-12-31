// The look is iOS on every page, by default, whatever was saved before.
import { applyTheme, THEME } from "./theme";

beforeEach(() => {
  document.documentElement.removeAttribute("data-theme");
});

test("iOS is the one look", () => {
  expect(THEME).toBe("ios");
});

test("applying the theme sets iOS on <html>, also over an old saved look", () => {
  document.documentElement.setAttribute("data-theme", "dark");
  applyTheme();
  expect(document.documentElement.getAttribute("data-theme")).toBe("ios");
});
