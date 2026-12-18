// src/pages/monitor/branches/ftr1/FTR1TastingPhone.jsx
// 📱 /monitor/ftr1-tasting/:date — opened from the tasting sheet's QR.
// A taster enters name + employee number and scores every product of that
// day's sheet 1–5 per sense. Each taster is their own record
// (VOTE_TYPE, reportDate "<date>#<empNo>"), written with the date-keyed PUT:
// two tasters never touch the same row, and the same taster sending twice
// updates their own row. EN / AR follows the account language.
import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import API_BASE from "../../../../config/api";
import { useLangState, hideSectionLangToggle } from "../../../../utils/appLang";
import { useStaffDirectory, normalizeEmpNo } from "../_shared/staffRegistry";
import { makeEmployeeFinder } from "./ftr1Signatures";
import { getReportRowByDate, listReports } from "../_shared/reportApi";
import {
  tastingSite, SENSES, SCORES, senseName, avgScore, scoreColor, voteReportDate, productKey, dmy, t,
} from "./ftr1Tasting";

const norm = (s) => String(s ?? "").trim();

/* site = a key of TASTING_SITES; App.jsx mounts this page once per truck
   (/monitor/ftr1-tasting/:date, /monitor/ftr2-tasting/:date). */
export default function FTR1TastingPhone({ site = "ftr1" }) {
  const S = tastingSite(site);
  const TASTING_TYPE = S.type;
  const VOTE_TYPE = S.voteType;
  const { date = "" } = useParams();
  const [lang, setLang] = useLangState("ar");
  const ar = lang === "ar";
  const T = t(ar, { b: S.code });

  const directory = useStaffDirectory();
  const find = makeEmployeeFinder(directory.byNo);

  const [sheet, setSheet] = useState({ loading: true, products: [] });
  const [votes, setVotes] = useState([]);
  const [empNo, setEmpNo] = useState(() => { try { return localStorage.getItem("ftr1_taster_empno") || ""; } catch { return ""; } });
  const [typedName, setTypedName] = useState(() => { try { return localStorage.getItem("ftr1_taster_name") || ""; } catch { return ""; } });
  const [scores, setScores] = useState({}); // productKey → { appearance:1..5, …, comment }
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);

  // The day's sheet (its products) + every taster record of that day.
  useEffect(() => {
    if (!validDate) { setSheet({ loading: false, products: [] }); return undefined; }
    let alive = true;
    (async () => {
      try {
        const [row, voteRows] = await Promise.all([
          getReportRowByDate(TASTING_TYPE, date),
          listReports(VOTE_TYPE, { from: date, to: date }).catch(() => []),
        ]);
        if (!alive) return;
        const seen = new Set();
        const products = (row?.payload?.entries || [])
          .map((e) => ({ key: productKey(e.itemCode, e.productName), code: norm(e.itemCode), name: norm(e.productName) }))
          .filter((p) => p.name && !seen.has(p.key) && seen.add(p.key));
        setSheet({ loading: false, products, found: !!row });
        setVotes(voteRows.map((v) => v?.payload || {}).filter((p) => p.date === date));
      } catch (e) {
        console.error(e);
        if (alive) setSheet({ loading: false, products: [], found: false, error: true });
      }
    })();
    return () => { alive = false; };
  }, [date, validDate]);

  const match = find(empNo);
  const name = match ? match.name : typedName;
  const mine = useMemo(
    () => votes.find((v) => normalizeEmpNo(v.empNo) && normalizeEmpNo(v.empNo) === normalizeEmpNo(empNo)) || null,
    [votes, empNo]
  );

  // A taster who already rated gets their scores back (sending again updates them).
  useEffect(() => {
    if (!mine) return;
    const next = {};
    (mine.ratings || []).forEach((r) => { next[r.key] = { ...r.scores, comment: r.comment || "" }; });
    setScores(next);
  }, [mine]);

  const setScore = (pk, sense, v) => setScores((prev) => ({ ...prev, [pk]: { ...(prev[pk] || {}), [sense]: v } }));

  async function send() {
    if (busy) return;
    if (!norm(empNo)) return setMsg({ kind: "err", text: T("needEmp") });
    if (!norm(name)) return setMsg({ kind: "err", text: T("needName") });
    const missing = sheet.products.filter((p) => SENSES.some((s) => !(scores[p.key]?.[s.key] >= 1)));
    if (missing.length) return setMsg({ kind: "err", text: T("needScores", { p: missing.map((p) => p.name).join("، ") }) });

    const payload = {
      reportDate: voteReportDate(date, normalizeEmpNo(empNo) || norm(empNo)),
      date,
      branch: S.code,
      empNo: norm(empNo),
      name: norm(name),
      nameFromDirectory: !!match,
      lang,
      ratings: sheet.products.map((p) => {
        const sc = Object.fromEntries(SENSES.map((s) => [s.key, Number(scores[p.key]?.[s.key]) || null]));
        const avg = avgScore(sc);
        return {
          key: p.key, itemCode: p.code, productName: p.name,
          scores: sc, average: avg == null ? null : Math.round(avg * 100) / 100,
          comment: norm(scores[p.key]?.comment),
        };
      }),
      ratedAt: new Date().toISOString(),
    };
    try {
      setBusy(true);
      setMsg({ kind: "", text: "" });
      const res = await fetch(`${API_BASE}/api/reports`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reporter: S.key, type: VOTE_TYPE, payload }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      try {
        localStorage.setItem("ftr1_taster_empno", norm(empNo));
        if (!match) localStorage.setItem("ftr1_taster_name", norm(typedName));
      } catch {}
      setVotes((prev) => [...prev.filter((v) => normalizeEmpNo(v.empNo) !== normalizeEmpNo(empNo)), payload]);
      setMsg({ kind: "ok", text: T("sent") });
    } catch (e) {
      console.error(e);
      setMsg({ kind: "err", text: T("sendFail") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div dir={ar ? "rtl" : "ltr"} style={S.page}>
      <div style={S.head}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 18 }}>{T("phoneTitle")}</div>
          <div style={{ opacity: 0.85, fontWeight: 700 }}>{S.code} · {dmy(date)}</div>
        </div>
        {!hideSectionLangToggle() && (
          <button type="button" onClick={() => setLang(ar ? "en" : "ar")} style={S.langBtn}>{ar ? "EN" : "ع"}</button>
        )}
      </div>

      {sheet.loading ? (
        <div style={S.card}>⏳ {T("loading")}</div>
      ) : !sheet.found ? (
        <div style={{ ...S.card, ...S.warn }}>{T("noSheet", { d: dmy(date) })}</div>
      ) : !sheet.products.length ? (
        <div style={{ ...S.card, ...S.warn }}>{T("noProducts", { d: dmy(date) })}</div>
      ) : (
        <>
          <div style={S.card}>
            <div style={S.cardTitle}>👤 {T("you")}</div>
            <label style={S.label}>{T("empNo")} *</label>
            <input inputMode="numeric" value={empNo} onChange={(e) => setEmpNo(e.target.value)} placeholder={T("empNoHint")} style={S.input} />
            <label style={S.label}>{T("name")} *</label>
            {match ? (
              <div style={{ ...S.input, background: "#f1f5f9", fontWeight: 800 }} title={T("nameFromDir")}>🔒 {match.name}</div>
            ) : (
              <input value={typedName} onChange={(e) => setTypedName(e.target.value)} placeholder={T("nameHint")} style={S.input} />
            )}
            {mine && <div style={{ ...S.note, marginTop: 8 }}>{T("previous")}</div>}
          </div>

          {sheet.products.map((p, idx) => {
            const sc = scores[p.key] || {};
            const avg = avgScore(sc);
            return (
              <div key={p.key} style={S.card}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                  <div style={S.cardTitle}>{idx + 1}. {p.name}</div>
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
                            style={{ ...S.scoreBtn, ...(on ? { background: scoreColor(o.v), color: "#fff", borderColor: scoreColor(o.v) } : null) }}
                          >
                            <div style={{ fontSize: 17, fontWeight: 900 }}>{o.v}</div>
                            <div style={{ fontSize: 10 }}>{ar ? o.ar : o.en}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <input value={sc.comment || ""} onChange={(e) => setScore(p.key, "comment", e.target.value)} placeholder={T("commentHint")} style={{ ...S.input, marginTop: 10 }} />
              </div>
            );
          })}

          {msg.text && <div style={{ ...S.card, ...(msg.kind === "ok" ? S.ok : S.warn) }}>{msg.text}</div>}
          <button type="button" onClick={send} disabled={busy} style={S.send}>{busy ? T("sending") : T("send")}</button>
        </>
      )}
    </div>
  );
}

