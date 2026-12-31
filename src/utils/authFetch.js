// Patches the global fetch ONCE so every existing `fetch(`${API_BASE}/...`)`
// call site in the app (250+ files) automatically sends the session token —
// without having to touch each call site individually.
import { API_BASE, IMAGE_API_BASE } from "../config/api";
import { windowRuleForType, canSeeFullHistory, filterRowsByWindow } from "./reportWindow";
import { captureReportRows, isAdminViewer } from "./entryStamp";
import { markReadOnly } from "./subscriptionLock";

const ORIGINAL_FETCH = window.fetch.bind(window);
const API_ORIGINS = [API_BASE, IMAGE_API_BASE].filter(Boolean);

// Dozens of report views cache their data in localStorage/sessionStorage
// (offline resilience, "recent reports" lists, etc.) under fixed keys that
// aren't scoped per user/company. If we only removed currentUser+authToken
// on logout, the next login on the same browser — a different account, or a
// different company entirely — would still see that stale cached data. So
// logout/session-expiry must wipe everything except pure UI prefs.
// The login page's own conveniences (language, theme, remembered username)
// survive a sign-out too, or "remember me" forgets the user on every logout.
const PRESERVE_KEYS = ["settings_lang", "ui_theme", "ui_font_scale", "lp_lang", "lp_theme", "lp_remember_user"];

export function clearAppSession() {
  try {
    const preserved = {};
    PRESERVE_KEYS.forEach((k) => {
      const v = localStorage.getItem(k);
      if (v !== null) preserved[k] = v;
    });
    localStorage.clear();
    Object.entries(preserved).forEach(([k, v]) => localStorage.setItem(k, v));
  } catch (err) { console.warn("authFetch.js: ignored error", err); /* ignore */  }
  try { sessionStorage.clear(); } catch (err) { console.warn("authFetch.js: ignored error", err); /* ignore */  }
}

function targetsApi(url) {
  return API_ORIGINS.some((base) => url.startsWith(base));
}

/* ------------------------------------------------------------------
   429 resilience for /api/reports reads
   ------------------------------------------------------------------
   The server caps report reads at 120/min per IP. Report views fetch
   `/api/reports?type=…` directly in ~250 files, and a dashboard that
   mounts many types fires them all in one burst — enough to trip the
   limiter, which surfaced as red 429s and blank screens with no
   recovery.

   Fixing it here (the one place every API fetch already funnels
   through) covers all 250 call sites without editing any of them:

   1. Throttle — never let more than MAX_INFLIGHT report reads run at
      once, so a burst is spread out instead of hammering the limiter.
   2. Retry — when a 429 still comes back, honour the server's
      `Retry-After` (capped) and try again a few times, so a transient
      rate-limit heals itself instead of failing the screen.

   Scoped to GET/HEAD on /api/reports only: writes must never be blindly
   retried (double-post risk), and non-report calls are left untouched. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const MAX_INFLIGHT = 4;
let _inflight = 0;
const _waiters = [];
function _acquire() {
  if (_inflight < MAX_INFLIGHT) { _inflight += 1; return Promise.resolve(); }
  return new Promise((resolve) => _waiters.push(resolve));
}
function _release() {
  _inflight -= 1;
  const next = _waiters.shift();
  if (next) { _inflight += 1; next(); }
}

function isReportRead(url, method) {
  const m = String(method || "GET").toUpperCase();
  return (m === "GET" || m === "HEAD") && /\/api\/reports(\?|\/|$)/.test(url);
}

/* The server defaults report reads to LIMIT 200 (max 5000). ~250 views fetch
   `/api/reports?type=X` with no `limit`, so every type with more than 200
   records silently lost the rest — a Date Tree that showed 200 of 314, reports
   that "disappeared". Rather than edit 250 call sites, raise the default here:
   if a report read names a `type` but no `limit`, request the full 5000. An
   explicit `limit` from the caller is always respected; `?dates=1` / `:id` /
   `reportDate=` ignore the param, so adding it there is harmless. */
function withFullLimit(url) {
  if (typeof url !== "string") return url;
  if (!/\/api\/reports(\?|$)/.test(url.split("#")[0])) return url; // collection only
  if (/[?&]limit=/.test(url)) return url;                          // caller set one
  if (!/[?&]type=/.test(url)) return url;                          // not a list read
  return url + (url.includes("?") ? "&" : "?") + "limit=5000";
}

