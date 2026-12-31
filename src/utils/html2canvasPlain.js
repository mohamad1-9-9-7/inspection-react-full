// src/utils/html2canvasPlain.js
// html2canvas for every export (PDF, PNG). Every export imports this file, not html2canvas.
// An export is always light, even when the page is dark: the copy html2canvas makes of the
// page is turned light before it is drawn (utils/iosSurfaces.js). The caller's own options,
// and its own onclone, still apply.
import html2canvas from "html2canvas";
import { paintLightCopy } from "./iosSurfaces";

export default function html2canvasPlain(node, options = {}) {
  const userOnClone = options.onclone;
  return html2canvas(node, {
    ...options,
    onclone: (doc, el) => {
      paintLightCopy(doc);
      return typeof userOnClone === "function" ? userOnClone(doc, el) : undefined;
    },
  });
}
