// src/pages/calendar/useCompliance.js
// Loads every source once and builds the shared model: the event list, the day index
// (e-mails, training, NCRs…), the live KPIs and the planning suggestions. The views only
// read this model; the rules live in engine/.
import { useCallback, useEffect, useMemo, useState } from "react";
import { loadCalendarRecords, loadComplianceRecords } from "./calendarApi";
import { buildCalendarIndex } from "./calendarData";
import { appointmentsFrom, auditsFrom, ccpDeviationsFrom, expiryItemsFrom, latestPerSubject, municipalFrom } from "./engine/sources";
import { PLANNED_KINDS, buildEvents, kpisFor, urgentList } from "./engine/events";
import { areaSuggestions, workloadWarnings } from "./engine/rules";
import { ymd } from "./engine/dates";

const toPlanItem = (e) => ({
  id: e.id,
  date: e.date,
  inspector: e.inspector,
  area: e.area,
  severity: e.severity,
  movable: e.movable,
});

export default function useCompliance() {
  const [raw, setRaw] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [today, setToday] = useState(() => ymd(new Date()));

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError("");
    Promise.all([loadCalendarRecords(ctrl.signal), loadComplianceRecords(ctrl.signal)])
      .then(([core, comp]) => {
        setRaw({ core, comp });
        setToday(ymd(new Date()));
      })
      .catch((err) => {
        if (err?.name !== "AbortError") setError(String(err?.message || err));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const model = useMemo(() => {
    if (!raw) return null;
    const { core, comp } = raw;
    const audits = auditsFrom(core.audits || []);
    const ccp = ccpDeviationsFrom(comp.ccp || []);
    const expiry = latestPerSubject(expiryItemsFrom(comp));
    const municipal = municipalFrom(core.visits || []);
    const appointments = appointmentsFrom(core.appointments || []);
    const events = buildEvents({ audits, ccp, expiry, appointments, municipal, today });
    const planned = events.filter((e) => PLANNED_KINDS.includes(e.kind) && e.status !== "done").map(toPlanItem);
    return {
      audits,
      ccp,
      events,
      index: buildCalendarIndex(core),
      workload: workloadWarnings(planned),
      clusters: areaSuggestions(planned),
      urgent: urgentList(events),
      live: kpisFor(events, { today }),
    };
  }, [raw, today]);

  return { loading, error, model, reload, today };
}
