// src/pages/dashboard/dashboardPrefs.js
// The account's own dashboard choices: pinned cards (favs) and the last few
// things it opened from the dashboard (recent).
//
// They belong to the ACCOUNT: saved on the server (app_users.ui_prefs,
// PUT /api/auth/me/prefs), returned by the login and cached in
// currentUser.uiPrefs — the same pattern as the interface language
// (utils/appLang.js). localStorage here is only that cache.
import { useEffect, useState } from "react";
import API_BASE from "../../config/api";

const EVENT = "app:dash-prefs";
const MAX_FAVS = 12;
const MAX_RECENT = 6;

function readUser() {
  try { return JSON.parse(localStorage.getItem("currentUser") || "{}") || {}; } catch { return {}; }
}

export function getDashPrefs() {
  const p = readUser().uiPrefs;
  return {
    favs: Array.isArray(p?.favs) ? p.favs.filter((x) => typeof x === "string") : [],
    recent: Array.isArray(p?.recent) ? p.recent.filter((x) => x && x.k && x.r) : [],
    // the account's own order of the cards (ids); cards not listed keep their default place
    order: Array.isArray(p?.order) ? p.order.filter((x) => typeof x === "string") : [],
  };
}

/** Cards in the account's order. Cards it has not arranged yet keep their
 *  default order and come after the arranged ones. */
export function sortByOrder(list, order) {
  const rank = new Map(order.map((id, i) => [id, i]));
  const at = (id) => (rank.has(id) ? rank.get(id) : order.length);
  return [...list].sort((a, b) => at(a.id) - at(b.id));
}

let saveTimer = null;
function save(prefs) {
  const cu = readUser();
  if (!cu.username) return;
  try { localStorage.setItem("currentUser", JSON.stringify({ ...cu, uiPrefs: prefs })); } catch (err) { console.warn("dashboardPrefs.js: ignored error", err); /* storage blocked */  }
  try { window.dispatchEvent(new Event(EVENT)); } catch (err) { console.warn("dashboardPrefs.js: ignored error", err); /* no DOM */  }
  // One request for a burst of changes. fetch is wrapped by authFetch.js,
  // which attaches the session token.
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fetch(`${API_BASE}/api/auth/me/prefs`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      keepalive: true, // opening a card navigates away right after
      body: JSON.stringify({ prefs: getDashPrefs() }),
    }).catch((err) => { console.warn("dashboardPrefs.js: ignored error", err); /* offline: the cached choice stands; saved with the next change */  });
  }, 800);
}

export function toggleFav(id) {
  const p = getDashPrefs();
  const favs = p.favs.includes(id) ? p.favs.filter((x) => x !== id) : [...p.favs, id].slice(-MAX_FAVS);
  save({ ...p, favs });
}

/** Drag reorder of the pinned cards: the card dragged from fromId takes toId's place.
 *  Works on the full saved list, so pins that are hidden for this account keep their slot. */
export function moveFav(fromId, toId) {
  const p = getDashPrefs();
  const from = p.favs.indexOf(fromId);
  const to = p.favs.indexOf(toId);
  if (from < 0 || to < 0 || from === to) return;
  const favs = [...p.favs];
  const [item] = favs.splice(from, 1);
  favs.splice(to, 0, item);
  save({ ...p, favs });
}

/** Drag reorder inside one section (a group, or the search results).
 *  sectionIds = the section's cards in the order they are shown now.
 *  Only the section's own slots in the account order change; cards in other
 *  sections keep their places. */
export function moveCard(fromId, toId, sectionIds) {
  const from = sectionIds.indexOf(fromId);
  const to = sectionIds.indexOf(toId);
  if (from < 0 || to < 0 || from === to) return;
  const next = [...sectionIds];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);

  const p = getDashPrefs();
  const inSection = new Set(sectionIds);
  const base = [...new Set(p.order)];
  for (const id of sectionIds) if (!base.includes(id)) base.push(id);
  let q = 0;
  const order = base.map((id) => (inSection.has(id) ? next[q++] : id));
  save({ ...p, order: order.slice(0, 200) });
}

/** entry = { k: unique key, l: label (reports only), r: in-app route } */
export function pushRecent(entry) {
  if (!entry?.k || !String(entry.r || "").startsWith("/")) return;
  const p = getDashPrefs();
  if (p.recent[0]?.k === entry.k) return; // already on top — no write, no request
  const recent = [{ k: entry.k, l: entry.l || "", r: entry.r }, ...p.recent.filter((x) => x.k !== entry.k)].slice(0, MAX_RECENT);
  save({ ...p, recent });
}

export function useDashPrefs() {
  const [prefs, setPrefs] = useState(getDashPrefs);
  useEffect(() => {
    const h = () => setPrefs(getDashPrefs());
    window.addEventListener(EVENT, h);
    return () => window.removeEventListener(EVENT, h);
  }, []);
  return prefs;
}
