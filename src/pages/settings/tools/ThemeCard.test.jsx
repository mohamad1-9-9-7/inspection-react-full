/* eslint-disable testing-library/no-unnecessary-act -- plain React act(), no Testing Library here */
// The Themes card lists day, night and glass, and picks the one that is clicked.
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import ThemeCard from "./ThemeCard";
import { GLASS_PAGE_ATTR, THEME_KEY } from "../../../utils/theme";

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
});

test("the card lists day, night and glass, and picks the one clicked", () => {
  mount();
  const tiles = host.querySelectorAll("button[aria-pressed]");
  expect(tiles.length).toBe(3);

  act(() => {
    tiles[2].click();
  });

  expect(localStorage.getItem(THEME_KEY)).toBe("glass");
  expect(document.documentElement.getAttribute("data-theme")).toBe("glass");
  const pressed = host.querySelectorAll('button[aria-pressed="true"]');
  expect(pressed.length).toBe(1);
  expect(pressed[0].textContent).toContain("Glass");
  expect(host.textContent).toContain("Open the home page to see it.");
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
