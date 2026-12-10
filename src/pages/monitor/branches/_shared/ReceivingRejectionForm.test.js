/* eslint-disable testing-library/no-unnecessary-act -- plain react-dom root, no Testing Library here */
// Smoke test for the shared Receiving Rejection form: a saved day opens as
// rejection cards, a card missing its reason is refused, and saving writes
// `rejections` + `entries` (English reason/action text beside the keys) as an
// UPDATE of the day's record.
import React, { act } from "react";
import { createRoot } from "react-dom/client";

jest.mock("../../../../config/api", () => ({ __esModule: true, default: "https://api.test", API_BASE: "https://api.test", IMAGE_API_BASE: "" }));
jest.mock("../../../../utils/imageUpload", () => ({ uploadImage: async () => "https://img.test/x.jpg" }));
jest.mock("./CodedProductField", () => {
  const R = require("react");
  const Field = ({ code, name, onChange }) => R.createElement("input", {
    "data-product": "1",
    value: `${code}|${name}`, onChange: (e) => { const [c, n] = e.target.value.split("|"); onChange({ code: c, name: n }); },
  });
  return { ItemCodeInput: Field, ItemNameInput: Field };
});

const saved = [];
jest.mock("../../../../utils/reportOutbox", () => ({
  queuedMessage: () => "queued",
  saveReport: async (spec) => { saved.push(spec); return { queued: false, report: { id: 91 } }; },
}));

const DAY = {
  id: 91,
  payload: {
    reportDate: "2026-12-09",
    checkedBy: "Ali", verifiedBy: "QA",
    rejections: [
      { supplier: "Al Ain Farms", productName: "Beef", itemCode: "100", quantity: "12", unit: "kg",
        productTemp: "9", reasonKey: "temp", actionKey: "returnedDriver", photos: ["https://img.test/a.jpg"] },
    ],
  },
};
jest.mock("./reportApi", () => ({
  getReportRowByDate: async () => DAY,
  payloadOf: (r) => r.payload,
  reportId: (r) => r.id,
}));

window.IS_REACT_ACT_ENVIRONMENT = true;
const Form = require("./ReceivingRejectionForm").default;

const setValue = (el, v) => {
  const proto = el.tagName === "SELECT" ? HTMLSelectElement.prototype : el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
  el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
};

test("day sheet opens as cards, missing reason is refused, save updates the same record", async () => {
  window.confirm = () => true;
  window.alert = () => {};
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<Form branch="POS 15" type="pos15_receiving_rejection" reporter="pos15" />);
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });

  expect(host.querySelectorAll(".rj-card")).toHaveLength(1);

  // a second refusal without a reason / action must not save
  const addBtn = host.querySelector(".rj-add");
  await act(async () => { addBtn.click(); });
  expect(host.querySelectorAll(".rj-card")).toHaveLength(2);
  const card2 = host.querySelectorAll(".rj-card")[1];
  const textInputs = card2.querySelectorAll('input[type="text"]');
  await act(async () => { setValue(textInputs[0], "Siniora"); });              // supplier
  await act(async () => { setValue(card2.querySelector("[data-product]"), "200|Mortadella"); });
  await act(async () => { setValue(card2.querySelector('input[type="number"]'), "3"); });

  const saveBtn = host.querySelector(".ph-savebar button");
  await act(async () => { saveBtn.click(); });
  expect(saved).toHaveLength(0);
  expect(host.textContent).toMatch(/Rejection 2|حالة الرفض 2/);

  const selects = card2.querySelectorAll("select");             // unit, reason, action, informed
  await act(async () => { setValue(selects[1], "packaging"); });
  await act(async () => { setValue(selects[2], "destroyed"); });
  await act(async () => { saveBtn.click(); });

  expect(saved).toHaveLength(1);
  const spec = saved[0];
  expect(spec.id).toBe(91);
  const p = spec.body.payload;
  expect(spec.body.type).toBe("pos15_receiving_rejection");
  expect(p.reportDate).toMatch(/^\d{4}-\d{2}-\d{2}$/); // the form's date (the mock serves this sheet for any day)
  expect(p.rejections).toHaveLength(2);
  expect(p.entries).toEqual(p.rejections);
  expect(p.rejections[0]).toMatchObject({ reasonKey: "temp", reason: "Temperature out of limit", action: "Returned with the driver" });
  expect(p.rejections[1]).toMatchObject({ supplier: "Siniora", itemCode: "200", productName: "Mortadella", quantity: "3", reason: "Damaged / open packaging", action: "Destroyed" });
  await act(async () => { root.unmount(); });
});
