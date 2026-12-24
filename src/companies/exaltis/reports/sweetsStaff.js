// src/companies/exaltis/reports/sweetsStaff.js
//
// The confectionery company's own staff list: employee number · name · position · country · photo.
// Feeds the Personal Hygiene sheet (one row per active person) and the name /
// number pickers on Sick Employee.
//
// Deliberately independent of _shared/staffRegistry.js — that module reads the
// other company's employee register and settings screen. Nothing here may
// import from it (separation rule #1).
//
// Storage: one config record on the server, like coolerDefs.js
//   type = sweets_staff_directory , payload.reportDate = "config"
// PUT /api/reports upserts on (company, type, reportDate) → always one row per
// company. localStorage is a first-paint cache only, keyed per company so a
// super-admin switching companies never sees another company's names.

import { useCallback, useEffect, useMemo, useState } from "react";
import API_BASE from "../../../config/api";
import { companyScopedKey } from "./sweetsRecord";

export const SWEETS_STAFF_TYPE = "sweets_staff_directory";
const STAFF_KEY = "config";
const STAFF_EVENT = "sweets_staff_changed";

const cacheKey = () => companyScopedKey("sweets_staff_cache_v1");

/* Countries offered in the staff form's dropdown. The value saved is the
   English name; the Arabic name is shown on Arabic pages. Alphabetical, "Other"
   last. */
