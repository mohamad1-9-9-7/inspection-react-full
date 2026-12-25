// src/pages/monitor/branches/qcs/StaffSicknessView.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import API_BASE from "../../../../config/api";
import SignatureName from "../../../shared/SignatureName";
import { DateTreeSidebar } from "../_shared/branchViewKit";
import { canDelete } from "../../../../utils/perms";
import { notify } from '../../../../utils/notify';
import { useReportFormRef } from "../_shared/reportRules";

/* ===== API base ===== */


const TYPE = "qcs_staff_sickness";

/* ===== Helpers ===== */

const fmt = (d) => {
  if (!d) return "—";
  try { return new Date(d).toLocaleDateString("en-GB"); } catch { return d; }
};

const recId = (r) => r?._id || r?.id || null;

const recDate = (r) => {
  const v = r?.payload?.date || "";
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  if (r?.payload?.savedAt) {
    try {
      const d = new Date(r.payload.savedAt);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    } catch (err) { console.warn("StaffSicknessView.jsx: ignored error", err); }
  }
  return "0000-00-00";
};

function groupByYMD(list) {
  const map = {};
  list.forEach((r) => {
    const d = recDate(r) || "0000-00-00";
    const [y, m, day] = d.split("-");
    map[y] ??= {};
    map[y][m] ??= {};
    map[y][m][day] ??= [];
    map[y][m][day].push(r);
  });
  return map;
}

/* ===== Tree ===== */
/* Records by date — the shared DateTreeSidebar (same tree as every other
   view), with this page's search + refresh on top. Several records on one
   day show as separate chips. */
const recordLabel = (r) => { const n = (r?.payload?.rows || []).length; return `${n} entr${n === 1 ? "y" : "ies"}`; };
function SidebarTree({ tree, selectedId, setSelectedId, search, setSearch, onRefresh, loading }) {
  const items = useMemo(() => {
    const out = [];
    Object.entries(tree || {}).forEach(([y, months]) => Object.entries(months || {}).forEach(([m, days]) => Object.entries(days || {}).forEach(([d, list]) => {
      if (y === "0000") return;
      (list || []).forEach((r) => {
        const id = recId(r);
        if (id) out.push({ key: id, dateISO: `${y}-${m}-${d}`, label: `${d}/${m}/${y} · ${recordLabel(r)}`, data: r });
      });
    })));
    return out;
  }, [tree]);
  const top = (
    <div style={{ display: "grid", gap: 8, marginBottom: 10 }}>
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        style={{
          width: "100%", padding: "9px 12px", borderRadius: 10, border: "1px solid #0284c7",
          background: loading ? "#cbd5e1" : "linear-gradient(135deg,#38bdf8,#0284c7)", color: "#fff",
          fontWeight: 800, cursor: loading ? "not-allowed" : "pointer",
        }}
      >
        {loading ? "⏳ Loading…" : "🔄 Refresh"}
      </button>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="🔍 Search…"
        style={{ width: "100%", boxSizing: "border-box", border: "1px solid #e2e8f0", borderRadius: 10, padding: "9px 12px", fontSize: 13, outline: "none" }}
      />
    </div>
  );
  return (
    <div style={{ flex: "0 0 260px", minWidth: 0 }}>
      <DateTreeSidebar
        items={items}
        activeKey={selectedId}
        onPick={(it) => setSelectedId(it.key)}
        title={`📅 Records (${items.length})`}
        loading={loading && !items.length}
        emptyText="No records found."
        topSlot={top}
        maxHeight={560}
      />
    </div>
  );
}


