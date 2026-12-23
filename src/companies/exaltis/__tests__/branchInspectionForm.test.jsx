/* eslint-disable testing-library/no-unnecessary-act -- plain React act(), no Testing Library here */
// The branch inspection form: what it sends to the server and what it does with
// photos. The server and the image host are faked here; neither is called.
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { setPageLang } from "../../../utils/pageLang";
import BranchInspectionForm from "../inspection/BranchInspectionForm";
import { makeFinding, makeFooter } from "../inspection/branchInspectionModel";

global.IS_REACT_ACT_ENVIRONMENT = true;

// config/api.js reads import.meta, which Jest cannot parse.
jest.mock("../../../config/api", () => ({
  __esModule: true,
  default: "http://api.test",
  API_BASE: "http://api.test",
  IMAGE_API_BASE: "http://api.test",
}));

// Uploads return a predictable URL; deletions are recorded, not sent.
const mockDeleted = [];
jest.mock("../../../utils/imageUpload", () => ({
  __esModule: true,
  uploadImage: async (file) => `https://res.cloudinary.com/demo/image/upload/v1/${file.name}`,
  deleteImage: async (url) => {
    mockDeleted.push(url);
  },
  thumbUrl: (url) => url,
}));

const uploaded = (name) => `https://res.cloudinary.com/demo/image/upload/v1/${name}`;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let calls = [];
let serverOk = true;

beforeEach(() => {
  calls = [];
  serverOk = true;
  mockDeleted.length = 0;
  global.fetch = async (url, opts = {}) => {
    calls.push({ url: String(url), method: opts.method || "GET", body: opts.body ? JSON.parse(opts.body) : null });
    return {
      ok: serverOk,
      status: serverOk ? 200 : 500,
      json: async () => ({ id: 99 }),
      text: async () => "",
    };
  };
  localStorage.clear();
  localStorage.setItem("currentUser", JSON.stringify({ displayName: "Smoke Test", username: "smoke" }));
  setPageLang("en");
});

function mount(ui) {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  act(() => {
    root.render(ui);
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

async function settle() {
  await act(async () => {
    await flush();
    await flush();
  });
}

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

function buttonNamed(el, text) {
  const button = Array.from(el.querySelectorAll("button")).find((b) => b.textContent.trim() === text);
  if (!button) throw new Error(`no button "${text}"`);
  return button;
}

async function click(button) {
  await act(async () => {
    button.click();
    await flush();
    await flush();
  });
}

async function attachPhoto(fileInput, name) {
  const file = new File(["image"], name, { type: "image/jpeg" });
  Object.defineProperty(fileInput, "files", { value: [file], configurable: true });
  await act(async () => {
    fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    await flush();
    await flush();
  });
}

test("a new report is posted with its finding, its photo and the signed-in name", async () => {
  const onSaved = jest.fn();
  const view = mount(<BranchInspectionForm onSaved={onSaved} />);
  await settle();

  // Row 1 comes first: its finding box is the first textarea, its before photo the first file input.
  setValue(view.el.querySelectorAll("textarea")[0], "Dust on shelf");
  await attachPhoto(view.el.querySelectorAll('input[type="file"]')[0], "before.jpg");
  await click(buttonNamed(view.el, "Save report"));

  expect(calls).toHaveLength(1);
  expect(calls[0].method).toBe("POST");
  expect(calls[0].url).toBe("http://api.test/api/reports");
  expect(calls[0].body).toMatchObject({ reporter: "sweets", type: "sweets_branch_inspection" });
  const { payload } = calls[0].body;
  expect(payload.header).toMatchObject({ branch: "Main Branch", auditedBy: "Smoke Test" });
  expect(payload.table).toHaveLength(1);
  expect(payload.table[0]).toMatchObject({
    finding: "Dust on shelf",
    beforeImgs: [uploaded("before.jpg")],
  });
  expect(payload.kpis.total).toBe(1);
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ kpis: expect.objectContaining({ total: 1 }) }));
  expect(localStorage.getItem("sweets_branch_inspection_draft_v1")).toBeNull();
  view.unmount();
});

