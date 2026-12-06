// Controlled edits: storage, document control and the safe-HTML filter.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { applyOverrides, applySectionEdit, editableFields, makeOv } from "./khmContent";
import { defaultRegister, mergeRegister } from "./khmRegister";
import { sanitizeHtml } from "./khmRichCore";
import { SectionBody } from "./khmBlocks";
import { SECTIONS_ANNEX } from "./khmSectionsAnnex";
import { SECTIONS_GENERAL } from "./khmSectionsGeneral";

// jest hoists this above the imports; config/api uses import.meta, which Jest cannot parse.
jest.mock("../../../../config/api", () => ({ __esModule: true, default: "", API_BASE: "" }));

const section = SECTIONS_GENERAL.find((s) => s.blocks.some((b) => b.type === "p"));
const firstP = () => editableFields(section).find((f) => f.key.endsWith(".text"));

describe("sanitizeHtml", () => {
  test("keeps the formatting subset", () => {
    const html = '<b>a</b><i>b</i><u>c</u><s>d</s><mark class="hl-yellow">e</mark><span class="tc-red">f</span>x<br>y';
    expect(sanitizeHtml(html)).toBe(html);
  });
  test("drops scripts, handlers, links and unknown classes", () => {
    const out = sanitizeHtml('<img src=x onerror="alert(1)"><script>alert(2)</script><a href="javascript:x" onclick="y">link</a><mark class="evil" style="x">m</mark><span class="tc-red" onmouseover="z">r</span>');
    expect(out).toBe('linkm<span class="tc-red">r</span>');
  });
  test("editor line divs become line breaks; browser bold styles become <b>", () => {
    expect(sanitizeHtml('one<div>two</div><div><span style="font-weight: 700">three</span></div>')).toBe("one<br>two<br><b>three</b>");
  });
});

describe("applySectionEdit — document control", () => {
  const edit = (reg, html, reason = "Wording updated by HACCP team") => {
    const f = firstP();
    return applySectionEdit(reg, {
      section, fields: [f], reason, by: "Mohamad Abdullah",
      edits: { [f.key]: { en: html, ar: `<b>نص</b> ${html}` } },
    });
  };

  test("stores the override, appends an amendment and a history entry", () => {
    const r = edit(mergeRegister(null), "New <b>text</b>");
    const f = firstP();
    expect(r.changes).toHaveLength(1);
    expect(r.register.content[f.key]).toEqual({ en: "New <b>text</b>", ar: "<b>نص</b> New <b>text</b>", html: true });
    const am = r.register.amendments[r.register.amendments.length - 1];
    expect(am).toMatchObject({ section: section.id, by: "Mohamad Abdullah", description: "Wording updated by HACCP team" });
    expect(r.register.history[0].changes[0].key).toBe(f.key);
    expect(r.revisedTo).toBeNull(); // draft manual: no revision bump
  });

  test("an approved manual becomes the next draft revision", () => {
    const reg = defaultRegister();
    reg.approval.approved.date = "2026-12-01";
    const r = edit(mergeRegister(reg), "Changed");
    expect(r.revisedTo).toBe("01");
    expect(r.register.docRevision).toBe("01");
    expect(r.register.approval.approved.date).toBe("");
    // second edit while still draft stays on Rev 01
    const r2 = edit(r.register, "Changed again");
    expect(r2.revisedTo).toBeNull();
    expect(r2.register.docRevision).toBe("01");
  });

  test("saving the original wording removes the override; no-op saves nothing", () => {
    const f = firstP();
    const r = edit(mergeRegister(null), "Changed");
    const back = applySectionEdit(r.register, { section, fields: [f], reason: "Revert", by: "x", edits: { [f.key]: null } });
    expect(back.register.content[f.key]).toBeUndefined();
    const none = applySectionEdit(back.register, { section, fields: [f], reason: "noop", by: "x", edits: {} });
    expect(none.changes).toEqual([]);
  });

  test("edited and added text renders formatted, safely", () => {
    const f = firstP();
    const content = {
      [f.key]: { en: '<mark class="hl-green">Edited</mark>', ar: "معدل", html: true },
      [`${section.id}#extra`]: [{ en: "Added <b>para</b><script>x()</script>", ar: "فقرة", html: true }],
    };
    const view = renderToStaticMarkup(
      <SectionBody section={applyOverrides(section, content)} ctx={{ lang: "en", reg: mergeRegister(null), go() {}, open() {}, ov: makeOv(content), sections: [] }} />
    );
    expect(view).toContain('<mark class="hl-green">Edited</mark>');
    expect(view).toContain("Added <b>para</b>");
    expect(view).not.toContain("<script");
  });

  test("annex data (CCP plan) reads overrides through ctx.ov", () => {
    const d1 = SECTIONS_ANNEX.find((s) => s.id === "D.1");
    const key = editableFields(d1).find((f) => f.key.endsWith(":limit")).key;
    const content = { [key]: { en: "<b>NEW LIMIT</b>", ar: "حد جديد", html: true } };
    const view = renderToStaticMarkup(
      <SectionBody section={d1} ctx={{ lang: "en", reg: mergeRegister(null), go() {}, open() {}, ov: makeOv(content), sections: [] }} />
    );
    expect(view).toContain("<b>NEW LIMIT</b>");
  });
});

describe("reason for change is optional", () => {
  test("an empty reason records an automatic description", () => {
    const f = firstP();
    const r = applySectionEdit(mergeRegister(null), {
      section, fields: [f], reason: "  ", by: "x",
      edits: { [f.key]: { en: "Changed", ar: "معدل" } },
    });
    const am = r.register.amendments[r.register.amendments.length - 1];
    expect(am.description).toBe(`Text edited in section ${section.id}`);
    expect(r.register.history[0].reason).toBe(`Text edited in section ${section.id}`);
  });
});
