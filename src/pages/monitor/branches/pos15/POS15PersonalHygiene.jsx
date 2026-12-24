// src/pages/monitor/branches/pos15/POS15PersonalHygiene.jsx
// Personal Hygiene input — POS 15
// يحفظ بنفس أسلوب التقارير عبر /api/reports مع تمييز الفرع (POS 15)

//
// Employee No. is the key (same as QCS): typing it looks the person up in
// Settings → Staff Directory, then in the company directory, and fills the
// name. The name cell is read-only.

import React, { useEffect, useRef, useState } from "react";
import { queuedMessage, saveReport } from "../../../../utils/reportOutbox";
import { useSearchParams } from "react-router-dom";
import {
  COMPANY_DIRECTORY,
  normalizeEmpNo,
  useStaffDirectory,
} from "../_shared/staffRegistry";
import { notify } from '../../../../utils/notify';

/** The registry entry this sheet reads (staffRegistry.STAFF_FORMS). */
const PH_FORM_KEY = "pos15_personal_hygiene";

const COMPANY_BY_NO = new Map(COMPANY_DIRECTORY.map((d) => [normalizeEmpNo(d.empNo), d]));


const columns = [
  "Nails",
  "Hair",
  "Not wearing Jewelry",
  "Wearing Clean Cloth/Hair Net/Hand Glove/Face masks/Shoe",
  "Communicable Disease",
  "Open wounds/sores & cut",
];

