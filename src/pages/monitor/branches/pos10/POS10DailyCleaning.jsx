// src/pages/monitor/branches/pos10/POS10DailyCleaning.jsx
import React, { useEffect, useState } from "react";
import CncToggle from "../_shared/CncToggle";
import { useBranchSupervisor, SupervisorBlock } from "../_shared/branchSupervisor";
import { queuedMessage, saveReport } from "../../../../utils/reportOutbox";
import { notify } from '../../../../utils/notify';

const API_BASE =
  process.env.REACT_APP_API_URL || "https://inspection-server-4nvj.onrender.com";

/* ===== الأقسام طبقًا للصورة ===== */
const sections = [
  {
    title: "HAND WASHING AREA",
    items: [
      "Hand wash Sink",
      "Hand wash soap available upon the request",
      "Tissue available",
      "Hair Net available",
      "Face Mask available",
    ],
  },
  {
    title: "MEAT CUTTING ROOM",
    items: [
      "Cutting Tables",
      "Walls/Floors",
      "Cutting Board",
      "Drainage",
      "Cutting Knife",
      "Waste Basket",
      "weighing scales",
      "Door",
    ],
  },
  {
    title: "CHILLER ROOM 1",
    items: [
      "Floors",
      "Drainage",
      "Proper arrangement of Products",
      "Door",
    ],
  },
  {
    title: "DISPLAY AREA",
    items: [
      "Floors",
      "Walls/Floors",
      "Display chillers",
      "Glass",
    ],
  },
  {
    title: "MACHINE CLEANLINESS",
    items: [
      "Mincer",
      "Wrapping Machine",
      "Bone saw Machine",
      "Vacuum Machine",
    ],
  },
  {
    title: "PACKING STORE",
    items: ["Master Carton Stacking", "Polythene bags", "Floors"],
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
      "Floor/wall",
      "Painting and Plastering",
      "Weighing Balance",
      "Tap Water",
    ],
  },
];