const S = {
  page: { maxWidth: 560, margin: "0 auto", padding: 12, color: "#0b1f4d", fontFamily: "inherit" },
  head: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, background: "linear-gradient(135deg,#1d4ed8,#0ea5e9)", color: "#fff", borderRadius: 16, padding: "14px 16px", marginBottom: 12 },
  langBtn: { background: "#fff", color: "#1d4ed8", border: "none", borderRadius: 999, width: 42, height: 42, fontWeight: 900, cursor: "pointer" },
  card: { background: "#fff", border: "1px solid #dbe3f4", borderRadius: 14, padding: 14, marginBottom: 10, boxShadow: "0 2px 8px rgba(15,23,42,.05)" },
  cardTitle: { fontWeight: 900, fontSize: 15 },
  label: { display: "block", fontWeight: 800, fontSize: 13, margin: "10px 0 4px" },
  input: { width: "100%", boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 10, padding: "10px 12px", fontSize: 15 },
  scoreBtn: { border: "1px solid #cbd5e1", background: "#f8fafc", color: "#0f172a", borderRadius: 10, padding: "6px 2px", cursor: "pointer", lineHeight: 1.2 },
  note: { background: "#e0f2fe", color: "#075985", borderRadius: 10, padding: "8px 10px", fontSize: 13, fontWeight: 700 },
  warn: { background: "#fef2f2", color: "#991b1b", fontWeight: 800 },
  ok: { background: "#dcfce7", color: "#166534", fontWeight: 800 },
  send: { width: "100%", background: "#1d4ed8", color: "#fff", border: "none", borderRadius: 14, padding: "14px 16px", fontSize: 16, fontWeight: 900, cursor: "pointer", marginBottom: 24 },
};
