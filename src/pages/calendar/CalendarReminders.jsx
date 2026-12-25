// src/pages/calendar/CalendarReminders.jsx
// ⏰ The alarm for calendar appointments. While the app is open it checks the
// appointments every minute; when one's reminder time has come it shows a banner
// on the home screen and, if the browser allowed it, a system notification. Each
// appointment is marked notifiedAt once, so it never fires twice.
//
// Limit: this runs only while the app is open in a browser tab. A reminder for
// a closed app needs push notifications (not built yet).
import React, { useEffect, useRef, useState } from "react";
import { loadAppointmentRows, updateAppointment } from "./calendarApi";

const TXT = {
  en: { due: "Appointment reminder", at: "at", dismiss: "Dismiss", done: "Mark done" },
  ar: { due: "تذكير بموعد", at: "الساعة", dismiss: "إخفاء", done: "تم" },
};

const POLL_MS = 60_000;

export default function CalendarReminders({ lang = "en" }) {
  const t = TXT[lang === "ar" ? "ar" : "en"];
  const [due, setDue] = useState([]);
  const dismissed = useRef(new Set());

  useEffect(() => {
    let alive = true;

    const check = async () => {
      if (document.hidden) return;
      let rows;
      try {
        rows = await loadAppointmentRows();
      } catch {
        return; // offline or signed out: try again next tick
      }
      if (!alive) return;
      const now = Date.now();
      const fresh = rows
        .map((r) => ({ id: r.id ?? r._id ?? null, raw: r.payload || {} }))
        .filter(({ id, raw }) =>
          id != null &&
          !raw.done &&
          raw.remindAt &&
          !raw.notifiedAt &&
          !dismissed.current.has(id) &&
          Date.parse(raw.remindAt) <= now
        );
      if (fresh.length === 0) return;

      for (const item of fresh) {
        dismissed.current.add(item.id);
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            new Notification(`${t.due}: ${item.raw.title || ""}`, {
              body: `${item.raw.time ? `${t.at} ${item.raw.time}` : ""}${item.raw.notes ? ` · ${item.raw.notes}` : ""}`,
            });
          } catch {
            /* some browsers only allow notifications from a service worker */
          }
        }
        // Stamp it so a reload does not raise it again.
        updateAppointment(item.id, { ...item.raw, notifiedAt: new Date().toISOString() }).catch(() => {});
      }
      setDue((cur) => [...cur, ...fresh]);
    };

    check();
    const timer = setInterval(check, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [t.due, t.at]);

  if (due.length === 0) return null;

  const hide = (id) => {
    setDue((cur) => cur.filter((d) => d.id !== id));
  };
  const markDone = async (item) => {
    try {
      await updateAppointment(item.id, { ...item.raw, done: true });
    } catch {
      /* stays visible; the calendar page shows the real state */
    }
    hide(item.id);
  };

  return (
    <div role="alert" style={{ display: "grid", gap: 8, margin: "0 0 14px" }}>
      {due.map((d) => (
        <div
          key={d.id}
          style={{
            background: "#fffbeb", border: "1px solid #fcd34d", borderRadius: 12,
            padding: "10px 14px", display: "flex", alignItems: "center",
            justifyContent: "space-between", gap: 10, flexWrap: "wrap", color: "#78350f",
          }}
        >
          <div>
            <strong>⏰ {t.due}: {d.raw.title || "—"}</strong>
            {d.raw.time && <span> · {t.at} {d.raw.time}</span>}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={() => markDone(d)} style={btn}>{t.done}</button>
            <button type="button" onClick={() => hide(d.id)} style={btn}>{t.dismiss}</button>
          </div>
        </div>
      ))}
    </div>
  );
}

const btn = {
  border: "1px solid #d97706", background: "#fff", borderRadius: 8,
  padding: "5px 10px", cursor: "pointer", fontWeight: 600, color: "#78350f",
};
