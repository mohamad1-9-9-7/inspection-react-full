import { isLocked, isReadOnly, needsRefresh, SUB_CACHE_MAX_AGE } from "./subscriptionLock";

const NOW = new Date(2026, 8, 25, 10, 0); // 25 Sep 2026, local
const tenant = { companyId: 2 };
const owner = { isSuperAdmin: true, companyId: null };
const cache = (over) => ({ companyId: 2, status: "active", end_date: "2026-12-31", ...over });

describe("in-app subscription lock", () => {
  test("an active company inside its dates is let through", () => {
    expect(isLocked(tenant, cache(), NOW)).toBe(false);
  });

  test("only a suspended company is locked out; expired is read-only instead", () => {
    expect(isLocked(tenant, cache({ status: "suspended" }), NOW)).toBe(true);
    expect(isLocked(tenant, cache({ status: "expired" }), NOW)).toBe(false);
    expect(isReadOnly(tenant, cache({ status: "expired" }))).toBe(true);
    expect(isReadOnly(tenant, cache({ status: "suspended" }))).toBe(false);
  });

  test("read-only follows the server, not the local end date (the server adds the grace days)", () => {
    expect(isReadOnly(tenant, cache({ end_date: "2026-09-20" }))).toBe(false);
    expect(isReadOnly(tenant, cache({ readOnly: true }))).toBe(true);
    expect(isLocked(tenant, cache({ end_date: "2020-01-01" }), NOW)).toBe(false);
  });

  test("the platform owner is never locked or read-only, whatever is cached", () => {
    expect(isLocked(owner, cache({ status: "suspended" }), NOW)).toBe(false);
    expect(isReadOnly(owner, cache({ status: "expired" }))).toBe(false);
  });

  test("another company's cache never locks this account (the old Al Mawashi bug)", () => {
    expect(isLocked(tenant, cache({ companyId: 1, status: "suspended" }), NOW)).toBe(false);
    expect(isReadOnly(tenant, cache({ companyId: 1, status: "expired" }))).toBe(false);
  });

  test("a cache written before the fix (no companyId) is ignored", () => {
    expect(isLocked(tenant, { status: "expired", end_date: "2020-01-01" }, NOW)).toBe(false);
  });

  test("refresh when stale or when it belongs to another company, never for the owner", () => {
    const t = NOW.getTime();
    expect(needsRefresh(tenant, { companyId: 2, fetchedAt: t }, t)).toBe(false);
    expect(needsRefresh(tenant, { companyId: 2, fetchedAt: t - SUB_CACHE_MAX_AGE }, t)).toBe(true);
    expect(needsRefresh(tenant, { companyId: 1, fetchedAt: t }, t)).toBe(true);
    expect(needsRefresh(owner, {}, t)).toBe(false);
  });
});
