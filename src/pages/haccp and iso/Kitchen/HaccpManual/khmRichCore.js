// src/pages/haccp and iso/Kitchen/HaccpManual/khmRichCore.js
// Formatted text for manual edits — a deliberately small, safe subset.
//
// Edited text is stored as HTML, but only these survive the sanitiser:
//   <b> <i> <u> <s> <br>
//   <mark class="hl-yellow|hl-green|hl-pink|hl-blue|hl-orange">  (highlighter)
//   <span class="tc-red|tc-blue|tc-green|tc-orange|tc-purple">   (text colour)
// Every other tag is unwrapped (its text kept) and every attribute except
// those whitelisted classes is dropped, so nothing executable can be stored
// or rendered. Sanitising runs on input AND on render.

export const HIGHLIGHTS = [
  ["yellow", "#fde68a"],
  ["green", "#bbf7d0"],
  ["pink", "#fbcfe8"],
  ["blue", "#bfdbfe"],
  ["orange", "#fed7aa"],
];
export const TEXT_COLORS = [
  ["red", "#dc2626"],
  ["blue", "#1d4ed8"],
  ["green", "#15803d"],
  ["orange", "#c2410c"],
  ["purple", "#7e22ce"],
];

const HL = new Set(HIGHLIGHTS.map(([k]) => `hl-${k}`));
const TC = new Set(TEXT_COLORS.map(([k]) => `tc-${k}`));
const SIMPLE = { B: "b", STRONG: "b", I: "i", EM: "i", U: "u", S: "s", STRIKE: "s", DEL: "s" };
const BLOCK = new Set(["DIV", "P", "LI", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE"]);

export function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Plain text → safe HTML (line breaks kept). */
export const plainToHtml = (s) => escapeHtml(s).replace(/\r?\n/g, "<br>");

function serialize(node) {
  let out = "";
  node.childNodes.forEach((ch) => {
    if (ch.nodeType === 3) {
      out += escapeHtml(ch.nodeValue);
      return;
    }
    if (ch.nodeType !== 1) return;
    const tag = ch.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "IFRAME" || tag === "OBJECT") return;
    const inner = serialize(ch);
    if (tag === "BR") { out += "<br>"; return; }
    if (SIMPLE[tag]) { out += inner ? `<${SIMPLE[tag]}>${inner}</${SIMPLE[tag]}>` : ""; return; }
    const cls = String(ch.getAttribute("class") || "").split(/\s+/);
    if (tag === "MARK") {
      const c = cls.find((x) => HL.has(x));
      out += c ? `<mark class="${c}">${inner}</mark>` : inner;
      return;
    }
    if (tag === "SPAN" || tag === "FONT") {
      const c = cls.find((x) => TC.has(x));
      // Browsers sometimes express bold/italic/underline as inline styles.
      const st = String(ch.getAttribute("style") || "").toLowerCase();
      let wrapped = inner;
      if (/font-weight:\s*(bold|[6-9]00)/.test(st)) wrapped = `<b>${wrapped}</b>`;
      if (/font-style:\s*italic/.test(st)) wrapped = `<i>${wrapped}</i>`;
      if (/text-decoration[^;]*underline/.test(st)) wrapped = `<u>${wrapped}</u>`;
      if (/text-decoration[^;]*line-through/.test(st)) wrapped = `<s>${wrapped}</s>`;
      out += c ? `<span class="${c}">${wrapped}</span>` : wrapped;
      return;
    }
    if (BLOCK.has(tag)) {
      // A new line in the editor arrives as <div>…</div>: keep it as a break.
      out += (out && !out.endsWith("<br>") ? "<br>" : "") + inner;
      return;
    }
    out += inner; // unknown tag → keep its text only
  });
  return out;
}

/** Any HTML → the safe subset above. */
export function sanitizeHtml(html) {
  const src = String(html ?? "");
  if (!src) return "";
  if (typeof DOMParser === "undefined") return plainToHtml(src.replace(/<[^>]*>/g, ""));
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${src}</body>`, "text/html");
  return serialize(doc.body)
    .replace(/(<br>)+$/, "")
    .replace(/^(<br>)+/, "");
}

/** Visible text of stored HTML (for "is it empty?" checks and search). */
export function htmlToText(html) {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

/** Any manual value ({en,ar}, {en,ar,html}, string) → HTML for one language. */
export function toHtml(v, lang) {
  if (v == null) return "";
  if (typeof v === "string" || typeof v === "number") return plainToHtml(v);
  const s = lang === "ar" ? v.ar ?? v.en ?? "" : v.en ?? v.ar ?? "";
  return v.html ? sanitizeHtml(s) : plainToHtml(s);
}
