// Consistency checks for the Kitchen HACCP Manual data.
// The hazard analysis must agree with its own scoring and decision tree,
// every record link must resolve, and every text must have both languages.

import { KHM_CHAPTERS, KHM_RECORDS } from "./khmBase";
import { CCP_PLAN, HAZARDS, OPRP_PLAN, RECORDS_INDEX, VALIDATION } from "./khmHaccp";
import { SECTIONS_ANNEX } from "./khmSectionsAnnex";
import { SECTIONS_GENERAL } from "./khmSectionsGeneral";
import { SECTIONS_OPS } from "./khmSectionsOps";
import { SECTIONS_SYSTEM } from "./khmSectionsSystem";

const SECTIONS = [...SECTIONS_GENERAL, ...SECTIONS_OPS, ...SECTIONS_SYSTEM, ...SECTIONS_ANNEX];

const allHazards = () =>
  Object.entries(HAZARDS).flatMap(([group, d]) =>
    d.steps.flatMap((st) => st.hazards.map((hz) => ({ group, step: st.step.en, ...hz })))
  );

/** Walk any value and collect every {en, ar} pair that is missing a side. */
function missingTwins(value, path = "", out = []) {
  if (Array.isArray(value)) value.forEach((v, i) => missingTwins(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.includes("en") || keys.includes("ar")) {
      if (!String(value.en || "").trim() || !String(value.ar || "").trim()) out.push(path);
    } else {
      keys.forEach((k) => missingTwins(value[k], `${path}.${k}`, out));
    }
  }
  return out;
}

describe("Kitchen HACCP manual — hazard analysis", () => {
  test("scores below 4 are PRP with no decision-tree answers", () => {
    const bad = allHazards().filter((h) => h.l * h.s < 4 && (h.decision !== "PRP" || h.q.some((q) => q !== "-")));
    expect(bad.map((h) => `${h.group}: ${h.step} — ${h.hazard.en}`)).toEqual([]);
  });

  test("significant hazards (score ≥ 4) answer the tree exactly as far as it goes", () => {
    // Q1, Q2 always; Q3 only after Q2 = N; Q4 only after Q3 = Y. Nothing beyond the stop.
    const bad = allHazards().filter((h) => {
      if (h.l * h.s < 4) return false;
      const [q1, q2, q3, q4] = h.q;
      const ans = (v) => v === "Y" || v === "N";
      if (!ans(q1) || !ans(q2)) return true;
      if (q2 === "Y") return q3 !== "-" || q4 !== "-";
      if (!ans(q3)) return true;
      if (q3 === "N") return q4 !== "-";
      return !ans(q4);
    });
    expect(bad.map((h) => `${h.group}: ${h.step} — ${h.hazard.en}`)).toEqual([]);
  });

  test("a CCP is significant and follows the tree (Q2 = Y, or Q3 = Y and Q4 = N)", () => {
    const bad = allHazards().filter((h) => {
      if (!h.decision.startsWith("CCP")) return false;
      const [, q2, q3, q4] = h.q;
      return h.l * h.s < 4 || !(q2 === "Y" || (q3 === "Y" && q4 === "N"));
    });
    expect(bad.map((h) => `${h.group}: ${h.step} — ${h.hazard.en}`)).toEqual([]);
  });

  test("an OPRP is significant", () => {
    const bad = allHazards().filter((h) => h.decision.startsWith("OPRP") && h.l * h.s < 4);
    expect(bad.map((h) => `${h.group}: ${h.step}`)).toEqual([]);
  });

  test("every CCP / OPRP named in the analysis has a plan, and every plan is used", () => {
    const used = new Set(allHazards().map((h) => h.decision).filter((d) => d !== "PRP"));
    const planned = new Set([...CCP_PLAN, ...OPRP_PLAN].map((p) => p.code));
    expect([...used].filter((c) => !planned.has(c))).toEqual([]);
    expect([...planned].filter((c) => !used.has(c))).toEqual([]);
  });

  test("seven CCPs, three OPRPs, each CCP validated once", () => {
    expect(CCP_PLAN).toHaveLength(7);
    expect(OPRP_PLAN).toHaveLength(3);
    expect(VALIDATION.map((v) => v[0]).sort()).toEqual(CCP_PLAN.map((p) => p.code).sort());
  });
});

describe("Kitchen HACCP manual — structure", () => {
  test("section ids are unique and every chapter exists", () => {
    const ids = SECTIONS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const chapters = new Set(KHM_CHAPTERS.map((c) => c.id));
    expect(SECTIONS.filter((s) => !chapters.has(s.chapter)).map((s) => s.id)).toEqual([]);
  });

  test("every record key resolves to a system route", () => {
    const keys = [
      ...SECTIONS.flatMap((s) => s.blocks.filter((b) => b.type === "records").flatMap((b) => b.keys)),
      ...CCP_PLAN.flatMap((p) => p.records),
      ...OPRP_PLAN.flatMap((p) => p.records),
      ...RECORDS_INDEX.map((r) => r[0]),
    ];
    expect([...new Set(keys)].filter((k) => !KHM_RECORDS[k] || !KHM_RECORDS[k].route)).toEqual([]);
  });

  test("every bilingual text has both English and Arabic", () => {
    const missing = [
      ...missingTwins(SECTIONS, "sections"),
      ...missingTwins(HAZARDS, "hazards"),
      ...missingTwins(CCP_PLAN, "ccp"),
      ...missingTwins(OPRP_PLAN, "oprp"),
      ...missingTwins(KHM_RECORDS, "records"),
    ];
    expect(missing).toEqual([]);
  });
});
