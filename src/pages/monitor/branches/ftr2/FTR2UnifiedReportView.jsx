import React, { useEffect, useMemo, useRef, useState } from "react";
import API_BASE from "../../../../config/api";
import { canDelete } from "../../../../utils/perms";
import { getReportByDate, listReportDateIndex, DateTreeSidebar } from "../_shared/branchViewKit";
import { getReportById } from "../_shared/reportApi";
import "./FTR2UnifiedReportView.css";

const MAX_CELL_LENGTH = 140;

function getId(record) {
  return record?.id || record?._id || record?.payload?.id || record?.payload?._id || "";
}

function parseDate(value) {
  if (!value) return null;
  if (typeof value === "number") return new Date(value);
  const s = String(value).slice(0, 32);
  const direct = new Date(s);
  if (!Number.isNaN(direct.getTime())) return direct;
  if (/^[a-f0-9]{24}$/i.test(String(value))) {
    return new Date(parseInt(String(value).slice(0, 8), 16) * 1000);
  }
  return null;
}

function toYMD(value) {
  const d = parseDate(value);
  if (!d) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getReportDate(record) {
  const p = record?.payload || record || {};
  return (
    toYMD(p.reportDate) ||
    toYMD(p.date) ||
    toYMD(p.inspectionDate) ||
    toYMD(p.checkDate) ||
    toYMD(p.createdAt) ||
    toYMD(record?.created_at) ||
    toYMD(record?.createdAt) ||
    toYMD(record?._id) ||
    "No date"
  );
}

function humanize(key) {
  return String(key || "")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

function isPrimitive(value) {
  return value === null || value === undefined || ["string", "number", "boolean"].includes(typeof value);
}

function isImageLike(value) {
  const s = String(value || "");
  return /^https?:\/\/.+\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(s) || /^data:image\//i.test(s);
}

function isUrl(value) {
  return /^https?:\/\//i.test(String(value || ""));
}

/* savedAt / createdAt are stored as epoch milliseconds — show a date, not
   "1790605215392". */
function isEpochMs(key, value) {
  return typeof value === "number" && value > 1e12 && value < 1e13 && /(at|time|date)$/i.test(String(key || ""));
}
function fmtEpoch(ms) {
  try {
    return new Date(ms).toLocaleString("en-GB", { timeZone: "Asia/Dubai", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch { return String(ms); }
}

function cleanValue(value) {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  const s = String(value);
  if (s.length > MAX_CELL_LENGTH) return `${s.slice(0, MAX_CELL_LENGTH)}...`;
  return s;
}

function renderValue(value) {
  if (value === null || value === undefined || value === "") return <span className="ftr2-empty-mark">-</span>;
  if (isImageLike(value)) {
    return (
      <a href={String(value)} target="_blank" rel="noreferrer" className="ftr2-file-link">
        Open image
      </a>
    );
  }
  if (isUrl(value)) {
    return (
      <a href={String(value)} target="_blank" rel="noreferrer" className="ftr2-file-link">
        Open file
      </a>
    );
  }
  return cleanValue(value);
}

function pickSummaryFields(payload) {
  const skip = new Set([
    // already in the document strip above the summary
    "branch", "reportDate", "date", "verifiedBy", "verifiedByQA", "documentNo", "docNo",
    // bookkeeping nobody reading the report needs
    "uniqueKey", "id", "_id", "type", "reporter", "company_id", "companyId", "_demo",
    "entries",
    "rows",
    "items",
    "products",
    "materials",
    "coolers",
    "images",
    "attachments",
    "files",
    "_outboxId", // offline outbox bookkeeping
    "_entry", // who/when/device stamp of the entry screen
    "payload",
  ]);
  // stored keys vary in spelling (uniqueKey / unique_key / UniqueKey)
  const norm = (k) => String(k).replace(/[_s-]/g, "").toLowerCase();
  const skipNorm = new Set([...skip].map(norm));
  return Object.entries(payload || {})
    .filter(([key, value]) => !skipNorm.has(norm(key)) && isPrimitive(value))
    .filter(([, value]) => !(typeof value === "string" && value.length > 500))
    .filter(([, value]) => value !== "" && value !== null && value !== undefined)
    .map(([key, value]) => [key, isEpochMs(key, value) ? fmtEpoch(value) : value])
    .slice(0, 18);
}

function findTables(payload) {
  const preferred = ["entries", "rows", "coolers", "items", "products", "materials"];
  const out = [];
  const seen = new Set();

  preferred.forEach((key) => {
    if (Array.isArray(payload?.[key]) && payload[key].length) {
      out.push([key, payload[key]]);
      seen.add(key);
    }
  });

  Object.entries(payload || {}).forEach(([key, value]) => {
    if (!seen.has(key) && Array.isArray(value) && value.length && value.some((item) => item && typeof item === "object")) {
      out.push([key, value]);
    }
  });

  return out.slice(0, 5);
}

/* Row keys that steer the layout rather than hold an answer. */
const LAYOUT_KEYS = new Set(["isSection", "id", "_id"]);

function columnsForRows(rows) {
  const keys = [];
  rows.forEach((row) => {
    if (!row || typeof row !== "object") return;
    Object.keys(row).forEach((key) => {
      if (LAYOUT_KEYS.has(key)) return;
      const value = row[key];
      if (isPrimitive(value) || isUrl(value)) {
        if (!keys.includes(key)) keys.push(key);
        return;
      }
      if (value && typeof value === "object" && !Array.isArray(value)) {
        Object.keys(value).forEach((childKey) => {
          if (String(childKey).toLowerCase() === "corrective action") return;
          const childValue = value[childKey];
          const compoundKey = `${key}.${childKey}`;
          if (!keys.includes(compoundKey) && (isPrimitive(childValue) || isUrl(childValue))) {
            keys.push(compoundKey);
          }
        });
      }
    });
  });
  // a column that is empty on every row is noise ("Informed", "Sub letter"…)
  const filled = (key) => rows.some((row) => {
    const v = getCellValue(row, key);
    return v !== null && v !== undefined && String(v).trim() !== "";
  });
  return keys.filter(filled).slice(0, 18);
}

function getCellValue(row, key) {
  if (!String(key).includes(".")) return row?.[key];
  return String(key)
    .split(".")
    .reduce((acc, part) => (acc && Object.prototype.hasOwnProperty.call(acc, part) ? acc[part] : undefined), row);
}

function columnLabel(key) {
  const parts = String(key).split(".");
  if (parts.length === 2 && parts[0] === "temps") return parts[1];
  return humanize(key);
}

/* A row the form saved with nothing typed in it (the input sheet starts with
   blank lines) — it used to show as a line of dashes. */
function isBlankRow(row) {
  if (!row || typeof row !== "object" || row.isSection) return false;
  return Object.entries(row).every(([key, value]) => {
    if (LAYOUT_KEYS.has(key)) return true;
    if (value && typeof value === "object") return isBlankRow(value);
    return value === null || value === undefined || String(value).trim() === "";
  });
}

/* Postgres JSONB re-orders keys (shortest first), so the generic column order
   comes out scrambled ("Hair, Name, Nails…"). A type can pass its own columns:
   [{ key, label, always? }] — empty columns still drop unless `always`. */
function columnsFromSpec(spec, rows) {
  return spec
    .filter((col) => col.always || rows.some((row) => {
      if (row?.isSection) return false;
      const v = specCellValue(spec, row, col.key);
      return v !== null && v !== undefined && String(v).trim() !== "";
    }))
    .map((col) => col.key);
}

/* A spec column may compute its value (`get`) instead of reading a key. */
function specCellValue(spec, row, key) {
  const col = spec?.find((c) => c.key === key);
  return col?.get ? col.get(row) : getCellValue(row, key);
}

/* Non-conformity / unfit answers stand out in red. */
function cellTone(value) {
  const s = String(value ?? "").trim().toLowerCase();
  if (s === "nc" || s === "no") return { color: "#b91c1c", fontWeight: 900 };
  return undefined;
}

function TableBlock({ name, rows: allRows, spec, numbered }) {
  const rows = allRows.filter((row) => !isBlankRow(row));
  let rowNo = 0; // counts answer rows only, not section headings
  const columns = spec ? columnsFromSpec(spec, rows) : columnsForRows(rows);
  const labelOf = (key) => spec?.find((col) => col.key === key)?.label || columnLabel(key);
  const startOf = (key) => (spec?.find((col) => col.key === key)?.always ? "ftr2-start" : undefined);
  if (!columns.length || !rows.length) return null;
  const dataRows = rows.filter((row) => !row?.isSection).length;

  return (
    <section className="ftr2-block">
      <div className="ftr2-block-head">
        <h4>{humanize(name)}</h4>
        <span>{dataRows} row{dataRows === 1 ? "" : "s"}</span>
      </div>
      <div className="ftr2-table-wrap">
        <table className={`ftr2-data-table${spec ? " ftr2-spec-table" : ""}${numbered ? " ftr2-numbered" : ""}`}>
          <thead>
            <tr>
              {numbered && <th className="ftr2-sno">#</th>}
              {columns.map((key) => <th key={key} className={startOf(key)}>{labelOf(key)}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              row?.isSection ? (
                // a section heading of the paper form, not an answer row
                <tr key={index} className="ftr2-sec-row">
                  <td colSpan={columns.length + (numbered ? 1 : 0)}>
                    {[row.secNo, row.section || row.item || row.title].filter(Boolean).join(" · ")}
                  </td>
                </tr>
              ) : (
                <tr key={index}>
                  {numbered && <td className="ftr2-sno">{++rowNo}</td>}
                  {columns.map((key) => {
                    const v = spec ? specCellValue(spec, row, key) : getCellValue(row, key);
                    return <td key={key} className={startOf(key)} style={cellTone(v)}>{renderValue(v)}</td>;
                  })}
                </tr>
              )
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DetailsBlock({ payload }) {
  const nested = Object.entries(payload || {})
    .filter(([, value]) => value && typeof value === "object" && !Array.isArray(value))
    .filter(([key]) => !["payload", "_entry"].includes(key))
    .slice(0, 6);

  if (!nested.length) return null;

  return (
    <section className="ftr2-block">
      <div className="ftr2-block-head">
        <h4>Additional details</h4>
      </div>
      <div className="ftr2-nested-grid">
        {nested.map(([key, value]) => {
          const pairs = Object.entries(value || {}).filter(([, v]) => isPrimitive(v)).slice(0, 8);
          if (!pairs.length) return null;
          return (
            <div className="ftr2-nested-card" key={key}>
              <strong>{humanize(key)}</strong>
              {pairs.map(([childKey, childValue]) => (
                <div key={childKey}>
                  <span>{humanize(childKey)}</span>
                  <b>{renderValue(childValue)}</b>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function FTR2UnifiedReportView({
  type,
  title,
  documentTitle,
  accent = "#0f766e",
  // optional [{ key, label, always?, get? }] — or (payload) => that — for the
  // record's main table (the first one found); rowNumbers adds a # column.
  columns: columnSpec,
  rowNumbers = false,
  prepare, // optional payload → payload, for display only
}) {
  const [reports, setReports] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [selectedReport, setSelectedReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const fileInputRef = useRef(null);

  /* Open by record id: a day can hold two sheets (FTR 2 has several), and a
     by-date read always returned the same one, so the second was unreachable.
     The date read stays as the fallback for an index row without an id. */
  async function loadSelectedReport(row) {
    if (!row) {
      setSelectedReport(null);
      return;
    }
    const byId = row.id ? await getReportById(row.id).catch(() => null) : null;
    setSelectedReport(byId || (await getReportByDate(type, row.reportDate)));
  }

  async function load() {
    setLoading(true);
    setMessage("");
    try {
      const list = await listReportDateIndex(type);
      setReports(list);
      const first = list[0] || null;
      setSelectedId(first ? String(first.id || first.reportDate) : "");
      await loadSelectedReport(first);
    } catch (e) {
      setMessage(`Unable to load reports: ${e?.message || e}`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [type]);

  const saved = selectedReport?.payload || {};
  const payload = prepare ? prepare(saved) : saved;
  const summary = pickSummaryFields(payload);
  const tables = findTables(payload);
  const mainSpec = typeof columnSpec === "function" ? columnSpec(payload) : columnSpec;
  const mainTable = tables[0]?.[0];
  // Items for the shared date tree (same design on every FTR 1 / FTR 2 view).
  const treeItems = useMemo(
    () =>
      reports
        .map((record, i) => {
          const iso = getReportDate(record);
          return { key: String(record.id || `${iso}-${i}`), dateISO: iso, label: iso, data: record };
        })
        .filter((it) => /^\d{4}-\d{2}-\d{2}/.test(it.dateISO)),
    [reports]
  );
  const selectedDate = selectedReport ? getReportDate(selectedReport) : "";

  function exportJson() {
    const data = selectedReport || { type, items: reports };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${type}_${selectedDate || "reports"}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportCsv() {
    if (!selectedReport) return;
    const firstTable = tables[0];
    const spec = firstTable ? mainSpec : undefined;
    const rows = firstTable ? firstTable[1].filter((row) => !isBlankRow(row)) : [payload];
    const columns = firstTable
      ? (spec ? columnsFromSpec(spec, rows) : columnsForRows(rows))
      : pickSummaryFields(payload).map(([key]) => key);
    const labelOf = (key) => spec?.find((col) => col.key === key)?.label || columnLabel(key);
    const csvRows = [
      columns.map(labelOf),
      ...rows.filter((row) => !row?.isSection).map((row) => columns.map((key) => cleanValue(spec ? specCellValue(spec, row, key) : getCellValue(row, key)))),
    ];
    const csv = csvRows
      .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${type}_${selectedDate || "report"}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function deleteSelected() {
    if (!selectedReport) return;
    const id = getId(selectedReport);
    if (!id) {
      setMessage("This record has no server id.");
      return;
    }
    if (!window.confirm(`Delete ${title} report for ${selectedDate}?`)) return;
    try {
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setMessage("Report deleted.");
      await load();
    } catch (e) {
      setMessage(`Delete failed: ${e?.message || e}`);
    }
  }

  async function importJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const queue = Array.isArray(parsed?.items)
        ? parsed.items
        : Array.isArray(parsed)
        ? parsed
        : [parsed?.payload ? parsed.payload : parsed];
      let ok = 0;
      for (const item of queue) {
        const payloadToSave = item?.payload || item;
        const res = await fetch(`${API_BASE}/api/reports`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reporter: "admin", type, payload: payloadToSave }),
        });
        if (res.ok) ok += 1;
      }
      setMessage(`Imported ${ok} report(s).`);
      await load();
    } catch (e) {
      setMessage(`Import failed: ${e?.message || e}`);
    } finally {
      event.target.value = "";
    }
  }

  return (
    <div className="ftr2-report-view" style={{ "--ftr2-accent": accent }}>
      <aside className="ftr2-report-rail">
        <div className="ftr2-rail-head">
          <span>FTR 2</span>
          <h3>{title}</h3>
          <p>{reports.length} saved report{reports.length === 1 ? "" : "s"}</p>
        </div>

        <button className="ftr2-refresh" type="button" onClick={load} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh list"}
        </button>

        <DateTreeSidebar
          title="🗓️ Saved Reports"
          items={treeItems}
          activeKey={selectedId || null}
          onPick={(it) => {
            setSelectedId(it.key);
            loadSelectedReport(it.data);
          }}
          loading={loading && reports.length === 0}
          emptyText="No reports saved yet."
          maxHeight={560}
        />
      </aside>

      <main className="ftr2-report-main">
        <div className="ftr2-report-card">
          <header className="ftr2-report-head">
            <div>
              <span className="ftr2-eyebrow">Report viewer</span>
              <h3>{documentTitle || title}</h3>
              <p>{selectedDate ? `Report of ${selectedDate}` : "Pick a date from the list."}</p>
            </div>
            <div className="ftr2-report-actions">
              <button type="button" onClick={exportCsv} disabled={!selectedReport}>CSV</button>
              <button type="button" onClick={exportJson} disabled={!selectedReport}>JSON</button>
              <button type="button" onClick={() => fileInputRef.current?.click()}>Import</button>
              {canDelete("daily") && (
                <button type="button" className="danger" onClick={deleteSelected} disabled={!selectedReport} data-delete-action="true">
                  Delete
                </button>
              )}
              <input ref={fileInputRef} type="file" accept="application/json" hidden onChange={importJson} />
            </div>
          </header>

          {message && <div className="ftr2-message">{message}</div>}

          {!selectedReport ? (
            <div className="ftr2-select-empty">
              <strong>Select a saved report</strong>
              <span>Choose a date from the unified tree to review report details.</span>
            </div>
          ) : (
            <>
              <section className="ftr2-doc-strip">
                <div>
                  <span>Document</span>
                  <strong>{payload.documentNo || payload.docNo || "-"}</strong>
                </div>
                <div>
                  <span>Report date</span>
                  <strong>{selectedDate}</strong>
                </div>
                <div>
                  <span>Branch</span>
                  <strong>{payload.branch || "FTR 2"}</strong>
                </div>
                <div>
                  <span>Verified by</span>
                  <strong>{payload.verifiedBy || payload.verifiedByQA || (Array.isArray(payload.entries) && payload.entries.find((e) => e?.verifiedBy)?.verifiedBy) || "-"}</strong>
                </div>
              </section>

              {summary.length > 0 && (
                <section className="ftr2-summary-grid">
                  {summary.map(([key, value]) => (
                    <div key={key}>
                      <span>{humanize(key)}</span>
                      <strong>{renderValue(value)}</strong>
                    </div>
                  ))}
                </section>
              )}

              {tables.map(([name, rows]) => (
                <TableBlock key={name} name={name} rows={rows} spec={name === mainTable ? mainSpec : undefined} numbered={name === mainTable && rowNumbers} />
              ))}
              <DetailsBlock payload={payload} />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
