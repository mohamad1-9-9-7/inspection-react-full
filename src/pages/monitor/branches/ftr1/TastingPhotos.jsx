// src/pages/monitor/branches/ftr1/TastingPhotos.jsx
// Photos on a Food Tasting product row.
//   <TastingPhotoInput>   input + saved-report edit: square tiles, a "+" tile,
//                          ✕ on each tile (also deletes the hosted file).
//   <TastingPhotoGallery> saved-report view: tiles that open the shared
//                          full-screen ImageLightbox (zoom, arrows, download).
// Files go to Cloudinary through utils/imageUpload — the row keeps URLs only.
import React, { useRef, useState } from "react";
import ImageLightbox, { Thumb } from "../../../haccp-iso/_shared/ImageLightbox";
import { uploadImage, deleteImage } from "../../../../utils/imageUpload";
import { MAX_TASTING_PHOTOS } from "./ftr1Tasting";

/** The row's photo URLs (tolerates a missing or odd value). */
export const tastingPhotosOf = (v) =>
  (Array.isArray(v) ? v : []).filter((u) => typeof u === "string" && /^https?:\/\//i.test(u));

const TILE = 68;

export function TastingPhotoInput({ value, onChange, ar = false, max = MAX_TASTING_PHOTOS }) {
  const urls = tastingPhotosOf(value);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const fileRef = useRef(null);
  const left = max - urls.length;
  const T = (en, a) => (ar ? a : en);

  const pick = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, Math.max(0, left));
    e.target.value = "";
    if (!files.length) return;
    setBusy(true);
    setErr("");
    const added = [];
    try {
      for (const f of files) added.push(await uploadImage(f, "tasting_photo"));
    } catch (x) {
      setErr(T("Upload failed: ", "فشل رفع الصورة: ") + (x?.message || x));
    } finally {
      setBusy(false);
      if (added.length) onChange([...urls, ...added].slice(0, max));
    }
  };

  const remove = (u) => {
    onChange(urls.filter((x) => x !== u));
    deleteImage(u).catch((x) => console.warn("TastingPhotos.jsx: ignored error", x));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
        {urls.map((u) => (
          <div key={u} style={{ position: "relative", width: TILE, height: TILE, flex: "0 0 auto" }}>
            <Thumb url={u} alt="" style={{ width: TILE, height: TILE, objectFit: "cover", borderRadius: 10, border: "1px solid #cbd5e1", display: "block" }} />
            <button
              type="button"
              onClick={() => remove(u)}
              title={T("Remove photo", "حذف الصورة")}
              aria-label={T("Remove photo", "حذف الصورة")}
              style={{ position: "absolute", top: 3, insetInlineEnd: 3, width: 20, height: 20, borderRadius: 999, border: "none", background: "rgba(15,23,42,.8)", color: "#fff", fontSize: 11, fontWeight: 900, lineHeight: "20px", padding: 0, cursor: "pointer" }}
            >✕</button>
          </div>
        ))}
        {left > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            title={T("Add photos", "إضافة صور")}
            style={{ width: TILE, height: TILE, flex: "0 0 auto", borderRadius: 10, border: "1.5px dashed #2563eb", background: "#f8fbff", color: "#1d4ed8", cursor: busy ? "wait" : "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 11, lineHeight: 1.2, padding: 0 }}
          >
            <span style={{ fontSize: 20, lineHeight: 1 }}>{busy ? "⏳" : "＋"}</span>
            {T("Photo", "صورة")}
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" multiple={left > 1} onChange={pick} style={{ display: "none" }} />
      </div>
      <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700 }}>{urls.length}/{max}</div>
      {err && <div style={{ color: "#b91c1c", fontSize: 11, fontWeight: 700, textAlign: "center" }}>{err}</div>}
    </div>
  );
}

export function TastingPhotoGallery({ photos, title = "", ar = false, size = 56 }) {
  const urls = tastingPhotosOf(photos);
  const [open, setOpen] = useState(-1);
  const T = (en, a) => (ar ? a : en);
  if (!urls.length) return <span style={{ color: "#94a3b8" }}>—</span>;
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
        {urls.map((u, k) => (
          <button
            key={u}
            type="button"
            onClick={() => setOpen(k)}
            title={T("Open photo", "فتح الصورة")}
            aria-label={T("Open photo", "فتح الصورة")}
            style={{ padding: 0, border: "none", background: "none", cursor: "zoom-in", borderRadius: 8, flex: "0 0 auto" }}
          >
            <Thumb url={u} alt="" style={{ width: size, height: size, objectFit: "cover", borderRadius: 8, border: "1px solid #cbd5e1", display: "block" }} />
          </button>
        ))}
      </div>
      {open >= 0 && (
        <ImageLightbox
          images={urls.map((url) => ({ url, name: "" }))}
          index={open}
          title={title}
          isAr={ar}
          onClose={() => setOpen(-1)}
        />
      )}
    </>
  );
}

