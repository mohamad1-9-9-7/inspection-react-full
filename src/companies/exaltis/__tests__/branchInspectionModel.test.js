// Rules for branch inspection reports (inspection/branchInspectionModel.js).
import {
  REPORT_TYPE,
  allPhotoUrls,
  branchesOf,
  buildPayload,
  filterReports,
  isUsedFinding,
  kpisOf,
  makeFinding,
  periodFloor,
  reportFromServer,
  sortNewestFirst,
  validateReport,
} from "../inspection/branchInspectionModel";

const TODAY = new Date(2026, 11, 23); // 23 Dec 2026, local time
const photo = (n) => `https://res.cloudinary.com/demo/image/upload/v1/p${n}.jpg`;
const finding = (over = {}) => makeFinding({ finding: "Dust on shelf", ...over });
const header = (over = {}) => ({ date: "2026-12-20", branch: "Main Branch", ...over });
const report = (id, date, branch, findings, createdAt = "") => ({
  id,
  header: { date, branch, reportNo: "", auditedBy: "", branchSupervisor: "" },
  findings,
  footer: { commentForNext: "", reviewedBy: "" },
  createdAt,
});

describe("branch inspection rules", () => {
  test("uses its own report type", () => {
    expect(REPORT_TYPE).toBe("sweets_branch_inspection");
  });

  test("drops risk and status codes it does not know", () => {
    const f = makeFinding({ risk: "Severe", status: "Done" });
    expect(f.risk).toBe("");
    expect(f.status).toBe("");
  });

  test("keeps photo URLs and drops blanks and embedded data URIs", () => {
    const f = makeFinding({
      beforeImgs: [photo(1), "", "   ", "data:image/jpeg;base64,AAAA", photo(2)],
      correctionImgs: "not a list",
    });
    expect(f.beforeImgs).toEqual([photo(1), photo(2)]);
    expect(f.correctionImgs).toEqual([]);
  });

  test("a blank row is not used; a row with only a photo is", () => {
    expect(isUsedFinding(makeFinding())).toBe(false);
    expect(isUsedFinding(makeFinding({ beforeImgs: [photo(1)] }))).toBe(true);
  });

  test("KPIs count used rows only", () => {
    const rows = [
      finding({ status: "Open", risk: "High", beforeImgs: [photo(1)] }),
      finding({ status: "In Progress", correctionImgs: [photo(2)] }),
      finding({ status: "Closed", risk: "Low" }),
      makeFinding(),
    ];
    expect(kpisOf(rows)).toMatchObject({
      total: 3,
      closed: 1,
      open: 1,
      inProgress: 1,
      highRisk: 1,
      percentClosed: 33,
      withBeforePhoto: 1,
      withCorrectionPhoto: 1,
    });
  });

  test("validation names the first problem", () => {
    expect(validateReport({ header: header({ date: "" }), findings: [finding()] }).code).toBe("date");
    expect(validateReport({ header: header({ branch: "  " }), findings: [finding()] }).code).toBe("branch");
    expect(validateReport({ header: header(), findings: [makeFinding()] }).code).toBe("no-findings");
    expect(validateReport({ header: header(), findings: [finding(), makeFinding({ risk: "High" })] })).toEqual({
      ok: false,
      code: "no-description",
      row: 2,
    });
    expect(validateReport({ header: header(), findings: [finding()] })).toEqual({ ok: true, code: "" });
  });

  test("buildPayload keeps only used rows and stamps title, branch and KPIs", () => {
    const now = new Date("2026-12-23T08:00:00Z");
    const p = buildPayload({
      header: { date: "2026-12-20", branch: "", reportNo: "R-7", auditedBy: "Ali" },
      findings: [finding({ status: "Closed" }), makeFinding(), finding({ risk: "Low" })],
      footer: { commentForNext: "Check drains", reviewedBy: "Sara" },
      now,
    });
    expect(p.template).toBe("branch_inspection_v1");
    expect(p.branch).toBe("Main Branch");
    expect(p.title).toBe("Main Branch - 2026-12-20");
    expect(p.header).toMatchObject({ date: "2026-12-20", reportNo: "R-7", branch: "Main Branch", auditedBy: "Ali" });
    expect(p.table).toHaveLength(2);
    expect(p.kpis.total).toBe(2);
    expect(p.footer).toEqual({ commentForNext: "Check drains", reviewedBy: "Sara" });
    expect(p.createdAt).toBe(now.toISOString());
    expect(p.updatedAt).toBe(now.toISOString());
  });

  test("buildPayload keeps the original createdAt when a report is edited", () => {
    const p = buildPayload({
      header: header(),
      findings: [finding()],
      footer: {},
      createdAt: "2026-12-01T10:00:00.000Z",
      now: new Date("2026-12-23T08:00:00Z"),
    });
    expect(p.createdAt).toBe("2026-12-01T10:00:00.000Z");
    expect(p.updatedAt).toBe("2026-12-23T08:00:00.000Z");
  });

  test("reportFromServer reads the payload and tolerates a missing one", () => {
    const saved = reportFromServer({
      id: 42,
      reportDate: "2026-12-20",
      created_at: "2026-12-20T09:00:00Z",
      payload: {
        header: { date: "2026-12-20", branch: "Main Branch", auditedBy: "Ali" },
        table: [{ finding: "Dust", beforeImgs: [photo(1)], risk: "High" }],
        footer: { commentForNext: "x", reviewedBy: "" },
        createdAt: "2026-12-20T09:00:00Z",
      },
    });
    expect(saved.id).toBe("42");
    expect(saved.header).toMatchObject({ date: "2026-12-20", branch: "Main Branch", auditedBy: "Ali" });
    expect(saved.findings[0]).toMatchObject({ finding: "Dust", risk: "High" });
    expect(saved.findings[0].beforeImgs).toEqual([photo(1)]);
    expect(saved.createdAt).toBe("2026-12-20T09:00:00Z");

    const empty = reportFromServer({ id: 7 });
    expect(empty.header.branch).toBe("Main Branch");
    expect(empty.findings).toEqual([]);
  });

  test("periodFloor counts back whole months; all time has no floor", () => {
    expect(periodFloor("all", TODAY)).toBe("");
    expect(periodFloor("3m", TODAY)).toBe("2026-09-23");
    expect(periodFloor("6m", TODAY)).toBe("2026-06-23");
    expect(periodFloor("12m", TODAY)).toBe("2025-12-23");
  });

  test("filterReports applies period, branch, text and open-only", () => {
    const reports = [
      report("a", "2026-12-20", "Main Branch", [finding({ finding: "Cracked tile", status: "Open" })]),
      report("b", "2026-06-01", "Main Branch", [finding({ finding: "Dust", status: "Closed" })]),
      report("c", "2025-01-01", "Annex", [finding({ finding: "Dust", status: "Open" })]),
    ];
    const ids = (opts) => filterReports(reports, { today: TODAY, ...opts }).map((r) => r.id);
    expect(ids({ period: "all" })).toEqual(["a", "b", "c"]);
    expect(ids({ period: "3m" })).toEqual(["a"]);
    expect(ids({ period: "12m" })).toEqual(["a", "b"]);
    expect(ids({ period: "all", branch: "Annex" })).toEqual(["c"]);
    expect(ids({ period: "all", query: "dust" })).toEqual(["b", "c"]);
    expect(ids({ period: "all", onlyOpen: true })).toEqual(["a", "c"]);
  });

  test("sortNewestFirst orders by inspection date, then by save time", () => {
    const sorted = sortNewestFirst([
      report("old", "2026-11-01", "Main Branch", [], "2026-11-01T08:00:00Z"),
      report("same-early", "2026-12-20", "Main Branch", [], "2026-12-20T08:00:00Z"),
      report("same-late", "2026-12-20", "Main Branch", [], "2026-12-20T15:00:00Z"),
    ]);
    expect(sorted.map((r) => r.id)).toEqual(["same-late", "same-early", "old"]);
  });

  test("allPhotoUrls lists before and correction photos", () => {
    const urls = allPhotoUrls([
      finding({ beforeImgs: [photo(1)], correctionImgs: [photo(2), photo(3)] }),
      finding({ beforeImgs: [photo(4)] }),
    ]);
    expect(urls).toEqual([photo(1), photo(2), photo(3), photo(4)]);
  });

  test("branchesOf returns each branch once, sorted", () => {
    expect(
      branchesOf([
        report("a", "2026-12-20", "Main Branch", []),
        report("b", "2026-12-19", "Annex", []),
        report("c", "2026-12-18", "Main Branch", []),
      ])
    ).toEqual(["Annex", "Main Branch"]);
  });
});
