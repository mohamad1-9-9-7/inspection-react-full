/* eslint-disable testing-library/no-unnecessary-act -- plain React act(), no Testing Library here */
// The Inspection card: each of its four tiles opens its page, and Back returns
// to the tiles. The pages are not inspected here; only that they open and do not crash.
import React, { Suspense, act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import InspectionHub from "../inspection/InspectionHub";

global.IS_REACT_ACT_ENVIRONMENT = true;

// config/api.js reads import.meta, which Jest cannot parse.
jest.mock("../../../config/api", () => ({
  __esModule: true,
  default: "http://api.test",
  API_BASE: "http://api.test",
  IMAGE_API_BASE: "http://api.test",
}));

const TILES = ["New Audit", "View Audits", "New Inspection Report", "View Inspection Reports"];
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

beforeEach(() => {
  crash = null;
  // An empty but well-formed server: every list is empty.
  const body = { ok: true, data: [], rows: [], items: [], reports: [] };
  global.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: async () => body,
    text: async () => JSON.stringify(body),
    blob: async () => new Blob([]),
    clone() {
      return this;
    },
  });
  window.scrollTo = () => {};
  window.alert = () => {};
  window.matchMedia =
    window.matchMedia ||
    (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
  global.ResizeObserver = global.ResizeObserver || class { observe() {} unobserve() {} disconnect() {} };
  global.IntersectionObserver = global.IntersectionObserver || class { observe() {} unobserve() {} disconnect() {} };
  window.URL.createObjectURL = window.URL.createObjectURL || (() => "blob:x");
  localStorage.setItem(
    "currentUser",
    JSON.stringify({
      username: "smoke",
      displayName: "Smoke Test",
      isAdmin: true,
      isSuperAdmin: false,
      permissions: ["*"],
      crudPerms: {},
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
          <Suspense fallback={null}>
            <InspectionHub />
          </Suspense>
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

const pause = (ms) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });

async function waitFor(check, what) {
  for (let i = 0; i < 100; i++) {
    if (check()) return;
    await pause(10);
  }
  throw new Error(`timed out waiting for ${what}`);
}

const buttonWith = (el, text) => Array.from(el.querySelectorAll("button")).find((b) => b.textContent.includes(text));
const backButton = (el) => Array.from(el.querySelectorAll("button")).find((b) => b.textContent.trim() === "Back");
const allTilesShown = (el) => TILES.every((t) => el.textContent.includes(t));

test("each tile of the Inspection card opens its page, and Back returns to the tiles", async () => {
  const view = mount();
  await waitFor(() => allTilesShown(view.el), "the four tiles");

  for (const label of TILES) {
    act(() => {
      buttonWith(view.el, label).click();
    });
    await pause(150);
    expect(crash).toBeNull();
    expect(backButton(view.el)).toBeDefined();
    act(() => {
      backButton(view.el).click();
    });
    expect(allTilesShown(view.el)).toBe(true);
  }
  view.unmount();
});
