// Renders every manual section in both languages (screen + print mode)
// so a broken block fails here instead of on the kitchen's screen.
import React from "react";

import { renderToStaticMarkup } from "react-dom/server";
import { SectionBody } from "./khmBlocks";
import { mergeRegister } from "./khmRegister";
import { SECTIONS_ANNEX } from "./khmSectionsAnnex";
import { SECTIONS_GENERAL } from "./khmSectionsGeneral";
import { SECTIONS_OPS } from "./khmSectionsOps";
import { SECTIONS_SYSTEM } from "./khmSectionsSystem";

// jest hoists this above the imports; config/api uses import.meta, which Jest cannot parse.
jest.mock("../../../../config/api", () => ({ __esModule: true, default: "", API_BASE: "" }));

const SECTIONS = [...SECTIONS_GENERAL, ...SECTIONS_OPS, ...SECTIONS_SYSTEM, ...SECTIONS_ANNEX];

describe.each(["en", "ar"])("Kitchen HACCP manual renders (%s)", (lang) => {
  test.each(SECTIONS.map((s) => [s.id, s]))("section %s", (_id, section) => {
    for (const printing of [false, true]) {
      const ctx = { lang, reg: mergeRegister(null), go: () => {}, open: () => {}, printing, sections: SECTIONS };
      const view = renderToStaticMarkup(<SectionBody section={section} ctx={ctx} />);
      expect(view.length).toBeGreaterThan(40);
      expect(view).not.toMatch(/\[object Object\]|undefined/);
    }
  });
});
