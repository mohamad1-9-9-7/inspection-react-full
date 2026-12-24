// src/pages/monitor/branches/pos19/_shared/pos19EntryKit.jsx
// ───────────────────────────────────────────────────────────────────────────
// Shared helpers that make the POS 19 (Al Warqa Kitchen) input sheets quicker
// to fill:
//
//   usePos19Day(type, date, { onLoad, onBlank })
//       Opens the day's saved report in the same page (edit mode) instead of
//       locking the sheet and sending the user to the View screen.
//   savePos19Report({ ... })
//       One save path: PUT over the opened record, POST a new one, keep it on
//       the device when offline (utils/reportOutbox).
//   useCheckedBy() + <CheckedByField />
//       "Checked by" the FTR 1 way: employee number → locked name from the
//       Staff Directory. (Only Checked by — FTR 1's extra "Created by" box is
//       deliberately not added here.)
//   <TickCell /> + tickAll()
//       One tap cycles a cell  empty → √ → ✗ → empty;  "All √" fills a sheet.
//   <FoodItemInput />
//       Pick a product from the catalog, or keep typing free text.
// ───────────────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useRef, useState } from "react";
import { saveReport as outboxSave, newOutboxId, queuedMessage } from "../../../../../utils/reportOutbox";
import { getReportByDate, reportId, invalidateReportDates, listReportDates } from "./reportsApi";
import { readDayFresh, mergeEntries, withRowIds } from "./pos19Quick";
import { useStaffDirectory } from "../../_shared/staffRegistry";
import { makeEmployeeFinder } from "../../ftr1/ftr1Signatures";
import { EmpNoField } from "../../ftr1/CreatorBadge";
import {
  ItemNameInput,
  ItemCodeInput,
  useCatalogIndex,
  normalizeName as normalizeCatalogName,
} from "../../_shared/CodedProductField";
import { normalizeCode as normalizeCatalogCode } from "../../_shared/ProductPicker";
import { notify } from '../../../../../utils/notify';

export const REPORTER = "pos19";
export const TICK_OK = "√";
export const TICK_BAD = "✗";

const norm = (s) => String(s ?? "").trim();

