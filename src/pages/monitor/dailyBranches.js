// src/pages/monitor/dailyBranches.js
// The branch list of the Daily Reports hub (/monitor). Shared so the TODAY ·
// Dubai card on the home page can count the branches this account may open.

import { branchAllowed, hasSection } from "../../utils/perms";

/* Branches with a real entry page behind them. POS 7/14/16/17/18/21/25/31/34/
   35/36/37/38/41/42/43/44/45 were listed here too, but /monitor/<slug> has no
   route for any of them — every one of those tiles landed on the "هذه صفحة
   مؤقتة" placeholder. POS 24 and POS 26 are gone because the branches closed
   — their routes and past reports are still reachable by URL. POS 6 is kept on
   purpose: the branch goes live later, and adding its route is all it needs.

   `forms` = the main forms of that hub, shown as a preview on the card (the
   hub itself is the full list). */
const BUTCHERY_ABOUT = "Butchery shop — staff hygiene, cold storage, deliveries and product traceability.";
const BUTCHERY_FORMS = ["Personal Hygiene", "Temperature", "Receiving Log", "Traceability", "Daily Cleaning", "Pest Control"];
export const branches = [
  { id: "QCS",        label: "QCS",              type: "qcs",
    about: "Central quality control — incoming shipments, cold rooms and non-conformances.",
    forms: ["Raw Material Receipt", "Coolers Temperatures", "Personal Hygiene", "NCR / CAPA", "Stock Rotation"] },
  { id: "PRODUCTION", label: "Production",       type: "prod",
    about: "Production floor — hygiene, defrosting, cutting and sanitation.",
    forms: ["Personal Hygiene", "Cleaning", "Defrosting", "Cutting", "Traceability", "Sanitizer"] },
  { id: "POS 6",      label: "POS 6",            type: "pos",
    about: BUTCHERY_ABOUT,
    forms: ["Personal Hygiene", "Cleaning", "Equipment", "Receiving Log", "Coolers"] },
  { id: "POS 10",     label: "POS 10",           type: "pos", about: BUTCHERY_ABOUT, forms: BUTCHERY_FORMS },
  { id: "POS 11",     label: "POS 11",           type: "pos", about: BUTCHERY_ABOUT, forms: BUTCHERY_FORMS },
  { id: "POS 15",     label: "POS 15",           type: "pos", about: BUTCHERY_ABOUT, forms: BUTCHERY_FORMS },
  { id: "POS 19",     label: "Al Warqa Kitchen", type: "kitchen",
    about: "Central kitchen — cooking, cooling, hot holding and HACCP critical points.",
    forms: ["Receiving Log", "Cooking Temp", "Cooling", "Hot Holding", "Personal Hygiene", "Oil Quality"] },
  { id: "FTR 1",      label: "FTR 1",            type: "ftr",
    about: "Food truck — Mushrif Park.",
    forms: ["Personal Hygiene", "Temperature", "Oil Calibration", "Receiving Log", "Cooking Temp"] },
  { id: "FTR 2",      label: "FTR 2",            type: "ftr",
    about: "Food truck — Mamzar Park.",
    forms: ["Personal Hygiene", "Temperature", "Oil Calibration", "Receiving Log", "Cooking Temp"] },
];

/* Branches this account may enter (daily) or view (admin) — same rule as /monitor. */
export function visibleDailyBranches() {
  const canEnter = (id) => hasSection("daily") && branchAllowed("daily", id);
  const canView = (id) => hasSection("admin") && branchAllowed("admin", id);
  return branches.filter((b) => canEnter(b.id) || canView(b.id));
}
