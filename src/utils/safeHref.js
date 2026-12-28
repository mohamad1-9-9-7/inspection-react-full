// src/utils/safeHref.js
// A link whose address a person typed (a reference site, a supplier website).
// An <a href="javascript:…"> runs script in the app's own origin when clicked,
// so anything typed into a URL field goes through this before it becomes an
// href. Only web addresses and in-app paths are kept; a bare host such as
// "example.com/page" is read as https. Everything else returns "" (no link).
export function safeHref(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  if (/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(\/|$)/i.test(s)) return `https://${s}`;
  return "";
}
