// src/utils/html2canvasPlain.js
// html2canvas for every export (PDF, PNG). The export is captured from the screen,
// so it carries the iOS look (utils/theme.js), the same as the page. Printing
// (window.print) is not affected: the iOS rules are screen-only.
// Every export imports this file, not html2canvas directly.
import html2canvas from "html2canvas";

export default function html2canvasPlain(node, options = {}) {
  return html2canvas(node, options);
}
