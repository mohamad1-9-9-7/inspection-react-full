// src/pages/recipes/recipesCss.js — Soft Sky look for the recipes screens.
// globals.css forces `#root * { font-size: 14px !important }`, so every size
// here is doubled-class + !important and follows the Aa slider via --app-fs.

const fs = (px) => `calc(${px}px * var(--app-fs, 1)) !important`;

export const RECIPES_CSS = `
#root .rcp.rcp{min-height:100vh;background:linear-gradient(180deg,#f0f7ff 0%,#f8fbff 60%,#fff 100%);
  font-family:Cairo,'Segoe UI',system-ui,sans-serif;color:#0f2942;padding:18px clamp(10px,2.4vw,28px) 60px;box-sizing:border-box}
#root .rcp.rcp *{box-sizing:border-box}
#root .rcp.rcp .top{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:14px}
#root .rcp.rcp .ttl{display:flex;gap:12px;align-items:center}
#root .rcp.rcp .ttl .ic{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;
  background:linear-gradient(135deg,#38bdf8,#0369a1);box-shadow:0 8px 20px rgba(3,105,161,.25);font-size:${fs(24)}}
#root .rcp.rcp h1{margin:0;font-size:${fs(22)};font-weight:900;color:#0c4a6e}
#root .rcp.rcp .ttl p{margin:2px 0 0;color:#5b7a95;font-size:${fs(13)};font-weight:600}
#root .rcp.rcp .acts{display:flex;flex-wrap:wrap;gap:8px}
#root .rcp.rcp .b{border:1px solid #bae6fd;background:#fff;color:#075985;border-radius:10px;padding:8px 13px;
  font-weight:800;cursor:pointer;font-size:${fs(13.5)};font-family:inherit;transition:background .15s,box-shadow .15s}
#root .rcp.rcp .b:hover{background:#f0f9ff;box-shadow:0 2px 8px rgba(2,132,199,.12)}
#root .rcp.rcp .b:disabled{opacity:.5;cursor:not-allowed}
#root .rcp.rcp .b.pri{background:linear-gradient(135deg,#0ea5e9,#0369a1);color:#fff;border-color:#0369a1}
#root .rcp.rcp .b.pri:hover{background:linear-gradient(135deg,#0284c7,#075985)}
#root .rcp.rcp .b.red{color:#b91c1c;border-color:#fecaca}
#root .rcp.rcp .b.red:hover{background:#fef2f2}
#root .rcp.rcp .b.sm{padding:4px 9px;font-size:${fs(12)};border-radius:8px}
#root .rcp.rcp .note{border-radius:12px;padding:10px 14px;margin-bottom:12px;font-weight:700;font-size:${fs(13)}}
#root .rcp.rcp .note.warn{background:#fffbeb;border:1px solid #fde68a;color:#92400e}
#root .rcp.rcp .note.err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b}
#root .rcp.rcp .note.info{background:#f0f9ff;border:1px solid #bae6fd;color:#075985}
#root .rcp.rcp .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}
#root .rcp.rcp .stat{background:#fff;border:1px solid #e0f2fe;border-radius:14px;padding:11px 14px;cursor:pointer;
  box-shadow:0 1px 2px rgba(16,42,67,.04),0 6px 16px rgba(16,42,67,.04);text-align:start;font-family:inherit}
#root .rcp.rcp .stat.on{border-color:#0284c7;box-shadow:0 0 0 2px rgba(2,132,199,.18)}
#root .rcp.rcp .stat b{display:block;font-size:${fs(24)};font-weight:900;color:#0c4a6e;line-height:1.1}
#root .rcp.rcp .stat span{font-size:${fs(12.5)};color:#5b7a95;font-weight:700}
#root .rcp.rcp .stat.warn b{color:#b45309}
#root .rcp.rcp .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}
#root .rcp.rcp .bar input,#root .rcp.rcp .bar select{border:1px solid #bae6fd;border-radius:10px;padding:8px 11px;background:#fff;
  font-family:inherit;font-weight:700;color:#0f2942;font-size:${fs(13.5)}}
#root .rcp.rcp .bar input{flex:1 1 260px;min-width:200px}
#root .rcp.rcp .card{background:#fff;border:1px solid #e0f2fe;border-radius:16px;box-shadow:0 1px 2px rgba(16,42,67,.04),0 8px 22px rgba(16,42,67,.05)}
#root .rcp.rcp .tw{overflow-x:auto}
#root .rcp.rcp table{width:100%;border-collapse:separate;border-spacing:0}
#root .rcp.rcp th{background:#f0f9ff;color:#075985;font-weight:800;font-size:${fs(12.5)};padding:9px 10px;text-align:start;
  border-bottom:1px solid #e0f2fe;white-space:nowrap}
#root .rcp.rcp td{padding:9px 10px;border-bottom:1px solid #f1f5f9;font-size:${fs(13.5)};vertical-align:middle}
#root .rcp.rcp tbody tr.row{cursor:pointer}
#root .rcp.rcp tbody tr.row:hover td{background:#f8fbff}
#root .rcp.rcp tbody tr.sel td{background:#e0f2fe}
#root .rcp.rcp .mono{font-family:ui-monospace,Consolas,monospace;font-weight:800;color:#0369a1;font-size:${fs(13)}}
#root .rcp.rcp .num{text-align:end;font-variant-numeric:tabular-nums;white-space:nowrap}
#root .rcp.rcp .muted{color:#8aa2b8;font-weight:600}
#root .rcp.rcp .small{font-size:${fs(12)}}
#root .rcp.rcp .prod{display:flex;gap:10px;align-items:center;min-width:220px}
#root .rcp.rcp .av{width:36px;height:36px;border-radius:10px;flex:0 0 36px;display:grid;place-items:center;overflow:hidden;
  background:#e0f2fe;color:#0369a1;font-weight:900;font-size:${fs(12)}}
#root .rcp.rcp .av img{width:100%;height:100%;object-fit:cover}
#root .rcp.rcp .nm{font-weight:800;color:#0f2942}
#root .rcp.rcp .tag{display:inline-block;border-radius:999px;padding:2px 9px;font-weight:800;font-size:${fs(11.5)};white-space:nowrap}
#root .rcp.rcp .tag.ok{background:#dcfce7;color:#166534}
#root .rcp.rcp .tag.gap{background:#fef3c7;color:#92400e}
#root .rcp.rcp .tag.sub{background:#ede9fe;color:#5b21b6}
#root .rcp.rcp .tag.dish{background:#e0f2fe;color:#075985}
#root .rcp.rcp .tag.raw{background:#f1f5f9;color:#475569}

/* detail */
#root .rcp.rcp .ov{position:fixed;inset:0;background:rgba(12,74,110,.28);z-index:1200;display:flex;justify-content:flex-end}
#root .rcp.rcp .drawer{width:min(1100px,100%);height:100%;background:#f8fbff;overflow-y:auto;padding:18px clamp(12px,2vw,24px) 40px;
  box-shadow:-10px 0 40px rgba(12,74,110,.18)}
#root .rcp.rcp .dhead{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;justify-content:space-between;margin-bottom:14px}
#root .rcp.rcp .dprod{display:flex;gap:14px;align-items:center}
#root .rcp.rcp .dprod .av{width:64px;height:64px;flex-basis:64px;border-radius:16px;font-size:${fs(18)}}
#root .rcp.rcp .dprod h2{margin:0;font-size:${fs(20)};font-weight:900;color:#0c4a6e}
#root .rcp.rcp .dprod .meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:5px;align-items:center}
#root .rcp.rcp .calc{padding:14px 16px;margin-bottom:14px;background:linear-gradient(135deg,#f0f9ff,#ffffff)}
#root .rcp.rcp .calc h3,#root .rcp.rcp .blk h3{margin:0 0 4px;font-size:${fs(15)};font-weight:900;color:#0c4a6e}
#root .rcp.rcp .calc p{margin:0 0 10px;color:#5b7a95;font-size:${fs(12.5)};font-weight:600}
#root .rcp.rcp .crow{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end}
#root .rcp.rcp .fld{display:flex;flex-direction:column;gap:4px}
#root .rcp.rcp .fld label{font-size:${fs(12)};font-weight:800;color:#5b7a95}
#root .rcp.rcp .fld input,#root .rcp.rcp .fld select,#root .rcp.rcp .fld textarea{border:1px solid #bae6fd;border-radius:10px;padding:8px 10px;
  font-family:inherit;font-weight:800;color:#0f2942;background:#fff;font-size:${fs(14)}}
#root .rcp.rcp .big{display:flex;align-items:center;gap:6px}
#root .rcp.rcp .big input{width:140px;font-size:${fs(22)};padding:8px 12px;color:#0369a1;text-align:center;border:2px solid #38bdf8;border-radius:12px;font-weight:900}
#root .rcp.rcp .big span{font-weight:900;color:#0369a1;font-size:${fs(16)}}
#root .rcp.rcp .kpi{background:#fff;border:1px solid #e0f2fe;border-radius:12px;padding:7px 12px;min-width:110px}
#root .rcp.rcp .kpi small{display:block;color:#5b7a95;font-weight:800;font-size:${fs(11.5)}}
#root .rcp.rcp .kpi b{font-size:${fs(17)};font-weight:900;color:#0c4a6e}
#root .rcp.rcp .chips{display:flex;flex-wrap:wrap;gap:6px}
#root .rcp.rcp .chip{border:1px solid #bae6fd;background:#fff;color:#075985;border-radius:999px;padding:4px 11px;font-weight:800;cursor:pointer;
  font-size:${fs(12.5)};font-family:inherit}
#root .rcp.rcp .chip.on{background:#0284c7;color:#fff;border-color:#0284c7}
#root .rcp.rcp .tabs{display:flex;gap:6px;margin:0 0 10px}
#root .rcp.rcp .blk{padding:12px 14px;margin-bottom:14px}
#root .rcp.rcp td.hi{background:#f0fdf4;color:#166534;font-weight:900}
#root .rcp.rcp th.hi{background:#dcfce7;color:#166534}
#root .rcp.rcp tr.subrow td{background:#faf5ff}
#root .rcp.rcp tr.child td{background:#fcfaff;font-size:${fs(12.5)}}
#root .rcp.rcp tr.child td:nth-child(3){padding-inline-start:30px}
#root .rcp.rcp tr.tot td{background:#f0f9ff;font-weight:900;color:#0c4a6e;border-top:2px solid #bae6fd}
#root .rcp.rcp .pbar{height:6px;background:#e0f2fe;border-radius:99px;overflow:hidden;margin-top:3px;min-width:60px}
#root .rcp.rcp .pbar i{display:block;height:100%;background:linear-gradient(90deg,#38bdf8,#0284c7)}
#root .rcp.rcp .lnk{background:none;border:0;color:#0369a1;font-weight:800;cursor:pointer;padding:0;font-family:inherit;text-decoration:underline;
  font-size:${fs(13)}}
#root .rcp.rcp .alg{display:inline-flex;gap:4px;align-items:center;background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:999px;
  padding:3px 10px;font-weight:800;font-size:${fs(12.5)}}
#root .rcp.rcp .grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}

/* editor & import */
#root .rcp.rcp .modal{position:fixed;inset:0;background:rgba(12,74,110,.32);z-index:1300;display:grid;place-items:center;padding:14px}
#root .rcp.rcp .mbox{width:min(980px,100%);max-height:94vh;overflow-y:auto;background:#fff;border-radius:18px;padding:18px 20px;
  box-shadow:0 30px 80px rgba(12,74,110,.3)}
#root .rcp.rcp .mbox h2{margin:0 0 12px;font-size:${fs(19)};font-weight:900;color:#0c4a6e}
#root .rcp.rcp .fgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:12px}
#root .rcp.rcp .fgrid .wide{grid-column:1/-1}
#root .rcp.rcp td input,#root .rcp.rcp td select{border:1px solid #cfe8f7;border-radius:8px;padding:6px 8px;font-family:inherit;font-weight:700;
  width:100%;background:#fff;color:#0f2942;font-size:${fs(13.5)}}
#root .rcp.rcp .mfoot{display:flex;gap:8px;justify-content:flex-end;align-items:center;margin-top:14px;flex-wrap:wrap}
#root .rcp.rcp .errs{color:#b91c1c;font-weight:800;font-size:${fs(13)};margin-inline-end:auto}
#root .rcp.rcp .pick{position:relative}
#root .rcp.rcp .pop{position:absolute;inset-inline-start:0;top:calc(100% + 4px);z-index:30;background:#fff;border:1px solid #bae6fd;border-radius:10px;
  box-shadow:0 12px 30px rgba(12,74,110,.18);max-height:260px;overflow-y:auto;min-width:100%;width:max-content;max-width:460px}
#root .rcp.rcp .pop div{padding:7px 10px;cursor:pointer;display:flex;gap:8px;align-items:baseline;border-bottom:1px solid #f1f5f9;font-size:${fs(13)}}
#root .rcp.rcp .pop div.on,#root .rcp.rcp .pop div:hover{background:#f0f9ff}
#root .rcp.rcp .toast{position:fixed;bottom:22px;inset-inline-start:50%;transform:translateX(-50%);background:#0c4a6e;color:#fff;
  border-radius:12px;padding:10px 18px;font-weight:800;z-index:1400;box-shadow:0 10px 30px rgba(12,74,110,.3);font-size:${fs(14)}}
#root .rcp.rcp .imp-sec{margin-bottom:12px}
#root .rcp.rcp .imp-sec h4{margin:0 0 6px;font-size:${fs(14)};font-weight:900}
#root .rcp.rcp .imp-list{display:flex;flex-wrap:wrap;gap:6px}
#root .rcp.rcp .imp-it{border:1px solid #e0f2fe;border-radius:10px;padding:5px 9px;background:#f8fbff;font-size:${fs(12.5)};font-weight:700}

/* print: only the sheet */
@media print{
  body.rcp-printing *{visibility:hidden !important}
  body.rcp-printing .rcp-sheet,body.rcp-printing .rcp-sheet *{visibility:visible !important}
  body.rcp-printing .rcp-sheet{position:absolute;left:0;top:0;width:100%;padding:0 !important;background:#fff !important;box-shadow:none !important}
  body.rcp-printing .noprint{display:none !important}
  #root .rcp.rcp .ov{position:static;background:none}
  #root .rcp.rcp .drawer{overflow:visible;height:auto;box-shadow:none}
}
`;
