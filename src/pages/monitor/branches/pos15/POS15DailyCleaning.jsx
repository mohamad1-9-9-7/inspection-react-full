// src/pages/monitor/branches/pos15/POS15DailyCleaning.jsx
import React, { useState } from "react";
import CncToggle from "../_shared/CncToggle";
import { useBranchSupervisor, SupervisorBlock } from "../_shared/branchSupervisor";
import { queuedMessage, saveReport } from "../../../../utils/reportOutbox";
import { notify } from '../../../../utils/notify';


/* ===== أقسام POS 15 طبقًا للنموذج ===== */
const sections = [
  {
    title: "HAND WASHING AREA",
    items: [
      "Hand wash sink",
      "Hand wash soap available",
      "Tissue available",
      "Hairnet available",
      "Face mask available",
    ],
  },
  {
    title: "MEAT CUTTING AREA",
    items: [
      "Cutting Tables",
      "Cuttin board",
      "Cutting knifes",
      "Waste Basket",
      "Weighing Scale",
      "Crates",
      "Washing sink",
      "Knife sharpener",
    ],
  },
  {
    title: "DISPLAY CHILLER",
    items: [
      "Propper arrangement of meat",
      "Shelves",
      "Display glass and inside",
      "Door",
    ],
  },
  {
    title: "CHILLER ROOM",
    items: [
      "Propper arrangement of meat",
      "Shelves",
      "Door",
      "Hooks/Trollyes",
    ],
  },
  {
    title: "MACHINE CLEANLINESS",
    items: ["Mincer", "Wrapping Machine", "Bonesaw Machine"],
  },
  {
    title: "WASTE DISPOSAL",
    items: ["Collection of waste", "Disposal"],
  },
  {
    title: "WORKING CONDITIONS & CLEANLINESS",
    items: [
      "Lights",
      "Fly Catchers",
      "Floor/Wall",
      "Painting and Plastering",
      "Weighing Balance",
      "Tap Water",
      "Knife Sterlizer",
    ],
  },
];

