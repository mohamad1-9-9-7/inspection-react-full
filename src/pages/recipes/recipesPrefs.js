// src/pages/recipes/recipesPrefs.js
//
// How THIS viewer likes the recipes list laid out — a per-device screen
// preference (like the catalog's hidden columns), never data: the recipes
// themselves are only on the server.

import { useCallback, useState } from "react";

const KEY = "kitchen_recipes_view_v1";

export const DEFAULT_PREFS = {
  view: "cards",        // cards | table | compact
  density: "normal",    // normal | dense
  groupBy: "none",      // none | type | chef | month | status | health
  sort: "name",         // name | code | lines | date | health
  show: { code: true, stats: true, mix: true, who: true, catalog: true, status: true, health: true, photo: true },
};

const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!v || typeof v !== "object") return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...v, show: { ...DEFAULT_PREFS.show, ...(v.show || {}) } };
  } catch {
    return DEFAULT_PREFS;
  }
};

export function useRecipePrefs() {
  const [prefs, setPrefs] = useState(read);
  const update = useCallback((patch) => {
    setPrefs((p) => {
      const next = typeof patch === "function" ? patch(p) : { ...p, ...patch };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (err) { console.warn("recipesPrefs.js: ignored error", err); /* preference only */  }
      return next;
    });
  }, []);
  const reset = useCallback(() => {
    try { localStorage.removeItem(KEY); } catch (err) { console.warn("recipesPrefs.js: ignored error", err); /* preference only */  }
    setPrefs(DEFAULT_PREFS);
  }, []);
  return [prefs, update, reset];
}
