// src/pages/calendar/DayPanel.jsx
// The selected day. The summary the calendar was built for: branch inspections,
// internal training, NCRs, disposal and receiving e-mails, and every e-mail sent that
// day with its details. Then the day's planned work and the route for its branches.
import React from "react";
import { LuCalendarPlus, LuRoute } from "react-icons/lu";
import { Empty, Pill, Tile } from "./CalParts";
import { EMAIL_CATS, daySummary } from "./calendarData";
import { KIND } from "./engine/events";
import { routeUrl } from "./engine/rules";
import { parseYmd } from "./engine/dates";
import { fill } from "./calendarI18n";

const CITY_ORDER = ["Dubai", "Sharjah", "Abu Dhabi", "Al Ain"];
const cityRank = (city) => {
  const i = CITY_ORDER.indexOf(city);
  return i < 0 ? CITY_ORDER.length : i;
};
const CAT_TONE = { disposal: "warn", receiving: "sched", ncr: "bad", audit: "ok", training: "info", other: "info" };
const EMPTY_DAY = { audits: [], visits: [], trainings: [], ncrs: [], emails: [] };

/** One stop per branch, cities in a fixed order, so the Maps link runs city by city. */
function stopsOf(events) {
  const seen = new Set();
  const stops = [];
  const sorted = events
    .filter((e) => e.branch && e.kind !== KIND.EXPIRY)
    .sort((a, b) => cityRank(a.area) - cityRank(b.area));
  for (const e of sorted) {
    if (seen.has(e.branch)) continue;
    seen.add(e.branch);
    stops.push({ query: [e.branch, e.area].filter(Boolean).join(" ") });
  }
  return stops;
}

