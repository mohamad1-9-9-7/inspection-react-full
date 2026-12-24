// Linked records open in a pop-up over the manual (not a page change).
/* eslint-disable testing-library/no-unnecessary-act -- root.render here is React's, not Testing Library's */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { KHM_RECORDS } from "./khmBase";
import { SectionBody } from "./khmBlocks";
import RecordPreview, { frameUrl } from "./khmPreview";
import { mergeRegister } from "./khmRegister";
import { SECTIONS_GENERAL } from "./khmSectionsGeneral";

// jest hoists this above the imports; config/api uses import.meta, which Jest cannot parse.
jest.mock("../../../../config/api", () => ({ __esModule: true, default: "", API_BASE: "" }));

global.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

test("a record chip asks for the pop-up with its route and title", () => {
  const go = jest.fn();
  const section = SECTIONS_GENERAL.find((s) => s.blocks.some((b) => b.type === "records"));
  const key = section.blocks.find((b) => b.type === "records").keys.find((k) => KHM_RECORDS[k]);
  act(() => root.render(<SectionBody section={section} ctx={{ lang: "en", reg: mergeRegister(null), go, open() {}, sections: [] }} />));
  act(() => { host.querySelector(".khm-rec").click(); });
  expect(go).toHaveBeenCalledWith(KHM_RECORDS[key].route, KHM_RECORDS[key].title);
});

test("the pop-up frames the app route, closes on ✕ and on Escape", () => {
  const onClose = jest.fn();
  act(() => root.render(<RecordPreview lang="en" route="/halal-assurance" title="Halal assurance" onClose={onClose} onOpenFull={() => {}} />));
  expect(host.querySelector("iframe").getAttribute("src")).toBe("/halal-assurance");
  act(() => { host.querySelector('button[aria-label="Close"]').click(); });
  act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("frameUrl uses a hash route in the desktop app", () => {
  expect(frameUrl("/x?tab=1")).toBe("/x?tab=1");
  window.history.replaceState(null, "", "/#/haccp-iso");
  expect(frameUrl("/x?tab=1")).toBe("/#/x?tab=1");
  window.history.replaceState(null, "", "/");
});
