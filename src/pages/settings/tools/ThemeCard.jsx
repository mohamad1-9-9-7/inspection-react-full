// src/pages/settings/tools/ThemeCard.jsx
// Appearance card: the look of the app on this device.
//   Day         the default light palette (Soft Sky)
//   Night       the dark filter (styles/theme-dark.css)
//   Glass       the warm frosted look (styles/theme-glass.css), on every page
//   Frosted Ice the cool frosted look (styles/theme-ice.css), on every page
//   Deep Crystal the dark frosted look (styles/theme-crystal.css), on every page
//   iOS         the iPhone look (styles/theme-ios.css, utils/iosSurfaces.js), on every page
// The choice is saved in this browser (utils/theme.js), as night mode already was.
import React, { useEffect, useState } from "react";
import { ui } from "../_shared/SettingsUIKit";
import { getTheme, normalizeTheme, setTheme } from "../../../utils/theme";

const OPTIONS = [
  {
    id: "light",
    title: "Day",
    desc: "The default light palette.",
    preview: { background: "linear-gradient(160deg,#f0f9ff,#e0f2fe)" },
    sample: { background: "#ffffff", border: "1px solid #e2e8f0" },
  },
  {
    id: "dark",
    title: "Night",
    desc: "Dark surfaces, easier on the eyes.",
    preview: { background: "linear-gradient(160deg,#0f172a,#1e293b)" },
    sample: { background: "#334155", border: "1px solid #475569" },
  },
  {
    id: "glass",
    title: "Glass",
    desc: "Warm frosted cards, from the V2 dashboard.",
    preview: {
      background:
        "radial-gradient(circle at 18% 20%,rgba(251,146,60,.55),transparent 55%)," +
        "radial-gradient(circle at 88% 30%,rgba(45,212,191,.4),transparent 55%)," +
        "linear-gradient(160deg,#f7f1e8,#ebe1d3)",
    },
    sample: {
      background: "rgba(255,255,255,.78)",
      border: "1px solid rgba(120,84,48,.14)",
      boxShadow: "0 6px 14px rgba(120,72,24,.14)",
    },
  },
  {
    id: "ice",
    title: "Frosted Ice",
    desc: "Cool frosted cards, with a soft colour in each corner.",
    preview: {
      background:
        "radial-gradient(circle at 12% 18%,rgba(14,165,164,.45),transparent 55%)," +
        "radial-gradient(circle at 90% 26%,rgba(23,63,138,.36),transparent 55%)," +
        "linear-gradient(160deg,#eef4fb,#dbe7f5)",
    },
    sample: {
      background: "rgba(255,255,255,.72)",
      border: "1px solid rgba(255,255,255,.9)",
      boxShadow: "0 6px 14px rgba(23,63,138,.14)",
    },
  },
  {
    id: "crystal",
    title: "Deep Crystal",
    desc: "Dark frosted cards over a deep navy backdrop.",
    preview: {
      background:
        "radial-gradient(circle at 14% 18%,rgba(20,184,166,.5),transparent 55%)," +
        "radial-gradient(circle at 90% 26%,rgba(59,130,246,.45),transparent 55%)," +
        "linear-gradient(160deg,#071022,#173f8a)",
    },
    sample: {
      background: "rgba(255,255,255,.1)",
      border: "1px solid rgba(255,255,255,.18)",
      boxShadow: "0 6px 14px rgba(0,0,0,.45)",
    },
  },
  {
    id: "ios",
    title: "iOS",
    desc: "iPhone look: grey background, white rounded cards, iOS blue.",
    preview: { background: "#f2f2f7" },
    sample: { background: "#ffffff", border: "1px solid rgba(60,60,67,.12)", borderRadius: 12 },
  },
];

export default function ThemeCard() {
  const [current, setCurrent] = useState(getTheme);

  useEffect(() => {
    const onChange = (e) => setCurrent(normalizeTheme(e.detail));
    window.addEventListener("app:theme-changed", onChange);
    return () => window.removeEventListener("app:theme-changed", onChange);
  }, []);

  return (
    <section style={ui.card} aria-labelledby="theme-card-title">
      <div id="theme-card-title" style={s.head}>🎨 Themes</div>
      <p style={s.note}>Applies on this device. Your choice stays after you sign out.</p>

      <div role="group" aria-label="Themes" style={s.grid}>
        {OPTIONS.map((o) => {
          const on = current === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => setTheme(o.id)}
              style={{ ...s.tile, ...(on ? s.tileOn : null) }}
            >
              <span style={{ ...s.preview, ...o.preview }}>
                <span style={{ ...s.sample, ...o.sample }} />
              </span>
              <span style={s.title}>{on ? `✓ ${o.title}` : o.title}</span>
              <span style={s.desc}>{o.desc}</span>
            </button>
          );
        })}
      </div>

    </section>
  );
}

const s = {
  head: { fontSize: 14, fontWeight: 1000, color: "#0f172a", marginBottom: 6 },
  note: { fontSize: 12, color: "#64748b", margin: "10px 0 0", lineHeight: 1.5, fontWeight: 700 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 },
  tile: {
    display: "grid",
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "#e2e8f0",
    background: "#ffffff",
    cursor: "pointer",
    textAlign: "start",
    color: "#0f172a",
    fontFamily: "inherit",
  },
  tileOn: { borderColor: "#0ea5e9", boxShadow: "0 0 0 3px rgba(14,165,233,.18)" },
  preview: {
    display: "grid",
    placeItems: "center",
    height: 84,
    borderRadius: 8,
    border: "1px solid rgba(15,23,42,.08)",
  },
  sample: { width: "62%", height: 40, borderRadius: 10 },
  title: { fontSize: 14, fontWeight: 900 },
  desc: { fontSize: 12, color: "#64748b", fontWeight: 700, lineHeight: 1.4 },
};