test("editing sends a PUT by id; a removed saved photo is deleted only after the save", async () => {
  const saved = {
    id: "42",
    header: { date: "2026-12-20", reportNo: "R-1", branch: "Main Branch", auditedBy: "Ali", branchSupervisor: "" },
    findings: [
      makeFinding({
        finding: "Dust",
        beforeImgs: [uploaded("a.jpg"), uploaded("b.jpg")],
        risk: "High",
        status: "Open",
      }),
    ],
    footer: makeFooter({ reviewedBy: "Sara" }),
    createdAt: "2026-12-20T09:00:00.000Z",
  };
  const onSaved = jest.fn();
  const view = mount(<BranchInspectionForm report={saved} onSaved={onSaved} onCancel={() => {}} />);
  await settle();

  const removeButtons = Array.from(view.el.querySelectorAll('button[title="Remove photo"]'));
  expect(removeButtons).toHaveLength(2);
  await click(removeButtons[1]);
  expect(mockDeleted).toEqual([]); // still used by the saved report until the save succeeds

  await click(buttonNamed(view.el, "Save changes"));
  expect(calls).toHaveLength(1);
  expect(calls[0].method).toBe("PUT");
  expect(calls[0].url).toBe("http://api.test/api/reports/42");
  expect(calls[0].body.payload.table[0].beforeImgs).toEqual([uploaded("a.jpg")]);
  expect(calls[0].body.payload.createdAt).toBe("2026-12-20T09:00:00.000Z");
  expect(mockDeleted).toEqual([uploaded("b.jpg")]);
  expect(onSaved).toHaveBeenCalledTimes(1);
  view.unmount();
});

test("a photo added and removed before saving is deleted at once", async () => {
  const view = mount(<BranchInspectionForm onSaved={jest.fn()} />);
  await settle();
  await attachPhoto(view.el.querySelectorAll('input[type="file"]')[0], "tmp.jpg");
  await click(view.el.querySelector('button[title="Remove photo"]'));
  expect(mockDeleted).toEqual([uploaded("tmp.jpg")]);
  expect(calls).toHaveLength(0);
  view.unmount();
});

test("nothing is sent while no finding is filled in, and the reason is shown", async () => {
  const onSaved = jest.fn();
  const view = mount(<BranchInspectionForm onSaved={onSaved} />);
  await settle();
  await click(buttonNamed(view.el, "Save report"));
  expect(calls).toHaveLength(0);
  expect(onSaved).not.toHaveBeenCalled();
  expect(view.el.textContent).toContain("Add at least one finding before saving.");
  view.unmount();
});

test("a failed save keeps what was typed and does not report success", async () => {
  serverOk = false;
  const onSaved = jest.fn();
  const view = mount(<BranchInspectionForm onSaved={onSaved} />);
  await settle();
  const finding = view.el.querySelectorAll("textarea")[0];
  setValue(finding, "Cracked tile");
  await click(buttonNamed(view.el, "Save report"));
  expect(calls).toHaveLength(1);
  expect(onSaved).not.toHaveBeenCalled();
  expect(finding.value).toBe("Cracked tile");
  expect(view.el.textContent).toContain("Not saved (HTTP 500)");
  view.unmount();
});

test("a new report is kept as a draft in this browser and restored", async () => {
  const first = mount(<BranchInspectionForm onSaved={jest.fn()} />);
  await settle();
  setValue(first.el.querySelectorAll("textarea")[0], "Broken seal");
  await settle();
  first.unmount();

  const stored = JSON.parse(localStorage.getItem("sweets_branch_inspection_draft_v1"));
  expect(stored.findings[0].finding).toBe("Broken seal");

  const second = mount(<BranchInspectionForm onSaved={jest.fn()} />);
  await settle();
  expect(second.el.querySelectorAll("textarea")[0].value).toBe("Broken seal");
  expect(second.el.textContent).toContain("A draft saved in this browser was restored.");
  second.unmount();
});
