// src/pages/calendar/exporters.js
// The files the calendar hands out: an .ics calendar file and a printable month PDF.
// The PDF is English only (jsPDF cannot shape Arabic), so every string it prints is ASCII.
import { buildIcs } from "./engine/ics";
import { KIND } from "./engine/events";

const KIND_EN = {
  audit: "Inspection",
  reinspection: "Re-inspection",
  routine: "Routine visit",
  appointment: "Planned visit",
  ccp: "CCP deviation",
  expiry: "Expiry",
  municipal: "Municipality visit",
};

// Pale fills for the PDF cells, one per tone (the same colours as the screen).
const TONE_FILL = {
  bad: [255, 228, 230],
  warn: [254, 243, 199],
  sched: [219, 234, 254],
  info: [226, 232, 240],
  ok: [209, 250, 229],
};
const TONE_RANK = ["bad", "warn", "sched", "info", "ok"];

/** Keep only printable ASCII; Arabic and symbols are dropped, spaces tidied. */
export function latinOnly(text) {
  return String(text || "")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** One short English line for a PDF cell. */
export function pdfLine(ev) {
  if (ev.kind === KIND.EXPIRY) return `Expiry: ${latinOnly(ev.title) || "item"}`;
  const what = KIND_EN[ev.kind] || "Event";
  const head = [ev.time, ev.branch].filter(Boolean).join(" ");
  const line = head ? `${head}: ${what}` : what;
  return ev.dashed ? `${line} (proposed)` : line;
}

/** The most urgent tone among a day's events, for the cell colour ("" when none). */
export function worstTone(list) {
  let best = -1;
  for (const ev of list) {
    const rank = TONE_RANK.indexOf(ev.color);
    if (rank < 0) continue;
    if (best < 0 || rank < best) best = rank;
  }
  return best < 0 ? "" : TONE_RANK[best];
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Download an .ics file for these events. */
export function downloadIcs(events, fileName) {
  const text = buildIcs(events, { calName: "INSPECT PRO compliance", now: new Date() });
  downloadBlob(new Blob([text], { type: "text/calendar;charset=utf-8" }), fileName);
}

async function loadImage(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`logo ${res.status}`);
  const blob = await res.blob();
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  const size = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("logo decode"));
    img.src = dataUrl;
  });
  return { dataUrl, ...size };
}

/**
 * A printable month: a Monday-first grid, one cell per day, the day's events in short
 * English lines, and each cell tinted by its most urgent tone.
 * weeks: 6 arrays of 7 "YYYY-MM-DD". byDay: Map of day → events.
 */
export async function exportMonthPdf({ monthTitle, weeks, byDay, anchorMonth, fileName }) {
  const [{ default: jsPDF }, tableMod] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const autoTable = tableMod.autoTable || tableMod.default;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  let logo = null;
  try {
    logo = await loadImage("/brand/inspect-pro/logo-light.png");
  } catch {
    logo = null;
  }
  if (logo) {
    const h = 11;
    doc.addImage(logo.dataUrl, "PNG", 10, 8, (logo.width / logo.height) * h, h);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(`Compliance calendar - ${monthTitle}`, pageW - 10, 14, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(90);
  doc.text(`Printed ${new Date().toISOString().slice(0, 10)}`, pageW - 10, 20, { align: "right" });
  doc.setTextColor(0);

  const body = weeks.map((week) =>
    week.map((day) => {
      const list = byDay.get(day) || [];
      const lines = [String(Number(day.slice(8)))].concat(list.slice(0, 5).map(pdfLine));
      if (list.length > 5) lines.push(`+${list.length - 5} more`);
      return lines.join("\n");
    })
  );

  autoTable(doc, {
    startY: 25,
    head: [["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]],
    body,
    theme: "grid",
    styles: {
      fontSize: 6.5,
      cellPadding: 1.4,
      valign: "top",
      overflow: "linebreak",
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      textColor: [15, 23, 42],
      minCellHeight: 22,
    },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], halign: "center", fontSize: 8 },
    didParseCell(data) {
      if (data.section !== "body") return;
      const day = weeks[data.row.index]?.[data.column.index];
      if (!day) return;
      const tone = worstTone(byDay.get(day) || []);
      if (TONE_FILL[tone]) data.cell.styles.fillColor = TONE_FILL[tone];
      if (day.slice(0, 7) !== anchorMonth) data.cell.styles.textColor = [148, 163, 184];
    },
  });

  const y = (doc.lastAutoTable?.finalY || 120) + 6;
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "Red = overdue or critical. Amber = expiry within 30 days. Blue = scheduled. Grey = already happened. Green = done.",
    10,
    y
  );
  doc.text(
    "Routine visits marked (proposed) are not saved in the calendar until someone confirms them.",
    10,
    y + 4
  );
  doc.save(fileName);
}
