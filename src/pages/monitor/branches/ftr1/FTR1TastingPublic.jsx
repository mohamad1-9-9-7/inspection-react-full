// src/pages/monitor/branches/ftr1/FTR1TastingPublic.jsx
// 📱 /tasting/:site/:date/:k — public food tasting answer page, opened from the
// QR on the day's tasting sheet. No account: the signed link (k) is the key.
// The page shows only the day's product list. A taster enters employee number
// and name, then scores each product 1–5 per sense. The server rebuilds the
// record and refuses a number that is already rated under another name.
// Staff directory, other tasters' ratings and the sheet's checks are never
// loaded here.
import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import API_BASE from "../../../../config/api";
import { tastingSite, SENSES, SCORES, senseName, avgScore, scoreColor, dmy, t } from "./ftr1Tasting";
import { TASTING_PHONE_STYLES as ST } from "./ftr1TastingStyles";

const norm = (s) => String(s ?? "").trim();
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const LINK_BAD = { ar: "هذا الرابط غير صالح أو لم يعد متاحاً.", en: "This link is not valid." };
const ERRORS = {
  EMPLOYEE_ALREADY_RATED: {
    ar: "هذا الرقم الوظيفي سُجّل لتقييم هذا اليوم باسم آخر. يرجى مراجعة فريق الجودة.",
    en: "This employee number already rated this day under another name. Please ask the QA team.",
  },
  bad_employee_no: { ar: "الرقم الوظيفي غير صحيح.", en: "The employee number is not valid." },
  bad_name: { ar: "يرجى كتابة الاسم كاملاً.", en: "Please enter your full name." },
  incomplete_scores: { ar: "يرجى تقييم كل الأصناف في كل الصفات.", en: "Please score every product on every sense." },
  bad_ratings: { ar: "يرجى تقييم كل الأصناف في كل الصفات.", en: "Please score every product on every sense." },
};

