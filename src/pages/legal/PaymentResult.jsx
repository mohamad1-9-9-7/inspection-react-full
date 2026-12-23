// src/pages/legal/PaymentResult.jsx
// Public /payment-result?status=success|failed&lang=ar|en — where Mamo sends
// the customer back after paying from the link INSPECT PRO sent them. The
// customer is usually not signed in, so this page needs no session and claims
// nothing it cannot know: the payment itself is confirmed by Mamo's signed
// webhook on the server, never by this redirect.

import React, { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

const TEXT = {
  en: {
    okTitle: "Thank you — payment received",
    okBody: "Your INSPECT PRO subscription is being confirmed. The next payments are charged to the same card automatically every month, and each one gets an invoice in your account.",
    badTitle: "The payment did not go through",
    badBody: "Nothing was charged. Open the link you received again and try another card, or contact INSPECT PRO.",
    terms: "Subscription terms",
  },
  ar: {
    okTitle: "شكراً لك — وصلت الدفعة",
    okBody: "جارٍ تأكيد اشتراكك في INSPECT PRO. الدفعات القادمة تُخصم من البطاقة نفسها تلقائياً كل شهر، ولكل دفعة فاتورة في حسابك.",
    badTitle: "لم تتم عملية الدفع",
    badBody: "لم يُخصم أي مبلغ. افتح الرابط الذي وصلك مرة أخرى وجرّب بطاقة أخرى، أو تواصل مع INSPECT PRO.",
    terms: "شروط الاشتراك",
  },
};

export default function PaymentResult() {
  const [params] = useSearchParams();
  const lang = params.get("lang") === "en" ? "en" : "ar";
  const ok = params.get("status") === "success";
  const t = TEXT[lang];
  useEffect(() => { document.title = `${ok ? t.okTitle : t.badTitle} · INSPECT PRO`; }, [ok, t]);

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "linear-gradient(180deg,#f0f9ff,#ffffff)", padding: 16 }}>
      <main style={{ maxWidth: 520, width: "100%", background: "#fff", border: "1px solid #dbeafe", borderRadius: 16, padding: "32px 26px", textAlign: "center", boxShadow: "0 14px 40px rgba(2,132,199,.08)" }}>
        <div style={{ fontSize: 54, lineHeight: 1 }} aria-hidden="true">{ok ? "✅" : "⚠️"}</div>
        <h1 style={{ margin: "14px 0 8px", fontWeight: 900, color: ok ? "#166534" : "#991b1b" }}>{ok ? t.okTitle : t.badTitle}</h1>
        <p style={{ margin: 0, color: "#334155", lineHeight: 1.8 }}>{ok ? t.okBody : t.badBody}</p>
        <div style={{ marginTop: 18, color: "#0369a1", fontWeight: 900, letterSpacing: ".08em" }}>INSPECT PRO</div>
        <a href={`/terms?lang=${lang}`} style={{ display: "inline-block", marginTop: 8, color: "#64748b" }}>{t.terms}</a>
      </main>
    </div>
  );
}
