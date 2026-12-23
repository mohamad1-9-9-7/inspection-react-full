// src/companies/exaltis/hse/hseRecordModel.js
// Rules for the EXALTIS HSE forms: blank records, validation, the saved payload,
// computed columns, list text and the monthly KPI rates. No React in this file.

const DAY_MS = 86400000;
const pad = (n) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD. */
export const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function isBlank(v) {
  return v === undefined || v === null || (typeof v === "string" && v.trim() === "");
}

const msg = (en, ar) => ({ en, ar });

// Words the app itself produces (answers, computed levels) shown in Arabic pages.
const AR_WORDS = {
  Yes: "نعم",
  No: "لا",
  "N/A": "لا ينطبق",
  Low: "منخفض",
  Medium: "متوسط",
  High: "عالٍ",
  Extreme: "شديد",
  Expired: "منتهية",
  "Expires soon": "تنتهي قريباً",
  Valid: "سارية",
};

export const wordFor = (en, isAr) => (isAr && AR_WORDS[en]) || en;

/** Product of two 1-5 ratings, or "" while either is missing. */
export function productOf(a, b) {
  if (isBlank(a) || isBlank(b)) return "";
  const x = Number(a);
  const y = Number(b);
  if (Number.isNaN(x) || Number.isNaN(y)) return "";
  return x * y;
}

/** 5x5 bands: 1-4 Low, 5-9 Medium, 10-16 High, 17-25 Extreme. */
export function riskLevel(score) {
  if (isBlank(score)) return "";
  if (score <= 4) return "Low";
  if (score <= 9) return "Medium";
  if (score <= 16) return "High";
  return "Extreme";
}

/** Expired, expires within 60 days, or valid. "" when there is no expiry date. */
export function licenseStatus(expiry, now = new Date()) {
  if (isBlank(expiry)) return "";
  const days = Math.round((Date.parse(expiry) - Date.parse(isoDate(now))) / DAY_MS);
  if (Number.isNaN(days)) return "";
  if (days < 0) return "Expired";
  if (days <= 60) return "Expires soon";
  return "Valid";
}

/** Adds the computed columns (score, level, status) to a row for display and saving. */
export function withComputed(columns = [], row = {}) {
  const out = { ...row };
  for (const c of columns) if (c.computed) out[c.key] = c.computed(out);
  return out;
}

const rowUsed = (row, columns) => columns.some((c) => !c.computed && !isBlank(row?.[c.key]));

export function blankRow(columns = []) {
  const row = {};
  for (const c of columns) if (!c.computed) row[c.key] = c.default ?? "";
  return row;
}

const valueFor = (field, now) => (field.default === "today" ? isoDate(now) : field.default ?? "");

/** An empty form for a config: header fields, starting rows and checklist answers. */
export function blankRecord(config, now = new Date()) {
  const header = {};
  for (const f of config.fields || []) header[f.key] = valueFor(f, now);
  let rows = [];
  if (config.columns) {
    rows = config.defaultRows?.length
      ? config.defaultRows.map((seed) => ({ ...blankRow(config.columns), ...seed }))
      : Array.from({ length: config.minRows || 1 }, () => blankRow(config.columns));
  }
  const items = {};
  for (const it of config.items || []) items[it.key] = { answer: "", remark: "" };
  return { header, rows, items };
}

/** A saved record turned back into form state, for editing. */
export function fromRecord(config, record) {
  const p = record?.payload || {};
  const blank = blankRecord(config);
  const header = { ...blank.header, ...(p.header || {}) };
  const rows =
    Array.isArray(p.rows) && p.rows.length
      ? p.rows.map((r) => ({ ...blankRow(config.columns || []), ...r }))
      : blank.rows;
  const items = { ...blank.items };
  for (const it of config.items || []) {
    items[it.key] = { answer: p.items?.[it.key]?.answer || "", remark: p.items?.[it.key]?.remark || "" };
  }
  return { header, rows, items };
}

