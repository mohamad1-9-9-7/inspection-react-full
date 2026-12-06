// src/pages/haccp and iso/Kitchen/HaccpManual/khmPreview.jsx
// Opens a linked record / module of the system in a pop-up window over the
// manual instead of leaving the page. The page is the real app route shown
// in a same-origin frame, so it works exactly as usual (view, fill, save);
// closing the pop-up returns to the same place in the manual.

import React, { useEffect, useState } from "react";
import { L, tx } from "./khmBase";

const T = {
  open: L("Open full page", "فتح بصفحة كاملة"),
  close: L("Close", "إغلاق"),
  loading: L("Loading…", "جارٍ التحميل…"),
};

/** URL of an app route for the frame (BrowserRouter, or HashRouter in the desktop app). */
export function frameUrl(route) {
  if (typeof window === "undefined") return route;
  const r = route.startsWith("/") ? route : `/${route}`;
  if (window.location.protocol === "file:" || window.location.hash.startsWith("#/")) {
    return `${window.location.pathname}${window.location.search}#${r}`;
  }
  return r;
}

export default function RecordPreview({ lang, route, title, onClose, onOpenFull }) {
  const t = (v) => tx(v, lang);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="khm-modal-back"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="khm-modal khm-preview">
        <div className="khm-modal-head">
          <b className="fs-md">📄 {title}</b>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="khm-btn soft fs-sm" onClick={onOpenFull}>↗ {t(T.open)}</button>
            <button type="button" className="khm-btn icon" onClick={onClose} aria-label={t(T.close)} title={t(T.close)}>✕</button>
          </div>
        </div>
        <div className="khm-preview-body">
          {!loaded ? <div className="khm-preview-loading fs-sm">⏳ {t(T.loading)}</div> : null}
          <iframe title={title} src={frameUrl(route)} onLoad={() => setLoaded(true)} />
        </div>
      </div>
    </div>
  );
}
