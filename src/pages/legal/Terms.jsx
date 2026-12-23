// src/pages/legal/Terms.jsx
// Public /terms — the subscription terms and cancellation policy that the card
// checkout links to (Mamo terms_and_conditions_url) and the Billing page's
// "I agree" box points at. One language at a time (?lang=ar|en, else the
// browser's), with a switch. DRAFT wording for the owner's legal review — the
// numbers come from the same rules the server applies (utils/mamoBilling.cjs).

import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

const UPDATED = "2026-12-23";

const TEXT = {
  en: {
    title: "Subscription terms and cancellation policy",
    updated: `Last updated ${UPDATED}`,
    switchTo: "العربية",
    sections: [
      ["1. Who we are", ["INSPECT PRO provides the INSPECT PRO food safety, quality and compliance software as an online subscription (the \"Service\") to businesses in the United Arab Emirates and elsewhere (the \"Customer\")."]],
      ["2. Packages and prices", [
        "Single branch, 12-month commitment: AED 300 per month.",
        "Single branch, 6-month commitment: AED 350 per month.",
        "More than one branch, or a central kitchen, warehouse or factory: a custom package with the monthly amount and the number of months agreed in writing.",
        "Prices exclude VAT where it applies. A new account may start with a free trial; no card is needed for the trial.",
      ]],
      ["3. Monthly card billing", [
        "INSPECT PRO sends the Customer a secure payment link. The first month is charged when the Customer pays it, then the same card is charged automatically every month until the commitment is complete.",
        "Card payments are processed by Mamo (Mamo Pay), a licensed payment provider. INSPECT PRO never sees or stores card numbers.",
        "A paid invoice is issued in the Service for every successful payment.",
        "Card processing fee: depending on the package agreed, a card processing fee of up to 5 % may be added to each payment. When it applies, it is shown before payment and on every invoice.",
      ]],
      ["4. Commitment and cancellation", [
        "A commitment (6 or 12 months, or the months of a custom package) is a contract for the whole period. It cannot be cancelled from the app during the commitment, and the remaining monthly payments stay due.",
        "An unpaid checkout (no payment taken yet) can be dropped at any time.",
        "Early termination is possible only by written agreement with INSPECT PRO.",
      ]],
      ["5. Renewal", [
        "We notify the Customer in the app 30 days before the commitment ends and send a renewal payment link from 26 days before the end; the new commitment starts the day after the old one ends.",
        "If the Customer does not renew, the subscription ends with the commitment and no further payment is taken.",
      ]],
      ["6. Failed payments and read-only access", [
        "If a monthly payment fails, Mamo e-mails the Customer a link to update the card and retries the payment.",
        "If the subscription stays unpaid for more than 7 days after the paid period ends, the account becomes read-only: all records stay visible and exportable, but new records cannot be added or edited until the subscription is paid.",
        "The Customer's data is not deleted because of a late payment.",
      ]],
      ["7. Refunds", [
        "Monthly payments are not refundable once the month has started, except where the law requires it or INSPECT PRO charged in error. A refund is returned to the same card through Mamo, and the matching invoice is cancelled.",
      ]],
      ["8. Bank transfer", ["A Customer may pay an issued invoice by bank transfer instead, and upload the transfer receipt in the Service. The period is extended once INSPECT PRO confirms the payment."]],
      ["9. Data", ["The Customer owns its records. INSPECT PRO processes them only to provide the Service, keeps each company's data separate, and does not sell it."]],
      ["10. Contact", ["Questions about billing: contact INSPECT PRO through the details shown on the Billing page or on your invoice."]],
    ],
  },
  ar: {
    title: "شروط الاشتراك وسياسة الإلغاء",
    updated: `آخر تحديث ${UPDATED}`,
    switchTo: "English",
    sections: [
      ["١. من نحن", ["تقدّم INSPECT PRO برنامج INSPECT PRO لسلامة الغذاء والجودة والامتثال كاشتراك عبر الإنترنت (\"الخدمة\") للشركات في دولة الإمارات العربية المتحدة وخارجها (\"العميل\")."]],
      ["٢. الباقات والأسعار", [
        "فرع واحد، التزام 12 شهرًا: 300 درهم شهريًا.",
        "فرع واحد، التزام 6 أشهر: 350 درهمًا شهريًا.",
        "أكثر من فرع، أو مطبخ مركزي أو مستودع أو مصنع: باقة مخصصة بمبلغ شهري وعدد أشهر يُتّفق عليهما كتابيًا.",
        "الأسعار لا تشمل ضريبة القيمة المضافة حيث تنطبق. قد يبدأ الحساب الجديد بتجربة مجانية لا تحتاج إلى بطاقة.",
      ]],
      ["٣. الدفع الشهري بالبطاقة", [
        "ترسل INSPECT PRO إلى العميل رابط دفع آمن. يُخصم الشهر الأول عند الدفع من الرابط، ثم تُخصم الدفعة من البطاقة نفسها تلقائيًا كل شهر حتى اكتمال مدة الالتزام.",
        "تتم معالجة الدفع بالبطاقة عبر Mamo (Mamo Pay)، وهي جهة دفع مرخّصة. لا ترى INSPECT PRO أرقام البطاقات ولا تحفظها.",
        "تصدر فاتورة مدفوعة داخل الخدمة عن كل دفعة ناجحة.",
        "رسوم معالجة البطاقة: حسب الباقة المتفق عليها، قد تُضاف رسوم معالجة بطاقة حتى 5% على كل دفعة، وتظهر قبل الدفع وعلى كل فاتورة عند تطبيقها.",
      ]],
      ["٤. الالتزام والإلغاء", [
        "مدة الالتزام (6 أو 12 شهرًا، أو أشهر الباقة المخصصة) عقد عن كامل المدة. لا يمكن إلغاؤها من التطبيق خلال مدة الالتزام، وتبقى الدفعات الشهرية المتبقية مستحقة.",
        "يمكن إلغاء عملية دفع لم تكتمل (لم يُخصم فيها شيء بعد) في أي وقت.",
        "الإنهاء المبكر ممكن فقط باتفاق مكتوب مع INSPECT PRO.",
      ]],
      ["٥. التجديد", [
        "نُشعر العميل داخل التطبيق قبل انتهاء مدة الالتزام بـ30 يومًا، ونرسل رابط دفع للتجديد ابتداءً من 26 يومًا قبل النهاية، ويبدأ الالتزام الجديد في اليوم التالي لانتهاء السابق.",
        "إذا لم يجدّد العميل، ينتهي الاشتراك بانتهاء مدة الالتزام ولا تُخصم أي دفعة أخرى.",
      ]],
      ["٦. فشل الدفع ووضع القراءة فقط", [
        "إذا فشلت دفعة شهرية، يرسل Mamo إلى العميل بريدًا فيه رابط لتحديث البطاقة ويعيد محاولة الخصم.",
        "إذا بقي الاشتراك غير مدفوع أكثر من 7 أيام بعد انتهاء الفترة المدفوعة، يصبح الحساب للقراءة فقط: تبقى كل السجلات ظاهرة وقابلة للتصدير، لكن لا يمكن إضافة سجلات أو تعديلها حتى يُدفع الاشتراك.",
        "لا تُحذف بيانات العميل بسبب تأخر الدفع.",
      ]],
      ["٧. الاسترجاع", [
        "الدفعات الشهرية غير قابلة للاسترجاع بعد بدء الشهر، إلا حيث يفرض القانون ذلك أو إذا كان الخصم خطأً من INSPECT PRO. يُعاد المبلغ المسترجع إلى البطاقة نفسها عبر Mamo وتُلغى الفاتورة المقابلة.",
      ]],
      ["٨. التحويل البنكي", ["يمكن للعميل دفع فاتورة صادرة بالتحويل البنكي بدلًا من البطاقة، ورفع إيصال التحويل داخل الخدمة. تُمدَّد الفترة بعد أن تؤكد INSPECT PRO استلام الدفعة."]],
      ["٩. البيانات", ["سجلات العميل ملك له. تعالجها INSPECT PRO فقط لتقديم الخدمة، وتفصل بيانات كل شركة عن غيرها، ولا تبيعها."]],
      ["١٠. التواصل", ["لأسئلة الفوترة: تواصل مع INSPECT PRO عبر البيانات الظاهرة في صفحة الفوترة أو على فاتورتك."]],
    ],
  },
};

