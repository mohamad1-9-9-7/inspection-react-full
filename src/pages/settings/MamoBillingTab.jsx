// src/pages/settings/MamoBillingTab.jsx
// -----------------------------------------------------------------------------
// Platform Center → Billing → Card subscriptions (super-admin only).
//   • Setup: is MAMO_API_KEY there, sandbox or production, the account Mamo
//     answers with, the webhook (register it — the signing secret is shown
//     ONCE, to be put in Render as MAMO_WEBHOOK_SECRET), the webhook log.
//   • Who pays the card fee: INSPECT PRO or the customer (+ %, max 5).
//   • Every company: its offer, card subscription state, paid until, read-only;
//     billing exempt (Al Mawashi), the custom package (multi-branch: monthly +
//     months), 🔗 a payment link to SEND to the customer (WhatsApp / e-mail /
//     copy — customers never pay inside the app), "Check with Mamo"
//     (reconcile) and cancel (owner only).
// Server: routes/mamoBilling.cjs (/api/billing/mamo/*).
// -----------------------------------------------------------------------------

import React, { useCallback, useEffect, useState } from "react";
import API_BASE from "../../config/api";
import { useSettingsLang } from "./_shared/settingsI18n";
import { Button, ConfirmModal, PageHeader, StatusMessage, ui } from "./_shared/SettingsUIKit";
import { fmtDate, fmtMoney } from "./invoices/invoiceCore";

const ERR = {
  custom_both_or_neither: { en: "Give both the monthly amount and the months, or clear both.", ar: "حط المبلغ الشهري وعدد الأشهر سوا، أو امسحهم سوا." },
  custom_monthly_invalid: { en: "Monthly amount must be at least 2 AED.", ar: "المبلغ الشهري لازم يكون 2 درهم أو أكتر." },
  custom_months_invalid: { en: "Months must be a whole number from 1 to 36.", ar: "عدد الأشهر لازم يكون رقم صحيح من 1 لـ 36." },
  fee_pct_invalid: { en: "The fee is 0 to 5 %.", ar: "الرسوم من 0 لـ 5 %." },
  webhook_url_invalid: { en: "The webhook address must be https://…/api/billing/webhook (set API_PUBLIC_URL on Render).", ar: "عنوان الـwebhook لازم يكون https://…/api/billing/webhook (حط API_PUBLIC_URL على Render)." },
  mamo_not_configured: { en: "MAMO_API_KEY is not set on the server.", ar: "MAMO_API_KEY مش محطوط على السيرفر." },
  mamo_error: { en: "Mamo refused the request.", ar: "Mamo رفض الطلب." },
  mamo_unreachable: { en: "Mamo could not be reached.", ar: "ما قدرنا نوصل لـMamo." },
  not_open: { en: "That subscription is not running.", ar: "هالاشتراك مش شغّال." },
  super_admin_required: { en: "Only the platform owner can do this.", ar: "مالك المنصّة وحده بيقدر." },
  billing_exempt: { en: "This company is billing exempt.", ar: "هالشركة معفاة من الدفع." },
  company_disabled: { en: "This company is disabled.", ar: "هالشركة معطّلة." },
  custom_package_required: { en: "More than one branch: set a custom package first (Billing settings).", ar: "أكتر من فرع: حدّد باقة مخصصة أول (إعدادات الفوترة)." },
  term_invalid: { en: "Pick a package.", ar: "اختار باقة." },
  past_due: { en: "The last monthly payment failed — Mamo asked the customer to update the card; no new link until it is settled.", ar: "آخر دفعة شهرية فشلت — Mamo طلب من العميل يحدّث البطاقة؛ ما في رابط جديد لحتى تنحل." },
  renewal_already_scheduled: { en: "The renewal is already paid and booked.", ar: "التجديد مدفوع ومحجوز من قبل." },
  renewal_not_open_yet: { en: "The commitment is still running — a renewal link opens 26 days before it ends.", ar: "الالتزام لسا شغّال — رابط التجديد بينفتح قبل نهايته بـ26 يوم." },
  already_subscribed: { en: "This company already has a running subscription.", ar: "هالشركة عندها اشتراك شغّال." },
  company_required: { en: "Unknown company.", ar: "شركة غير معروفة." },
};
const SUB = {
  active: ["#166534", "#f0fdf4"], past_due: ["#991b1b", "#fef2f2"], completed: ["#475569", "#f1f5f9"],
  scheduled: ["#0369a1", "#eff6ff"], pending: ["#92400e", "#fffbeb"],
};

