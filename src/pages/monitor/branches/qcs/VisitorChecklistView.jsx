// src/pages/monitor/branches/qcs/VisitorChecklistView.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import API_BASE from "../../../../config/api";
import { DateTreeSidebar } from "../_shared/branchViewKit";
import { canDelete } from "../../../../utils/perms";
import { notify } from '../../../../utils/notify';
import { useReportFormRef } from "../_shared/reportRules";

/* ===== API base ===== */


const TYPE = "qcs_visitor_checklist";

/* ===== Helpers ===== */

const fmt = (d) => {
  if (!d) return "—";
  try { return new Date(d).toLocaleDateString("en-GB"); } catch { return d; }
};

const recId = (r) => r?._id || r?.id || null;

const recDate = (r) => {
  const v = r?.payload?.visitor?.visitDate || "";
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  if (r?.payload?.savedAt) {
    try {
      const d = new Date(r.payload.savedAt);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    } catch (err) { console.warn("VisitorChecklistView.jsx: ignored error", err); }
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

/* ===== Decision badge ===== */
const DecisionBadge = ({ value }) => {
  const allowed = String(value).toLowerCase() === "allowed";
  const palette = allowed
    ? { bg: "#dcfce7", color: "#16a34a", border: "#bbf7d0", icon: "✓" }
    : value
    ? { bg: "#fee2e2", color: "#dc2626", border: "#fecaca", icon: "✗" }
    : { bg: "#f3f4f6", color: "#6b7280", border: "#e5e7eb", icon: "—" };
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6,
      padding: "4px 12px", borderRadius: 999, fontSize: 12, fontWeight: 800,
      background: palette.bg, color: palette.color, border: `1px solid ${palette.border}`,
    }}>
      <span>{palette.icon}</span>
      <span>{value || "—"}</span>
    </span>
  );
};

const YesNoChip = ({ value }) => {
  if (value === "Yes") return <span style={{ background: "#fee2e2", color: "#dc2626", padding: "2px 10px", borderRadius: 999, fontWeight: 800, fontSize: 12 }}>Yes</span>;
  if (value === "No")  return <span style={{ background: "#dcfce7", color: "#16a34a", padding: "2px 10px", borderRadius: 999, fontWeight: 800, fontSize: 12 }}>No</span>;
  return <span style={{ color: "#94a3b8", fontWeight: 700 }}>—</span>;
};

/* ===== Tree (Year > Month > Day > Visitors) ===== */
/* Records by date — the shared DateTreeSidebar (same tree as every other
   view), with this page's search + refresh on top. Several records on one
   day show as separate chips. */
