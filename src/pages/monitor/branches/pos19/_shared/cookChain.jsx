// src/pages/monitor/branches/pos19/_shared/cookChain.jsx
// ───────────────────────────────────────────────────────────────────────────
// Al Warqa Kitchen cooking chain — suggestions in a side drawer.
//
//   Cooking ──► Cooling ──► Reheating ──► Hot Holding
//      └────────────────────────────────────┘
//
// Each later sheet shows, in a drawer on the right edge, the products already
// recorded on the earlier sheet(s) of the same day (Reheating also looks at
// yesterday's cooling: cooled food is usually reheated the next day). One tap
// drops the product (code, name, batch, and the earlier time/temperature where
// the sheet has a column for it) into the first empty row. Nothing is ever
// filled without a tap — they are suggestions, not automatic rows.
//
// The drawer is position:fixed (sticky is dead under #root overflow-x:hidden).
// ───────────────────────────────────────────────────────────────────────────
import React, { useEffect, useMemo, useState } from "react";
import { getReportByDate } from "./reportsApi";

export const CHAIN_TYPES = {
  cooking: "pos19_cooking_temperature",
  cooling: "pos19_cooling_log",
  reheating: "pos19_reheating_log",
  hotHolding: "pos19_hot_holding_temperature",
};

const STAGE_LABEL = {
  cooking: "Cooking",
  cooling: "Cooling",
  reheating: "Reheating",
};

const norm = (s) => String(s ?? "").trim();
const keyOf = (code, name) => norm(code).toUpperCase() || norm(name).toLowerCase();

