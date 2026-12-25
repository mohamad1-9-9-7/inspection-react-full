// src/pages/calendar/views/DayList.jsx
// The day view and the field agenda: one card per item, large enough for a phone.
import React from "react";
import { Empty, Pill } from "../CalParts";
import { PLANNED_KINDS } from "../engine/events";

export default function DayList({ days, byDay, today, t, h, dayTitle, skipEmpty, onOpen, onDone, onStart }) {
  const rows = days.filter((d) => !skipEmpty || (byDay.get(d) || []).length > 0);
  if (!rows.length) return <Empty text={t.empty} />;

  return (
    <div className="cal2-day-list cal2-agenda">
      {rows.map((day) => {
        const list = byDay.get(day) || [];
        return (
          <section key={day} className="cal2-panel">
            <div className="cal2-day-head">
              <h2>{dayTitle(day)}</h2>
              {day === today ? <span className="cal2-pill cal2-c-sched">{t.today}</span> : null}
            </div>
            {list.length === 0 ? <p className="cal2-note">{t.noEvents}</p> : null}
            <div className="cal2-day-list">
              {list.map((ev) => (
                <article key={ev.key} className={`cal2-card ${ev.color}`}>
                  <div className="cal2-card-title">
                    {ev.time ? `${ev.time} · ` : ""}
                    {ev.title}
                  </div>
                  <small>
                    {[h.kindText(ev.kind), h.branchText(ev.branch), ev.area, ev.inspector]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  <div className="cal2-row">
                    <Pill tone={ev.color}>{h.statusText(ev.status)}</Pill>
                    <button type="button" className="cal2-btn" onClick={() => onOpen(ev)}>
                      {t.open}
                    </button>
                    {PLANNED_KINDS.includes(ev.kind) && ev.status !== "done" && ev.branch ? (
                      <button type="button" className="cal2-btn cal2-btn-primary" onClick={() => onStart(ev)}>
                        {t.drawer.start}
                      </button>
                    ) : null}
                    {ev.kind === "appointment" ? (
                      <button type="button" className="cal2-btn" onClick={() => onDone(ev)}>
                        {ev.status === "done" ? t.drawer.reopen : t.drawer.done}
                      </button>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
