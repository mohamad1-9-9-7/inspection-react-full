/* eslint-disable testing-library/no-unnecessary-act -- plain React act(), no Testing Library here */
// The Themes card lists day, night, glass, frosted ice and deep crystal, and picks the one clicked.
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import ThemeCard from "./ThemeCard";
import { GLASS_LOOK_ATTR, GLASS_PAGE_ATTR, THEME_KEY } from "../../../utils/theme";

global.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function mount() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(<ThemeCard />);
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

test("the card lists day, night, glass, frosted ice and deep crystal, and picks the one clicked", () => {
  mount();
  const tiles = host.querySelectorAll("button[aria-pressed]");
  expect(tiles.length).toBe(5);

  act(() => {
    tiles[2].click();
  });

  expect(localStorage.getItem(THEME_KEY)).toBe("glass");
  expect(document.documentElement.getAttribute("data-theme")).toBe("glass");
  const pressed = host.querySelectorAll('button[aria-pressed="true"]');
  expect(pressed.length).toBe(1);
  expect(pressed[0].textContent).toContain("Glass");
  expect(host.textContent).toContain("Open the home page to see them.");
});

test("Frosted Ice is a glass look with the ice variant", () => {
  mount();
  act(() => {
    host.querySelectorAll("button[aria-pressed]")[3].click();
  });

  expect(localStorage.getItem(THEME_KEY)).toBe("ice");
  expect(document.documentElement.getAttribute("data-theme")).toBe("glass");
  expect(document.documentElement.getAttribute(GLASS_LOOK_ATTR)).toBe("ice");
  expect(host.querySelector('button[aria-pressed="true"]').textContent).toContain("Frosted Ice");
});

test("Deep Crystal is a glass look with the crystal variant", () => {
  mount();
  act(() => {
    host.querySelectorAll("button[aria-pressed]")[4].click();
  });

  expect(localStorage.getItem(THEME_KEY)).toBe("crystal");
  expect(document.documentElement.getAttribute("data-theme")).toBe("glass");
  expect(document.documentElement.getAttribute(GLASS_LOOK_ATTR)).toBe("crystal");
  expect(host.querySelector('button[aria-pressed="true"]').textContent).toContain("Deep Crystal");
});

test("day is the default, and night can be picked back", () => {
  mount();
  expect(host.querySelector('button[aria-pressed="true"]').textContent).toContain("Day");

  act(() => {
    host.querySelectorAll("button[aria-pressed]")[1].click();
  });

  expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  expect(host.querySelector('button[aria-pressed="true"]').textContent).toContain("Night");
});