export default function POS15DailyCleaning() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  // Checked By = this branch's supervisor (employee number → locked name), FTR 1 pattern
  const sup = useBranchSupervisor("POS 15");

  const [entries, setEntries] = useState(() =>
    sections.flatMap((sec, secIndex) => [
      { section: sec.title, secNo: secIndex + 1, isSection: true },
      ...sec.items.map((it, idx) => ({
        item: it,
        secNo: secIndex + 1,
        subLetter: String.fromCharCode(97 + idx), // a,b,c...
        status: "",
        observation: "",
        informed: "",
        remarks: "",
      })),
    ])
  );

  const [opMsg, setOpMsg] = useState("");

  /* Fill every still-empty item with C — items already marked (NC too) stay. */
  const markAllC = () =>
    setEntries((prev) => prev.map((e) => (!e.isSection && !e.status ? { ...e, status: "C" } : e)));
  const itemRows = entries.filter((e) => !e.isSection);
  const doneCount = itemRows.filter((e) => e.status).length;
  const ncCount = itemRows.filter((e) => e.status === "NC").length;

  const handleChange = (index, field, value) => {
    const updated = [...entries];
    updated[index][field] = value;
    setEntries(updated);
  };

  const handleSave = async () => {
    if (!date) return notify("⚠️ Please select report date.");
    if (!time) return notify("⚠️ Please enter Time.");
    if (sup.errors.length) return notify("⚠️ Please fix:\n\n- " + sup.errors.join("\n- "));
    if (!sup.confirmOtherBranch()) return;

    try {
      setOpMsg("⏳ Saving...");
      const payload = {
        branch: "POS 15",
        reportDate: date,
        reportTime: time,
        ...sup.fields(),
        entries,
        savedAt: Date.now(),
      };

      // Without a connection the report waits on this device and is sent
      // later (utils/reportOutbox.js).
      const { queued } = await saveReport({
        body: { reporter: "pos15", type: "pos15_daily_cleanliness", payload },
        label: `POS 15 Daily Cleaning ${date}`,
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
    <div style={{ padding: "1.5rem", background: "#fff", borderRadius: 12 }}>
      {/* Header */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "1rem" }}>
        <tbody>
          <tr>
            <td style={tdHeader}><strong>Document Title:</strong> Cleaning Checklist</td>
            <td style={tdHeader}><strong>Document No:</strong> FF-QM/REC/CC</td>
          </tr>
          <tr>
            <td style={tdHeader}><strong>Issue Date:</strong> 05/02/2020</td>
            <td style={tdHeader}><strong>Revision No:</strong> 0</td>
          </tr>
          <tr>
            <td style={tdHeader}><strong>Area:</strong> QA</td>
            <td style={tdHeader}><strong>Issued By:</strong> MOHAMAD ABDULLAH</td>
          </tr>
          <tr>
            <td style={tdHeader}><strong>Controlling Officer:</strong> Quality Controller</td>
            <td style={tdHeader}><strong>Approved By:</strong> Hussam O.Sarhan</td>
          </tr>
        </tbody>
      </table>

      {/* Title */}
      <h3 style={{ textAlign: "center", background: "#e5e7eb", padding: "6px", marginBottom: "1rem" }}>
        TRANS EMIRATES LIVESTOCK (AL BARSHA BUTCHRY) <br />
        CLEANING CHECKLIST – POS 15
      </h3>

      {/* Date & Time */}
      <div style={{ marginBottom: "1rem", display: "flex", gap: "2rem", justifyContent: "center" }}>
        <div>
          <label style={{ fontWeight: 600, marginRight: 8 }}>📅 Date:</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
            style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #ccc" }}/>
        </div>
        <div>
          <label style={{ fontWeight: 600, marginRight: 8 }}>⏰ Time:</label>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)}
            style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #ccc" }}/>
        </div>
      </div>

      {/* Table */}
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", margin: "6px 0 10px" }}>
        <button type="button" onClick={markAllC} title="Mark every empty item C (items already NC stay)"
          style={{ background: "#16a34a", color: "#fff", border: "none", borderRadius: 10, padding: "9px 16px", fontWeight: 800, cursor: "pointer" }}>
          ✓ All C
        </button>
        <span style={{ fontWeight: 700, color: "#475569" }}>
          {doneCount}/{itemRows.length} checked{ncCount ? ` · ${ncCount} NC` : ""}
        </span>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "#2980b9", color: "#fff" }}>
            <th style={thStyle}>Sl-No</th>
            <th style={thStyle}>General Cleaning</th>
            <th style={thStyle}>C / NC</th>
            <th style={thStyle}>Observation</th>
            <th style={thStyle}>Informed To</th>
            <th style={thStyle}>Remarks & CA</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, i) => (
            <tr key={i}>
              <td style={tdStyle}>
                {entry.isSection ? entry.secNo : entry.subLetter}
              </td>
              <td style={{ ...tdStyle, fontWeight: entry.isSection ? 700 : 400 }}>
                {entry.section || entry.item}
              </td>
              <td style={tdStyle}>
                {!entry.isSection ? (
                  <CncToggle value={entry.status} onChange={(v) => handleChange(i, "status", v)} />
                ) : "—"}
              </td>
              <td style={tdStyle}>
                {!entry.isSection && (
                  <input type="text" value={entry.observation}
                    onChange={(e) => handleChange(i, "observation", e.target.value)}
                    style={inputStyle} placeholder="Observation"/>
                )}
              </td>
              <td style={tdStyle}>
                {!entry.isSection && (
                  <input type="text" value={entry.informed}
                    onChange={(e) => handleChange(i, "informed", e.target.value)}
                    style={inputStyle} placeholder="Informed To"/>
                )}
              </td>
              <td style={tdStyle}>
                {!entry.isSection && (
                  <input type="text" value={entry.remarks}
                    onChange={(e) => handleChange(i, "remarks", e.target.value)}
                    style={inputStyle} placeholder="Remarks & CA"/>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Footer */}
      <div style={{ marginTop: "1.5rem", fontWeight: 600 }}>REMARKS / CORRECTIVE ACTIONS:</div>
      <div style={{ marginTop: "0.5rem", fontSize: "0.9rem" }}>
        *(C = Conform &nbsp;&nbsp;&nbsp; N/C = Non Conform)
      </div>

      <SupervisorBlock sup={sup} />

      {/* Save */}
      <div style={{ textAlign: "center", marginTop: 20 }}>
        <button onClick={handleSave}
          style={{
            background: "linear-gradient(180deg,#10b981,#059669)",
            color: "#fff", border: "none", padding: "12px 22px",
            borderRadius: 12, cursor: "pointer", fontWeight: 800,
            fontSize: "1rem", boxShadow: "0 6px 14px rgba(16,185,129,.3)",
          }}>
          💾 Save to Server
        </button>
        {opMsg && (
          <div style={{
            marginTop: 10, fontWeight: 700,
            color: opMsg.startsWith("❌") ? "#b91c1c" : "#065f46",
          }}>
            {opMsg}
          </div>
        )}
      </div>
    </div>
  );
}

const thStyle = { padding: "8px", border: "1px solid #ccc", textAlign: "center" };
const tdStyle = { padding: "6px", border: "1px solid #ccc", textAlign: "center" };
const inputStyle = { padding: "6px", borderRadius: "6px", border: "1px solid #aaa" };
const tdHeader = { border: "1px solid #ccc", padding: "4px 6px", fontSize: "0.85rem" };