/* ------------------------------------------------------------------
   Multi-tenant: which company a super-admin is "inside" right now
   ------------------------------------------------------------------
   A regular account's company is fixed server-side by its own token —
   nothing here changes for it. Only the platform owner (isSuperAdmin)
   picks a company from the switcher, and that choice has to reach the
   server on every call for it to mean anything. Doing it once here
   covers every existing call site, the same way the token and the
   limit=5000 above already do.

   Restricted to the endpoints the server actually reads ?company_id= on
   (routes/reports.cjs, routes/admin.cjs, and utils/tenant.cjs for the
   catalogue + e-mail). Extending this to a new endpoint means teaching
   that endpoint the query param first — adding a path here alone does
   nothing. "/api/email" also covers /api/email-history. */
const COMPANY_SCOPED_PATHS = [
  "/api/reports",
  "/api/app-users",
  // each company has its own product catalogue
  "/api/catalog",
  "/api/items",
  "/api/product-catalog",
  // direct sending is per company (only a company with its own mailbox)
  "/api/email",
  // uploads land in the company's own storage folder (routes/media.cjs)
  "/api/images",
  // running / paused / out of service log of each company's coolers
  "/api/cooler-status",
];

function withActiveCompany(url) {
  if (typeof url !== "string") return url;
  try {
    const cu = JSON.parse(localStorage.getItem("currentUser") || "{}");
    if (!cu.isSuperAdmin) return url; // موظف عادي — نطاقه ثابت بالتوكن أصلاً
    const company = JSON.parse(localStorage.getItem("activeCompany") || "null");
    if (!company?.id) return url; // بلا اختيار = بلا حصر (الوضع الحالي)
    if (/[?&]company_id=/.test(url)) return url; // الطالب حدد وحدة يدوياً
    if (!COMPANY_SCOPED_PATHS.some((p) => url.includes(p))) return url;
    return url + (url.includes("?") ? "&" : "?") + `company_id=${company.id}`;
  } catch {
    return url;
  }
}

/* ------------------------------------------------------------------
   Report visibility window (see utils/reportWindow.js)
   ------------------------------------------------------------------
   Non-admin accounts only see recent reports: POS 10/11/15/19 for the
   last 30 days, returns reports for the last 2 months. Because every
   `/api/reports?type=…` list read funnels through this wrapper, trimming
   the response here hides older rows from the Date Tree, search, exports
   and everything else at once — without touching any of the ~250 views.
   Accounts with the section's "history" op (and all admins) are exempt,
   so their reads are returned untouched with no parsing overhead. */
function reportTypeParam(url) {
  const q = String(url).split("?")[1];
  if (!q) return "";
  const p = new URLSearchParams(q);
  return p.get("type") || p.get("reportType") || "";
}

async function applyReportWindow(url, res) {
  try {
    const type = reportTypeParam(url);
    if (!type) return res;
    const rule = windowRuleForType(type);
    if (!rule || canSeeFullHistory(rule.section)) return res;
    if (!res.ok) return res;
    if (!/json/i.test(res.headers.get("content-type") || "")) return res;

    // Read a clone so the original body stays intact if anything goes wrong.
    const data = await res.clone().json().catch(() => null);
    if (data == null) return res;

    let filtered;
    if (Array.isArray(data)) filtered = filterRowsByWindow(type, data);
    else if (Array.isArray(data.data)) filtered = { ...data, data: filterRowsByWindow(type, data.data) };
    else if (Array.isArray(data.items)) filtered = { ...data, items: filterRowsByWindow(type, data.items) };
    else return res;

    const headers = new Headers(res.headers);
    headers.delete("content-length");
    return new Response(JSON.stringify(filtered), {
      status: res.status,
      statusText: res.statusText,
      headers,
    });
  } catch {
    return res;
  }
}

async function withRetry(send, { retries = 4, signal } = {}) {
  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const res = await send();
    if (res.status !== 429 || attempt >= retries || signal?.aborted) return res;
    const ra = Number(res.headers.get("Retry-After"));
    const backoff = Number.isFinite(ra) && ra > 0
      ? Math.min(ra * 1000, 8000)
      : Math.min(500 * 2 ** attempt, 8000) + Math.floor(Math.random() * 300);
    attempt += 1;
    await sleep(backoff);
  }
}

/* ── Double-tap guard for report creation ──
   The branch forms keep Save enabled while the request is in flight, and on a
   slow connection people tap again. Each tap POSTed a brand-new record (and
   got a fresh _outboxId, so the outbox could not tell them apart): POS 10/11
   personal-hygiene and FTR 2 temperature sheets carry dozens of days with two
   identical records saved 10–16 s apart. An identical POST /api/reports within
   a minute now shares the first request's response instead of filing again.
   A failed request is forgotten at once, so a genuine retry still goes out. */
