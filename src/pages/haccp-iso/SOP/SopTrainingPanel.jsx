// src/pages/haccp-iso/SOP/SopTrainingPanel.jsx
// "Internal training" panel inside the SOP viewer. The internal training
// programme is the ONLY training record: this panel reads the training
// sessions of the trainings linked to the document (sopTrainingLinks.js) and
// shows who is trained, who has expired, and opens the training reference.
// Nothing is typed or saved here.
import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import {
  REPORTS_URL, TYPE as TRAINING_SESSION_TYPE, fetchJson, normalizeToArray,
  safeModule, safeDate, getModuleName, getModuleSettings,
} from "../../training/TrainingSessionsList.helpers";
import {
  loadTrainingCatalog, catalogModules, catalogContent, catalogQuestions, catalogLinks,
} from "../../training/trainingCatalog";
import { GAP_TRAININGS_AR, TRAINING_GOVERNING_SOP } from "./sopTrainingLinks";
import { addMonthsClamped } from "../../../utils/dateMath";

const TrainingReferenceModal = lazy(() => import("../../training/TrainingReferenceModal"));

const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();

// One fetch of the session list per page visit, shared by every SOP opened.
let sessionsPromise = null;
function loadSessions() {
  if (!sessionsPromise) {
    sessionsPromise = fetchJson(`${REPORTS_URL}?type=${encodeURIComponent(TRAINING_SESSION_TYPE)}`)
      .then(normalizeToArray)
      .catch((e) => { sessionsPromise = null; throw e; });
  }
  return sessionsPromise;
}

function addMonths(iso, months) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return addMonthsClamped(d, months).toISOString().slice(0, 10);
}

/** Per-module figures from the training sessions. */
function statsFor(mod, rows) {
  const today = new Date().toISOString().slice(0, 10);
  const months = getModuleSettings(mod).validityMonths;
  const people = new Map(); // person → latest PASS date
  let sessions = 0;
  let last = "";
  for (const r of rows) {
    if (norm(safeModule(r)) !== norm(mod)) continue;
    sessions++;
    const date = safeDate(r);
    if (date > last) last = date;
    for (const p of Array.isArray(r?.payload?.participants) ? r.payload.participants : []) {
      if (String(p?.result || "").toUpperCase() !== "PASS") continue;
      const key = String(p.employeeId || "").trim() ? `e:${String(p.employeeId).trim()}` : `n:${norm(p.name)}`;
      if (key === "n:") continue;
      if (!people.has(key) || date > people.get(key)) people.set(key, date);
    }
  }
  let valid = 0;
  let expired = 0;
  for (const d of people.values()) {
    if (d && addMonths(d, months) >= today) valid++;
    else expired++;
  }
  return { sessions, last, valid, expired, months };
}

