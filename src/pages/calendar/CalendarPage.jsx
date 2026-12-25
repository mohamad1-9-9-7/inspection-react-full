// src/pages/calendar/CalendarPage.jsx
// 🗓️ The calendar card. A month grid where each day shows what happened:
// branch inspections, municipality visits (Dubai flagged), internal training,
// NCRs, e-mails by kind (disposal, receiving…), open notes, and appointments.
// Click a day for the summary and details, and to book an appointment.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLangState } from "../../utils/appLang";
import { getInspectionBranchLabel } from "../inspection/inspectionBranches";
import { buildCalendarIndex, daySummary, dayKey, remindAtOf } from "./calendarData";
import { loadCalendarRecords, createAppointment, updateAppointment, deleteAppointment } from "./calendarApi";

const TXT = {
  en: {
    title: "Calendar", sub: "What happened each day, and your appointments.", back: "Back",
    today: "Today", loading: "Loading…", retry: "Try again",
    summary: "Day summary",
    inspections: "Branch inspections", training: "Internal training", ncr: "NCR", open: "open",
    municipal: "Municipality visits", dubai: "Dubai Municipality",
    mailsAll: "E-mails sent", mailDisposal: "Disposal mails", mailReceiving: "Receiving mails",
    branchVisits: "Branch inspections", trainingSec: "Internal training", ncrSec: "Non-conformance (NCR)",
    emails: "E-mails sent", notes: "Open notes & findings", appts: "Appointments",
    none: "Nothing recorded this day.",
    newAppt: "+ New appointment", apTitle: "Title", apTime: "Time", apRemind: "Remind me before (minutes)",
    apNotes: "Notes", save: "Save", cancel: "Cancel", done: "Done", undo: "Reopen", del: "Delete",
    delConfirm: "Delete this appointment?", enableAlerts: "🔔 Turn on reminders",
    alertsOn: "🔔 Reminders on", alertsBlocked: "Notifications are blocked in this browser.",
    branch: "Branch", by: "By", findings: "findings", recipients: "recipients", participants: "participants",
    inspector: "Inspector", outcome: "Outcome", ref: "Ref",
    noTitle: "Enter a title and a time.", openAppts: "open", legendNote: "Dubai municipality visits are marked 🏛️.",
    cat: { disposal: "Disposal", receiving: "Receiving", ncr: "NCR", audit: "Inspection", training: "Training", other: "Other" },
  },
  ar: {
    title: "التقويم", sub: "ما الذي حدث كل يوم، ومواعيدك.", back: "رجوع",
    today: "اليوم", loading: "جارٍ التحميل…", retry: "حاول مرة أخرى",
    summary: "ملخص اليوم",
    inspections: "تفتيش الفروع", training: "التدريب الداخلي", ncr: "تقارير عدم المطابقة", open: "مفتوح",
    municipal: "زيارات البلدية", dubai: "بلدية دبي",
    mailsAll: "الرسائل المرسلة", mailDisposal: "رسائل الإعدام", mailReceiving: "رسائل الاستلام",
    branchVisits: "تفتيش الفروع", trainingSec: "التدريب الداخلي", ncrSec: "تقارير عدم المطابقة",
    emails: "الرسائل المرسلة", notes: "ملاحظات ونقاط مفتوحة", appts: "المواعيد",
    none: "لا يوجد شيء مسجّل في هذا اليوم.",
    newAppt: "+ موعد جديد", apTitle: "العنوان", apTime: "الوقت", apRemind: "نبّهني قبل (دقائق)",
    apNotes: "ملاحظات", save: "حفظ", cancel: "إلغاء", done: "تم", undo: "إعادة فتح", del: "حذف",
    delConfirm: "حذف هذا الموعد؟", enableAlerts: "🔔 تفعيل التذكيرات",
    alertsOn: "🔔 التذكيرات مفعّلة", alertsBlocked: "الإشعارات محجوبة في هذا المتصفح.",
    branch: "الفرع", by: "بواسطة", findings: "ملاحظة", recipients: "مستلم", participants: "مشارك",
    inspector: "المفتش", outcome: "النتيجة", ref: "المرجع",
    noTitle: "أدخل العنوان والوقت.", openAppts: "مفتوح", legendNote: "زيارات بلدية دبي معلَّمة بـ 🏛️.",
    cat: { disposal: "إعدام", receiving: "استلام", ncr: "عدم مطابقة", audit: "تفتيش", training: "تدريب", other: "أخرى" },
  },
};

