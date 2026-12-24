// src/utils/subscriptionLock.js
// -----------------------------------------------------------------------------
// The in-app subscription state of the signed-in account's company, from the
// server (login response, then GET /api/subscription hourly):
//   • LOCKED    — the company is suspended: nothing opens (/subscription-expired).
//   • READ-ONLY — unpaid past the grace days (server: utils/billingGate.cjs):
//                 everything still opens and reads, writes are refused by the
//                 server with 402, and a bar says how to pay. Since Dec 2026 a
//                 lapsed subscription no longer locks the company out.
// The server is the authority; this only decides what to SHOW.
//
// The cache belongs to ONE company (cache.companyId) — an older cache filled
// before login was answered with Al Mawashi's row and judged whoever signed in
// next. A platform account (super-admin, no company) is never judged.
// -----------------------------------------------------------------------------

export const SUB_CACHE_KEY = "subscription_cache";
export const SUB_CACHE_MAX_AGE = 60 * 60 * 1000;
export const READ_ONLY_EVENT = "app:subscription-read-only";

function readJsonKey(key) {
  try { return JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch { return {}; }
}

/* The cache, if it is THIS account's company. */
function ownCache(user, cache) {
  const companyId = Number(user?.companyId) || null;
  if (!companyId || user?.isSuperAdmin) return null;               // platform account
  if (!cache?.status || !cache.companyId) return null;              // nothing known, or a pre-fix cache
  if (Number(cache.companyId) !== companyId) return null;           // another company's
  return cache;
}

/* Pure rule (tested): only a suspended company is locked out. */
export function isLocked(user, cache) {
  const c = ownCache(user, cache);
  return !!c && c.status === "suspended";
}

/* Pure rule (tested): unpaid past the grace days — the server said so. */
export function isReadOnly(user, cache) {
  const c = ownCache(user, cache);
  if (!c || c.status === "suspended") return false;
  return c.readOnly === true || c.status === "expired";
}

export function isSubscriptionExpired() {
  return isLocked(readJsonKey("currentUser"), readJsonKey(SUB_CACHE_KEY));
}

export function isCompanyReadOnly() {
  return isReadOnly(readJsonKey("currentUser"), readJsonKey(SUB_CACHE_KEY));
}

/* Store what the server said about the signed-in account's company. */
export function writeSubscriptionCache(companyId, s) {
  try {
    localStorage.setItem(SUB_CACHE_KEY, JSON.stringify({
      companyId: Number(companyId),
      status: s?.status,
      readOnly: s?.readOnly ?? s?.read_only ?? null,
      end_date: s?.end_date ?? s?.endDate ?? null,
      plan: s?.plan ?? s?.planName ?? null,
      fetchedAt: Date.now(),
    }));
  } catch (err) { console.warn("subscriptionLock.js: ignored error", err); /* storage unavailable — the server still refuses writes */  }
}

/* A write was refused as read-only (402): remember it until the next refresh,
   and tell the bar to show. */
export function markReadOnly() {
  try {
    const user = readJsonKey("currentUser");
    const c = readJsonKey(SUB_CACHE_KEY);
    if (Number(user?.companyId) > 0 && !user.isSuperAdmin) {
      localStorage.setItem(SUB_CACHE_KEY, JSON.stringify({
        ...c, companyId: Number(user.companyId), status: c.status || "expired", readOnly: true,
        fetchedAt: Date.now() - SUB_CACHE_MAX_AGE + 5 * 60 * 1000, // re-ask the server in 5 min
      }));
    }
  } catch (err) { console.warn("subscriptionLock.js: ignored error", err); /* ignore */  }
  try { window.dispatchEvent(new Event(READ_ONLY_EVENT)); } catch (err) { console.warn("subscriptionLock.js: ignored error", err); /* ignore */  }
}

/* Whether the cache needs a refresh for this account. */
export function needsRefresh(user, cache, now = Date.now()) {
  const companyId = Number(user?.companyId) || null;
  if (!companyId || user?.isSuperAdmin) return false;
  return Number(cache?.companyId) !== companyId || now - (cache?.fetchedAt || 0) >= SUB_CACHE_MAX_AGE;
}

export function refreshSubscriptionCache(apiBase) {
  const user = readJsonKey("currentUser");
  if (!needsRefresh(user, readJsonKey(SUB_CACHE_KEY)) || !localStorage.getItem("authToken")) return;
  const companyId = Number(user.companyId);
  fetch(`${apiBase}/api/subscription`)
    .then((r) => r.json())
    .then((data) => {
      const s = data?.ok ? data.subscription : null;
      if (s && Number(s.company_id) === companyId) writeSubscriptionCache(companyId, s);
    })
    .catch((err) => { console.warn("subscriptionLock.js: ignored error", err); }); // non-fatal
}
