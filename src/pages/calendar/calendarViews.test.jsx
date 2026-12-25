// src/pages/calendar/calendarViews.test.jsx
// Render smoke tests: every view and panel renders from real engine output without
// throwing. (No browser here; behaviour that needs clicks is covered by the rules tests.)
import React from "react";


import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import CalendarPage from "./CalendarPage";
import MonthGrid from "./views/MonthGrid";
import DayList from "./views/DayList";
import ResourceTimeline from "./views/ResourceTimeline";
import DayPanel from "./DayPanel";
import EventDrawer from "./EventDrawer";
import VisitForm from "./VisitForm";
import { buildEvents } from "./engine/events";
import { buildCalendarIndex } from "./calendarData";
import { rangeFor, weekdayLabels } from "./calendarRange";
import { TXT } from "./calendarI18n";
import { INSPECTION_BRANCHES } from "../inspection/inspectionBranches";

// The API layer reads import.meta, which Jest 27 cannot parse. The page only needs its shape here.
jest.mock("../../config/api", () => ({ API_BASE: "http://localhost:0" }));
jest.mock("./calendarApi", () => ({
  loadCalendarRecords: jest.fn(() => new Promise(() => {})),
  loadComplianceRecords: jest.fn(() => new Promise(() => {})),
  loadAppointmentRows: jest.fn(() => new Promise(() => {})),
  createAppointment: jest.fn(),
  updateAppointment: jest.fn(),
  deleteAppointment: jest.fn(),
}));

const TODAY = "2026-12-25";
const t = TXT.en;
const h = {
  kindText: (k) => t.kindLabel[k] || k,
  statusText: (s) => t.statusLabel[s] || s,
  branchText: (c) => c || "",
};

const audits = [
  {
    id: 1,
    date: "2026-12-01",
    branch: "POS 15",
    auditBy: "Ali",
    reportNo: "IA-1",
    rows: [{ risk: "High", status: "", item: "Probe label missing" }],
  },
];
const appointments = [
  {
    id: 5,
    date: "2026-12-26",
    time: "09:00",
    title: "Visit",
    branch: "POS 6",
    inspector: "Sara",
    done: false,
    notes: "",
    raw: { date: "2026-12-26", time: "09:00", title: "Visit", branch: "POS 6", inspector: "Sara", done: false, remindMinutes: 30 },
  },
];
const expiry = [{ kind: "ohc", subject: "ohc|A", title: "OHC · A", branch: "QCS", date: "2027-01-10" }];
const municipal = [{ id: 9, date: "2026-12-08", branch: "POS 15", municipality: "Dubai Municipality", isDubai: true }];
const events = buildEvents({ audits, ccp: [], expiry, appointments, municipal, today: TODAY });
const byDay = new Map();
for (const e of events) {
  if (!byDay.has(e.date)) byDay.set(e.date, []);
  byDay.get(e.date).push(e);
}
const tipOf = (ev) => ev.title;
const noop = () => {};

describe("calendar screen renders", () => {
  test("the page renders its loading state before data arrives", () => {
    const view = renderToStaticMarkup(
      <MemoryRouter>
        <CalendarPage />
      </MemoryRouter>
    );
    expect(view).toContain(t.title);
    expect(view).toContain(t.loading);
  });

  test("the month grid shows the events on their days", () => {
    const view = renderToStaticMarkup(
      <MonthGrid
        days={rangeFor("month", TODAY)}
        anchor={TODAY}
        byDay={byDay}
        selected={TODAY}
        today={TODAY}
        weekdays={weekdayLabels("en")}
        dense={false}
        t={t}
        tipOf={tipOf}
        onSelect={noop}
        onOpen={noop}
        onDragStart={noop}
        onDrop={noop}
      />
    );
    expect(view).toContain("cal2-chip");
    expect(view).toContain("Visit");
  });

  test("the agenda lists only days with something on them, with a start button for planned visits", () => {
    const view = renderToStaticMarkup(
      <DayList
        days={rangeFor("agenda", "2026-12-25")}
        byDay={byDay}
        today={TODAY}
        t={t}
        h={h}
        dayTitle={(d) => d}
        skipEmpty
        onOpen={noop}
        onDone={noop}
        onStart={noop}
      />
    );
    expect(view).toContain(t.drawer.start);
    expect(view).toContain("2026-12-26");
  });

  test("the timeline has a city group row and one row per branch", () => {
    const rows = [{ key: "g:Dubai", label: "Dubai", group: true }, ...INSPECTION_BRANCHES.slice(0, 2).map((b) => ({ key: b.code, label: b.code }))];
    const byCell = new Map([[`POS 6|2026-12-26`, [byDay.get("2026-12-26")[0]]]]);
    const view = renderToStaticMarkup(
      <ResourceTimeline
        days={rangeFor("timeline", TODAY)}
        rows={rows}
        byCell={byCell}
        today={TODAY}
        t={t}
        corner={t.byBranch}
        tipOf={tipOf}
        onOpen={noop}
        onDragStart={noop}
        onDrop={noop}
      />
    );
    expect(view).toContain("Dubai");
    expect(view).toContain("cal2-tl");
  });

  test("the day panel shows the summary tiles and the e-mail section", () => {
    const index = buildCalendarIndex({
      audits: [],
      visits: [],
      trainings: [],
      ncrs: [],
      appointments: [],
      emails: [
        { id: 1, sent_at: "2026-12-25T08:00:00Z", report_type: "destruction_record", subject: "Disposal", sent_by: "Ali", recipient_count: 2 },
      ],
    });
    const view = renderToStaticMarkup(
      <DayPanel day="2026-12-25" events={[]} index={index} t={t} h={h} lang="en" onOpen={noop} onNew={noop} />
    );
    expect(view).toContain(t.emailsSection);
    expect(view).toContain(t.tiles.disposal);
    expect(view).toContain("Disposal");
  });

  test("the drawer for an inspection shows its history and open points", () => {
    const audit = events.find((e) => e.kind === "audit");
    const view = renderToStaticMarkup(
      <EventDrawer
        ev={audit}
        audits={[{ id: 1, date: "2026-12-01", branch: "POS 15", auditBy: "Ali", reportNo: "IA-1", rows: audits[0].rows }]}
        ccp={[]}
        today={TODAY}
        t={t}
        h={h}
        lang="en"
        onClose={noop}
        onStart={noop}
        onMail={noop}
        onWhatsapp={noop}
        onIcs={noop}
        onConfirm={noop}
        onEdit={noop}
        onDone={noop}
        onDelete={noop}
      />
    );
    expect(view).toContain(t.drawer.lastVisits);
    expect(view).toContain("Probe label missing");
  });

  test("the visit form opens with the checklist hint for the branch", () => {
    const view = renderToStaticMarkup(
      <VisitForm
        mode="new"
        initial={{ title: "", branch: "POS 15", inspector: "", date: TODAY, time: "", remindMinutes: 30, visitType: "periodic", notes: "", source: "manual", basedOn: "", reason: "" }}
        branches={INSPECTION_BRANCHES}
        inspectors={["Ali"]}
        t={t}
        lang="en"
        branchText={(c) => c}
        busy={false}
        error=""
        onSave={noop}
        onClose={noop}
      />
    );
    expect(view).toContain(t.form.save);
    expect(view).toContain(t.checklistInspection);
  });
});
