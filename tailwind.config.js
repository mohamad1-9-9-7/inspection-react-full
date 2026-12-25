// Tailwind CSS for the compliance calendar (src/pages/calendar).
//
// - preflight is off, so Tailwind's global reset never touches the rest of the app.
// - every utility is scoped under "#root .cal2", so only the calendar is affected.
// - the calendar's colours, radii and shadows keep their values in calendar.css
//   (--c-*, --r-*, --sh-*); these names point at those variables, so the palette has
//   one source.
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/pages/calendar/**/*.{js,jsx}"],
  important: "#root .cal2",
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        page: "var(--c-page)",
        surface: "var(--c-surface)",
        line: "var(--c-line)",
        "line-2": "var(--c-line-2)",
        ink: "var(--c-ink)",
        "ink-2": "var(--c-ink-2)",
        "ink-3": "var(--c-ink-3)",
        brand: "var(--c-brand)",
        "brand-soft": "var(--c-brand-soft)",
        ok: { soft: "var(--c-ok-bg)", ink: "var(--c-ok-ink)", bar: "var(--c-ok-bar)" },
        sched: { soft: "var(--c-sched-bg)", ink: "var(--c-sched-ink)", bar: "var(--c-sched-bar)" },
        warn: { soft: "var(--c-warn-bg)", ink: "var(--c-warn-ink)", bar: "var(--c-warn-bar)" },
        bad: { soft: "var(--c-bad-bg)", ink: "var(--c-bad-ink)", bar: "var(--c-bad-bar)" },
        info: { soft: "var(--c-info-bg)", ink: "var(--c-info-ink)", bar: "var(--c-info-bar)" },
      },
      borderRadius: {
        card: "var(--r-card)",
        ctl: "var(--r-ctl)",
        evt: "var(--r-evt)",
      },
    },
  },
  plugins: [],
};
