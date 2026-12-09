// src/pages/monitor/branches/_shared/floatingPopup.js
// Placement for suggestion lists drawn in a portal on <body> (position:fixed).
// An absolute popup inside a table wrapper with overflow:auto/hidden gets
// clipped and hides behind the table; a fixed one placed from the input's
// rect does not. Opens upward when there is no room below; follows scroll.
import { useLayoutEffect, useState } from "react";

export const POP_MAX_H = 240;
/** Style for the popup (left/top|bottom/minWidth/maxHeight) or null. */
export function usePopupPlace(open, anchorRef, maxH = POP_MAX_H) {
  const [place, setPlace] = useState(null);
  useLayoutEffect(() => {
    if (!open) { setPlace(null); return undefined; }
    let raf = 0;
    const measure = () => {
      const el = anchorRef?.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const below = window.innerHeight - r.bottom;
      const up = below < maxH + 12 && r.top > below;
      setPlace({
        left: Math.max(4, Math.min(r.left, window.innerWidth - 384)),
        minWidth: r.width,
        ...(up ? { bottom: window.innerHeight - r.top + 3 } : { top: r.bottom + 3 }),
        maxHeight: Math.max(120, Math.min(maxH, (up ? r.top : below) - 12)),
      });
    };
    const onMove = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, anchorRef, maxH]);
  return place;
}
