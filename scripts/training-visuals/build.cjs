#!/usr/bin/env node
/* Training reference drawings — generator.
 *
 * Reads the section specs in ./specs/*.cjs and writes, for every section,
 *   public/training-visuals/<module-slug>/<letter>.en.svg
 *   public/training-visuals/<module-slug>/<letter>.ar.svg
 * plus docs/training-imports/reference-pictures-pack.json — a "training-pack"
 * that Training Admin imports to add an `IMG:` line to each section.
 *
 * The drawings are plain files; the link to them is DATA in each training's
 * content, so the admin can remove or replace any of them with a photo.
 *
 * Spec shapes (one per section letter):
 *   ["steps", titleEn, titleAr, [[icon, en, ar], …]]            numbered flow
 *   ["do",    titleEn, titleAr, [[icon, en, ar], …], [[…], …]]  do ✓ / don't ✗
 *   ["cards", titleEn, titleAr, [[icon, en, ar, value?], …]]    key facts
 *
 * Run:  node scripts/training-visuals/build.cjs
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "../..");
const OUT = path.join(ROOT, "public", "training-visuals");
const PACK = path.join(ROOT, "docs", "training-imports", "reference-pictures-pack.json");
const SPEC_DIR = path.join(__dirname, "specs");

const W = 800;
const FONT = "'Segoe UI','Tahoma','Noto Naskh Arabic','Noto Sans Arabic',Arial,sans-serif";
const EMOJI = "'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (s) => String(s).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Greedy word wrap by an approximate character budget. */
function wrap(text, max) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= max) cur += " " + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Multi-line <text>. anchor: "middle" | "start" (start = left in EN, right in AR). */
function textBlock({ x, y, text, size, weight = 600, color = "#1e293b", max, anchor = "middle", ar, lh = 1.3, maxLines = 3 }) {
  let lines = wrap(text, max);
  if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] += "…"; }
  const dir = ar ? ' direction="rtl"' : "";
  const tspans = lines.map((l, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : size * lh}">${esc(l)}</tspan>`).join("");
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}"${dir}>${tspans}</text>`;
}
const emoji = (x, y, ch, size) =>
  `<text x="${x}" y="${y}" font-family="${EMOJI}" font-size="${size}" text-anchor="middle" dominant-baseline="central">${esc(ch)}</text>`;

function frame(h, color, title, ar, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img" aria-label="${esc(title)}">
<rect width="${W}" height="${h}" rx="18" fill="#ffffff"/>
<rect x="1" y="1" width="${W - 2}" height="${h - 2}" rx="17" fill="none" stroke="${color}" stroke-opacity=".25" stroke-width="2"/>
<rect x="0" y="0" width="${W}" height="54" rx="18" fill="${color}"/>
<rect x="0" y="36" width="${W}" height="18" fill="${color}"/>
${textBlock({ x: ar ? W - 24 : 24, y: 35, text: title, size: 21, weight: 800, color: "#ffffff", max: 62, anchor: "start", ar, maxLines: 1 })}
${body}
</svg>
`;
}

/* ---------- steps: numbered flow, right-to-left in Arabic ---------- */
function drawSteps(spec, ar, color) {
  const items = spec[3];
  const n = items.length;
  const pad = 26, gap = 22;
  const boxW = Math.min(170, (W - pad * 2 - gap * (n - 1)) / n);
  const total = boxW * n + gap * (n - 1);
  const x0 = (W - total) / 2;
  const top = 78, boxH = 190;
  let body = "";
  items.forEach((it, i) => {
    const slot = ar ? n - 1 - i : i;
    const x = x0 + slot * (boxW + gap);
    const cx = x + boxW / 2;
    body += `<rect x="${x}" y="${top}" width="${boxW}" height="${boxH}" rx="16" fill="${color}" fill-opacity=".07" stroke="${color}" stroke-opacity=".35" stroke-width="1.5"/>`;
    body += `<circle cx="${cx}" cy="${top + 52}" r="34" fill="#ffffff" stroke="${color}" stroke-width="2"/>`;
    body += emoji(cx, top + 53, it[0], 34);
    body += `<circle cx="${x + 18}" cy="${top + 18}" r="13" fill="${color}"/>`;
    body += `<text x="${x + 18}" y="${top + 23}" font-family="${FONT}" font-size="14" font-weight="800" fill="#fff" text-anchor="middle">${i + 1}</text>`;
    body += textBlock({ x: cx, y: top + 116, text: ar ? it[2] : it[1], size: 15, weight: 700, max: Math.max(10, Math.floor(boxW / 8.6)), ar, maxLines: 4 });
    if (i < n - 1) {
      const ax = ar ? x - gap / 2 : x + boxW + gap / 2;
      const d = ar ? -1 : 1;
      body += `<path d="M ${ax - 6 * d} ${top + 52 - 9} L ${ax + 5 * d} ${top + 52} L ${ax - 6 * d} ${top + 52 + 9}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
  });
  return { h: top + boxH + 26, body };
}

