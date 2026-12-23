/* eslint-disable testing-library/no-unnecessary-act -- plain React act(), no Testing Library here */
// The EXALTIS HSE hub: every tile opens without a crash, a form names what is missing
// and saves the right record type, and the KPI page works out LTIFR and TRIR from the
// newest monthly report of each month. The server is faked; nothing is sent.
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import HSEHub from "../hse/HSEHub";
import { HSE_TILES } from "../hse/hseRegistry";

global.IS_REACT_ACT_ENVIRONMENT = true;

// config/api.js reads import.meta, which Jest cannot parse.
jest.mock("../../../config/api", () => ({
  __esModule: true,
  default: "http://api.test",
  API_BASE: "http://api.test",
  IMAGE_API_BASE: "http://api.test",
}));

const HUB_TITLE = "Health, Safety & Environment";
const LEGAL_NAME = "EXALTIS CONFECTIONARY & CHOCOLATE TRADING L.L.C";
const YEAR = new Date().getFullYear();

let rows = [];
let sent = [];
let crash = null;

class Catch extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    this.props.onError(error);
  }
  render() {
    return this.state.error ? null : this.props.children;
  }
}

const reply = (body) => ({
  ok: true,
  status: 200,
  json: async () => body,
  text: async () => JSON.stringify(body),
});

beforeEach(() => {
  rows = [];
  sent = [];
  crash = null;
  // A small fake server: GET returns the saved rows; POST and PUT are recorded.
  global.fetch = async (url, init = {}) => {
    const method = init.method || "GET";
    if (method === "GET") return reply(rows);
    const body = JSON.parse(init.body);
    sent.push({ url: String(url), method, body });
    if (method === "POST") {
      rows = [...rows, { id: String(rows.length + 1), created_at: body.payload.createdAt, payload: body.payload }];
    }
    return reply({ ok: true });
  };
  window.scrollTo = () => {};
  localStorage.clear();
  localStorage.setItem(
    "currentUser",
    JSON.stringify({
      username: "smoke",
      displayName: "Smoke Test",
      isAdmin: true,
      companyId: 4,
      companyIndustry: "sweets",
      companyModule: "exaltis",
      companyName: "EXALTIS",
    })
  );
});

function mount() {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => {
    root.render(
      <MemoryRouter>
        <Catch
          onError={(e) => {
            crash = e;
          }}
        >
          <HSEHub />
        </Catch>
      </MemoryRouter>
    );
  });
  return {
    el,
    unmount: () => {
      act(() => {
        root.unmount();
      });
      el.remove();
    },
  };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const pause = (ms) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

async function waitFor(check, what) {
  for (let i = 0; i < 1500; i++) {
    if (check()) return;
    await pause(10);
  }
  throw new Error(`timed out waiting for ${what}`);
}

const buttons = (el) => Array.from(el.querySelectorAll("button"));
const buttonWith = (el, text) => buttons(el).find((b) => b.textContent.includes(text));
const backButton = (el) => buttons(el).find((b) => b.textContent.trim() === "Back");
const saveButton = (el) => buttons(el).find((b) => b.textContent.trim() === "Save");
const field = (el, label) => el.querySelector(`[aria-label="${label}"]`);
const hubShown = (el) => el.textContent.includes(HUB_TITLE);
const loading = (el) => el.textContent.includes("Loading…");