const CSS = `
.cal-wrap{direction:inherit;min-height:100vh;background:#f0f9ff;padding:18px;box-sizing:border-box;color:#0f172a}
.cal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.cal-head h1{margin:0;font-size:calc(22px * var(--app-fs,1)) !important;font-weight:800}
.cal-head p{margin:2px 0 0;color:#475569;font-size:calc(13px * var(--app-fs,1)) !important}
.cal-btn{border:1px solid #cbd5e1;background:#fff;border-radius:10px;padding:7px 12px;cursor:pointer;font-weight:600;color:#0f172a;font-size:calc(13px * var(--app-fs,1)) !important}
.cal-btn:hover{background:#f1f5f9}
.cal-btn-primary{background:#0284c7;border-color:#0284c7;color:#fff}
.cal-btn-primary:hover{background:#0369a1}
.cal-btn-danger{color:#b91c1c}
.cal-grid-wrap{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:14px;align-items:start}
@media (max-width:1020px){.cal-grid-wrap{grid-template-columns:1fr}}
.cal-card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:12px;min-width:0}
.cal-month{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;gap:8px}
.cal-month strong{font-size:calc(16px * var(--app-fs,1)) !important}
.cal-dow,.cal-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.cal-dow div{font-size:calc(12px * var(--app-fs,1)) !important;color:#64748b;text-align:center;font-weight:700;padding:4px 0}
.cal-cell{min-height:98px;border:1px solid #e2e8f0;border-radius:10px;padding:6px;background:#fff;cursor:pointer;text-align:start;display:flex;flex-direction:column;gap:3px;min-width:0;font:inherit;color:inherit}
.cal-cell:hover{border-color:#7dd3fc}
.cal-cell.out{opacity:.4}
.cal-cell.sel{border:2px solid #0284c7;box-shadow:0 0 0 3px rgba(2,132,199,.12)}
.cal-cell.today .cal-num{background:#0284c7;color:#fff;border-radius:999px}
.cal-num{font-weight:800;font-size:calc(13px * var(--app-fs,1)) !important;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center}
.cal-chips{display:flex;flex-wrap:wrap;gap:3px}
.cal-chip{font-size:calc(11px * var(--app-fs,1)) !important;border-radius:6px;padding:1px 5px;background:#e0f2fe;color:#075985;white-space:nowrap}
.cal-chip.dm{background:#fee2e2;color:#991b1b;font-weight:700}
.cal-chip.mail{background:#ede9fe;color:#5b21b6}
.cal-chip.note{background:#fef3c7;color:#92400e}
.cal-chip.appt{background:#dcfce7;color:#166534}
.cal-chip.ncr{background:#fee2e2;color:#991b1b}
.cal-chip.train{background:#f3e8ff;color:#6b21a8}
.cal-chip.disp{background:#fce7f3;color:#9d174d}
.cal-chip.recv{background:#ecfccb;color:#3f6212}
.cal-side h2{margin:0 0 8px;font-size:calc(17px * var(--app-fs,1)) !important}
.cal-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-bottom:6px}
.cal-tile{border:1px solid #e2e8f0;border-radius:10px;padding:7px 8px;background:#f8fafc;min-width:0}
.cal-tile b{display:block;font-size:calc(18px * var(--app-fs,1)) !important;color:#0f172a}
.cal-tile span{font-size:calc(11px * var(--app-fs,1)) !important;color:#475569}
.cal-tile.dm{background:#fef2f2;border-color:#fca5a5}
.cal-sec{margin-top:12px}
.cal-sec h3{margin:0 0 6px;font-size:calc(13px * var(--app-fs,1)) !important;color:#0369a1;font-weight:800}
.cal-row{border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;margin-bottom:6px;font-size:calc(13px * var(--app-fs,1)) !important;background:#f8fafc}
.cal-row.dm{border-color:#fca5a5;background:#fef2f2}
.cal-row small{color:#64748b;font-size:calc(12px * var(--app-fs,1)) !important}
.cal-tag{display:inline-block;border-radius:6px;padding:0 6px;margin-inline-end:4px;font-size:calc(11px * var(--app-fs,1)) !important;background:#e2e8f0;color:#334155;font-weight:700}
.cal-row.done{opacity:.6;text-decoration:line-through}
.cal-row-actions{display:flex;gap:6px;margin-top:6px}
.cal-empty{color:#64748b;font-size:calc(13px * var(--app-fs,1)) !important;padding:6px 0}
.cal-form{display:grid;gap:8px;margin-top:8px;border:1px dashed #7dd3fc;border-radius:12px;padding:10px;background:#f0f9ff}
.cal-form label{display:grid;gap:3px;font-size:calc(12px * var(--app-fs,1)) !important;color:#334155;font-weight:600}
.cal-form input,.cal-form textarea{border:1px solid #cbd5e1;border-radius:8px;padding:7px 9px;font:inherit;font-size:calc(13px * var(--app-fs,1)) !important;background:#fff;color:#0f172a}
.cal-form-actions{display:flex;gap:8px;justify-content:flex-end}
.cal-err{background:#fef2f2;color:#991b1b;border:1px solid #fecaca;border-radius:10px;padding:8px 10px;margin-bottom:10px;font-size:calc(13px * var(--app-fs,1)) !important}
.cal-legend{color:#475569;font-size:calc(12px * var(--app-fs,1)) !important;margin-top:8px}
`;

