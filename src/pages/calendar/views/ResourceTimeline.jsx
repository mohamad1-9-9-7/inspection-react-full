// src/pages/calendar/views/ResourceTimeline.jsx
// Resource timeline: one row per branch (grouped by city) or per inspector, one column
// per day of the month. Drop a chip on a cell to move it; the page decides what the drop means.
import React, { useState } from "react";
import { EventChip } from "../CalParts";

export default function ResourceTimeline({ days, rows, byCell, today, t, corner, tipOf, onOpen, onDragStart, onDrop }) {
  const [over, setOver] = useState("");

  return (
    <div className="cal2-tl">
      <table>
        <thead>
          <tr>
            <th scope="col">{corner}</th>
            {days.map((d) => (
              <th key={d} scope="col" className={d === today ? "today" : ""}>
                {Number(d.slice(8))}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) =>
            row.group ? (
              <tr key={row.key} className="city">
                <td colSpan={days.length + 1}>{row.label}</td>
              </tr>
            ) : (
              <tr key={row.key}>
                <td className="lab">{row.label}</td>
                {days.map((d) => {
                  const cellKey = `${row.key}|${d}`;
                  const list = byCell.get(cellKey) || [];
                  return (
                    <td
                      key={d}
                      className={`drop${over === cellKey ? " over" : ""}${d === today ? " today" : ""}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (over !== cellKey) setOver(cellKey);
                      }}
                      onDragLeave={() => setOver((o) => (o === cellKey ? "" : o))}
                      onDrop={(e) => {
                        e.preventDefault();
                        setOver("");
                        onDrop(row, d);
                      }}
                    >
                      {list.map((ev) => (
                        <EventChip
                          key={ev.key}
                          ev={ev}
                          compact
                          tip={tipOf(ev)}
                          onOpen={onOpen}
                          onDragStart={onDragStart}
                        />
                      ))}
                    </td>
                  );
                })}
              </tr>
            )
          )}
        </tbody>
      </table>
    </div>
  );
}