export const COUNTRIES = [
  { en: "Afghanistan", ar: "أفغانستان" },
  { en: "Albania", ar: "ألبانيا" },
  { en: "Algeria", ar: "الجزائر" },
  { en: "Andorra", ar: "أندورا" },
  { en: "Angola", ar: "أنغولا" },
  { en: "Antigua and Barbuda", ar: "أنتيغوا وبربودا" },
  { en: "Argentina", ar: "الأرجنتين" },
  { en: "Armenia", ar: "أرمينيا" },
  { en: "Australia", ar: "أستراليا" },
  { en: "Austria", ar: "النمسا" },
  { en: "Azerbaijan", ar: "أذربيجان" },
  { en: "Bahamas", ar: "جزر البهاما" },
  { en: "Bahrain", ar: "البحرين" },
  { en: "Bangladesh", ar: "بنغلاديش" },
  { en: "Barbados", ar: "بربادوس" },
  { en: "Belarus", ar: "بيلاروسيا" },
  { en: "Belgium", ar: "بلجيكا" },
  { en: "Belize", ar: "بليز" },
  { en: "Benin", ar: "بنين" },
  { en: "Bhutan", ar: "بوتان" },
  { en: "Bolivia", ar: "بوليفيا" },
  { en: "Bosnia and Herzegovina", ar: "البوسنة والهرسك" },
  { en: "Botswana", ar: "بوتسوانا" },
  { en: "Brazil", ar: "البرازيل" },
  { en: "Brunei", ar: "بروناي" },
  { en: "Bulgaria", ar: "بلغاريا" },
  { en: "Burkina Faso", ar: "بوركينا فاسو" },
  { en: "Burundi", ar: "بوروندي" },
  { en: "Cabo Verde", ar: "الرأس الأخضر" },
  { en: "Cambodia", ar: "كمبوديا" },
  { en: "Cameroon", ar: "الكاميرون" },
  { en: "Canada", ar: "كندا" },
  { en: "Central African Republic", ar: "جمهورية أفريقيا الوسطى" },
  { en: "Chad", ar: "تشاد" },
  { en: "Chile", ar: "تشيلي" },
  { en: "China", ar: "الصين" },
  { en: "Colombia", ar: "كولومبيا" },
  { en: "Comoros", ar: "جزر القمر" },
  { en: "Congo (Republic)", ar: "جمهورية الكونغو" },
  { en: "Congo (DR)", ar: "جمهورية الكونغو الديمقراطية" },
  { en: "Costa Rica", ar: "كوستاريكا" },
  { en: "Croatia", ar: "كرواتيا" },
  { en: "Cuba", ar: "كوبا" },
  { en: "Cyprus", ar: "قبرص" },
  { en: "Czech Republic", ar: "جمهورية التشيك" },
  { en: "Denmark", ar: "الدنمارك" },
  { en: "Djibouti", ar: "جيبوتي" },
  { en: "Dominica", ar: "دومينيكا" },
  { en: "Dominican Republic", ar: "جمهورية الدومينيكان" },
  { en: "Ecuador", ar: "الإكوادور" },
  { en: "Egypt", ar: "مصر" },
  { en: "El Salvador", ar: "السلفادور" },
  { en: "Equatorial Guinea", ar: "غينيا الاستوائية" },
  { en: "Eritrea", ar: "إريتريا" },
  { en: "Estonia", ar: "إستونيا" },
  { en: "Eswatini", ar: "إسواتيني" },
  { en: "Ethiopia", ar: "إثيوبيا" },
  { en: "Fiji", ar: "فيجي" },
  { en: "Finland", ar: "فنلندا" },
  { en: "France", ar: "فرنسا" },
  { en: "Gabon", ar: "الغابون" },
  { en: "Gambia", ar: "غامبيا" },
  { en: "Georgia", ar: "جورجيا" },
  { en: "Germany", ar: "ألمانيا" },
  { en: "Ghana", ar: "غانا" },
  { en: "Greece", ar: "اليونان" },
  { en: "Grenada", ar: "غرينادا" },
  { en: "Guatemala", ar: "غواتيمالا" },
  { en: "Guinea", ar: "غينيا" },
  { en: "Guinea-Bissau", ar: "غينيا بيساو" },
  { en: "Guyana", ar: "غيانا" },
  { en: "Haiti", ar: "هايتي" },
  { en: "Honduras", ar: "هندوراس" },
  { en: "Hungary", ar: "المجر" },
  { en: "Iceland", ar: "آيسلندا" },
  { en: "India", ar: "الهند" },
  { en: "Indonesia", ar: "إندونيسيا" },
  { en: "Iran", ar: "إيران" },
  { en: "Iraq", ar: "العراق" },
  { en: "Ireland", ar: "أيرلندا" },
  { en: "Israel", ar: "إسرائيل" },
  { en: "Italy", ar: "إيطاليا" },
  { en: "Ivory Coast", ar: "ساحل العاج" },
  { en: "Jamaica", ar: "جامايكا" },
  { en: "Japan", ar: "اليابان" },
  { en: "Jordan", ar: "الأردن" },
  { en: "Kazakhstan", ar: "كازاخستان" },
  { en: "Kenya", ar: "كينيا" },
  { en: "Kiribati", ar: "كيريباتي" },
  { en: "Kosovo", ar: "كوسوفو" },
  { en: "Kuwait", ar: "الكويت" },
  { en: "Kyrgyzstan", ar: "قيرغيزستان" },
  { en: "Laos", ar: "لاوس" },
  { en: "Latvia", ar: "لاتفيا" },
  { en: "Lebanon", ar: "لبنان" },
  { en: "Lesotho", ar: "ليسوتو" },
  { en: "Liberia", ar: "ليبيريا" },
  { en: "Libya", ar: "ليبيا" },
  { en: "Liechtenstein", ar: "ليختنشتاين" },
  { en: "Lithuania", ar: "لتوانيا" },
  { en: "Luxembourg", ar: "لوكسمبورغ" },
  { en: "Madagascar", ar: "مدغشقر" },
  { en: "Malawi", ar: "ملاوي" },
  { en: "Malaysia", ar: "ماليزيا" },
  { en: "Maldives", ar: "المالديف" },
  { en: "Mali", ar: "مالي" },
  { en: "Malta", ar: "مالطا" },
  { en: "Marshall Islands", ar: "جزر مارشال" },
  { en: "Mauritania", ar: "موريتانيا" },
  { en: "Mauritius", ar: "موريشيوس" },
  { en: "Mexico", ar: "المكسيك" },
  { en: "Micronesia", ar: "ميكرونيزيا" },
  { en: "Moldova", ar: "مولدوفا" },
  { en: "Monaco", ar: "موناكو" },
  { en: "Mongolia", ar: "منغوليا" },
  { en: "Montenegro", ar: "الجبل الأسود" },
  { en: "Morocco", ar: "المغرب" },
  { en: "Mozambique", ar: "موزمبيق" },
  { en: "Myanmar", ar: "ميانمار" },
  { en: "Namibia", ar: "ناميبيا" },
  { en: "Nauru", ar: "ناورو" },
  { en: "Nepal", ar: "نيبال" },
  { en: "Netherlands", ar: "هولندا" },
  { en: "New Zealand", ar: "نيوزيلندا" },
  { en: "Nicaragua", ar: "نيكاراغوا" },
  { en: "Niger", ar: "النيجر" },
  { en: "Nigeria", ar: "نيجيريا" },
  { en: "North Korea", ar: "كوريا الشمالية" },
  { en: "North Macedonia", ar: "مقدونيا الشمالية" },
  { en: "Norway", ar: "النرويج" },
  { en: "Oman", ar: "عُمان" },
  { en: "Pakistan", ar: "باكستان" },
  { en: "Palau", ar: "بالاو" },
  { en: "Palestine", ar: "فلسطين" },
  { en: "Panama", ar: "بنما" },
  { en: "Papua New Guinea", ar: "بابوا غينيا الجديدة" },
  { en: "Paraguay", ar: "باراغواي" },
  { en: "Peru", ar: "بيرو" },
  { en: "Philippines", ar: "الفلبين" },
  { en: "Poland", ar: "بولندا" },
  { en: "Portugal", ar: "البرتغال" },
  { en: "Qatar", ar: "قطر" },
  { en: "Romania", ar: "رومانيا" },
  { en: "Russia", ar: "روسيا" },
  { en: "Rwanda", ar: "رواندا" },
  { en: "Saint Kitts and Nevis", ar: "سانت كيتس ونيفيس" },
  { en: "Saint Lucia", ar: "سانت لوسيا" },
  { en: "Saint Vincent and the Grenadines", ar: "سانت فنسنت والغرينادين" },
  { en: "Samoa", ar: "ساموا" },
  { en: "San Marino", ar: "سان مارينو" },
  { en: "Sao Tome and Principe", ar: "ساو تومي وبرينسيبي" },
  { en: "Saudi Arabia", ar: "السعودية" },
  { en: "Senegal", ar: "السنغال" },
  { en: "Serbia", ar: "صربيا" },
  { en: "Seychelles", ar: "سيشل" },
  { en: "Sierra Leone", ar: "سيراليون" },
  { en: "Singapore", ar: "سنغافورة" },
  { en: "Slovakia", ar: "سلوفاكيا" },
  { en: "Slovenia", ar: "سلوفينيا" },
  { en: "Solomon Islands", ar: "جزر سليمان" },
  { en: "Somalia", ar: "الصومال" },
  { en: "South Africa", ar: "جنوب أفريقيا" },
  { en: "South Korea", ar: "كوريا الجنوبية" },
  { en: "South Sudan", ar: "جنوب السودان" },
  { en: "Spain", ar: "إسبانيا" },
  { en: "Sri Lanka", ar: "سريلانكا" },
  { en: "Sudan", ar: "السودان" },
  { en: "Suriname", ar: "سورينام" },
  { en: "Sweden", ar: "السويد" },
  { en: "Switzerland", ar: "سويسرا" },
  { en: "Syria", ar: "سوريا" },
  { en: "Taiwan", ar: "تايوان" },
  { en: "Tajikistan", ar: "طاجيكستان" },
  { en: "Tanzania", ar: "تنزانيا" },
  { en: "Thailand", ar: "تايلاند" },
  { en: "Timor-Leste", ar: "تيمور الشرقية" },
  { en: "Togo", ar: "توغو" },
  { en: "Tonga", ar: "تونغا" },
  { en: "Trinidad and Tobago", ar: "ترينيداد وتوباغو" },
  { en: "Tunisia", ar: "تونس" },
  { en: "Turkey", ar: "تركيا" },
  { en: "Turkmenistan", ar: "تركمانستان" },
  { en: "Tuvalu", ar: "توفالو" },
  { en: "Uganda", ar: "أوغندا" },
  { en: "Ukraine", ar: "أوكرانيا" },
  { en: "United Arab Emirates", ar: "الإمارات العربية المتحدة" },
  { en: "United Kingdom", ar: "المملكة المتحدة" },
  { en: "United States", ar: "الولايات المتحدة" },
  { en: "Uruguay", ar: "أوروغواي" },
  { en: "Uzbekistan", ar: "أوزبكستان" },
  { en: "Vanuatu", ar: "فانواتو" },
  { en: "Vatican City", ar: "الفاتيكان" },
  { en: "Venezuela", ar: "فنزويلا" },
  { en: "Vietnam", ar: "فيتنام" },
  { en: "Yemen", ar: "اليمن" },
  { en: "Zambia", ar: "زامبيا" },
  { en: "Zimbabwe", ar: "زيمبابوي" },
  { en: "Other", ar: "أخرى" },
];


