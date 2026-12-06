// src/pages/haccp and iso/Kitchen/HaccpManual/khmStyles.js
// Scoped stylesheet for the Kitchen HACCP Manual.
//
// globals.css forces `#root * { font-size: … !important }`, which silently
// overrides every inline fontSize. These rules out-rank it with a doubled
// class (`#root .khm.khm …`) and size everything from one variable:
//   --khm-px  = the reader's chosen base size (A− / A+)
//   --app-fs  = the app-wide text-size setting (Aa menu)
// so both controls keep working together.

export const KHM_CSS = `
#root .khm.khm, .khm-print-root.khm.khm {
  --khm-base: calc(var(--khm-px, 16px) * var(--app-fs, 1));
  --ink: #1e293b; --ink-soft: #475569; --ink-muted: #8a99ad;
  --line: #e3ebf5; --line-strong: #cbd9ea;
  --canvas: #f4f8fd; --surface: #ffffff; --surface-alt: #f7fafd;
  --accent: #2f6fed; --accent-ink: #1d4ed8; --accent-soft: #eaf1fe;
  --mint: #0f9b8e; --mint-ink: #0b7c71; --mint-soft: #e8f8f5;
  --amber: #a16207; --amber-soft: #fdf5e6; --amber-line: #f2e0bd;
  --rose: #be3455; --rose-soft: #fdeef1; --rose-line: #f6d3db;
  --sky: #0e7490; --sky-soft: #e7f6fb;
  color: var(--ink);
  font-family: "Cairo", "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  line-height: 1.7;
}
#root .khm.khm *, .khm-print-root.khm.khm * { font-size: var(--khm-base) !important; box-sizing: border-box; }

/* ── type scale ── */
#root .khm.khm .fs-xxs, .khm-print-root.khm.khm .fs-xxs { font-size: calc(var(--khm-base) * 0.72) !important; }
#root .khm.khm .fs-xs,  .khm-print-root.khm.khm .fs-xs  { font-size: calc(var(--khm-base) * 0.82) !important; }
#root .khm.khm .fs-sm,  .khm-print-root.khm.khm .fs-sm  { font-size: calc(var(--khm-base) * 0.92) !important; }
#root .khm.khm .fs-md,  .khm-print-root.khm.khm .fs-md  { font-size: calc(var(--khm-base) * 1.12) !important; }
#root .khm.khm .fs-lg,  .khm-print-root.khm.khm .fs-lg  { font-size: calc(var(--khm-base) * 1.35) !important; }
#root .khm.khm .fs-xl,  .khm-print-root.khm.khm .fs-xl  { font-size: calc(var(--khm-base) * 1.75) !important; }
#root .khm.khm .fs-xxl, .khm-print-root.khm.khm .fs-xxl { font-size: calc(var(--khm-base) * 2.2) !important; }
#root .khm.khm table, #root .khm.khm table *,
.khm-print-root.khm.khm table, .khm-print-root.khm.khm table * { font-size: calc(var(--khm-base) * 0.9) !important; }
#root .khm.khm table .fs-xxs, .khm-print-root.khm.khm table .fs-xxs { font-size: calc(var(--khm-base) * 0.72) !important; }

/* ── page shell: header + two independently scrolling panes ── */
.khm-page { height: 100vh; display: grid; grid-template-rows: auto 1fr; background: linear-gradient(180deg, var(--canvas), #fff 70%); }
.khm-top {
  display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
  padding: 12px clamp(12px, 2vw, 28px); background: rgba(255,255,255,.92);
  border-bottom: 1px solid var(--line); backdrop-filter: blur(8px); z-index: 2;
}
.khm-top-title { display: flex; align-items: center; gap: 12px; min-width: 0; flex: 1 1 320px; }
.khm-top-title img { width: 42px; height: 42px; border-radius: 10px; object-fit: cover; border: 1px solid var(--line); }
.khm-top-title b { display: block; font-weight: 900; color: var(--ink); line-height: 1.25; }
.khm-top-title span { color: var(--ink-soft); font-weight: 700; }
.khm-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.khm-body { display: grid; grid-template-columns: minmax(270px, 330px) minmax(0, 1fr); min-height: 0; }
.khm-side { border-inline-end: 1px solid var(--line); background: #fbfdff; overflow-y: auto; padding: 16px 14px 40px; }
.khm-main { overflow-y: auto; padding: 22px clamp(14px, 3vw, 48px) 80px; scroll-behavior: smooth; }
.khm-main-inner { width: 100%; min-height: 100%; display: flex; flex-direction: column; }
.khm-main-inner > .khm-section { flex: 1 0 auto; }
.khm-side-btn { gap: 6px; }
@media (max-width: 960px) {
  .khm-page { height: auto; min-height: 100vh; display: block; }
  .khm-body { display: block; }
  .khm-side { border-inline-end: none; border-bottom: 1px solid var(--line); max-height: none; }
  .khm-side.collapsed .khm-nav { display: none; }
  .khm-main { overflow: visible; }
}
@media (min-width: 961px) {
  .khm-side-toggle { display: none !important; }
  .khm-body.side-hidden { grid-template-columns: minmax(0, 1fr); }
  .khm-body.side-hidden > .khm-side { display: none; }
}
@media (max-width: 960px) { .khm-side-btn { display: none !important; } }

/* ── buttons & chips ── */
.khm-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 999px;
  border: 1px solid var(--line-strong); background: var(--surface); color: var(--ink-soft);
  font-weight: 800; cursor: pointer; white-space: nowrap; font-family: inherit;
  transition: box-shadow .15s ease, border-color .15s ease;
}
.khm-btn:hover { border-color: var(--accent); color: var(--accent-ink); }
.khm-btn:disabled { opacity: .5; cursor: not-allowed; }
.khm-btn.primary { background: var(--accent); border-color: var(--accent); color: #fff; }
.khm-btn.primary:hover { color: #fff; box-shadow: 0 6px 16px rgba(47,111,237,.25); }
.khm-btn.soft { background: var(--accent-soft); border-color: transparent; color: var(--accent-ink); }
.khm-btn.icon { padding: 7px 11px; }
.khm-size { display: inline-flex; align-items: center; border: 1px solid var(--line-strong); border-radius: 999px; overflow: hidden; background: #fff; }
.khm-size button { border: none; background: transparent; padding: 7px 12px; font-weight: 900; cursor: pointer; color: var(--ink-soft); font-family: inherit; }
.khm-size button:hover { background: var(--accent-soft); color: var(--accent-ink); }
.khm-size span { padding: 0 6px; font-weight: 800; color: var(--ink-muted); min-width: 46px; text-align: center; }
.khm-chip { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px; border-radius: 999px; font-weight: 900; white-space: nowrap; border: 1px solid var(--line); background: var(--surface-alt); color: var(--ink-soft); }
.khm-chip.ccp { background: var(--rose-soft); color: var(--rose); border-color: var(--rose-line); }
.khm-chip.oprp { background: var(--amber-soft); color: var(--amber); border-color: var(--amber-line); }
.khm-chip.prp { background: var(--surface-alt); color: var(--ink-soft); }
.khm-chip.good { background: var(--mint-soft); color: var(--mint-ink); border-color: #c8ece6; }
.khm-chip.info { background: var(--accent-soft); color: var(--accent-ink); border-color: #d5e4fd; }
.khm-chip.temp { background: var(--sky-soft); color: var(--sky); border-color: #cbe9f3; }

/* ── sidebar ── */
.khm-search { width: 100%; padding: 10px 14px; border: 1.5px solid var(--line-strong); border-radius: 12px; font-family: inherit; font-weight: 700; color: var(--ink); background: #fff; outline: none; }
.khm-search:focus { border-color: var(--accent); }
.khm-chapter { margin-top: 14px; }
.khm-chapter-head { width: 100%; display: flex; align-items: center; gap: 8px; padding: 8px 8px; border: none; background: transparent; cursor: pointer; font-family: inherit; font-weight: 900; color: var(--ink); text-align: start; border-radius: 10px; }
.khm-chapter-head:hover { background: var(--accent-soft); }
.khm-chapter-head .count { margin-inline-start: auto; color: var(--ink-muted); font-weight: 800; }
.khm-nav-item { width: 100%; display: flex; gap: 10px; align-items: baseline; padding: 7px 10px 7px 12px; margin: 2px 0; border: none; border-radius: 10px; background: transparent; cursor: pointer; text-align: start; color: var(--ink-soft); font-family: inherit; font-weight: 700; line-height: 1.45; }
.khm-nav-item:hover { background: #f0f5fc; color: var(--ink); }
.khm-nav-item.active { background: var(--accent-soft); color: var(--accent-ink); font-weight: 900; box-shadow: inset 3px 0 0 var(--accent); }
[dir="rtl"] .khm-nav-item.active { box-shadow: inset -3px 0 0 var(--accent); }
.khm-nav-item .no { flex: 0 0 auto; min-width: 34px; color: var(--ink-muted); font-weight: 900; font-variant-numeric: tabular-nums; }
.khm-nav-item.active .no { color: var(--accent); }

/* ── section ── */
.khm-docbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; padding: 10px 14px; border: 1px solid var(--line); border-radius: 14px; background: #fff; margin-bottom: 18px; color: var(--ink-soft); font-weight: 700; }
.khm-docbar .ids { display: flex; flex-wrap: wrap; gap: 6px 14px; }
.khm-docbar .ids b { color: var(--ink); font-weight: 900; }
.khm-section { background: #fff; border: 1px solid var(--line); border-radius: 18px; padding: clamp(18px, 2.6vw, 34px); box-shadow: 0 1px 2px rgba(15,23,42,.04), 0 12px 32px rgba(15,23,42,.05); }
.khm-section + .khm-section { margin-top: 22px; }
.khm-section-head { display: flex; align-items: baseline; gap: 14px; padding-bottom: 14px; margin-bottom: 18px; border-bottom: 2px solid var(--accent-soft); }
.khm-section-head .no { color: var(--accent); font-weight: 1000; font-variant-numeric: tabular-nums; }
.khm-section-head h2 { margin: 0; font-weight: 1000; color: var(--ink); line-height: 1.3; }
.khm-block { margin: 0 0 18px; }
.khm-block:last-child { margin-bottom: 0; }
.khm-p { margin: 0 0 12px; color: var(--ink); white-space: pre-line; }
.khm-h { margin: 26px 0 12px; font-weight: 900; color: var(--ink); display: flex; align-items: center; gap: 10px; }
.khm-h::before { content: ""; width: 6px; height: 22px; border-radius: 4px; background: var(--accent); }
.khm-list { margin: 0; padding-inline-start: 1.4em; }
.khm-list li { margin: 6px 0; padding-inline-start: 4px; }
.khm-list li::marker { color: var(--accent); font-weight: 900; }
.khm-list.cols-2 { columns: 2 320px; column-gap: 34px; }
.khm-list.cols-2 li { break-inside: avoid; }
.khm-note { padding: 14px 16px; border-radius: 14px; border: 1px solid; font-weight: 700; line-height: 1.7; display: flex; gap: 10px; }
.khm-note.info { background: var(--accent-soft); border-color: #d5e4fd; color: #1e40af; }
.khm-note.warn { background: var(--amber-soft); border-color: var(--amber-line); color: #854d0e; }
.khm-note.bad { background: var(--rose-soft); border-color: var(--rose-line); color: #9f1239; }
.khm-note.good { background: var(--mint-soft); border-color: #c8ece6; color: var(--mint-ink); }
.khm-quote { padding: 22px 26px; border-radius: 16px; background: linear-gradient(135deg, #f8fbff, #eef5ff); border: 1px solid #d9e6fb; white-space: pre-line; font-weight: 600; }

/* ── tables ── */
.khm-table-wrap { overflow-x: auto; border: 1px solid var(--line); border-radius: 14px; background: #fff; }
.khm-table { width: 100%; border-collapse: separate; border-spacing: 0; }
.khm-table th { text-align: start; padding: 11px 14px; background: #f3f7fc; color: var(--ink-soft); font-weight: 900; border-bottom: 1px solid var(--line-strong); vertical-align: bottom; }
.khm-table td { padding: 11px 14px; border-bottom: 1px solid var(--line); vertical-align: top; color: var(--ink); font-weight: 600; line-height: 1.6; }
.khm-table tr:last-child td { border-bottom: none; }
.khm-table tbody tr:nth-child(even) td { background: #fbfdff; }
.khm-table td.first { font-weight: 800; color: var(--ink); }
.khm-table td.center, .khm-table th.center { text-align: center; }
.khm-table td.num { text-align: center; font-variant-numeric: tabular-nums; font-weight: 900; }
.khm-table td.step { background: #f7faff !important; font-weight: 900; border-inline-end: 1px solid var(--line); }
.khm-table .empty { color: var(--amber); font-style: italic; font-weight: 700; }
.khm-defs { display: grid; gap: 10px; }
.khm-def { display: grid; grid-template-columns: minmax(180px, 280px) 1fr; gap: 16px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: #fff; }
.khm-def b { font-weight: 900; color: var(--accent-ink); }
@media (max-width: 720px) { .khm-def { grid-template-columns: 1fr; gap: 4px; } }

/* ── limit cards ── */
.khm-limits { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 12px; }
.khm-limit { padding: 14px 16px; border-radius: 14px; border: 1px solid #cbe9f3; background: linear-gradient(135deg, #f2fbfe, #fff); }
.khm-limit.ccp { border-color: var(--rose-line); background: linear-gradient(135deg, #fff6f8, #fff); }
.khm-limit .lbl { color: var(--ink-soft); font-weight: 800; }
.khm-limit .val { font-weight: 1000; color: var(--sky); margin-top: 2px; line-height: 1.3; }
.khm-limit.ccp .val { color: var(--rose); }
.khm-limit .sub { color: var(--ink-muted); font-weight: 700; margin-top: 4px; }

/* ── records ── */
.khm-records { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding-top: 6px; border-top: 1px dashed var(--line-strong); }
.khm-records .lead { color: var(--ink-muted); font-weight: 900; margin-inline-end: 4px; }
.khm-rec { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; border: 1px solid #d5e4fd; background: var(--accent-soft); color: var(--accent-ink); font-weight: 800; cursor: pointer; font-family: inherit; text-decoration: none; }
.khm-rec:hover { background: #dce8fd; }

/* ── cover ── */
.khm-cover { border-radius: 18px; padding: clamp(20px, 3vw, 40px); background: linear-gradient(135deg, #f3f8ff 0%, #ffffff 55%, #ecfbf7 100%); border: 1px solid #d9e6fb; text-align: center; }
.khm-cover img { width: 96px; height: 96px; border-radius: 18px; object-fit: cover; border: 1px solid var(--line); box-shadow: 0 10px 26px rgba(15,23,42,.12); background: #fff; }
.khm-cover .brand { margin-top: 12px; font-weight: 1000; letter-spacing: .18em; color: var(--accent-ink); }
.khm-cover h1 { margin: 6px 0 4px; font-weight: 1000; color: var(--ink); line-height: 1.25; }
.khm-cover .site { font-weight: 800; color: var(--mint-ink); }
.khm-cover .company { margin-top: 6px; color: var(--ink-soft); font-weight: 700; }
.khm-cover .grid { margin: 22px auto 0; max-width: 820px; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; text-align: start; }
.khm-cover .cell { background: #fff; border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; }
.khm-cover .cell span { display: block; color: var(--ink-muted); font-weight: 800; }
.khm-cover .cell b { font-weight: 900; color: var(--ink); }
.khm-approval { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.khm-approval .box { border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; background: #fff; }
.khm-approval .box span { display: block; color: var(--ink-muted); font-weight: 900; text-transform: uppercase; letter-spacing: .06em; }
.khm-approval .box b { display: block; font-weight: 900; color: var(--ink); margin-top: 4px; }
.khm-approval .box em { display: block; font-style: normal; color: var(--ink-soft); font-weight: 700; }
.khm-approval .box .date { margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--line-strong); font-weight: 800; color: var(--mint-ink); }
.khm-approval .box .date.pending { color: var(--amber); }

/* ── org chart ── */
.khm-org { display: grid; gap: 14px; justify-items: center; }
.khm-org .row { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }
.khm-org .node { padding: 10px 16px; border-radius: 12px; border: 1px solid #d5e4fd; background: #fff; font-weight: 900; color: var(--ink); text-align: center; min-width: 170px; box-shadow: 0 4px 12px rgba(15,23,42,.05); }
.khm-org .node.top { background: var(--accent); color: #fff; border-color: var(--accent); }
.khm-org .node.qc { background: var(--mint-soft); border-color: #c8ece6; color: var(--mint-ink); }
.khm-org .node small { display: block; font-weight: 700; color: inherit; opacity: .8; }
.khm-org .down { color: var(--ink-muted); font-weight: 900; }

/* ── steps / decision tree / matrix / zones ── */
.khm-steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 10px; }
.khm-step { display: flex; gap: 12px; align-items: flex-start; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: #fff; }
.khm-step .n { flex: 0 0 auto; width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: var(--accent-soft); color: var(--accent-ink); font-weight: 1000; }
.khm-step b { display: block; font-weight: 900; }
.khm-step span { color: var(--ink-muted); font-weight: 800; }
.khm-tree { display: grid; gap: 12px; }
.khm-q { display: grid; grid-template-columns: 54px 1fr; gap: 14px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 14px; background: #fff; }
.khm-q .tag { width: 54px; height: 54px; border-radius: 14px; display: grid; place-items: center; background: var(--accent); color: #fff; font-weight: 1000; }
.khm-q .text { font-weight: 900; color: var(--ink); }
.khm-q .ans { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.khm-matrix { display: grid; grid-template-columns: auto repeat(3, minmax(90px, 1fr)); gap: 6px; max-width: 640px; }
.khm-matrix .hd { display: grid; place-items: center; padding: 8px; font-weight: 900; color: var(--ink-soft); text-align: center; }
.khm-matrix .cell { display: grid; place-items: center; padding: 14px 8px; border-radius: 10px; font-weight: 1000; text-align: center; line-height: 1.25; }
.khm-matrix .cell.low { background: var(--mint-soft); color: var(--mint-ink); }
.khm-matrix .cell.mid { background: var(--amber-soft); color: var(--amber); }
.khm-matrix .cell.high { background: var(--rose-soft); color: var(--rose); }
.khm-matrix .axis { grid-column: 2 / span 3; text-align: center; font-weight: 900; color: var(--ink-muted); }
.khm-zones { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.khm-zone { padding: 9px 14px; border-radius: 12px; border: 1px solid var(--line-strong); background: #fff; font-weight: 800; }
.khm-zone.dirty { border-color: var(--amber-line); background: var(--amber-soft); }
.khm-zone.clean { border-color: #c8ece6; background: var(--mint-soft); }
.khm-zone.hot { border-color: var(--rose-line); background: var(--rose-soft); }
.khm-arrow { color: var(--ink-muted); font-weight: 1000; }
.khm-colors { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 10px; }
.khm-color { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 12px; background: #fff; font-weight: 800; }
.khm-color i { width: 30px; height: 30px; border-radius: 8px; flex: 0 0 auto; border: 1px solid rgba(0,0,0,.12); }
.khm-allergens { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 8px; }
.khm-allergen { padding: 9px 12px; border-radius: 12px; border: 1px solid var(--line); background: #fff; font-weight: 800; display: flex; gap: 8px; align-items: center; }
.khm-allergen.core { border-color: var(--rose-line); background: #fff8f9; }

/* ── process flow ── */
.khm-flow { display: grid; gap: 0; justify-items: stretch; }
.khm-flow .stage { display: grid; gap: 10px; }
.khm-flow .conn { height: 26px; display: grid; place-items: center; color: var(--line-strong); font-weight: 1000; }
.khm-flow .node { position: relative; padding: 12px 14px; border-radius: 14px; border: 1.5px solid var(--line-strong); background: #fff; text-align: center; font-weight: 800; box-shadow: 0 4px 12px rgba(15,23,42,.05); }
.khm-flow .node.ccp { border-color: #f1a7b8; background: linear-gradient(135deg, #fff5f7, #fff); box-shadow: 0 6px 18px rgba(190,52,85,.12); }
.khm-flow .node.oprp { border-color: #ecd09a; background: linear-gradient(135deg, #fffaf0, #fff); }
.khm-flow .node .meta { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 8px; }
.khm-flow .side { margin-top: 14px; padding: 10px 14px; border-radius: 12px; border: 1px dashed var(--line-strong); color: var(--ink-soft); font-weight: 700; text-align: center; }
.khm-legend { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }

/* ── HACCP plan cards ── */
.khm-ccp { border: 1px solid var(--rose-line); border-radius: 16px; overflow: hidden; background: #fff; }
.khm-ccp + .khm-ccp { margin-top: 16px; }
.khm-ccp.oprp { border-color: var(--amber-line); }
.khm-ccp-head { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 16px; background: linear-gradient(90deg, #fff1f4, #fff); border-bottom: 1px solid var(--rose-line); }
.khm-ccp.oprp .khm-ccp-head { background: linear-gradient(90deg, #fff8ea, #fff); border-bottom-color: var(--amber-line); }
.khm-ccp-head b { font-weight: 1000; color: var(--ink); }
.khm-ccp-body { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 0; }
.khm-ccp-field { padding: 12px 16px; border-bottom: 1px solid var(--line); border-inline-end: 1px solid var(--line); }
.khm-ccp-field span { display: block; color: var(--ink-muted); font-weight: 900; text-transform: uppercase; letter-spacing: .05em; margin-bottom: 4px; }
.khm-ccp-field.limit { background: #fff8f9; }
.khm-ccp-field.limit div { font-weight: 900; color: var(--rose); }
.khm-ccp-mon { display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; }
.khm-ccp-mon i { font-style: normal; color: var(--ink-muted); font-weight: 900; }

/* ── modal (register editor) ── */
.khm-modal-back { position: fixed; inset: 0; background: rgba(15,23,42,.35); z-index: 1000; display: grid; place-items: center; padding: 16px; }
.khm-modal { width: min(1180px, 100%); max-height: calc(100vh - 32px); display: grid; grid-template-rows: auto auto 1fr auto; background: #fff; border-radius: 18px; box-shadow: 0 30px 80px rgba(15,23,42,.25); overflow: hidden; }
.khm-modal-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; border-bottom: 1px solid var(--line); }
.khm-modal-head b { font-weight: 1000; }
.khm-tabs { display: flex; gap: 4px; padding: 10px 16px; border-bottom: 1px solid var(--line); overflow-x: auto; background: var(--surface-alt); }
.khm-tab { border: none; background: transparent; padding: 8px 14px; border-radius: 999px; font-weight: 900; color: var(--ink-soft); cursor: pointer; font-family: inherit; white-space: nowrap; }
.khm-tab.active { background: #fff; color: var(--accent-ink); box-shadow: 0 1px 3px rgba(15,23,42,.12); }
.khm-modal-body { overflow: auto; padding: 18px 20px; }
.khm-modal-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 20px; border-top: 1px solid var(--line); background: var(--surface-alt); }
.khm-field { display: grid; gap: 6px; }
.khm-field label { font-weight: 800; color: var(--ink-soft); }
.khm-input { width: 100%; padding: 9px 12px; border: 1.5px solid var(--line-strong); border-radius: 10px; font-family: inherit; font-weight: 700; color: var(--ink); background: #fff; outline: none; }
.khm-input:focus { border-color: var(--accent); }
textarea.khm-input { min-height: 70px; resize: vertical; line-height: 1.6; }
.khm-form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 14px; }
.khm-row-del { border: 1px solid var(--rose-line); background: var(--rose-soft); color: var(--rose); border-radius: 8px; padding: 6px 10px; cursor: pointer; font-weight: 900; font-family: inherit; }

/* ── nav footer ── */
.khm-pager { display: flex; justify-content: space-between; gap: 12px; margin-top: 20px; }
.khm-pager button { flex: 1 1 0; max-width: 48%; text-align: start; padding: 12px 16px; border-radius: 14px; border: 1px solid var(--line); background: #fff; cursor: pointer; font-family: inherit; color: var(--ink); }
.khm-pager button:hover { border-color: var(--accent); }
.khm-pager button span { display: block; color: var(--ink-muted); font-weight: 800; }
.khm-pager button b { font-weight: 900; }
.khm-pager .next { text-align: end; margin-inline-start: auto; }
.khm-toast { position: fixed; inset-inline-end: 20px; bottom: 20px; z-index: 1100; padding: 12px 18px; border-radius: 12px; background: #fff; border: 1px solid var(--line); box-shadow: 0 14px 34px rgba(15,23,42,.18); font-weight: 800; }

/* ── formatted text (edits) ── */
.khm-rt mark { padding: 0 2px; border-radius: 3px; color: inherit; }
.khm-rt mark.hl-yellow, .khm-rte mark.hl-yellow { background: #fde68a; }
.khm-rt mark.hl-green,  .khm-rte mark.hl-green  { background: #bbf7d0; }
.khm-rt mark.hl-pink,   .khm-rte mark.hl-pink   { background: #fbcfe8; }
.khm-rt mark.hl-blue,   .khm-rte mark.hl-blue   { background: #bfdbfe; }
.khm-rt mark.hl-orange, .khm-rte mark.hl-orange { background: #fed7aa; }
.khm-rt .tc-red,    .khm-rte .tc-red    { color: #dc2626; }
.khm-rt .tc-blue,   .khm-rte .tc-blue   { color: #1d4ed8; }
.khm-rt .tc-green,  .khm-rte .tc-green  { color: #15803d; }
.khm-rt .tc-orange, .khm-rte .tc-orange { color: #c2410c; }
.khm-rt .tc-purple, .khm-rte .tc-purple { color: #7e22ce; }
.khm-rt b, .khm-rte b { font-weight: 900; }
.khm-p.added { border-inline-start: 3px solid var(--accent-soft); padding-inline-start: 12px; }

/* ── Word-style toolbar + editor ── */
.khm-rtb { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 16px; border-bottom: 1px solid var(--line); background: #fff; }
.khm-rtb .grp { display: inline-flex; align-items: center; gap: 4px; padding: 3px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface-alt); }
.khm-rtb .lbl { padding: 0 4px; color: var(--ink-muted); font-weight: 900; }
.khm-rtb .hint { color: var(--ink-muted); font-weight: 700; margin-inline-start: auto; }
.khm-rtb-btn { min-width: 34px; height: 32px; border: 1px solid transparent; border-radius: 8px; background: #fff; cursor: pointer; font-family: inherit; color: var(--ink); font-weight: 800; }
.khm-rtb-btn:hover { border-color: var(--accent); color: var(--accent-ink); }
.khm-rtb-swatch { width: 26px; height: 26px; border-radius: 7px; border: 1.5px solid rgba(15,23,42,.15); cursor: pointer; font-weight: 1000; font-family: inherit; background: #fff; }
.khm-rtb-swatch:hover { transform: translateY(-1px); box-shadow: 0 3px 8px rgba(15,23,42,.15); }
.khm-rte { min-height: 2.6em; padding: 9px 12px; border: 1.5px solid var(--line-strong); border-radius: 10px; background: #fff; color: var(--ink); line-height: 1.7; outline: none; white-space: pre-wrap; overflow-wrap: anywhere; }
.khm-rte:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
.khm-rte:empty::before { content: attr(data-placeholder); color: var(--ink-muted); }

/* ── matching text (twin-language highlight) ── */
::highlight(khm-match) { background-color: #fde047; color: #111827; }
.khm-match-hint { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 10px; margin-top: 8px; padding: 7px 10px; border-radius: 10px; background: #fefce8; border: 1px solid #fde68a; color: var(--ink-soft); font-weight: 700; }
.khm-match-hint .txt { color: var(--ink); font-weight: 800; }

/* ── bookmarks ── */
.khm-nav-row { display: flex; align-items: center; gap: 2px; }
.khm-nav-row .khm-nav-item { flex: 1 1 auto; min-width: 0; }
.khm-star { flex: 0 0 auto; width: 30px; height: 30px; border: none; background: transparent; border-radius: 8px; cursor: pointer; color: var(--ink-muted); opacity: .35; font-family: inherit; }
.khm-nav-row:hover .khm-star, .khm-star:focus-visible { opacity: 1; }
.khm-star:hover { background: var(--amber-soft); color: var(--amber); }
.khm-star.on { opacity: 1; color: #eab308; }
.khm-bm-group { padding-bottom: 8px; border-bottom: 1px dashed var(--line-strong); }
.khm-bm-btn.on { background: #fef9c3; border-color: #fde047; color: #854d0e; }
.khm-section-head .khm-bm-btn { margin-inline-start: auto; }
.khm-section-head .khm-bm-btn + .khm-edit-btn { margin-inline-start: 0; }

/* ── linked page pop-up ── */
.khm-modal.khm-preview { width: min(1500px, 100%); height: calc(100vh - 32px); grid-template-rows: auto 1fr; }
.khm-preview-body { position: relative; min-height: 0; background: var(--canvas); }
.khm-preview-body iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: #fff; }
.khm-preview-loading { position: absolute; inset: 0; display: grid; place-items: center; color: var(--ink-muted); font-weight: 800; }

/* ── record in place ── */
.khm-rec-bar { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 10px; }
.khm-rec-bar.top { justify-content: flex-start; margin: 0 0 10px; flex-wrap: wrap; }
.khm-empty-btn { border: 1.5px dashed var(--amber-line); background: var(--amber-soft); color: var(--amber); border-radius: 8px; padding: 3px 10px; cursor: pointer; font-family: inherit; font-weight: 800; font-style: normal; }
.khm-empty-btn:hover { border-color: var(--accent); background: var(--accent-soft); color: var(--accent-ink); }
.khm-recording { border: 2px dashed var(--accent); border-radius: 14px; padding: 14px; background: #f8fbff; }

/* ── content editor ── */
.khm-ce-group { margin: 0 0 18px; }
.khm-ce-group > h4 { margin: 0 0 8px; color: var(--accent-ink); font-weight: 1000; }
.khm-ce-field { border: 1px solid var(--line); border-radius: 14px; padding: 12px; margin-bottom: 10px; background: #fff; }
.khm-ce-field.changed { border-color: var(--accent); box-shadow: inset 3px 0 0 var(--accent); }
[dir="rtl"] .khm-ce-field.changed { box-shadow: inset -3px 0 0 var(--accent); }
.khm-ce-field.overridden:not(.changed) { border-color: var(--amber-line); }
.khm-ce-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; color: var(--ink-soft); font-weight: 800; }
.khm-ce-head .sp { margin-inline-start: auto; }
.khm-ce-langs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 10px; }
.khm-ce-lang > span { display: block; margin-bottom: 4px; color: var(--ink-muted); font-weight: 900; }
.khm-link { border: none; background: none; color: var(--accent-ink); cursor: pointer; font-weight: 900; font-family: inherit; padding: 0; text-decoration: underline; }
.khm-hist { border: 1px dashed var(--line-strong); border-radius: 12px; padding: 10px 12px; margin-bottom: 16px; background: var(--surface-alt); }
.khm-hist li { margin: 2px 0; }
.khm-edit-btn { margin-inline-start: auto; }

/* ── print: only the full manual container ── */
.khm-print-root { display: none; }
@media print {
  @page { size: A4; margin: 14mm 12mm; }
  body * { visibility: hidden !important; }
  .khm-print-root, .khm-print-root * { visibility: visible !important; }
  html, body, #root { overflow: visible !important; height: auto !important; }
  .khm-page { height: auto !important; display: block !important; background: #fff !important; }
  .khm-page > .khm-top, .khm-page > .khm-body, .khm-modal-back, .khm-toast { display: none !important; }
  .khm-print-root { display: block !important; position: absolute; left: 0; top: 0; width: 100%; --khm-px: 11.5px; --app-fs: 1; }
  .khm-print-root .khm-section { box-shadow: none; border: none; border-radius: 0; padding: 0; break-before: page; }
  .khm-print-root .khm-section:first-child { break-before: auto; }
  .khm-print-root .khm-table-wrap { overflow: visible; }
  .khm-print-root .khm-table tr, .khm-print-root .khm-ccp, .khm-print-root .khm-limit, .khm-print-root .khm-q, .khm-print-root .khm-def { break-inside: avoid; }
  .khm-print-root .khm-rec { border: none; background: none; padding: 0 8px 0 0; color: #1e293b; }
  .khm-print-root .khm-docbar { border-radius: 0; }
  .khm-print-root mark, .khm-print-root .khm-chip { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;
