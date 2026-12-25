// src/pages/calendar/calendarStyles.js
// Styles of the compliance calendar. Uses the app's design tokens (variables.css)
// with fallbacks, follows the light/dark theme, and respects reduced motion.
// Sizes are scaled by --app-fs (the Aa accessibility menu).
const CSS = `
.cal2{box-sizing:border-box;min-height:100vh;padding:58px 18px 18px;background:var(--bg-page,#f0f4f8);color:var(--text-primary,#0f172a);font-size:calc(14px * var(--app-fs,1));}
.cal2 *{box-sizing:border-box;}
.cal2 button{font:inherit;}
.cal2-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;}
.cal2-head h1{margin:0;font-size:calc(22px * var(--app-fs,1));font-weight:800;}
.cal2-head p{margin:2px 0 0;color:var(--text-secondary,#475569);font-size:calc(13px * var(--app-fs,1));}
.cal2-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.cal2-btn{border:1px solid #cbd5e1;background:var(--bg-card,#fff);color:inherit;border-radius:10px;padding:7px 12px;cursor:pointer;font-weight:600;font-size:calc(13px * var(--app-fs,1));min-height:36px;}
.cal2-btn:hover{background:#f1f5f9;}
.cal2-btn:disabled{opacity:.5;cursor:default;}
.cal2-btn-primary{background:#0284c7;border-color:#0284c7;color:#fff;}
.cal2-btn-primary:hover{background:#0369a1;}
.cal2-btn-ghost{border-color:transparent;background:transparent;}
.cal2-btn-danger{color:#b91c1c;}
.cal2-tabs{display:inline-flex;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;background:var(--bg-card,#fff);}
.cal2-tabs button{border:0;background:transparent;padding:7px 12px;cursor:pointer;font-weight:600;font-size:calc(13px * var(--app-fs,1));color:inherit;}
.cal2-tabs button.on{background:#0284c7;color:#fff;}
.cal2-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px;}
@media (max-width:820px){.cal2-kpis{grid-template-columns:repeat(2,minmax(0,1fr));}}
.cal2-kpi{background:var(--bg-card,#fff);border:1px solid #e2e8f0;border-radius:14px;padding:12px 14px;border-inline-start:5px solid #94a3b8;min-width:0;}
.cal2-kpi b{display:block;font-size:calc(24px * var(--app-fs,1));font-weight:800;}
.cal2-kpi span{font-size:calc(12px * var(--app-fs,1));color:var(--text-secondary,#475569);}
.cal2-kpi.ok{border-inline-start-color:#10b981;}
.cal2-kpi.warn{border-inline-start-color:#f59e0b;}
.cal2-kpi.bad{border-inline-start-color:#f2545b;}
.cal2-kpi.sched{border-inline-start-color:#2563eb;}
.cal2-panel{background:var(--bg-card,#fff);border:1px solid #e2e8f0;border-radius:14px;padding:12px;margin-bottom:12px;}
.cal2-panel h2{margin:0 0 8px;font-size:calc(15px * var(--app-fs,1));font-weight:800;}
.cal2-urgent{border-color:#fecdd3;background:#fff1f2;}
.cal2-urgent h2{color:#9f1239;}
.cal2-sug{border-color:#fde68a;background:#fffbeb;}
.cal2-sug h2{color:#92400e;}
.cal2-sug-row{display:flex;align-items:center;gap:8px;justify-content:space-between;flex-wrap:wrap;padding:6px 0;border-top:1px dashed #fcd34d;font-size:calc(13px * var(--app-fs,1));}
.cal2-sug-row:first-of-type{border-top:0;}
.cal2-filters{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px;}
.cal2-filters select,.cal2-filters input,.cal2-form input,.cal2-form select,.cal2-form textarea{border:1px solid #cbd5e1;border-radius:8px;padding:7px 9px;font:inherit;font-size:calc(13px * var(--app-fs,1));background:var(--bg-card,#fff);color:inherit;min-height:36px;}
.cal2-types{display:flex;gap:6px;flex-wrap:wrap;}
.cal2-type{border:1px solid #cbd5e1;border-radius:999px;padding:4px 10px;background:var(--bg-card,#fff);cursor:pointer;font-size:calc(12px * var(--app-fs,1));color:inherit;}
.cal2-type.on{background:#e0f2fe;border-color:#7dd3fc;color:#075985;font-weight:700;}
.cal2-legend{display:flex;gap:10px;flex-wrap:wrap;font-size:calc(12px * var(--app-fs,1));color:var(--text-secondary,#475569);margin-top:10px;}
.cal2-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-inline-end:4px;vertical-align:-1px;}
.cal2-month .cal2-dow,.cal2-week .cal2-dow{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;}
.cal2-dow>div{text-align:center;font-weight:700;font-size:calc(12px * var(--app-fs,1));color:var(--text-secondary,#64748b);padding:4px 0;}
.cal2-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;}
.cal2-cell{min-height:104px;border:1px solid #e2e8f0;border-radius:10px;padding:6px;background:var(--bg-card,#fff);cursor:pointer;display:flex;flex-direction:column;gap:4px;min-width:0;text-align:start;}
.cal2-cell:hover{border-color:#7dd3fc;}
.cal2-cell.out{opacity:.45;}
.cal2-cell.sel{border:2px solid #0284c7;}
.cal2-cell.today .cal2-num{background:#0284c7;color:#fff;border-radius:999px;}
.cal2-num{font-weight:800;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;font-size:calc(13px * var(--app-fs,1));}
.cal2-stack{display:flex;flex-direction:column;gap:3px;min-width:0;}
.cal2-more{font-size:calc(11px * var(--app-fs,1));color:var(--text-secondary,#64748b);}
.cal2-chip{display:flex;align-items:center;gap:4px;width:100%;min-width:0;border:1px solid transparent;border-radius:7px;padding:2px 6px;cursor:pointer;text-align:start;font-size:calc(11px * var(--app-fs,1));line-height:1.35;color:inherit;background:#f1f5f9;}
.cal2-chip .cal2-ttl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}
.cal2-chip .cal2-time{font-weight:800;flex:0 0 auto;}
.cal2-chip[draggable="true"]{cursor:grab;}
.cal2-chip.dashed{border-style:dashed;border-color:currentColor;}
.cal2-c-ok{background:#d1fae5;color:#065f46;}
.cal2-c-sched{background:#dbeafe;color:#1e3a8a;}
.cal2-c-warn{background:#fef3c7;color:#92400e;}
.cal2-c-bad{background:#ffe4e6;color:#9f1239;}
.cal2-c-info{background:#e2e8f0;color:#334155;}
.cal2-chip.flash{animation:cal2-flash 1.2s ease-in-out infinite;}
@keyframes cal2-flash{0%,100%{box-shadow:0 0 0 0 rgba(242,84,91,.0);}50%{box-shadow:0 0 0 3px rgba(242,84,91,.55);}}
@media (prefers-reduced-motion:reduce){.cal2-chip.flash{animation:none;}}
.cal2-week .cal2-grid{grid-template-columns:repeat(7,minmax(0,1fr));}
.cal2-week .cal2-cell{min-height:260px;}
.cal2-day-list{display:flex;flex-direction:column;gap:8px;}
.cal2-card{border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;background:var(--bg-card,#fff);display:flex;flex-direction:column;gap:4px;border-inline-start:5px solid #94a3b8;}
.cal2-card.ok{border-inline-start-color:#10b981;}
.cal2-card.sched{border-inline-start-color:#2563eb;}
.cal2-card.warn{border-inline-start-color:#f59e0b;}
.cal2-card.bad{border-inline-start-color:#f2545b;}
.cal2-card.info{border-inline-start-color:#64748b;}
.cal2-card small{color:var(--text-secondary,#64748b);font-size:calc(12px * var(--app-fs,1));}
.cal2-card-title{font-weight:800;font-size:calc(15px * var(--app-fs,1));}
.cal2-agenda .cal2-card{padding:14px;gap:8px;}
.cal2-agenda .cal2-btn{min-height:48px;font-size:calc(15px * var(--app-fs,1));}
.cal2-tl{overflow:auto;border:1px solid #e2e8f0;border-radius:12px;background:var(--bg-card,#fff);}
.cal2-tl table{border-collapse:collapse;width:100%;min-width:760px;}
.cal2-tl th,.cal2-tl td{border-bottom:1px solid #e2e8f0;border-inline-end:1px solid #f1f5f9;vertical-align:top;padding:6px;font-size:calc(12px * var(--app-fs,1));}
.cal2-tl th{background:#f8fafc;text-align:start;position:sticky;top:0;z-index:1;}
.cal2-tl td.lab{width:200px;font-weight:700;background:#f8fafc;position:sticky;inset-inline-start:0;z-index:1;}
.cal2-tl tr.city td{background:#eef2ff;color:#3730a3;font-weight:800;}
.cal2-tl td.drop{min-width:100px;}
.cal2-tl td.drop.over{background:#e0f2fe;}
.cal2-drawer-bg{position:fixed;inset:0;background:rgba(15,23,42,.35);z-index:9998;}
.cal2-drawer{position:fixed;top:0;bottom:0;inset-inline-end:0;width:min(440px,100%);background:var(--bg-card,#fff);z-index:9999;box-shadow:-10px 0 30px rgba(15,23,42,.18);overflow:auto;padding:16px;display:flex;flex-direction:column;gap:12px;}
.cal2-drawer h3{margin:0;font-size:calc(17px * var(--app-fs,1));font-weight:800;}
.cal2-drawer h4{margin:12px 0 6px;font-size:calc(13px * var(--app-fs,1));color:#0369a1;font-weight:800;}
.cal2-kv{display:grid;grid-template-columns:110px 1fr;gap:4px 10px;font-size:calc(13px * var(--app-fs,1));}
.cal2-kv b{color:var(--text-secondary,#475569);font-weight:700;}
.cal2-list{margin:0;padding:0;list-style:none;font-size:calc(13px * var(--app-fs,1));display:flex;flex-direction:column;gap:4px;}
.cal2-list li{border:1px solid #e2e8f0;border-radius:8px;padding:6px 8px;}
.cal2-pill{display:inline-block;border-radius:999px;padding:2px 10px;font-size:calc(12px * var(--app-fs,1));font-weight:700;}
.cal2-modal-bg{position:fixed;inset:0;background:rgba(15,23,42,.4);z-index:9998;display:flex;align-items:center;justify-content:center;padding:14px;}
.cal2-modal{background:var(--bg-card,#fff);border-radius:16px;padding:18px;width:min(520px,100%);max-height:92vh;overflow:auto;display:flex;flex-direction:column;gap:10px;}
.cal2-form{display:grid;gap:10px;}
.cal2-form label{display:grid;gap:4px;font-weight:600;font-size:calc(13px * var(--app-fs,1));}
.cal2-form .two{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
@media (max-width:560px){.cal2-form .two{grid-template-columns:1fr;}}
.cal2-err{background:#fef2f2;color:#991b1b;border:1px solid #fecaca;border-radius:10px;padding:8px 10px;font-size:calc(13px * var(--app-fs,1));}
.cal2-hint{font-size:calc(12px * var(--app-fs,1));color:var(--text-secondary,#475569);background:#f0f9ff;border-radius:10px;padding:8px 10px;}
.cal2-note{font-size:calc(12px * var(--app-fs,1));color:var(--text-secondary,#475569);}
html[data-theme="dark"] .cal2{background:#0b1220;color:#e2e8f0;}
html[data-theme="dark"] .cal2 .cal2-panel,html[data-theme="dark"] .cal2 .cal2-kpi,html[data-theme="dark"] .cal2 .cal2-card,html[data-theme="dark"] .cal2 .cal2-cell,html[data-theme="dark"] .cal2 .cal2-drawer,html[data-theme="dark"] .cal2 .cal2-modal,html[data-theme="dark"] .cal2 .cal2-tl{background:#111a2e;border-color:#243552;color:#e2e8f0;}
html[data-theme="dark"] .cal2 .cal2-btn,html[data-theme="dark"] .cal2 .cal2-tabs,html[data-theme="dark"] .cal2 input,html[data-theme="dark"] .cal2 select,html[data-theme="dark"] .cal2 textarea{background:#16233b;border-color:#2b3d5e;color:#e2e8f0;}
html[data-theme="dark"] .cal2 .cal2-urgent{background:#2a1218;border-color:#6b2a33;}
html[data-theme="dark"] .cal2 .cal2-sug{background:#2a2110;border-color:#6b5520;}
html[data-theme="dark"] .cal2 .cal2-tl th,html[data-theme="dark"] .cal2 .cal2-tl td.lab{background:#16233b;color:#e2e8f0;}
html[data-theme="dark"] .cal2 .cal2-c-ok{background:#06402f;color:#a7f3d0;}
html[data-theme="dark"] .cal2 .cal2-c-sched{background:#12305f;color:#bfdbfe;}
html[data-theme="dark"] .cal2 .cal2-c-warn{background:#4a3206;color:#fde68a;}
html[data-theme="dark"] .cal2 .cal2-c-bad{background:#4c1a22;color:#fecdd3;}
html[data-theme="dark"] .cal2 .cal2-c-info{background:#243247;color:#cbd5e1;}
.cal2-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin-bottom:12px;}
@media (max-width:900px){.cal2-two{grid-template-columns:minmax(0,1fr);}}
.cal2-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;}
.cal2-nav{display:inline-flex;align-items:center;gap:8px;}
.cal2-period{font-weight:800;font-size:calc(16px * var(--app-fs,1));min-width:170px;text-align:center;}
.cal2-main{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:12px;align-items:start;}
.cal2-main.solo{grid-template-columns:minmax(0,1fr);}
@media (max-width:1000px){.cal2-main,.cal2-main.solo{grid-template-columns:minmax(0,1fr);}}
.cal2-side{position:sticky;top:12px;display:flex;flex-direction:column;gap:12px;min-width:0;}
@media (max-width:1000px){.cal2-side{position:static;}}
.cal2-view{min-width:0;}
.cal2-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}
.cal2-tile{border:1px solid #e2e8f0;border-radius:12px;padding:8px 10px;background:var(--bg-card,#fff);display:flex;flex-direction:column;gap:2px;min-width:0;}
.cal2-tile b{font-size:calc(20px * var(--app-fs,1));font-weight:800;}
.cal2-tile span{font-size:calc(12px * var(--app-fs,1));color:var(--text-secondary,#475569);}
.cal2-tile small{font-size:calc(11px * var(--app-fs,1));color:var(--text-secondary,#64748b);}
.cal2-tile.hot{border-color:#fecdd3;background:#fff1f2;}
.cal2-mini{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:calc(13px * var(--app-fs,1));}
.cal2-mini li{display:flex;gap:8px;align-items:center;justify-content:space-between;border-bottom:1px dashed #e2e8f0;padding:6px 0;}
.cal2-mini li:last-child{border-bottom:0;}
.cal2-mini .cal2-btn{flex:0 0 auto;}
.cal2-ttl2{flex:1;min-width:0;overflow-wrap:anywhere;}
.cal2-ttl2 small{color:var(--text-secondary,#64748b);font-size:calc(12px * var(--app-fs,1));}
.cal2-empty{padding:18px;text-align:center;color:var(--text-secondary,#475569);background:var(--bg-card,#fff);border:1px dashed #cbd5e1;border-radius:12px;}
.cal2-toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 16px;border-radius:12px;box-shadow:0 10px 30px rgba(15,23,42,.3);z-index:10000;font-weight:600;font-size:calc(13px * var(--app-fs,1));max-width:90vw;}
.cal2-day-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;}
.cal2-day-head h2{margin:0;font-size:calc(15px * var(--app-fs,1));font-weight:800;}
.cal2-badge{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;border-radius:999px;background:#e0f2fe;color:#075985;font-weight:800;font-size:calc(12px * var(--app-fs,1));padding:0 6px;margin-inline-start:6px;}
.cal2-tl td.drop{min-width:38px;text-align:center;}
.cal2-tl th.today,.cal2-tl td.today{background:#e0f2fe;}
.cal2-tl td.drop .cal2-chip{justify-content:center;padding:2px;}
.cal2-tl td.lab{white-space:nowrap;}
a.cal2-btn{text-decoration:none;display:inline-flex;align-items:center;gap:6px;}
.cal2-btn svg{flex:0 0 auto;}
.cal2-dropover{border-color:#0284c7 !important;background:#e0f2fe !important;}
.cal2-modal h3,.cal2-drawer h3{margin:0;font-size:calc(17px * var(--app-fs,1));font-weight:800;}
.cal2-cell:focus-visible,.cal2-chip:focus-visible,.cal2-btn:focus-visible,.cal2-tabs button:focus-visible,.cal2-type:focus-visible,.cal2-tl td:focus-visible{outline:3px solid #7dd3fc;outline-offset:2px;}
html[data-theme="dark"] .cal2 .cal2-tile{background:#111a2e;border-color:#243552;}
html[data-theme="dark"] .cal2 .cal2-tile.hot{background:#2a1218;border-color:#6b2a33;}
html[data-theme="dark"] .cal2 .cal2-dropover{background:#12305f !important;}
html[data-theme="dark"] .cal2 .cal2-mini li{border-color:#243552;}
html[data-theme="dark"] .cal2 .cal2-badge{background:#12305f;color:#bfdbfe;}
html[data-theme="dark"] .cal2 .cal2-toast{background:#e2e8f0;color:#0f172a;}
html[data-theme="dark"] .cal2 .cal2-empty{background:#111a2e;border-color:#243552;}
`;

export default CSS;
