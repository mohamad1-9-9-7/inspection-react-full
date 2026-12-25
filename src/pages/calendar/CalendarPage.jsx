// src/pages/calendar/CalendarPage.jsx
// The compliance calendar. One screen, five ways to look at the same events: month,
// week, day, a resource timeline (branches or inspectors × days) and a field agenda.
// Every number and card comes from useCompliance (the rules live in engine/).
// A visit is written only when the user saves it; a proposal only when it is confirmed.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuBell, LuCalendarCheck, LuCalendarClock, LuCalendarPlus, LuChevronLeft, LuChevronRight, LuDownload, LuFileText, LuShieldCheck, LuTriangleAlert } from "react-icons/lu";
import { useLangState } from "../../utils/appLang";
import { INSPECTION_BRANCHES, getInspectionBranchLabel } from "../inspection/inspectionBranches";
import { createAppointment, deleteAppointment, updateAppointment } from "./calendarApi";
import { TXT, fill } from "./calendarI18n";
import CSS from "./calendarStyles";
import useCompliance from "./useCompliance";
import { inMonthOf, monthGridDays, periodLabel, rangeFor, shiftAnchor, weekdayLabels } from "./calendarRange";
import { KIND, kpisFor } from "./engine/events";
import { areaOf, checklistRoute } from "./engine/geo";
import { movedPayload, newAppointmentPayload } from "./engine/appointment";
import { addDays, parseYmd, ymd } from "./engine/dates";
import { downloadIcs, exportMonthPdf } from "./exporters";
import { KpiCard, Toast } from "./CalParts";
import MonthGrid from "./views/MonthGrid";
import DayList from "./views/DayList";
import ResourceTimeline from "./views/ResourceTimeline";
import DayPanel from "./DayPanel";
import EventDrawer from "./EventDrawer";
import VisitForm from "./VisitForm";

const VIEWS = ["month", "week", "day", "timeline", "agenda"];
const ALL_KINDS = [KIND.AUDIT, KIND.REINSPECTION, KIND.ROUTINE, KIND.APPOINTMENT, KIND.CCP, KIND.EXPIRY, KIND.MUNICIPAL];
const NONE = "__none__"; // inspector filter: visits with nobody assigned
const NO_BRANCH = "__nobranch__"; // timeline row: items without a branch
const UNASSIGNED = "__unassigned__"; // timeline row: no inspector
const CITY_ORDER = ["Dubai", "Sharjah", "Abu Dhabi", "Al Ain"];
const EMPTY_KPI = { compliancePct: null, dueCount: 0, doneCount: 0, overdueCount: 0, expiringCount: 0, todayCount: 0 };

const cityRank = (city) => {
  const i = CITY_ORDER.indexOf(city);
  return i < 0 ? CITY_ORDER.length : i;
};

/** Does an event pass the kind, branch and inspector filters? */
function matches(e, kinds, branchF, inspF) {
  if (!kinds.includes(e.kind)) return false;
  if (branchF && e.branch !== branchF) return false;
  if (inspF === NONE) return !e.inspector;
  return !inspF || e.inspector === inspF;
}

function groupByDay(list) {
  const m = new Map();
  for (const e of list) {
    if (!m.has(e.date)) m.set(e.date, []);
    m.get(e.date).push(e);
  }
  return m;
}

/** A blank visit for the form. */
function blankValues(day, branch = "", inspector = "") {
  return {
    title: "",
    branch,
    inspector,
    date: day,
    time: "",
    remindMinutes: 30,
    visitType: "periodic",
    notes: "",
    source: "manual",
    basedOn: "",
    reason: "",
  };
}

/** The form values for confirming a proposal: the same visit, now saved. */
function proposalValues(ev, overrides = {}) {
  return {
    ...blankValues(ev.date, ev.branch, ev.inspector),
    title: ev.title,
    source: "proposal",
    basedOn: ev.meta?.basedOn || "",
    reason: ev.meta?.reason || "",
    ...overrides,
  };
}