const pad = (n) => String(n).padStart(2, "0");

export default function CalendarPage() {
  const navigate = useNavigate();
  const [lang] = useLangState("en");
  const isAr = lang === "ar";
  const t = TXT[isAr ? "ar" : "en"];
  const locale = isAr ? "ar-AE" : "en-GB";

  const todayKey = dayKey(new Date());
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [selected, setSelected] = useState(todayKey);
  const [records, setRecords] = useState(null);
  const [loadErr, setLoadErr] = useState("");
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [alertsState, setAlertsState] = useState(
    typeof Notification === "undefined" ? "unsupported" : Notification.permission
  );

  const reload = useCallback(async (signal) => {
    setLoadErr("");
    try {
      setRecords(await loadCalendarRecords(signal));
    } catch (e) {
      if (e?.name === "AbortError") return;
      setLoadErr(String(e?.message || e));
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    reload(ctrl.signal);
    return () => ctrl.abort();
  }, [reload]);

  const index = useMemo(() => (records ? buildCalendarIndex(records) : {}), [records]);

  /* Month grid, Monday first. 42 cells so the grid never changes height. */
  const cells = useMemo(() => {
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const offset = (new Date(y, m, 1).getDay() + 6) % 7;
    const start = new Date(y, m, 1 - offset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      return { key: dayKey(d), date: d, inMonth: d.getMonth() === m };
    });
  }, [cursor]);

  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) =>
      new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2024, 0, 1 + i))
    ),
    [locale]
  );
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(cursor);
  const dayLabel = (key) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(y, m - 1, d));
  };

  const day = index[selected];
  const sum = daySummary(day);
  const shift = (n) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + n, 1));

  const openForm = () => setForm({ title: "", date: selected, time: "09:00", remind: 30, notes: "" });

  const saveAppt = async () => {
    if (!form || !form.title.trim() || !form.time) {
      setLoadErr(t.noTitle);
      return;
    }
    setBusy(true);
    try {
      await createAppointment({
        reportDate: form.date,
        date: form.date,
        title: form.title.trim(),
        time: form.time,
        remindMinutes: Number(form.remind) || 0,
        notes: form.notes.trim(),
        done: false,
        remindAt: remindAtOf(form.date, form.time, form.remind),
        notifiedAt: "",
      });
      setForm(null);
      await reload();
    } catch (e) {
      setLoadErr(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  };

  const toggleDone = async (a) => {
    try {
      await updateAppointment(a.id, { ...a.raw, done: !a.done });
      await reload();
    } catch (e) {
      setLoadErr(String(e?.message || e));
    }
  };

  const removeAppt = async (a) => {
    if (!window.confirm(t.delConfirm)) return;
    try {
      await deleteAppointment(a.id);
      await reload();
    } catch (e) {
      setLoadErr(String(e?.message || e));
    }
  };

  const enableAlerts = async () => {
    if (typeof Notification === "undefined") return;
    const res = await Notification.requestPermission();
    setAlertsState(res);
  };

  const branchName = (code) => {
    const label = getInspectionBranchLabel(code, lang);
    return label && label !== code ? `${code} · ${label}` : code || "—";
  };

  const catLabel = (c) => t.cat[c] || t.cat.other;

  return (
    <div className="cal-wrap">
      <style>{CSS}</style>

      <div className="cal-head">
        <div>
          <h1>🗓️ {t.title}</h1>
          <p>{t.sub}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="cal-btn" onClick={() => navigate("/named-dashboard")}>
            {isAr ? "→" : "←"} {t.back}
          </button>
          {alertsState === "granted" ? (
            <span className="cal-btn" style={{ cursor: "default" }}>{t.alertsOn}</span>
          ) : alertsState === "denied" || alertsState === "unsupported" ? (
            <span className="cal-btn" style={{ cursor: "default", color: "#b91c1c" }}>{t.alertsBlocked}</span>
          ) : (
            <button type="button" className="cal-btn" onClick={enableAlerts}>{t.enableAlerts}</button>
          )}
        </div>
      </div>

      {loadErr && (
        <div className="cal-err">
          {loadErr}{" "}
          <button type="button" className="cal-btn" onClick={() => reload()}>{t.retry}</button>
        </div>
      )}

      <div className="cal-grid-wrap">
        <div className="cal-card">
          <div className="cal-month">
            <button type="button" className="cal-btn" onClick={() => shift(-1)} aria-label="previous">{isAr ? "›" : "‹"}</button>
            <strong>{monthLabel}</strong>
            <div style={{ display: "flex", gap: 6 }}>
              <button type="button" className="cal-btn" onClick={() => { setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1)); setSelected(todayKey); }}>{t.today}</button>
              <button type="button" className="cal-btn" onClick={() => shift(1)} aria-label="next">{isAr ? "‹" : "›"}</button>
            </div>
          </div>

          <div className="cal-dow">
            {weekdays.map((w) => <div key={w}>{w}</div>)}
          </div>

          <div className="cal-days" style={{ marginTop: 6 }}>
            {!records && !loadErr && <div className="cal-empty" style={{ gridColumn: "1 / -1" }}>{t.loading}</div>}
            {records && cells.map((c) => {
              const s = daySummary(index[c.key]);
              const classes = ["cal-cell"];
              if (!c.inMonth) classes.push("out");
              if (c.key === todayKey) classes.push("today");
              if (c.key === selected) classes.push("sel");
              return (
                <button type="button" key={c.key} className={classes.join(" ")} onClick={() => setSelected(c.key)}>
                  <span className="cal-num">{c.date.getDate()}</span>
                  <div className="cal-chips">
                    {s.branchVisits > 0 && <span className="cal-chip">🏢 {s.branchVisits}</span>}
                    {s.trainings > 0 && <span className="cal-chip train">🎓 {s.trainings}</span>}
                    {s.ncrs > 0 && <span className="cal-chip ncr">⚠️ {s.ncrs}</span>}
                    {s.dubai > 0 && <span className="cal-chip dm">🏛️ DM {s.dubai}</span>}
                    {s.municipal > s.dubai && <span className="cal-chip">🏛️ {s.municipal - s.dubai}</span>}
                    {s.emailCats.disposal > 0 && <span className="cal-chip disp">🗑️ {s.emailCats.disposal}</span>}
                    {s.emailCats.receiving > 0 && <span className="cal-chip recv">📥 {s.emailCats.receiving}</span>}
                    {s.emails > 0 && <span className="cal-chip mail">✉️ {s.emails}</span>}
                    {s.openNotes > 0 && <span className="cal-chip note">📝 {s.openNotes}</span>}
                    {s.openAppts > 0 && <span className="cal-chip appt">⏰ {s.openAppts}</span>}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="cal-legend">
            🏢 {t.inspections} · 🎓 {t.training} · ⚠️ {t.ncr} · 🏛️ {t.municipal} · 🗑️ {t.mailDisposal} · 📥 {t.mailReceiving} · ✉️ {t.mailsAll} · 📝 {t.notes} · ⏰ {t.appts} — {t.legendNote}
          </div>
        </div>

        <aside className="cal-card cal-side">
          <h2>{dayLabel(selected)}</h2>

          <div className="cal-sec">
            <h3>📊 {t.summary}</h3>
            <div className="cal-tiles">
              <div className="cal-tile"><b>{sum.branchVisits}</b><span>🏢 {t.inspections}</span></div>
              <div className="cal-tile"><b>{sum.trainings}</b><span>🎓 {t.training}</span></div>
              <div className="cal-tile"><b>{sum.ncrs}</b><span>⚠️ {t.ncr} ({sum.openNcrs} {t.open})</span></div>
              <div className={`cal-tile${sum.dubai ? " dm" : ""}`}><b>{sum.municipal}</b><span>🏛️ {t.municipal}{sum.dubai ? ` · ${t.dubai}: ${sum.dubai}` : ""}</span></div>
              <div className="cal-tile"><b>{sum.emailCats.disposal}</b><span>🗑️ {t.mailDisposal}</span></div>
              <div className="cal-tile"><b>{sum.emailCats.receiving}</b><span>📥 {t.mailReceiving}</span></div>
              <div className="cal-tile"><b>{sum.emails}</b><span>✉️ {t.mailsAll}</span></div>
              <div className="cal-tile"><b>{sum.openNotes}</b><span>📝 {t.notes}</span></div>
            </div>
          </div>

          <div className="cal-sec">
            <h3>🏢 {t.branchVisits} ({sum.branchVisits})</h3>
            {!day?.audits.length && <div className="cal-empty">{t.none}</div>}
            {(day?.audits || []).map((a, i) => (
              <div className="cal-row" key={a.id || i}>
                <strong>{branchName(a.branch)}</strong>
                <div><small>{t.by}: {a.auditBy || "—"} · {a.findings} {t.findings} · {a.open} {t.open}{a.reportNo ? ` · ${a.reportNo}` : ""}</small></div>
              </div>
            ))}
          </div>

          <div className="cal-sec">
            <h3>🎓 {t.trainingSec} ({sum.trainings})</h3>
            {!day?.trainings.length && <div className="cal-empty">{t.none}</div>}
            {(day?.trainings || []).map((tr, i) => (
              <div className="cal-row" key={tr.id || i}>
                <strong>{tr.module || tr.title || "—"}</strong>
                <div><small>{branchName(tr.branch)}{tr.conductedBy ? ` · ${t.by}: ${tr.conductedBy}` : ""} · {tr.participants} {t.participants}</small></div>
              </div>
            ))}
          </div>

          <div className="cal-sec">
            <h3>⚠️ {t.ncrSec} ({sum.ncrs})</h3>
            {!day?.ncrs.length && <div className="cal-empty">{t.none}</div>}
            {(day?.ncrs || []).map((n, i) => (
              <div className="cal-row" key={n.id || i}>
                <strong>{branchName(n.branch)}</strong>
                <div><small>{n.ref ? `${t.ref}: ${n.ref} · ` : ""}{n.status}{n.title ? ` · ${n.title}` : ""}</small></div>
              </div>
            ))}
          </div>

          <div className="cal-sec">
            <h3>🏛️ {t.municipal} ({sum.municipal})</h3>
            {!day?.visits.length && <div className="cal-empty">{t.none}</div>}
            {(day?.visits || []).map((v, i) => (
              <div className={`cal-row${v.isDubai ? " dm" : ""}`} key={v.id || i}>
                <strong>{v.isDubai ? `🏛️ ${t.dubai}` : v.municipality || "—"}</strong>
                {v.branch && <div><small>{t.branch}: {v.branch}</small></div>}
                <div><small>{v.visitType || ""}{v.outcome ? ` · ${t.outcome}: ${v.outcome}` : ""}{v.inspector ? ` · ${t.inspector}: ${v.inspector}` : ""}</small></div>
                {v.openFindings.map((f) => (
                  <div key={f.id}><small>📝 {f.text || "—"}{f.action ? ` → ${f.action}` : ""}</small></div>
                ))}
              </div>
            ))}
          </div>

          <div className="cal-sec">
            <h3>✉️ {t.emails} ({sum.emails})</h3>
            {!day?.emails.length && <div className="cal-empty">{t.none}</div>}
            {(day?.emails || []).map((e, i) => (
              <div className="cal-row" key={e.id || i}>
                <div><span className="cal-tag">{catLabel(e.cat)}</span><strong>{e.subject || "—"}</strong></div>
                <div><small>{e.sentBy || "—"} · {e.recipients} {t.recipients}{e.at ? ` · ${pad(e.at.getHours())}:${pad(e.at.getMinutes())}` : ""}</small></div>
              </div>
            ))}
          </div>

          <div className="cal-sec">
            <h3>📝 {t.notes} ({sum.openNotes})</h3>
            {sum.openNotes === 0 && <div className="cal-empty">{t.none}</div>}
            {(day?.audits || []).filter((a) => a.open > 0).map((a, i) => (
              <div className="cal-row" key={`a${a.id || i}`}>
                <strong>{branchName(a.branch)}</strong>
                <div><small>{a.open} {t.open} {t.findings}</small></div>
              </div>
            ))}
          </div>

          <div className="cal-sec">
            <h3>⏰ {t.appts} ({sum.openAppts} {t.openAppts})</h3>
            {!day?.appointments.length && <div className="cal-empty">{t.none}</div>}
            {(day?.appointments || []).map((a) => (
              <div className={`cal-row${a.done ? " done" : ""}`} key={a.id}>
                <strong>{a.time} · {a.title}</strong>
                {a.notes && <div><small>{a.notes}</small></div>}
                <div className="cal-row-actions">
                  <button type="button" className="cal-btn" onClick={() => toggleDone(a)}>{a.done ? t.undo : t.done}</button>
                  <button type="button" className="cal-btn cal-btn-danger" onClick={() => removeAppt(a)}>{t.del}</button>
                </div>
              </div>
            ))}

            {!form && (
              <button type="button" className="cal-btn cal-btn-primary" style={{ marginTop: 8, width: "100%" }} onClick={openForm}>
                {t.newAppt}
              </button>
            )}
            {form && (
              <div className="cal-form">
                <label>{t.apTitle}
                  <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
                </label>
                <label>{t.apTime}
                  <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
                </label>
                <label>{t.apRemind}
                  <input type="number" min="0" value={form.remind} onChange={(e) => setForm({ ...form, remind: e.target.value })} />
                </label>
                <label>{t.apNotes}
                  <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </label>
                <div className="cal-form-actions">
                  <button type="button" className="cal-btn" onClick={() => setForm(null)}>{t.cancel}</button>
                  <button type="button" className="cal-btn cal-btn-primary" disabled={busy} onClick={saveAppt}>{t.save}</button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