const recordLabel = (r) => { return r?.payload?.visitor?.visitorName || "Unnamed"; };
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
  const FORM_NO = useReportFormRef("qcs_visitor_checklist", "FF/QA/VC/1");
  if (!record) {
    return (
      <main style={{ flex: 1, padding: 40, color: "#94a3b8", textAlign: "center", background: "#fff", borderRadius: 14, border: "1px solid #e2e8f0" }}>
        Select a record from the tree to view its details.
      </main>
    );
  }
  const p = record.payload || {};
  const hTop = p.headerTop || {};
  const v    = p.visitor   || {};
  const q1   = p.healthQuestions?.q1 || [];
  const qa   = p.healthQuestions?.additional || [];
  const sigs = p.signatures || {};
  const mgmt = p.management || {};
  const decl = p.declaration || {};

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
            {hTop.documentTitle || "Visitor Checklist"}
          </div>
          <div style={{ fontSize: 12, color: "#64748b" }}>
            Doc No: <b>{hTop.documentNo || FORM_NO}</b> · Rev: <b>{hTop.revisionNo || "0"}</b> · Issue: <b>26/02/2020</b> · Area: <b>{hTop.area || "QA"}</b>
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
        <div style={{ fontWeight: 900, fontSize: 16, color: "#0f172a" }}>TRANS EMIRATES LIVESTOCK TRADING LLC</div>
        <div style={{ fontStyle: "italic", color: "#0b5236", fontWeight: 800, marginTop: 2 }}>Visitor Checklist</div>
      </div>

      {/* Visitor info */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, marginBottom: 14 }}>
        {[
          { label: "Visitor Name",  value: v.visitorName },
          { label: "Date",          value: fmt(v.visitDate) },
          { label: "Company Name",  value: v.companyName },
          { label: "Mobile Number", value: v.mobileNumber },
          { label: "Purpose Of Visit", value: v.purposeOfVisit, wide: true },
        ].map((m) => (
          <div key={m.label} style={{
            background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10,
            padding: "10px 14px",
            gridColumn: m.wide ? "1 / -1" : "auto",
          }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".05em" }}>{m.label}</p>
            <p style={{ margin: "4px 0 0", fontSize: 19, fontWeight: 700, color: "#0f172a" }}>{m.value || "—"}</p>
          </div>
        ))}
      </div>

      {/* Q1 */}
      <SectionHead title="Q.1 — Suffer from any of the following now or during the last 2 weeks?" />
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
        <colgroup>
          <col style={{ width: 60 }} />
          <col />
          <col style={{ width: 110 }} />
        </colgroup>
        <thead>
          <tr style={{ background: "#f1f5f9" }}>
            <th style={hCell}>#</th>
            <th style={hCell}>Question</th>
            <th style={hCell}>Answer</th>
          </tr>
        </thead>
        <tbody>
          {q1.map((it, i) => (
            <tr key={it.code} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
              <td style={dCell}><b>{it.code})</b></td>
              <td style={dCell}>{it.text}</td>
              <td style={{ ...dCell, textAlign: "center" }}><YesNoChip value={it.answer} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Additional */}
      <SectionHead title="Additional Health Questions" />
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
        <colgroup>
          <col style={{ width: 60 }} />
          <col />
          <col style={{ width: 110 }} />
        </colgroup>
        <thead>
          <tr style={{ background: "#f1f5f9" }}>
            <th style={hCell}>#</th>
            <th style={hCell}>Question</th>
            <th style={hCell}>Answer</th>
          </tr>
        </thead>
        <tbody>
          {qa.map((it, i) => (
            <tr key={it.code} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
              <td style={dCell}><b>{it.code}</b></td>
              <td style={dCell}>{it.text}</td>
              <td style={{ ...dCell, textAlign: "center" }}><YesNoChip value={it.answer} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Declaration */}
      <SectionHead title="Declaration By Visitor/s" />
      <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: 12, marginBottom: 14, fontStyle: "italic", color: "#334155" }}>
        {`"${decl.text || ""}"`}
        <div style={{ marginTop: 6, fontStyle: "normal", fontWeight: 800, color: decl.accepted ? "#16a34a" : "#dc2626" }}>
          {decl.accepted ? "✓ Accepted" : "✗ Not accepted"}
        </div>
      </div>

      {/* Signatures + Remarks */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10, marginBottom: 14 }}>
        <Field label="Visitor's Signature" value={sigs.visitorSignature} />
        <Field label="Manager Signature"   value={sigs.managerSignature} />
      </div>
      <Field label="Management Remarks" value={mgmt.remarks} multiline />

      {/* Decision */}
      <div style={{ marginTop: 14, padding: 12, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <span style={{ fontWeight: 900, color: "#0f172a" }}>Management Decision</span>
        <DecisionBadge value={mgmt.decision} />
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
  border: "1px solid #e2e8f0",
  padding: "8px 10px",
  textAlign: "left",
  fontSize: 12,
  fontWeight: 800,
  color: "#475569",
};
const dCell = {
  border: "1px solid #e2e8f0",
  padding: "8px 10px",
  fontSize: 13,
  color: "#0f172a",
};

function SectionHead({ title }) {
  return (
    <div style={{ fontWeight: 900, background: "#e5e7eb", padding: "8px 10px", border: "1px solid #cbd5e1", borderRadius: 6, marginBottom: 8, color: "#0f172a" }}>
      {title}
    </div>
  );
}

function Field({ label, value, multiline }) {
  return (
    <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: "10px 14px" }}>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".05em" }}>{label}</p>
      <p style={{ margin: "4px 0 0", fontSize: 19, fontWeight: 700, color: "#0f172a", whiteSpace: multiline ? "pre-wrap" : "normal" }}>
        {value || "—"}
      </p>
    </div>
  );
}

/* ===== Main ===== */
export default function VisitorChecklistView() {
  const FORM_NO = useReportFormRef("qcs_visitor_checklist", "FF/QA/VC/1");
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
        `${API_BASE}/api/reports?reporter=qcs&type=${TYPE}`,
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
      const v = r?.payload?.visitor || {};
      const m = r?.payload?.management || {};
      const hay = [
        v.visitorName, v.companyName, v.mobileNumber, v.purposeOfVisit, v.visitDate,
        m.decision, m.remarks,
      ].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [records, search]);

  const tree = useMemo(() => groupByYMD(filtered), [filtered]);
  const selected = useMemo(() => records.find((r) => recId(r) === selectedId) || null, [records, selectedId]);

  const handleDelete = async (id) => {
    if (!id) return;
    if (!window.confirm("Delete this visitor checklist?")) return;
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
          📋 Visitor Checklist — Records
        </h2>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: "#64748b" }}>
          QCS · {FORM_NO} · Visitor Health & Hygiene Screening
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
