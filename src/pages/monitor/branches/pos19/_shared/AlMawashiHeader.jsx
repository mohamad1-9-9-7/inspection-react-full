// src/pages/monitor/branches/pos19/_shared/AlMawashiHeader.jsx
// AL MAWASHI document-control table header for POS 19 INPUT forms.
//
// Drop-in replacement for ReportHeader (identical props: title, subtitle,
// titleAr, fields) but renders the classic AL MAWASHI document-control table
// (logo + Document Title / Document No / Issue Date / … grid) instead of the
// gradient banner. It also keeps the bilingual auto-labelling that decorates
// every <th>/<label>/<strong> in the surrounding form with an Arabic twin.

import React, { useEffect, useRef } from "react";
import { BilingualGuidance, FIELD_AR, TITLE_AR, useKitchenLang, applyKitchenLang } from "./ReportHeader";

const NOTE_TONES = {
  ok:      { color: "#166534", background: "#dcfce7", border: "#bbf7d0" },
  blocked: { color: "#991b1b", background: "#fee2e2", border: "#fecaca" },
  edit:    { color: "#92400e", background: "#fef3c7", border: "#fde68a" },
  warn:    { color: "#9a3412", background: "#ffedd5", border: "#fed7aa" },
  muted:   { color: "#475569", background: "#f1f5f9", border: "#e2e8f0" },
};

const topTable = {
  width: "100%", borderCollapse: "collapse", marginBottom: 10,
  fontSize: "0.9rem", border: "1px solid #9aa4ae", background: "#f8fbff",
};
const tdHeader = {
  border: "1px solid #9aa4ae", padding: "6px 8px",
  verticalAlign: "middle", color: "#0b1f4d",
};
const bandTitle = {
  textAlign: "center", background: "#dde3e9", fontWeight: 700,
  padding: "6px 4px", border: "1px solid #9aa4ae", borderTop: "none",
  marginBottom: 10, color: "#0b1f4d",
};
const cellLabel = { fontWeight: 800 };
const cellInput = {
  fontSize: 13, fontWeight: 600, color: "#0b1f4d", background: "#fff",
  border: "1px solid #1f3b70", borderRadius: 4, padding: "3px 6px",
  width: "100%", boxSizing: "border-box", outline: "none", marginTop: 3,
};

function HeaderCell({ cell }) {
  if (!cell) return <td style={tdHeader} />;
  const { label, value, onChange, type, placeholder, note } = cell;
  const tone = note ? NOTE_TONES[note.tone] || NOTE_TONES.muted : null;
  const editable = typeof onChange === "function";
  return (
    <td style={tdHeader}>
      {editable ? (
        <>
          <b style={cellLabel}>{label}:</b>
          <input
            type={type || "text"}
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder || ""}
            style={cellInput}
          />
        </>
      ) : (
        <>
          <b style={cellLabel}>{label}:</b> <span>{value || "—"}</span>
        </>
      )}
      {note ? (
        <div style={{
          marginTop: 3, padding: "3px 6px", borderRadius: 4,
          fontSize: 10.5, fontWeight: 700, lineHeight: 1.4,
          direction: "ltr", textAlign: "left",
          color: tone.color, background: tone.background,
          border: `1px solid ${tone.border}`,
        }}>
          {note.text}
        </div>
      ) : null}
    </td>
  );
}

const BRANCH_LABEL = "Al Warqa Kitchen";
const SECTION_LABEL = "Kitchen";
const noPos19 = (v) => (typeof v === "string" ? v.replace(/POS[\s_-]?19/gi, "AWK") : v);
const labelOf = (cell) => String(cell?.label || "").trim().toLowerCase();
/* Sanitizer / Veg-sanitation inputs are shared with POS 10/11/15 and Production,
   which pass their own branch — only the kitchen's sheets get the fixed values. */
function isKitchenSheet(fields) {
  const b = fields.find((c) => labelOf(c) === "branch");
  return !b || /POS[\s_-]?19|warqa/i.test(String(b.value || ""));
}
function fixedCell(cell, kitchen) {
  if (!cell || !kitchen) return cell;
  const label = labelOf(cell);
  if (label === "branch") return { label: cell.label, value: BRANCH_LABEL };
  if (label === "section") return { label: cell.label, value: SECTION_LABEL };
  return { ...cell, value: noPos19(cell.value) };
}

/* bilingual=false: the page has its own labels (e.g. the temperature cards,
   where an Arabic twin under SOME time labels pushed those columns out of line). */
export default function AlMawashiHeader({ title, subtitle, fields = [], bilingual = true }) {
  const rootRef = useRef(null);

  // One language per page: the form's known labels follow the account's
  // language (ReportHeader.applyKitchenLang) — no English + Arabic twins.
  const lang = useKitchenLang();
  const ar = lang === "ar";
  useEffect(() => {
    if (bilingual) applyKitchenLang(rootRef.current?.parentElement, lang);
  });

  // First cell is always "Document Title", the passed fields follow.
  // Every sheet belongs to Al Warqa Kitchen: the branch and section are fixed
  // (the record still stores branch "POS 19" — that is its identity, not text
  // for the reader), and no "POS 19" is shown anywhere in the header.
  const kitchen = isKitchenSheet(fields);
  const titleShown = ar && TITLE_AR[title] ? TITLE_AR[title] : title;
  const cells = [{ label: "Document Title", value: titleShown }, ...fields.map((c) => fixedCell(c, kitchen))]
    .map((c) => (c && ar && FIELD_AR[c.label] ? { ...c, label: FIELD_AR[c.label] } : c));
  const rows = [];
  for (let i = 0; i < cells.length; i += 2) {
    rows.push([cells[i], cells[i + 1] || null]);
  }

  return (
    <>

      {/* AL MAWASHI document-control table */}
      <table ref={rootRef} style={topTable}>
        <tbody>
          {rows.map((pair, ri) => (
            <tr key={ri}>
              {ri === 0 ? (
                <td rowSpan={rows.length} style={{ ...tdHeader, width: 120, textAlign: "center" }}>
                  <div style={{ fontWeight: 900, color: "#a00", lineHeight: 1.1 }}>
                    AL<br />MAWASHI
                  </div>
                </td>
              ) : null}
              <HeaderCell cell={pair[0]} />
              <HeaderCell cell={pair[1]} />
            </tr>
          ))}
        </tbody>
      </table>

      {/* Title band (English only) */}
      <div style={bandTitle}>
        {ar ? titleShown : String(title || "").toUpperCase()}
        {subtitle ? (
          <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginTop: 2 }}>{subtitle}</div>
        ) : null}
      </div>

      <BilingualGuidance title={title} />
    </>
  );
}