/** First problem with the form, as {en, ar}, or null when it can be saved. */
export function validateRecord(config, record) {
  for (const f of config.fields || []) {
    if (f.required && isBlank(record.header?.[f.key])) {
      return msg(`${f.en} is required`, `${f.ar} مطلوب`);
    }
  }
  if (config.columns) {
    const rows = record.rows || [];
    const used = rows.filter((r) => rowUsed(r, config.columns));
    if (!used.length) return msg("Add at least one row", "أضف سطراً واحداً على الأقل");
    for (const r of used) {
      const n = rows.indexOf(r) + 1;
      for (const c of config.columns) {
        if (!c.computed && c.required && isBlank(r[c.key])) {
          return msg(`Row ${n}: ${c.en} is required`, `السطر ${n}: ${c.ar} مطلوب`);
        }
      }
    }
  }
  if (config.items) {
    const open = config.items.filter((it) => !record.items?.[it.key]?.answer).length;
    if (open) return msg(`Answer every item (${open} left)`, `أجب على كل البنود (${open} متبقٍ)`);
  }
  return null;
}

/** The record as saved: empty rows dropped, computed values stored, timestamps kept. */
export function buildPayload({ config, record, createdAt, now = new Date() }) {
  const stamp = now.toISOString();
  const columns = config.columns || [];
  const payload = { page: config.key, header: { ...record.header } };
  if (columns.length) {
    payload.rows = (record.rows || []).filter((r) => rowUsed(r, columns)).map((r) => withComputed(columns, r));
  }
  if (config.items) {
    payload.items = Object.fromEntries(
      config.items.map((it) => [
        it.key,
        {
          answer: record.items?.[it.key]?.answer || "",
          remark: String(record.items?.[it.key]?.remark || "").trim(),
        },
      ])
    );
  }
  payload.createdAt = createdAt || stamp;
  payload.updatedAt = stamp;
  return payload;
}

/** The text a list shows for a record: a header value, else the first row's value. */
export function primaryText(config, payload) {
  const key = config.titleKey;
  if (!key) return "";
  const fromHeader = payload?.header?.[key];
  if (!isBlank(fromHeader)) return String(fromHeader);
  const row = (payload?.rows || []).find((r) => !isBlank(r?.[key]));
  return row ? String(row[key]) : "";
}

export function checklistCounts(payload) {
  const items = Object.values(payload?.items || {});
  return {
    yes: items.filter((i) => i.answer === "yes").length,
    no: items.filter((i) => i.answer === "no").length,
    na: items.filter((i) => i.answer === "na").length,
  };
}

/** Every typed value in a record, joined, for the search box. */
export function searchText(payload) {
  const values = [];
  const walk = (v) => {
    if (v == null) return;
    if (typeof v === "object") Object.values(v).forEach(walk);
    else values.push(String(v));
  };
  walk(payload?.header);
  walk(payload?.rows);
  walk(payload?.items);
  return values.join(" ").toLowerCase();
}

/** Newest first: by the record's own date, then by when it was saved. */
export function sortNewest(list) {
  return [...list].sort(
    (a, b) =>
      String(b.payload?.header?.date || "").localeCompare(String(a.payload?.header?.date || "")) ||
      String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
}

/** LTIFR = LTI x 1,000,000 / man-hours; TRIR = recordable x 200,000 / man-hours. */
export function ratesOf({ manhours, lti, recordable }) {
  const hours = Number(manhours) || 0;
  return {
    ltifr: hours > 0 ? (Number(lti) * 1000000) / hours : null,
    trir: hours > 0 ? (Number(recordable) * 200000) / hours : null,
  };
}

/**
 * One header per month of a year. If a month was reported more than once, the most
 * recently saved report counts, so a correction replaces the earlier figures.
 */
export function monthHeaders(records, year) {
  const latest = new Map();
  const newestSaved = [...records].sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  for (const rec of newestSaved) {
    const h = rec.payload?.header || {};
    const d = String(h.date || "");
    if (d.slice(0, 4) !== String(year)) continue;
    const key = d.slice(0, 7);
    if (!latest.has(key)) latest.set(key, h);
  }
  return [...latest.values()].sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/** Totals and rates of the monthly reports for one year. */
export function monthlyTotals(records, year) {
  const months = monthHeaders(records, year);
  const sum = (key) => months.reduce((n, h) => n + (Number(h[key]) || 0), 0);
  const totals = {
    months: months.length,
    manhours: sum("manhours"),
    lti: sum("lti"),
    recordable: sum("recordable"),
    firstAid: sum("firstAid"),
    nearMiss: sum("nearMiss"),
    inspections: sum("inspections"),
    trainingHours: sum("trainingHours"),
  };
  return { ...totals, ...ratesOf(totals) };
}