function setValue(el, value) {
  const proto =
    el.tagName === "TEXTAREA"
      ? HTMLTextAreaElement.prototype
      : el.tagName === "SELECT"
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
  act(() => {
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function click(button) {
  await act(async () => {
    button.click();
    await tick();
    await tick();
  });
}

async function openTile(el, title) {
  act(() => {
    buttonWith(el, title).click();
  });
  await waitFor(() => Boolean(backButton(el)) && !loading(el), `the ${title} page`);
  await pause(20);
  expect(crash).toBeNull();
}

async function backToHub(el) {
  act(() => {
    backButton(el).click();
  });
  await waitFor(() => hubShown(el), "the HSE hub");
}

const entry = (id, createdAt, header) => ({ id, created_at: createdAt, payload: { createdAt, header } });

test("every tile opens its page without a crash, and Back returns to the hub", async () => {
  const view = mount();
  await waitFor(() => hubShown(view.el), "the HSE hub");
  for (const tile of HSE_TILES) {
    await openTile(view.el, tile.title.en);
    await backToHub(view.el);
  }
  expect(crash).toBeNull();
  view.unmount();
}, 120000);

test("the KPI page works out LTIFR and TRIR from the newest report of each month", async () => {
  rows = [
    entry("1", `${YEAR}-04-01T08:00:00.000Z`, { date: `${YEAR}-03-31`, manhours: 200000, lti: 9, recordable: 9 }),
    entry("2", `${YEAR}-04-02T08:00:00.000Z`, { date: `${YEAR}-03-31`, manhours: 200000, lti: 2, recordable: 3 }),
    entry("3", `${YEAR}-05-01T08:00:00.000Z`, { date: `${YEAR}-04-30`, manhours: 100000, lti: 0, recordable: 1 }),
  ];
  const view = mount();
  await waitFor(() => hubShown(view.el), "the HSE hub");
  await openTile(view.el, "KPI Dashboard");
  await waitFor(() => view.el.textContent.includes("6.67"), "the LTIFR total");
  expect(view.el.textContent).toContain("2.67");
  expect(view.el.textContent).toContain("10.00"); // March, from the newest report
  expect(view.el.textContent).not.toContain("45.00"); // the older March report is not counted
  expect(crash).toBeNull();
  view.unmount();
});

test("an incident is saved as a new record of its own type", async () => {
  const view = mount();
  await waitFor(() => hubShown(view.el), "the HSE hub");
  await openTile(view.el, "Incident Report");
  setValue(field(view.el, "Location"), "Warehouse");
  setValue(field(view.el, "Type"), "Injury");
  setValue(field(view.el, "What happened"), "Cut on tray edge");
  setValue(field(view.el, "Reported by"), "Ali");
  await click(saveButton(view.el));
  await waitFor(() => view.el.textContent.includes("Saved."), "the saved notice");
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ url: "http://api.test/api/reports", method: "POST" });
  expect(sent[0].body).toMatchObject({ reporter: "sweets", type: "sweets_hse_incident" });
  expect(sent[0].body.payload.header).toMatchObject({
    location: "Warehouse",
    type: "Injury",
    description: "Cut on tray edge",
    reportedBy: "Ali",
  });
  view.unmount();
});

test("a missing required field is named, and nothing is sent", async () => {
  const view = mount();
  await waitFor(() => hubShown(view.el), "the HSE hub");
  await openTile(view.el, "Incident Report");
  await click(saveButton(view.el));
  expect(view.el.textContent).toContain("Location is required");
  expect(sent).toHaveLength(0);
  view.unmount();
});

test("a checklist needs every item answered before it is saved", async () => {
  const view = mount();
  await waitFor(() => hubShown(view.el), "the HSE hub");
  await openTile(view.el, "Worker Welfare");
  setValue(field(view.el, "Inspected by"), "Ali");
  await click(saveButton(view.el));
  expect(view.el.textContent).toContain("Answer every item (10 left)");
  const yesButtons = buttons(view.el).filter((b) => b.textContent.trim() === "Yes");
  expect(yesButtons).toHaveLength(10);
  for (const b of yesButtons) await click(b);
  await click(saveButton(view.el));
  await waitFor(() => view.el.textContent.includes("Saved."), "the saved notice");
  expect(sent[0].body.payload.items.bins).toEqual({ answer: "yes", remark: "" });
  view.unmount();
});

test("the company profile opens with the legal name already filled in", async () => {
  const view = mount();
  await waitFor(() => hubShown(view.el), "the HSE hub");
  await openTile(view.el, "Company Profile");
  expect(field(view.el, "Legal name").value).toBe(LEGAL_NAME);
  view.unmount();
});
