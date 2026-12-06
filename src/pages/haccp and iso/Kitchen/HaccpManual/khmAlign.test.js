// "Matching text": selection in one language → the same words in the twin text.
import { alignSelection } from "./khmAlign";
import { editorOffset, editorRange, editorText } from "./khmRich";
import { SECTIONS_ANNEX } from "./khmSectionsAnnex";
import { SECTIONS_GENERAL } from "./khmSectionsGeneral";

// jest hoists this above the imports; config/api uses import.meta, which Jest cannot parse.
jest.mock("../../../../config/api", () => ({ __esModule: true, default: "", API_BASE: "" }));

const pick = (src, phrase, dst) => {
  const a = src.indexOf(phrase);
  expect(a).toBeGreaterThanOrEqual(0);
  const m = alignSelection(src, a, a + phrase.length, dst);
  return m && { ...m, text: dst.slice(m.start, m.end) };
};

describe("alignSelection", () => {
  // From the manual, section B.3 (three parallel sentences).
  const b3 = SECTIONS_ANNEX.find((s) => s.id === "B.3").blocks[0].text;

  test("Arabic sentence → the same English sentence", () => {
    const m = pick(b3.ar, "يُعاد التتبع", b3.en);
    expect(m.kind).toBe("sentence");
    expect(m.text).toMatch(/^The walk is repeated after any change/);
  });

  test("English sentence → the same Arabic sentence", () => {
    const m = pick(b3.en, "The walk is repeated", b3.ar);
    expect(m.text).toMatch(/^يُعاد التتبع/);
  });

  test("a number or code maps to the exact token", () => {
    const en = "Cook to a core temperature of 75°C for 15 seconds; poultry 82°C (CCP-2).";
    const ar = "الطبخ حتى حرارة داخلية 75°م لمدة 15 ثانية؛ والدواجن 82°م (CCP-2).";
    expect(pick(ar, "82", en)).toMatchObject({ kind: "exact", text: "82" });
    expect(pick(en, "CCP-2", ar)).toMatchObject({ kind: "exact", text: "CCP-2" });
    expect(pick(en, "15", ar).text).toBe("15");
  });

  test("a part of a sentence maps to the same comma-separated part", () => {
    const en = "Wash hands before work, after the toilet, and after handling raw meat.";
    const ar = "اغسل يديك قبل العمل، وبعد استخدام الحمام، وبعد تداول اللحوم النيئة.";
    const m = pick(ar, "وبعد استخدام الحمام", en);
    expect(m.kind).toBe("phrase");
    expect(m.text).toBe("after the toilet,");
  });

  test("Latin terms inside Arabic text act as anchors", () => {
    const en = "Pest control is done monthly. The HACCP team reviews the plan every year.";
    const ar = "تُكافح الآفات شهرياً. يراجع فريق HACCP الخطة كل سنة.";
    const m = pick(ar, "يراجع فريق HACCP الخطة", en);
    expect(m.text).toBe("The HACCP team reviews the plan every year.");
  });

  test("every multi-sentence text of chapter 1 maps sentence-to-sentence", () => {
    SECTIONS_GENERAL.flatMap((s) => s.blocks).filter((b) => b.type === "p" && b.text?.en).forEach((b) => {
      const m = alignSelection(b.text.ar, 0, 3, b.text.en);
      expect(m).not.toBeNull();
      expect(m.end).toBeGreaterThan(m.start);
    });
  });

  test("empty or collapsed selections give nothing", () => {
    expect(alignSelection("abc", 1, 1, "xyz")).toBeNull();
    expect(alignSelection("a   b", 1, 3, "xyz")).toBeNull();
  });
});

describe("editor text model", () => {
  test("offsets and ranges round-trip through formatting and line breaks", () => {
    const el = document.createElement("div");
    el.innerHTML = 'One <b>two</b><br><mark class="hl-yellow">three</mark> four';
    document.body.appendChild(el);
    expect(editorText(el)).toBe("One two\nthree four");
    const r = editorRange(el, 8, 13);
    expect(r.toString()).toBe("three");
    expect(editorOffset(el, r.startContainer, r.startOffset)).toBe(8);
    expect(editorOffset(el, r.endContainer, r.endOffset)).toBe(13);
    el.remove();
  });
});