export default function POS15PersonalHygiene() {
  const [searchParams] = useSearchParams();
  const branchFromURL = searchParams.get("branch");
  const branch = branchFromURL || "POS 15";

  const [date, setDate] = useState("");
  const [entries, setEntries] = useState(
    Array.from({ length: 9 }, () => ({
      empNo: "",
      name: "",
      Nails: "",
      Hair: "",
      "Not wearing Jewelry": "",
      "Wearing Clean Cloth/Hair Net/Hand Glove/Face masks/Shoe": "",
      "Communicable Disease": "",
      "Open wounds/sores & cut": "",
      remarks: "",
    }))
  );
  const [checkedBy, setCheckedBy] = useState("");
  const [verifiedBy, setVerifiedBy] = useState("");
  const [opMsg, setOpMsg] = useState("");

  const { roster, loading: staffLoading, byNo } = useStaffDirectory(PH_FORM_KEY);

  const findEmployee = (empNo) => {
    const key = normalizeEmpNo(empNo);
    if (!key) return null;
    return byNo.get(key) || COMPANY_BY_NO.get(key) || null;
  };

  // Pre-fill the sheet once with the people assigned to this form, as long as
  // nobody has typed into it yet.
  const seededRef = useRef(false);
  useEffect(() => {
    if (seededRef.current || staffLoading) return;
    seededRef.current = true;
    if (!roster.length) return;
    setEntries((prev) => {
      if (prev.some((r) => String(r.empNo || r.name || "").trim())) return prev;
      const blank = prev[0];
      const rows = roster.map((s) => ({ ...blank, empNo: s.empNo, name: s.name }));
      while (rows.length < prev.length) rows.push({ ...blank });
      return rows;
    });
  }, [roster, staffLoading]);

  const addRow = () =>
    setEntries((prev) => [
      ...prev,
      Object.fromEntries(Object.keys(prev[0] || { empNo: "", name: "", remarks: "" }).map((k) => [k, ""])),
    ]);

  const removeRow = (rowIndex) =>
    setEntries((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== rowIndex) : prev));

  const handleChange = (rowIndex, field, value) => {
    setEntries((prev) =>
      prev.map((row, i) => {
        if (i !== rowIndex) return row;
        if (field === "empNo") {
          const match = findEmployee(value);
          return { ...row, empNo: value, name: match ? match.name : "" };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const handleSave = async () => {
    if (!date) {
      notify("⚠️ Please select a date");
      return;
    }
    if (!checkedBy.trim() || !verifiedBy.trim()) {
      notify("⚠️ Checked By and Verified By are required");
      return;
    }
    // Only rows carrying an employee number are saved.
    const activeEntries = entries.filter((r) => String(r.empNo || "").trim());
    if (!activeEntries.length) {
      notify("⚠️ Enter at least one Employee No");
      return;
    }
    try {
      setOpMsg("⏳ Saving...");
      const payload = {
        branch, // ✅ POS 15 (أو من الـ URL)
        reportDate: date,
        entries: activeEntries,
        checkedBy,
        verifiedBy,
        savedAt: Date.now(),
      };

      // Without a connection the report waits on this device and is sent
      // later (utils/reportOutbox.js).
      const { queued } = await saveReport({
        body: { reporter: "pos15", type: "pos15_personal_hygiene", payload },
        label: `POS 15 Personal Hygiene ${date}`,
      });
      setOpMsg(queued ? queuedMessage("en") : "✅ Saved successfully!");
    } catch (err) {
      console.error(err);
      setOpMsg("❌ Failed to save.");
    } finally {
      setTimeout(() => setOpMsg(""), 4000);
    }
  };

  return (
    <div style={{ padding: "1rem", background: "#fff", borderRadius: 12 }}>
      {/* Header info */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "1rem" }}>
        <tbody>
          <tr>
            <td style={tdHeader}>
              <strong>Document Title:</strong> Personal Hygiene Check List
            </td>
            <td style={tdHeader}>
              <strong>Document No:</strong> FS-QM /REC/PH
            </td>
          </tr>
          <tr>
            <td style={tdHeader}>
              <strong>Issue Date:</strong> 05/02/2020
            </td>
            <td style={tdHeader}>
              <strong>Revision No:</strong> 0
            </td>
          </tr>
          <tr>
            <td style={tdHeader}>
              <strong>Area:</strong> {branch}
            </td>
            <td style={tdHeader}>
              <strong>Issued By:</strong> MOHAMAD ABDULLAH QC
            </td>
          </tr>
          <tr>
            <td style={tdHeader}>
              <strong>Controlling Officer:</strong> Quality Controller
            </td>
            <td style={tdHeader}>
              <strong>Approved By:</strong> Hussam.O.Sarhan
            </td>
          </tr>
        </tbody>
      </table>

      {/* Title */}
      <h3
        style={{
          textAlign: "center",
          background: "#e5e7eb",
          padding: "6px",
          marginBottom: "0.5rem",
        }}
      >
        POS 15
        <br />
        PERSONAL HYGIENE CHECKLIST
      </h3>

      {/* Date */}
      <div style={{ marginBottom: "0.5rem" }}>
        <strong>Date:</strong>{" "}
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          style={{
            padding: "4px 8px",
            borderRadius: "6px",
            border: "1px solid #ccc",
          }}
        />
      </div>

      {/* Table */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          tableLayout: "fixed",
        }}
      >
        <thead>
          <tr style={{ background: "#2980b9", color: "#fff" }}>
            <th style={{ ...thStyle, width: "50px" }}>S.No</th>
            <th style={{ ...thStyle, width: "110px" }}>Employee No</th>
            <th style={{ ...thStyle, width: "170px" }}>Employee Name</th>
            {columns.map((col, i) => (
              <th key={i} style={{ ...thStyle, width: "120px" }}>
                {col}
              </th>
            ))}
            <th style={{ ...thStyle, width: "250px" }}>Remarks and Corrective Actions</th>
            <th style={{ ...thStyle, width: "60px" }}></th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, i) => (
            <tr key={i}>
              <td style={tdStyle}>{i + 1}</td>
              <td style={tdStyle}>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="No."
                  value={entry.empNo || ""}
                  onChange={(e) => handleChange(i, "empNo", e.target.value)}
                  style={{
                    ...inputStyle,
                    borderColor:
                      String(entry.empNo || "").trim() && !entry.name ? "#f59e0b" : "#aaa",
                  }}
                  title={
                    String(entry.empNo || "").trim() && !entry.name
                      ? "Employee number not found"
                      : ""
                  }
                />
              </td>
              <td style={tdStyle}>
                <input
                  type="text"
                  readOnly
                  tabIndex={-1}
                  value={entry.name}
                  placeholder="Filled from Employee No"
                  style={{
                    ...inputStyle,
                    background: "#f1f5f9",
                    color: "#0f172a",
                    cursor: "not-allowed",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                />
              </td>
              {columns.map((col, cIndex) => (
                <td key={cIndex} style={tdStyle}>
                  <select
                    value={entry[col]}
                    onChange={(e) => handleChange(i, col, e.target.value)}
                    style={{ ...inputStyle, width: "100%" }}
                  >
                    <option value="">--</option>
                    <option value="C">C</option>
                    <option value="NC">NC</option>
                  </select>
                </td>
              ))}
              <td style={tdStyle}>
                <input
                  type="text"
                  value={entry.remarks}
                  onChange={(e) => handleChange(i, "remarks", e.target.value)}
                  style={{ ...inputStyle, width: "100%" }}
                />
              </td>
              <td style={tdStyle}>
                <button
                  type="button"
                  title="Remove row"
                  onClick={() => removeRow(i)}
                  disabled={entries.length <= 1}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 6,
                    border: "1px solid #ef4444",
                    color: "#ef4444",
                    background: "#fff",
                    cursor: entries.length <= 1 ? "not-allowed" : "pointer",
                  }}
                >
                  ✖
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ marginTop: "0.5rem", display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={addRow}
          style={{
            padding: "6px 14px",
            borderRadius: 8,
            border: "1px solid #2980b9",
            color: "#2980b9",
            background: "#fff",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          ➕ Add Row
        </button>
        <span style={{ fontSize: "0.85rem", color: "#64748b" }}>
          Only rows with an Employee No are saved.
        </span>
      </div>

      {/* Remarks footer */}
      <div style={{ marginTop: "1rem", fontWeight: "600" }}>
        REMARKS / CORRECTIVE ACTIONS:
      </div>

      {/* C / NC note */}
      <div style={{ marginTop: "0.5rem", fontSize: "0.9rem" }}>
        *(C – Conform &nbsp;&nbsp;&nbsp; N/C – Non Conform)
      </div>

      {/* Checked / Verified */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: "1rem",
          fontWeight: 600,
          gap: "1rem",
          flexWrap: "wrap",
        }}
      >
        <label>
          Checked By:{" "}
          <input
            type="text"
            required
            value={checkedBy}
            onChange={(e) => setCheckedBy(e.target.value)}
            style={footerInput}
          />
        </label>
        <label>
          Verified By:{" "}
          <input
            type="text"
            required
            value={verifiedBy}
            onChange={(e) => setVerifiedBy(e.target.value)}
            style={footerInput}
          />
        </label>
      </div>

      {/* Save */}
      <div style={{ textAlign: "center", marginTop: "1.5rem" }}>
        <button
          type="button"
          onClick={handleSave}
          style={{
            padding: "10px 18px",
            background: "linear-gradient(180deg,#10b981,#059669)",
            color: "#fff",
            border: "none",
            borderRadius: "8px",
            cursor: "pointer",
            fontWeight: 600,
          }}
        >
          💾 Save Report
        </button>
      </div>

      {opMsg && (
        <div style={{ marginTop: "1rem", fontWeight: "600" }}>{opMsg}</div>
      )}
    </div>
  );
}

const thStyle = {
  padding: "6px",
  border: "1px solid #ccc",
  textAlign: "center",
  fontSize: "0.85rem",
};

const tdStyle = {
  padding: "6px",
  border: "1px solid #ccc",
  textAlign: "center",
};

const tdHeader = {
  border: "1px solid #ccc",
  padding: "4px 6px",
  fontSize: "0.85rem",
};

const inputStyle = {
  padding: "4px 6px",
  borderRadius: "4px",
  border: "1px solid #aaa",
  width: "100%",
};

const footerInput = {
  border: "1px solid #aaa",
  borderRadius: "6px",
  padding: "4px 6px",
  minWidth: "160px",
};
