// src/pages/calendar/EventDrawer.jsx
// The slide-over for one event: what it is, why it is on this day, the branch's recent
// history, and the actions that follow from it. Nothing here saves anything by itself
// except the buttons the user presses.
import React, { useMemo } from "react";
import { LuCalendarPlus, LuCheck, LuMail, LuMessageCircle, LuPencil, LuPlay, LuRotateCcw, LuTrash2, LuX } from "react-icons/lu";
import { Pill } from "./CalParts";
import { KIND, PLANNED_KINDS } from "./engine/events";
import { FACILITY_LABEL, checklistRoute } from "./engine/geo";
import { addDays } from "./engine/dates";
import { isFinding, riskOf, scoreFromFindings } from "./engine/rules";

const RISK_TONE = { High: "bad", Medium: "warn", Low: "sched" };

/** The text of an audit row: whichever descriptive field the row has. */
function pointText(row) {
  const first = ["item", "point", "question", "description", "riskNotes"]
    .map((k) => row?.[k])
    .find((v) => String(v || "").trim());
  return first ? String(first) : "—";
}

export default function EventDrawer({
  ev, audits, ccp, today, t, h, lang, onClose, onStart, onMail, onWhatsapp, onIcs, onConfirm, onEdit, onDone, onDelete,
}) {
  const history = useMemo(
    () =>
      ev.branch
        ? audits
            .filter((a) => a.branch === ev.branch)
            .sort((x, y) => y.date.localeCompare(x.date))
            .slice(0, 3)
        : [],
    [audits, ev.branch]
  );
  const latest = history[0];
  const openPoints = latest
    ? latest.rows.filter((r) => isFinding(r) && String(r?.status || "").trim().toLowerCase() !== "closed")
    : [];
  const recentCcp = ev.branch ? ccp.filter((c) => c.branch === ev.branch && c.date >= addDays(today, -30)) : [];
  const planned = PLANNED_KINDS.includes(ev.kind) && ev.status !== "done";
  const route = checklistRoute(ev.meta?.raw?.visitType || "periodic", ev.branch);
  const facilityText = FACILITY_LABEL[ev.facility]?.[lang === "ar" ? "ar" : "en"] || "";
  const reasonText = ev.meta?.reason ? t.drawer.reasons[ev.meta.reason] || ev.meta.reason : "";
  const when = [ev.date, ev.time].filter(Boolean).join(" · ");

  return (
    <>
      <div className="cal2-drawer-bg" onClick={onClose} />
      <aside className="cal2-drawer" role="dialog" aria-modal="true" aria-label={ev.title}>
        <div className="cal2-row" style={{ justifyContent: "space-between" }}>
          <div className="cal2-row">
            <Pill tone={ev.color}>{h.kindText(ev.kind)}</Pill>
            <Pill tone={ev.color}>{h.statusText(ev.status)}</Pill>
          </div>
          <button type="button" className="cal2-btn cal2-btn-ghost" onClick={onClose} aria-label={t.drawer.close}>
            <LuX />
          </button>
        </div>

        <h3>{ev.title}</h3>

        <div className="cal2-kv">
          <b>{t.drawer.when}</b>
          <span>{when}</span>
          {ev.branch ? (
            <>
              <b>{t.drawer.branch}</b>
              <span>{h.branchText(ev.branch)}</span>
            </>
          ) : null}
          {ev.area ? (
            <>
              <b>{t.drawer.city}</b>
              <span>{ev.area}</span>
            </>
          ) : null}
          {facilityText ? (
            <>
              <b>{t.drawer.facility}</b>
              <span>{facilityText}</span>
            </>
          ) : null}
          {ev.inspector ? (
            <>
              <b>{t.drawer.inspector}</b>
              <span>{ev.inspector}</span>
            </>
          ) : null}
          {ev.meta?.grade ? (
            <>
              <b>{t.drawer.grade}</b>
              <span>
                {ev.meta.grade}
                {ev.meta.score !== undefined ? ` · ${t.drawer.score}: ${ev.meta.score}` : ""}
              </span>
            </>
          ) : null}
          {reasonText ? (
            <>
              <b>{t.drawer.reason}</b>
              <span>{reasonText}</span>
            </>
          ) : null}
        </div>

        {ev.kind === KIND.EXPIRY ? <p className="cal2-hint">{t.drawer.expiryNote}</p> : null}
        {ev.dashed ? <p className="cal2-hint">{t.proposalNote}</p> : null}

        {ev.branch ? (
          <>
            <h4>{t.drawer.lastVisits}</h4>
            {history.length === 0 ? (
              <p className="cal2-note">{t.drawer.noVisits}</p>
            ) : (
              <ul className="cal2-list">
                {history.map((a) => {
                  const s = scoreFromFindings(a.rows);
                  return (
                    <li key={`${a.id}-${a.date}`}>
                      <b>{a.date}</b> · {a.auditBy || "—"} · <Pill tone={s.grade === "C" ? "bad" : "ok"}>{s.grade} {s.score}</Pill>
                    </li>
                  );
                })}
              </ul>
            )}

            <h4>{t.drawer.failed}</h4>
            {openPoints.length === 0 ? (
              <p className="cal2-note">{t.drawer.noFailed}</p>
            ) : (
              <ul className="cal2-list">
                {openPoints.slice(0, 8).map((r, i) => (
                  <li key={i}>
                    <Pill tone={RISK_TONE[riskOf(r)] || "sched"}>{riskOf(r) || "—"}</Pill> {pointText(r)}
                  </li>
                ))}
              </ul>
            )}

            <h4>{t.drawer.ccp}</h4>
            {recentCcp.length === 0 ? (
              <p className="cal2-note">{t.drawer.noCcp}</p>
            ) : (
              <ul className="cal2-list">
                {recentCcp.map((c) => (
                  <li key={`${c.id}-${c.date}`}>
                    {c.date} · {c.title} · {String(c.reading)}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}

        <h4>{t.drawer.details}</h4>
        <div className="cal2-row" style={{ flexWrap: "wrap" }}>
          {planned && ev.branch ? (
            <button type="button" className="cal2-btn cal2-btn-primary" onClick={() => onStart(ev)}>
              <LuPlay /> {t.drawer.start}
            </button>
          ) : null}
          {ev.dashed ? (
            <button type="button" className="cal2-btn cal2-btn-primary" onClick={() => onConfirm(ev)}>
              <LuCheck /> {t.drawer.confirm}
            </button>
          ) : null}
          {ev.kind === KIND.APPOINTMENT && ev.id ? (
            <>
              <button type="button" className="cal2-btn" onClick={() => onEdit(ev)}>
                <LuPencil /> {t.edit}
              </button>
              <button type="button" className="cal2-btn" onClick={() => onDone(ev)}>
                {ev.status === "done" ? <LuRotateCcw /> : <LuCheck />}{" "}
                {ev.status === "done" ? t.drawer.reopen : t.drawer.done}
              </button>
              <button type="button" className="cal2-btn cal2-btn-danger" onClick={() => onDelete(ev)}>
                <LuTrash2 /> {t.drawer.remove}
              </button>
            </>
          ) : null}
        </div>
        {planned && ev.branch && !route ? <p className="cal2-note">{t.drawer.noChecklist}</p> : null}

        {planned ? (
          <div className="cal2-row" style={{ flexWrap: "wrap" }}>
            <button type="button" className="cal2-btn" onClick={() => onMail(ev)}>
              <LuMail /> {t.drawer.mail}
            </button>
            <button type="button" className="cal2-btn" onClick={() => onWhatsapp(ev)}>
              <LuMessageCircle /> {t.drawer.whatsapp}
            </button>
          </div>
        ) : null}
        <div className="cal2-row">
          <button type="button" className="cal2-btn" onClick={() => onIcs(ev)}>
            <LuCalendarPlus /> {t.drawer.ics}
          </button>
        </div>
      </aside>
    </>
  );
}