/* ===== Detail panel ===== */
function DetailsPanel({ record, onDelete, deleting }) {
  const FORM_NO = useReportFormRef("qcs_staff_sickness", "AM/BK/CK/SS/1");
  if (!record) {
    return (
      <main style={{ flex: 1, padding: 40, color: "#94a3b8", textAlign: "center", background: "#fff", borderRadius: 14, border: "1px solid #e2e8f0" }}>
        Select a record from the tree to view its details.
      </main>
    );
  }
  const p     = record.payload || {};
  const hTop  = p.headerTop || {};
  const rows  = p.rows || [];
  const ft    = p.footer || {};
  const cb    = ft.checkedBy  || {};
  const vb    = ft.verifiedBy || {};

  return (
    <main
      style={{
        flex: 1,
        background: "#fff",
        borderRadius: 14,
        border: "1px solid #e2e8f0",
        boxShadow: "0 8px 18px rgba(2,6,23,.06)",
        padding: 16,
        maxHeight: "82vh",
        overflowY: "auto",
      }}
    >
      {/* Toolbar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
        <div>
          <div style={{ fontWeight: 900, fontSize: 18, color: "#0f172a" }}>
            {hTop.documentTitle || "Staff Sickness Form"}
          </div>
          <div style={{ fontSize: 12, color: "#64748b" }}>
            Doc No: <b>{hTop.documentNo || FORM_NO}</b> · Issue: <b>05/05/2022</b> · Area: <b>{hTop.area || "Central Kitchen"}</b>
          </div>
        </div>
        {canDelete("daily") && (
          <button
            onClick={() => onDelete(recId(record))}
            disabled={deleting}
            style={{
              background: "#fee2e2", color: "#dc2626", border: "1px solid #fecaca",
              borderRadius: 10, padding: "8px 14px", fontWeight: 800, cursor: deleting ? "not-allowed" : "pointer",
            }}
           data-delete-action="true">
            {deleting ? "…" : "🗑 Delete"}
          </button>
        )}
      </div>

      {/* Title */}
      <div style={{ textAlign: "center", marginBottom: 12, padding: "12px 0", background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }}>
        <div style={{ fontStyle: "italic", color: "#0b5236", fontWeight: 800, fontSize: 16 }}>
          Staff Sickness / Occupational Injury Record
        </div>
      </div>

      {/* Date + meta */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, marginBottom: 14 }}>
        {[
          { label: "Date",        value: fmt(p.date) },
          { label: "Issued By",   value: hTop.issuedBy   || "—" },
          { label: "Approved By", value: hTop.approvedBy || "—" },
          { label: "Controlling Officer", value: hTop.controllingOfficer || "—" },
        ].map((m) => (
          <div key={m.label} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 14px" }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".05em" }}>{m.label}</p>
            <p style={{ margin: "4px 0 0", fontSize: 19, fontWeight: 700, color: "#0f172a" }}>{m.value || "—"}</p>
          </div>
        ))}
      </div>

      {/* Rows table */}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
          <colgroup>
            <col style={{ width: 50 }} />
            <col style={{ width: 100 }} />
            <col style={{ width: "16%" }} />
            <col />
            <col style={{ width: "16%" }} />
            <col style={{ width: 110 }} />
            <col style={{ width: 110 }} />
            <col />
          </colgroup>
          <thead>
            <tr style={{ background: "#0f3d2e", color: "#fff" }}>
              <th style={hCell}>S.No</th>
              <th style={hCell}>Employee No</th>
              <th style={hCell}>Staff Name</th>
              <th style={hCell}>Details of Sickness</th>
              <th style={hCell}>Action Taken</th>
              <th style={hCell}>Date From</th>
              <th style={hCell}>Date Returned</th>
              <th style={hCell}>Comments</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} style={{ ...dCell, textAlign: "center", color: "#94a3b8" }}>
                  No entries.
                </td>
              </tr>
            )}
            {rows.map((r, i) => (
              <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                <td style={{ ...dCell, fontWeight: 800, textAlign: "center" }}>{r.sNo || i + 1}</td>
                <td style={{ ...dCell, textAlign: "center" }}>{r.employeeNo || "—"}</td>
                <td style={dCell}>{r.staffName || "—"}</td>
                <td style={{ ...dCell, whiteSpace: "pre-wrap" }}>{r.details || "—"}</td>
                <td style={{ ...dCell, whiteSpace: "pre-wrap" }}>{r.action || "—"}</td>
                <td style={dCell}>{fmt(r.dateFrom)}</td>
                <td style={dCell}>{fmt(r.dateReturned)}</td>
                <td style={{ ...dCell, whiteSpace: "pre-wrap" }}>{r.comments || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Remarks */}
      <SectionHead title="Remarks / Corrective Actions" />
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: 12, marginBottom: 14, whiteSpace: "pre-wrap", color: "#0f172a" }}>
        {p.remarks || <span style={{ color: "#cbd5e1" }}>—</span>}
      </div>

      {/* Sign-off */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
        <SignBox title="Checked By"  name={cb.name} date={cb.date} />
        <SignBox title="Verified By" name={vb.name} date={vb.date} />
      </div>

      {p.savedAt && (
        <p style={{ textAlign: "right", fontSize: 11, color: "#cbd5e1", marginTop: 16 }}>
          Saved: {new Date(p.savedAt).toLocaleString("en-GB")}
        </p>
      )}
    </main>
  );
}

