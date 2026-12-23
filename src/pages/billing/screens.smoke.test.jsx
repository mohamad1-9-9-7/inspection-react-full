/* eslint-disable testing-library/no-unnecessary-act -- plain React act(), no Testing Library here */
/* Render smoke tests: the new billing screens mount with realistic server
   data and show what matters, without a server or a browser. */
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import MyBilling from "./MyBilling";
import BillingDueBanner from "./BillingDueBanner";
import MamoBillingTab from "../settings/MamoBillingTab";
import PaymentProofsPanel from "../settings/invoices/PaymentProofsPanel";

jest.mock("../../config/api", () => ({ __esModule: true, default: "", API_BASE: "", IMAGE_API_BASE: "" }));

global.IS_REACT_ACT_ENVIRONMENT = true;
const iso = (d) => d.toISOString().slice(0, 10);
const plus = (n) => iso(new Date(Date.now() + n * 86400000));

const MY_BILLING = {
  ok: true,
  company: { id: 7, name: "Acme Foods", branches: 1, is_trial: false, billing_exempt: false,
    status: "active", start_date: plus(-335), end_date: plus(6), price: 300, currency: "AED" },
  invoices: [
    { id: 4, invoice_number: "INV-2026-0004", issue_date: plus(-2), due_date: plus(12), period_start: plus(7), period_end: plus(37),
      amount: "900.00", currency: "AED", status: "unpaid", display_status: "unpaid", kind: "", lines: [], seller: {} },
    { id: 2, invoice_number: "INV-2026-0002", issue_date: plus(-40), period_start: plus(-30), period_end: plus(6),
      amount: "900.00", currency: "AED", status: "paid", display_status: "paid", kind: "", lines: [], seller: {} },
  ],
  proofs: [{ id: 1, invoice_id: 4, image_url: "https://res.cloudinary.com/x/r.jpg", amount: 900, reference: "FT1", paid_on: plus(0), status: "rejected", reject_reason: "Not received yet", created_at: plus(0) }],
  bank: { payee: "INSPECT PRO", bank_name: "Test Bank", account_name: "INSPECT PRO", iban: "AE07 0331 2345 6789 0123 456", swift: "TESTAEAD" },
};

const PKGS = [
  { term: "12", months: 12, monthly: 300, en: "Single branch — 12-month commitment", ar: "فرع واحد — التزام 12 شهر" },
  { term: "6", months: 6, monthly: 350, en: "Single branch — 6-month commitment", ar: "فرع واحد — التزام 6 شهور" },
];
const STATUS_NEW = {
  ok: true, exempt: false, configured: true, sandbox: true,
  company: { name: "Acme Foods", branches: 1, readOnly: false }, offer: { kind: "standard", packages: PKGS },
  fee: { feePayer: "customer", feePct: 2.5 }, graceDays: 7, current: null, renewal: null, pending: null, renew: { open: false }, payments: [],
};
const STATUS_PAST_DUE = {
  ...STATUS_NEW,
  current: { id: 3, term: "12", months: 12, monthly: 300, currency: "AED", status: "past_due", paymentsCount: 4, commitmentEnd: plus(240),
    paidUntil: plus(-1), nextPaymentDate: plus(0), lastError: "Insufficient funds" },
  payments: [{ id: 11, state: "failed", amount: 300, currency: "AED", created_at: plus(0), error_message: "Insufficient funds" }],
};

const PROOFS = {
  ok: true,
  proofs: [{ id: 9, company_name: "Acme Foods", invoice_number: "INV-2026-0004", invoice_amount: 900, amount: 900, currency: "AED",
    reference: "FT26278XK91", paid_on: plus(0), image_url: "https://res.cloudinary.com/x/r.jpg", submitted_by: "acme-admin", created_at: plus(0),
    period_end: plus(37), invoice_kind: "", note: "", ocr: { amounts: [900], references: ["FT26278XK91"], invoiceNumberSeen: true } }],
};

function mockFetch(map) {
  global.fetch = jest.fn(async (url) => {
    const key = Object.keys(map).find((k) => String(url).includes(k));
    return { ok: !!key, status: key ? 200 : 404, json: async () => (key ? map[key] : { ok: false, error: "not_found" }) };
  });
}