/** Today in Dubai as YYYY-MM-DD. */
export function todayDubai() {
  try {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
  } catch {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
}

/* ══════════════════════════════════════ Day record (edit in place) */

/**
 * Loads the saved report for (type, reportDate) and hands its payload to
 * `onLoad`. When the date has no report, `onBlank` runs — but only if the
 * screen was showing another day's saved record, so a slow reply never wipes
 * what the user has already started typing on a fresh sheet.
 */
export function usePos19Day(type, reportDate, { onLoad, onBlank } = {}) {
  const [existingId, setExistingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const reqRef = useRef(0);
  const baseRef = useRef({}); // the loaded payload — unknown fields survive an update
  const loadedRef = useRef(false);
  const cbRef = useRef({ onLoad, onBlank });
  cbRef.current = { onLoad, onBlank };
  const sheetIdRef = useRef(newOutboxId());

  const flash = useCallback((text, ms = 2500) => {
    setMsg(text);
    if (ms) setTimeout(() => setMsg((m) => (m === text ? "" : m)), ms);
  }, []);

  useEffect(() => {
    if (!type || !reportDate) return undefined;
    const myReq = ++reqRef.current;
    setLoading(true);
    (async () => {
      try {
        const row = await getReportByDate(type, reportDate);
        if (myReq !== reqRef.current) return;
        if (row) {
          const p = row.payload || {};
          baseRef.current = p;
          loadedRef.current = true;
          setExistingId(reportId(row));
          cbRef.current.onLoad?.(p);
          setMsg("📝 Loaded the saved report — edit mode");
        } else {
          baseRef.current = {};
          setExistingId(null);
          if (loadedRef.current) cbRef.current.onBlank?.();
          loadedRef.current = false;
          flash("✏️ New report");
        }
      } catch {
        if (myReq === reqRef.current) flash("⚠️ Could not load the saved report", 3500);
      } finally {
        if (myReq === reqRef.current) setLoading(false);
      }
    })();
    return undefined;
  }, [type, reportDate, flash]);

  /** Clear back to a new sheet (the 🆕 button). */
  const startNew = useCallback(() => {
    baseRef.current = {};
    loadedRef.current = false;
    setExistingId(null);
    cbRef.current.onBlank?.();
  }, []);

  return {
    existingId,
    editing: !!existingId,
    loading,
    msg,
    flash,
    startNew,
    base: () => baseRef.current,
    sheetId: sheetIdRef.current,
    setSaved: (id, payload) => {
      if (id != null) setExistingId(id);
      baseRef.current = payload || baseRef.current;
      loadedRef.current = true;
    },
  };
}

/**
 * Save the sheet. `day` is the usePos19Day() result; `dateStatus` the
 * useReportDateStatus() result. Returns true when it was saved or queued.
 *
 * `merge` = { slots: [...] } for sheets that also take phone (QR) entries:
 * the server copy is read first and the phone's rows / readings are kept
 * (see pos19Quick.mergeEntries). A day the phone created meanwhile is
 * updated instead of being filed twice.
 */
export async function savePos19Report({ type, payload, day, dateStatus, label, merge }) {
  let merged = { ...(day?.base?.() || {}), ...payload, savedAt: Date.now() };
  let id = day?.existingId || null;
  if (merge && navigator.onLine !== false) {
    try {
      const fresh = await readDayFresh(type, merged.reportDate);
      if (fresh) {
        id = id || reportId(fresh);
        merged = { ...(fresh.payload || {}), ...merged, entries: mergeEntries(merged.entries, fresh.payload?.entries, merge.slots) };
      } else {
        merged.entries = withRowIds(merged.entries || []);
      }
    } catch {
      merged.entries = withRowIds(merged.entries || []);
    }
  }
  if (!id && !merged._outboxId) merged._outboxId = `${day?.sheetId || newOutboxId()}:${merged.reportDate || ""}`;
  try {
    const r = await outboxSave({
      body: { reporter: REPORTER, type, payload: merged },
      id,
      label: label || `POS 19 ${type} ${merged.reportDate || ""}`,
    });
    if (r.queued) {
      day?.flash?.(queuedMessage("ar"), 6000);
      return true;
    }
    const savedId = reportId(r.report) ?? id;
    day?.setSaved?.(savedId, merged);
    invalidateReportDates(type);
    dateStatus?.refresh?.();
    merge?.onMerged?.(merged);
    day?.flash?.(id ? "✅ Updated" : "✅ Saved");
    return true;
  } catch (err) {
    if (err?.status === 409) {
      notify("⚠️ A report already exists for this date — reload the page to open it.\nيوجد تقرير محفوظ لنفس التاريخ — أعد فتح الصفحة لتعديله.");
      dateStatus?.refresh?.();
      return false;
    }
    notify("❌ Save failed: " + (err?.message || String(err)));
    return false;
  }
}

/** Small status pill + 🆕 button for the toolbar. */
export function DayStatus({ day, style }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap", ...style }}>
      {day.loading && <span style={PILL.load}>Loading…</span>}
      {!day.loading && day.msg && <span style={day.editing ? PILL.edit : PILL.ok}>{day.msg}</span>}
      {day.editing && (
        <button
          type="button"
          onClick={() => { if (window.confirm("Start a new blank sheet?")) day.startNew(); }}
          style={PILL.btn}
        >
          🆕 New
        </button>
      )}
    </span>
  );
}

const PILL = {
  load: { padding: "6px 10px", background: "#f1f5f9", color: "#475569", borderRadius: 8, fontSize: 12, fontWeight: 700 },
  edit: { padding: "6px 10px", background: "#fef3c7", color: "#92400e", borderRadius: 8, fontSize: 12, fontWeight: 700 },
  ok: { padding: "6px 10px", background: "#e0f2fe", color: "#075985", borderRadius: 8, fontSize: 12, fontWeight: 700 },
  btn: { background: "#fff", color: "#334155", border: "1px solid #e2e8f0", borderRadius: 8, padding: "6px 12px", fontWeight: 700, cursor: "pointer" },
};

/* ══════════════════════════════════════ Copy rows from the last sheet */

/**
 * The newest saved sheet of `type` dated BEFORE `reportDate` → its rows with
 * only the identity fields (`keepKeys`: item name, section …). Results, ticks
 * and remarks are never copied. Returns { date, rows } or null.
 */
export async function loadLastRows(type, reportDate, keepKeys, { rowsOf = (p) => p.entries } = {}) {
  const dates = await listReportDates(type, { force: true });
  const prev = dates.find((d) => d < reportDate);
  if (!prev) return null;
  const row = await getReportByDate(type, prev);
  const list = Array.isArray(rowsOf(row?.payload || {})) ? rowsOf(row.payload) : [];
  const rows = list
    .map((r) => Object.fromEntries(keepKeys.map((k) => [k, r?.[k] ?? ""])))
    .filter((r) => keepKeys.some((k) => norm(r[k])));
  return rows.length ? { date: prev, rows } : null;
}

/**
 * "📋 Copy from last sheet" — only on a NEW sheet. `onCopy(rows)` gets rows
 * holding just `keepKeys`; the page merges them over its empty row shape.
 */
export function CopyLastButton({ type, reportDate, keepKeys, onCopy, day, rowsOf, style }) {
  const [busy, setBusy] = useState(false);
  if (day?.editing || day?.loading) return null;
  const run = async () => {
    setBusy(true);
    try {
      const last = await loadLastRows(type, reportDate, keepKeys, { rowsOf });
      if (!last) { day?.flash?.("ℹ️ No earlier sheet to copy from", 3500); return; }
      if (!window.confirm(`Copy ${last.rows.length} rows from ${last.date}?\n(names only — results stay empty)`)) return;
      onCopy(last.rows);
      day?.flash?.(`📋 Copied ${last.rows.length} rows from ${last.date}`, 4000);
    } catch {
      day?.flash?.("⚠️ Could not load the last sheet", 3500);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={run}
      disabled={busy}
      title="Fill the rows (names / sections) from the last saved sheet — results stay empty"
      style={{
        background: "#fff", color: "#1d4ed8", border: "1px solid #bfdbfe", borderRadius: 10,
        padding: "10px 14px", fontWeight: 800, cursor: busy ? "wait" : "pointer", ...style,
      }}
    >
      {busy ? "⏳" : "📋"} Copy from last sheet
    </button>
  );
}

/* ══════════════════════════════════════ Checked by (FTR 1 pattern) */

/**
 * Employee number → locked name. A report saved before this change carries
 * only a typed name; it is kept as-is until a number is entered.
 */
export function useCheckedBy(directory) {
  const dir = directory || {};
  const find = makeEmployeeFinder(dir.byNo);
  const [empNo, setEmpNo] = useState("");
  const [legacyName, setLegacyName] = useState("");

  const match = find(empNo);
  const name = match ? match.name : norm(empNo) ? "" : legacyName;
  const unknown = !!norm(empNo) && !dir.loading && !match;

  const errors = [];
  if (!norm(empNo) && !legacyName) errors.push("Checked by: enter the employee number.");
  else if (unknown) errors.push(`Checked by: employee number "${norm(empNo)}" was not found in the Staff Directory.`);

  return {
    empNo,
    setEmpNo,
    name,
    unknown,
    errors,
    /** payload fields */
    fields: () => ({ checkedBy: name, checkedByEmpNo: norm(empNo) }),
    load: (p = {}) => {
      setEmpNo(norm(p.checkedByEmpNo));
      setLegacyName(norm(p.checkedByEmpNo) ? "" : norm(p.checkedBy));
    },
    reset: () => { setEmpNo(""); setLegacyName(""); },
  };
}

/** useCheckedBy over its own Staff Directory read (pages without a roster). */
export function usePos19CheckedBy() {
  return useCheckedBy(useStaffDirectory());
}

export function CheckedByField({ sig, label = "Checked by:" }) {
  return (
    <EmpNoField
      label={label}
      icon="🧑‍💼"
      title="Employee number of the person who checked the sheet"
      empNo={sig.empNo}
      name={sig.name}
      unknown={sig.unknown}
      onEmpNoChange={sig.setEmpNo}
    />
  );
}

/**
 * Employee-number lookup for per-row name cells: `find(no)` → { name } | null.
 * One Staff Directory read per page.
 */
export function usePos19EmployeeFinder() {
  const dir = useStaffDirectory();
  return { find: makeEmployeeFinder(dir.byNo), loading: !!dir.loading };
}

/**
 * Compact table cell: employee number → locked name underneath. Stored as two
 * row fields (`<field>EmpNo` and `<field>` = the name). A row saved before this
 * change has only a typed name: it is shown until a number is entered.
 * `onChange({ empNo, name })`.
 */
export function EmpNoCell({ empNo = "", name = "", finder, onChange, disabled = false }) {
  const no = norm(empNo);
  const hit = no && finder ? finder.find(no) : null;
  const unknown = !!no && finder && !finder.loading && !hit;
  const shown = hit ? hit.name : no ? "" : name;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
      <input
        type="text"
        inputMode="numeric"
        disabled={disabled}
        placeholder="Emp. No."
        value={empNo}
        onChange={(e) => {
          const v = e.target.value;
          const h = norm(v) && finder ? finder.find(v) : null;
          onChange({ empNo: v, name: h ? h.name : "" });
        }}
        title={unknown ? "Employee number not found in the Staff Directory" : "Employee number — the name fills itself"}
        style={{
          width: "100%", boxSizing: "border-box", borderRadius: 6, padding: "3px 4px", textAlign: "center",
          fontWeight: 700, fontSize: 12, minWidth: 0,
          border: `1px solid ${unknown ? "#ef4444" : "#c7d2fe"}`, background: unknown ? "#fef2f2" : "#fff",
        }}
      />
      <span
        title={shown || ""}
        style={{
          fontSize: 11, fontWeight: 700, color: unknown ? "#dc2626" : "#0b1f4d", minHeight: 14,
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}
      >
        {shown ? `🔒 ${shown}` : unknown ? "Not found" : ""}
      </span>
    </div>
  );
}

/**
 * Re-resolve every row's name from its number just before saving (the
 * directory may have loaded after the number was typed).
 */
export function resolveEmpNames(rows, field, finder) {
  const k = `${field}EmpNo`;
  return rows.map((r) => {
    const no = norm(r?.[k]);
    if (!no || !finder) return r;
    const hit = finder.find(no);
    return hit ? { ...r, [field]: hit.name } : r;
  });
}

/** Rows whose number is typed but not in the directory → error lines. */
export function unknownEmpErrors(rows, field, finder, label) {
  if (!finder || finder.loading) return [];
  const k = `${field}EmpNo`;
  const bad = [];
  rows.forEach((r, i) => {
    const no = norm(r?.[k]);
    if (no && !finder.find(no)) bad.push(`${label} (row ${i + 1}): employee number "${no}" was not found.`);
  });
  return bad;
}

/* ══════════════════════════════════════ √ / ✗ tap cells */

const NEXT = { "": TICK_OK, [TICK_OK]: TICK_BAD, [TICK_BAD]: "" };

/** One tap: empty → √ → ✗ → empty. */
export function TickCell({ value = "", onChange, disabled = false, title }) {
  const v = value === TICK_OK || value === TICK_BAD ? value : value ? value : "";
  const ok = v === TICK_OK;
  const bad = v === TICK_BAD;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(NEXT[v] ?? TICK_OK)}
      title={title || "Tap: √ Satisfactory → ✗ Needs improvement → empty"}
      aria-label={ok ? "Satisfactory" : bad ? "Needs improvement" : "Not marked"}
      style={{
        width: "100%",
        minWidth: 44,
        height: 34,
        borderRadius: 8,
        border: `1px solid ${ok ? "#16a34a" : bad ? "#dc2626" : "#cbd5e1"}`,
        background: ok ? "#16a34a" : bad ? "#dc2626" : "#fff",
        color: ok || bad ? "#fff" : "#94a3b8",
        fontWeight: 900,
        fontSize: 16,
        cursor: disabled ? "default" : "pointer",
        lineHeight: 1,
      }}
    >
      {v || "·"}
    </button>
  );
}

