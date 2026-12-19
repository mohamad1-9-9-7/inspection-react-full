// src/pages/monitor/branches/_shared/receivingPaste.js
/* ── Paste from Excel ──
   Copying a column (or a block) in Excel puts tab/newline text on the
   clipboard. Pasted into any cell of a delivery table it fills that column
   downward from the row it lands on — tabs spill into the next columns — and
   adds lines when the block is longer than the table. A single value without
   tabs/newlines is left to the browser (normal paste into one cell). */
export function parseClipboardGrid(text) {
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  while (lines.length && lines[lines.length - 1].trim() === "") lines.pop();
  return lines.map((l) => l.split("\t").map((c) => c.trim()));
}

/* Excel dates arrive as 19/12/2026, 19-12-26, 2026-12-19 or a serial (46375). */
export function pastedDateToIso(v) {
  const s = String(v ?? "").trim();
  if (!s) return "";
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  return s;
}

export function pastedTick(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return "";
  if (["c", "ok", "yes", "y", "√", "✓", "✔", "pass", "1", "true"].includes(s)) return "C";
  if (["nc", "no", "n", "x", "✗", "×", "fail", "0", "false"].includes(s)) return "NC";
  return "";
}
