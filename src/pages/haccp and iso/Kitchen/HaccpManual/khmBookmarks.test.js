// Per-account bookmarks: server record per user, manual order kept.
import { BOOKMARKS_TYPE, loadBookmarks, readCache, saveBookmarks, toggleId } from "./khmBookmarks";

// jest hoists this above the imports; config/api uses import.meta, which Jest cannot parse.
jest.mock("../../../../config/api", () => ({ __esModule: true, default: "", API_BASE: "" }));

const ORDER = ["0.1", "1.2", "3.8", "D.1"];

afterEach(() => {
  delete global.fetch;
  localStorage.clear();
});

test("toggle adds/removes and keeps the manual's order", () => {
  expect(toggleId([], "D.1", ORDER)).toEqual(["D.1"]);
  expect(toggleId(["D.1"], "1.2", ORDER)).toEqual(["1.2", "D.1"]);
  expect(toggleId(["1.2", "D.1"], "1.2", ORDER)).toEqual(["D.1"]);
  expect(toggleId(["gone", "1.2"], "0.1", ORDER)).toEqual(["0.1", "1.2"]); // unknown ids dropped
});

test("load reads only this account's record (newest) and caches it", async () => {
  global.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({
      data: [
        { id: 1, payload: { user: "other", ids: ["0.1"], savedAt: 5 } },
        { id: 2, payload: { user: "mohamad", ids: ["1.2"], savedAt: 1 } },
        { id: 3, payload: { user: "mohamad", ids: ["3.8", "D.1"], savedAt: 9 } },
      ],
    }),
  }));
  const r = await loadBookmarks("mohamad");
  expect(global.fetch.mock.calls[0][0]).toContain(`type=${BOOKMARKS_TYPE}`);
  expect(r).toEqual({ ids: ["3.8", "D.1"], serverId: 3 });
  expect(readCache("mohamad")).toEqual(["3.8", "D.1"]);
});

test("first save POSTs, later saves PUT by id (never the generic upsert)", async () => {
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ id: 42 }) }));
  const id = await saveBookmarks("mohamad", ["1.2"], null);
  expect(id).toBe(42);
  expect(global.fetch.mock.calls[0][0]).toBe("/api/reports");
  expect(global.fetch.mock.calls[0][1].method).toBe("POST");
  await saveBookmarks("mohamad", ["1.2", "D.1"], 42);
  expect(global.fetch.mock.calls[1][0]).toBe("/api/reports/42");
  expect(global.fetch.mock.calls[1][1].method).toBe("PUT");
  expect(JSON.parse(global.fetch.mock.calls[1][1].body).payload).toMatchObject({ user: "mohamad", ids: ["1.2", "D.1"] });
});