function prevDay(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** One saved sheet → suggestion rows. */
function rowsFrom(stage, payload, date) {
  const list = Array.isArray(payload?.entries) ? payload.entries : [];
  if (stage === "cooking") {
    return list
      .filter((e) => norm(e.productName) || norm(e.productCode))
      .map((e) => ({
        stage, date,
        code: norm(e.productCode), name: norm(e.productName), batch: norm(e.batch),
        time: norm(e.endTime), temp: norm(e.coreTemp), result: norm(e.result),
      }));
  }
  if (stage === "cooling") {
    return list
      .filter((e) => norm(e.foodItem) || norm(e.foodItemCode))
      .map((e) => ({
        stage, date,
        code: norm(e.foodItemCode), name: norm(e.foodItem), batch: norm(e.batchNo),
        time: norm(e.check6hTime || e.check2hTime), temp: norm(e.check6hTemp || e.check2hTemp),
      }));
  }
  if (stage === "reheating") {
    return list
      .filter((e) => norm(e.foodItem) || norm(e.foodItemCode))
      .map((e) => ({
        stage, date,
        code: norm(e.foodItemCode), name: norm(e.foodItem), batch: norm(e.batchNo),
        time: norm(e.endTime), temp: norm(e.finalTemp),
      }));
  }
  return [];
}

/**
 * Suggestions for a sheet. `sources` = [{ stage, daysBack: 0|1 }].
 * Returns { items, loading }. Same product twice (same code / name) keeps
 * the newest record.
 */
export function useChainSuggestions(sources, reportDate) {
  const [state, setState] = useState({ items: [], loading: false });
  const sig = JSON.stringify(sources);

  useEffect(() => {
    if (!reportDate) return undefined;
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    (async () => {
      const jobs = [];
      JSON.parse(sig).forEach(({ stage, daysBack = 0 }) => {
        let d = reportDate;
        for (let i = 0; i <= daysBack; i += 1) {
          const date = d;
          jobs.push(
            getReportByDate(CHAIN_TYPES[stage], date)
              .then((row) => rowsFrom(stage, row?.payload, date))
              .catch(() => [])
          );
          d = prevDay(d);
        }
      });
      const all = (await Promise.all(jobs)).flat();
      // newest first: today before yesterday, later stage before earlier
      all.sort((a, b) => b.date.localeCompare(a.date));
      const seen = new Set();
      const items = all.filter((s) => {
        const k = `${s.stage}|${keyOf(s.code, s.name)}|${s.batch}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
      if (alive) setState({ items, loading: false });
    })();
    return () => { alive = false; };
  }, [sig, reportDate]);

  return state;
}

/**
 * Put `patch` in the first row that `isEmpty`, else append a new row.
 */
export function fillFirstEmpty(rows, emptyRow, isEmpty, patch) {
  const i = rows.findIndex(isEmpty);
  if (i < 0) return [...rows, { ...emptyRow(), ...patch }];
  const next = [...rows];
  next[i] = { ...next[i], ...patch };
  return next;
}

/** Keys (code or name) already on the sheet → shown as ✓ in the drawer. */
export function takenKeys(rows, codeKey, nameKey) {
  return new Set(rows.map((r) => keyOf(r?.[codeKey], r?.[nameKey])).filter(Boolean));
}

/**
 * The drawer. `items` from useChainSuggestions; `taken` from takenKeys;
 * `onPick(item)` fills the sheet.
 */
export function CookChainPanel({ items, loading, taken, onPick, title = "From earlier sheets" }) {
  // open on a wide screen; on a phone it starts as the side tab only
  const [open, setOpen] = useState(() => (typeof window === "undefined" ? true : window.innerWidth >= 900));
  const fresh = useMemo(() => items.filter((s) => !taken.has(keyOf(s.code, s.name))).length, [items, taken]);

  if (!loading && items.length === 0) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={open ? "Hide suggestions" : "Show suggestions"}
        style={{
          position: "fixed", right: open ? "min(300px, 85vw)" : 0, top: "38%", zIndex: 60,
          background: "#1d4ed8", color: "#fff", border: "none", cursor: "pointer",
          borderRadius: "10px 0 0 10px", padding: "12px 8px", fontWeight: 800, fontSize: 13,
          writingMode: "vertical-rl", boxShadow: "-4px 4px 14px rgba(15,23,42,.18)",
        }}
      >
        💡 Suggestions{fresh ? ` (${fresh})` : ""}
      </button>

      {open && (
        <aside
          style={{
            position: "fixed", right: 0, top: 70, bottom: 16, width: 300, maxWidth: "85vw", zIndex: 59,
            background: "#fff", borderLeft: "1px solid #dbe3f4", borderRadius: "12px 0 0 12px",
            boxShadow: "-8px 0 24px rgba(15,23,42,.14)", display: "flex", flexDirection: "column",
          }}
        >
          <div style={{ padding: "12px 14px", borderBottom: "1px solid #e2e8f0", background: "#eff6ff", borderRadius: "12px 0 0 0" }}>
            <div style={{ fontWeight: 900, color: "#1e3a8a" }}>💡 {title}</div>
            <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>
              Tap a product to add it to the next empty row.
            </div>
          </div>
          <div style={{ overflowY: "auto", padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            {loading && <div style={{ color: "#64748b", fontWeight: 700, fontSize: 12 }}>Loading…</div>}
            {items.map((s, i) => {
              const done = taken.has(keyOf(s.code, s.name));
              const failed = /fail/i.test(s.result || "");
              return (
                <button
                  key={`${s.stage}-${s.code}-${s.name}-${s.batch}-${i}`}
                  type="button"
                  onClick={() => onPick(s)}
                  title={done ? "Already on this sheet — tap to add it again" : "Add to the sheet"}
                  style={{
                    textAlign: "left", cursor: "pointer", borderRadius: 10, padding: "8px 10px",
                    border: `1px solid ${done ? "#e2e8f0" : failed ? "#fecaca" : "#bfdbfe"}`,
                    background: done ? "#f8fafc" : failed ? "#fef2f2" : "#fff",
                    opacity: done ? 0.6 : 1,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 6, fontSize: 11, fontWeight: 800 }}>
                    <span style={{ color: "#1d4ed8" }}>{STAGE_LABEL[s.stage] || s.stage}{s.date ? ` · ${s.date.slice(5)}` : ""}</span>
                    <span style={{ color: done ? "#16a34a" : "#94a3b8" }}>{done ? "✓ on sheet" : "＋ add"}</span>
                  </div>
                  <div style={{ fontWeight: 800, color: "#0b1f4d", fontSize: 13, marginTop: 2 }}>
                    {s.code ? <span style={{ color: "#4f46e5" }}>{s.code} · </span> : null}{s.name || "—"}
                  </div>
                  <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                    {[s.batch && `Batch ${s.batch}`, s.time, s.temp && `${s.temp}°C`, failed && "FAIL"].filter(Boolean).join(" · ")}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}
    </>
  );
}
