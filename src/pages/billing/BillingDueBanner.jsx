// src/pages/billing/BillingDueBanner.jsx
// The one billing bar at the bottom of every screen (mounted once in App.jsx).
// In order of importance:
//   1. READ-ONLY — the company is unpaid past its grace days (server:
//      utils/billingGate.cjs). Every account of the company sees it; told to
//      contact INSPECT PRO (nothing is paid inside the app). Cannot be hidden.
//   2. CARD PAYMENT FAILED — the Mamo subscription is past due (admins): update
//      the card from Mamo's e-mail.
//   3. COMMITMENT ENDING — the last 30 days of a card commitment with no
//      renewal booked (admins): INSPECT PRO sends the renewal link.
//   4. INVOICE DUE — a bank-transfer company in the last DUE_SOON_DAYS of its
//      period (admins). Never for a company paying by card: its period is
//      always a month ahead and renews itself.
// 2–4 can be closed for the day. Trial admins and the platform owner never see
// 2–4 (TrialBanner speaks to trials). AL MAWASHI (billing-exempt) sees nothing.
//
// Data: the subscription cache App.jsx already keeps (utils/subscriptionLock.js)
// and, for admins, GET /api/billing/status at most every 15 minutes.

import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { isReadOnly, READ_ONLY_EVENT, SUB_CACHE_KEY } from "../../utils/subscriptionLock";
import { getSettingsLang } from "../settings/_shared/settingsI18n";
import { apiBillingStatus, currentAccount, daysUntil, DUE_SOON_DAYS, isBillingAdmin, todayISO } from "./myBillingCore";

const HIDDEN_ON = ["/", "/demo", "/readiness", "/subscription-expired", "/my-billing", "/terms", "/payment-result"];
const STATUS_TTL = 15 * 60 * 1000;

function readJson(key, store = localStorage) {
  try { return JSON.parse(store.getItem(key) || "{}") || {}; } catch { return {}; }
}
function read(key) {
  try { return localStorage.getItem(key) || ""; } catch { return ""; }
}

/* The invoice-due reminder (4.), or null. Pure apart from storage. */
export function dueState(user, cache, now = new Date()) {
  if (!isBillingAdmin(user)) return null;
  if (!cache?.end_date || Number(cache.companyId) !== Number(user.companyId)) return null;
  const days = daysUntil(cache.end_date, now);
  if (days == null || days > DUE_SOON_DAYS) return null;
  return { days, endDate: String(cache.end_date).slice(0, 10) };
}

/* Which bar to show, or null. Pure (tested). `billing` = GET /api/billing/status or null. */
export function barState(user, cache, billing, now = new Date()) {
  if (!user || user.isSuperAdmin || !(Number(user.companyId) > 0)) return null;
  if (billing?.exempt) return null;
  if (isReadOnly(user, cache) || billing?.company?.readOnly) return { kind: "readonly", admin: !!user.isAdmin };
  if (!isBillingAdmin(user)) return null;
  const card = billing?.current;
  if (card?.status === "past_due") return { kind: "past_due", reason: card.lastError || "" };
  const booked = billing?.renewal && billing.renewal.status !== "pending";
  if (card && billing?.renew?.notice && !booked) return { kind: "renew", days: billing.renew.daysLeft, end: billing.renew.commitmentEnd };
  if (card && ["active", "past_due"].includes(card.status)) return null; // charged automatically
  const due = dueState(user, cache, now);
  return due ? { kind: "due", ...due } : null;
}

/* GET /api/billing/status for this admin, at most every STATUS_TTL. */
async function billingStatusFor(user) {
  const key = `billing_status_${user.companyId}`;
  const hit = readJson(key, sessionStorage);
  if (hit.at && Date.now() - hit.at < STATUS_TTL) return hit.data || null;
  const data = await apiBillingStatus("en").catch(() => null);
  try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch (err) { console.warn("BillingDueBanner.jsx: ignored error", err); /* ignore */  }
  return data;
}