export default function POS10DailyCleaning() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  // Checked By = this branch's supervisor (employee number → locked name), FTR 1 pattern
  const sup = useBranchSupervisor("POS 10");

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

  // للتحقق من وجود تقرير لنفس التاريخ والفرع
  const [checkingDup, setCheckingDup] = useState(false);
  const [hasDuplicate, setHasDuplicate] = useState(false);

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

  // دالة تتحقق من وجود تقرير محفوظ لنفس التاريخ لنفس الفرع
  const hasDuplicateForDate = async (d) => {
    if (!d) return false;
    try {
      // Targeted read: the server matches the date itself and returns at most
      // one row. The old query asked for the type with no date, which authFetch
      // turns into limit=5000, so every record of this type came back with its
      // full payload just to answer "is this day taken?".
      const res = await fetch(
        `${API_BASE}/api/reports?type=${encodeURIComponent(
          "pos10_daily_cleanliness"
        )}&reportDate=${encodeURIComponent(d)}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const list =
        Array.isArray(json) ? json :
        Array.isArray(json?.data) ? json.data :
        Array.isArray(json?.items) ? json.items :
        Array.isArray(json?.rows) ? json.rows : [];

      // The type already names the branch; matching payload.branch as well only
      // added a way for the check to miss when that field was written differently.
      return list.length > 0;
    } catch (e) {
      console.warn("Duplicate check failed:", e);
      // في حال فشل التحقق من السيرفر لا نمنع الحفظ، فقط نسمح للمستخدم بالمحاولة
      return false;
    }
  };

  // عندما يتغيّر التاريخ نتحقق تلقائيًا إن كان هناك تقرير لنفس اليوم
  useEffect(() => {
    let cancelled = false;
    if (!date) {
      setHasDuplicate(false);
      return;
    }

    (async () => {
      setCheckingDup(true);
      const exists = await hasDuplicateForDate(date);
      if (!cancelled) {
        setHasDuplicate(exists);
        setCheckingDup(false);
        if (exists) {
          setOpMsg(
            "⚠️ Report for this branch and date already exists. Please change the date or review the report from the reports screen.\n⚠️ تم العثور على تقرير محفوظ لنفس التاريخ لهذا الفرع. لا يمكن حفظ تقرير جديد. يرجى تغيير التاريخ أو مراجعة التقرير من شاشة التقارير."
          );
        } else {
          setOpMsg("");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [date]);

  const handleSave = async () => {
    if (!date) return notify("⚠️ Please select report date.");
    if (!time) return notify("⚠️ Please enter Time.");
    if (sup.errors.length) return notify("⚠️ Please fix:\n\n- " + sup.errors.join("\n- "));
    if (!sup.confirmOtherBranch()) return;

    // منع الحفظ في حال هناك تقرير لنفس اليوم
    if (hasDuplicate) {
      notify(
        "⚠️ Report for this branch and date already exists. Please change the date or review the report from the reports screen.\n⚠️ تم العثور على تقرير محفوظ لنفس التاريخ لهذا الفرع. لا يمكن حفظ تقرير جديد. يرجى تغيير التاريخ أو مراجعة التقرير من شاشة التقارير."
      );
      return;
    }

    try {
      setOpMsg("⏳ Saving...");
      const payload = {
        branch: "POS 10",
        reportDate: date,
        reportTime: time,
        ...sup.fields(),
        entries,
        savedAt: Date.now(),
      };

      // Without a connection the report waits on this device and is sent
      // later (utils/reportOutbox.js).
      const { queued } = await saveReport({
        body: { reporter: "pos10", type: "pos10_daily_cleanliness", payload },
        label: `POS 10 Daily Cleaning ${payload.reportDate || ""}`,
      });
      setOpMsg(queued ? queuedMessage("en") : "✅ Saved successfully!");
    } catch (err) {
      console.error(err);
      setOpMsg("❌ Failed to save.");
    } finally {
      setTimeout(() => setOpMsg(""), 4000);
    }
  };

  const saveDisabled = checkingDup || hasDuplicate;

  return (
    <div style={{ padding: "1.5rem", background: "#fff", borderRadius: 12 }}>
      {/* ===== ترويسة موحدة AL MAWASHI ===== */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          marginBottom: "0.5rem",
          fontSize: "0.9rem",
          border: "1px solid #9aa4ae",
          background: "#f8fbff",
        }}
      >
        <tbody>
          <tr>
            <td
              rowSpan={4}
              style={{
                border: "1px solid #9aa4ae",
                padding: "8px",
                width: 120,
                textAlign: "center",
              }}
            >
              <div style={{ fontWeight: 900, color: "#a00", lineHeight: 1.1 }}>
                AL
                <br />
                MAWASHI
              </div>
            </td>
            <td style={tdHeader2}>
              <b>Document Title:</b> Cleaning Checklist
            </td>
            <td style={tdHeader2}>
              <b>Document No:</b> FF-QM/REC/CC
            </td>
          </tr>
          <tr>
            <td style={tdHeader2}>
              <b>Issue Date:</b> 05/02/2020
            </td>
            <td style={tdHeader2}>
              <b>Revision No:</b> 0
            </td>
          </tr>
          <tr>
            <td style={tdHeader2}>
              <b>Area:</b> POS 10
            </td>
            <td style={tdHeader2}>
              <b>Date:</b> {date || "—"}
            </td>
          </tr>
          <tr>
            <td style={tdHeader2}>
              <b>Controlling Officer:</b> Quality Controller
            </td>
            <td style={tdHeader2}>
              <b>Approved By:</b> Hussam O.Sarhan
            </td>
          </tr>
        </tbody>
      </table>

      <div
        style={{
          textAlign: "center",
          background: "#dde3e9",
          fontWeight: 700,
          padding: "6px 4px",
          border: "1px solid #9aa4ae",
          borderTop: "none",
          marginBottom: "1rem",
        }}
      >
        TRANS EMIRATES LIVESTOCK (AL BARSHA BUTCHRY) — CLEANING CHECKLIST (POS 10)
      </div>

      {/* Date & Time */}
      <div
        style={{
          marginBottom: "0.75rem",
          display: "flex",
          gap: "2rem",
          justifyContent: "center",
          flexWrap: "wrap",
        }}
      >
        <div>
          <label style={{ fontWeight: 600, marginRight: 8 }}>📅 Date:</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #ccc" }}
          />
        </div>
        <div>
          <label style={{ fontWeight: 600, marginRight: 8 }}>⏰ Time:</label>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #ccc" }}
          />
        </div>
      </div>

      {/* رسالة تكرار التاريخ */}
      {hasDuplicate && (
        <div
          style={{
            textAlign: "center",
            color: "#b91c1c",
            fontWeight: 600,
            marginBottom: "1rem",
            whiteSpace: "pre-line",
          }}
        >
          Report for this branch and date already exists. Please change the date
          or review the report from the reports screen.
          {"\n"}
          تم العثور على تقرير محفوظ لنفس التاريخ لهذا الفرع. لا يمكن حفظ تقرير جديد.
          يرجى تغيير التاريخ أو مراجعة التقرير من شاشة التقارير.
        </div>
      )}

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
              <td
                style={{
                  ...tdStyle,
                  fontWeight: entry.isSection ? 700 : 400,
                  textAlign: "left",
                }}
              >
                {entry.section || entry.item}
              </td>
              <td style={tdStyle}>
                {!entry.isSection ? (
                  <CncToggle value={entry.status} onChange={(v) => handleChange(i, "status", v)} />
                ) : (
                  "—"
                )}
              </td>
              <td style={tdStyle}>
                {!entry.isSection && (
                  <input
                    type="text"
                    value={entry.observation}
                    onChange={(e) => handleChange(i, "observation", e.target.value)}
                    style={inputStyle}
                    placeholder="Observation"
                  />
                )}
              </td>
              <td style={tdStyle}>
                {!entry.isSection && (
                  <input
                    type="text"
                    value={entry.informed}
                    onChange={(e) => handleChange(i, "informed", e.target.value)}
                    style={inputStyle}
                    placeholder="Informed To"
                  />
                )}
              </td>
              <td style={tdStyle}>
                {!entry.isSection && (
                  <input
                    type="text"
                    value={entry.remarks}
                    onChange={(e) => handleChange(i, "remarks", e.target.value)}
                    style={inputStyle}
                    placeholder="Remarks & CA"
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Footer */}
      <div style={{ marginTop: "1.5rem", fontWeight: 600 }}>
        REMARKS / CORRECTIVE ACTIONS:
      </div>
      <div style={{ marginTop: "0.5rem", fontSize: "0.9rem" }}>
        *(C = Conform &nbsp;&nbsp;&nbsp; N/C = Non Conform)
      </div>

      <SupervisorBlock sup={sup} />

      {/* Save */}
      <div style={{ textAlign: "center", marginTop: 20 }}>
        <button
          onClick={handleSave}
          disabled={saveDisabled}
          style={{
            background: "linear-gradient(180deg,#10b981,#059669)",
            color: "#fff",
            border: "none",
            padding: "12px 22px",
            borderRadius: 12,
            cursor: saveDisabled ? "not-allowed" : "pointer",
            fontWeight: 800,
            fontSize: "1rem",
            boxShadow: "0 6px 14px rgba(16,185,129,.3)",
            opacity: saveDisabled ? 0.6 : 1,
          }}
        >
          {checkingDup ? "⏳ Checking..." : "💾 Save to Server"}
        </button>
        {opMsg && (
          <div
            style={{
              marginTop: 10,
              fontWeight: 700,
              color: opMsg.startsWith("❌") ? "#b91c1c" : "#065f46",
              whiteSpace: "pre-line",
            }}
          >
            {opMsg}
          </div>
        )}
      </div>
    </div>
  );
}

const thStyle = { padding: "8px", border: "1px solid #ccc", textAlign: "center" };
const tdStyle = { padding: "6px", border: "1px solid #ccc", textAlign: "center" };
const inputStyle = { padding: "6px", borderRadius: "6px", border: "1px solid #aaa", width: "100%" };

// ترويسة محدثة (مطابقة لباقي النماذج)
const tdHeader2 = {
  border: "1px solid #9aa4ae",
  padding: "6px 8px",
  verticalAlign: "middle",
};
