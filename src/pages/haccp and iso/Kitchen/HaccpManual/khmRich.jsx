// src/pages/haccp and iso/Kitchen/HaccpManual/khmRich.jsx
// Word-style formatting for manual edits: a toolbar (bold, italic, underline,
// strike, highlighter, text colour, clear) acting on whichever text box has
// the focus, the text box itself, and the renderer for formatted text.
// All HTML passes through sanitizeHtml (khmRichCore.js).

import React, { useEffect, useRef } from "react";
import { L, tx } from "./khmBase";
import { HIGHLIGHTS, TEXT_COLORS, sanitizeHtml, toHtml } from "./khmRichCore";

/* ───────────────────────── rendering ───────────────────────── */

const isRich = (v) => v && typeof v === "object" && !Array.isArray(v) && v.html;

/** Render a manual value: formatted (sanitised) if edited, plain otherwise. */
export function rich(v, lang) {
  if (!isRich(v)) return tx(v, lang);
  return <span className="khm-rt" dangerouslySetInnerHTML={{ __html: toHtml(v, lang) }} />;
}

/** Paragraph block content: plain text splits on blank lines; edited text keeps its breaks. */
export function RichParagraphs({ value, lang, className = "khm-p" }) {
  if (isRich(value)) {
    return <p className={`${className} khm-rt`} dangerouslySetInnerHTML={{ __html: toHtml(value, lang) }} />;
  }
  return String(tx(value, lang) || "")
    .split(/\n{2,}/)
    .map((para, i) => <p key={i} className={className}>{para}</p>);
}

/* ───────────────────────── editing ───────────────────────── */

/** The text box that last had the focus — the toolbar acts on it. */
let activeEditor = null;

function emitInput(el) {
  if (el) el.dispatchEvent(new Event("input", { bubbles: true }));
}

function selectionInside(el) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !el) return null;
  const range = sel.getRangeAt(0);
  return el.contains(range.commonAncestorContainer) ? { sel, range } : null;
}

/** Wrap the selected text in <tag class=cls>, replacing any older colour of the same kind. */
function wrapSelection(tag, cls) {
  const el = activeEditor;
  const hit = selectionInside(el);
  if (!hit || hit.range.collapsed) return;
  const { sel, range } = hit;
  const frag = range.extractContents();
  // Drop an earlier highlight/colour inside the selection so they don't stack.
  frag.querySelectorAll(tag === "mark" ? "mark" : "span[class^='tc-']").forEach((n) => {
    n.replaceWith(...Array.from(n.childNodes));
  });
  const wrap = document.createElement(tag);
  wrap.className = cls;
  wrap.appendChild(frag);
  range.insertNode(wrap);
  sel.removeAllRanges();
  const after = document.createRange();
  after.selectNodeContents(wrap);
  sel.addRange(after);
  emitInput(el);
}

/** Remove all formatting from the selection (keeps the text and line breaks). */
function clearSelection() {
  const el = activeEditor;
  const hit = selectionInside(el);
  if (!hit || hit.range.collapsed) return;
  const { range } = hit;
  const frag = range.extractContents();
  const holder = document.createElement("div");
  holder.appendChild(frag);
  const plain = holder.innerHTML.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "");
  const out = document.createDocumentFragment();
  const tmp = document.createElement("textarea");
  tmp.innerHTML = plain;
  tmp.value.split("\n").forEach((line, i) => {
    if (i) out.appendChild(document.createElement("br"));
    out.appendChild(document.createTextNode(line));
  });
  range.insertNode(out);
  emitInput(el);
}

function exec(cmd) {
  const el = activeEditor;
  if (!selectionInside(el)) return;
  try { document.execCommand("styleWithCSS", false, false); } catch {}
  document.execCommand(cmd, false, null);
  emitInput(el);
}

const TB = {
  bold: L("Bold (Ctrl+B)", "عريض (Ctrl+B)"),
  italic: L("Italic (Ctrl+I)", "مائل (Ctrl+I)"),
  underline: L("Underline (Ctrl+U)", "تسطير (Ctrl+U)"),
  strike: L("Strikethrough", "يتوسطه خط"),
  highlight: L("Highlighter", "قلم التمييز"),
  color: L("Text colour", "لون الخط"),
  clear: L("Clear formatting", "مسح التنسيق"),
  undo: L("Undo (Ctrl+Z)", "تراجع (Ctrl+Z)"),
  redo: L("Redo (Ctrl+Y)", "إعادة (Ctrl+Y)"),
  hint: L("Select text in any box, then choose a format.", "حدّد نصاً في أي مربع ثم اختر التنسيق."),
};