const hCell = {
  border: "1px solid #cbd5e1",
  padding: "8px 10px",
  textAlign: "left",
  fontSize: 12,
  fontWeight: 800,
};
const dCell = {
  border: "1px solid #e2e8f0",
  padding: "8px 10px",
  fontSize: 13,
  color: "#0f172a",
  verticalAlign: "top",
};

function SectionHead({ title }) {
  return (
    <div style={{ fontWeight: 900, background: "#e5e7eb", padding: "8px 10px", border: "1px solid #cbd5e1", borderRadius: 6, marginBottom: 8, color: "#0f172a" }}>
      {title}
    </div>
  );
}

function SignBox({ title, name, date }) {
  return (
    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 14px" }}>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".05em" }}>{title}</p>
      <p style={{ margin: "4px 0 0", fontSize: 19, fontWeight: 800, color: "#0f172a" }}><SignatureName name={name} underline={false} size={26} /></p>
      <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748b" }}>{date ? fmt(date) : "—"}</p>
    </div>
  );
}

/* ===== Main ===== */
export default function StaffSicknessView({ type = TYPE, reporter = "qcs" } = {}) {
  const FORM_NO = useReportFormRef("qcs_staff_sickness", "AM/BK/CK/SS/1");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch]   = useState("");
  const abortRef = useRef(null);

  const fetchRecords = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      abortRef.current?.abort();
      abortRef.current = new AbortController();
      const res = await fetch(
        `${API_BASE}/api/reports?reporter=${encodeURIComponent(reporter)}&type=${encodeURIComponent(type)}`,
        { cache: "no-store", signal: abortRef.current.signal }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const arr = Array.isArray(data) ? data : (data.reports || data.data || []);
      const normalized = arr
        .map((r, i) => ({ ...r, _id: r._id || r.id || `rec-${i}` }))
        .sort((a, b) => (b.payload?.savedAt || 0) - (a.payload?.savedAt || 0));
      setRecords(normalized);
    } catch (e) {
      if (e.name !== "AbortError") setError("Failed to load records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
    return () => abortRef.current?.abort();
  }, [fetchRecords]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => {
      const p = r?.payload || {};
      const rows = p.rows || [];
      const ft   = p.footer || {};
      const hay = [
        p.date, p.remarks,
        ft.checkedBy?.name, ft.verifiedBy?.name,
        ...rows.flatMap((row) => [
          row.employeeNo, row.staffName, row.details, row.action, row.comments, row.dateFrom, row.dateReturned,
        ]),
      ].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [records, search]);

  const tree = useMemo(() => groupByYMD(filtered), [filtered]);
  const selected = useMemo(() => records.find((r) => recId(r) === selectedId) || null, [records, selectedId]);

  const handleDelete = async (id) => {
    if (!id) return;
    if (!window.confirm("Delete this sickness record?")) return;
    try {
      setDeleting(true);
      const res = await fetch(`${API_BASE}/api/reports/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setRecords((p) => p.filter((r) => recId(r) !== id));
      if (selectedId === id) setSelectedId(null);
    } catch {
      notify("Failed to delete.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div style={{ fontFamily: "'Inter', system-ui, sans-serif", padding: "8px 0" }}>
      <div style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: "#0f172a" }}>
          🩺 Staff Sickness — Records
        </h2>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: "#64748b" }}>
          Central Kitchen · {FORM_NO} · Staff Sickness / Occupational Injury Record
        </p>
      </div>

      {error && (
        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 12, padding: 12, color: "#dc2626", fontWeight: 700, marginBottom: 12 }}>
          ⚠️ {error}
        </div>
      )}

      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <SidebarTree
          tree={tree}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          search={search}
          setSearch={setSearch}
          onRefresh={fetchRecords}
          loading={loading}
        />
        <DetailsPanel record={selected} onDelete={handleDelete} deleting={deleting} />
      </div>
    </div>
  );
}