/* ───────── normalisation ───────── */

/** Employee numbers compare loosely: "0012", " 12", "EMP-12" → "12". */
export function normalizeEmpNo(v) {
  return String(v ?? "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "")
    .replace(/[-_()/\\.]/g, "")
    .replace(/^emp/, "")
    .replace(/^0+(?=\d)/, "");
}

export function normalizeName(v) {
  return String(v ?? "").toLowerCase().trim().replace(/\s+/g, " ");
}

function normalizeStaff(raw) {
  if (!raw) return null;
  const empNo = String(raw.empNo ?? "").trim();
  const name = String(raw.name ?? "").trim();
  if (!empNo || !name) return null;
  return {
    empNo,
    name,
    job: String(raw.job ?? "").trim(),
    // "nationality" was the old field name; existing rows keep their value here.
    country: String(raw.country ?? raw.nationality ?? "").trim(),
    // A hosted photo URL only; never an embedded file.
    photo: /^https?:\/\//i.test(String(raw.photo ?? "").trim()) ? String(raw.photo).trim() : "",
    active: raw.active !== false,
  };
}

const sortStaff = (list) =>
  [...list].sort((a, b) =>
    String(a.empNo).localeCompare(String(b.empNo), undefined, { numeric: true })
  );

const cleanList = (list) =>
  sortStaff((Array.isArray(list) ? list : []).map(normalizeStaff).filter(Boolean));

/* ───────── cache (first paint only) ───────── */

function loadCache() {
  try { return cleanList(JSON.parse(localStorage.getItem(cacheKey()) || "[]")); } catch { return []; }
}
function saveCache(list) {
  try { localStorage.setItem(cacheKey(), JSON.stringify(list)); } catch (err) { console.warn("sweetsStaff.js: ignored error", err); /* optional */  }
  try { window.dispatchEvent(new CustomEvent(STAFF_EVENT)); } catch (err) { console.warn("sweetsStaff.js: ignored error", err); /* ignore */  }
}

/* ───────── server ───────── */

/** The staff list, or null when the server could not be reached. */
export async function fetchSweetsStaff(signal) {
  try {
    const res = await fetch(
      `${API_BASE}/api/reports?type=${SWEETS_STAFF_TYPE}&reportDate=${STAFF_KEY}`,
      { cache: "no-store", signal, headers: { Accept: "application/json" } }
    );
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    const rows = Array.isArray(json) ? json : json?.data || [];
    const row = rows.find((r) => String(r?.payload?.reportDate || "") === STAFF_KEY) || null;
    return cleanList(row?.payload?.staff);
  } catch {
    return null;
  }
}

/** Writes the whole list back (one row per company). */
export async function saveSweetsStaff(list, user = "") {
  const staff = cleanList(list);
  const res = await fetch(`${API_BASE}/api/reports`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      reporter: "sweets",
      type: SWEETS_STAFF_TYPE,
      payload: { reportDate: STAFF_KEY, staff, updatedAt: new Date().toISOString(), updatedBy: user },
    }),
  });
  if (!res.ok) throw new Error(`Save failed (HTTP ${res.status})`);
  saveCache(staff);
  return staff;
}