/** The form values of a saved visit, for editing. */
function valuesFromRaw(raw) {
  return {
    title: raw.title || "",
    branch: raw.branch || "",
    inspector: raw.inspector || "",
    date: raw.date || "",
    time: raw.time || "",
    remindMinutes: raw.remindMinutes ?? 30,
    visitType: raw.visitType || "periodic",
    notes: raw.notes || "",
    source: raw.source || "manual",
    basedOn: raw.basedOn || "",
    reason: raw.reason || "",
  };
}

export default function CalendarPage() {
  const [lang] = useLangState("en");
  const isAr = lang === "ar";
  const t = isAr ? TXT.ar : TXT.en;
  const navigate = useNavigate();
  const { loading, error, model, reload, today } = useCompliance();

  const [view, setView] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 720 ? "agenda" : "month"
  );
  const [anchor, setAnchor] = useState(() => ymd(new Date()));
  const [selected, setSelected] = useState(() => ymd(new Date()));
  const [resource, setResource] = useState("branch");
  const [branchF, setBranchF] = useState("");
  const [inspF, setInspF] = useState("");
  const [kinds, setKinds] = useState(ALL_KINDS);
  const [drawerKey, setDrawerKey] = useState("");
  const [form, setForm] = useState(null);
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [notice, setNotice] = useState(typeof Notification !== "undefined" ? Notification.permission : "unsupported");

  const dragRef = useRef(null);
  const toastTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  // A drag that ends anywhere (dropped, or cancelled) forgets its chip, so a later drop cannot reuse it.
  useEffect(() => {
    const clear = () => {
      dragRef.current = null;
    };
    window.addEventListener("dragend", clear);
    return () => window.removeEventListener("dragend", clear);
  }, []);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        setForm(null);
        setDrawerKey("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const flash = (text) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3500);
  };
  const branchLabel = (code) => (code ? getInspectionBranchLabel(code, lang) || code : "");
  const h = {
    kindText: (k) => t.kindLabel[k] || k,
    statusText: (s) => t.statusLabel[s] || s,
    branchText: branchLabel,
  };
  const tipOf = (ev) =>
    [h.kindText(ev.kind), t.statusLabel[ev.status] || ev.status, branchLabel(ev.branch), ev.inspector]
      .filter(Boolean)
      .join(" · ");
  const dayTitle = (d) =>
    new Intl.DateTimeFormat(isAr ? "ar-AE" : "en-GB", { weekday: "long", day: "numeric", month: "short" }).format(
      parseYmd(d)
    );

  // ----- data for the views -------------------------------------------------
  const events = model?.events || [];
  const days = useMemo(() => rangeFor(view, anchor), [view, anchor]);
  const rangeFrom = days[0];
  const rangeTo = days[days.length - 1];
  const shown = useMemo(
    () => events.filter((e) => e.date >= rangeFrom && e.date <= rangeTo && matches(e, kinds, branchF, inspF)),
    [events, rangeFrom, rangeTo, kinds, branchF, inspF]
  );
  const byDay = useMemo(() => groupByDay(shown), [shown]);
  const selectedEvents = events.filter((e) => e.date === selected && matches(e, kinds, branchF, inspF));
  const weekdays = useMemo(() => weekdayLabels(lang), [lang]);
  const inspectorNames = useMemo(
    () => [...new Set(events.map((e) => e.inspector).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [events]
  );
  const byId = useMemo(() => new Map(events.filter((e) => e.id != null).map((e) => [e.id, e])), [events]);
  const drawerEv = events.find((e) => e.key === drawerKey) || null;

  const byCell = useMemo(() => {
    const m = new Map();
    if (view !== "timeline") return m;
    for (const e of shown) {
      const row = resource === "inspector" ? e.inspector || UNASSIGNED : e.branch || NO_BRANCH;
      const key = `${row}|${e.date}`;
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(e);
    }
    return m;
  }, [shown, view, resource]);

  let rows = [];
  if (resource === "inspector") {
    const names = inspF && inspF !== NONE ? inspectorNames.filter((n) => n === inspF) : inspectorNames;
    rows = [...names.map((n) => ({ key: n, label: n })), { key: UNASSIGNED, label: t.unassigned }];
  } else {
    const groups = new Map();
    for (const b of INSPECTION_BRANCHES) {
      const city = areaOf(b.code) || "";
      if (!groups.has(city)) groups.set(city, []);
      groups.get(city).push(b.code);
    }
    for (const city of [...groups.keys()].sort((a, b) => cityRank(a) - cityRank(b))) {
      rows.push({ key: `g:${city}`, label: city || t.cityOther, group: true });
      for (const code of groups.get(city)) rows.push({ key: code, label: branchLabel(code) });
    }
    if (shown.some((e) => !e.branch)) rows.push({ key: NO_BRANCH, label: t.noBranchRow });
  }

  const live = model?.live || EMPTY_KPI;
  const period = model ? kpisFor(events, { today, from: rangeFrom, to: rangeTo }) : EMPTY_KPI;
  // The change on the compliance card: this period against the same length just before it.
  const prevPeriod = model
    ? kpisFor(events, { today, from: addDays(rangeFrom, -days.length), to: addDays(rangeFrom, -1) })
    : EMPTY_KPI;
  const complianceChange =
    period.compliancePct != null && prevPeriod.compliancePct != null
      ? Math.round((period.compliancePct - prevPeriod.compliancePct) * 10) / 10
      : null;
  const complianceDelta =
    complianceChange == null
      ? null
      : {
          dir: complianceChange > 0 ? "up" : complianceChange < 0 ? "down" : "flat",
          text: `${complianceChange > 0 ? "+" : ""}${complianceChange}%`,
          note: t.kpiVsPrev,
        };
  const urgent = model?.urgent || [];

  // ----- writes: every change goes through the server, then the data reloads -----
  const moveMany = async (items) => {
    const list = items.filter((x) => x.ev?.id && x.ev.meta?.raw);
    if (!list.length) return;
    setBusy(true);
    try {
      for (const { ev, date, inspector } of list) {
        await updateAppointment(ev.id, movedPayload(ev.meta.raw, inspector === undefined ? { date } : { date, inspector }));
      }
      flash(fill(t.movedOk, { date: list[0].date }));
    } catch (err) {
      flash(`${t.errorPrefix} ${err?.message || err}`);
    } finally {
      setBusy(false);
      reload();
    }
  };

  const saveVisit = async (values) => {
    if (!values.branch || !values.date) {
      setFormError(t.form.needFields);
      return;
    }
    setBusy(true);
    setFormError("");
    try {
      if (form?.mode === "edit" && form.id) {
        const base = form.raw || {};
        const same =
          base.date === values.date &&
          (base.time || "") === (values.time || "") &&
          Number(base.remindMinutes ?? 30) === Number(values.remindMinutes);
        await updateAppointment(form.id, {
          ...newAppointmentPayload(values),
          done: !!base.done,
          source: base.source || "manual",
          basedOn: base.basedOn || "",
          reason: base.reason || "",
          notifiedAt: same ? base.notifiedAt || "" : "",
        });
      } else {
        await createAppointment(newAppointmentPayload(values));
      }
      setForm(null);
      flash(t.savedOk);
    } catch (err) {
      setFormError(`${t.errorPrefix} ${err?.message || err}`);
      return;
    } finally {
      setBusy(false);
    }
    reload();
  };

  const toggleDone = async (ev) => {
    const raw = ev.meta?.raw;
    if (!ev.id || !raw) return;
    setBusy(true);
    try {
      await updateAppointment(ev.id, { ...raw, done: !raw.done });
      flash(t.updatedOk);
    } catch (err) {
      flash(`${t.errorPrefix} ${err?.message || err}`);
    } finally {
      setBusy(false);
      reload();
    }
  };

  const removeVisit = async (ev) => {
    if (!ev.id || !window.confirm(t.deleteConfirm)) return;
    setBusy(true);
    try {
      await deleteAppointment(ev.id);
      setDrawerKey("");
      flash(t.deletedOk);
    } catch (err) {
      flash(`${t.errorPrefix} ${err?.message || err}`);
    } finally {
      setBusy(false);
      reload();
    }
  };

  // ----- forms and drawer ----------------------------------------------------
  const openNew = (day = selected) => {
    setFormError("");
    setDrawerKey("");
    setForm({
      mode: "new",
      id: null,
      raw: null,
      values: blankValues(day, branchF, inspF && inspF !== NONE ? inspF : ""),
    });
  };
  const openConfirm = (ev, overrides = {}) => {
    setFormError("");
    setDrawerKey("");
    setForm({ mode: "confirm", id: null, raw: null, values: proposalValues(ev, overrides) });
  };
  const openEdit = (ev) => {
    const raw = ev.meta?.raw;
    if (!ev.id || !raw) return;
    setFormError("");
    setDrawerKey("");
    setForm({ mode: "edit", id: ev.id, raw, values: valuesFromRaw(raw) });
  };
  const openDrawer = (ev) => setDrawerKey(ev.key);

  /** A chip dropped on a day (and optionally a timeline row). */
  const dropOn = (day, row) => {
    const ev = dragRef.current;
    dragRef.current = null;
    if (!ev) return;
    const inspectorDrop = row && resource === "inspector" ? (row.key === UNASSIGNED ? "" : row.key) : undefined;
    if (ev.movable && ev.id) {
      const sameInspector = inspectorDrop === undefined || inspectorDrop === (ev.inspector || "");
      if (ev.date === day && sameInspector) return;
      moveMany([{ ev, date: day, inspector: inspectorDrop }]);
      return;
    }
    if (ev.dashed) {
      const branchDrop = row && resource === "branch" && !row.group && row.key !== NO_BRANCH ? row.key : undefined;
      openConfirm(ev, {
        date: day,
        ...(inspectorDrop !== undefined ? { inspector: inspectorDrop } : {}),
        ...(branchDrop !== undefined ? { branch: branchDrop } : {}),
      });
    }
  };

  const startInspection = (ev) => {
    const route = checklistRoute(ev.meta?.raw?.visitType || "periodic", ev.branch);
    if (!route) {
      flash(t.drawer.noChecklist);
      return;
    }
    navigate(route);
  };

  const openMail = (ev) => {
    const branch = branchLabel(ev.branch);
    const subject = fill(t.mailSubject, { title: ev.title, branch, date: ev.date });
    const body = fill(t.mailBody, { title: ev.title, branch, date: ev.date, time: ev.time || "" });
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };
  const openWhatsapp = (ev) => {
    const text = fill(t.waText, { title: ev.title, branch: branchLabel(ev.branch), date: ev.date, time: ev.time || "" });
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };
  const icsOne = (ev) => downloadIcs([ev], `visit-${ev.date}-${String(ev.key).replace(/[^a-z0-9]+/gi, "-")}.ics`);
  const icsVisible = () => downloadIcs(shown, `compliance-${anchor.slice(0, 7)}.ics`);

  const pdfMonth = async () => {
    const grid = monthGridDays(anchor);
    const weeks = [];
    for (let i = 0; i < grid.length; i += 7) weeks.push(grid.slice(i, i + 7));
    const from = grid[0];
    const to = grid[grid.length - 1];
    const inGrid = events.filter((e) => e.date >= from && e.date <= to && matches(e, kinds, branchF, inspF));
    try {
      await exportMonthPdf({
        monthTitle: periodLabel("month", anchor, "en"),
        weeks,
        byDay: groupByDay(inGrid),
        anchorMonth: anchor.slice(0, 7),
        fileName: `compliance-${anchor.slice(0, 7)}.pdf`,
      });
    } catch (err) {
      flash(`${t.errorPrefix} ${err?.message || err}`);
    }
  };

  const enableAlerts = async () => {
    if (typeof Notification === "undefined") return;
    try {
      setNotice(await Notification.requestPermission());
    } catch {
      setNotice(Notification.permission);
    }
  };

  // ----- navigation and filters ---------------------------------------------
  const goToday = () => {
    const k = ymd(new Date());
    setAnchor(k);
    setSelected(k);
  };
  const step = (dir) => setAnchor((a) => shiftAnchor(view, a, dir));
  const selectDay = (day) => {
    setSelected(day);
    if (view === "month" && !inMonthOf(day, anchor)) setAnchor(day);
  };
  const toggleKind = (k) => setKinds((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
  const resetFilters = () => {
    setBranchF("");
    setInspF("");
    setKinds(ALL_KINDS);
  };

  // ----- planning suggestions -----------------------------------------------
  const suggestionRows = [];
  for (const w of model?.workload || []) {
    suggestionRows.push({
      key: `w:${w.inspector}:${w.date}`,
      text: fill(t.workload, { inspector: w.inspector, count: w.count, limit: w.limit, date: w.date }),
      action: w.suggestion
        ? {
            label: fill(t.moveTo, { date: w.suggestion.to }),
            run: () => moveMany([{ ev: byId.get(w.suggestion.id), date: w.suggestion.to }]),
          }
        : null,
    });
  }
  for (const c of model?.clusters || []) {
    suggestionRows.push({
      key: `c:${c.inspector}:${c.area}`,
      text: fill(t.cluster, { inspector: c.inspector, area: c.area, count: c.dates.length, date: c.targetDate }),
      action: c.ids.length
        ? {
            label: fill(t.moveTo, { date: c.targetDate }),
            run: () => moveMany(c.ids.map((id) => ({ ev: byId.get(id), date: c.targetDate }))),
          }
        : null,
    });
  }

  const showSide = view === "month" || view === "week" || view === "day";

  return (
    <div className="cal2" dir={isAr ? "rtl" : "ltr"} lang={lang}>
      <style>{CSS}</style>

      <header className="cal2-head">
        <div className="cal2-row">
          <button type="button" className="cal2-btn cal2-btn-ghost" onClick={() => navigate("/named-dashboard")}>
            {isAr ? <LuChevronRight /> : <LuChevronLeft />} {t.back}
          </button>
        </div>
        <div>
          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>
        </div>
        <div className="cal2-row">
          <button type="button" className="cal2-btn" onClick={goToday}>
            {t.today}
          </button>
          <button type="button" className="cal2-btn cal2-btn-primary" onClick={() => openNew()}>
            <LuCalendarPlus /> {t.newVisit}
          </button>
          <button type="button" className="cal2-btn" onClick={icsVisible}>
            <LuDownload /> {t.exportIcs}
          </button>
          <button type="button" className="cal2-btn" onClick={pdfMonth}>
            <LuFileText /> {t.exportPdf}
          </button>
          {notice === "default" ? (
            <button type="button" className="cal2-btn" onClick={enableAlerts}>
              <LuBell /> {t.alertsEnable}
            </button>
          ) : null}
          {notice === "denied" ? <span className="cal2-note">{t.alertsBlocked}</span> : null}
        </div>
      </header>

      <section className="cal2-kpis" aria-label={t.title}>
        <KpiCard
          tone="ok"
          icon={LuShieldCheck}
          label={t.kpi.compliance}
          value={period.compliancePct == null ? "—" : `${period.compliancePct}%`}
          delta={complianceDelta}
          sub={fill(t.kpiDue, { done: period.doneCount, count: period.dueCount })}
        />
        <KpiCard tone="bad" icon={LuTriangleAlert} label={t.kpi.overdue} value={live.overdueCount} />
        <KpiCard tone="warn" icon={LuCalendarClock} label={t.kpi.expiring} value={live.expiringCount} />
        <KpiCard tone="sched" icon={LuCalendarCheck} label={t.kpi.today} value={live.todayCount} />
      </section>

      {error ? (
        <div className="cal2-err" role="alert">
          {t.loadFailed} <button type="button" className="cal2-btn" onClick={reload}>{t.retry}</button>
        </div>
      ) : null}
      {loading && !model && !error ? <p className="cal2-note">{t.loading}</p> : null}

      <div className="cal2-two">
        <section className="cal2-panel cal2-urgent" aria-label={t.urgent}>
          <h2>{t.urgent}</h2>
          {urgent.length === 0 ? (
            <p className="cal2-note">{t.urgentNone}</p>
          ) : (
            <ul className="cal2-mini">
              {urgent.slice(0, 5).map((ev) => (
                <li key={ev.key}>
                  <span className="cal2-ttl2">
                    <b>{ev.title}</b>
                    <br />
                    <small>
                      {ev.date} · {h.statusText(ev.status)}
                    </small>
                  </span>
                  <button type="button" className="cal2-btn" onClick={() => openDrawer(ev)}>
                    {t.open}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="cal2-panel cal2-sug" aria-label={t.suggestions}>
          <h2>{t.suggestions}</h2>
          {suggestionRows.length === 0 ? (
            <p className="cal2-note">{t.noSuggestions}</p>
          ) : (
            suggestionRows.slice(0, 6).map((row) => (
              <div key={row.key} className="cal2-sug-row">
                <span>{row.text}</span>
                {row.action ? (
                  <button type="button" className="cal2-btn" disabled={busy} onClick={row.action.run}>
                    {row.action.label}
                  </button>
                ) : null}
              </div>
            ))
          )}
        </section>
      </div>

      <div className="cal2-toolbar">
        <div className="cal2-tabs" role="tablist" aria-label={t.title}>
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              className={view === v ? "on" : ""}
              onClick={() => setView(v)}
            >
              {t.views[v]}
            </button>
          ))}
        </div>
        <div className="cal2-nav">
          <button type="button" className="cal2-btn" onClick={() => step(-1)} aria-label={t.prev}>
            {isAr ? <LuChevronRight /> : <LuChevronLeft />}
          </button>
          <span className="cal2-period">{periodLabel(view, anchor, lang)}</span>
          <button type="button" className="cal2-btn" onClick={() => step(1)} aria-label={t.next}>
            {isAr ? <LuChevronLeft /> : <LuChevronRight />}
          </button>
        </div>
        {view === "timeline" ? (
          <div className="cal2-tabs" role="group" aria-label={t.rowsBy}>
            <button type="button" className={resource === "branch" ? "on" : ""} onClick={() => setResource("branch")}>
              {t.byBranch}
            </button>
            <button type="button" className={resource === "inspector" ? "on" : ""} onClick={() => setResource("inspector")}>
              {t.byInspector}
            </button>
          </div>
        ) : (
          <span />
        )}
      </div>

      <div className="cal2-filters">
        <select value={branchF} onChange={(e) => setBranchF(e.target.value)} aria-label={t.form.branch}>
          <option value="">{t.allBranches}</option>
          {INSPECTION_BRANCHES.map((b) => (
            <option key={b.code} value={b.code}>
              {branchLabel(b.code)}
            </option>
          ))}
        </select>
        <select value={inspF} onChange={(e) => setInspF(e.target.value)} aria-label={t.form.inspector}>
          <option value="">{t.allInspectors}</option>
          <option value={NONE}>{t.unassigned}</option>
          {inspectorNames.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <button type="button" className="cal2-btn cal2-btn-ghost" onClick={resetFilters}>
          {t.reset}
        </button>
      </div>
      <div className="cal2-types">
        {ALL_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            className={`cal2-type cal2-k-${k}${kinds.includes(k) ? " on" : ""}`}
            aria-pressed={kinds.includes(k)}
            onClick={() => toggleKind(k)}
          >
            {t.kindLabel[k]}
          </button>
        ))}
      </div>

      <div className={`cal2-main${showSide ? "" : " solo"}`}>
        <div className="cal2-view">
          {view === "month" || view === "week" ? (
            <MonthGrid
              days={days}
              anchor={anchor}
              byDay={byDay}
              selected={selected}
              today={today}
              weekdays={weekdays}
              dense={view === "week"}
              t={t}
              tipOf={tipOf}
              onSelect={selectDay}
              onOpen={openDrawer}
              onDragStart={(ev) => {
                dragRef.current = ev;
              }}
              onDrop={(day) => dropOn(day, null)}
            />
          ) : null}
          {view === "day" ? (
            <DayList
              days={days}
              byDay={byDay}
              today={today}
              t={t}
              h={h}
              dayTitle={dayTitle}
              onOpen={openDrawer}
              onDone={toggleDone}
              onStart={startInspection}
            />
          ) : null}
          {view === "agenda" ? (
            <DayList
              days={days}
              byDay={byDay}
              today={today}
              t={t}
              h={h}
              dayTitle={dayTitle}
              skipEmpty
              onOpen={openDrawer}
              onDone={toggleDone}
              onStart={startInspection}
            />
          ) : null}
          {view === "timeline" ? (
            <ResourceTimeline
              days={days}
              rows={rows}
              byCell={byCell}
              today={today}
              t={t}
              corner={resource === "inspector" ? t.byInspector : t.byBranch}
              tipOf={tipOf}
              onOpen={openDrawer}
              onDragStart={(ev) => {
                dragRef.current = ev;
              }}
              onDrop={(row, day) => dropOn(day, row)}
            />
          ) : null}
        </div>
        {showSide ? (
          <aside className="cal2-side">
            <DayPanel
              day={selected}
              events={selectedEvents}
              index={model?.index || {}}
              t={t}
              h={h}
              lang={lang}
              onOpen={openDrawer}
              onNew={() => openNew(selected)}
            />
          </aside>
        ) : null}
      </div>

      <div className="cal2-legend">
        <span>
          <i className="cal2-c-ok" />
          {t.legend.ok}
        </span>
        <span>
          <i className="cal2-c-sched" />
          {t.legend.sched}
        </span>
        <span>
          <i className="cal2-c-warn" />
          {t.legend.warn}
        </span>
        <span>
          <i className="cal2-c-bad" />
          {t.legend.bad}
        </span>
        <span>
          <i className="cal2-c-info" />
          {t.legend.info}
        </span>
        <span>
          <i style={{ background: "transparent", border: "1px dashed #64748b" }} />
          {t.legend.proposed}
        </span>
        <span>{t.hintDrag}</span>
      </div>

      {drawerEv ? (
        <EventDrawer
          ev={drawerEv}
          audits={model?.audits || []}
          ccp={model?.ccp || []}
          today={today}
          t={t}
          h={h}
          lang={lang}
          onClose={() => setDrawerKey("")}
          onStart={startInspection}
          onMail={openMail}
          onWhatsapp={openWhatsapp}
          onIcs={icsOne}
          onConfirm={(ev) => openConfirm(ev)}
          onEdit={openEdit}
          onDone={toggleDone}
          onDelete={removeVisit}
        />
      ) : null}

      {form ? (
        <VisitForm
          mode={form.mode}
          initial={form.values}
          branches={INSPECTION_BRANCHES}
          inspectors={inspectorNames}
          t={t}
          lang={lang}
          branchText={branchLabel}
          busy={busy}
          error={formError}
          onSave={saveVisit}
          onClose={() => {
            setForm(null);
            setFormError("");
          }}
        />
      ) : null}

      <Toast text={toast} />
    </div>
  );
}
