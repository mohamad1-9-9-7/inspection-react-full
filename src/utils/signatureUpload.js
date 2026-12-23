// src/utils/signatureUpload.js
//
// A drawn signature (components/SignaturePad) reaches the form as a base64 PNG.
// Project rule: no base64 images are stored in a report. Every image goes to
// Cloudinary through uploadImage(), and the record keeps the hosted URL.
//
// persistSignature() is called once, at save time (not on every stroke):
//   • a data URI  → uploaded, returns the hosted URL;
//   • a URL or "" → returned unchanged, so a re-save uploads nothing.
import { isDataUri, uploadImage } from "./imageUpload";

/** "data:image/png;base64,…" → a File that uploadImage can send. */
export function signatureFile(dataUrl, name = "signature.png") {
  const comma = String(dataUrl).indexOf(",");
  const head = comma >= 0 ? String(dataUrl).slice(0, comma) : "";
  const body = comma >= 0 ? String(dataUrl).slice(comma + 1) : "";
  const type = (head.match(/^data:([^;,]+)/i) || [])[1] || "image/png";
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], name, { type });
}

/** The stored value for a signature: its hosted URL, or the value as it was. */
export async function persistSignature(value, purpose = "signature") {
  if (!isDataUri(value)) return value || "";
  return uploadImage(signatureFile(value), purpose);
}