function RecordList({ title, rows }) {
  if (!rows.length) return null;
  return (
    <section className="cal2-panel">
      <h2>{title}</h2>
      <ul className="cal2-mini">
        {rows.map((r) => (
          <li key={r.key}>
            <span className="cal2-ttl2">
              <b>{r.primary}</b>
              <br />
              <small>{r.secondary}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function DayPanel({ day, events, index, t, h, lang, onOpen, onNew }) {
  const loc = lang === "ar" ? "ar-AE" : "en-GB";
  const data = index[day] || EMPTY_DAY;
  const s = daySummary(index[day]);
  const dayLabel = new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long" }).format(parseYmd(day));
  const timeOf = (d) => new Intl.DateTimeFormat(loc, { hour: "2-digit", minute: "2-digit" }).format(d);
  const emails = [...data.emails].sort((a, b) => b.at - a.at).slice(0, 12);
  const catLine = EMAIL_CATS.filter((c) => s.emailCats[c])
    .map((c) => `${t.cat[c]} ${s.emailCats[c]}`)
    .join(" · ");
  const route = routeUrl(stopsOf(events));

  return (
    <>
      <section className="cal2-panel">
        <div className="cal2-day-head">
          <h2>{dayLabel}</h2>
          <button type="button" className="cal2-btn" onClick={onNew}>
            <LuCalendarPlus /> {t.newVisit}
          </button>
        </div>
        <div className="cal2-tiles">
          <Tile label={t.tiles.inspections} value={s.branchVisits} />
          <Tile label={t.tiles.training} value={s.trainings} />
          <Tile label={t.tiles.ncr} value={s.ncrs} sub={`${s.openNcrs} ${t.openLabel}`} hot={s.openNcrs > 0} />
          <Tile label={t.tiles.municipal} value={s.municipal} sub={s.dubai ? t.tiles.dubaiNote : ""} />
          <Tile label={t.tiles.disposal} value={s.emailCats.disposal || 0} />
          <Tile label={t.tiles.receiving} value={s.emailCats.receiving || 0} />
          <Tile label={t.tiles.mails} value={s.emails} sub={catLine} />
          <Tile label={t.tiles.notes} value={s.openNotes} sub={`${s.openAppts} ${t.openLabel}`} />
        </div>
      </section>

      <section className="cal2-panel">
        <h2>{t.dueSection}</h2>
        {events.length === 0 ? (
          <Empty text={t.noEvents} />
        ) : (
          <ul className="cal2-mini">
            {events.map((ev) => (
              <li key={ev.key}>
                <span className="cal2-ttl2">
                  <b>
                    {ev.time ? `${ev.time} · ` : ""}
                    {ev.title}
                  </b>
                  <br />
                  <small>
                    {h.kindText(ev.kind)}
                    {ev.branch ? ` · ${h.branchText(ev.branch)}` : ""}
                  </small>
                </span>
                <Pill tone={ev.color}>{h.statusText(ev.status)}</Pill>
                <button type="button" className="cal2-btn" onClick={() => onOpen(ev)}>
                  {t.open}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="cal2-panel">
        <h2>
          {t.emailsSection} <span className="cal2-badge">{s.emails}</span>
        </h2>
        {emails.length === 0 ? (
          <p className="cal2-note">{t.emailsNone}</p>
        ) : (
          <ul className="cal2-mini">
            {emails.map((e) => (
              <li key={`${e.id ?? "x"}-${e.at.getTime()}-${e.subject}`}>
                <Pill tone={CAT_TONE[e.cat]}>{t.cat[e.cat]}</Pill>
                <span className="cal2-ttl2">
                  {e.subject || e.reportType || "—"}
                  <br />
                  <small>
                    {[timeOf(e.at), e.sentBy ? `${t.sentBy} ${e.sentBy}` : "", `${e.recipients} ${t.recipients}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        )}
        {s.emails > emails.length ? (
          <p className="cal2-note">{fill(t.moreCount, { count: s.emails - emails.length })}</p>
        ) : null}
      </section>

      <RecordList
        title={t.inspectionSection}
        rows={data.audits.map((a, i) => ({
          key: `a${i}`,
          primary: h.branchText(a.branch) || a.branch || "—",
          secondary: [a.auditBy, a.reportNo, `${a.open} ${t.openLabel} / ${a.findings}`].filter(Boolean).join(" · "),
        }))}
      />
      <RecordList
        title={t.trainingSection}
        rows={data.trainings.map((tr, i) => ({
          key: `t${i}`,
          primary: tr.title || tr.module || "—",
          secondary: [h.branchText(tr.branch) || tr.branch, tr.conductedBy, `${tr.participants} ${t.participants}`]
            .filter(Boolean)
            .join(" · "),
        }))}
      />
      <RecordList
        title={t.ncrSection}
        rows={data.ncrs.map((n, i) => ({
          key: `n${i}`,
          primary: n.ref || n.title || "—",
          secondary: [h.branchText(n.branch) || n.branch, n.status, n.open ? t.openLabel : t.closedLabel]
            .filter(Boolean)
            .join(" · "),
        }))}
      />
      <RecordList
        title={t.municipalSection}
        rows={data.visits.map((v, i) => ({
          key: `v${i}`,
          primary: v.municipality || "—",
          secondary: [h.branchText(v.branch) || v.branch, v.isDubai ? t.tiles.dubaiNote : "", v.outcome]
            .filter(Boolean)
            .join(" · "),
        }))}
      />

      <section className="cal2-panel">
        <h2>{t.dayRoute}</h2>
        {route.url ? (
          <>
            <p className="cal2-note">{fill(t.routeStops, { count: route.used })}</p>
            {route.dropped ? <p className="cal2-note">{fill(t.routeDropped, { count: route.dropped })}</p> : null}
            <a className="cal2-btn cal2-btn-primary" href={route.url} target="_blank" rel="noopener noreferrer">
              <LuRoute /> {t.routeOpen}
            </a>
          </>
        ) : (
          <p className="cal2-note">{t.routeNone}</p>
        )}
      </section>
    </>
  );
}
