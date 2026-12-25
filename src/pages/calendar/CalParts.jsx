// src/pages/calendar/CalParts.jsx
// Small pieces shared by the calendar screen: event chips, status pills, KPI cards,
// summary tiles, the toast and the empty line.
import React from "react";
import { LuMinus, LuTrendingDown, LuTrendingUp } from "react-icons/lu";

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
    ev.kind ? `cal2-k-${ev.kind}` : "",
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

/** A KPI card: a soft icon disc, the label, the big number, then the change and a note. */
export function KpiCard({ tone, icon: Icon, label, value, delta, sub }) {
  const Arrow = delta?.dir === "up" ? LuTrendingUp : delta?.dir === "down" ? LuTrendingDown : LuMinus;
  return (
    <div className={`cal2-kpi${tone ? ` cal2-kpi-${tone}` : ""}`}>
      <div className="cal2-kpi-top">
        {Icon ? (
          <span className={`cal2-kpi-ico ${tone}`} aria-hidden="true">
            <Icon />
          </span>
        ) : null}
        <span className="cal2-kpi-label">{label}</span>
      </div>
      <b className="cal2-kpi-value">{value}</b>
      {delta ? (
        <div className="cal2-kpi-foot">
          <span className={`cal2-delta ${delta.dir}`}>
            <Arrow />
            {delta.text}
          </span>
          {delta.note ? <span>{delta.note}</span> : null}
        </div>
      ) : null}
      {sub ? <div className="cal2-kpi-sub">{sub}</div> : null}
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
