// src/pages/recipes/RecipePhoto.jsx
//
// 📷 Photos on the recipes screens are the PRODUCTS CATALOG's photos (keyed by
// item code, utils/productMedia). Adding one here uploads it to Cloudinary and
// saves it on that catalog entry — one picture, shown in the catalog, the
// recipes and everywhere else the code appears. Never base64.

import React, { useRef, useState } from "react";
import { imagesOf, setProductExtras, fetchProductMedia } from "../../utils/productMedia";
import { thumbUrl, uploadImage } from "../../utils/imageUpload";
import { getCurrentUser } from "../../utils/perms";

const who = () => { const u = getCurrentUser(); return u.displayName || u.username || u.name || ""; };

/** A small photo square — click it (when allowed) to add a photo. */
export default function RecipePhoto({ media, code, name, size = 52, canAdd, t, onSaved, onError, label }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const img = imagesOf(media, code)[0];
  const initials = String(name || "?").replace(/[^A-Za-z؀-ۿ ]/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !code) return;
    setBusy(true);
    try {
      const url = await uploadImage(file, "product_catalog");
      const live = await fetchProductMedia();
      await setProductExtras(code, { images: [...imagesOf(live, code), url] }, who());
      onSaved && onSaved();
    } catch (err) {
      onError && onError(err?.message || String(err));
    } finally {
      setBusy(false);
    }
  };

  const box = (
    <div className={`av ${canAdd && code ? "av-add" : ""}`} style={{ width: size, height: size, flexBasis: size }}
      title={canAdd && code ? `${t.addPhoto} — ${t.photoHint}` : undefined}
      onClick={canAdd && code && !busy ? (e) => { e.stopPropagation(); ref.current?.click(); } : undefined}>
      {busy ? <span className="spin" /> : img ? <img src={thumbUrl(img, size * 2)} alt="" loading="lazy" /> : canAdd && code ? <span className="cam">📷</span> : initials}
      {canAdd && code && <input ref={ref} type="file" accept="image/*" style={{ display: "none" }} onChange={pick} onClick={(e) => e.stopPropagation()} />}
    </div>
  );
  if (!label) return box;
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      {box}
      {canAdd && code && !img && (
        <button type="button" className="b sm noprint" disabled={busy} onClick={(e) => { e.stopPropagation(); ref.current?.click(); }}>
          {busy ? t.uploading : t.addPhoto}
        </button>
      )}
    </span>
  );
}
