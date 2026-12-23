// src/pages/billing/CardSubscription.jsx
// -----------------------------------------------------------------------------
// The card subscription (Mamo) part of /my-billing.
//   • no subscription  → the package(s) on offer, terms tick box, Subscribe
//                        (goes to Mamo's checkout page; the first month is
//                        charged there, then every month automatically)
//   • running          → package, paid until, next charge, n of N payments;
//                        a failed charge is shown with what Mamo said
//   • last 30 days     → renew for 12 or 6 months (no cancel button during a
//                        commitment — it is contractual, see /terms)
//   • more branches    → custom package: contact us, or the one the owner set
// The server decides everything (routes/mamoBilling.cjs); this only shows it.
// AL MAWASHI (billing-exempt) never sees this section.
// -----------------------------------------------------------------------------

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { fmtDate, fmtMoney } from "../settings/invoices/invoiceCore";
import { apiBillingStatus, apiCheckout, apiDropCheckout, isMamoUrl } from "./myBillingCore";

const SUB_STATUS = {
  active: { en: "Active", ar: "فعّال", fg: "#166534", bg: "#f0fdf4" },
  past_due: { en: "Payment failed", ar: "فشل الدفع", fg: "#991b1b", bg: "#fef2f2" },
  completed: { en: "Commitment complete", ar: "انتهت مدة الالتزام", fg: "#475569", bg: "#f1f5f9" },
  scheduled: { en: "Scheduled", ar: "محجوز", fg: "#0369a1", bg: "#eff6ff" },
  pending: { en: "Waiting for payment", ar: "بانتظار الدفع", fg: "#92400e", bg: "#fffbeb" },
};
const PAY_STATE = {
  captured: { en: "Paid", ar: "مدفوع", fg: "#166534", bg: "#f0fdf4" },
  failed: { en: "Failed", ar: "فشل", fg: "#991b1b", bg: "#fef2f2" },
  refunded: { en: "Refunded", ar: "مسترجع", fg: "#475569", bg: "#f1f5f9" },
};

