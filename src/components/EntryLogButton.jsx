// src/components/EntryLogButton.jsx
//
// 🕒 Admin-only button in the top toolbar: "who entered the reports on this
// page, and when". It lists every report the current page has loaded from
// /api/reports (captured in utils/authFetch.js → utils/entryStamp.js), so it
// works on every view page without wiring each one. Newest entry first,
// searchable by account / report / date / reference.
import React, { Suspense, lazy, useEffect, useState } from "react";
import { isAdminViewer, loadedRows, subscribeRows } from "../utils/entryStamp";

const EntryLogPanel = lazy(() => import("./EntryLogPanel"));

export default function EntryLogButton() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const admin = isAdminViewer();

  useEffect(() => {
    if (!admin) return undefined;
    const sync = () => setCount(loadedRows().length);
    sync();
    return subscribeRows(sync);
  }, [admin]);

  // a new page starts a new list
  useEffect(() => {
    if (!admin) return undefined;
    const t = setInterval(() => setCount(loadedRows().length), 1500);
    return () => clearInterval(t);
  }, [admin]);

  if (!admin) return null;
  return (
    <>
      <button
        type="button"
        className="elb"
        onClick={() => setOpen((v) => !v)}
        title="سجل الإدخال — من أدخل تقارير هذه الصفحة ومتى (للأدمن فقط)"
        aria-label="Entry log"
        style={{
          position: "relative", width: 32, height: 32, borderRadius: 999,
          border: "1px solid rgba(15,23,42,.12)", background: open ? "#0f172a" : "#fff",
          color: open ? "#fff" : "#0f172a", cursor: "pointer", display: "grid", placeItems: "center",
        }}
      >
        🕒
        {count ? (
          <span style={{
            position: "absolute", top: -7, right: -9, minWidth: 17, height: 17, padding: "0 4px",
            borderRadius: 999, background: "#4f46e5", color: "#fff", fontSize: 10, lineHeight: "17px",
            fontWeight: 900, boxShadow: "0 0 0 2px #fff",
          }}>{count > 999 ? "999+" : count}</span>
        ) : null}
      </button>
      {open ? (
        <Suspense fallback={null}>
          <EntryLogPanel onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}
