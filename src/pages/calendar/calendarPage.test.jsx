// src/pages/calendar/calendarPage.test.jsx
// Client-side behaviour of the calendar screen with a loaded model: the view tabs, the
// drawer and the new-visit form. The data comes from a mocked hook, so nothing goes to
// the network. Dates are built from today, so the tests hold in any month.
/* eslint-disable testing-library/no-node-access, testing-library/no-container, testing-library/no-unnecessary-act */
// No Testing Library here: DOM clicks go through act() because React state changes must be flushed.
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import CalendarPage from "./CalendarPage";
import useCompliance from "./useCompliance";
import { buildEvents, kpisFor, urgentList } from "./engine/events";
import { addDays, ymd } from "./engine/dates";
import { buildCalendarIndex } from "./calendarData";
import { TXT } from "./calendarI18n";

jest.mock("../../config/api", () => ({ API_BASE: "http://localhost:0" }));
jest.mock("./calendarApi", () => ({
  loadCalendarRecords: jest.fn(),
  loadComplianceRecords: jest.fn(),
  loadAppointmentRows: jest.fn(),
  createAppointment: jest.fn(),
  updateAppointment: jest.fn(),
  deleteAppointment: jest.fn(),
}));
jest.mock("./useCompliance", () => ({ __esModule: true, default: jest.fn() }));

const t = TXT.en;
const TODAY = ymd(new Date());
const audits = [
  {
    id: 1,
    date: addDays(TODAY, -24),
    branch: "POS 15",
    auditBy: "Ali",
    reportNo: "IA-1",
    rows: [{ risk: "High", status: "", item: "Probe label missing" }],
  },
];
const appointments = [
  {
    id: 5,
    date: addDays(TODAY, 1),
    time: "09:00",
    title: "Site visit",
    branch: "POS 6",
    inspector: "Sara",
    done: false,
    notes: "",
    raw: { date: addDays(TODAY, 1), time: "09:00", title: "Site visit", branch: "POS 6", inspector: "Sara", done: false, remindMinutes: 30 },
  },
];
const expiry = [{ kind: "ohc", subject: "ohc|A", title: "OHC · A", branch: "QCS", date: addDays(TODAY, 16) }];
const events = buildEvents({ audits, ccp: [], expiry, appointments, municipal: [], today: TODAY });
const model = {
  audits,
  ccp: [],
  events,
  index: buildCalendarIndex({ audits: [], visits: [], trainings: [], ncrs: [], emails: [], appointments: [] }),
  workload: [],
  clusters: [],
  urgent: urgentList(events),
  live: kpisFor(events, { today: TODAY }),
};

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  useCompliance.mockReturnValue({ loading: false, error: "", model, reload: () => {}, today: TODAY });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function renderPage() {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <CalendarPage />
      </MemoryRouter>
    );
  });
}

const buttonWith = (text) => [...container.querySelectorAll("button")].find((b) => b.textContent.trim() === text);

describe("calendar screen with data", () => {
  test("the month view draws six weeks, four KPI cards and the overdue re-inspection", async () => {
    await renderPage();
    expect(container.querySelectorAll(".cal2-cell")).toHaveLength(42);
    expect(container.querySelectorAll(".cal2-kpi")).toHaveLength(4);
    expect(container.querySelector(".cal2-urgent").textContent).toContain("Re-inspection");
  });

  test("a planned visit opens its drawer, which offers the start button", async () => {
    await renderPage();
    const chip = [...container.querySelectorAll(".cal2-chip")].find((c) => c.title.includes(t.statusLabel.scheduled));
    expect(chip).toBeDefined();
    await act(async () => chip.click());
    expect(container.querySelector(".cal2-drawer")).not.toBeNull();
    expect(container.querySelector(".cal2-drawer").textContent).toContain(t.drawer.start);
  });

  test("the timeline has city rows and one column per day of the month", async () => {
    await renderPage();
    await act(async () => buttonWith(t.views.timeline).click());
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    expect(container.querySelectorAll(".cal2-tl thead th")).toHaveLength(daysInMonth + 1);
    expect(container.querySelector("tr.city")).not.toBeNull();
  });

  test("the agenda lists the planned visit", async () => {
    await renderPage();
    await act(async () => buttonWith(t.views.agenda).click());
    expect(container.textContent).toContain("Site visit");
  });

  test("New visit opens the form on the selected day", async () => {
    await renderPage();
    await act(async () => buttonWith(t.newVisit).click());
    const form = container.querySelector(".cal2-modal");
    expect(form).not.toBeNull();
    expect(form.querySelector('input[type="date"]').value).toBe(TODAY);
  });
});