async function call(method, path, body, lang) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.ok === false) {
    const m = ERR[j.error];
    const detail = j.detail || j.mamoCode ? ` (${j.mamoCode || ""}${j.detail ? ` ${j.detail}` : ""})` : "";
    throw new Error((m ? m[lang === "ar" ? "ar" : "en"] : j.error || `HTTP ${res.status}`) + detail);
  }
  return j;
}

export default function MamoBillingTab() {
  const { dir, lang } = useSettingsLang();
  const L = (en, ar) => (lang === "ar" ? ar : en);
  const [data, setData] = useState(null);
  const [health, setHealth] = useState(null);
  const [hooks, setHooks] = useState(null);
  const [log, setLog] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState("");
  const [fee, setFee] = useState({ feePayer: "owner", feePct: "0" });
  const [edit, setEdit] = useState(null); // { id, name, exempt, monthly, months }
  const [secret, setSecret] = useState("");
  const [cancelAsk, setCancelAsk] = useState(null);
  const [query, setQuery] = useState("");
  const [linkFor, setLinkFor] = useState(null); // { id, term, lang, url }

  const ok = (text) => { setMsg({ kind: "ok", text }); setTimeout(() => setMsg(null), 3500); };
  const bad = (e) => setMsg({ kind: "err", text: e.message || String(e) });

  const load = useCallback(async () => {
    try {
      const [o, h] = await Promise.all([
        call("GET", "/api/billing/mamo/overview", null, lang),
        call("GET", "/api/billing/mamo/health", null, lang).catch(() => null),
      ]);
      setData(o);
      setHealth(h);
      setFee({ feePayer: o.settings?.feePayer || "owner", feePct: String(o.settings?.feePct ?? 0) });
    } catch (e) { bad(e); }
  }, [lang]);
  useEffect(() => { load(); }, [load]);

  async function run(key, fn, done) {
    setBusy(key); setMsg(null);
    try { await fn(); if (done) ok(done); } catch (e) { bad(e); } finally { setBusy(""); }
  }

  const saveFee = () => run("fee", async () => {
    await call("PUT", "/api/billing/mamo/settings", { feePayer: fee.feePayer, feePct: Number(fee.feePct) || 0 }, lang);
    await load();
  }, L("Fee setting saved.", "انحفظ إعداد الرسوم."));

  const saveCompany = () => run("company", async () => {
    await call("PUT", `/api/billing/mamo/companies/${edit.id}`, {
      billing_exempt: !!edit.exempt,
      custom_monthly: edit.monthly === "" ? null : Number(edit.monthly),
      custom_months: edit.months === "" ? null : Number(edit.months),
    }, lang);
    setEdit(null);
    await load();
  }, L("Company billing saved.", "انحفظت فوترة الشركة."));

  const loadHooks = () => run("hooks", async () => {
    const [w, l] = await Promise.all([
      call("GET", "/api/billing/mamo/webhooks", null, lang),
      call("GET", "/api/billing/mamo/webhook-log", null, lang),
    ]);
    setHooks(w.webhooks || []);
    setLog(l.log || []);
  });

  const registerHook = () => run("register", async () => {
    const r = await call("POST", "/api/billing/mamo/webhooks", {}, lang);
    setSecret(r.signing_secret || "");
    const w = await call("GET", "/api/billing/mamo/webhooks", null, lang);
    setHooks(w.webhooks || []);
  }, L("Webhook registered.", "انسجّل الـwebhook."));

  const deleteHook = (id) => run(`del-${id}`, async () => {
    await call("DELETE", `/api/billing/mamo/webhooks/${encodeURIComponent(id)}`, null, lang);
    const w = await call("GET", "/api/billing/mamo/webhooks", null, lang);
    setHooks(w.webhooks || []);
  }, L("Webhook removed.", "انشال الـwebhook."));

  const makeLink = () => run("link", async () => {
    const r = await call("POST", `/api/billing/mamo/companies/${linkFor.id}/link`, { term: linkFor.term, lang: linkFor.lang }, lang);
    setLinkFor((x) => ({ ...x, url: r.url, reused: !!r.reused }));
    await load();
  });

  const reconcile = (subId) => run(`rec-${subId}`, async () => {
    const r = await call("POST", `/api/billing/mamo/subscriptions/${subId}/reconcile`, {}, lang);
    await load();
    ok(L(`Checked with Mamo — ${r.applied || 0} new payment(s) applied.`, `تم الفحص مع Mamo — انطبّق ${r.applied || 0} دفعة جديدة.`));
  });

  const cancelSub = (subId) => run(`can-${subId}`, async () => {
    await call("POST", `/api/billing/mamo/subscriptions/${subId}/cancel`, { reason: "cancelled by the owner" }, lang);
    setCancelAsk(null);
    await load();
  }, L("Subscription cancelled at Mamo.", "انلغى الاشتراك عند Mamo."));

  const companies = (data?.companies || []).filter((c) => !query.trim() || String(c.name).toLowerCase().includes(query.trim().toLowerCase()));
  const statusLabel = (s) => ({
    active: L("Active", "فعّال"), past_due: L("Payment failed", "فشل الدفع"), completed: L("Completed", "منتهي"),
    scheduled: L("Scheduled", "محجوز"), pending: L("Waiting", "بالانتظار"),
  }[s] || s);
  const offerLabel = (k) => ({
    exempt: L("⭐ Exempt", "⭐ معفاة"), custom: L("Custom package", "باقة مخصصة"),
    contact: L("Needs a custom package", "بحاجة باقة مخصصة"), standard: L("Single branch", "فرع واحد"),
  }[k] || k);

  return (
    <div style={ui.page} dir={dir}>
      <PageHeader
        eyebrow="MAMO"
        title={L("Card subscriptions", "الاشتراكات بالبطاقة")}
        subtitle={L("Monthly card billing through Mamo: 300 AED/month on 12 months, 350 AED/month on 6 months, one branch. More branches = a custom package you set here.",
          "الدفع الشهري بالبطاقة عبر Mamo: 300 درهم/شهر لالتزام 12 شهر، 350 درهم/شهر لالتزام 6 شهور، لفرع واحد. أكتر من فرع = باقة مخصصة بتحددها من هون.")}
        actions={<Button onClick={load} disabled={!!busy}>↻ {L("Refresh", "تحديث")}</Button>}
      />
      <StatusMessage message={msg} />

      <ConfirmModal
        open={!!cancelAsk}
        title={L("Cancel this card subscription?", "إلغاء اشتراك البطاقة؟")}
        body={L("Mamo stops charging the card. The company keeps what it already paid for; nothing is refunded here.",
          "Mamo بيوقف الخصم عن البطاقة. الشركة بتضل على الفترة اللي دفعتها؛ ما في استرجاع من هون.")}
        confirmText={L("Cancel subscription", "ألغِ الاشتراك")}
        cancelText={L("Keep it", "خلّيه")}
        onConfirm={() => cancelSub(cancelAsk)}
        onCancel={() => setCancelAsk(null)}
      />

      {/* Setup */}
      <div style={ui.card}>
        <h3 style={{ margin: "0 0 10px", fontWeight: 900 }}>⚙️ {L("Setup", "الإعداد")}</h3>
        {!health ? <div>…</div> : (
          <div style={{ display: "grid", gap: 6 }}>
            <Row ok={health.configured} text={health.configured ? L("API key is set", "مفتاح الـAPI محطوط") : L("MAMO_API_KEY is missing on Render", "MAMO_API_KEY ناقص على Render")} />
            <Row ok={health.production} warn text={health.production ? L("Production — real money", "إنتاج — مصاري حقيقية") : L("Sandbox — test cards only", "Sandbox — بطاقات تجريبية بس")} sub={health.baseUrl} />
            {health.configured && <Row ok={!!health.account} text={health.account ? L(`Mamo answers: ${health.account.business_name || health.account.name || "account OK"}`, `Mamo بيرد: ${health.account.business_name || health.account.name || "الحساب تمام"}`) : L(`Mamo refused the key (${health.error || "?"})`, `Mamo رفض المفتاح (${health.error || "?"})`)} />}
            <Row ok={health.webhookAuthSet} text={L("MAMO_WEBHOOK_AUTH", "MAMO_WEBHOOK_AUTH")} sub={health.webhookAuthSet ? L("set", "محطوط") : L("not set", "مش محطوط")} />
            <Row ok={health.webhookSecretSet} text={L("MAMO_WEBHOOK_SECRET", "MAMO_WEBHOOK_SECRET")} sub={health.webhookSecretSet ? L("set", "محطوط") : L("not set — register the webhook, then put the secret on Render", "مش محطوط — سجّل الـwebhook وحط السر على Render")} />
            <div style={{ color: "#475569", direction: "ltr", textAlign: dir === "rtl" ? "right" : "left" }}>Webhook: {health.webhookUrl || L("(set API_PUBLIC_URL)", "(حط API_PUBLIC_URL)")}</div>
          </div>
        )}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <Button onClick={loadHooks} disabled={!!busy || !health?.configured}>{L("Show webhooks + log", "اعرض الـwebhooks والسجل")}</Button>
          <Button tone="primary" onClick={registerHook} disabled={!!busy || !health?.configured || !health?.webhookUrl}>{L("Register webhook", "سجّل الـwebhook")}</Button>
        </div>
        {secret && (
          <div style={{ ...ui.subtleCard, marginTop: 12, borderColor: "#f59e0b", background: "#fffbeb" }}>
            <b>🔑 {L("Signing secret — shown only now. Put it on Render as MAMO_WEBHOOK_SECRET, then redeploy.", "سر التوقيع — بيبين هلّق بس. حطه على Render باسم MAMO_WEBHOOK_SECRET وأعد النشر.")}</b>
            <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center", flexWrap: "wrap" }}>
              <code style={{ direction: "ltr", background: "#fff", padding: "6px 10px", borderRadius: 6, wordBreak: "break-all" }}>{secret}</code>
              <Button onClick={() => navigator.clipboard?.writeText(secret).then(() => ok(L("Copied.", "انسخ.")))}>{L("Copy", "نسخ")}</Button>
              <Button tone="muted" onClick={() => setSecret("")}>{L("Done", "خلصت")}</Button>
            </div>
          </div>
        )}
        {hooks && (
          <div style={{ marginTop: 12, display: "grid", gap: 6 }}>
            {hooks.length === 0 && <div style={{ color: "#92400e" }}>{L("No webhook registered at Mamo.", "ما في webhook مسجّل عند Mamo.")}</div>}
            {hooks.map((h) => (
              <div key={h.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <code style={{ direction: "ltr" }}>{h.url}</code>
                <span style={{ color: "#64748b" }}>{(h.enabled_events || []).length} {L("events", "أحداث")}</span>
                <Button tone="muted" onClick={() => deleteHook(h.id)} disabled={!!busy}>{L("Remove", "شيل")}</Button>
              </div>
            ))}
          </div>
        )}
        {log && (
          <details style={{ marginTop: 10 }}>
            <summary style={{ cursor: "pointer", fontWeight: 800 }}>{L(`Webhook log (${log.length})`, `سجل الـwebhook (${log.length})`)}</summary>
            <div style={{ display: "grid", gap: 4, marginTop: 6, direction: "ltr" }}>
              {log.map((r) => (
                <div key={r.id} style={{ display: "flex", gap: 10, flexWrap: "wrap", color: r.verified ? "#0f172a" : "#991b1b" }}>
                  <span>{new Date(r.received_at).toLocaleString("en-GB", { timeZone: "Asia/Dubai" })}</span>
                  <b>{r.event_type || "—"}</b>
                  <span>{r.mamo_payment_id || ""}</span>
                  <span>{r.company_id ? `#${r.company_id}` : ""}</span>
                  <span>{r.verified ? "✓" : "✗"} {r.outcome}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

      {/* Fee */}
      <div style={ui.card}>
        <h3 style={{ margin: "0 0 10px", fontWeight: 900 }}>💳 {L("Card processing fee", "رسوم معالجة البطاقة")}</h3>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="radio" checked={fee.feePayer === "owner"} onChange={() => setFee((f) => ({ ...f, feePayer: "owner" }))} />
            {L("INSPECT PRO pays it", "على INSPECT PRO")}
          </label>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="radio" checked={fee.feePayer === "customer"} onChange={() => setFee((f) => ({ ...f, feePayer: "customer" }))} />
            {L("The customer pays it", "على العميل")}
          </label>
          {fee.feePayer === "customer" && (
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input type="number" min="0" max="5" step="0.1" value={fee.feePct} onChange={(e) => setFee((f) => ({ ...f, feePct: e.target.value }))} style={{ ...ui.input, width: 100 }} />
              %
            </label>
          )}
          <Button tone="primary" onClick={saveFee} disabled={!!busy}>{L("Save", "حفظ")}</Button>
        </div>
        <div style={{ color: "#64748b", marginTop: 8 }}>
          {L("Applies to new checkouts only. State it in the contract when the customer pays it.", "بينطبق على الاشتراكات الجديدة بس. لازم ينذكر بالعقد إذا كان على العميل.")}
        </div>
      </div>

      {/* Companies */}
      <div style={ui.card}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 10 }}>
          <h3 style={{ margin: 0, fontWeight: 900, flex: "1 1 auto" }}>🏢 {L("Companies", "الشركات")}</h3>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={L("Search…", "بحث…")} style={{ ...ui.input, width: 220 }} />
        </div>
        {!data ? <div>…</div> : (
          <div className="bpx-cards" style={{ display: "grid", gap: 12 }}>
            {companies.map((c) => {
              const cur = c.current;
              const [fg, bg] = SUB[cur?.status] || ["#475569", "#f1f5f9"];
              const editing = edit?.id === c.id;
              return (
                <div key={c.id} style={{ ...ui.subtleCard, marginBottom: 0 }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <b>{c.name}</b>
                    <span style={{ color: "#64748b" }}>#{c.id} · {c.branches || 1} {L("branch(es)", "فرع")}</span>
                    <Chip fg="#5b21b6" bg="#ede9fe" text={offerLabel(c.offer)} />
                    {cur && <Chip fg={fg} bg={bg} text={`${statusLabel(cur.status)} · ${cur.payments_count}/${cur.months}`} />}
                    {(c.pending || c.renewal?.status === "pending") && <Chip fg="#92400e" bg="#fffbeb" text={L("Link sent — not paid yet", "رابط مبعوت — لسا ما دفع")} />}
                    {!c.billing_exempt && !cur && !c.pending && <Chip fg="#475569" bg="#f1f5f9" text={L("Not subscribed by card", "مش مشترك بالبطاقة")} />}
                    {c.renew?.open && !(c.renewal && c.renewal.status !== "pending") && <Chip fg="#0369a1" bg="#e0f2fe" text={L(`🔁 Renewal due — send the link (${c.renew.daysLeft} days left)`, `🔁 وقت التجديد — ابعت الرابط (باقي ${c.renew.daysLeft} يوم)`)} />}
                    {c.read_only && <Chip fg="#991b1b" bg="#fef2f2" text={L("🔒 Read-only", "🔒 قراءة فقط")} />}
                    {c.is_trial && <Chip fg="#92400e" bg="#fef3c7" text={L("Trial", "تجريبية")} />}
                  </div>
                  <div style={{ color: "#475569", marginTop: 6, display: "flex", gap: 14, flexWrap: "wrap" }}>
                    <span>📅 {L("Paid until", "مدفوع لغاية")} {c.end_date ? fmtDate(c.end_date) : "—"}</span>
                    {c.custom_monthly ? <span>{L("Custom", "مخصصة")}: {fmtMoney(c.custom_monthly)} × {c.custom_months}</span> : null}
                    {cur && <span>{fmtMoney(cur.monthly_amount, cur.currency)} / {L("mo", "شهر")} · {L("ends", "بتنتهي")} {fmtDate(cur.commitment_end)}</span>}
                    {cur?.next_payment_date && <span>{L("next", "الجاي")} {fmtDate(cur.next_payment_date)}</span>}
                    {c.renewal && <span>🔁 {L("renewal", "تجديد")}: {statusLabel(c.renewal.status)}</span>}
                    {c.pastDueDays > 0 && <span style={{ color: "#991b1b" }}>⚠️ {L(`${c.pastDueDays} days past due`, `متأخر ${c.pastDueDays} يوم`)}</span>}
                  </div>
                  {cur?.last_error && cur.status === "past_due" && <div style={{ color: "#991b1b", marginTop: 4 }}>{cur.last_error}</div>}

                  {linkFor?.id === c.id && (
                    <LinkPanel c={c} st={linkFor} setSt={setLinkFor} busy={busy} onMake={makeLink} L={L} onCopied={() => ok(L("Link copied.", "انسخ الرابط."))} />
                  )}

                  {editing ? (
                    <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
                      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <input type="checkbox" checked={!!edit.exempt} onChange={(e) => setEdit((x) => ({ ...x, exempt: e.target.checked }))} />
                        {L("Billing exempt (never asked to pay, never read-only)", "معفاة من الدفع (ما بينطلب منها دفع وما بتصير قراءة فقط)")}
                      </label>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        <span>{L("Custom package:", "باقة مخصصة:")}</span>
                        <input type="number" min="2" step="any" value={edit.monthly} placeholder={L("AED / month", "درهم / شهر")}
                          onChange={(e) => setEdit((x) => ({ ...x, monthly: e.target.value }))} style={{ ...ui.input, width: 150 }} />
                        <span>×</span>
                        <input type="number" min="1" max="36" step="1" value={edit.months} placeholder={L("months", "أشهر")}
                          onChange={(e) => setEdit((x) => ({ ...x, months: e.target.value }))} style={{ ...ui.input, width: 110 }} />
                      </div>
                      <div style={{ color: "#64748b" }}>{L("Empty = the standard single-branch packages (one branch only).", "فاضي = الباقات العادية لفرع واحد (لفرع واحد بس).")}</div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <Button tone="primary" onClick={saveCompany} disabled={!!busy}>{L("Save", "حفظ")}</Button>
                        <Button onClick={() => setEdit(null)}>{L("Cancel", "إلغاء")}</Button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
                      {!c.billing_exempt && linkFor?.id !== c.id && (
                        <Button tone="primary" disabled={!!busy || !data.configured}
                          onClick={() => setLinkFor({ id: c.id, term: c.offer === "custom" ? "custom" : "12", lang: "ar", url: (c.pending || (c.renewal?.status === "pending" ? c.renewal : null))?.payment_url || "" })}>
                          🔗 {L("Payment link", "رابط دفع")}
                        </Button>
                      )}
                      <Button onClick={() => setEdit({ id: c.id, exempt: !!c.billing_exempt, monthly: c.custom_monthly ?? "", months: c.custom_months ?? "" })} disabled={!!busy}>
                        {L("Billing settings", "إعدادات الفوترة")}
                      </Button>
                      {(cur || c.pending) && (
                        <Button onClick={() => reconcile((cur || c.pending).id)} disabled={!!busy}>
                          {busy === `rec-${(cur || c.pending).id}` ? "…" : L("Check with Mamo", "افحص مع Mamo")}
                        </Button>
                      )}
                      {cur && ["active", "past_due"].includes(cur.status) && (
                        <Button tone="danger" onClick={() => setCancelAsk(cur.id)} disabled={!!busy}>{L("Cancel subscription", "ألغِ الاشتراك")}</Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* Make (or re-show) the payment link for one company, then send it. */
function LinkPanel({ c, st, setSt, busy, onMake, L, onCopied }) {
  const ar = st.lang === "ar";
  const terms = c.offer === "custom"
    ? [{ id: "custom", label: L(`Custom: ${fmtMoney(c.custom_monthly)} × ${c.custom_months} months`, `مخصصة: ${fmtMoney(c.custom_monthly)} × ${c.custom_months} شهر`) }]
    : [{ id: "12", label: L("12 months × 300 AED", "12 شهر × 300 درهم") }, { id: "6", label: L("6 months × 350 AED", "6 شهور × 350 درهم") }];
  const message = ar
    ? `مرحباً${c.contact_name ? ` ${c.contact_name}` : ""}،\nهذا رابط الدفع لاشتراك INSPECT PRO (${c.name}). الدفعة شهرية بالبطاقة وتُخصم تلقائياً كل شهر:\n${st.url}`
    : `Hello${c.contact_name ? ` ${c.contact_name}` : ""},\nHere is the payment link for your INSPECT PRO subscription (${c.name}). It is charged monthly by card, automatically:\n${st.url}`;
  const phone = String(c.contact_phone || "").replace(/\D/g, "").replace(/^00/, "").replace(/^0(5\d{8})$/, "971$1");
  const copy = () => navigator.clipboard?.writeText(st.url).then(onCopied).catch(() => {});
  return (
    <div style={{ ...ui.subtleCard, background: "#f0fdfa", borderColor: "#99f6e4", marginTop: 10, marginBottom: 0, display: "grid", gap: 10 }}>
      <b>🔗 {L("Payment link to send", "رابط دفع للإرسال")}</b>
      {c.offer === "contact" ? (
        <div style={{ color: "#92400e" }}>{L("More than one branch: set a custom package first (Billing settings).", "أكتر من فرع: حدّد باقة مخصصة أول (إعدادات الفوترة).")}</div>
      ) : (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {terms.map((t) => (
              <Button key={t.id} tone={st.term === t.id ? "primary" : "secondary"} onClick={() => setSt((x) => ({ ...x, term: t.id, url: "" }))}>{t.label}</Button>
            ))}
            <select value={st.lang} onChange={(e) => setSt((x) => ({ ...x, lang: e.target.value }))} style={{ ...ui.input, width: 150 }}>
              <option value="ar">{L("Page in Arabic", "الصفحة بالعربي")}</option>
              <option value="en">{L("Page in English", "الصفحة بالإنجليزي")}</option>
            </select>
          </div>
          {!st.url && (
            <div style={{ display: "flex", gap: 8 }}>
              <Button tone="primary" onClick={onMake} disabled={!!busy}>{busy === "link" ? "…" : L("Create the link", "اعمل الرابط")}</Button>
              <Button onClick={() => setSt(null)}>{L("Close", "سكّر")}</Button>
            </div>
          )}
        </>
      )}
      {st.url && (
        <>
          <code style={{ direction: "ltr", background: "#fff", padding: "6px 10px", borderRadius: 6, wordBreak: "break-all" }}>{st.url}</code>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button tone="primary" onClick={copy}>📋 {L("Copy", "نسخ")}</Button>
            <a href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
              <Button>💬 WhatsApp{phone ? "" : L(" (pick the number)", " (اختار الرقم)")}</Button>
            </a>
            {c.contact_email && (
              <a href={`mailto:${c.contact_email}?subject=${encodeURIComponent("INSPECT PRO — payment link")}&body=${encodeURIComponent(message)}`} style={{ textDecoration: "none" }}>
                <Button>✉️ {L("E-mail", "إيميل")}</Button>
              </a>
            )}
            <Button onClick={() => setSt(null)}>{L("Close", "سكّر")}</Button>
          </div>
          <div style={{ color: "#64748b" }}>
            {L("When the customer pays, the invoice and the paid-until date update by themselves. An unpaid link expires after 3 days.",
              "لما العميل يدفع، الفاتورة وتاريخ \"مدفوع لغاية\" بيتحدّثوا لحالهم. الرابط اللي ما بينْدفع بينتهي بعد 3 أيام.")}
          </div>
        </>
      )}
      {c.offer === "contact" && <div><Button onClick={() => setSt(null)}>{L("Close", "سكّر")}</Button></div>}
    </div>
  );
}

function Row({ ok, warn, text, sub }) {
  const color = ok ? "#166534" : warn ? "#92400e" : "#991b1b";
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
      <b style={{ color }}>{ok ? "✓" : warn ? "⚠" : "✗"}</b>
      <span style={{ fontWeight: 800 }}>{text}</span>
      {sub ? <span style={{ color: "#64748b", direction: "ltr" }}>{sub}</span> : null}
    </div>
  );
}

function Chip({ fg, bg, text }) {
  return <span style={{ padding: "2px 10px", borderRadius: 999, fontWeight: 800, color: fg, background: bg }}>{text}</span>;
}
