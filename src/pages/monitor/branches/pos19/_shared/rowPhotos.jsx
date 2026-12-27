// src/pages/monitor/branches/pos19/_shared/rowPhotos.jsx
// ───────────────────────────────────────────────────────────────────────────
// Photos on a kitchen row (phone QR screens): at most MAX_ROW_PHOTOS per row,
// uploaded to Cloudinary (utils/imageUpload) — the row keeps only the URLs in
// `photos: [url, url]`. Never base64.
//
//   <RowPhotosInput value={urls} onChange={setUrls} ar />   phone: take / pick
//   <RowPhotoThumbs photos={row.photos} />                   sheets + views
// ───────────────────────────────────────────────────────────────────────────
import React, { useRef, useState } from "react";
import { uploadImage, deleteImage } from "../../../../../utils/imageUpload";

export const MAX_ROW_PHOTOS = 2;

/** The row's photo URLs (tolerates a missing / odd value). */
export const photosOf = (v) => (Array.isArray(v) ? v : []).filter((u) => typeof u === "string" && /^https?:\/\//i.test(u));

export function RowPhotosInput({ value, onChange, ar = false, max = MAX_ROW_PHOTOS, purpose = "pos19_phone_photo" }) {
  const urls = photosOf(value);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const fileRef = useRef(null);
  const T = (en, a) => (ar ? a : en);
  const left = max - urls.length;

  const pick = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, Math.max(0, left));
    e.target.value = "";
    if (!files.length) return;
    setBusy(true); setErr("");
    const added = [];
    try {
      for (const f of files) added.push(await uploadImage(f, purpose));
    } catch (x) {
      setErr(T("Upload failed: ", "فشل رفع الصورة: ") + (x?.message || x));
    } finally {
      setBusy(false);
      if (added.length) onChange([...urls, ...added].slice(0, max));
    }
  };

  const remove = (u) => {
    onChange(urls.filter((x) => x !== u));
    deleteImage(u).catch((err) => { console.warn("rowPhotos.jsx: ignored error", err); });
  };

  return (
    <div>
      <div style={{ fontSize: 12, fontWeight: 800, color: "#475569", marginBottom: 4 }}>
        📷 {T(`Photos (optional, max ${max})`, `الصور (اختياري، حد أقصى ${max})`)}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {urls.map((u) => (
          <div key={u} style={{ position: "relative", width: 76, height: 76 }}>
            <a href={u} target="_blank" rel="noreferrer">
              <img src={u} alt="" style={{ width: 76, height: 76, objectFit: "cover", borderRadius: 10, border: "1px solid #cbd5e1" }} />
            </a>
            <button type="button" onClick={() => remove(u)} title={T("Remove photo", "حذف الصورة")}
              style={{ position: "absolute", top: -8, insetInlineEnd: -8, width: 26, height: 26, borderRadius: 999, border: "1px solid #fecaca", background: "#fff", color: "#dc2626", fontWeight: 900, cursor: "pointer", lineHeight: 1 }}>✕</button>
          </div>
        ))}
        {left > 0 && (
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
            style={{ width: 76, height: 76, borderRadius: 10, border: "1.5px dashed #2563eb", background: "#f8fbff", color: "#1d4ed8", fontWeight: 900, cursor: "pointer", fontSize: 13 }}>
            {busy ? "⏳" : <>📷<br />{T("Add", "إضافة")}</>}
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" multiple={left > 1} onChange={pick} style={{ display: "none" }} />
      </div>
      {err && <div style={{ color: "#b91c1c", fontSize: 12, fontWeight: 700, marginTop: 4 }}>{err}</div>}
    </div>
  );
}

/** Small linked thumbnails — nothing when the row has no photos. */
export function RowPhotoThumbs({ photos, size = 40 }) {
  const urls = photosOf(photos);
  if (!urls.length) return null;
  return (
    <span style={{ display: "inline-flex", gap: 4, marginTop: 4, flexWrap: "wrap", justifyContent: "center" }}>
      {urls.map((u) => (
        <a key={u} href={u} target="_blank" rel="noreferrer" title="📷">
          <img src={u} alt="" style={{ width: size, height: size, objectFit: "cover", borderRadius: 6, border: "1px solid #cbd5e1", display: "block" }} />
        </a>
      ))}
    </span>
  );
}