export default function CardSubscription({ L, lang, sx, C, bank, onPaid }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const [st, setSt] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [agree, setAgree] = useState(false);
  const [returned, setReturned] = useState(null); // "success" | "failed" from Mamo's redirect
  const polls = useRef(0);

  const load = useCallback(async () => {
    try {
      const s = await apiBillingStatus(lang);
      setSt(s);
      return s;
    } catch (e) {
      setErr(e.message);
      return null;
    }
  }, [lang]);

  useEffect(() => { load(); }, [load]);

  // Back from Mamo: ?mamo=success|failed. The redirect itself proves nothing —
  // wait for the server (the webhook) to confirm the payment.
  useEffect(() => {
    const q = new URLSearchParams(search);
    const r = q.get("mamo");
    if (r !== "success" && r !== "failed") return undefined;
    setReturned(r);
    navigate("/my-billing", { replace: true });
    if (r !== "success") return undefined;
    polls.current = 0;
    const t = setInterval(async () => {
      polls.current += 1;
      const s = await load();
      const confirmed = s && (s.current?.paymentsCount > 0 || s.renewal?.status === "scheduled" || s.renewal?.status === "active");
      if (confirmed || polls.current >= 12) {
        clearInterval(t);
        if (confirmed) { setReturned("confirmed"); onPaid?.(); }
      }
    }, 3000);
    return () => clearInterval(t);
  }, [search, navigate, load, onPaid]);

  async function subscribe(term) {
    setErr("");
    setBusy(term);
    try {
      const url = await apiCheckout(term, lang);
      if (!isMamoUrl(url)) throw new Error(L("Unexpected payment address — nothing was charged.", "عنوان دفع غير متوقع — ما انسحب شي."));
      window.location.assign(url);
    } catch (e) {
      setErr(e.message);
      setBusy("");
    }
  }

  async function dropCheckout() {
    setErr("");
    setBusy("drop");
    try { await apiDropCheckout(lang); await load(); } catch (e) { setErr(e.message); } finally { setBusy(""); }
  }

  if (!st || st.exempt) return null;

  const cur = st.current;
  const ren = st.renewal;
  const renew = st.renew || {};
  const offer = st.offer || {};
  const fee = st.fee || {};
  const pkgs = offer.packages || [];
  const canBuy = !cur || (renew.open && !(ren && ren.status !== "pending"));
  const feeNote = fee.feePayer === "customer" && fee.feePct > 0
    ? L(`A card processing fee of ${fee.feePct}% is added to each payment.`, `بتنضاف رسوم معالجة بطاقة ${fee.feePct}% على كل دفعة.`)
    : "";

  return (
    <section style={{ ...sx.card, borderColor: cur?.status === "past_due" ? "#fca5a5" : C.line }}>
      <h2 className="mbp-lg" style={sx.h2}>💳 {L("Card subscription", "الاشتراك بالبطاقة")}</h2>

      {returned === "failed" && <div role="alert" style={sx.note(C.bad, C.badBg)}>⚠️ {L("The payment did not go through. Nothing was charged — you can try again.", "الدفع ما تمّ. ما انسحب شي — فيك تجرّب مرة تانية.")}</div>}
      {returned === "success" && <div role="status" style={sx.note(C.brand, C.sky)}>⏳ {L("Back from Mamo — confirming your payment…", "رجعت من Mamo — عم نأكد الدفعة…")}</div>}
      {returned === "confirmed" && <div role="status" style={sx.note(C.ok, C.okBg)}>✓ {L("Payment confirmed. Thank you!", "تأكدت الدفعة. شكراً إلك!")}</div>}
      {err && <div role="alert" style={{ ...sx.note(C.bad, C.badBg), marginBottom: 10 }}>⚠️ {err}</div>}
      {st.company?.readOnly && (
        <div role="alert" style={{ ...sx.note(C.bad, C.badBg), marginBottom: 10 }}>
          🔒 {L("Your account is read-only: you can see all your records, but adding or editing is stopped until the subscription is paid.",
            "حسابكم بوضع القراءة فقط: فيكم تشوفوا كل السجلات، بس الإضافة والتعديل موقّفين لحتى ينّدفع الاشتراك.")}
        </div>
      )}
      {!st.configured && (
        <div style={{ ...sx.note(C.warn, C.warnBg), marginBottom: 10 }}>
          {L("Card payment is not switched on yet. Pay by bank transfer below, or contact us.", "الدفع بالبطاقة لسا مش مفعّل. ادفع بتحويل بنكي تحت، أو تواصل معنا.")}
        </div>
      )}
      {st.configured && st.sandbox && (
        <div className="mbp-xs" style={{ ...sx.note(C.warn, C.warnBg), marginBottom: 10 }}>
          🧪 {L("Test mode (Mamo sandbox) — use a test card; no real money moves.", "وضع تجريبي (Mamo sandbox) — استعمل بطاقة تجريبية، ما في مصاري حقيقية.")}
        </div>
      )}

      {/* Running commitment */}
      {cur && (
        <div style={{ display: "grid", gap: 10 }}>
          <div style={sx.grid}>
            <Fact sx={sx} C={C} k={L("Package", "الباقة")} v={cur.term === "custom" ? L("Custom package", "باقة مخصصة") : L(`Single branch — ${cur.months} months`, `فرع واحد — ${cur.months} شهر`)}>
              <Pill meta={SUB_STATUS[cur.status] || SUB_STATUS.active} lang={lang} />
            </Fact>
            <Fact sx={sx} C={C} k={L("Monthly", "شهرياً")} v={fmtMoney(cur.monthly, cur.currency)} sub={L(`${cur.paymentsCount} of ${cur.months} payments`, `${cur.paymentsCount} من ${cur.months} دفعات`)} />
            <Fact sx={sx} C={C} k={L("Paid until", "مدفوع لغاية")} v={cur.paidUntil ? fmtDate(cur.paidUntil) : "—"}
              sub={cur.nextPaymentDate && cur.status !== "completed" ? L(`Next charge ${fmtDate(cur.nextPaymentDate)}`, `الخصم الجاي ${fmtDate(cur.nextPaymentDate)}`) : ""} />
            <Fact sx={sx} C={C} k={L("Commitment ends", "نهاية الالتزام")} v={cur.commitmentEnd ? fmtDate(cur.commitmentEnd) : "—"} />
          </div>
          {cur.status === "past_due" && (
            <div role="alert" style={sx.note(C.bad, C.badBg)}>
              ⚠️ {L("Your last card payment failed", "آخر دفعة بالبطاقة فشلت")}{cur.lastError ? ` (${cur.lastError})` : ""}.{" "}
              {L(`Mamo e-mailed you a link to update the card. The account turns read-only ${st.graceDays} days after the paid period ends.`,
                `Mamo بعتلك إيميل فيه رابط لتحديث البطاقة. الحساب بيصير قراءة فقط بعد ${st.graceDays} أيام من نهاية الفترة المدفوعة.`)}
              <ContactLine bank={bank} L={L} />
            </div>
          )}
          {ren && ren.status !== "pending" && (
            <div style={sx.note(C.ok, C.okBg)}>
              ✓ {L(`Renewal booked: ${ren.months} months from ${fmtDate(ren.commitmentStart)}.`, `التجديد محجوز: ${ren.months} شهر من ${fmtDate(ren.commitmentStart)}.`)}
            </div>
          )}
          {renew.notice && !(ren && ren.status !== "pending") && (
            <div style={sx.note(C.warn, C.warnBg)}>
              🔔 {L(`Your commitment ends on ${fmtDate(renew.commitmentEnd)} (${renew.daysLeft} days). Renew below, or the account turns read-only ${st.graceDays} days after it ends.`,
                `مدة الالتزام بتخلص ${fmtDate(renew.commitmentEnd)} (باقي ${renew.daysLeft} يوم). جدّد من تحت، وإلا الحساب بيصير قراءة فقط بعد ${st.graceDays} أيام من نهايتها.`)}
              {!renew.open && renew.opensOn && <div className="mbp-xs">{L(`Renewal opens on ${fmtDate(renew.opensOn)}.`, `التجديد بينفتح ${fmtDate(renew.opensOn)}.`)}</div>}
            </div>
          )}
          {!renew.notice && cur.status !== "completed" && (
            <div className="mbp-xs" style={{ color: C.sub }}>
              {L("Charged automatically every month. A commitment cannot be cancelled from the app — see the terms.", "بينخصم تلقائياً كل شهر. مدة الالتزام ما بتنلغى من التطبيق — شوف الشروط.")}{" "}
              <a href="/terms" target="_blank" rel="noreferrer">{L("Terms", "الشروط والأحكام")}</a>
            </div>
          )}
        </div>
      )}

      {/* Unfinished checkout */}
      {st.pending && !cur && (
        <div style={{ ...sx.row, marginBottom: 10 }}>
          <span style={{ flex: "1 1 220px" }}>⏳ {L("You started a checkout and did not finish it.", "بلّشت دفع وما كمّلته.")}</span>
          {isMamoUrl(st.pending.paymentUrl) && (
            <button type="button" style={sx.btn("primary")} onClick={() => window.location.assign(st.pending.paymentUrl)}>{L("Continue to payment", "كمّل الدفع")}</button>
          )}
          <button type="button" style={sx.btn()} disabled={busy === "drop"} onClick={dropCheckout}>{busy === "drop" ? "…" : L("Drop it", "ألغيه")}</button>
        </div>
      )}

      {/* What can be bought now: first subscription, or the renewal */}
      {canBuy && (offer.kind === "standard" || offer.kind === "custom") && (
        <div style={{ display: "grid", gap: 10, marginTop: cur ? 12 : 0 }}>
          {cur && <div style={{ fontWeight: 900 }}>{L("Renew", "جدّد")}</div>}
          <div style={sx.grid}>
            {pkgs.map((p) => (
              <div key={p.term} style={{ ...sx.card, boxShadow: "none", background: p.term === "12" ? "linear-gradient(135deg,#f0fdfa,#eff6ff)" : "#f8fbff" }}>
                <div style={{ fontWeight: 900 }}>{lang === "ar" ? p.ar : p.en}</div>
                <div className="mbp-lg" style={{ fontWeight: 900, margin: "6px 0" }}>
                  {fmtMoney(p.monthly, "AED")} <span className="mbp-xs" style={{ color: C.sub }}>/ {L("month", "شهر")}</span>
                </div>
                <div className="mbp-xs" style={{ color: C.sub, marginBottom: 10 }}>
                  {L(`${p.months} monthly payments, charged automatically.`, `${p.months} دفعات شهرية، بتنخصم تلقائياً.`)}
                  {p.term === "12" && offer.kind === "standard" ? ` ${L("Best price.", "أوفر سعر.")}` : ""}
                </div>
                <button type="button" style={sx.btn("primary")} disabled={!agree || !st.configured || !!busy} onClick={() => subscribe(p.term)}>
                  {busy === p.term ? "…" : cur ? L("Renew with this", "جدّد فيها") : L("Subscribe", "اشترك")}
                </button>
              </div>
            ))}
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "flex-start", cursor: "pointer" }}>
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ marginTop: 3 }} />
            <span>
              {L("I agree to the ", "بوافق على ")}
              <a href="/terms" target="_blank" rel="noreferrer">{L("terms and cancellation policy", "الشروط وسياسة الإلغاء")}</a>
              {L(", including the full commitment period.", "، ومنها الالتزام بكامل المدة.")}
            </span>
          </label>
          {feeNote && <div className="mbp-xs" style={{ color: C.sub }}>{feeNote}</div>}
          <div className="mbp-xs" style={{ color: C.sub }}>🔒 {L("You pay on Mamo's secure page; INSPECT PRO never sees your card.", "الدفع بصفحة Mamo الآمنة، وINSPECT PRO ما بيشوف بطاقتك أبداً.")}</div>
        </div>
      )}

      {!cur && offer.kind === "contact" && (
        <div style={sx.note(C.brand, C.sky)}>
          🏢 {L("More than one branch? We prepare a custom package for you — contact us and we will set it up.", "عندك أكتر من فرع؟ منحضّرلك باقة مخصصة — تواصل معنا ومنجهّزها.")}
          <ContactLine bank={bank} L={L} />
        </div>
      )}

      {/* Card payments */}
      {st.payments?.length > 0 && (
        <details style={{ marginTop: 12 }}>
          <summary style={{ cursor: "pointer", fontWeight: 900 }}>{L(`Card payments (${st.payments.length})`, `دفعات البطاقة (${st.payments.length})`)}</summary>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            {st.payments.map((p) => (
              <div key={p.id} style={sx.row}>
                <span style={{ flex: "1 1 180px" }}>
                  {fmtDate(p.paid_at || p.created_at)}
                  {p.period_start ? <span className="mbp-xs" style={{ color: C.sub }}> · {fmtDate(p.period_start)} → {fmtDate(p.period_end)}</span> : null}
                </span>
                <b>{fmtMoney(p.amount, p.currency)}</b>
                <Pill meta={PAY_STATE[p.state] || PAY_STATE.failed} lang={lang} />
                {p.invoice_number && <span className="mbp-xs" style={{ color: C.brand }}>{p.invoice_number}</span>}
                {p.state === "failed" && p.error_message && <span className="mbp-xs" style={{ color: C.bad }}>{p.error_message}</span>}
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

function ContactLine({ bank, L }) {
  if (!bank?.phone && !bank?.email) return null;
  const wa = String(bank.phone || "").replace(/\D/g, "");
  return (
    <div style={{ marginTop: 6, display: "flex", gap: 12, flexWrap: "wrap" }}>
      {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" dir="ltr">💬 WhatsApp {bank.phone}</a>}
      {bank.email && <a href={`mailto:${bank.email}`} dir="ltr">✉️ {bank.email}</a>}
      {!wa && !bank.email && <span>{L("Contact INSPECT PRO", "تواصل مع INSPECT PRO")}</span>}
    </div>
  );
}

function Fact({ sx, C, k, v, sub, children }) {
  return (
    <div style={{ ...sx.card, boxShadow: "none", padding: 14 }}>
      <div className="mbp-xs" style={sx.k}>{k}</div>
      <div style={{ fontWeight: 900 }}>{v}</div>
      {sub ? <div className="mbp-xs" style={{ color: C.sub, marginTop: 2 }}>{sub}</div> : null}
      {children ? <div style={{ marginTop: 6 }}>{children}</div> : null}
    </div>
  );
}

function Pill({ meta, lang }) {
  return (
    <span className="mbp-xs" style={{ display: "inline-block", padding: "3px 10px", borderRadius: 999, fontWeight: 900, color: meta.fg, background: meta.bg, whiteSpace: "nowrap" }}>
      {lang === "ar" ? meta.ar : meta.en}
    </span>
  );
}
