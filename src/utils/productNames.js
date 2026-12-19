// src/utils/productNames.js
//
// 🔤 ONE name per product, in both languages, for every screen.
//   English = the products catalog name (items.json + the server catalog layer)
//   Arabic  = product_media.nameAr (edited in the catalog's product window or
//             imported in bulk from the catalog's "عربي ⇅" tool)
// A screen asks nameOf(code, fallback) and gets the name in the account's
// language — Arabic falls back to English, English falls back to the name the
// record itself carries (a code the catalog doesn't know yet).
// Change a name in the catalog and every screen that uses this shows it.

import { useCallback, useEffect, useMemo, useState } from "react";
import { cachedProductMedia, fetchProductMedia, MEDIA_EVENT, nameArOf } from "./productMedia";
import { normalizeCode, useProductCatalog } from "../pages/monitor/branches/_shared/ProductPicker";

let mediaOnce = null;

/** Pure resolver (no React): catalog Map<normalizedCode, item>, media map. */
export function resolveName(code, fallback, lang, catalog, media) {
  const c = String(code || "").trim();
  const en = (c && catalog?.get(normalizeCode(c))?.description) || String(fallback || "").trim() || c;
  if (lang !== "ar" || !c) return en;
  return nameArOf(media, c) || en;
}

export function useProductNames(lang) {
  const { allItems } = useProductCatalog();
  const [media, setMedia] = useState(() => cachedProductMedia());
  useEffect(() => {
    let alive = true;
    if (!mediaOnce) mediaOnce = fetchProductMedia();
    mediaOnce.then((m) => { if (alive) setMedia(m); });
    const on = () => setMedia(cachedProductMedia());
    window.addEventListener(MEDIA_EVENT, on);
    return () => { alive = false; window.removeEventListener(MEDIA_EVENT, on); };
  }, []);
  const catalog = useMemo(() => {
    const m = new Map();
    allItems.forEach((it) => { const k = normalizeCode(it.item_code); if (k) m.set(k, it); });
    return m;
  }, [allItems]);
  const nameOf = useCallback((code, fallback) => resolveName(code, fallback, lang, catalog, media), [lang, catalog, media]);
  /* both names, for search boxes that must find either */
  const bothOf = useCallback((code, fallback) => {
    const en = resolveName(code, fallback, "en", catalog, media);
    const ar = code ? nameArOf(media, code) : "";
    return ar ? `${en} ${ar}` : en;
  }, [catalog, media]);
  return { nameOf, bothOf, media, catalog };
}
