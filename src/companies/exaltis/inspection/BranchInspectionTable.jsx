// src/companies/exaltis/inspection/BranchInspectionTable.jsx
// The findings table of a branch inspection: one row per finding, with the before
// photo and the correction & action photo side by side, then risk and status.
// The row's left edge takes the colour of its status.
import React from "react";
import { usePageLang } from "../../../utils/pageLang";
import { thumbUrl } from "../../../utils/imageUpload";
import { MAX_PHOTOS } from "./branchInspectionModel";

const COLS =
  "minmax(190px,1.35fr) minmax(150px,1.1fr) minmax(180px,1.35fr) 172px 172px minmax(170px,230px) 124px 46px";
const RISK_TONE = {
  Low: { color: "#166534", background: "#dcfce7" },
  Medium: { color: "#92400e", background: "#fef3c7" },
  High: { color: "#991b1b", background: "#fee2e2" },
};
const STATUS_ACCENT = { Open: "#dc2626", "In Progress": "#eab308", Closed: "#16a34a" };

export default function BranchInspectionTable({
  findings,
  uploading,
  onChange,
  onAddPhotos,
  onRemovePhoto,
  onRemoveRow,
  onCellHover,
  onCellLeave,
}) {
  const isAr = usePageLang() === "ar";
  const tt = (en, ar) => (isAr ? ar : en);
  const riskName = { Low: tt("Low", "منخفض"), Medium: tt("Medium", "متوسط"), High: tt("High", "عالٍ") };
  const statusName = {
    Open: tt("Open", "مفتوح"),
    "In Progress": tt("In progress", "قيد التنفيذ"),
    Closed: tt("Closed", "مغلق"),
  };
  const heads = [
    tt("Finding", "الملاحظة"),
    tt("Root cause", "السبب الجذري"),
    tt("Corrective / preventive action", "الإجراء التصحيحي / الوقائي"),
    tt("Before (photo)", "صورة قبل"),
    tt("Correction & action (photo)", "صورة التصحيح والإجراء"),
    tt("Risk", "المخاطر"),
    tt("Status", "الحالة"),
    "",
  ];
  const photoHint = tt(
    "Click to choose photos, or point at this cell and press Ctrl+V",
    "اضغط لاختيار الصور، أو ضع المؤشر على هذه الخانة واضغط Ctrl+V"
  );

  const textCell = (idx, field, placeholder) => (
    <div style={cell}>
      <textarea
        rows={3}
        value={findings[idx][field]}
        onChange={(e) => onChange(idx, { [field]: e.target.value })}
        placeholder={placeholder}
        style={area}
      />
    </div>
  );

  const photoCell = (idx, field) => (
    <div style={cell} onMouseEnter={() => onCellHover(idx, field)} onMouseLeave={onCellLeave}>
      <PhotoCell
        urls={findings[idx][field]}
        busy={!!uploading[`${idx}:${field}`]}
        label={tt("Upload", "رفع")}
        hint={photoHint}
        tt={tt}
        onAdd={(files) => onAddPhotos(idx, field, files)}
        onRemove={(i) => onRemovePhoto(idx, field, i)}
      />
    </div>
  );

  return (
    <div style={{ overflowX: "auto", border: "1px solid #cbd5e1", borderRadius: 10, background: "#fff" }}>
      <div style={{ minWidth: 1240 }}>
        <div style={{ ...rowBase, background: "#0f766e", color: "#fff", fontWeight: 900, fontSize: 13 }}>
          {heads.map((h, i) => (
            <div key={i} style={{ padding: "10px 8px", borderRight: "1px solid rgba(255,255,255,.2)" }}>
              {h}
            </div>
          ))}
        </div>
        {findings.map((f, idx) => (
          <div key={idx} style={{ ...rowBase, borderLeft: `4px solid ${STATUS_ACCENT[f.status] || "transparent"}` }}>
            {textCell(idx, "finding", tt("Describe what was found", "صف ما تم رصده"))}
            {textCell(idx, "rootCause", tt("Why did it happen?", "لماذا حدث ذلك؟"))}
            {textCell(idx, "corrective", tt("What will be done about it?", "ما الإجراء المتخذ؟"))}
            {photoCell(idx, "beforeImgs")}
            {photoCell(idx, "correctionImgs")}
            <div style={cell}>
              <select
                value={f.risk}
                onChange={(e) => onChange(idx, { risk: e.target.value })}
                style={{ ...select, ...(RISK_TONE[f.risk] || {}), fontWeight: 900 }}
              >
                <option value="">--</option>
                {Object.keys(riskName).map((k) => (
                  <option key={k} value={k}>
                    {riskName[k]}
                  </option>
                ))}
              </select>
              <textarea
                rows={2}
                value={f.riskNotes}
                onChange={(e) => onChange(idx, { riskNotes: e.target.value })}
                placeholder={tt("Risk notes", "ملاحظات الخطر")}
                style={{ ...area, minHeight: 0 }}
              />
            </div>
            <div style={cell}>
              <select value={f.status} onChange={(e) => onChange(idx, { status: e.target.value })} style={select}>
                <option value="">--</option>
                {Object.keys(statusName).map((k) => (
                  <option key={k} value={k}>
                    {statusName[k]}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ ...cell, alignItems: "center", justifyContent: "center" }}>
              <button
                type="button"
                onClick={() => onRemoveRow(idx)}
                title={tt("Remove this row", "حذف هذا السطر")}
                style={removeBtn}
              >
                🗑
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* Photos of one cell: thumbnails (click opens the full picture), an upload button
   with the count, and a remove cross on each thumbnail. */
function PhotoCell({ urls, busy, label, hint, tt, onAdd, onRemove }) {
  const count = urls.length;
  const canAdd = count < MAX_PHOTOS && !busy;
  return (
    <>
      {(count > 0 || busy) && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 5 }}>
          {urls.map((u, i) => (
            <div key={`${i}-${u}`} style={thumb}>
              <a href={u} target="_blank" rel="noopener noreferrer" style={{ display: "block", width: "100%", height: "100%" }}>
                <img
                  src={thumbUrl(u, 240)}
                  alt=""
                  loading="lazy"
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
              </a>
              <button type="button" onClick={() => onRemove(i)} title={tt("Remove photo", "حذف الصورة")} style={thumbX}>
                ×
              </button>
            </div>
          ))}
          {busy && <div style={{ ...thumb, display: "grid", placeItems: "center", background: "#fef3c7" }}>⏳</div>}
        </div>
      )}
      <label title={hint} style={{ ...uploadBtn, opacity: canAdd ? 1 : 0.5, pointerEvents: canAdd ? "auto" : "none" }}>
        {busy ? (
          "⏳"
        ) : (
          <>
            📎 {label} <span style={{ opacity: 0.7 }}>{count}/{MAX_PHOTOS}</span>
          </>
        )}
        <input
          type="file"
          accept="image/*"
          multiple
          style={{ display: "none" }}
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            onAdd(files);
          }}
        />
      </label>
    </>
  );
}

const rowBase = { display: "grid", gridTemplateColumns: COLS, borderBottom: "1px solid #cbd5e1" };
const cell = {
  padding: 8,
  display: "flex",
  flexDirection: "column",
  gap: 6,
  minWidth: 0,
  borderRight: "1px solid #e2e8f0",
};
const area = {
  width: "100%",
  boxSizing: "border-box",
  border: "1px solid #cbd5e1",
  borderRadius: 6,
  padding: 6,
  fontFamily: "inherit",
  fontSize: 13,
  resize: "vertical",
  minHeight: 60,
  background: "#fff",
};
const select = {
  width: "100%",
  boxSizing: "border-box",
  border: "1px solid #cbd5e1",
  borderRadius: 6,
  padding: "6px 8px",
  fontFamily: "inherit",
  fontSize: 13,
  background: "#fff",
};
const removeBtn = {
  border: "1px solid #fecaca",
  background: "#fff1f2",
  color: "#b91c1c",
  borderRadius: 6,
  padding: "6px 8px",
  cursor: "pointer",
};
const thumb = {
  position: "relative",
  width: "100%",
  aspectRatio: "1 / 1",
  borderRadius: 6,
  overflow: "hidden",
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
};
const thumbX = {
  position: "absolute",
  top: 2,
  right: 2,
  width: 20,
  height: 20,
  borderRadius: 999,
  border: "none",
  background: "rgba(15,23,42,.75)",
  color: "#fff",
  fontWeight: 900,
  lineHeight: "20px",
  cursor: "pointer",
  padding: 0,
};
const uploadBtn = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 5,
  width: "100%",
  boxSizing: "border-box",
  fontSize: 12,
  border: "1.5px dashed #5eead4",
  borderRadius: 8,
  padding: "6px 8px",
  cursor: "pointer",
  background: "#f0fdfa",
  color: "#115e59",
  fontWeight: 900,
  fontFamily: "inherit",
  whiteSpace: "nowrap",
};
