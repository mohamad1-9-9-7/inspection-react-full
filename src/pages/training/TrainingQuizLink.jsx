import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import html2canvas from "../../utils/html2canvasPlain";
import { QRCodeCanvas } from "qrcode.react";
import { useGlobalLang, getModuleName, quizView, hasUrdu, readUrduPref, writeUrduPref } from "./TrainingSessionsList.helpers";
import { EMPLOYEES } from "../ohc/OHCUpload";
import { notify } from '../../utils/notify';

/* ===== API base (same pattern) ===== */
const API_ROOT_DEFAULT = "https://inspection-server-4nvj.onrender.com";
const API_BASE = String(
  (typeof window !== "undefined" && window.__QCS_API__) ||
    (typeof import.meta !== "undefined" && import.meta.env?.VITE_API_URL) ||
    (typeof process !== "undefined" && process.env?.REACT_APP_API_URL) ||
    API_ROOT_DEFAULT
).replace(/\/$/, "");

/* ===== small helpers ===== */
function norm(s) {
  return String(s ?? "").trim();
}
function makeParticipantKey({ employeeId, name }) {
  const eid = norm(employeeId);
  const nm = norm(name).toLowerCase();
  if (eid) return `emp:${eid}`; // align with backend key style
  if (nm) return `name:${nm}`;
  return "";
}

/* ===== fetch helpers ===== */
async function fetchJson(url, options) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    ...options,
  });

  const txt = await res.text().catch(() => "");
  let data;
  try {
    data = JSON.parse(txt);
  } catch {
    data = txt;
  }

  if (!res.ok) {
    const err = new Error(data?.error || data?.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

async function fetchJsonNoThrow(url, options) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    ...options,
  });

  const txt = await res.text().catch(() => "");
  let data;
  try {
    data = JSON.parse(txt);
  } catch {
    data = txt;
  }
  return { ok: res.ok, status: res.status, data };
}

/* ✅ token is TEXT */
function getInfoEndpoint(token) {
  return `${API_BASE}/api/training-session/by-token/${encodeURIComponent(token)}`;
}
function getSubmitEndpoint(token) {
  return `${API_BASE}/api/training-session/by-token/${encodeURIComponent(token)}/submit`;
}
function getPhoneStatusEndpoint(token) {
  return `${API_BASE}/api/training-session/by-token/${encodeURIComponent(token)}/phone-status`;
}