/** Word-style toolbar. Buttons use onMouseDown + preventDefault so the selection survives. */
export function RichToolbar({ lang }) {
  const t = (v) => tx(v, lang);
  const btn = (label, title, onAct, style) => (
    <button
      type="button"
      className="khm-rtb-btn"
      title={t(title)}
      aria-label={t(title)}
      onMouseDown={(e) => { e.preventDefault(); onAct(); }}
      style={style}
    >
      {label}
    </button>
  );
  return (
    <div className="khm-rtb" role="toolbar">
      <div className="grp">
        {btn("↶", TB.undo, () => exec("undo"))}
        {btn("↷", TB.redo, () => exec("redo"))}
      </div>
      <div className="grp">
        {btn(<b>B</b>, TB.bold, () => exec("bold"))}
        {btn(<i>I</i>, TB.italic, () => exec("italic"))}
        {btn(<u>U</u>, TB.underline, () => exec("underline"))}
        {btn(<s>S</s>, TB.strike, () => exec("strikeThrough"))}
      </div>
      <div className="grp" title={t(TB.highlight)}>
        <span className="lbl fs-xxs">🖍️</span>
        {HIGHLIGHTS.map(([k, c]) => (
          <button
            key={k}
            type="button"
            className="khm-rtb-swatch"
            style={{ background: c }}
            title={`${t(TB.highlight)} — ${k}`}
            aria-label={`${t(TB.highlight)} ${k}`}
            onMouseDown={(e) => { e.preventDefault(); wrapSelection("mark", `hl-${k}`); }}
          />
        ))}
      </div>
      <div className="grp" title={t(TB.color)}>
        <span className="lbl fs-xxs">A</span>
        {TEXT_COLORS.map(([k, c]) => (
          <button
            key={k}
            type="button"
            className="khm-rtb-swatch ink"
            style={{ color: c, borderColor: c }}
            title={`${t(TB.color)} — ${k}`}
            aria-label={`${t(TB.color)} ${k}`}
            onMouseDown={(e) => { e.preventDefault(); wrapSelection("span", `tc-${k}`); }}
          >
            A
          </button>
        ))}
      </div>
      <div className="grp">
        {btn("⌫ " + t(TB.clear), TB.clear, clearSelection, { width: "auto", padding: "0 10px" })}
      </div>
      <span className="hint fs-xxs">{t(TB.hint)}</span>
    </div>
  );
}

/**
 * A contentEditable text box. Uncontrolled after mount (so the caret never
 * jumps); reports sanitised HTML through onChange. `resetKey` forces a reload
 * of `value` (used by "restore original").
 */
export function RichEditor({ value, onChange, dir, placeholder, resetKey, multiline = true }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = value || "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  const report = () => onChange(sanitizeHtml(ref.current?.innerHTML || ""));

  const onKeyDown = (e) => {
    if (!multiline && e.key === "Enter") e.preventDefault();
    if (e.key === "Enter" && multiline && !e.shiftKey) {
      // One <br> per Enter keeps the stored HTML flat (no nested <div>s).
      e.preventDefault();
      document.execCommand("insertLineBreak");
      report();
    }
  };

  const onPaste = (e) => {
    // Paste as plain text: formatting from Word/web pages is not trusted.
    e.preventDefault();
    const text = e.clipboardData?.getData("text/plain") || "";
    document.execCommand("insertText", false, text);
  };

  return (
    <div
      ref={ref}
      className="khm-rte"
      contentEditable
      suppressContentEditableWarning
      dir={dir}
      role="textbox"
      aria-multiline={multiline}
      data-placeholder={placeholder}
      onFocus={() => { activeEditor = ref.current; }}
      onInput={report}
      onBlur={report}
      onKeyDown={onKeyDown}
      onPaste={onPaste}
    />
  );
}
