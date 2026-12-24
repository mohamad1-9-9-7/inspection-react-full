/* eslint-disable testing-library/no-unnecessary-act -- plain React act(), no Testing Library here */
// The glass scope follows the route and the saved theme (glass, ice and crystal alike).
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { MemoryRouter } from "react-router-dom";
import ThemeScope from "./ThemeScope";
import { applyTheme, GLASS_LOOK_ATTR, GLASS_PAGE_ATTR, setTheme } from "../utils/theme";

global.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function mount(path) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[path]}>
        <ThemeScope />
      </MemoryRouter>
    );
  });
}

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute(GLASS_PAGE_ATTR);
  document.documentElement.removeAttribute(GLASS_LOOK_ATTR);
});

test("glass is on at the home page, and follows a change of theme", () => {
  localStorage.setItem("ui_theme", "glass");
  mount("/named-dashboard");
  expect(document.documentElement.hasAttribute(GLASS_PAGE_ATTR)).toBe(true);

  act(() => setTheme("light"));
  expect(document.documentElement.hasAttribute(GLASS_PAGE_ATTR)).toBe(false);
});

test("Frosted Ice is on at the home page, with the ice look applied at start", () => {
  localStorage.setItem("ui_theme", "ice");
  applyTheme(); // index.js does this before the first paint
  mount("/named-dashboard");
  expect(document.documentElement.hasAttribute(GLASS_PAGE_ATTR)).toBe(true);
  expect(document.documentElement.getAttribute(GLASS_LOOK_ATTR)).toBe("ice");
});

test("Deep Crystal is on at the home page, with the crystal look applied at start", () => {
  localStorage.setItem("ui_theme", "crystal");
  applyTheme(); // index.js does this before the first paint
  mount("/named-dashboard");
  expect(document.documentElement.hasAttribute(GLASS_PAGE_ATTR)).toBe(true);
  expect(document.documentElement.getAttribute(GLASS_LOOK_ATTR)).toBe("crystal");
});

test("any other page never gets the glass scope", () => {
  localStorage.setItem("ui_theme", "glass");
  mount("/settings");
  expect(document.documentElement.hasAttribute(GLASS_PAGE_ATTR)).toBe(false);
});
