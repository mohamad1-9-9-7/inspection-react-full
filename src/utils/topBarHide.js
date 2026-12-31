// src/utils/topBarHide.js
//
// A page that wants the global top bar (GlobalTopBar, mounted in App.jsx) out of
// the way calls useHideGlobalTopBar(). The bar is hidden for as long as that page
// is mounted, and shown again when it unmounts. The rule that hides it lives in
// styles/globals.css (html[data-topbar-off] .global-top-bar).
//
// Used by the phone QR entry screens (QuickTempPage): a wide, undistracted screen
// for entering temperatures fast.
import { useEffect } from "react";

export const TOP_BAR_OFF_ATTR = "data-topbar-off";

export function useHideGlobalTopBar() {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute(TOP_BAR_OFF_ATTR, "");
    return () => root.removeAttribute(TOP_BAR_OFF_ATTR);
  }, []);
}
