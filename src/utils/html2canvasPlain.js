// src/utils/html2canvasPlain.js
// html2canvas for every export (PDF, PNG). It captures the live page, so the iOS
// look (utils/theme.js) would end up in the file. This wrapper gives the copy
// html2canvas draws the plain light page, and leaves the live page as it is.
// Use it instead of importing html2canvas directly.
import html2canvas from "html2canvas";

export default function html2canvasPlain(node, options = {}) {
  const userOnClone = options.onclone;
  return html2canvas(node, {
    ...options,
    onclone(documentClone, referenceElement) {
      documentClone.documentElement.setAttribute("data-theme", "light");
      if (typeof userOnClone === "function") return userOnClone(documentClone, referenceElement);
      return undefined;
    },
  });
}
