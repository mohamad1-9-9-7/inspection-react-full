// src/components/ThemeToggle.jsx
// The day / night switch for the iOS look, in the top tools row. Shows the mode
// you would switch to: a moon in day, a sun in night. The mode itself is in
// utils/theme.js and styles/theme-ios.css.
import React, { useEffect, useState } from "react";
import { getTheme, setTheme } from "../utils/theme";

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false">
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4.2" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
      </g>
    </svg>
  );
}

export default function ThemeToggle() {
  const [mode, setMode] = useState(getTheme);

  useEffect(() => {
    const onChange = (e) => setMode(e.detail);
    window.addEventListener("app:theme-changed", onChange);
    return () => window.removeEventListener("app:theme-changed", onChange);
  }, []);

  const dark = mode === "dark";
  const label = dark ? "الوضع النهاري / Day mode" : "الوضع الليلي / Night mode";

  return (
    <button
      type="button"
      className="theme-toggle-btn"
      onClick={() => setTheme(dark ? "light" : "dark")}
      title={label}
      aria-label={label}
      aria-pressed={dark}
    >
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
