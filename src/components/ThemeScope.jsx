// src/components/ThemeScope.jsx
// Shows the glass looks only on the pages in GLASS_PAGES (utils/theme.js): sets
// <html data-glass-page> while the theme is a glass look ("glass", "ice" or "crystal") and
// the route is one of them. Rendered inside the top tools row (TopTools.jsx), so
// it runs on every page.
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { applyGlassPage, getTheme, isGlassPage, isGlassTheme, normalizeTheme } from "../utils/theme";

export default function ThemeScope() {
  const { pathname } = useLocation();
  const [theme, setThemeState] = useState(getTheme);

  useEffect(() => {
    const onChange = (e) => setThemeState(normalizeTheme(e.detail));
    window.addEventListener("app:theme-changed", onChange);
    return () => window.removeEventListener("app:theme-changed", onChange);
  }, []);

  useEffect(() => {
    applyGlassPage(isGlassTheme(theme) && isGlassPage(pathname));
  }, [theme, pathname]);

  return null;
}
