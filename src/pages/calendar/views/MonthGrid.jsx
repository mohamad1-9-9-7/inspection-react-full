// src/pages/calendar/views/MonthGrid.jsx
// Month and week grid. A day cell lists its events as chips. Dropping a chip on a
// cell moves a saved visit there, or opens the form to confirm a proposal.
import React, { useState } from "react";
import { EventChip } from "../CalParts";
import { fill } from "../calendarI18n";
import { inMonthOf } from "../calendarRange";
import { parseYmd } from "../engine/dates";

export default function MonthGrid({
  days, anchor, byDay, selected, today, weekdays, dense, t, tipOf, onSelect, onOpen, onDragStart, onDrop,
}) {
  const [over, setOver] = useState("");
  const perCell = dense ? 8 : 3;

  return (
    <div className={`cal2-month${dense ? " cal2-week" : ""}`}>
      <div className="cal2-dow">
        {weekdays.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>
      <div className="cal2-grid">
        {days.map((day) => {
          const list = byDay.get(day) || [];
          const shown = list.slice(0, perCell);
          const extra = list.length - shown.length;
          const classes = [
            "cal2-cell",
            !dense && !inMonthOf(day, anchor) ? "out" : "",
            day === today ? "today" : "",
            day === selected ? "sel" : "",
            over === day ? "cal2-dropover" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <div
              key={day}
              role="button"
              tabIndex={0}
              className={classes}
              aria-label={list.length ? `${day} · ${list.length}` : day}
              onClick={() => onSelect(day)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(day);
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (over !== day) setOver(day);
              }}
              onDragLeave={() => setOver((o) => (o === day ? "" : o))}
              onDrop={(e) => {
                e.preventDefault();
                setOver("");
                onDrop(day);
              }}
            >
              <span className="cal2-dhead">
                <span className="cal2-num">{Number(day.slice(8))}</span>
                <span className="cal2-dname">{weekdays[(parseYmd(day).getDay() + 6) % 7]}</span>
              </span>
              <div className="cal2-stack">
                {shown.map((ev) => (
                  <EventChip key={ev.key} ev={ev} tip={tipOf(ev)} onOpen={onOpen} onDragStart={onDragStart} />
                ))}
                {extra > 0 ? <span className="cal2-more">{fill(t.moreCount, { count: extra })}</span> : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