/* ---------- do / don't ---------- */
function drawDo(spec, ar) {
  const dos = spec[3] || [], donts = spec[4] || [];
  const rows = Math.max(dos.length, donts.length);
  const top = 74, rowH = 62, colW = (W - 26 * 2 - 20) / 2;
  const panels = [
    { list: dos, color: "#16a34a", bg: "#f0fdf4", head: ar ? "✓ افعل" : "✓ DO" },
    { list: donts, color: "#dc2626", bg: "#fef2f2", head: ar ? "✗ لا تفعل" : "✗ DON'T" },
  ];
  let body = "";
  panels.forEach((p, k) => {
    const slot = ar ? 1 - k : k;
    const x = 26 + slot * (colW + 20);
    const h = 44 + rows * rowH + 10;
    body += `<rect x="${x}" y="${top}" width="${colW}" height="${h}" rx="16" fill="${p.bg}" stroke="${p.color}" stroke-opacity=".45" stroke-width="1.5"/>`;
    body += textBlock({ x: x + colW / 2, y: top + 30, text: p.head, size: 18, weight: 800, color: p.color, max: 30, ar });
    p.list.forEach((it, i) => {
      const y = top + 44 + i * rowH;
      const ix = ar ? x + colW - 34 : x + 34;
      body += `<circle cx="${ix}" cy="${y + rowH / 2}" r="22" fill="#ffffff" stroke="${p.color}" stroke-opacity=".5"/>`;
      body += emoji(ix, y + rowH / 2 + 1, it[0], 24);
      const tx = ar ? x + colW - 66 : x + 66;
      const lines = wrap(ar ? it[2] : it[1], 30).length;
      body += textBlock({ x: tx, y: y + rowH / 2 + 5 - (Math.min(lines, 2) - 1) * 9, text: ar ? it[2] : it[1], size: 15, weight: 650, max: 30, anchor: "start", ar, maxLines: 2 });
    });
  });
  return { h: top + 44 + rows * rowH + 10 + 24, body };
}

/* ---------- cards: key facts / numbers ---------- */
function drawCards(spec, ar, color) {
  const items = spec[3];
  const n = items.length;
  const perRow = n <= 4 ? n : Math.ceil(n / 2);
  const rowsN = Math.ceil(n / perRow);
  const anyVal = items.some((it) => it[3] !== undefined && it[3] !== "");
  const pad = 26, gap = 16, top = 74, cardH = anyVal ? 170 : 136;
  const cardW = (W - pad * 2 - gap * (perRow - 1)) / perRow;
  let body = "";
  items.forEach((it, i) => {
    const r = Math.floor(i / perRow), c = i % perRow;
    const inRow = Math.min(perRow, n - r * perRow);
    const rowW = cardW * inRow + gap * (inRow - 1);
    const rx0 = (W - rowW) / 2;
    const slot = ar ? inRow - 1 - c : c;
    const x = rx0 + slot * (cardW + gap);
    const y = top + r * (cardH + gap);
    const cx = x + cardW / 2;
    const hasVal = it[3] !== undefined && it[3] !== "";
    body += `<rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="16" fill="${color}" fill-opacity=".06" stroke="${color}" stroke-opacity=".3" stroke-width="1.5"/>`;
    body += emoji(cx, y + 40, it[0], 34);
    let ty = y + 92;
    if (hasVal) {
      body += `<text x="${cx}" y="${y + 96}" font-family="${FONT}" font-size="26" font-weight="900" fill="${color}" text-anchor="middle"${ar ? ' direction="rtl"' : ""}>${esc(valFor(it[3], ar))}</text>`;
      ty = y + 126;
    }
    body += textBlock({ x: cx, y: ty, text: ar ? it[2] : it[1], size: 14.5, weight: 650, max: Math.max(12, Math.floor(cardW / 8.2)), ar, maxLines: hasVal ? 2 : 4 });
  });
  return { h: top + rowsN * cardH + (rowsN - 1) * gap + 26, body };
}