export default function BillingDueBanner() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [tick, setTick] = useState(0);
  const [billing, setBilling] = useState(null);

  // Re-read on navigation (sign-in, sign-out, refreshes happen elsewhere) and when a write was refused.
  useEffect(() => { setTick((n) => n + 1); }, [pathname]);
  useEffect(() => {
    const on = () => setTick((n) => n + 1);
    window.addEventListener(READ_ONLY_EVENT, on);
    return () => window.removeEventListener(READ_ONLY_EVENT, on);
  }, []);

  const user = currentAccount();
  const admin = !!user?.isAdmin && !user?.isSuperAdmin && Number(user?.companyId) > 0 && !user?.companyTrial;
  useEffect(() => {
    let live = true;
    if (admin && localStorage.getItem("authToken")) billingStatusFor(user).then((b) => { if (live) setBilling(b); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admin, user?.companyId, tick]);

  const state = HIDDEN_ON.includes(pathname) ? null : barState(user, readJson(SUB_CACHE_KEY), billing);
  const key = String(user?.companyId || "");
  const dismissed = state && state.kind !== "readonly" && read(`billing_due_dismissed_${key}`) === todayISO();
  const proofSent = state?.kind === "due" && read(`billing_proof_sent_${key}`) === state.endDate;
  const show = !!state && !dismissed && !proofSent;

  useEffect(() => {
    if (!show) return undefined;
    const prev = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "64px";
    return () => { document.body.style.paddingBottom = prev; };
  }, [show]);

  if (!show) return null;
  const ar = getSettingsLang() === "ar";
  let text = "";
  let button = null;
  let urgent = true;
  if (state.kind === "readonly") {
    text = ar
      ? "حسابكم بوضع القراءة فقط — الاشتراك غير مدفوع. فيكم تشوفوا السجلات، بس ما فيكم تضيفوا أو تعدّلوا. تواصلوا مع INSPECT PRO لرابط الدفع."
      : "Read-only — the subscription is unpaid. You can view your records, but not add or edit. Contact INSPECT PRO for the payment link.";
    button = state.admin ? (ar ? "الفوترة" : "Billing") : null;
    if (!state.admin) text += ar ? " أو راجع مدير حسابكم." : " Or ask your admin.";
  } else if (state.kind === "past_due") {
    text = ar
      ? `فشل الدفع الشهري بالبطاقة${state.reason ? ` (${state.reason})` : ""} — حدّث البطاقة من إيميل Mamo أو تواصل مع INSPECT PRO`
      : `Monthly card payment failed${state.reason ? ` (${state.reason})` : ""} — update the card from Mamo's e-mail or contact INSPECT PRO`;
  } else if (state.kind === "renew") {
    urgent = state.days <= 7;
    text = ar
      ? `مدة الالتزام بتخلص بعد ${state.days} يوم — INSPECT PRO رح يبعتلكم رابط التجديد`
      : `Your commitment ends in ${state.days} day${state.days === 1 ? "" : "s"} — INSPECT PRO will send you the renewal link`;
  } else {
    const d = state.days;
    urgent = d <= 3;
    text = ar
      ? d < 0 ? `انتهى اشتراك شركتكم قبل ${-d} يوم` : d === 0 ? "اشتراك شركتكم بينتهي اليوم" : `اشتراك شركتكم بينتهي بعد ${d} ${d === 1 ? "يوم" : "أيام"}`
      : d < 0 ? `Your subscription ended ${-d} day${d === -1 ? "" : "s"} ago` : d === 0 ? "Your subscription ends today" : `Your subscription ends in ${d} day${d === 1 ? "" : "s"}`;
    button = ar ? "ادفع الفاتورة" : "Pay the invoice";
  }

  return (
    <div role="status" dir={ar ? "rtl" : "ltr"} data-billing-banner={state.kind} data-tick={tick} style={{
      position: "fixed", insetInline: 0, bottom: 0, zIndex: 8990,
      display: "flex", alignItems: "center", justifyContent: "center", gap: "8px 14px", flexWrap: "wrap",
      padding: "9px 16px calc(9px + env(safe-area-inset-bottom))",
      background: urgent ? "linear-gradient(90deg,#991b1b,#dc2626)" : "linear-gradient(90deg,#0c4a6e,#0369a1)",
      color: "#fff", boxShadow: "0 -6px 20px rgba(0,0,0,.18)", fontWeight: 800, textAlign: "center",
    }}>
      <span>{state.kind === "readonly" ? "🔒" : "💳"} {text}</span>
      {button && (
        <button type="button" onClick={() => navigate("/my-billing")} style={{
          color: urgent ? "#991b1b" : "#0c4a6e", background: "#fff", border: "none", borderRadius: 999,
          padding: "5px 14px", fontWeight: 900, cursor: "pointer",
        }}>{button}</button>
      )}
      {state.kind !== "readonly" && (
        <button type="button" aria-label={ar ? "إخفاء لليوم" : "Hide for today"} title={ar ? "إخفاء لليوم" : "Hide for today"}
          onClick={() => { try { localStorage.setItem(`billing_due_dismissed_${key}`, todayISO()); } catch (err) { console.warn("BillingDueBanner.jsx: ignored error", err); /* ignore */  } setTick((n) => n + 1); }}
          style={{ background: "transparent", color: "#fff", border: "1px solid rgba(255,255,255,.5)", borderRadius: 999, padding: "3px 10px", cursor: "pointer", fontWeight: 900 }}>
          ✕
        </button>
      )}
    </div>
  );
}
