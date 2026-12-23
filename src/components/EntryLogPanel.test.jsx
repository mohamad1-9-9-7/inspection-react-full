/* eslint-disable testing-library/no-unnecessary-act -- plain React act(), no Testing Library here */
// The 🕒 entry list: a row opens that report's edit history from the audit trail.
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import EntryLogPanel from "./EntryLogPanel";
import { captureReportRows } from "../utils/entryStamp";

jest.mock("../config/api", () => ({ __esModule: true, default: "http://api.test", API_BASE: "http://api.test", IMAGE_API_BASE: "http://api.test" }));

global.IS_REACT_ACT_ENVIRONMENT = true;

const AUDIT = {
  rows: [
    { id: 2, action: "update", username: "omar", created_at: "2026-12-02T08:00:00Z", ip_addr: "10.0.0.2" },
    { id: 1, action: "create", username: "sara", created_at: "2026-12-01T06:00:00Z", ip_addr: "10.0.0.1" },
  ],
};

let host;
let root;

beforeEach(() => {
  localStorage.setItem("currentUser", JSON.stringify({ isAdmin: true, username: "admin" }));
  global.fetch = jest.fn(async (url) => ({
    ok: true,
    json: async () => (String(url).includes("/api/audit") ? AUDIT : {}),
  }));
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  localStorage.clear();
  jest.restoreAllMocks();
});

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

test("a row opens the report's edit history, oldest save first", async () => {
  captureReportRows([{
    id: 42,
    type: "qcs_coolers",
    reporter: "qcs",
    created_at: "2026-12-01T06:00:00Z",
    updated_at: "2026-12-02T08:00:00Z",
    payload: { reportDate: "2026-12-01", refNo: "AM-QCS-000042", _entry: { at: "2026-12-01T06:00:00Z", by: "sara" } },
  }]);

  await act(async () => { root.render(<EntryLogPanel onClose={() => {}} />); });
  expect(host.textContent).toContain("sara");
  expect(host.querySelector("table table")).toBeNull();

  const toggle = [...host.querySelectorAll("button")].find((b) => b.textContent.includes("السجل"));
  expect(toggle).toBeTruthy();
  await act(async () => { toggle.click(); });
  await flush();

  expect(global.fetch.mock.calls.some(([u]) => String(u).includes("/api/audit?reportId=42"))).toBe(true);
  const nested = host.querySelector("table table");
  expect(nested).not.toBeNull();
  // The table's own body rows only: "tbody tr" would also match its header row,
  // because the nested table sits inside the outer table's tbody.
  const saves = [...nested.tBodies[0].rows].map((tr) => tr.textContent);
  expect(saves.length).toBe(2);
  expect(saves[0]).toContain("sara");
  expect(saves[1]).toContain("omar");
  expect(saves[1]).toContain("10.0.0.2");
});
