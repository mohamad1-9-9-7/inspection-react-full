// src/pages/monitor/branches/_shared/useDayTaken.jsx
//
// "One report per day" guard for branch input pages (FTR 1 / FTR 2 checklists).
//
// Duplicates came from two holes (Dec 2026 audit: FTR 2 cleanliness 11 days,
// oil 29, temperature 55):
//   1. some pages never asked the server whether the day was already filed;
//   2. the pages that did ask only re-asked when the DATE changed, so pressing
//      Save again after a successful save POSTed an identical second record.
// The hook answers "is this day filed?" for the picked date and lets the page
// flip it to taken right after its own save (markTaken).
import React, { useCallback, useEffect, useState } from "react";
import { API_BASE } from "../../../../config/api";
import { listReportDates, reportDateOf } from "./reportApi";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/* Targeted read first (one row); on a miss, the light date index (ids + dates,
   no payloads) as the backstop — never the full-payload scan, which is what
   getReportRowByDate falls back to. */
export async function findDayRow(type, d) {
  try {
    const qs = new URLSearchParams({ type, reportDate: d });
    const res = await fetch(`${API_BASE}/api/reports?${qs}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const j = await res.json().catch(() => null);
      const rows = Array.isArray(j) ? j : j?.data || j?.items || [];
      const hit = rows.find((r) => String(reportDateOf(r)).slice(0, 10) === d);
      if (hit) return hit;
    }
  } catch (err) { console.warn("useDayTaken.jsx: ignored error", err);
    /* fall back to the index */
   }
  const index = await listReportDates(type);
  return index.find((r) => String(r.reportDate || "").slice(0, 10) === d) || null;
}

const dayHasReport = async (type, d) => !!(await findDayRow(type, d));

export default function useDayTaken(type, date) {
  const d = String(date || "").slice(0, 10);
  const [state, setState] = useState({ busy: false, taken: false, error: "" });
  const [attempt, setAttempt] = useState(0); // bumped by retry()

  useEffect(() => {
    if (!ISO.test(d)) {
      setState({ busy: false, taken: false, error: "" });
      return undefined;
    }
    let abort = false;
    setState({ busy: true, taken: false, error: "" });
    dayHasReport(type, d)
      .then((taken) => { if (!abort) setState({ busy: false, taken, error: "" }); })
      .catch(() => {
        if (!abort) setState({ busy: false, taken: false, error: "Could not check this day on the server — try again." });
      });
    return () => { abort = true; };
  }, [type, d, attempt]);

  const markTaken = useCallback(() => setState((s) => ({ ...s, taken: true })), []);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  /* Messages a page can add to its validation list: saving stays blocked while
     the check runs, when it failed, and when the day already has a report. */
  const errors = !ISO.test(d)
    ? []
    : state.busy
    ? ["Checking whether this day already has a report…"]
    : state.error
    ? [state.error]
    : state.taken
    ? ["This day already has a report — only one report per day. Open it from the reports screen to edit it."]
    : [];

  return { ...state, markTaken, retry, errors };
}

/* Small status line under the date picker. */
export function DayTakenNote({ day, date }) {
  if (!ISO.test(String(date || "").slice(0, 10))) return null;
  const pill = { display: "inline-block", marginTop: 6, padding: "4px 10px", borderRadius: 999, fontWeight: 700 };
  if (day.busy) return <span style={{ ...pill, background: "#f1f5f9", color: "#475569" }}>⏳ Checking this day…</span>;
  if (day.error)
    return (
      <span style={{ ...pill, background: "#fef3c7", color: "#92400e" }}>
        ⚠️ {day.error}{" "}
        <button type="button" onClick={day.retry} style={{ marginInlineStart: 6, padding: "1px 8px", borderRadius: 8, border: "1px solid #92400e", background: "#fff", color: "#92400e", fontWeight: 700, cursor: "pointer" }}>↻ Retry</button>
      </span>
    );
  if (day.taken)
    return <span style={{ ...pill, background: "#fee2e2", color: "#991b1b" }}>⛔ This day already has a report</span>;
  return <span style={{ ...pill, background: "#dcfce7", color: "#166534" }}>✅ No report yet for this day</span>;
}