function Pill({ bg, color, children }) {
  return (
    <span style={{ padding: "4px 10px", borderRadius: 999, background: bg, color, fontSize: 12, fontWeight: 900, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

export default function SopTrainingPanel({ sop, isAr, go }) {
  const L = (en, ar) => (isAr ? ar : en);
  const lang = isAr ? "ar" : "en";
  const mods = sop.trainings || [];
  const [rows, setRows] = useState(null);
  const [known, setKnown] = useState(null);
  const [error, setError] = useState("");
  const [refMod, setRefMod] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([loadTrainingCatalog().catch(() => null), loadSessions()])
      .then(([, list]) => {
        if (!alive) return;
        setRows(list);
        setKnown(new Set(catalogModules().map(norm)));
      })
      .catch((e) => { if (alive) setError(e?.message || String(e)); });
    return () => { alive = false; };
  }, []);

  const stats = useMemo(() => {
    if (!rows) return {};
    return Object.fromEntries(mods.map((m) => [m, statsFor(m, rows)]));
  }, [rows, mods]);

  const nameOf = (m) => {
    const n = getModuleName(m, lang);
    return isAr && n === m && GAP_TRAININGS_AR[m] ? GAP_TRAININGS_AR[m] : n;
  };

  const box = {
    border: "1px solid rgba(14,165,233,0.30)", borderRadius: 14, padding: 16, marginBottom: 22,
    background: "linear-gradient(135deg,rgba(14,165,233,0.06),rgba(34,197,94,0.05))",
  };
  const btn = (primary) => ({
    padding: "7px 12px", borderRadius: 9, cursor: "pointer", fontSize: 12, fontWeight: 900, fontFamily: "inherit",
    border: primary ? "1px solid #0369a1" : "1px solid #cbd5e1",
    background: primary ? "#0369a1" : "#fff", color: primary ? "#fff" : "#0f172a",
  });

  const header = (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
      <span style={{ fontSize: 20 }} aria-hidden="true">🎓</span>
      <div style={{ fontSize: 18, fontWeight: 950, color: "#0369a1" }}>{L("Internal training", "التدريب الداخلي")}</div>
      <div style={{ fontSize: 12, fontWeight: 800, color: "#64748b" }}>
        {L("Training evidence for this procedure comes only from the internal training records.",
          "دليل التدريب لهذا الإجراء يُؤخذ من سجلات التدريب الداخلي فقط.")}
      </div>
    </div>
  );

  if (sop.id === TRAINING_GOVERNING_SOP) {
    return (
      <div style={box}>
        {header}
        <div style={{ fontSize: 14, fontWeight: 800, color: "#1e293b", marginBottom: 10 }}>
          {L("This procedure governs the internal training programme itself: plans, sessions, quizzes and certificates live in the Training module.",
            "هذا الإجراء يحكم برنامج التدريب الداخلي نفسه: الخطط والجلسات والاختبارات والشهادات موجودة في قسم التدريب.")}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" style={btn(true)} onClick={() => go("/training")}>🎓 {L("Open Training", "فتح التدريب")}</button>
          <button type="button" style={btn(false)} onClick={() => go("/training/annual-plan")}>🗓 {L("Annual plan", "الخطة السنوية")}</button>
          <button type="button" style={btn(false)} onClick={() => go("/training/gap-analysis")}>📊 {L("Gap analysis", "تحليل الفجوات")}</button>
        </div>
      </div>
    );
  }

  if (!mods.length) return null;

  return (
    <div style={box}>
      {header}
      {error && (
        <div style={{ color: "#991b1b", fontWeight: 800, fontSize: 12, marginBottom: 8 }}>
          {L("Could not load training records", "تعذّر تحميل سجلات التدريب")}: {error}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))", gap: 12 }}>
        {mods.map((m) => {
          const s = stats[m];
          const missing = known && !known.has(norm(m));
          return (
            <div key={m} style={{ background: "#fff", border: "1px solid #dbeafe", borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: 16, fontWeight: 950, color: "#071b2d", marginBottom: 8 }}>{nameOf(m)}</div>
              {missing ? (
                <div style={{ fontSize: 12, fontWeight: 800, color: "#92400e", background: "#fef3c7", borderRadius: 8, padding: "8px 10px", lineHeight: 1.6 }}>
                  {L("Not in Training Admin yet. Import docs/training-imports/sop-gap-trainings.json from Training Admin → Restore.",
                    "غير موجود في إدارة التدريب بعد. استورد الملف docs/training-imports/sop-gap-trainings.json من إدارة التدريب ← استعادة.")}
                </div>
              ) : (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                  {!s ? <Pill bg="#f1f5f9" color="#64748b">…</Pill> : (
                    <>
                      <Pill bg="#e0f2fe" color="#075985">{s.sessions} {L("sessions", "جلسة")}</Pill>
                      <Pill bg="#dcfce7" color="#166534">✓ {s.valid} {L("trained (valid)", "مدرَّب (ساري)")}</Pill>
                      {s.expired > 0 && <Pill bg="#fee2e2" color="#991b1b">⟳ {s.expired} {L("expired", "منتهي")}</Pill>}
                      <Pill bg="#f1f5f9" color="#334155">{L("Last", "آخر جلسة")}: {s.last || "—"}</Pill>
                      <Pill bg="#f1f5f9" color="#334155">{L("Refresher every", "تجديد كل")} {s.months} {L("months", "شهر")}</Pill>
                    </>
                  )}
                </div>
              )}
              {!missing && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" style={btn(true)} onClick={() => setRefMod(m)}>📖 {L("Training reference", "مرجع التدريب")}</button>
                  <button type="button" style={btn(false)} onClick={() => go("/training/sessions")}>🗂 {L("Sessions", "الجلسات")}</button>
                  <button type="button" style={btn(false)} onClick={() => go("/training/create")}>➕ {L("New session", "جلسة جديدة")}</button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {refMod && (
        <Suspense fallback={null}>
          <TrainingReferenceModal
            open
            onClose={() => setRefMod("")}
            moduleName={refMod}
            details={catalogContent(refMod)}
            quickCheckQuestions={catalogQuestions(refMod)}
            links={catalogLinks(refMod)}
          />
        </Suspense>
      )}
    </div>
  );
}

/** The document's own "Training & Competence" section, generated from the links. */
export function trainingSection(sop, isAr) {
  const mods = sop.trainings || [];
  if (!mods.length || sop.id === TRAINING_GOVERNING_SOP) return null;
  const nums = (sop.sections || []).map((s) => parseInt(String(s.heading || ""), 10)).filter(Number.isFinite);
  const n = (nums.length ? Math.max(...nums) : 0) + 1;
  const names = mods.map((m) => {
    const ar = getModuleName(m, "ar");
    return isAr ? (ar === m && GAP_TRAININGS_AR[m] ? GAP_TRAININGS_AR[m] : ar) : getModuleName(m, "en");
  }).join(" · ");
  return isAr ? {
    heading: `${n}. التدريب والكفاءة`,
    content: `• التدريب الداخلي المرتبط بهذا الإجراء: ${names}.\n• من يتدرب: كل موظف يؤدي أو يشرف على الأنشطة الواردة في هذا الإجراء، قبل أن يعمل منفرداً.\n• التجديد: عند انتهاء صلاحية شهادة التدريب (تُحدد لكل تدريب في إدارة التدريب) وعند صدور إصدار جديد من هذا الإجراء.\n• الدليل: سجلات جلسات التدريب الداخلي ونتائج الاختبارات (قسم التدريب) — لا يُحفظ نموذج تدريب منفصل داخل هذا الإجراء.`,
  } : {
    heading: `${n}. Training & Competence`,
    content: `• Internal training linked to this procedure: ${names}.\n• Who: every employee who performs or supervises the activities in this procedure, before working alone.\n• Refresher: when the training certificate expires (validity set per training in Training Admin) and whenever this procedure gets a new revision.\n• Evidence: internal training session records and quiz results (Training module) — no separate training form is kept in this procedure.`,
  };
}