export default function TrainingQuizLink() {
  const { token } = useParams();

  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState(null);
  // ✅ Unified lang via localStorage (qcs_training_lang) — shared across all training pages
  const [langLower, setLangLower] = useGlobalLang(); // "en" | "ar"
  // Urdu is a quiz-only language, kept beside the shared EN/AR setting.
  const [urdu, setUrdu] = useState(readUrduPref);
  const lang = urdu ? "UR" : (langLower === "ar" ? "AR" : "EN");
  const setLang = (v) => {
    const ur = v === "UR";
    setUrdu(ur); writeUrduPref(ur);
    if (!ur) setLangLower(v === "AR" || v === "ar" ? "ar" : "en");
  };
  const [answers, setAnswers] = useState({});
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState("");

  // ✅ trainee identity fields
  const [pName, setPName] = useState("");
  const [pDesignation, setPDesignation] = useState("");
  const [pEmployeeId, setPEmployeeId] = useState("");
  const [pPhone, setPPhone] = useState("");
  const [phoneOnFile, setPhoneOnFile] = useState(false);

  // ✅ QR helpers
  const qrWrapRef = useRef(null);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    try {
      const u = new URL(window.location.href);
      // رابط نظيف بدون query/hash
      return `${u.origin}${u.pathname}`;
    } catch {
      // fallback
      return window.location.href;
    }
  }, [token]);

  const copyLink = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setMsg("✅ Link copied");
        return;
      }
    } catch (err) { console.warn("TrainingQuizLink.jsx: ignored error", err); }
    // fallback
    try {
      window.prompt("Copy link:", shareUrl);
    } catch (err) { console.warn("TrainingQuizLink.jsx: ignored error", err); }
  };

  const downloadQR = async () => {
    if (!qrWrapRef.current) return;
    try {
      const canvas = await html2canvas(qrWrapRef.current, {
        backgroundColor: "#ffffff",
        scale: 2,
      });
      const png = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = png;
      a.download = `training-quiz-qr-${token || "link"}.png`;
      a.click();
    } catch (e) {
      setMsg(String(e?.message || e));
    }
  };

  const printQR = async () => {
    if (!qrWrapRef.current) return;
    try {
      const canvas = await html2canvas(qrWrapRef.current, {
        backgroundColor: "#ffffff",
        scale: 2,
      });
      const png = canvas.toDataURL("image/png");
      const w = window.open("", "_blank");
      if (!w) {
        setMsg("Popup blocked. Please allow popups to print.");
        return;
      }
      w.document.write(`
        <html>
          <head><title>Print QR</title></head>
          <body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#fff;">
            <img src="${png}" style="max-width:90vw;max-height:90vh;" />
            <script>
              window.onload = function(){ window.focus(); window.print(); };
            </script>
          </body>
        </html>
      `);
      w.document.close();
    } catch (e) {
      setMsg(String(e?.message || e));
    }
  };

  // localStorage key
  const LS_KEY = useMemo(() => `training_participant_${token}`, [token]);

  // ✅ load participant info from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      setPName(norm(obj?.name));
      setPDesignation(norm(obj?.designation));
      setPEmployeeId(norm(obj?.employeeId));
    } catch (err) { console.warn("TrainingQuizLink.jsx: ignored error", err);
      // ignore
     }
  }, [LS_KEY]);

  // ✅ persist participant info
  useEffect(() => {
    try {
      localStorage.setItem(
        LS_KEY,
        JSON.stringify({
          name: norm(pName),
          designation: norm(pDesignation),
          employeeId: norm(pEmployeeId),
        })
      );
    } catch (err) { console.warn("TrainingQuizLink.jsx: ignored error", err);
      // ignore
     }
  }, [LS_KEY, pName, pDesignation, pEmployeeId]);

  const participantKey = useMemo(
    () => makeParticipantKey({ employeeId: pEmployeeId, name: pName }),
    [pEmployeeId, pName]
  );

  // ✅ عند إدخال الرقم الوظيفي نبحث في جدول الموظفين ونعبّي الاسم والمسمى تلقائياً (مثل مبدأ OHC)
  // The number must match the register EXACTLY. An extra or missing character is no
  // match, so the name, designation and phone stay empty until it matches.
  const isRegisteredId = (key) => !!key && Object.prototype.hasOwnProperty.call(EMPLOYEES, key);
  const employeeRegistered = isRegisteredId(norm(pEmployeeId));

  const handleEmployeeIdChange = (v) => {
    setPEmployeeId(v);
    const key = norm(v);
    const emp = isRegisteredId(key) ? EMPLOYEES[key] : null;
    setPName(emp?.name || "");
    setPDesignation(emp?.job || "");
    setPPhone("");
    setPhoneOnFile(false);
  };

  // Once the number matches, ask the server whether a phone is already on file.
  // Only a yes/no comes back; the number itself is never shown on this public page.
  useEffect(() => {
    const key = norm(pEmployeeId);
    if (!token || !isRegisteredId(key)) return;
    let cancelled = false;
    fetch(`${getPhoneStatusEndpoint(token)}?employeeId=${encodeURIComponent(key)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (!cancelled && j?.ok) setPhoneOnFile(!!j.hasPhone); })
      .catch((err) => console.warn("TrainingQuizLink.jsx: phone status failed", err));
    return () => { cancelled = true; };
  }, [pEmployeeId, token]);

  // ✅ tolerate server shapes
  const quiz = useMemo(() => {
    const q =
      info?.quiz ||
      info?.data?.quiz ||
      info?.payload?.quiz ||
      info?.report?.quiz;
    return q || {};
  }, [info]);

  const questions = useMemo(() => {
    const qs = quiz?.questions || info?.questions || [];
    return Array.isArray(qs) ? qs : [];
  }, [quiz, info]);

  const passMark = useMemo(() => {
    const pm = Number(quiz?.passMark ?? 80);
    return Number.isFinite(pm) ? pm : 80;
  }, [quiz]);

  // ========= load session info =========
  const loadedTokenRef = useRef("");

  const loadInfo = async () => {
    setLoading(true);
    setMsg("");
    try {
      const data = await fetchJson(getInfoEndpoint(token));
      setInfo(data);
      // ✅ backend GET no longer returns "alreadySubmitted" per person
      setDone(false);
    } catch (e) {
      setInfo(null);
      setDone(false);
      setMsg(String(e?.message || e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    if (loadedTokenRef.current === token) return;

    loadedTokenRef.current = token;
    setAnswers({});
    setDone(false);
    setMsg("");
    loadInfo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const submit = async () => {
    if (!questions.length) return;

    const name = norm(pName);
    const designation = norm(pDesignation);
    const employeeId = norm(pEmployeeId);

    if (!name) {
      notify(tL("Please enter your name.", "يرجى إدخال الاسم.", "براہ کرم اپنا نام درج کریں۔"));
      return;
    }
    if (!employeeId) {
      notify(tL("Please enter your Employee ID.", "يرجى إدخال الرقم الوظيفي.", "براہ کرم اپنا ملازم نمبر درج کریں۔"));
      return;
    }
    // Registered employee with no phone on file yet: the phone is asked once, here.
    if (employeeRegistered && !phoneOnFile && !norm(pPhone)) {
      notify(tL("Please enter your phone number (first time only).", "يرجى إدخال رقم الهاتف (مرة واحدة فقط).", "براہ کرم اپنا فون نمبر درج کریں (صرف ایک بار)۔"));
      return;
    }

    // validate all answered
    for (let i = 0; i < questions.length; i++) {
      if (typeof answers[i] !== "number") {
        notify(tL(`Please answer question #${i + 1}`, `يرجى الإجابة على السؤال رقم ${i + 1}`, `براہ کرم سوال نمبر ${i + 1} کا جواب دیں`));
        return;
      }
    }

    setSaving(true);
    setMsg("");

    try {
      const arr = questions.map((_, i) => answers[i]);

      // ✅ use no-throw fetch to handle 409 cleanly
      const out = await fetchJsonNoThrow(getSubmitEndpoint(token), {
        method: "POST",
        body: JSON.stringify({
          participant: {
            name,
            designation,
            employeeId,
            ...(employeeRegistered && !phoneOnFile ? { phone: norm(pPhone) } : {}),
          },
          answers: arr,
        }),
      });

      // ✅ ALREADY_SUBMITTED
      if (!out.ok && out.status === 409 && out?.data?.error === "ALREADY_SUBMITTED") {
        const score = out?.data?.score ?? "";
        const result = out?.data?.result ?? "";
        const submittedAt = out?.data?.submittedAt ?? "";

        setDone(true);
        setMsg(
          `✅ Already submitted for this trainee.\nScore: ${score}% — ${result}${
            submittedAt ? `\nSubmitted at: ${submittedAt}` : ""
          }`
        );
        return;
      }

      if (!out.ok) {
        // generic error
        setMsg(String(out?.data?.error || out?.data?.message || `HTTP ${out.status}`));
        return;
      }

      const score = out?.data?.score ?? "";
      const result = out?.data?.result ?? "";

      setDone(true);
      setMsg(tL(`✅ Submitted. Score: ${score}% — ${result}`, `✅ تم الإرسال. النتيجة: ${score}% — ${result === "PASS" ? "ناجح" : result === "FAIL" ? "راسب" : result}`, `✅ جمع ہو گیا۔ نمبر: ${score}% — ${result === "PASS" ? "کامیاب" : result === "FAIL" ? "ناکام" : result}`));
    } catch (e) {
      setMsg(String(e?.message || e));
    } finally {
      setSaving(false);
    }
  };

  const page = {
    minHeight: "100vh",
    background: "linear-gradient(180deg,#f4f8f7 0%,#edf5f3 100%)",
    padding: "14px clamp(12px,2.4vw,28px) 22px",
    fontFamily: "Cairo, Arial, sans-serif",
  };

  const card = {
    maxWidth: 900,
    margin: "0 auto",
    background: "#fff",
    border: "1px solid #dbe4e2",
    borderRadius: 6,
    boxShadow: "0 12px 30px rgba(15,23,42,.06)",
    padding: 16,
  };

  const btn = (active) => ({
    padding: "10px 12px",
    borderRadius: 5,
    border: "1px solid #dbe4e2",
    background: active ? "#0f766e" : "#fff",
    color: active ? "#fff" : "#111827",
    cursor: "pointer",
    fontWeight: 900,
  });

  const inputStyle = {
    width: "100%",
    padding: 12,
    borderRadius: 6,
    border: "1px solid #dbe4e2",
    outline: "none",
    fontWeight: 900,
    background: "#fff",
  };

  // للحقول المعبّأة تلقائياً (اسم/مسمى) — للقراءة فقط، غير قابلة للتعديل
  const readOnlyInputStyle = {
    ...inputStyle,
    background: "#f1f5f9",
    color: "#0f172a",
    cursor: "not-allowed",
  };

  // ✅ tiny translator for quiz UI
  const tL = (en, ar, ur) => (lang === "AR" ? ar : lang === "UR" ? (ur ?? en) : en);
  const isAr = lang === "AR" || lang === "UR"; // right-to-left page

  if (loading) {
    return (
      <div style={page}>
        <div style={card}>{tL("Loading…", "جارٍ التحميل…", "لوڈ ہو رہا ہے…")}</div>
      </div>
    );
  }

  if (msg && !info) {
    return (
      <div style={page}>
        <div style={card}>
          <div style={{ fontWeight: 1100, color: "#be123c" }}>{tL("Error", "خطأ", "خرابی")}</div>
          <div style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{msg}</div>
        </div>
      </div>
    );
  }

  return (
    <div style={page} dir={isAr ? "rtl" : "ltr"}>
      <div style={card}>
        {/* ✅ QR SECTION */}
        <div
          style={{
            display: "flex",
            gap: 12,
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            padding: 12,
            borderRadius: 16,
            border: "1px solid #e5e7eb",
            background: "linear-gradient(180deg,#ffffff,#f8fafc)",
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <div
              ref={qrWrapRef}
              className="theme-keep" /* night mode must not invert the QR: many Android scanners reject light-on-dark codes */
              style={{
                padding: 10,
                borderRadius: 14,
                border: "1px solid #e5e7eb",
                background: "#fff",
                display: "inline-flex",
                flexDirection: "column",
                gap: 8,
                alignItems: "center",
              }}
            >
              <div style={{ fontWeight: 1100, color: "#0f172a" }}>📌 {tL("Scan QR", "مسح الـ QR", "QR اسکین کریں")}</div>
              <QRCodeCanvas value={shareUrl || ""} size={200} level="M" marginSize={4} />
              <div style={{ fontSize: 12, fontWeight: 900, color: "#64748b" }}>
                {tL("Training Quiz Link", "رابط الاختبار التدريبي", "تربیتی کوئز کا لنک")}
              </div>
            </div>

            <div style={{ minWidth: 260 }}>
              <div style={{ fontWeight: 1100, color: "#0f172a" }}>🔗 {tL("Link", "الرابط", "لنک")}</div>
              <div
                style={{
                  marginTop: 6,
                  padding: 10,
                  borderRadius: 14,
                  border: "1px solid #e5e7eb",
                  background: "#fff",
                  fontWeight: 900,
                  color: "#0f172a",
                  wordBreak: "break-all",
                  userSelect: "all",
                }}
              >
                {shareUrl}
              </div>
              <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button onClick={copyLink} style={btn(false)}>{tL("Copy Link", "نسخ الرابط", "لنک کاپی کریں")}</button>
                <button onClick={downloadQR} style={btn(false)}>{tL("Download QR", "تنزيل الـ QR", "QR ڈاؤن لوڈ کریں")}</button>
                <button onClick={printQR} style={btn(false)}>{tL("Print", "طباعة", "پرنٹ")}</button>
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setLang("EN")} style={btn(lang === "EN")}>
              EN
            </button>
            <button onClick={() => setLang("AR")} style={btn(lang === "AR")}>
              عربي
            </button>
            {(urdu || hasUrdu(questions)) && (
              <button onClick={() => setLang("UR")} style={btn(lang === "UR")}>
                اردو
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <div>
            <div style={{ fontWeight: 1100, fontSize: 18, color: "#0f172a" }}>
              🧪 {quiz?.module ? getModuleName(quiz.module, langLower) : tL("Training Quiz", "اختبار تدريبي", "تربیتی کوئز")}
            </div>
            <div style={{ marginTop: 6, color: "#64748b", fontWeight: 900 }}>
              {tL("Pass Mark", "درجة النجاح", "کامیابی کے نمبر")}: {passMark}%
            </div>
            {quiz?.level ? (
              <div style={{ marginTop: 4, color: "#64748b", fontWeight: 900 }}>
                {tL("Level", "المستوى", "سطح")}: {quiz.level}
              </div>
            ) : null}
          </div>
        </div>

        {/* ✅ trainee info fields */}
        <div
          style={{
            marginTop: 12,
            padding: 12,
            borderRadius: 16,
            border: "1px solid #e5e7eb",
            background: "linear-gradient(180deg,#ffffff,#f8fafc)",
          }}
        >
          <div style={{ fontWeight: 1100, color: "#0f172a", marginBottom: 10 }}>
            👤 {tL("Trainee Details", "بيانات المتدرّب", "زیرِ تربیت فرد کی تفصیلات")}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            <div>
              <div style={{ fontWeight: 900, color: "#64748b", fontSize: 12, marginBottom: 6 }}>
                {tL("Employee ID", "الرقم الوظيفي", "ملازم نمبر")}
              </div>
              <input
                value={pEmployeeId}
                onChange={(e) => handleEmployeeIdChange(e.target.value)}
                placeholder={tL("Enter Employee ID", "اكتب الرقم الوظيفي", "ملازم نمبر درج کریں")}
                style={inputStyle}
              />
            </div>

            <div>
              <div style={{ fontWeight: 900, color: "#64748b", fontSize: 12, marginBottom: 6 }}>
                {tL("Name", "الاسم", "نام")}
              </div>
              <input
                value={pName}
                readOnly
                tabIndex={-1}
                placeholder={tL("Auto-filled from Employee ID", "يُعبّأ تلقائياً من الرقم الوظيفي", "ملازم نمبر سے خود بخود بھر جاتا ہے")}
                style={readOnlyInputStyle}
              />
            </div>

            {employeeRegistered && (
              <div>
                <div style={{ fontWeight: 900, color: "#64748b", fontSize: 12, marginBottom: 6 }}>
                  {tL("Phone", "رقم الهاتف", "فون نمبر")}
                </div>
                {phoneOnFile ? (
                  <div style={{ ...readOnlyInputStyle, direction: "ltr" }}>
                    {tL("On file ✓", "محفوظ ✓", "محفوظ ✓")}
                  </div>
                ) : (
                  <input
                    value={pPhone}
                    onChange={(e) => setPPhone(e.target.value)}
                    inputMode="tel"
                    dir="ltr"
                    placeholder={tL("Enter phone (first time only)", "اكتب رقم الهاتف (مرة واحدة)", "فون نمبر درج کریں (صرف ایک بار)")}
                    style={inputStyle}
                  />
                )}
              </div>
            )}

            <div style={{ gridColumn: "1 / -1" }}>
              <div style={{ fontWeight: 900, color: "#64748b", fontSize: 12, marginBottom: 6 }}>
                {tL("Designation", "المسمى الوظيفي", "عہدہ")}
              </div>
              <input
                value={pDesignation}
                readOnly
                tabIndex={-1}
                placeholder={tL("Auto-filled from Employee ID", "يُعبّأ تلقائياً من الرقم الوظيفي", "ملازم نمبر سے خود بخود بھر جاتا ہے")}
                style={readOnlyInputStyle}
              />
            </div>
          </div>

          <div style={{ marginTop: 10, color: "#64748b", fontWeight: 900, fontSize: 12 }}>
            {tL("Submission key (for tracking)", "مفتاح الإرسال (للتتبع)", "جمع کرانے کی کلید (ٹریکنگ کے لیے)")}:{" "}
            <span style={{ userSelect: "all" }}>{participantKey || "-"}</span>
          </div>
        </div>

        {done ? (
          <div
            style={{
              marginTop: 14,
              padding: 14,
              borderRadius: 14,
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              fontWeight: 1000,
              whiteSpace: "pre-wrap",
            }}
          >
            {msg || (tL("✅ Done", "✅ تم", "✅ مکمل"))}
          </div>
        ) : (
          <>
            <div style={{ marginTop: 10, color: "#64748b", fontWeight: 900 }}>
              {tL("Questions", "عدد الأسئلة", "سوالات")}: {questions.length}
            </div>

            {msg ? (
              <div
                style={{
                  marginTop: 10,
                  padding: 12,
                  borderRadius: 14,
                  background: "#fff7ed",
                  border: "1px solid #fed7aa",
                  fontWeight: 900,
                  whiteSpace: "pre-wrap",
                }}
              >
                {msg}
              </div>
            ) : null}

            <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
              {questions.map((q, i) => {
                const qv = quizView(q, lang);
                const qText = qv.text;
                const opts = qv.options;
                return (
                  <div
                    key={i}
                    style={{
                      background: "#fff",
                      border: "1px solid #e5e7eb",
                      borderRadius: 16,
                      padding: 14,
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 1100,
                        color: "#0f172a",
                        marginBottom: 10,
                        direction: qv.rtl ? "rtl" : "ltr",
                      }}
                    >
                      {i + 1}) {qText}
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gap: 8,
                        direction: qv.rtl ? "rtl" : "ltr",
                      }}
                    >
                      {opts.map((opt, oi) => {
                        const checked = answers[i] === oi;
                        return (
                          <label
                            key={oi}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                              padding: "10px 12px",
                              borderRadius: 14,
                              border: `1px solid ${checked ? "#c7d2fe" : "#e5e7eb"}`,
                              background: checked
                                ? "linear-gradient(135deg,#eef2ff,#ffffff)"
                                : "#fff",
                              cursor: "pointer",
                              fontWeight: 900,
                            }}
                          >
                            <input
                              type="radio"
                              name={`q_${i}`}
                              checked={checked}
                              onChange={() => setAnswers((p) => ({ ...p, [i]: oi }))}
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={submit}
              disabled={saving}
              style={{
                marginTop: 14,
                width: "100%",
                padding: 14,
                borderRadius: 14,
                border: "1px solid #111827",
                background: "#111827",
                color: "#fff",
                fontWeight: 1100,
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.75 : 1,
              }}
            >
              {saving ? tL("Saving...", "جارٍ الحفظ...", "محفوظ ہو رہا ہے...") : tL("✅ Submit", "✅ إرسال", "✅ جمع کرائیں")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