/**
 * Fill every empty tick in `keys` with √ (rows where `isActive(row)` is true —
 * by default every row). Cells already marked ✗ are left alone.
 */
export function tickAll(rows, keys, isActive = () => true) {
  return rows.map((r) => {
    if (!isActive(r)) return r;
    const next = { ...r };
    keys.forEach((k) => { if (!norm(next[k])) next[k] = TICK_OK; });
    return next;
  });
}

export function AllTickButton({ onClick, label = "All √", style }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Mark every empty cell as √ (cells already ✗ stay)"
      style={{
        background: "#16a34a",
        color: "#fff",
        border: "none",
        borderRadius: 10,
        padding: "10px 14px",
        fontWeight: 800,
        cursor: "pointer",
        boxShadow: "0 4px 12px rgba(22,163,74,.25)",
        ...style,
      }}
    >
      ✓ {label}
    </button>
  );
}

/* ══════════════════════════════════════ Catalog item (free text allowed) */

/**
 * Product name from the catalog. Picking a suggestion also hands back the
 * item code (`onChange(name, code)`); free text is still accepted.
 */
export function FoodItemInput({ value = "", code = "", onChange, style, placeholder = "Item (catalog or free text)", title }) {
  const { byName } = useCatalogIndex();
  return (
    <ItemNameInput
      name={value}
      code={code}
      placeholder={placeholder}
      title={title}
      style={style}
      // Free text keeps no code: a code only sticks while the name is a catalog name.
      onChange={({ name, code: c }) => onChange(name, byName.has(normalizeCatalogName(name)) ? c || "" : "")}
    />
  );
}

