// src/pages/recipes/recipesCss.js — the recipes screens' stylesheet.
// globals.css forces `#root * { font-size: 14px !important }` (12px in tables),
// so every size here is doubled-class + !important and follows the Aa slider
// via --app-fs. Base text is 16px — the kitchen reads this on a tablet.
// Colour carries meaning: each ingredient kind and each unit has its own.

const fs = (px) => `calc(${px}px * var(--app-fs, 1)) !important`;

export const RECIPES_CSS = `
#root .rcp.rcp{
  --ink:#0b2540; --muted:#4b6680; --line:#d6e6f5; --brand:#0369a1; --brand2:#0ea5e9;
  --k-raw:#16a34a; --k-raw-bg:#dcfce7; --k-liquid:#0284c7; --k-liquid-bg:#e0f2fe; --k-oil:#ca8a04; --k-oil-bg:#fef9c3;
  --k-spice:#dc2626; --k-spice-bg:#fee2e2; --k-pack:#78716c; --k-pack-bg:#f5f5f4; --k-sub:#7c3aed; --k-sub-bg:#ede9fe;
  min-height:100vh;background:#eef5fc;font-family:Cairo,'Segoe UI',system-ui,sans-serif;color:var(--ink);
  padding:16px clamp(10px,2.4vw,28px) 60px;box-sizing:border-box}
#root .rcp.rcp,#root .rcp.rcp *{font-size:${fs(16)};line-height:1.5}
#root .rcp.rcp *{box-sizing:border-box}

/* ── hero ── */
#root .rcp.rcp .hero{background:linear-gradient(120deg,#075985 0%,#0369a1 45%,#0d9488 100%);color:#fff;border-radius:22px;
  padding:20px 22px;margin-bottom:16px;box-shadow:0 14px 34px rgba(3,105,161,.28);position:relative;overflow:hidden}
#root .rcp.rcp .hero:after{content:"";position:absolute;inset-inline-end:-60px;top:-60px;width:240px;height:240px;border-radius:50%;
  background:radial-gradient(circle,rgba(255,255,255,.18),transparent 70%)}
#root .rcp.rcp .top{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;position:relative;z-index:1}
#root .rcp.rcp .ttl{display:flex;gap:14px;align-items:center}
#root .rcp.rcp .ttl .ic{width:60px;height:60px;border-radius:18px;display:grid;place-items:center;background:rgba(255,255,255,.18);
  border:1px solid rgba(255,255,255,.35);font-size:${fs(32)}}
#root .rcp.rcp h1{margin:0;font-size:${fs(28)};font-weight:900;color:#fff;line-height:1.2}
#root .rcp.rcp .ttl p{margin:3px 0 0;color:#d7f0ff;font-size:${fs(15)};font-weight:600}
#root .rcp.rcp .acts{display:flex;flex-wrap:wrap;gap:8px}
#root .rcp.rcp .hero .b{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.45);color:#fff}
#root .rcp.rcp .hero .b:hover{background:rgba(255,255,255,.26)}
#root .rcp.rcp .hero .b.pri{background:#fbbf24;border-color:#f59e0b;color:#422006}
#root .rcp.rcp .hero .b.pri:hover{background:#f59e0b}
#root .rcp.rcp .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:16px;position:relative;z-index:1}
#root .rcp.rcp .stat{border:0;border-radius:16px;padding:12px 14px;cursor:pointer;text-align:start;font-family:inherit;
  background:#fff;color:var(--ink);box-shadow:0 4px 14px rgba(0,0,0,.12);border-top:5px solid var(--c,#0284c7);transition:transform .12s}
#root .rcp.rcp .stat:hover{transform:translateY(-2px)}
#root .rcp.rcp .stat.on{outline:3px solid #fbbf24;outline-offset:2px}
#root .rcp.rcp .stat b{display:block;font-size:${fs(30)};font-weight:900;color:var(--c,#0369a1);line-height:1.1}
#root .rcp.rcp .stat span{font-size:${fs(15)};color:var(--muted);font-weight:800}

/* ── buttons ── */
#root .rcp.rcp .b{border:2px solid #bae6fd;background:#fff;color:#075985;border-radius:12px;padding:9px 16px;
  font-weight:800;cursor:pointer;font-size:${fs(15)};font-family:inherit;transition:background .15s,box-shadow .15s}
#root .rcp.rcp .b:hover{background:#f0f9ff;box-shadow:0 3px 10px rgba(2,132,199,.15)}
#root .rcp.rcp .b:disabled{opacity:.5;cursor:not-allowed}
#root .rcp.rcp .b.pri{background:linear-gradient(135deg,#0ea5e9,#0369a1);color:#fff;border-color:#0369a1}
#root .rcp.rcp .b.ok{background:linear-gradient(135deg,#22c55e,#15803d);color:#fff;border-color:#15803d}
#root .rcp.rcp .b.red{color:#b91c1c;border-color:#fca5a5;background:#fff}
#root .rcp.rcp .b.red:hover{background:#fef2f2}
#root .rcp.rcp .b.sm{padding:5px 10px;font-size:${fs(14)};border-radius:9px}

#root .rcp.rcp .note{border-radius:14px;padding:12px 16px;margin-bottom:12px;font-weight:700;font-size:${fs(15)};border:2px solid}
#root .rcp.rcp .note.warn{background:#fffbeb;border-color:#fcd34d;color:#92400e}
#root .rcp.rcp .note.err{background:#fef2f2;border-color:#fca5a5;color:#991b1b}
#root .rcp.rcp .note.info{background:#eff6ff;border-color:#93c5fd;color:#1e40af}

/* ── toolbar ── */
#root .rcp.rcp .bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px;background:#fff;border-radius:16px;
  padding:12px;border:1px solid var(--line);box-shadow:0 2px 10px rgba(11,37,64,.05)}
#root .rcp.rcp .bar input,#root .rcp.rcp .bar select{border:2px solid #cfe3f5;border-radius:12px;padding:10px 14px;background:#f8fbff;
  font-family:inherit;font-weight:700;color:var(--ink);font-size:${fs(16)}}
#root .rcp.rcp .bar input:focus,#root .rcp.rcp .bar select:focus{outline:none;border-color:#0ea5e9;background:#fff;box-shadow:0 0 0 4px rgba(14,165,233,.15)}
#root .rcp.rcp .bar input{flex:1 1 300px;min-width:220px}
#root .rcp.rcp .chips{display:flex;flex-wrap:wrap;gap:8px}
#root .rcp.rcp .chip{border:2px solid #cfe3f5;background:#fff;color:#075985;border-radius:999px;padding:6px 14px;font-weight:800;cursor:pointer;
  font-size:${fs(15)};font-family:inherit}
#root .rcp.rcp .chip:hover{background:#f0f9ff}
#root .rcp.rcp .chip.on{background:#0369a1;color:#fff;border-color:#0369a1}

/* ── recipe cards (the list) ── */
#root .rcp.rcp .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px}
#root .rcp.rcp .rc{background:#fff;border-radius:18px;border:1px solid var(--line);border-inline-start:7px solid var(--c);cursor:pointer;
  padding:14px 16px;box-shadow:0 2px 10px rgba(11,37,64,.06);transition:transform .12s,box-shadow .12s;display:flex;flex-direction:column;gap:10px;
  text-align:start;font-family:inherit;color:var(--ink)}
#root .rcp.rcp .rc:hover{transform:translateY(-2px);box-shadow:0 10px 26px rgba(11,37,64,.12)}
#root .rcp.rcp .rc.dish{--c:#0284c7}
#root .rcp.rcp .rc.subr{--c:#7c3aed}
#root .rcp.rcp .rc.sel{box-shadow:0 0 0 3px #fbbf24}
#root .rcp.rcp .rc-h{display:flex;gap:12px;align-items:center}
#root .rcp.rcp .rc-h .nm{font-size:${fs(17.5)};font-weight:900;color:var(--ink);line-height:1.3;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.6em}
#root .rcp.rcp .rc-m{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#root .rcp.rcp .rc-n{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#root .rcp.rcp .rc-n div{background:#f5f9fd;border-radius:12px;padding:6px 8px;text-align:center}
#root .rcp.rcp .rc-n b{display:block;font-size:${fs(20)};font-weight:900;color:var(--c);white-space:nowrap}
#root .rcp.rcp .rc-n b em{font-style:normal;font-size:${fs(14)};font-weight:800;opacity:.8}
#root .rcp.rcp .rc-n small{font-size:${fs(13.5)};color:var(--muted);font-weight:800;white-space:nowrap}
#root .rcp.rcp .rc-k{display:flex;height:9px;border-radius:99px;overflow:hidden;background:#eef2f7}
#root .rcp.rcp .rc-k i{display:block;height:100%}
#root .rcp.rcp .rc-f{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 8px;align-items:center;color:var(--muted);font-weight:700;
  font-size:${fs(14)};margin-top:auto;padding-top:8px;border-top:1px dashed #e2e8f0}
#root .rcp.rcp .rc-f .who{display:inline-flex;gap:10px;white-space:nowrap}
#root .rcp.rcp .rc-f .dt{white-space:nowrap}
#root .rcp.rcp .emptybox{background:#fff;border-radius:18px;border:2px dashed #93c5fd;padding:40px 20px;text-align:center;color:var(--muted);font-weight:800;
  font-size:${fs(17)}}

#root .rcp.rcp .mono{font-family:ui-monospace,Consolas,monospace;font-weight:800;color:#0369a1;font-size:${fs(15)};
  background:#e0f2fe;border-radius:8px;padding:1px 8px;display:inline-block;white-space:nowrap}
#root .rcp.rcp .num{text-align:end;font-variant-numeric:tabular-nums;white-space:nowrap}
#root .rcp.rcp .muted{color:#6b8299;font-weight:600}
#root .rcp.rcp .small{font-size:${fs(14)}}
#root .rcp.rcp .av{width:52px;height:52px;border-radius:14px;flex:0 0 52px;display:grid;place-items:center;overflow:hidden;
  background:linear-gradient(135deg,#bae6fd,#a7f3d0);color:#075985;font-weight:900;font-size:${fs(17)}}
#root .rcp.rcp .av img{width:100%;height:100%;object-fit:cover}
#root .rcp.rcp .nm{font-weight:800;color:var(--ink)}
#root .rcp.rcp .tag{display:inline-flex;gap:4px;align-items:center;border-radius:999px;padding:3px 11px;font-weight:800;font-size:${fs(14)};white-space:nowrap}
#root .rcp.rcp .tag.ok{background:#dcfce7;color:#166534}
#root .rcp.rcp .tag.gap{background:#fef3c7;color:#92400e}
#root .rcp.rcp .tag.sub{background:#ede9fe;color:#5b21b6}
#root .rcp.rcp .tag.dish{background:#e0f2fe;color:#075985}
#root .rcp.rcp .tag.yield{background:#ecfdf5;color:#047857;border:1px solid #a7f3d0}

/* ingredient kinds + units */
#root .rcp.rcp .k-raw{--kc:var(--k-raw);--kb:var(--k-raw-bg)}
#root .rcp.rcp .k-liquid{--kc:var(--k-liquid);--kb:var(--k-liquid-bg)}
#root .rcp.rcp .k-oil{--kc:var(--k-oil);--kb:var(--k-oil-bg)}
#root .rcp.rcp .k-spice{--kc:var(--k-spice);--kb:var(--k-spice-bg)}
#root .rcp.rcp .k-pack{--kc:var(--k-pack);--kb:var(--k-pack-bg)}
#root .rcp.rcp .k-sub{--kc:var(--k-sub);--kb:var(--k-sub-bg)}
#root .rcp.rcp .kind{display:inline-flex;gap:5px;align-items:center;background:var(--kb);color:var(--kc);border-radius:999px;padding:2px 10px;
  font-weight:800;font-size:${fs(13.5)};white-space:nowrap}
#root .rcp.rcp .legend{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}
#root .rcp.rcp .unit{display:inline-block;border-radius:8px;padding:1px 9px;font-weight:900;font-size:${fs(14)};background:#f1f5f9;color:#334155}
#root .rcp.rcp .unit.u-KG{background:#dcfce7;color:#166534}
#root .rcp.rcp .unit.u-L{background:#dbeafe;color:#1e40af}
#root .rcp.rcp .unit.u-G{background:#ecfccb;color:#3f6212}
#root .rcp.rcp .unit.u-PC{background:#ffedd5;color:#9a3412}
#root .rcp.rcp .unit.u-PLATE{background:#fce7f3;color:#9d174d}

/* ── detail drawer ── */
#root .rcp.rcp .ov{position:fixed;inset:0;background:rgba(7,40,70,.45);z-index:1200;display:flex;justify-content:flex-end}
#root .rcp.rcp .drawer{width:min(1180px,100%);height:100%;background:#eef5fc;overflow-y:auto;padding:0 0 40px;box-shadow:-10px 0 40px rgba(7,40,70,.3)}
#root .rcp.rcp .dtop{background:linear-gradient(120deg,#075985,#0369a1 50%,#0d9488);color:#fff;padding:18px clamp(14px,2vw,26px);margin-bottom:16px}
#root .rcp.rcp .dtop.subr{background:linear-gradient(120deg,#4c1d95,#6d28d9 50%,#7c3aed)}
#root .rcp.rcp .dbody{padding:0 clamp(12px,2vw,24px)}
#root .rcp.rcp .dhead{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;justify-content:space-between}
#root .rcp.rcp .dprod{display:flex;gap:16px;align-items:center}
#root .rcp.rcp .dprod .av{width:76px;height:76px;flex-basis:76px;border-radius:20px;font-size:${fs(22)};border:3px solid rgba(255,255,255,.5)}
#root .rcp.rcp .dprod h2{margin:0;font-size:${fs(26)};font-weight:900;color:#fff;line-height:1.25}
#root .rcp.rcp .dprod .meta{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;align-items:center}
#root .rcp.rcp .dtop .mono{background:rgba(255,255,255,.2);color:#fff}
#root .rcp.rcp .dtop .muted{color:#d7f0ff}
#root .rcp.rcp .dtop .b{background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.45);color:#fff}
#root .rcp.rcp .dtop .b:hover{background:rgba(255,255,255,.26)}
#root .rcp.rcp .dtop .b.red{background:#fff;color:#b91c1c;border-color:#fff}

#root .rcp.rcp .card{background:#fff;border:1px solid var(--line);border-radius:18px;box-shadow:0 2px 12px rgba(11,37,64,.06)}
#root .rcp.rcp .calc{padding:18px 20px;margin-bottom:16px;background:linear-gradient(135deg,#fffbeb,#fff7ed);border:2px solid #fcd34d}
#root .rcp.rcp .calc h3{margin:0 0 4px;font-size:${fs(20)};font-weight:900;color:#92400e}
#root .rcp.rcp .calc p{margin:0 0 12px;color:#a16207;font-size:${fs(15)};font-weight:700}
#root .rcp.rcp .crow{display:flex;flex-wrap:wrap;gap:12px;align-items:stretch}
#root .rcp.rcp .fld{display:flex;flex-direction:column;gap:5px}
#root .rcp.rcp .fld label{font-size:${fs(14.5)};font-weight:900;color:var(--muted)}
#root .rcp.rcp .calc .fld label{color:#92400e}
#root .rcp.rcp .fld input,#root .rcp.rcp .fld select,#root .rcp.rcp .fld textarea{border:2px solid #cfe3f5;border-radius:12px;padding:10px 12px;
  font-family:inherit;font-weight:800;color:var(--ink);background:#fff;font-size:${fs(16)}}
#root .rcp.rcp .big{display:flex;align-items:center;gap:8px;background:#fff;border:3px solid #f59e0b;border-radius:16px;padding:4px 14px 4px 4px}
#root .rcp.rcp .big input{width:170px;font-size:${fs(32)};padding:6px 10px;color:#b45309;text-align:center;border:0;font-weight:900;background:transparent}
#root .rcp.rcp .big input:focus{outline:none}
#root .rcp.rcp .big span{font-weight:900;color:#b45309;font-size:${fs(20)}}
#root .rcp.rcp .kpi{background:#fff;border:2px solid var(--kc,#e2e8f0);border-radius:16px;padding:8px 14px;min-width:130px;display:flex;flex-direction:column;justify-content:center}
#root .rcp.rcp .kpi small{display:block;color:var(--muted);font-weight:800;font-size:${fs(14)}}
#root .rcp.rcp .kpi b{font-size:${fs(22)};font-weight:900;color:var(--kc,#0b2540)}
#root .rcp.rcp .kpi.c-blue{--kc:#0284c7} #root .rcp.rcp .kpi.c-violet{--kc:#7c3aed}
#root .rcp.rcp .kpi.c-green{--kc:#16a34a} #root .rcp.rcp .kpi.c-teal{--kc:#0d9488}
#root .rcp.rcp .calc .chips{align-self:center}
#root .rcp.rcp .calc .chip{border-color:#fcd34d;color:#92400e}
#root .rcp.rcp .calc .chip.on{background:#f59e0b;border-color:#f59e0b;color:#fff}

#root .rcp.rcp .tabs{display:flex;gap:8px;margin:0 0 12px;flex-wrap:wrap}
#root .rcp.rcp .tabs .chip{padding:9px 18px;font-size:${fs(16)}}
#root .rcp.rcp .blk{padding:16px 18px;margin-bottom:14px}
#root .rcp.rcp .blk h3{margin:0 0 6px;font-size:${fs(18)};font-weight:900;color:#0c4a6e}
#root .rcp.rcp .tw{overflow-x:auto}
#root .rcp.rcp table{width:100%;border-collapse:separate;border-spacing:0}
#root .rcp.rcp table *{font-size:${fs(15.5)}}
#root .rcp.rcp th{background:#0c4a6e;color:#fff;font-weight:800;font-size:${fs(14.5)};padding:11px 12px;text-align:start;white-space:nowrap}
#root .rcp.rcp th:first-child{border-start-start-radius:18px}
#root .rcp.rcp th:last-child{border-start-end-radius:18px}
#root .rcp.rcp th.hi{background:#15803d}
#root .rcp.rcp td{padding:11px 12px;border-bottom:1px solid #edf2f7;vertical-align:middle}
#root .rcp.rcp tbody tr:nth-child(even) td{background:#f8fbff}
#root .rcp.rcp tbody tr.ing td:first-child{border-inline-start:6px solid var(--kc,#cbd5e1)}
#root .rcp.rcp td.hi{background:#f0fdf4 !important;color:#15803d;font-weight:900;font-size:${fs(17)}}
#root .rcp.rcp tr.subrow td{background:#faf5ff !important}
#root .rcp.rcp tr.child td{background:#fdfbff !important}
#root .rcp.rcp tr.child td,#root .rcp.rcp tr.child td *{font-size:${fs(14.5)}}
#root .rcp.rcp tr.child td:nth-child(3){padding-inline-start:34px}
#root .rcp.rcp tr.tot td{background:#e0f2fe !important;font-weight:900;color:#0c4a6e;border-top:3px solid #0369a1}
#root .rcp.rcp tr.tot.out td{background:#dcfce7 !important;color:#166534;border-top:0}
#root .rcp.rcp .pct{display:flex;flex-direction:column;align-items:flex-end;gap:3px;min-width:90px}
#root .rcp.rcp .pct b{font-weight:900;color:var(--kc,#0369a1)}
#root .rcp.rcp .pbar{height:8px;width:100%;background:#eef2f7;border-radius:99px;overflow:hidden}
#root .rcp.rcp .pbar i{display:block;height:100%;background:var(--kc,#0284c7);border-radius:99px}
#root .rcp.rcp .lnk{background:none;border:0;color:#6d28d9;font-weight:800;cursor:pointer;padding:0;font-family:inherit;text-decoration:underline;
  font-size:${fs(14.5)}}
#root .rcp.rcp .alg{display:inline-flex;gap:5px;align-items:center;background:#fff7ed;border:2px solid #fdba74;color:#9a3412;border-radius:999px;
  padding:4px 12px;font-weight:800;font-size:${fs(15)}}
#root .rcp.rcp .grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}
#root .rcp.rcp .mixbar{display:flex;height:16px;border-radius:99px;overflow:hidden;margin:4px 0 8px;background:#eef2f7}
#root .rcp.rcp .mixbar i{display:block;height:100%}

/* ── editor & import ── */
#root .rcp.rcp .modal{position:fixed;inset:0;background:rgba(7,40,70,.45);z-index:1300;display:grid;place-items:center;padding:14px}
#root .rcp.rcp .mbox{width:min(1020px,100%);max-height:94vh;overflow-y:auto;background:#fff;border-radius:22px;padding:0 0 18px;
  box-shadow:0 30px 80px rgba(7,40,70,.35)}
#root .rcp.rcp .mbox h2{margin:0 0 16px;font-size:${fs(22)};font-weight:900;color:#fff;background:linear-gradient(120deg,#075985,#0369a1 50%,#0d9488);
  padding:16px 22px;border-radius:22px 22px 0 0}
#root .rcp.rcp .mbody{padding:0 22px}
#root .rcp.rcp .fgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:14px}
#root .rcp.rcp .fgrid .wide{grid-column:1/-1}
#root .rcp.rcp td input,#root .rcp.rcp td select{border:2px solid #cfe3f5;border-radius:10px;padding:8px 10px;font-family:inherit;font-weight:700;
  width:100%;background:#fff;color:var(--ink);font-size:${fs(15.5)}}
#root .rcp.rcp .mfoot{display:flex;gap:10px;justify-content:flex-end;align-items:center;margin-top:16px;flex-wrap:wrap}
#root .rcp.rcp .errs{color:#b91c1c;font-weight:800;font-size:${fs(15)};margin-inline-end:auto}
#root .rcp.rcp .pick{position:relative}
#root .rcp.rcp .pick input{border:2px solid #cfe3f5;border-radius:10px;padding:8px 10px;font-family:inherit;font-weight:700;width:100%;font-size:${fs(15.5)}}
#root .rcp.rcp .pop{position:absolute;inset-inline-start:0;top:calc(100% + 4px);z-index:30;background:#fff;border:2px solid #7dd3fc;border-radius:12px;
  box-shadow:0 14px 34px rgba(7,40,70,.2);max-height:300px;overflow-y:auto;min-width:100%;width:max-content;max-width:500px}
#root .rcp.rcp .pop div{padding:9px 12px;cursor:pointer;display:flex;gap:10px;align-items:center;border-bottom:1px solid #f1f5f9;font-size:${fs(15)}}
#root .rcp.rcp .pop div.on,#root .rcp.rcp .pop div:hover{background:#e0f2fe}
#root .rcp.rcp .toast{position:fixed;bottom:24px;inset-inline-start:50%;transform:translateX(-50%);background:#15803d;color:#fff;
  border-radius:14px;padding:12px 22px;font-weight:900;z-index:1400;box-shadow:0 10px 30px rgba(7,40,70,.3);font-size:${fs(16)}}
#root .rcp.rcp .imp-sec{margin-bottom:14px;border-radius:14px;padding:12px;border:2px solid var(--kc);background:var(--kb)}
#root .rcp.rcp .imp-sec h4{margin:0 0 8px;font-size:${fs(17)};font-weight:900;color:var(--kc)}
#root .rcp.rcp .imp-list{display:flex;flex-wrap:wrap;gap:6px}
#root .rcp.rcp .imp-it{border-radius:10px;padding:5px 10px;background:#fff;font-size:${fs(14.5)};font-weight:700}

/* ── toolbar tools & panels ── */
#root .rcp.rcp .tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-inline-start:auto}
#root .rcp.rcp .b.on{background:#0369a1;color:#fff;border-color:#0369a1}
#root .rcp.rcp .b.warnb{border-color:#fca5a5;color:#b91c1c}
#root .rcp.rcp .b.warnb.on{background:#dc2626;border-color:#dc2626;color:#fff}
#root .rcp.rcp .b.okw{border-color:#86efac;color:#15803d}
#root .rcp.rcp .b.okw:hover{background:#f0fdf4}
#root .rcp.rcp .sync{color:#15803d;font-weight:800;font-size:${fs(13.5)};white-space:nowrap}
#root .rcp.rcp .pnl{padding:16px 18px;margin-bottom:14px;border:2px solid #bae6fd}
#root .rcp.rcp .pnl h4{margin:0 0 8px;font-size:${fs(15.5)};font-weight:900;color:#0c4a6e}
#root .rcp.rcp .pgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
#root .rcp.rcp .pnl select{border:2px solid #cfe3f5;border-radius:12px;padding:9px 12px;font-family:inherit;font-weight:700;width:100%;background:#fff;color:var(--ink)}
#root .rcp.rcp .seg{display:inline-flex;border:2px solid #cfe3f5;border-radius:12px;overflow:hidden;flex-wrap:wrap}
#root .rcp.rcp .seg button{border:0;background:#fff;color:#075985;font-weight:800;padding:8px 14px;cursor:pointer;font-family:inherit}
#root .rcp.rcp .seg button+button{border-inline-start:2px solid #cfe3f5}
#root .rcp.rcp .seg button.on{background:#0369a1;color:#fff}
#root .rcp.rcp .tgs{display:flex;flex-wrap:wrap;gap:8px}
#root .rcp.rcp .tg{display:inline-flex;gap:7px;align-items:center;border:2px solid #e2e8f0;border-radius:999px;padding:5px 13px;cursor:pointer;font-weight:800;background:#f8fbff}
#root .rcp.rcp .tg input{width:18px;height:18px;accent-color:#0369a1}
#root .rcp.rcp .exl{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}
#root .rcp.rcp .ex{text-align:start;border:2px solid #cfe3f5;border-radius:16px;background:#f8fbff;padding:12px 14px;cursor:pointer;font-family:inherit;color:var(--ink)}
#root .rcp.rcp .ex:hover{border-color:#0ea5e9;background:#fff;box-shadow:0 6px 16px rgba(2,132,199,.12)}
#root .rcp.rcp .ex:disabled{opacity:.5;cursor:not-allowed}
#root .rcp.rcp .ex b{display:block;font-weight:900;font-size:${fs(16)}}
#root .rcp.rcp .ex small{color:var(--muted);font-weight:700;font-size:${fs(13.5)}}
#root .rcp.rcp .hcl{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-top:8px}
#root .rcp.rcp .hc{text-align:start;border:2px solid;border-radius:14px;padding:10px 12px;cursor:pointer;font-family:inherit;display:flex;flex-direction:column;gap:2px}
#root .rcp.rcp .hc b{font-size:${fs(26)};font-weight:900;line-height:1.1}
#root .rcp.rcp .hc span{font-weight:900}
#root .rcp.rcp .hc small{font-weight:700;opacity:.85;font-size:${fs(13)}}
#root .rcp.rcp .hc-error{background:#fef2f2;border-color:#fca5a5;color:#991b1b}
#root .rcp.rcp .hc-warn{background:#fffbeb;border-color:#fcd34d;color:#92400e}
#root .rcp.rcp .hc-info{background:#f8fafc;border-color:#cbd5e1;color:#475569}
#root .rcp.rcp .hc.on{outline:3px solid #0369a1;outline-offset:2px}
#root .rcp.rcp .hist{display:flex;flex-direction:column;gap:8px;max-height:340px;overflow-y:auto}
#root .rcp.rcp .hv{display:flex;justify-content:space-between;gap:10px;align-items:center;border:1px solid #e2e8f0;border-radius:12px;padding:8px 12px;background:#f8fbff}
#root .rcp.rcp .hv.off{background:#fafafa;border-style:dashed}
#root .rcp.rcp .hv.off .av{filter:grayscale(1);opacity:.75}
#root .rcp.rcp .iss{margin:6px 0 0;padding-inline-start:20px}
#root .rcp.rcp .iss li{margin:2px 0}
#root .rcp.rcp .tag.draft{background:#f1f5f9;color:#475569}
#root .rcp.rcp .tag.bad{background:#fee2e2;color:#991b1b}
#root .rcp.rcp .tag{max-width:100%;overflow:hidden;text-overflow:ellipsis}

/* ── groups ── */
#root .rcp.rcp .grp{margin-bottom:18px}
#root .rcp.rcp .gh{margin:4px 0 10px;font-size:${fs(18)};font-weight:900;color:#0c4a6e;display:flex;gap:8px;align-items:center}
#root .rcp.rcp .gh span{background:#0369a1;color:#fff;border-radius:999px;padding:0 10px;font-size:${fs(14)}}

/* ── readiness on the list ── */
#root .rcp.rcp .rc.lv-error{box-shadow:0 0 0 2px #fca5a5,0 2px 10px rgba(11,37,64,.06)}
#root .rcp.rcp tr.lv-error td:first-child{border-inline-start:5px solid #dc2626}
#root .rcp.rcp tr.lv-warn td:first-child{border-inline-start:5px solid #f59e0b}
#root .rcp.rcp tbody tr.row{cursor:pointer}
#root .rcp.rcp tbody tr.row:hover td{background:#e0f2fe}
#root .rcp.rcp tbody tr.sel td{background:#fef3c7 !important}
#root .rcp.rcp .prod{display:flex;gap:10px;align-items:center}

/* ── compact list ── */
#root .rcp.rcp .cl{padding:4px 0}
#root .rcp.rcp .cl-row{display:flex;gap:10px;align-items:center;padding:7px 14px;border-bottom:1px solid #edf2f7;cursor:pointer;border-inline-start:5px solid var(--c)}
#root .rcp.rcp .cl-row.dish{--c:#0284c7} #root .rcp.rcp .cl-row.subr{--c:#7c3aed}
#root .rcp.rcp .cl-row:hover{background:#f0f9ff}
#root .rcp.rcp .cl-row.sel{background:#fef3c7}
#root .rcp.rcp .cl-row .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#root .rcp.rcp .cl-y{color:var(--muted);font-weight:800;white-space:nowrap;font-size:${fs(14)}}
#root .rcp.rcp .cl .av{width:34px;height:34px;border-radius:9px;font-size:${fs(12)}}

/* ── photos ── */
#root .rcp.rcp .av-add{cursor:pointer;position:relative}
#root .rcp.rcp .av-add:hover{outline:3px solid #fbbf24;outline-offset:1px}
#root .rcp.rcp .av .cam{font-size:${fs(20)};opacity:.75}
#root .rcp.rcp .spin{width:20px;height:20px;border:3px solid #bae6fd;border-top-color:#0369a1;border-radius:50%;animation:rcpspin .8s linear infinite}
@keyframes rcpspin{to{transform:rotate(360deg)}}
#root .rcp.rcp td .av{width:40px;height:40px;flex-basis:40px;border-radius:10px;font-size:${fs(12)}}

/* ── dense spacing ── */
#root .rcp.rcp.dense .rc{padding:9px 11px;gap:6px}
#root .rcp.rcp.dense .grid{gap:9px;grid-template-columns:repeat(auto-fill,minmax(270px,1fr))}
#root .rcp.rcp.dense td{padding:6px 9px}
#root .rcp.rcp.dense .rc-n div{padding:3px 6px}

/* ── print: only the sheet ── */
@media print{
  body.rcp-printing *{visibility:hidden !important}
  body.rcp-printing .rcp-sheet,body.rcp-printing .rcp-sheet *{visibility:visible !important}
  body.rcp-printing .rcp-sheet{position:absolute;left:0;top:0;width:100%;padding:0 !important;background:#fff !important;box-shadow:none !important}
  body.rcp-printing .noprint{display:none !important}
  body.rcp-printing-list *{visibility:hidden !important}
  body.rcp-printing-list .rcp-list,body.rcp-printing-list .rcp-list *{visibility:visible !important}
  body.rcp-printing-list .rcp-list{position:absolute;left:0;top:0;width:100%}
  body.rcp-printing-list .rc,body.rcp-printing-list tr{break-inside:avoid}
  #root .rcp.rcp .ov{position:static;background:none}
  #root .rcp.rcp .drawer{overflow:visible;height:auto;box-shadow:none}
  #root .rcp.rcp *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
`;

/* Colours of the ingredient kinds (bars and legends, set inline). */
export const KIND_COLOR = { raw: "#16a34a", liquid: "#0284c7", oil: "#ca8a04", spice: "#dc2626", pack: "#78716c", sub: "#7c3aed" };
