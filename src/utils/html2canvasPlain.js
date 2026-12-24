// src/utils/html2canvasPlain.js
// html2canvas for every export (PDF, PNG). It captures the live page, so a glass
// look (utils/theme.js) or night mode would end up in the file. This wrapper gives
// the copy html2canvas draws the plain light page, and leaves the live page as it
// is. Use it instead of importing html2canvas directly.
import html2canvas from "html2canvas";
import { GLASS_LOOK_ATTR, GLASS_PAGE_ATTR } from "./theme";

export default function html2canvasPlain(node, options = {}) {
  const userOnClone = options.onclone;
  return html2canvas(node, {
    ...options,
    onclone(documentClone, referenceElement) {
      const root = documentClone.documentElement;
      root.removeAttribute(GLASS_PAGE_ATTR);
      root.removeAttribute(GLASS_LOOK_ATTR);
      root.setAttribute("data-theme", "light");
      if (typeof userOnClone === "function") return userOnClone(documentClone, referenceElement);
      return undefined;
    },
  });
}
