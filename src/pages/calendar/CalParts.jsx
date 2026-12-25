// src/pages/calendar/CalParts.jsx
// Small pieces shared by the calendar screen: event chips, status pills, KPI cards,
// summary tiles, the toast and the empty line.
import React from "react";

export const TONE_CLASS = {
  ok: "cal2-c-ok",
  sched: "cal2-c-sched",
  warn: "cal2-c-warn",
  bad: "cal2-c-bad",
  info: "cal2-c-info",
};

/** One letter per kind, for the compact chips of the timeline. */
export const KIND_INITIAL = {
  audit: "I",
  reinspection: "R",
  routine: "V",
  appointment: "P",
  ccp: "C",
  expiry: "E",
  municipal: "M",
};

/** Saved visits move by drag; proposals can be dragged too, but the drop opens the form to confirm. */
export const isDraggable = (ev) => Boolean(ev.movable || ev.dashed);

export function EventChip({ ev, tip, compact = false, onOpen, onDragStart }) {
  const classes = [
    "cal2-chip",
    TONE_CLASS[ev.color] || "",
    ev.dashed ? "dashed" : "",
    ev.kind === "reinspection" && ev.status === "overdue" ? "flash" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type="button"
      className={classes}
      draggable={isDraggable(ev)}
      title={tip}
      aria-label={tip}
      style={compact ? { justifyContent: "center" } : undefined}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(ev);
      }}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(ev.key));
        onDragStart(ev);
      }}
    >
      {compact ? (
        <span className="cal2-ttl">{KIND_INITIAL[ev.kind] || "•"}</span>
      ) : (
        <>
          {ev.time ? <span className="cal2-time">{ev.time}</span> : null}
          <span className="cal2-ttl">{ev.title}</span>
        </>
      )}
    </button>
  );
}

export function Pill({ tone = "", children }) {
  return <span className={`cal2-pill ${TONE_CLASS[tone] || ""}`}>{children}</span>;
}

export function KpiCard({ tone, label, value, sub }) {
  return (
    <div className={`cal2-kpi ${tone}`}>
      <span>{label}</span>
      <b>{value}</b>
      {sub ? <span>{sub}</span> : null}
    </div>
  );
}

export function Tile({ label, value, sub, hot = false }) {
  return (
    <div className={`cal2-tile${hot ? " hot" : ""}`}>
      <b>{value}</b>
      <span>{label}</span>
      {sub ? <small>{sub}</small> : null}
    </div>
  );
}

export function Toast({ text }) {
  return text ? (
    <div className="cal2-toast" role="status">
      {text}
    </div>
  ) : null;
}

export function Empty({ text }) {
  return <p className="cal2-empty">{text}</p>;
}