/* ══════════════════════════════════════ Staff roster (Personal Hygiene) */

export const POS19_HYGIENE_FORM_KEY = "pos19_personal_hygiene";

/* ══════════════════════════════════════ Al Warqa Kitchen constants */

/** What the sheets SHOW. payload.branch stays "POS 19" — it is the record's identity. */
export const BRANCH_LABEL = "Al Warqa Kitchen";
export const SECTION_LABEL = "Kitchen";

/* ══════════════════════════════════════ 12-hour time (AM / PM) */

const pad2 = (n) => String(n).padStart(2, "0");

/** "14:05" | "2:05 PM" | "02:05 pm" → { h: 2, m: "05", ap: "PM" } (null when empty/unknown). */
export function parseTime12(v) {
  const t = String(v ?? "").trim();
  if (!t) return null;
  let m = t.match(/^(\d{1,2}):(\d{2})\s*([AaPp])\.?[Mm]?\.?$/);
  if (m) {
    const h = Math.min(12, Math.max(1, Number(m[1]) || 12));
    return { h, m: m[2], ap: /p/i.test(m[3]) ? "PM" : "AM" };
  }
  m = t.match(/^(\d{1,2}):(\d{2})/);
  if (m) {
    const H = Number(m[1]) % 24;
    return { h: H % 12 || 12, m: m[2], ap: H >= 12 ? "PM" : "AM" };
  }
  return null;
}