let host;
let root;
beforeEach(() => {
  host = document.createElement("div");
  host.id = "root";
  document.body.appendChild(host);
  root = createRoot(host);
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

test("My billing: no in-app card payment; invoices, bank, rejected receipt", async () => {
  localStorage.setItem("currentUser", JSON.stringify({ isAdmin: true, companyId: 7, username: "acme-admin" }));
  mockFetch({ "/api/my-billing": MY_BILLING, "/api/billing/status": STATUS_NEW });
  await act(async () => { root.render(<MemoryRouter><MyBilling /></MemoryRouter>); });
  await flush();
  await flush();
  const text = host.textContent;
  expect(text).toContain("Acme Foods");
  // Customers never pay by card inside the app (INSPECT PRO sends the link).
  expect(text).not.toContain("Card subscription");
  expect([...host.querySelectorAll("button")].some((b) => b.textContent === "Subscribe")).toBe(false);
  expect(text).toContain("INV-2026-0004");
  expect(text).toContain("I paid — upload receipt");
  expect(text).toContain("AE07 0331 2345 6789 0123 456");
  expect(text).toContain("Not received yet");
});

test("My billing: a staff account is told to ask the admin, and nothing is fetched", async () => {
  localStorage.setItem("currentUser", JSON.stringify({ isAdmin: false, companyId: 7 }));
  mockFetch({});
  await act(async () => { root.render(<MemoryRouter><MyBilling /></MemoryRouter>); });
  expect(host.textContent).toContain("Only your company's admin");
  expect(global.fetch).not.toHaveBeenCalled();
});

test("Failed card payment bar: admin is told to update the card from Mamo's e-mail", async () => {
  localStorage.setItem("currentUser", JSON.stringify({ isAdmin: true, companyId: 7 }));
  localStorage.setItem("subscription_cache", JSON.stringify({ companyId: 7, end_date: plus(200), status: "active", fetchedAt: Date.now() }));
  localStorage.setItem("authToken", "t");
  mockFetch({ "/api/billing/status": STATUS_PAST_DUE });
  await act(async () => { root.render(<MemoryRouter initialEntries={["/company-app"]}><BillingDueBanner /></MemoryRouter>); });
  await flush();
  expect(host.textContent).toContain("Monthly card payment failed");
  expect(host.textContent).toContain("Insufficient funds");
});

test("Read-only bar: every account of the company sees it; staff are told to ask the admin", async () => {
  localStorage.setItem("currentUser", JSON.stringify({ isAdmin: false, companyId: 7 }));
  localStorage.setItem("subscription_cache", JSON.stringify({ companyId: 7, status: "expired", readOnly: true, fetchedAt: Date.now() }));
  mockFetch({});
  await act(async () => { root.render(<MemoryRouter initialEntries={["/company-app"]}><BillingDueBanner /></MemoryRouter>); });
  expect(host.textContent).toContain("Read-only");
  expect(host.textContent).toContain("Contact INSPECT PRO for the payment link");
  expect(host.textContent).toContain("Or ask your admin");
});

test("Renewal bar: shows for the admin 6 days before the end, hides on /my-billing", async () => {
  localStorage.setItem("currentUser", JSON.stringify({ isAdmin: true, companyId: 7 }));
  mockFetch({ "/api/billing/status": STATUS_NEW });
  localStorage.setItem("subscription_cache", JSON.stringify({ companyId: 7, end_date: plus(6), status: "active", fetchedAt: Date.now() }));
  await act(async () => { root.render(<MemoryRouter initialEntries={["/company-app"]}><BillingDueBanner /></MemoryRouter>); });
  expect(host.textContent).toContain("Your subscription ends in 6 days");
  act(() => root.unmount());
  root = createRoot(host);
  await act(async () => { root.render(<MemoryRouter initialEntries={["/my-billing"]}><BillingDueBanner /></MemoryRouter>); });
  expect(host.textContent).toBe("");
});

test("Owner review panel: receipt with all checks green and Confirm", async () => {
  mockFetch({ "/api/payment-proofs": PROOFS });
  await act(async () => { root.render(<PaymentProofsPanel />); });
  await flush();
  const text = host.textContent;
  expect(text).toContain("Payment receipts to review");
  expect(text).toContain("INV-2026-0004");
  expect(text).toContain("Amount = invoice");
  expect(text).toContain("Invoice no. on the receipt");
  expect(text).toContain("Confirm payment");
});

test("Card subscriptions (owner): setup checks, fee choice and companies", async () => {
  mockFetch({
    "/api/billing/mamo/overview": {
      ok: true, configured: true, sandbox: true, settings: { feePayer: "owner", feePct: 0 },
      companies: [
        { id: 1, name: "AL MAWASHI", branches: 5, billing_exempt: true, offer: "exempt", end_date: plus(300), read_only: false },
        { id: 7, name: "Acme Foods", branches: 1, billing_exempt: false, offer: "standard", end_date: plus(20), read_only: false,
          current: { id: 3, status: "active", payments_count: 2, months: 12, monthly_amount: 300, currency: "AED", commitment_end: plus(300) } },
        { id: 9, name: "Big Chain", branches: 4, billing_exempt: false, offer: "contact", end_date: null, read_only: true },
      ],
    },
    "/api/billing/mamo/health": { ok: true, configured: true, production: false, baseUrl: "https://sandbox.dev.business.mamopay.com/manage_api/v1",
      webhookAuthSet: true, webhookSecretSet: false, webhookUrl: "https://api.example.test/api/billing/webhook", account: { business_name: "INSPECT PRO" } },
  });
  await act(async () => { root.render(<MamoBillingTab />); });
  await flush();
  const text = host.textContent;
  expect(text).toContain("Sandbox — test cards only");
  expect(text).toContain("MAMO_WEBHOOK_SECRET");
  expect(text).toContain("⭐ Exempt");
  expect(text).toContain("Active · 2/12");
  expect(text).toContain("Needs a custom package");
  expect(text).toContain("🔒 Read-only");
  expect(text).toContain("Not subscribed by card");
  // Payment link panel: pick a package, create, then copy / WhatsApp.
  const btn = [...host.querySelectorAll("button")].filter((b) => b.textContent.includes("Payment link"));
  expect(btn.length).toBe(2); // not for the exempt company
});