export default function FTR1TastingPublic() {
  const { site = "ftr1", date = "", k = "" } = useParams();
  const S = tastingSite(site);
  const [ar, setAr] = useState(true);
  const T = t(ar, { b: S.code });
  const dir = ar ? "rtl" : "ltr";
  const linkValid = DATE_RE.test(date) && /^[A-Za-z0-9_-]{32}$/.test(k);
  const base = `${API_BASE}/api/public/tasting/${encodeURIComponent(site)}/${encodeURIComponent(date)}/${encodeURIComponent(k)}`;

  const [sheet, setSheet] = useState({ loading: true, products: [], error: false });
  const [empNo, setEmpNo] = useState("");
  const [name, setName] = useState("");
  const [scores, setScores] = useState({}); // productKey → { appearance:1..5, …, comment }
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ kind: "", text: "" });

  useEffect(() => {
    if (!linkValid) { setSheet({ loading: false, products: [], error: true }); return undefined; }
    let alive = true;
    (async () => {
      try {
        const res = await fetch(base, { headers: { Accept: "application/json" }, cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!alive) return;
        if (!res.ok) { setSheet({ loading: false, products: [], error: true }); return; }
        setSheet({ loading: false, products: Array.isArray(json.products) ? json.products : [], error: false });
      } catch {
        if (alive) setSheet({ loading: false, products: [], error: true });
      }
    })();
    return () => { alive = false; };
  }, [base, linkValid]);

  const setScore = (pk, sense, v) => setScores((prev) => ({ ...prev, [pk]: { ...(prev[pk] || {}), [sense]: v } }));

  const errText = (code) => {
    const e = ERRORS[code];
    return e ? (ar ? e.ar : e.en) : T("sendFail");
  };

  async function send() {
    if (busy) return;
    if (!norm(empNo)) return setMsg({ kind: "err", text: T("needEmp") });
    if (!norm(name)) return setMsg({ kind: "err", text: T("needName") });
    const missing = sheet.products.filter((p) => SENSES.some((s) => !(scores[p.key]?.[s.key] >= 1)));
    if (missing.length) return setMsg({ kind: "err", text: T("needScores", { p: missing.map((p) => p.name).join("، ") }) });

    try {
      setBusy(true);
      setMsg({ kind: "", text: "" });
      const res = await fetch(`${base}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          empNo: norm(empNo),
          name: norm(name),
          lang: ar ? "ar" : "en",
          ratings: sheet.products.map((p) => ({
            key: p.key,
            scores: Object.fromEntries(SENSES.map((s) => [s.key, Number(scores[p.key]?.[s.key]) || 0])),
            comment: norm(scores[p.key]?.comment),
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setMsg({ kind: "err", text: errText(json?.error) });
      setMsg({ kind: "ok", text: T("sent") });
    } catch {
      setMsg({ kind: "err", text: T("sendFail") });
    } finally {
      setBusy(false);
    }
  }

  const headBar = (
    <div style={ST.head}>
      <div>
        <div style={{ fontWeight: 900, fontSize: 18 }}>{T("phoneTitle")}</div>
        <div style={{ opacity: 0.85, fontWeight: 700 }}>{S.code} · {dmy(date)}</div>
      </div>
      <button type="button" onClick={() => setAr(!ar)} style={ST.langBtn}>{ar ? "EN" : "ع"}</button>
    </div>
  );

  let body;
  if (sheet.loading) {
    body = <div style={ST.card}>⏳ {T("loading")}</div>;
  } else if (sheet.error) {
    body = <div style={{ ...ST.card, ...ST.warn }}>{ar ? LINK_BAD.ar : LINK_BAD.en}</div>;
  } else if (!sheet.products.length) {
    body = <div style={{ ...ST.card, ...ST.warn }}>{T("noProducts", { d: dmy(date) })}</div>;
  } else {
    body = (
      <>
        <div style={ST.card}>
          <div style={ST.cardTitle}>👤 {T("you")}</div>
          <label style={ST.label}>{T("empNo")} *</label>
          <input
            inputMode="numeric"
            value={empNo}
            onChange={(e) => setEmpNo(e.target.value)}
            placeholder={T("empNoHint")}
            autoComplete="off"
            style={ST.input}
          />
          <label style={ST.label}>{T("name")} *</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={T("nameHint")}
            autoComplete="name"
            style={ST.input}
          />
        </div>

        {sheet.products.map((p, idx) => {
          const sc = scores[p.key] || {};
          const avg = avgScore(sc);
          return (
            <div key={p.key} style={ST.card}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                <div style={ST.cardTitle}>{idx + 1}. {p.name}</div>
                {avg != null && <div style={{ fontWeight: 900, color: scoreColor(avg) }}>{avg.toFixed(1)} / 5</div>}
              </div>
              {p.code && <div style={{ fontSize: 12, color: "#64748b", marginBottom: 6 }}>{p.code}</div>}
              {SENSES.map((s) => (
                <div key={s.key} style={{ marginTop: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 4 }}>{senseName(s, ar)}</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>
                    {SCORES.map((o) => {
                      const on = Number(sc[s.key]) === o.v;
                      return (
                        <button
                          key={o.v}
                          type="button"
                          onClick={() => setScore(p.key, s.key, o.v)}
                          title={ar ? o.ar : o.en}
                          style={{ ...ST.scoreBtn, ...(on ? { background: scoreColor(o.v), color: "#fff", borderColor: scoreColor(o.v) } : null) }}
                        >
                          <div style={{ fontSize: 17, fontWeight: 900 }}>{o.v}</div>
                          <div style={{ fontSize: 10 }}>{ar ? o.ar : o.en}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <input
                value={sc.comment || ""}
                onChange={(e) => setScore(p.key, "comment", e.target.value)}
                placeholder={T("commentHint")}
                maxLength={300}
                style={{ ...ST.input, marginTop: 10 }}
              />
            </div>
          );
        })}

        {msg.text && <div style={{ ...ST.card, ...(msg.kind === "ok" ? ST.ok : ST.warn) }}>{msg.text}</div>}
        <button type="button" onClick={send} disabled={busy} style={ST.send}>{busy ? T("sending") : T("send")}</button>
      </>
    );
  }

  return (
    <div dir={dir} style={ST.page}>
      {headBar}
      {body}
    </div>
  );
}
