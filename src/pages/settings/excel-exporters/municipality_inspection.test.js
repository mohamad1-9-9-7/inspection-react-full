// The Municipality inspection sheet: its header reads Settings → Report rules, and a
// saved record keeps the identity it was saved under.

// config/api.js uses import.meta, which Jest cannot parse in this setup. The tests
// mock it; the rules fetch is mocked too, so no real URL is ever called.
jest.mock("../../../config/api", () => ({
  __esModule: true,
  default: "http://localhost:0",
  API_BASE: "http://localhost:0",
  IMAGE_API_BASE: "http://localhost:0",
}));

// Each test loads a fresh copy of the modules, so the rules cached by one test
// cannot leak into another.
function loadSheet() {
  jest.resetModules();
  const sheet = require("./municipality_inspection");
  const rules = require("../../monitor/branches/_shared/reportRules");
  return { municipalityHeader: sheet.municipalityHeader, ensureReportRules: rules.ensureReportRules };
}

afterEach(() => {
  delete global.fetch;
});

test("no rules and no stamp: the sheet keeps its own header", () => {
  const { municipalityHeader } = loadSheet();
  const h = municipalityHeader({ payload: { inspectionDate: "2026-12-01" } });
  expect(h).toMatchObject({
    documentTitle: "Municipality Inspection Record",
    documentNo: "FS-HACCP/REC/MI",
    issueDate: "01/01/2026",
    revisionNo: "0",
    issuedBy: "MOHAMAD ABDULLAH",
    reportTitle: "MUNICIPALITY INSPECTION RECORD",
    reportDate: "01/12/2026",
  });
});

test("a saved record keeps the identity it was saved under", () => {
  const { municipalityHeader } = loadSheet();
  const h = municipalityHeader({
    payload: {
      inspectionDate: "2026-12-01",
      _form: { formRef: "FS-HACCP/REC/MI/7", revision: "2", issueDate: "03/03/2026", issuedBy: "Earlier Owner" },
    },
  });
  expect(h).toMatchObject({
    documentNo: "FS-HACCP/REC/MI/7",
    revisionNo: "2",
    issueDate: "03/03/2026",
    issuedBy: "Earlier Owner",
  });
});

test("Settings → Report rules fill the header; a stamped record keeps its own number", async () => {
  global.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => [
      {
        payload: {
          reportDate: "config",
          rules: {
            municipality_inspection: {
              identity: { formRef: "FS-HACCP/REC/MI-R", revision: "5", issueDate: "10/10/2027", issuedBy: "Quality Lead" },
              names: { en: "Municipality Visit Record", ar: "" },
            },
          },
        },
      },
    ],
  }));
  const { municipalityHeader, ensureReportRules } = loadSheet();
  await ensureReportRules();

  const fresh = municipalityHeader({ payload: {} });
  expect(fresh).toMatchObject({
    documentTitle: "Municipality Visit Record",
    reportTitle: "MUNICIPALITY VISIT RECORD",
    documentNo: "FS-HACCP/REC/MI-R",
    revisionNo: "5",
    issueDate: "10/10/2027",
    issuedBy: "Quality Lead",
  });

  const saved = municipalityHeader({ payload: { _form: { formRef: "FS-HACCP/REC/MI/7" } } });
  expect(saved.documentNo).toBe("FS-HACCP/REC/MI/7");
  expect(saved.revisionNo).toBe("5");
});
