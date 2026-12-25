// src/pages/calendar/engine/ics.js
// Builds an iCalendar (.ics) file for Apple Calendar, Google Calendar and Outlook.
// Timed events are written in UTC. The site runs on UAE time (UTC+4, no daylight
// saving), so the offset is fixed here.
const UAE_OFFSET_HOURS = 4;

const esc = (s) =>
  String(s ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

const stampOf = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

/** UAE wall-clock date + time → UTC Date. */
function uaeDate(date, time) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = (time || "00:00").split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh - UAE_OFFSET_HOURS, mm || 0));
}

const utf8Len = (ch) => {
  const c = ch.codePointAt(0);
  return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
};

/** Fold a line longer than 75 octets (RFC 5545 §3.1), counting UTF-8 bytes. */
export function foldLine(line) {
  const out = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const b = utf8Len(ch);
    if (bytes + b > 75) {
      out.push(cur);
      cur = ` ${ch}`;
      bytes = 1 + b;
    } else {
      cur += ch;
      bytes += b;
    }
  }
  out.push(cur);
  return out.join("\r\n");
}

/**
 * events: [{ key, date (YYYY-MM-DD), time (HH:MM, optional), title, kind,
 *            branch, inspector, status }]. Events without a date are skipped.
 */
export function buildIcs(events, { calName = "INSPECT PRO", now = new Date() } = {}) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//INSPECT PRO//Compliance Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(calName)}`,
  ];
  const stamp = stampOf(now);
  for (const e of events) {
    if (!e.date) continue;
    const timed = /^\d{2}:\d{2}$/.test(e.time || "");
    lines.push("BEGIN:VEVENT", `UID:${esc(e.key || `${e.date}-${e.title}`)}@inspectpro`, `DTSTAMP:${stamp}`);
    if (timed) {
      const start = uaeDate(e.date, e.time);
      lines.push(`DTSTART:${stampOf(start)}`, `DTEND:${stampOf(new Date(start.getTime() + 3600000))}`);
    } else {
      const [y, m, d] = e.date.split("-").map(Number);
      const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10).replace(/-/g, "");
      lines.push(`DTSTART;VALUE=DATE:${e.date.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${next}`);
    }
    const details = [e.branch && `Branch: ${e.branch}`, e.inspector && `Inspector: ${e.inspector}`, e.status && `Status: ${e.status}`]
      .filter(Boolean)
      .join("\n");
    lines.push(`SUMMARY:${esc(e.title)}`, `DESCRIPTION:${esc(details)}`, `CATEGORIES:${esc(e.kind || "")}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
