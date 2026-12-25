// src/pages/calendar/calendarStyles.js
// Styles of the compliance calendar: an ultra-clean enterprise look. Slate surfaces,
// 1px hairlines, a very soft shadow, pastel event pills with a 3px side bar.
// The palette is fixed on purpose: the calendar stays light in every app theme.
// globals.css forces every font size inside #root with !important, so each size here
// uses a more specific selector with !important, scaled by --app-fs (the Aa menu).
const CSS = `
#root .cal2{
  --c-page:#F8FAFC;--c-surface:#FFFFFF;--c-line:#E2E8F0;--c-line-2:#F1F5F9;
  --c-ink:#0F172A;--c-ink-2:#64748B;--c-ink-3:#94A3B8;
  --c-brand:#2563EB;--c-brand-soft:#EFF6FF;
  --c-ok-bg:#ECFDF5;--c-ok-ink:#065F46;--c-ok-bar:#10B981;
  --c-sched-bg:#EFF6FF;--c-sched-ink:#1E40AF;--c-sched-bar:#3B82F6;
  --c-warn-bg:#FFFBEB;--c-warn-ink:#92400E;--c-warn-bar:#F59E0B;
  --c-bad-bg:#FEF2F2;--c-bad-ink:#991B1B;--c-bad-bar:#EF4444;
  --c-info-bg:#F1F5F9;--c-info-ink:#334155;--c-info-bar:#64748B;
  --c-plan-bg:#F5F3FF;--c-plan-ink:#5B21B6;--c-plan-bar:#8B5CF6;
  --c-teal-bg:#F0FDFA;--c-teal-ink:#115E59;--c-teal-bar:#14B8A6;
  --r-card:16px;--r-ctl:8px;--r-evt:6px;
  --sh-card:0 1px 3px rgba(0,0,0,0.04);
  box-sizing:border-box;min-height:100vh;padding:58px 24px 32px;
  background:var(--c-page);color:var(--c-ink);color-scheme:light;
  font-family:"IBM Plex Sans Arabic","Cairo","Inter","Segoe UI",Tahoma,sans-serif;
  font-size:calc(13px * var(--app-fs,1)) !important;line-height:1.5;
  -webkit-font-smoothing:antialiased;
}
#root .cal2 *{box-sizing:border-box;font-size:inherit !important;}
#root .cal2 button,#root .cal2 input,#root .cal2 select,#root .cal2 textarea{font-family:inherit;color:inherit;}
#root .cal2 :focus-visible{outline:2px solid var(--c-brand);outline-offset:2px;}

/* Header */
#root .cal2 .cal2-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:24px;}
#root .cal2 .cal2-head h1{margin:0;font-size:calc(22px * var(--app-fs,1)) !important;font-weight:600;letter-spacing:-0.02em;line-height:1.25;color:var(--c-ink);}
#root .cal2 .cal2-head p{margin:4px 0 0;font-size:calc(13px * var(--app-fs,1)) !important;color:var(--c-ink-2);}
#root .cal2 .cal2-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}

/* Buttons: 8px radius, hairline border, Slate-900 primary */
#root .cal2 .cal2-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 14px;border:1px solid var(--c-line);border-radius:var(--r-ctl);background:var(--c-surface);color:var(--c-ink);font-weight:500;cursor:pointer;text-decoration:none;white-space:nowrap;box-shadow:0 1px 2px rgba(15,23,42,0.03);transition:background .15s ease,border-color .15s ease,color .15s ease;}
#root .cal2 .cal2-btn:hover{background:#F8FAFC;border-color:#CBD5E1;}
#root .cal2 .cal2-btn:disabled{opacity:.5;cursor:default;}
#root .cal2 .cal2-btn svg{width:16px;height:16px;flex:0 0 auto;}
#root .cal2 .cal2-btn-primary{background:var(--c-brand);border-color:var(--c-brand);color:#FFFFFF;}
#root .cal2 .cal2-btn-primary:hover{background:#1D4ED8;border-color:#1D4ED8;}
#root .cal2 .cal2-btn-ghost{background:transparent;border-color:transparent;box-shadow:none;color:var(--c-ink-2);}
#root .cal2 .cal2-btn-ghost:hover{background:var(--c-line-2);border-color:transparent;color:var(--c-ink);}
#root .cal2 .cal2-btn-danger{color:#B91C1C;}
#root .cal2 .cal2-btn-danger:hover{background:var(--c-bad-bg);border-color:#FECACA;}
#root .cal2 .cal2-agenda .cal2-btn{min-height:40px;}

/* Segmented control: active item in the brand blue */
#root .cal2 .cal2-tabs{display:inline-flex;gap:2px;padding:3px;background:var(--c-line-2);border-radius:var(--r-ctl);}
#root .cal2 .cal2-tabs button{min-height:30px;padding:0 12px;border:0;border-radius:6px;background:transparent;color:var(--c-ink-2);font-weight:500;cursor:pointer;}
#root .cal2 .cal2-tabs button:hover{color:var(--c-ink);}
#root .cal2 .cal2-tabs button.on{background:var(--c-surface);color:var(--c-brand);font-weight:600;box-shadow:0 1px 2px rgba(15,23,42,0.08);}

/* KPI header: white cards, soft icon disc, big number, small change */
#root .cal2 .cal2-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-bottom:16px;}
#root .cal2 .cal2-kpi{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:14px;min-width:0;padding:24px;background:var(--c-surface);border:1px solid var(--c-line);border-radius:var(--r-card);box-shadow:var(--sh-card);}
#root .cal2 .cal2-kpi::before{content:"";position:absolute;inset:0 0 auto 0;height:4px;background:var(--t-bar,transparent);}
#root .cal2 .cal2-kpi-ok{--t-bar:var(--c-ok-bar);}
#root .cal2 .cal2-kpi-sched{--t-bar:var(--c-sched-bar);}
#root .cal2 .cal2-kpi-warn{--t-bar:var(--c-warn-bar);}
#root .cal2 .cal2-kpi-bad{--t-bar:var(--c-bad-bar);}
#root .cal2 .cal2-kpi-top{display:flex;align-items:center;gap:10px;min-width:0;}
#root .cal2 .cal2-kpi-ico{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:36px;height:36px;border-radius:999px;}
#root .cal2 .cal2-kpi-ico svg{width:18px;height:18px;}
#root .cal2 .cal2-kpi-ico.ok{background:var(--c-ok-bg);color:#059669;}
#root .cal2 .cal2-kpi-ico.sched{background:var(--c-sched-bg);color:#2563EB;}
#root .cal2 .cal2-kpi-ico.warn{background:var(--c-warn-bg);color:#B45309;}
#root .cal2 .cal2-kpi-ico.bad{background:var(--c-bad-bg);color:#DC2626;}
#root .cal2 .cal2-kpi-label{min-width:0;font-size:calc(13px * var(--app-fs,1)) !important;font-weight:500;color:var(--c-ink-2);}
#root .cal2 .cal2-kpi-value{margin:0;font-family:"Inter",system-ui,sans-serif;font-size:calc(28px * var(--app-fs,1)) !important;font-weight:600;line-height:1.1;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;color:var(--c-ink);}
#root .cal2 .cal2-kpi-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:calc(12px * var(--app-fs,1)) !important;color:var(--c-ink-2);}
#root .cal2 .cal2-kpi-sub{font-size:calc(12px * var(--app-fs,1)) !important;color:var(--c-ink-2);}
#root .cal2 .cal2-delta{display:inline-flex;align-items:center;gap:4px;font-family:"Inter",system-ui,sans-serif;font-size:calc(12px * var(--app-fs,1)) !important;font-weight:600;font-variant-numeric:tabular-nums;}
#root .cal2 .cal2-delta svg{width:14px;height:14px;}
#root .cal2 .cal2-delta.up{color:#047857;}
#root .cal2 .cal2-delta.down{color:#B91C1C;}
#root .cal2 .cal2-delta.flat{color:var(--c-ink-2);}

/* Panels: urgent list and planning suggestions */
#root .cal2 .cal2-two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin-bottom:16px;}
#root .cal2 .cal2-panel{min-width:0;padding:20px;background:var(--c-surface);border:1px solid var(--c-line);border-radius:var(--r-card);box-shadow:var(--sh-card);}
#root .cal2 .cal2-panel h2,#root .cal2 .cal2-day-head h2{margin:0 0 12px;font-size:calc(14px * var(--app-fs,1)) !important;font-weight:600;color:var(--c-ink);}
#root .cal2 .cal2-mini{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;}
#root .cal2 .cal2-mini li{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--c-line-2);}
#root .cal2 .cal2-mini li:first-child{padding-top:0;}
#root .cal2 .cal2-mini li:last-child{padding-bottom:0;border-bottom:0;}
#root .cal2 .cal2-mini .cal2-btn{flex:0 0 auto;min-height:32px;}
#root .cal2 .cal2-ttl2{flex:1;min-width:0;overflow-wrap:anywhere;font-size:calc(13px * var(--app-fs,1)) !important;color:var(--c-ink);}
#root .cal2 .cal2-ttl2 small{display:block;margin-top:2px;font-size:calc(12px * var(--app-fs,1)) !important;color:var(--c-ink-2);}
#root .cal2 .cal2-sug-row{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 0;border-top:1px solid var(--c-line-2);}
#root .cal2 .cal2-sug-row:first-of-type{padding-top:0;border-top:0;}

/* Toolbar, filters, kind chips */
#root .cal2 .cal2-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;}
#root .cal2 .cal2-nav{display:inline-flex;align-items:center;gap:8px;}
#root .cal2 .cal2-period{min-width:180px;text-align:center;font-family:"Inter",system-ui,sans-serif;font-size:calc(15px * var(--app-fs,1)) !important;font-weight:600;font-variant-numeric:tabular-nums;color:var(--c-ink);}
#root .cal2 .cal2-filters{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;}
#root .cal2 .cal2-filters select,#root .cal2 .cal2-form input,#root .cal2 .cal2-form select{min-height:36px;padding:0 10px;border:1px solid var(--c-line);border-radius:var(--r-ctl);background:var(--c-surface);color:var(--c-ink);font-size:calc(13px * var(--app-fs,1)) !important;}
#root .cal2 .cal2-form textarea{min-height:72px;padding:8px 10px;border:1px solid var(--c-line);border-radius:var(--r-ctl);background:var(--c-surface);color:var(--c-ink);font-size:calc(13px * var(--app-fs,1)) !important;}
#root .cal2 input:focus,#root .cal2 select:focus,#root .cal2 textarea:focus{outline:none;border-color:var(--c-brand);box-shadow:0 0 0 3px rgba(37,99,235,0.15);}
#root .cal2 .cal2-types{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:20px;}
#root .cal2 .cal2-type{min-height:28px;padding:0 12px;border:1px solid var(--c-line);border-radius:999px;background:var(--c-surface);color:var(--c-ink-2);font-size:calc(12px * var(--app-fs,1)) !important;font-weight:500;cursor:pointer;}
#root .cal2 .cal2-type:hover{color:var(--c-ink);border-color:#CBD5E1;}
#root .cal2 .cal2-type::before{content:"";display:inline-block;width:8px;height:8px;margin-inline-end:7px;border-radius:999px;background:var(--k-bar,#94A3B8);vertical-align:1px;}
#root .cal2 .cal2-type.on{background:var(--k-bg,var(--c-brand-soft));border-color:var(--k-line,#BFDBFE);color:var(--k-ink,#1D4ED8);font-weight:600;}
#root .cal2 .cal2-k-audit{--k-bar:var(--c-sched-bar);--k-bg:var(--c-sched-bg);--k-ink:var(--c-sched-ink);--k-line:#BFDBFE;}
#root .cal2 .cal2-k-reinspection{--k-bar:var(--c-bad-bar);--k-bg:var(--c-bad-bg);--k-ink:var(--c-bad-ink);--k-line:#FECACA;}
#root .cal2 .cal2-k-routine{--k-bar:var(--c-ok-bar);--k-bg:var(--c-ok-bg);--k-ink:var(--c-ok-ink);--k-line:#A7F3D0;}
#root .cal2 .cal2-k-ccp{--k-bar:var(--c-warn-bar);--k-bg:var(--c-warn-bg);--k-ink:var(--c-warn-ink);--k-line:#FDE68A;}
#root .cal2 .cal2-k-expiry{--k-bar:var(--c-teal-bar);--k-bg:var(--c-teal-bg);--k-ink:var(--c-teal-ink);--k-line:#99F6E4;}
#root .cal2 .cal2-k-appointment{--k-bar:var(--c-plan-bar);--k-bg:var(--c-plan-bg);--k-ink:var(--c-plan-ink);--k-line:#DDD6FE;}
#root .cal2 .cal2-k-municipal{--k-bar:var(--c-info-bar);--k-bg:var(--c-info-bg);--k-ink:var(--c-info-ink);--k-line:#CBD5E1;}

/* Layout: calendar area and day panel */
#root .cal2 .cal2-main{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:16px;align-items:start;}
#root .cal2 .cal2-main.solo{grid-template-columns:minmax(0,1fr);}
#root .cal2 .cal2-view{min-width:0;}
#root .cal2 .cal2-side{display:flex;flex-direction:column;gap:16px;min-width:0;}

/* Month and week grids: one hairline frame, 1px cell dividers */
#root .cal2 .cal2-month{min-width:0;overflow:hidden;background:var(--c-surface);border:1px solid var(--c-line);border-radius:var(--r-card);box-shadow:var(--sh-card);}
#root .cal2 .cal2-dow{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-bottom:1px solid var(--c-line);}
#root .cal2 .cal2-dow>div{padding:12px 8px;text-align:center;font-size:calc(12px * var(--app-fs,1)) !important;font-weight:500;color:var(--c-ink-2);}
#root .cal2 .cal2-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;background:var(--c-line-2);}
#root .cal2 .cal2-cell{position:relative;display:flex;flex-direction:column;gap:6px;min-width:0;min-height:112px;padding:14px;border:0;background:var(--c-surface);color:var(--c-ink);cursor:pointer;text-align:start;transition:background .15s ease;}
#root .cal2 .cal2-cell:hover{background:#FBFCFE;}
#root .cal2 .cal2-cell.out{background:#FAFBFC;}
#root .cal2 .cal2-cell.out .cal2-num{color:var(--c-ink-3);}
#root .cal2 .cal2-cell.today{background:rgba(248,250,252,0.6);}
#root .cal2 .cal2-cell.sel{box-shadow:inset 0 0 0 2px rgba(37,99,235,0.35);}
#root .cal2 .cal2-cell.cal2-dropover{background:var(--c-brand-soft) !important;box-shadow:inset 0 0 0 2px rgba(37,99,235,0.35) !important;}
#root .cal2 .cal2-num{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:999px;font-family:"Inter",system-ui,sans-serif;font-size:calc(13px * var(--app-fs,1)) !important;font-weight:500;font-variant-numeric:tabular-nums;color:var(--c-ink);}
#root .cal2 .cal2-cell.today .cal2-num{background:var(--c-brand);color:#FFFFFF;font-weight:600;}
#root .cal2 .cal2-dhead{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;}
#root .cal2 .cal2-dname{display:block;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--c-ink-3);font-family:"Inter",system-ui,sans-serif;font-size:calc(11px * var(--app-fs,1)) !important;font-weight:500;letter-spacing:.02em;}
#root .cal2 .cal2-cell.out .cal2-dname{opacity:.75;}
@media (max-width:560px){#root .cal2 .cal2-dname{display:none;}}
#root .cal2 .cal2-stack{display:flex;flex-direction:column;gap:4px;min-width:0;}
#root .cal2 .cal2-more{padding-inline-start:2px;font-size:calc(12px * var(--app-fs,1)) !important;font-weight:500;color:var(--c-ink-2);}
#root .cal2 .cal2-week .cal2-cell{min-height:280px;}

/* Event pills: pastel fill, 3px side bar (inline-start), 6px radius */
#root .cal2 .cal2-chip{display:flex;align-items:center;gap:6px;width:100%;min-width:0;min-height:24px;padding:3px 8px;border:0;border-inline-start:3px solid var(--c-ink-3);border-radius:var(--r-evt);background:var(--c-info-bg);color:var(--c-info-ink);cursor:pointer;text-align:start;font-size:calc(12px * var(--app-fs,1)) !important;line-height:1.35;font-variant-numeric:tabular-nums;}
#root .cal2 .cal2-chip:hover{filter:brightness(0.98);}
#root .cal2 .cal2-chip .cal2-ttl{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
#root .cal2 .cal2-chip .cal2-time{flex:0 0 auto;font-weight:600;}
#root .cal2 .cal2-chip[draggable="true"]{cursor:grab;}
#root .cal2 .cal2-chip.cal2-c-ok{background:var(--c-ok-bg);color:var(--c-ok-ink);border-inline-start-color:var(--c-ok-bar);}
#root .cal2 .cal2-chip.cal2-c-sched{background:var(--c-sched-bg);color:var(--c-sched-ink);border-inline-start-color:var(--c-sched-bar);}
#root .cal2 .cal2-chip.cal2-c-warn{background:var(--c-warn-bg);color:var(--c-warn-ink);border-inline-start-color:var(--c-warn-bar);}
#root .cal2 .cal2-chip.cal2-c-bad{background:var(--c-bad-bg);color:var(--c-bad-ink);border-inline-start-color:var(--c-bad-bar);}
#root .cal2 .cal2-chip.cal2-c-info{background:var(--c-info-bg);color:var(--c-info-ink);border-inline-start-color:var(--c-info-bar);}
#root .cal2 .cal2-chip.dashed{border:1px dashed #CBD5E1;border-inline-start:3px dashed currentColor;}
#root .cal2 .cal2-chip.flash{animation:cal2-flash 2.4s ease-in-out infinite;}
@keyframes cal2-flash{0%,100%{background:var(--c-bad-bg);}50%{background:#FEE2E2;}}

/* Agenda and day cards */
#root .cal2 .cal2-day-list{display:flex;flex-direction:column;gap:8px;}
#root .cal2 .cal2-day-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;}
#root .cal2 .cal2-card{display:flex;flex-direction:column;gap:6px;min-width:0;padding:12px 14px;border:0;border-inline-start:3px solid var(--c-ink-3);border-radius:var(--r-evt);background:var(--c-info-bg);color:var(--c-info-ink);}
#root .cal2 .cal2-card.ok{background:var(--c-ok-bg);color:var(--c-ok-ink);border-inline-start-color:var(--c-ok-bar);}
#root .cal2 .cal2-card.sched{background:var(--c-sched-bg);color:var(--c-sched-ink);border-inline-start-color:var(--c-sched-bar);}
#root .cal2 .cal2-card.warn{background:var(--c-warn-bg);color:var(--c-warn-ink);border-inline-start-color:var(--c-warn-bar);}
#root .cal2 .cal2-card.bad{background:var(--c-bad-bg);color:var(--c-bad-ink);border-inline-start-color:var(--c-bad-bar);}
#root .cal2 .cal2-card.info{background:var(--c-info-bg);color:var(--c-info-ink);border-inline-start-color:var(--c-info-bar);}
#root .cal2 .cal2-card-title{font-size:calc(14px * var(--app-fs,1)) !important;font-weight:600;}
#root .cal2 .cal2-card small{font-size:calc(12px * var(--app-fs,1)) !important;opacity:.8;}
#root .cal2 .cal2-agenda .cal2-card{padding:14px 16px;gap:8px;}
#root .cal2 .cal2-badge{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:20px;padding:0 7px;margin-inline-start:8px;border-radius:999px;background:var(--c-line-2);color:var(--c-ink-2);font-family:"Inter",system-ui,sans-serif;font-size:calc(12px * var(--app-fs,1)) !important;font-weight:600;font-variant-numeric:tabular-nums;}
#root .cal2 .cal2-pill{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:999px;background:var(--c-info-bg);color:var(--c-info-ink);font-size:calc(12px * var(--app-fs,1)) !important;font-weight:500;white-space:nowrap;}
#root .cal2 .cal2-pill.cal2-c-ok{background:var(--c-ok-bg);color:var(--c-ok-ink);}
#root .cal2 .cal2-pill.cal2-c-sched{background:var(--c-sched-bg);color:var(--c-sched-ink);}
#root .cal2 .cal2-pill.cal2-c-warn{background:var(--c-warn-bg);color:var(--c-warn-ink);}
#root .cal2 .cal2-pill.cal2-c-bad{background:var(--c-bad-bg);color:var(--c-bad-ink);}
#root .cal2 .cal2-pill.cal2-c-info{background:var(--c-info-bg);color:var(--c-info-ink);}

/* Day summary tiles */
#root .cal2 .cal2-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}
#root .cal2 .cal2-tile{display:flex;flex-direction:column;gap:2px;min-width:0;padding:12px 14px;background:var(--c-surface);border:1px solid var(--c-line);border-radius:12px;}
#root .cal2 .cal2-tile b{font-family:"Inter",system-ui,sans-serif;font-size:calc(20px * var(--app-fs,1)) !important;font-weight:600;letter-spacing:-0.01em;font-variant-numeric:tabular-nums;color:var(--c-ink);}
#root .cal2 .cal2-tile span{font-size:calc(12px * var(--app-fs,1)) !important;color:var(--c-ink-2);}
#root .cal2 .cal2-tile small{font-size:calc(11px * var(--app-fs,1)) !important;color:var(--c-ink-3);}
#root .cal2 .cal2-tile.hot{background:var(--c-bad-bg);border-color:#FECACA;}
#root .cal2 .cal2-tile.hot b{color:var(--c-bad-ink);}

/* Resource timeline */
#root .cal2 .cal2-tl{overflow:auto;background:var(--c-surface);border:1px solid var(--c-line);border-radius:var(--r-card);box-shadow:var(--sh-card);}
#root .cal2 .cal2-tl table{width:100%;min-width:760px;border-collapse:separate;border-spacing:0;}
#root .cal2 .cal2-tl th,#root .cal2 .cal2-tl td{padding:8px;vertical-align:top;border-bottom:1px solid var(--c-line-2);border-inline-end:1px solid var(--c-line-2);font-size:calc(12px * var(--app-fs,1)) !important;}
#root .cal2 .cal2-tl th{position:sticky;top:0;z-index:1;background:var(--c-surface);color:var(--c-ink-2);font-weight:500;text-align:start;}
#root .cal2 .cal2-tl td.lab{position:sticky;inset-inline-start:0;z-index:1;width:200px;background:var(--c-surface);color:var(--c-ink);font-weight:500;white-space:nowrap;}
#root .cal2 .cal2-tl tr.city td{background:#F8FAFC;color:var(--c-ink-2);font-size:calc(11px * var(--app-fs,1)) !important;font-weight:600;letter-spacing:.04em;text-transform:uppercase;}
#root .cal2 .cal2-tl td.drop{min-width:38px;text-align:center;}
#root .cal2 .cal2-tl td.drop.over{background:var(--c-brand-soft);}
#root .cal2 .cal2-tl th.today,#root .cal2 .cal2-tl td.today{background:rgba(248,250,252,0.6);}
#root .cal2 .cal2-tl th.today{color:var(--c-brand);font-weight:600;}
#root .cal2 .cal2-tl td.drop .cal2-chip{justify-content:center;min-height:22px;padding:2px;}

/* Drop feedback */
#root .cal2 .cal2-dropover{background:var(--c-brand-soft) !important;box-shadow:inset 0 0 0 2px rgba(37,99,235,0.35) !important;}

/* Slide-over drawer: blurred backdrop, hairline sections */
#root .cal2 .cal2-drawer-bg{position:fixed;inset:0;z-index:9998;background:rgba(15,23,42,0.2);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);animation:cal2-fade .18s ease-out;}
#root .cal2 .cal2-drawer{position:fixed;top:0;bottom:0;inset-inline-end:0;z-index:9999;width:min(440px,100%);display:flex;flex-direction:column;overflow:auto;background:var(--c-surface);border-inline-start:1px solid var(--c-line);box-shadow:0 0 32px rgba(15,23,42,0.08);}
#root .cal2[dir="ltr"] .cal2-drawer{animation:cal2-slide-ltr .22s ease-out;}
#root .cal2[dir="rtl"] .cal2-drawer{animation:cal2-slide-rtl .22s ease-out;}
#root .cal2 .cal2-drawer>*{flex:0 0 auto;margin:0;padding:16px 20px;border-bottom:1px solid var(--c-line-2);}
#root .cal2 .cal2-drawer>*:last-child{border-bottom:0;}
#root .cal2 .cal2-drawer h3{margin:0;font-size:calc(17px * var(--app-fs,1)) !important;font-weight:600;letter-spacing:-0.01em;color:var(--c-ink);}
#root .cal2 .cal2-drawer h4{margin:0 0 10px;font-size:calc(12px * var(--app-fs,1)) !important;font-weight:600;color:var(--c-ink-2);}
#root .cal2 .cal2-kv{display:grid;grid-template-columns:120px minmax(0,1fr);gap:8px 12px;font-size:calc(13px * var(--app-fs,1)) !important;}
#root .cal2 .cal2-kv b{font-weight:500;color:var(--c-ink-2);}
#root .cal2 .cal2-kv span{overflow-wrap:anywhere;color:var(--c-ink);}
#root .cal2 .cal2-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;}
#root .cal2 .cal2-list li{padding:10px 0;border-bottom:1px solid var(--c-line-2);font-size:calc(13px * var(--app-fs,1)) !important;}
#root .cal2 .cal2-list li:last-child{border-bottom:0;}
@keyframes cal2-fade{from{opacity:0;}to{opacity:1;}}
@keyframes cal2-slide-ltr{from{transform:translateX(100%);}to{transform:none;}}
@keyframes cal2-slide-rtl{from{transform:translateX(-100%);}to{transform:none;}}

/* Modal form */
#root .cal2 .cal2-modal-bg{position:fixed;inset:0;z-index:9998;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,0.2);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);animation:cal2-fade .18s ease-out;}
#root .cal2 .cal2-modal{width:min(520px,100%);max-height:92vh;overflow:auto;padding:24px;background:var(--c-surface);border:1px solid var(--c-line);border-radius:var(--r-card);box-shadow:0 20px 40px -16px rgba(15,23,42,0.22);}
#root .cal2 .cal2-modal h3{margin:0 0 16px;font-size:calc(17px * var(--app-fs,1)) !important;font-weight:600;color:var(--c-ink);}
#root .cal2 .cal2-form{display:grid;gap:14px;}
#root .cal2 .cal2-form label{display:grid;gap:6px;font-size:calc(13px * var(--app-fs,1)) !important;font-weight:500;color:var(--c-ink-2);}
#root .cal2 .cal2-form .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;}
@media (max-width:560px){#root .cal2 .cal2-form .two{grid-template-columns:minmax(0,1fr);}}

/* Messages */
#root .cal2 .cal2-err{padding:10px 12px;border:1px solid #FECACA;border-radius:var(--r-ctl);background:var(--c-bad-bg);color:var(--c-bad-ink);font-size:calc(13px * var(--app-fs,1)) !important;}
#root .cal2 .cal2-hint{margin:0;padding:10px 12px;border-radius:var(--r-ctl);background:var(--c-brand-soft);color:#1E3A8A;font-size:calc(12px * var(--app-fs,1)) !important;}
#root .cal2 .cal2-note{font-size:calc(12px * var(--app-fs,1)) !important;color:var(--c-ink-2);}
#root .cal2 .cal2-empty{margin:0;padding:24px;text-align:center;color:var(--c-ink-2);background:var(--c-surface);border:1px dashed var(--c-line);border-radius:var(--r-card);}
#root .cal2 .cal2-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10000;max-width:90vw;padding:10px 16px;background:var(--c-surface);color:var(--c-ink);border:1px solid var(--c-line);border-radius:var(--r-ctl);box-shadow:0 8px 24px rgba(15,23,42,0.12);font-size:calc(13px * var(--app-fs,1)) !important;font-weight:500;}

/* Legend */
#root .cal2 .cal2-legend{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-top:16px;font-size:calc(12px * var(--app-fs,1)) !important;color:var(--c-ink-2);}
#root .cal2 .cal2-legend span{display:inline-flex;align-items:center;gap:6px;}
#root .cal2 .cal2-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;background:var(--c-ink-3);}
#root .cal2 .cal2-legend i.cal2-c-ok{background:var(--c-ok-bar);}
#root .cal2 .cal2-legend i.cal2-c-sched{background:var(--c-sched-bar);}
#root .cal2 .cal2-legend i.cal2-c-warn{background:var(--c-warn-bar);}
#root .cal2 .cal2-legend i.cal2-c-bad{background:var(--c-bad-bar);}
#root .cal2 .cal2-legend i.cal2-c-info{background:var(--c-info-bar);}

/* Responsive */
@media (max-width:1100px){#root .cal2 .cal2-kpis{grid-template-columns:repeat(2,minmax(0,1fr));}}
@media (max-width:1000px){#root .cal2 .cal2-main{grid-template-columns:minmax(0,1fr);}#root .cal2 .cal2-two{grid-template-columns:minmax(0,1fr);}}
@media (max-width:560px){#root .cal2{padding:58px 12px 24px;}#root .cal2 .cal2-kpis{grid-template-columns:minmax(0,1fr);}#root .cal2 .cal2-period{min-width:0;}}
@media (prefers-reduced-motion:reduce){#root .cal2 *{animation:none !important;transition:none !important;}}
`;

export default CSS;
