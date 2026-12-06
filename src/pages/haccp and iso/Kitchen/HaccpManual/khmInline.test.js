// Recording register data in place (site details, tables) on the manual page.
// Uses React's own test utilities (no extra test library in this project).
/* eslint-disable testing-library/no-unnecessary-act -- root.render here is React's, not Testing Library's */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { SectionBody } from "./khmBlocks";
import { RECORDABLE_BLOCKS } from "./khmInline";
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

const ctxFor = (over = {}) => ({
  lang: "en",
  reg: mergeRegister(null),
  go() {},
  open() {},
  sections: SECTIONS_GENERAL,
  mayRecord: true,
  canRecord: true,
  registerState: "ready",
  blockOverrides: RECORDABLE_BLOCKS,
  ...over,
});

const buttons = (re) => Array.from(host.querySelectorAll("button")).filter((b) => re.test(b.textContent));
const click = async (el) => { await act(async () => { el.click(); }); };
function typeInto(input, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const inputFor = (label) => {
  const field = Array.from(host.querySelectorAll(".khm-field")).find((f) => f.querySelector("label")?.textContent === label);
  return field?.querySelector("input");
};

const sectionWith = (pred) => SECTIONS_GENERAL.find((s) => s.blocks.some(pred));

test("site details (1.2): Record → type → Save writes only the site part", async () => {
  let built = null;
  const saveRegisterPart = jest.fn(async (build) => {
    const latest = mergeRegister({ haccpTeam: [{ name: "Someone else's edit" }], content: { k: { en: "x", ar: "y" } } });
    built = build(latest);
  });
  act(() => root.render(<SectionBody section={sectionWith((b) => b.type === "siteInfo")} ctx={ctxFor({ saveRegisterPart })} />));

  await click(buttons(/Record/)[0]);
  typeInto(inputFor("Trade licence no."), "TL-123456");
  await click(buttons(/Save/)[0]);

  expect(saveRegisterPart).toHaveBeenCalledTimes(1);
  expect(built.site.tradeLicence).toBe("TL-123456");
  expect(built.site.legalName).toBe("Al Mawashi Braai Restaurant L.L.C.");
  // The latest saved data of other parts is kept, not replaced by a stale copy.
  expect(built.haccpTeam).toEqual([{ name: "Someone else's edit" }]);
  expect(built.content).toEqual({ k: { en: "x", ar: "y" } });
  expect(buttons(/Record/)).toHaveLength(1); // back to view mode
});

test("register table (HACCP team): add a row and save", async () => {
  let built = null;
  const saveRegisterPart = jest.fn(async (build) => { built = build(mergeRegister(null)); });
  const section = sectionWith((b) => b.type === "register" && b.key === "haccpTeam");
  act(() => root.render(<SectionBody section={section} ctx={ctxFor({ saveRegisterPart })} />));

  const before = mergeRegister(null).haccpTeam.length;
  await click(buttons(/Record/)[0]);
  await click(buttons(/Add row/)[0]);
  await click(buttons(/Save/)[0]);
  expect(built.haccpTeam).toHaveLength(before + 1);
});

test("without edit permission there is no Record button", () => {
  act(() => root.render(
    <SectionBody section={sectionWith((b) => b.type === "siteInfo")} ctx={ctxFor({ mayRecord: false, canRecord: false, saveRegisterPart: jest.fn() })} />
  ));
  expect(buttons(/Record/)).toHaveLength(0);
});

test("clicking an empty value («not recorded yet») opens recording directly", async () => {
  act(() => root.render(<SectionBody section={sectionWith((b) => b.type === "siteInfo")} ctx={ctxFor({ saveRegisterPart: jest.fn() })} />));
  const empties = host.querySelectorAll(".khm-empty-btn");
  expect(empties.length).toBeGreaterThan(0);
  await click(empties[0]);
  expect(inputFor("Telephone")).toBeTruthy();
});

test("register not loaded: the button is shown disabled with the reason", () => {
  act(() => root.render(
    <SectionBody section={sectionWith((b) => b.type === "siteInfo")} ctx={ctxFor({ canRecord: false, registerState: "failed", saveRegisterPart: jest.fn() })} />
  ));
  const btn = buttons(/Record/)[0];
  expect(btn.disabled).toBe(true);
  expect(host.textContent).toMatch(/could not be loaded/);
});
