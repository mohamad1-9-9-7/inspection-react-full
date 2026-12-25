// src/pages/calendar/engine/sources.test.js
// The normalisers turn saved records into the shapes the rules use.
import { expiryItemsFrom, latestPerSubject, ccpDeviationsFrom, auditsFrom, branchCodeOf } from "./sources";

describe("branch codes", () => {
  test("a known branch name resolves to its code, an unknown one to empty", () => {
    expect(branchCodeOf("POS 15")).toBe("POS 15");
    expect(branchCodeOf("definitely not a branch")).toBe("");
    expect(branchCodeOf("")).toBe("");
  });
});

describe("expiry items", () => {
  test("licences and contracts come out as separate items, pest contracts recognised", () => {
    const licenses = [{
      id: 1,
      payload: {
        branch: "POS 15",
        license: { name: "Trade License", expiryDate: "2027-01-10" },
        contracts: [{ uid: "u1", contractType: "Pest control", companyName: "Shield", expiryDate: "2027-02-01" }],
      },
    }];
    const items = expiryItemsFrom({ licenses });
    expect(items.map((i) => i.kind)).toEqual(["license", "pest"]);
    expect(items[0]).toMatchObject({ title: "Trade License", date: "2027-01-10", branch: "POS 15" });
  });

  test("a failed calibration keeps its failed flag", () => {
    const calibrations = [{ id: 2, payload: { branch: "POS 15", equipmentName: "Probe 3", nextDueDate: "2027-03-01", result: "FAIL" } }];
    expect(expiryItemsFrom({ calibrations })[0]).toMatchObject({ kind: "calibration", failed: true, title: "Probe 3" });
  });

  test("only the latest expiry per subject is kept", () => {
    const certificates = [
      { id: 3, payload: { name: "Ali", courseType: "EFST", expiryDate: "2026-06-01" } },
      { id: 4, payload: { name: "Ali", courseType: "EFST", expiryDate: "2027-06-01" } },
    ];
    const latest = latestPerSubject(expiryItemsFrom({ certificates }));
    expect(latest).toHaveLength(1);
    expect(latest[0].date).toBe("2027-06-01");
  });

  test("a record without a date produces no item", () => {
    expect(expiryItemsFrom({ ohc: [{ id: 5, payload: { name: "Sara" } }] })).toEqual([]);
  });
});

describe("CCP deviations and audits", () => {
  test("a reading that broke its limit becomes a deviation on its report date", () => {
    const ccp = [{ id: 6, payload: { reportDate: "2026-12-10", product: { branch: "POS 15" }, autoEval: { isDeviation: true, withinLimit: false }, reading: { value: 58 } } }];
    expect(ccpDeviationsFrom(ccp)).toEqual([
      { id: 6, date: "2026-12-10", branch: "POS 15", title: "CCP", reading: 58 },
    ]);
  });

  test("a reading within limit is not a deviation", () => {
    expect(ccpDeviationsFrom([{ id: 7, payload: { reportDate: "2026-12-10", autoEval: { withinLimit: true } } }])).toEqual([]);
  });

  test("an audit keeps its date, branch, inspector and table rows", () => {
    const audits = [{ id: 8, payload: { branch: "POS 15", header: { date: "2026-12-01", auditConductedBy: "Ali", reportNo: "IA-1" }, table: [{ risk: "High" }] } }];
    expect(auditsFrom(audits)).toEqual([
      { id: 8, date: "2026-12-01", branch: "POS 15", auditBy: "Ali", reportNo: "IA-1", rows: [{ risk: "High" }] },
    ]);
  });
});