function initialLang(params) {
  const q = params.get("lang");
  if (q === "ar" || q === "en") return q;
  try { return (navigator.language || "").toLowerCase().startsWith("ar") ? "ar" : "en"; } catch { return "en"; }
}

export default function Terms() {
  const [params] = useSearchParams();
  const [lang, setLang] = useState(() => initialLang(params));
  const t = TEXT[lang];
  useEffect(() => { document.title = `${t.title} · INSPECT PRO`; }, [t.title]);

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} style={{ minHeight: "100vh", background: "linear-gradient(180deg,#f0f9ff,#ffffff)", color: "#0f172a", padding: "32px 16px" }}>
      <main style={{ maxWidth: 820, margin: "0 auto", background: "#fff", border: "1px solid #dbeafe", borderRadius: 16, padding: "28px 26px", boxShadow: "0 14px 40px rgba(2,132,199,.08)", lineHeight: 1.75 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <b style={{ color: "#0369a1", letterSpacing: ".08em" }}>INSPECT PRO</b>
          <button type="button" onClick={() => setLang(lang === "ar" ? "en" : "ar")}
            style={{ border: "1px solid #bae6fd", background: "#f0f9ff", color: "#0369a1", borderRadius: 999, padding: "4px 14px", fontWeight: 800, cursor: "pointer" }}>
            {t.switchTo}
          </button>
        </div>
        <h1 style={{ margin: "14px 0 4px", fontWeight: 900 }}>{t.title}</h1>
        <div style={{ color: "#64748b", marginBottom: 18 }}>{t.updated}</div>
        {t.sections.map(([h, paras]) => (
          <section key={h} style={{ marginBottom: 16 }}>
            <h2 style={{ margin: "0 0 6px", fontWeight: 900, color: "#0c4a6e" }}>{h}</h2>
            {paras.length > 1
              ? <ul style={{ margin: 0, paddingInlineStart: 22 }}>{paras.map((p) => <li key={p}>{p}</li>)}</ul>
              : <p style={{ margin: 0 }}>{paras[0]}</p>}
          </section>
        ))}
      </main>
    </div>
  );
}
