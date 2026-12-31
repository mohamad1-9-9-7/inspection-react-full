// src/pages/inspection/BranchBreakdownSheet.test.js
import { buildIssues } from "./BranchBreakdownSheet";
import { DEFAULT_PARAMS } from "./branchScoring";

const tr = (en) => en;
const asOf = new Date(2026, 11, 31);
const day = (y, m, d) => new Date(y, m - 1, d);

describe("buildIssues — every open problem of a branch, critical first", () => {
  test("open alerts, late findings and certificates are listed with their links", () => {
    const m = {
      alertItems: [
        { open: true, severity: "warning", title: "Warn A", at: day(2026, 12, 1), link: "" },
        { open: true, severity: "critical", title: "Temp out of range", at: day(2026, 12, 20), link: "/monitor" },
        { open: false, severity: "critical", title: "Closed one", at: day(2026, 12, 2), link: "/alerts" },
      ],
      findings: [
        { open: true, date: day(2026, 10, 1), title: "Cracked tile", ref: "R-7", link: "/monitor/internal-audit" },
        { open: true, date: day(2026, 12, 25), title: "Recent", ref: "", link: "/monitor" }, // within SLA → not late
        { open: false, date: day(2026, 9, 1), title: "Done", ref: "", link: "/monitor" },
      ],
      ohc: [{ name: "Ali", expiry: day(2026, 10, 1), link: "/ohc/view" }], // expired > 7 days
      certs: [{ name: "ISO 22000", certNo: "AE22/1", validTo: day(2029, 6, 8), link: "/monitor" }],
    };
    const issues = buildIssues(m, asOf, DEFAULT_PARAMS, tr);

    // critical first
    expect(issues[0].severity).toBe("critical");
    expect(issues.every((i, idx, arr) => idx === 0 || arr[idx - 1].severity === "critical" || i.severity === "warning")).toBe(true);

    const titles = issues.map((i) => i.title);
    expect(titles).toContain("Temp out of range");
    expect(titles).toContain("Warn A");
    expect(titles).toContain("Cracked tile · R-7");
    expect(titles).not.toContain("Recent");       // not late yet
    expect(titles).not.toContain("Done");         // closed
    expect(titles).not.toContain("Closed one");   // alert already closed
    expect(titles.some((t) => t.includes("Ali"))).toBe(true);
    expect(titles.some((t) => t.includes("AE22/1"))).toBe(false); // valid for years

    // a missing link falls back to the alerts screen
    expect(issues.find((i) => i.title === "Warn A").link).toBe("/alerts");
  });

  test("a branch with nothing open has no issues", () => {
    expect(buildIssues({}, asOf, DEFAULT_PARAMS, tr)).toEqual([]);
  });
});