/* Card values are short; the Arabic drawing translates the word ones so the
   picture stays in one language (metric units like °C, %, cm, kg stay). */
const VAL_AR = {
  "RED": "أحمر", "BLUE": "أزرق", "GREEN": "أخضر", "YELLOW": "أصفر", "WHITE": "أبيض", "PURPLE": "بنفسجي",
  "ACCEPT": "قبول", "HOLD": "حجز", "REJECT": "رفض",
  "Daily": "يومياً", "Weekly": "أسبوعياً", "Monthly": "شهرياً",
  "Halal": "حلال", "Haram": "حرام", "Mashbooh": "مشتبه به", "Tayyib": "طيّب",
  "1st": "أولاً", "12m": "12 شهراً", "2 yrs": "سنتان", "2 days": "يومان", "3 months": "3 أشهر",
  "every 2 h": "كل ساعتين", "every 2–3 h": "كل 2–3 ساعات", "every 6 months": "كل 6 أشهر",
  "2× / day": "مرتان يومياً", "0–2 h": "0–2 ساعة", "2–4 h": "2–4 ساعات", "> 4 h": "> 4 ساعات",
  "2 h": "ساعتان", "4 h": "4 ساعات", "24 h": "24 ساعة", "48 h": "48 ساعة",
  "20 min": "20 دقيقة", "30 min": "30 دقيقة", "30 s": "30 ثانية", "30 s+": "30+ ثانية",
  "10 km/h": "10 كم/س", "90 m": "90 م", "1 mg": "1 ملغ", "3 mL": "3 مل",
};
const valFor = (v, ar) => (ar && VAL_AR[v] !== undefined ? VAL_AR[v] : v);

const DRAW = { steps: drawSteps, do: drawDo, cards: drawCards };

function render(spec, ar, color) {
  const fn = DRAW[spec[0]];
  if (!fn) throw new Error(`unknown spec type ${spec[0]}`);
  const { h, body } = fn(spec, ar, color);
  return frame(h, color, ar ? spec[2] : spec[1], ar, body);
}

/* ---------- main ---------- */
const files = fs.readdirSync(SPEC_DIR).filter((f) => f.endsWith(".cjs")).sort();
const pictures = {};
let count = 0;
for (const f of files) {
  const mods = require(path.join(SPEC_DIR, f));
  for (const [mod, def] of Object.entries(mods)) {
    const color = def.color || "#1e40af";
    const dir = path.join(OUT, slug(mod));
    fs.mkdirSync(dir, { recursive: true });
    pictures[mod] = {};
    for (const [letter, spec] of Object.entries(def.sections)) {
      fs.writeFileSync(path.join(dir, `${letter}.en.svg`), render(spec, false, color));
      fs.writeFileSync(path.join(dir, `${letter}.ar.svg`), render(spec, true, color));
      pictures[mod][letter] = [`/training-visuals/${slug(mod)}/${letter}.{lang}.svg`];
      count++;
    }
  }
}
fs.writeFileSync(PACK, JSON.stringify({
  kind: "training-pack", version: 1, name: "Reference drawings (all trainings)",
  generatedAt: new Date().toISOString(), pictures,
}, null, 1) + "\n");
console.log(`${count} sections → ${count * 2} SVG files; pack: ${path.relative(ROOT, PACK)}`);
