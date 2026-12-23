// src/pages/settings/_shared/companyBilling.js
// One rule set for "what state is this company in" and "what is it worth a
// month", shared by the Billing tabs (Overview, Companies).

import { currencyOf, netPriceOf, priceOf } from "../invoices/invoiceCore";

export { currencyOf, netPriceOf, priceOf };

/* Whole days from today to the end date (negative = passed); null = none. */
export function daysLeft(endDate) {
  if (!endDate) return null;
  const end = new Date(String(endDate).slice(0, 10));
  if (Number.isNaN(end.getTime())) return null;
  end.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((end - today) / 86400000);
}

/* What the company really is today — the login lock's rule:
   disabled wins over everything; a stored active/trial whose end date has
   passed counts as expired. "suspended" is a legacy stored value (new
   companies are switched off with Disable instead). */
export function companyStatus(c) {
  if (c?.disabled_at) return "disabled";
  const s = String(c?.status || "active").toLowerCase();
  if (s === "suspended") return s;
  // Billing exempt (Al Mawashi): never expires, whatever the dates say (server rule).
  if (c?.billing_exempt) return s === "expired" ? "active" : s;
  if (s === "expired") return s;
  const d = daysLeft(c?.end_date);
  return d !== null && d < 0 ? "expired" : s;
}

/* Monthly recurring revenue per currency — paying (active) companies only,
   billing-exempt ones left out, each at its custom package / own price, else
   the single-branch rate. Never adds AED to USD. */
export function mrrByCurrency(companies) {
  const out = {};
  for (const c of companies || []) {
    if (companyStatus(c) !== "active" || c.billing_exempt) continue;
    const p = netPriceOf(c);
    if (!p) continue;
    const cur = currencyOf(c);
    out[cur] = (out[cur] || 0) + p;
  }
  return out;
}