/* ───────── pure list operations ───────── */

/** Adds or replaces one person. `oldEmpNo` renames a number. */
export function upsertSweetsStaff(list, entry, oldEmpNo = "") {
  const rec = normalizeStaff(entry);
  if (!rec) throw new Error("Employee number and name are both required.");
  const newKey = normalizeEmpNo(rec.empNo);
  const oldKey = normalizeEmpNo(oldEmpNo || rec.empNo);
  const clash = (list || []).some(
    (s) => normalizeEmpNo(s.empNo) === newKey && normalizeEmpNo(s.empNo) !== oldKey
  );
  if (clash) throw new Error(`Employee number "${rec.empNo}" already exists.`);
  const rest = (list || []).filter((s) => {
    const k = normalizeEmpNo(s.empNo);
    return k !== oldKey && k !== newKey;
  });
  return sortStaff([...rest, rec]);
}

export function removeSweetsStaff(list, empNo) {
  const key = normalizeEmpNo(empNo);
  return (list || []).filter((s) => normalizeEmpNo(s.empNo) !== key);
}

/* ───────── React hook ─────────
   Same return shape the forms already used ({ staff, roster, byNo, byName }),
   so switching a form over is an import change. */
export function useSweetsStaff() {
  const [staff, setStaff] = useState(loadCache);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(true);

  const reload = useCallback(async (signal) => {
    setLoading(true);
    const server = await fetchSweetsStaff(signal);
    if (signal?.aborted) return;
    if (Array.isArray(server)) {
      setStaff(server);
      saveCache(server);
      setOnline(true);
    } else {
      setOnline(false);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    reload(ctrl.signal);
    return () => ctrl.abort();
  }, [reload]);

  useEffect(() => {
    const onChange = () => setStaff(loadCache());
    window.addEventListener(STAFF_EVENT, onChange);
    return () => window.removeEventListener(STAFF_EVENT, onChange);
  }, []);

  const { byNo, byName } = useMemo(() => {
    const no = new Map();
    const nm = new Map();
    staff.forEach((s) => {
      const kNo = normalizeEmpNo(s.empNo);
      const kName = normalizeName(s.name);
      if (kNo && !no.has(kNo)) no.set(kNo, s);
      if (kName && !nm.has(kName)) nm.set(kName, s);
    });
    return { byNo: no, byName: nm };
  }, [staff]);

  const roster = useMemo(() => staff.filter((s) => s.active !== false), [staff]);

  return { staff, roster, loading, online, reload, byNo, byName };
}