const CREATE_DEDUPE_MS = 60 * 1000;
const RECENT_CREATES = new Map(); // key → { at, promise<Response> }

function createDedupeKey(url, method, init) {
  if (String(method).toUpperCase() !== "POST" || typeof init?.body !== "string") return null;
  let path;
  try { path = new URL(url, window.location.href).pathname; } catch { return null; }
  if (!/\/api\/reports\/?$/.test(path)) return null;
  try {
    const body = JSON.parse(init.body);
    if (!body?.type || !body.payload || typeof body.payload !== "object") return null;
    // stamps that differ between two taps of the same sheet
    const { savedAt: _savedAt, _outboxId, createdAt: _createdAt, updatedAt: _updatedAt, ...rest } = body.payload;
    return `${body.type}|${JSON.stringify(rest)}`;
  } catch {
    return null;
  }
}

window.fetch = function authFetch(input, init = {}) {
  const url = typeof input === "string" ? input : input?.url || "";

  if (!targetsApi(url)) {
    return ORIGINAL_FETCH(input, init);
  }

  const method = init.method || (typeof input !== "string" ? input?.method : "") || "GET";

  // Raise the 200-row default to the full set for unbounded list reads.
  let reqInput = input;
  if (isReportRead(url, method) && typeof input === "string") {
    reqInput = withFullLimit(input);
  }
  if (typeof reqInput === "string") {
    reqInput = withActiveCompany(reqInput);
  }

  const token = localStorage.getItem("authToken");
  let nextInit = init;
  if (token) {
    const headers = new Headers(init.headers || (typeof input !== "string" ? input.headers : undefined));
    if (!headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
    nextInit = { ...init, headers };
  }

  const send = () => ORIGINAL_FETCH(reqInput, nextInit);

  const dedupeKey = createDedupeKey(url, method, init);
  if (dedupeKey) {
    const now = Date.now();
    for (const [k, v] of RECENT_CREATES) if (now - v.at > CREATE_DEDUPE_MS) RECENT_CREATES.delete(k);
    const hit = RECENT_CREATES.get(dedupeKey);
    if (hit) return hit.promise.then((r) => r.clone()).then(finishResponse);
  }

  const run = isReportRead(url, method)
    ? _acquire()
        .then(() => withRetry(send, { retries: 4, signal: nextInit.signal }))
        .finally(_release)
    : send();

  if (dedupeKey) {
    const entry = { at: Date.now(), promise: run };
    RECENT_CREATES.set(dedupeKey, entry);
    const forget = () => { if (RECENT_CREATES.get(dedupeKey) === entry) RECENT_CREATES.delete(dedupeKey); };
    run.then((r) => { if (!r.ok) forget(); }, forget);
    // every caller (the first included) reads its own copy of the body
    return run.then((r) => r.clone()).then(finishResponse);
  }

  return run.then(finishResponse);

  function finishResponse(res) {
    const isLoginCall = url.includes("/api/auth/login");
    /* `authRedirect: false` — an optional call the caller handles itself (the
       Excel backup's admin-only tables). /api/reports still answers an expired
       token while REQUIRE_AUTH is off, so an account can work for days on a
       dead token; the first strict endpoint it touches must not throw away a
       backup that is half done. */
    const optOut = init && init.authRedirect === false;
    if (res.status === 401 && !isLoginCall && !optOut) {
      clearAppSession();
      // The public /demo and /readiness pages have no session to lose — never bounce a visitor off them.
      // Nor a referrer on its private /ref/<token> page, nor an inspector on /inspector/<token>.
      if (!["/", "/demo", "/readiness"].includes(window.location.pathname) && !window.location.pathname.startsWith("/ref/") && !window.location.pathname.startsWith("/inspector/")) {
        window.location.href = "/";
      }
      return res;
    }
    // Unpaid past the grace days: the server refuses writes (utils/billingGate.cjs).
    // Show the read-only bar; the caller still gets the 402 and shows its own error.
    if (res.status === 402) {
      res.clone().json().then((j) => { if (j && j.error === "subscription_read_only") markReadOnly(); }).catch((err) => { console.warn("authFetch.js: ignored error", err); });
      return res;
    }
    // Trim windowed report lists for non-privileged accounts.
    if (isReportRead(url, method)) {
      // 🕒 admins: remember who entered each loaded report (TopTools entry log)
      if (res.ok && isAdminViewer()) {
        res.clone().json().then(captureReportRows).catch((err) => { console.warn("authFetch.js: ignored error", err); });
      }
      return applyReportWindow(url, res);
    }
    return res;
  }
};