/** Any stored time → "02:05 PM" (unknown text is returned as it is). */
export function formatTime12(v) {
  const p = parseTime12(v);
  return p ? `${pad2(p.h)}:${p.m} ${p.ap}` : String(v ?? "");
}

/** Now in Dubai as "02:05 PM". */
export function nowTime12() {
  try {
    return new Date().toLocaleTimeString("en-US", { timeZone: "Asia/Dubai", hour: "2-digit", minute: "2-digit", hour12: true });
  } catch {
    const d = new Date();
    return formatTime12(`${d.getHours()}:${pad2(d.getMinutes())}`);
  }
}

const HOURS12 = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 60 }, (_, i) => pad2(i));

/**
 * Time in 12-hour form: hour · minute · AM/PM. The value is stored as
 * "02:05 PM"; an old "14:05" from the 24-hour box still opens correctly.
 * The ⏱ button stamps the current Dubai time.
 */
export function Time12Input({ value = "", onChange, disabled = false, style, size }) {
  const p = parseTime12(value);
  const set = (patch) => {
    const cur = p || { h: 12, m: "00", ap: "AM" };
    const n = { ...cur, ...patch };
    onChange(`${pad2(n.h)}:${n.m} ${n.ap}`);
  };
  const lg = size === "lg";
  const sel = {
    border: "1px solid #c7d2fe", borderRadius: lg ? 8 : 6, padding: lg ? "0 4px" : "4px 2px", background: "#fff",
    fontSize: 12, minWidth: 0, flex: "1 1 0", color: "#0b1f4d", ...(lg ? { height: 40, fontWeight: 700 } : {}),
  };
  return (
    <div style={{ display: "flex", gap: 2, alignItems: "center", minWidth: 0, ...style }}>
      <select disabled={disabled} value={p ? p.h : ""} onChange={(e) => set({ h: Number(e.target.value) })} style={sel} aria-label="Hour">
        <option value="">--</option>
        {HOURS12.map((h) => <option key={h} value={h}>{pad2(h)}</option>)}
      </select>
      <select disabled={disabled} value={p ? p.m : ""} onChange={(e) => set({ m: e.target.value })} style={sel} aria-label="Minute">
        <option value="">--</option>
        {MINUTES.map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
      <select disabled={disabled} value={p ? p.ap : ""} onChange={(e) => set({ ap: e.target.value })} style={sel} aria-label="AM / PM">
        <option value="">--</option>
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
      {!disabled && (
        <button
          type="button"
          title="Now"
          onClick={() => onChange(nowTime12())}
          style={{ border: "1px solid #c7d2fe", background: "#eef2ff", borderRadius: 6, padding: "3px 4px", cursor: "pointer", fontSize: 12, flex: "0 0 auto" }}
        >
          ⏱
        </button>
      )}
    </div>
  );
}

/* ══════════════════════════════════════ Item code → locked product name */

/**
 * The code is typed (or picked); the name follows from the catalog and is
 * locked. `onChange({ code, name })`.
 */
export function ProductCodeInput({ code = "", name = "", onChange, style, placeholder = "Code or name" }) {
  const { byCode } = useCatalogIndex();
  return (
    <ItemCodeInput
      code={code}
      name={name}
      placeholder={placeholder}
      style={style}
      matchNames
      title="Type the item code or part of the product name, then pick from the list"
      // An unknown code clears the name — the name only ever comes from the catalog.
      onChange={({ code: c }) => {
        const hit = byCode.get(normalizeCatalogCode(c));
        onChange({ code: c, name: hit ? hit.description : "" });
      }}
    />
  );
}

/** Read-only name box beside ProductCodeInput. */
export function LockedName({ name = "", style, placeholder = "← code or name" }) {
  return (
    <input
      type="text"
      readOnly
      tabIndex={-1}
      value={name}
      placeholder={placeholder}
      title={name ? "Filled from the item code (locked)" : "Type the item code or product name — pick it from the list"}
      style={{
        width: "100%", boxSizing: "border-box", border: "1px solid #e2e8f0", borderRadius: 6,
        padding: "4px 6px", background: "#f1f5f9", color: "#0b1f4d", fontWeight: 700, cursor: "not-allowed",
        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0,
        ...style,
      }}
    />
  );
}

/* ══════════════════════════════════════ Sign-off (bottom of every sheet) */

/**
 * One "Checked by" (employee number → name) and one "Verified by" box at the
 * very end of the sheet — nothing per row, no revision fields.
 */
export function SignOffFooter({ sig, verifiedBy, setVerifiedBy, style }) {
  return (
    <div
      style={{
        display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16,
        marginTop: 18, paddingTop: 12, borderTop: "2px solid #1f3b70", fontSize: 13, alignItems: "center",
        ...style,
      }}
    >
      <CheckedByField sig={sig} label="Checked by:" />
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <strong style={{ whiteSpace: "nowrap" }}>Verified by:</strong>
        <input
          value={verifiedBy}
          onChange={(e) => setVerifiedBy(e.target.value)}
          placeholder="Name"
          style={{ flex: 1, border: "none", borderBottom: "2px solid #1f3b70", padding: "4px 6px", outline: "none", fontSize: 13, color: "#0b1f4d", background: "transparent", minWidth: 0 }}
        />
      </div>
    </div>
  );
}

/* ══════════════════════════════════════ Two-box choice */

/**
 * Two boxes side by side (e.g. Yes | No, √ | ✗). Tapping the chosen box again
 * clears it. `options` = [{ value, label, tone: "ok" | "bad" }, …] (two).
 */
export function TwoChoice({ value = "", onChange, options, disabled = false }) {
  const TONE = {
    ok:  { on: "#16a34a", soft: "#dcfce7" },
    bad: { on: "#dc2626", soft: "#fee2e2" },
  };
  return (
    <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
      {options.map((o) => {
        const on = value === o.value;
        const t = TONE[o.tone] || TONE.ok;
        return (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            onClick={() => onChange(on ? "" : o.value)}
            style={{
              flex: "1 1 0", minWidth: 34, height: 32, borderRadius: 7, cursor: disabled ? "default" : "pointer",
              border: `1px solid ${on ? t.on : "#cbd5e1"}`, background: on ? t.on : "#fff",
              color: on ? "#fff" : "#475569", fontWeight: 900, fontSize: 13, padding: "0 4px",
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
