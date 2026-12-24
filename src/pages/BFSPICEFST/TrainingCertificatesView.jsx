// D:\inspection-react-full\src\pages\BFS PIC EFST\TrainingCertificatesView.jsx

import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import API_BASE from "../../config/api";
import { uploadImage } from "../../utils/imageUpload";
import {
  COMPANY_DIRECTORY,
  normalizeEmpNo,
  searchCompany,
} from "../monitor/branches/_shared/staffRegistry";
import {
  EMPTY_ADV,
  EXPIRY_PRESETS,
  MultiSelect,
  CertExportModal,
  applyCertFilters,
  describeFilters,
  clearFilterPart,
} from "./certExportKit";
import {
  canonicalBranch,
  branchOptions,
  diffPayload,
  withEvent,
  newEventId,
  currentActor,
  employeeKeyOf,
  HistoryDrawer,
  TransferModal,
  RenewModal,
  renewPayload,
} from "./certHistoryKit";
import { RowMenu } from "./certRowMenu";
import { CertPdfExportModal, certStatusText } from "../../components/CertPdfExportModal";
import { notify } from '../../utils/notify';

// دليل الشركة مفهرس بالرقم الوظيفي (نفس مصدر صفحة الإدخال: EMPLOYEES)
const DIRECTORY_BY_NO = new Map(
  COMPANY_DIRECTORY.map((d) => [normalizeEmpNo(d.empNo), d])
);

/* row → what the bulk PDF prints (EFST = two images: municipality + institute) */
const describeTrainingForPdf = (r) => {
  const efst = String(r.courseType || "").toUpperCase() === "EFST";
  const images = [];
  if (r.imageData) images.push({ url: r.imageData, label: efst && r.instituteImage ? "Municipality" : "" });
  if (efst && r.instituteImage) images.push({ url: r.instituteImage, label: "Institute" });
  return {
    name: r.name,
    no: r.employeeNo,
    branch: r.branch,
    job: r.job,
    course: r.courseType,
    expiry: r.expiryDate,
    days: r.status?.days,
    statusKey: r.status?.key,
    statusText: certStatusText({ days: r.status?.days, leftCompany: r.leftCompany }),
    images,
  };
};

/* ========= API ========= */


/* Server report type */
const TYPE = "training_certificate";

/* ========= Helpers ========= */
async function jsonFetch(url, opts = {}) {
  // ندمج الهيدرز ونتأكد من Content-Type إذا في body
  const baseHeaders = { Accept: "application/json" };
  const userHeaders = opts.headers || {};
  const headers = { ...baseHeaders, ...userHeaders };

  const hasBody = opts.body !== undefined && opts.body !== null;
  const hasContentType = Object.keys(headers).some(
    (h) => h.toLowerCase() === "content-type"
  );

  if (hasBody && !hasContentType) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(url, {
    ...opts,
    headers,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data };
}

/* الصور تُرفع على Cloudinary (نفس مسار صفحة الإدخال) — الضغط 1280px/جودة 80
   يتم على السيرفر، والسجل يحفظ الرابط فقط في imageUrl. */

// إرجاع لستة السجلات كما هي (مع id + payload)
function extractReportsList(data) {
  let arr = [];
  if (Array.isArray(data)) arr = data;
  else if (Array.isArray(data?.items)) arr = data.items;
  else if (Array.isArray(data?.data?.items)) arr = data.data.items;
  else if (Array.isArray(data?.data)) arr = data.data;
  else if (Array.isArray(data?.results)) arr = data.results;
  else if (Array.isArray(data?.rows)) arr = data.rows;
  else if (Array.isArray(data?.list)) arr = data.list;
  return arr.filter((x) => (x?.type ? x.type === TYPE : true));
}

// جلب الـ id من السجل
function getId(r) {
  return (
    r?.id ||
    r?._id ||
    r?.reportId ||
    r?.payload?.id ||
    r?.payload?._id ||
    undefined
  );
}

// أنواع الكورس
// نفس مدد صفحة الإدخال (TrainingCertificatesUpload)
const COURSE_DURATION_YEARS = { BFS: 2, PIC: 5, EFST: 5 };

// الحقول التي تتابعها نافذة التعديل لمعرفة ما تغيّر
const EDIT_TRACKED_KEYS = [
  "employeeNo",
  "name",
  "nationality",
  "branch",
  "job",
  "courseType",
  "issueDate",
  "expiryDate",
  "imageData",
  "instituteImage",
];

const COURSE_OPTIONS = [
  { value: "", label: "-- Select Course Type --" },
  { value: "BFS", label: "Basic Food Safety (BFS)" },
  { value: "PIC", label: "Person In Charge (PIC)" },
  { value: "EFST", label: "EFST" },
  { value: "HACCP", label: "HACCP" },
  { value: "HALAL", label: "شهادة الحلال" },
  { value: "FIRST_AID", label: "الإسعافات الأولية" },
  { value: "EMERGENCY", label: "الطوارئ" },
  { value: "ISO22000_AUDIT", label: "التدقيق الداخلي ايزو 22000" },
  { value: "OTHER", label: "Other / Custom" },
];

/* ========= Status helpers (smart sort by expiry) ========= */
// عتبات الإنذار بالأيام
const EXPIRING_SOON_DAYS = 30; // قريب جداً
const EXPIRING_DAYS = 90;      // قريب

// تحويل تاريخ "YYYY-MM-DD" إلى Date في منتصف اليوم لتجنب فروقات التوقيت
function parseDateOnly(s) {
  if (!s) return null;
  const str = String(s).slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!m) {
    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  }
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10) - 1;
  const da = parseInt(m[3], 10);
  return new Date(y, mo, da, 12, 0, 0, 0);
}

// عدد الأيام المتبقية لتاريخ الانتهاء (موجب = صالح، سالب = منتهي)
function daysUntil(expiryDate) {
  const d = parseDateOnly(expiryDate);
  if (!d) return null;
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const diffMs = d.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

// حالة الشهادة
function getCertStatus(expiryDate) {
  const days = daysUntil(expiryDate);
  if (days === null) {
    return {
      key: "no_expiry",
      label: "No Expiry",
      days: null,
      bg: "linear-gradient(135deg,#9ca3af,#6b7280)",
      rowBg: "transparent",
      sortRank: 4,
    };
  }
  if (days < 0) {
    return {
      key: "expired",
      label: "Expired",
      days,
      bg: "linear-gradient(135deg,#ef4444,#b91c1c)",
      rowBg: "rgba(239,68,68,0.10)",
      sortRank: 0,
    };
  }
  if (days <= EXPIRING_SOON_DAYS) {
    return {
      key: "expiring_soon",
      label: "Expiring Soon",
      days,
      bg: "linear-gradient(135deg,#f97316,#c2410c)",
      rowBg: "rgba(249,115,22,0.10)",
      sortRank: 1,
    };
  }
  if (days <= EXPIRING_DAYS) {
    return {
      key: "expiring",
      label: "Expiring",
      days,
      bg: "linear-gradient(135deg,#facc15,#a16207)",
      rowBg: "rgba(250,204,21,0.10)",
      sortRank: 2,
    };
  }
  return {
    key: "valid",
    label: "Valid",
    days,
    bg: "linear-gradient(135deg,#22c55e,#15803d)",
    rowBg: "transparent",
    sortRank: 3,
  };
}

// خيارات الفرز
const SORT_OPTIONS = [
  { value: "expiry_asc",  label: "Expiry: Soonest → Latest (Smart)" },
  { value: "expiry_desc", label: "Expiry: Latest → Soonest" },
  { value: "name_asc",    label: "Name (A → Z)" },
  { value: "name_desc",   label: "Name (Z → A)" },
  { value: "branch_asc",  label: "Branch (A → Z)" },
  { value: "branch_desc", label: "Branch (Z → A)" },
  { value: "course_asc",  label: "Course (A → Z)" },
  { value: "course_desc", label: "Course (Z → A)" },
  { value: "job_asc",     label: "Job title (A → Z)" },
  { value: "job_desc",    label: "Job title (Z → A)" },
  { value: "issue_desc",  label: "Issue date (Newest)" },
  { value: "issue_asc",   label: "Issue date (Oldest)" },
  { value: "status_asc",  label: "Status (Expired first)" },
  { value: "status_desc", label: "Status (Valid first)" },
  { value: "saved_desc",  label: "Last updated (Newest)" },
  { value: "saved_asc",   label: "Last updated (Oldest)" },
];


// HTML escape (للطباعة)
function escapeHTML(v) {
  if (v === null || v === undefined) return "";
  return String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// CSV helpers
function csvEscape(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function downloadCSV(filename, rows) {
  const csv = rows.map((r) => r.map(csvEscape).join(",")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function TrainingCertificatesView() {
  const navigate = useNavigate();

  const [raw, setRaw] = useState([]); // سجلات السيرفر
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [search, setSearch] = useState("");

  // فلاتر وفرز ذكي
  const [statusFilter, setStatusFilter] = useState("all"); // all|expired|expiring_soon|expiring|valid|no_expiry
  // فلاتر متعددة الاختيار + نطاقات تاريخ (فروع، كورسات، جنسيات، وظائف…)
  const [adv, setAdv] = useState(EMPTY_ADV);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  // bulk PDF of the certificate images
  const [pdfOpen, setPdfOpen] = useState(false);
  const [selected, setSelected] = useState(() => new Set()); // record ids ticked for the PDF
  const setAdvPart = (patch) => setAdv((p) => ({ ...p, ...patch }));

  // سجل التغييرات + نقل الموظف
  const [historyKey, setHistoryKey] = useState(null); // employee key | "__all__"
  const [transferKey, setTransferKey] = useState(null);
  const [renewRid, setRenewRid] = useState(null);
  // فحوصات البيانات
  const [issueFilter, setIssueFilter] = useState("");
  const [showChecks, setShowChecks] = useState(false);
  const [sortBy, setSortBy] = useState("expiry_asc");
  const [groupByBranch, setGroupByBranch] = useState(false);

  // حالات التعديل/الحذف
  const [editingRid, setEditingRid] = useState(null);
  const [editUploading, setEditUploading] = useState(""); // slot قيد الرفع
  const [editOriginal, setEditOriginal] = useState(null); // نسخة قبل التعديل
  const [dragSlot, setDragSlot] = useState(""); // بطاقة الصورة تحت السحب
  // قائمة اقتراحات الموظفين: تحت أي حقل (employeeNo | name) + العنصر المحدد
  const [empSuggest, setEmpSuggest] = useState({ field: "", idx: 0 });
  const [editDraft, setEditDraft] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingRid, setDeletingRid] = useState(null);

  // معاينة الصورة بالحجم الكبير
  const [previewImage, setPreviewImage] = useState(null);

  // تحميل السجلات
  async function reload() {
    setLoading(true);
    setMsg("");
    try {
      const { ok, status, data } = await jsonFetch(
        `${API_BASE}/api/reports?type=${encodeURIComponent(
          TYPE
        )}&limit=1000&sort=-createdAt`
      );
      if (!ok) {
        setMsg(
          `Failed to load certificates (HTTP ${status}). Please try again.`
        );
        setLoading(false);
        return;
      }
      const list = extractReportsList(data);
      setRaw(list);
      setLoading(false);
    } catch (err) {
      console.error("TrainingCertificatesView reload error:", err);
      setMsg(
        "Network error while loading certificates. Please check your connection and try again."
      );
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // كل السجلات بدون أي فلتر (لأي قائمة dropdown أو إحصاءات أساسية)
  const allRows = useMemo(() => {
    return raw.map((rec, idx) => {
      const p = rec?.payload || rec || {};
      const savedAt =
        p.savedAt || rec?.createdAt || rec?.created_at || "";
      const imageData = p.imageUrl || p.imageData || "";
      const status = getCertStatus(p.expiryDate || "");

      return {
        idx,
        _rid: getId(rec),
        employeeNo: p.employeeNo || p.appNo || "",
        name: p.name || "",
        nationality: p.nationality || "",
        // الاسم الموحّد للفرع (Al Warqa kitchen / FTR 1 … → الاسم الرسمي)
        branch: canonicalBranch(p.branch || ""),
        rawBranch: p.branch || "",
        history: Array.isArray(p.history) ? p.history : [],
        renewals: Array.isArray(p.renewals) ? p.renewals : [],
        createdAt: rec?.createdAt || rec?.created_at || "",
        job: p.job || "",
        courseType: p.courseType || "",
        issueDate: p.issueDate || "",
        expiryDate: p.expiryDate || "",
        savedAt,
        hasImage: !!imageData,
        imageData,
        // EFST: imageUrl القديم = شهادة البلدية، والثانية = شهادة المعهد
        instituteImage: p.instituteImageUrl || "",
        // علامة "ترك الشركة" - السجل محفوظ ومخفي من العرض الافتراضي
        leftCompany: p.leftCompany === true,
        status,
        _record: rec,
      };
    });
  }, [raw]);

  // قوائم للفلاتر (Branches / Courses / Nationalities)
  const branchList = useMemo(() => {
    const s = new Set();
    allRows.forEach((r) => {
      if (r.branch) s.add(r.branch);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [allRows]);

  const courseList = useMemo(() => {
    const s = new Set();
    allRows.forEach((r) => {
      if (r.courseType) s.add(r.courseType);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [allRows]);

  const nationalityList = useMemo(() => {
    const s = new Set();
    allRows.forEach((r) => {
      if (r.nationality) s.add(r.nationality);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [allRows]);

  const jobList = useMemo(() => {
    const s = new Set();
    allRows.forEach((r) => {
      if (r.job) s.add(r.job);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [allRows]);

  // عدد السجلات لكل خيار (يظهر جنب كل خيار في القوائم)
  const optionCounts = useMemo(() => {
    const mk = (fn) => {
      const o = {};
      allRows.forEach((r) => {
        if (r.leftCompany) return;
        const k = fn(r);
        if (k) o[k] = (o[k] || 0) + 1;
      });
      return o;
    };
    return {
      branch: mk((r) => r.branch),
      course: mk((r) => r.courseType),
      nat: mk((r) => r.nationality),
      job: mk((r) => r.job),
    };
  }, [allRows]);

  // فلاتر الصفحة بصيغة الموديل المشترك (تُمرَّر لنافذة التصدير أيضاً)
  const pageFilters = useMemo(
    () => ({
      ...adv,
      search,
      statuses:
        statusFilter === "all" || statusFilter === "left_company"
          ? []
          : [statusFilter],
      leftMode: statusFilter === "left_company" ? "only" : "exclude",
    }),
    [adv, search, statusFilter]
  );
  const advChips = useMemo(
    () =>
      describeFilters({ ...adv, search: "", statuses: [], leftMode: "exclude" }),
    [adv]
  );

  // إحصاءات على الموظفين النشطين فقط (نستثني من ترك الشركة)
  const stats = useMemo(() => {
    const out = {
      total: 0,
      expired: 0,
      expiring_soon: 0,
      expiring: 0,
      valid: 0,
      no_expiry: 0,
      left_company: 0,
      withImage: 0,
    };
    allRows.forEach((r) => {
      if (r.leftCompany) {
        out.left_company += 1;
        return;
      }
      out.total += 1;
      out[r.status.key] = (out[r.status.key] || 0) + 1;
      if (r.hasImage) out.withImage += 1;
    });
    return out;
  }, [allRows]);

  // إحصاءات لكل فرع (نتجاهل من ترك الشركة)
  const branchStats = useMemo(() => {
    const map = new Map();
    allRows.forEach((r) => {
      if (r.leftCompany) return;
      const b = r.branch || "—";
      const cur = map.get(b) || {
        branch: b,
        total: 0,
        expired: 0,
        expiring_soon: 0,
        expiring: 0,
        valid: 0,
        no_expiry: 0,
      };
      cur.total += 1;
      cur[r.status.key] = (cur[r.status.key] || 0) + 1;
      map.set(b, cur);
    });
    return Array.from(map.values()).sort((a, b) =>
      a.branch.localeCompare(b.branch)
    );
  }, [allRows]);

  // فحوصات جودة البيانات لكل صف (rid/idx → [issue keys])
  const rowIssues = useMemo(() => {
    const byEmp = new Map();
    allRows.forEach((r) => {
      const k = employeeKeyOf(r);
      if (!byEmp.has(k)) byEmp.set(k, []);
      byEmp.get(k).push(r);
    });
    const norm = (v) => String(v || "").trim().replace(/\s+/g, " ").toLowerCase();
    const out = new Map();
    allRows.forEach((r) => {
      const list = byEmp.get(employeeKeyOf(r)) || [];
      const issues = [];
      if (list.filter((x) => x.courseType === r.courseType).length > 1) issues.push("duplicate");
      if (list.some((x) => x.leftCompany) && list.some((x) => !x.leftCompany)) issues.push("leftMixed");
      if (!r.nationality) issues.push("noNationality");
      if (!r.hasImage) issues.push("noImage");
      const no = normalizeEmpNo(r.employeeNo);
      const dir = no ? DIRECTORY_BY_NO.get(no) : null;
      if (no && !dir) issues.push("notInDirectory");
      if (dir && norm(dir.name) !== norm(r.name)) issues.push("nameMismatch");
      if (r.rawBranch && r.rawBranch !== r.branch) issues.push("branchSpelling");
      if (issues.length) out.set(r._rid || r.idx, issues);
    });
    return out;
  }, [allRows]);

  // عدد الصفوف لكل مشكلة (ضمن الحالة/الفلاتر الحالية بدون فلتر المشكلة نفسه)
  const issueCounts = useMemo(() => {
    const o = {};
    applyCertFilters(allRows, pageFilters).forEach((r) => {
      const list = rowIssues.get(r._rid || r.idx) || [];
      if (list.length) o.__any = (o.__any || 0) + 1;
      list.forEach((k) => (o[k] = (o[k] || 0) + 1));
    });
    return o;
  }, [allRows, pageFilters, rowIssues]);

  // الصفوف بعد تطبيق كل الفلاتر والفرز
  const rows = useMemo(() => {
    let out = applyCertFilters(allRows, pageFilters);
    if (issueFilter) {
      out = out.filter((r) => (rowIssues.get(r._rid || r.idx) || []).includes(issueFilter));
    }

    // الفرز الذكي
    const cmpStr = (a, b) => String(a || "").localeCompare(String(b || ""));
    const expiryRank = (r) => {
      // المنتهية أولاً، ثم القريبة، ثم الصالحة، ثم بدون انتهاء
      if (r.status.key === "no_expiry") return Number.POSITIVE_INFINITY;
      const d = r.status.days;
      return d === null ? Number.POSITIVE_INFINITY : d;
    };

    out.sort((a, b) => {
      switch (sortBy) {
        case "expiry_asc":
          return expiryRank(a) - expiryRank(b);
        case "expiry_desc":
          return expiryRank(b) - expiryRank(a);
        case "name_asc":
          return cmpStr(a.name, b.name);
        case "name_desc":
          return cmpStr(b.name, a.name);
        case "branch_asc":
          return (
            cmpStr(a.branch, b.branch) || expiryRank(a) - expiryRank(b)
          );
        case "branch_desc":
          return cmpStr(b.branch, a.branch) || expiryRank(a) - expiryRank(b);
        case "job_asc":
          return cmpStr(a.job, b.job) || cmpStr(a.name, b.name);
        case "job_desc":
          return cmpStr(b.job, a.job) || cmpStr(a.name, b.name);
        case "course_asc":
          return cmpStr(a.courseType, b.courseType) || expiryRank(a) - expiryRank(b);
        case "course_desc":
          return cmpStr(b.courseType, a.courseType) || expiryRank(a) - expiryRank(b);
        case "issue_asc":
          return cmpStr(a.issueDate, b.issueDate);
        case "issue_desc":
          return cmpStr(b.issueDate, a.issueDate);
        case "status_asc":
          return a.status.sortRank - b.status.sortRank || expiryRank(a) - expiryRank(b);
        case "status_desc":
          return b.status.sortRank - a.status.sortRank || expiryRank(a) - expiryRank(b);
        case "saved_desc":
          return cmpStr(b.savedAt, a.savedAt);
        case "saved_asc":
          return cmpStr(a.savedAt, b.savedAt);
        default:
          return 0;
      }
    });

    return out;
  }, [allRows, pageFilters, sortBy, issueFilter, rowIssues]);

  // مسح كل الفلاتر
  /* ===== Selection for the bulk PDF ===== */
  const shownIds = useMemo(() => rows.map((r) => r._rid).filter(Boolean), [rows]);
  const selectedShown = shownIds.filter((id) => selected.has(id)).length;
  const allShownSelected = shownIds.length > 0 && selectedShown === shownIds.length;
  function toggleSelect(rid) {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(rid)) n.delete(rid);
      else n.add(rid);
      return n;
    });
  }
  function toggleSelectAllShown() {
    setSelected((prev) => {
      const n = new Set(prev);
      if (allShownSelected) shownIds.forEach((id) => n.delete(id));
      else shownIds.forEach((id) => n.add(id));
      return n;
    });
  }
  // a record that left the register (deleted / reloaded away) can't stay ticked
  useEffect(() => {
    setSelected((prev) => {
      const live = new Set(allRows.map((r) => r._rid));
      const n = new Set([...prev].filter((id) => live.has(id)));
      return n.size === prev.size ? prev : n;
    });
  }, [allRows]);
  const selectedRows = useMemo(() => allRows.filter((r) => selected.has(r._rid)), [allRows, selected]);

  function clearAllFilters() {
    setSearch("");
    setStatusFilter("all");
    setAdv(EMPTY_ADV);
    setIssueFilter("");
    setSortBy("expiry_asc");
  }

  /* ===== سجل التغييرات + نقل الموظف ===== */
  const rowsByEmployee = useMemo(() => {
    const m = new Map();
    allRows.forEach((r) => {
      const k = employeeKeyOf(r);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    });
    return m;
  }, [allRows]);

  const allBranchNames = useMemo(
    () => allRows.map((r) => r.branch).filter(Boolean),
    [allRows]
  );
  const editBranchOpts = useMemo(() => {
    const o = branchOptions(allBranchNames);
    return [...o.main, ...o.other];
  }, [allBranchNames]);

  const historyRows =
    historyKey === "__all__" ? allRows : historyKey ? rowsByEmployee.get(historyKey) || [] : [];
  const transferRows = transferKey ? rowsByEmployee.get(transferKey) || [] : [];
  const transferEmployee = useMemo(() => {
    if (!transferRows.length) return null;
    const latest = transferRows
      .slice()
      .sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)))[0];
    return latest;
  }, [transferRows]);

  // كتابة payload لسجل موجود: PUT أولاً، وإلا POST جديد + حذف القديم (نفس نمط الصفحة)
  async function writePayload(rid, payload) {
    const putRes = await jsonFetch(
      `${API_BASE}/api/reports/${encodeURIComponent(rid)}`,
      { method: "PUT", body: JSON.stringify({ type: TYPE, payload }) }
    );
    if (putRes.ok) return putRes;
    const postRes = await jsonFetch(`${API_BASE}/api/reports`, {
      method: "POST",
      body: JSON.stringify({ reporter: currentActor(), type: TYPE, payload }),
    });
    if (postRes.ok) {
      try {
        await fetch(`${API_BASE}/api/reports/${encodeURIComponent(rid)}`, {
          method: "DELETE",
        });
      } catch (e) {
        console.warn("Delete old record after POST failed:", e);
      }
    }
    return postRes;
  }

  // تجديد شهادة: الشهادة القديمة تنتقل للأرشيف (payload.renewals) + حدث "renewed"
  const renewRow = renewRid ? allRows.find((r) => r._rid === renewRid) || null : null;
  async function doRenew(data) {
    const rec = raw.find((x) => getId(x) === renewRid);
    if (!rec) throw new Error("Record not found — reload the page.");
    const orig = rec?.payload || rec || {};
    const res = await writePayload(renewRid, renewPayload(orig, data));
    if (!res.ok) {
      throw new Error(
        `Save failed (HTTP ${res.status}). ${res.data?.message || "Try again."}`
      );
    }
    const who = renewRow?.name || "Certificate";
    await reload();
    setRenewRid(null);
    setMsg(`✅ ${who} — ${orig.courseType || ""} certificate renewed until ${data.expiryDate || "no expiry"}.`);
  }

  // نقل الموظف: يحدّث فرع كل شهاداته + نفس حدث السجل (id واحد) على كل سجل
  async function doTransfer(t) {
    const list = transferRows.filter((r) => r._rid);
    if (!list.length) throw new Error("No saved records for this employee.");
    const event = {
      id: newEventId(),
      at: new Date().toISOString(),
      by: currentActor(),
      type: "transfer",
      fromBranch: t.fromBranch,
      toBranch: t.toBranch,
      effectiveDate: t.effectiveDate,
      reason: t.reason,
      note: t.note,
      changes: t.newJob
        ? [{ field: "job", label: "Job Title", from: t.oldJob, to: t.newJob }]
        : [],
    };
    let failed = 0;
    for (const r of list) {
      const rec = raw.find((x) => getId(x) === r._rid);
      const orig = rec?.payload || rec || {};
      const history = Array.isArray(orig.history) ? orig.history : [];
      const payload = {
        ...orig,
        branch: t.toBranch,
        ...(t.newJob ? { job: t.newJob } : {}),
        savedAt: new Date().toISOString(),
        history: [...history, event],
      };
      const res = await writePayload(r._rid, payload);
      if (!res.ok) failed += 1;
    }
    await reload();
    if (failed) {
      throw new Error(
        `${failed} of ${list.length} record(s) could not be updated. Try again.`
      );
    }
    setTransferKey(null);
    setMsg(`✅ ${transferEmployee?.name || "Employee"} transferred to ${t.toBranch}.`);
  }

  // تصدير CSV للسجلات الظاهرة حالياً
  function exportCSV() {
    if (!rows.length) {
      notify("No certificates to export.");
      return;
    }
    const header = [
      "#",
      "Employee No",
      "Name",
      "Nationality",
      "Branch",
      "Job Title",
      "Course Type",
      "Issue Date",
      "Expiry Date",
      "Days Left",
      "Status",
      "Left Company",
      "Saved At",
    ];
    const body = rows.map((r, i) => [
      i + 1,
      r.employeeNo,
      r.name,
      r.nationality,
      r.branch,
      r.job,
      r.courseType,
      r.issueDate,
      r.expiryDate,
      r.status.days === null ? "" : r.status.days,
      r.leftCompany ? "Left Company" : r.status.label,
      r.leftCompany ? "Yes" : "No",
      r.savedAt ? String(r.savedAt).slice(0, 10) : "",
    ]);
    const ts = new Date().toISOString().slice(0, 10);
    downloadCSV(`training_certificates_${ts}.csv`, [header, ...body]);
  }

  // طباعة الجدول الحالي
  function printList() {
    if (!rows.length) {
      notify("No certificates to print.");
      return;
    }
    const w = window.open("", "_blank");
    if (!w) {
      notify("Please allow pop-ups to print.");
      return;
    }
    const styleColor = (key) =>
      key === "expired"
        ? "#b91c1c"
        : key === "expiring_soon"
        ? "#c2410c"
        : key === "expiring"
        ? "#a16207"
        : key === "valid"
        ? "#15803d"
        : "#6b7280";

    const trs = rows
      .map(
        (r, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${escapeHTML(r.employeeNo)}</td>
          <td>${escapeHTML(r.name)}</td>
          <td>${escapeHTML(r.branch)}</td>
          <td>${escapeHTML(r.job)}</td>
          <td>${escapeHTML(r.courseType)}</td>
          <td>${escapeHTML(r.issueDate)}</td>
          <td>${escapeHTML(r.expiryDate || "—")}</td>
          <td>${r.status.days === null ? "—" : r.status.days}</td>
          <td style="color:${styleColor(r.status.key)};font-weight:700">${
          r.status.label
        }</td>
        </tr>`
      )
      .join("");

    w.document.write(`
      <html>
        <head>
          <title>Training Certificates Report</title>
          <meta charset="utf-8" />
          <style>
            body { font-family: Tahoma, Arial, sans-serif; padding: 16px; }
            h1 { font-size: 18px; margin: 0 0 6px; }
            .meta { font-size: 12px; color: #555; margin-bottom: 12px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
            thead { background: #111827; color: #fff; }
            tr:nth-child(even) td { background: #f8fafc; }
          </style>
        </head>
        <body>
          <h1>Training Certificates (BFS / EFST / PIC / HACCP)</h1>
          <div class="meta">
            Records: ${rows.length} &nbsp;|&nbsp;
            Status: ${escapeHTML(
              {
                all: "All active",
                expired: "Expired",
                expiring_soon: "≤ 30 days",
                expiring: "≤ 90 days",
                valid: "Valid",
                no_expiry: "No expiry",
                left_company: "Left company",
              }[statusFilter] || statusFilter
            )} &nbsp;|&nbsp;
            Branch: ${escapeHTML(adv.branches.join(", ") || "All")} &nbsp;|&nbsp;
            Course: ${escapeHTML(adv.courses.join(", ") || "All")} &nbsp;|&nbsp;
            Generated: ${new Date().toLocaleString()}
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Employee No</th>
                <th>Name</th>
                <th>Branch</th>
                <th>Job</th>
                <th>Course</th>
                <th>Issue</th>
                <th>Expiry</th>
                <th>Days Left</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${trs}</tbody>
          </table>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    w.document.close();
  }

  // بدء تعديل سطر
  function startEdit(row) {
    if (!row._rid) {
      notify("⚠️ Missing record id. Cannot edit this row.");
      return;
    }
    const origPayload = row._record?.payload || row._record || {};

    const draft = {
      employeeNo: row.employeeNo || "",
      name: row.name || "",
      nationality: row.nationality || "",
      branch: row.branch || "",
      job: row.job || "",
      courseType: row.courseType || "",
      issueDate: row.issueDate || "",
      expiryDate: row.expiryDate || "",
      imageData: origPayload.imageUrl || origPayload.imageData || row.imageData || "",
      imageName: origPayload.imageName || "",
      imageType: origPayload.imageType || "",
      instituteImage: origPayload.instituteImageUrl || "",
      instituteImageName: origPayload.instituteImageName || "",
    };
    setEditDraft(draft);
    setEditOriginal(draft);
    setEditingRid(row._rid);
    setMsg("");
  }

  function cancelEdit() {
    setEditingRid(null);
    setEditDraft(null);
    setEditOriginal(null);
    setDragSlot("");
    setEmpSuggest({ field: "", idx: 0 });
  }

  // الحقول التي تغيّرت عن القيم الأصلية (لإبرازها + عدّاد التغييرات)
  const editChanged = useMemo(() => {
    if (!editDraft || !editOriginal) return new Set();
    return new Set(
      EDIT_TRACKED_KEYS.filter(
        (k) => String(editDraft[k] || "") !== String(editOriginal[k] || "")
      )
    );
  }, [editDraft, editOriginal]);

  const editDateError =
    editDraft?.issueDate &&
    editDraft?.expiryDate &&
    editDraft.expiryDate < editDraft.issueDate
      ? "Expiry date is before the issue date."
      : "";

  // إغلاق النافذة — يسأل فقط لو في تغييرات غير محفوظة
  function requestCloseEdit() {
    if (savingEdit) return;
    if (
      editChanged.size &&
      !window.confirm("Discard unsaved changes?\nتجاهل التعديلات غير المحفوظة؟")
    )
      return;
    cancelEdit();
  }

  function resetEdit() {
    if (editOriginal) setEditDraft(editOriginal);
  }

  // Esc = إغلاق، Ctrl/Cmd + S = حفظ
  useEffect(() => {
    if (!editingRid) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !previewImage) {
        e.preventDefault();
        if (empSuggest.field) setEmpSuggest({ field: "", idx: 0 });
        else requestCloseEdit();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (editChanged.size && !editDateError && !editUploading && !savingEdit) saveEdit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // اختيار موظف من الدليل: الرقم + الاسم + الفرع + الوظيفة معاً
  function pickEmployee(d) {
    setEditDraft((prev) => ({
      ...(prev || {}),
      employeeNo: d.empNo,
      name: d.name,
      branch: d.branch || prev?.branch || "",
      job: d.job || prev?.job || "",
    }));
    setEmpSuggest({ field: "", idx: 0 });
  }

  function updateEditField(key, value) {
    setEditDraft((prev) => {
      const next = { ...(prev || {}), [key]: value };
      // رقم وظيفي مطابق تماماً لموظف في الدليل → يعبّي الاسم والفرع والوظيفة
      if (key === "employeeNo") {
        const d = DIRECTORY_BY_NO.get(normalizeEmpNo(value));
        if (d) {
          next.name = d.name;
          next.branch = d.branch || next.branch;
          next.job = d.job || next.job;
        }
      }
      // BFS / PIC / EFST: الانتهاء يُحسب تلقائياً مثل صفحة الإدخال
      if (key === "courseType" || key === "issueDate") {
        const years = COURSE_DURATION_YEARS[next.courseType];
        if (years && /^\d{4}-\d{2}-\d{2}$/.test(next.issueDate || "")) {
          const [y, m, d] = next.issueDate.split("-").map(Number);
          next.expiryDate = new Date(Date.UTC(y + years, m - 1, d))
            .toISOString()
            .slice(0, 10);
        }
      }
      return next;
    });
  }

  // اختيار صورة جديدة أثناء التعديل (slot "institute" = صورة المعهد لـ EFST)
  function handleEditImageSelect(e, slot = "main") {
    const file = e.target.files?.[0];
    e.target.value = "";
    handleEditImageFile(file, slot);
  }

  // مشترك بين اختيار الملف والسحب والإفلات
  async function handleEditImageFile(file, slot) {
    if (!file) return;

    if (!/^image\//.test(file.type)) {
      notify("Please select an image file.");
      return;
    }

    setEditUploading(slot);
    try {
      const compressed = await uploadImage(file, TYPE);
      setEditDraft((prev) => ({
        ...(prev || {}),
        ...(slot === "institute"
          ? { instituteImage: compressed, instituteImageName: file.name }
          : { imageData: compressed, imageName: file.name, imageType: "image/jpeg" }),
      }));
    } catch (err) {
      console.error("edit image compress error:", err);
      notify("Image processing failed. Try another image.");
    } finally {
      setEditUploading("");
    }
  }

  // حذف الصورة في وضع التعديل
  // بدون تأكيد: Reset يرجّع الصورة، ولا شيء يُحفظ قبل Save
  function handleRemoveEditImage(slot = "main") {
    setEditDraft((prev) => ({
      ...(prev || {}),
      ...(slot === "institute"
        ? { instituteImage: "", instituteImageName: "" }
        : { imageData: "", imageName: "", imageType: "" }),
    }));
  }

  const isEfst = (t) => String(t || "").trim().toUpperCase() === "EFST";

  const thumbCaptionStyle = {
    fontSize: 10,
    fontWeight: 700,
    color: "#475569",
    lineHeight: 1.1,
  };

  // صورة مصغّرة في الجدول؛ مع caption (EFST) تظهر خانة فارغة منقّطة إذا الصورة ناقصة
  function renderViewThumb(src, caption) {
    if (!src && !caption) {
      return <span style={{ fontSize: 11, color: "#9ca3af" }}>No image</span>;
    }
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 3,
        }}
      >
        {src ? (
          <button
            type="button"
            title={caption || "Certificate"}
            onClick={() => setPreviewImage(src)}
            style={{
              border: "none",
              background: "transparent",
              padding: 0,
              cursor: "pointer",
            }}
          >
            <img
              src={src}
              alt={caption || "Certificate"}
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                objectFit: "cover",
                border: "1px solid #d1d5db",
                boxShadow: "0 2px 6px rgba(15,23,42,0.25)",
              }}
            />
          </button>
        ) : (
          <span
            title={`${caption} certificate missing`}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              border: "1px dashed #f59e0b",
              background: "#fffbeb",
              color: "#b45309",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
              fontWeight: 800,
            }}
          >
            !
          </span>
        )}
        {caption && <span style={thumbCaptionStyle}>{caption}</span>}
      </div>
    );
  }

  // بطاقة صورة داخل نافذة التعديل — رفع / استبدال / حذف + سحب وإفلات
  function renderEditImageSlot(slot, caption, required) {
    const srcKey = slot === "institute" ? "instituteImage" : "imageData";
    const nameKey = slot === "institute" ? "instituteImageName" : "imageName";
    const src = editDraft?.[srcKey] || "";
    const fileName = editDraft?.[nameKey] || "";
    const uploading = editUploading === slot;
    const missing = required && !src;
    const changed = editChanged.has(srcKey);
    const dragging = dragSlot === slot;

    const onDrop = (e) => {
      e.preventDefault();
      setDragSlot("");
      handleEditImageFile(e.dataTransfer.files?.[0], slot);
    };

    return (
      <div
        key={slot}
        onDragOver={(e) => {
          e.preventDefault();
          if (dragSlot !== slot) setDragSlot(slot);
        }}
        onDragLeave={() => setDragSlot("")}
        onDrop={onDrop}
        style={{
          flex: "1 1 220px",
          minWidth: 0,
          border: `${dragging ? 2 : 1}px ${dragging ? "dashed" : "solid"} ${
            dragging ? "#0284c7" : missing ? "#fcd34d" : changed ? "#fbbf24" : "#e2e8f0"
          }`,
          borderRadius: 14,
          background: dragging ? "#e0f2fe" : missing ? "#fffbeb" : "#f8fafc",
          padding: 12,
          display: "flex",
          flexDirection: "column",
          gap: 10,
          transition: "background .15s, border-color .15s",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 800, color: "#0f172a" }}>
            {caption}
            {changed && <span style={changedDotStyle} title="Changed" />}
          </span>
          {required && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                padding: "2px 8px",
                borderRadius: 999,
                color: src ? "#166534" : "#b45309",
                background: src ? "#dcfce7" : "#fef3c7",
              }}
            >
              {src ? "Attached" : "Required"}
            </span>
          )}
        </div>

        <div
          style={{
            position: "relative",
            height: 150,
            borderRadius: 10,
            border: src ? "1px solid #e2e8f0" : "1px dashed #cbd5e1",
            background: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          {uploading ? (
            <div style={{ textAlign: "center", color: "#0369a1" }}>
              <div style={spinnerStyle} />
              <div style={{ fontSize: 12, fontWeight: 700, marginTop: 8 }}>
                Uploading…
              </div>
            </div>
          ) : src ? (
            <button
              type="button"
              title="Open full size"
              onClick={() => setPreviewImage(src)}
              style={{
                border: "none",
                padding: 0,
                background: "transparent",
                cursor: "zoom-in",
                width: "100%",
                height: "100%",
              }}
            >
              <img
                src={src}
                alt={caption}
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            </button>
          ) : (
            <div style={{ textAlign: "center", color: "#94a3b8", padding: 8 }}>
              <div style={{ fontSize: 22 }}>⬆</div>
              <div style={{ fontSize: 12, fontWeight: 700 }}>
                {dragging ? "Drop the image here" : "Drag an image here"}
              </div>
              <div style={{ fontSize: 11 }}>or use Upload below</div>
            </div>
          )}
        </div>

        {fileName && src && (
          <div
            title={fileName}
            style={{
              fontSize: 11,
              color: "#64748b",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            📎 {fileName}
          </div>
        )}

        <div style={{ display: "flex", gap: 6 }}>
          <label
            style={{
              ...editBtnStyle,
              flex: 1,
              justifyContent: "center",
              border: "1px solid #7dd3fc",
              background: "#f0f9ff",
              color: "#0369a1",
              opacity: uploading ? 0.6 : 1,
              pointerEvents: uploading ? "none" : "auto",
            }}
          >
            {src ? "Replace" : "Upload"}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleEditImageSelect(e, slot)}
              style={{ display: "none" }}
            />
          </label>
          {src && !uploading && (
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              title="Open in a new tab"
              style={{
                ...editBtnStyle,
                textDecoration: "none",
                border: "1px solid #cbd5e1",
                background: "#fff",
                color: "#334155",
              }}
            >
              ↗
            </a>
          )}
          {src && !uploading && (
            <button
              type="button"
              onClick={() => handleRemoveEditImage(slot)}
              style={{
                ...editBtnStyle,
                border: "1px solid #fecaca",
                background: "#fef2f2",
                color: "#b91c1c",
              }}
            >
              Remove
            </button>
          )}
        </div>
      </div>
    );
  }

  // حفظ التعديل (PUT مع fallback POST + حذف القديم عند POST)
  async function saveEdit() {
    if (!editingRid || !editDraft) return;

    const rid = editingRid;
    const rec = raw.find((r) => getId(r) === rid);
    const origPayload = rec?.payload || rec || {};

    let payload = {
      ...origPayload,
      employeeNo: editDraft.employeeNo,
      name: editDraft.name,
      nationality: editDraft.nationality,
      branch: canonicalBranch(editDraft.branch),
      job: editDraft.job,
      courseType: editDraft.courseType,
      issueDate: editDraft.issueDate,
      expiryDate: editDraft.expiryDate || undefined,
      savedAt: new Date().toISOString(),
      // editDraft.imageData now carries a Cloudinary URL, so it is written to
      // imageUrl; imageData is blanked so no record keeps an embedded file.
      imageUrl: editDraft.imageData || undefined,
      imageData: "",
      imageName: editDraft.imageData
        ? editDraft.imageName || origPayload.imageName || "certificate.jpg"
        : undefined,
      imageType: editDraft.imageData
        ? editDraft.imageType || "image/jpeg"
        : undefined,
      instituteImageUrl:
        editDraft.courseType === "EFST"
          ? editDraft.instituteImage || undefined
          : undefined,
      instituteImageName:
        editDraft.courseType === "EFST" && editDraft.instituteImage
          ? editDraft.instituteImageName || "institute.jpg"
          : undefined,
    };

    // سجل التغييرات: نحفظ كل حقل تغيّر (من → إلى) مع المستخدم والوقت
    const changes = diffPayload(origPayload, payload);
    if (changes.length) {
      payload = withEvent(payload, {
        type: "edit",
        course: payload.courseType,
        changes,
      });
    }

    try {
      setSavingEdit(true);
      setMsg("");

      let ok = false;
      let status = 0;
      let data = null;
      let didUsePut = false;

      if (rid) {
        // محاولة تعديل السجل الحالي
        const putRes = await jsonFetch(
          `${API_BASE}/api/reports/${encodeURIComponent(rid)}`,
          {
            method: "PUT",
            body: JSON.stringify({ type: TYPE, payload }),
          }
        );
        didUsePut = true;
        ok = putRes.ok;
        status = putRes.status;
        data = putRes.data;
      }

      if (!ok) {
        // Fallback: POST سجل جديد (لو الـ PUT غير مدعوم أو فشل)
        const postRes = await jsonFetch(`${API_BASE}/api/reports`, {
          method: "POST",
          body: JSON.stringify({
            reporter: "MOHAMAD ABDULLAH",
            type: TYPE,
            payload,
          }),
        });
        ok = postRes.ok;
        status = postRes.status;
        data = postRes.data;

        // لو الـ POST نجح ولدينا rid قديم -> نحذفه
        if (ok && rid) {
          try {
            await fetch(
              `${API_BASE}/api/reports/${encodeURIComponent(rid)}`,
              { method: "DELETE" }
            );
          } catch (e) {
            console.warn("Delete old record after POST failed:", e);
          }
        }
      }

      if (!ok) {
        const serverMsg =
          data?.message ||
          (status >= 500
            ? "Server error. Please try again later."
            : "Failed to save changes. Please check and try again.");
        setMsg(`Failed to save changes (HTTP ${status}). ${serverMsg}`);
        return;
      }

      await reload();
      setMsg(
        didUsePut
          ? "✅ Certificate updated successfully."
          : "✅ Certificate updated successfully (new record, old one removed)."
      );
      cancelEdit();
    } catch (err) {
      console.error("saveEdit error:", err);
      setMsg(
        "Network error while saving changes. Please check your connection and try again."
      );
    } finally {
      setSavingEdit(false);
    }
  }

  // ترك الشركة / الإرجاع: ينطبق على كل شهادات الموظف (كان سابقاً على شهادة واحدة فقط
  // فيصير نفس الموظف "ترك" بسجل و"نشط" بسجل آخر)
  async function toggleLeftCompany(row) {
    if (!row?._rid) {
      notify("⚠️ Missing record id. Cannot update this row.");
      return;
    }
    const newVal = !row.leftCompany;
    const list = (rowsByEmployee.get(employeeKeyOf(row)) || []).filter(
      (r) => r._rid && r.leftCompany !== newVal
    );
    const n = list.length || 1;
    const action = newVal ? "Mark employee as Left Company" : "Restore employee as active";
    const note = newVal
      ? `${row.name || "This employee"} — ${n} certificate(s) will be hidden from the main view and expiry alerts. Records stay in the database.`
      : `${row.name || "This employee"} — ${n} certificate(s) return to the active list.`;
    if (!window.confirm(`${action}?\n\n${note}`)) return;

    const targets = list.length ? list : [row];
    let failed = 0;
    setMsg("");
    try {
      for (const r of targets) {
        const rec = raw.find((x) => getId(x) === r._rid);
        const orig = rec?.payload || rec || {};
        const payload = withEvent(
          { ...orig, leftCompany: newVal, savedAt: new Date().toISOString() },
          { type: newVal ? "left" : "restored", course: orig.courseType || "" }
        );
        const res = await writePayload(r._rid, payload);
        if (!res.ok) failed += 1;
      }
      await reload();
      if (failed) {
        setMsg(`❌ ${failed} of ${targets.length} certificate(s) could not be updated. Try again.`);
      } else {
        setMsg(
          newVal
            ? `✅ ${row.name || "Employee"} marked as Left Company (${targets.length} certificate(s)).`
            : `✅ ${row.name || "Employee"} restored as active (${targets.length} certificate(s)).`
        );
      }
    } catch (err) {
      console.error("toggleLeftCompany error:", err);
      setMsg("❌ Network error while updating. Please try again.");
    }
  }

  // حذف شهادة
  async function handleDeleteCert(row) {
    const rid = row._rid;
    if (!rid) {
      notify("⚠️ Missing record id. Cannot delete this row.");
      return;
    }
    if (
      !window.confirm(
        "Are you sure you want to delete this certificate?\nهل تريد حذف هذه الشهادة؟"
      )
    )
      return;

    try {
      setDeletingRid(rid);
      setMsg("");
      const res = await fetch(
        `${API_BASE}/api/reports/${encodeURIComponent(rid)}`,
        { method: "DELETE" }
      );

      // 404 نعتبرها كأن السجل غير موجود أصلاً
      if (!res.ok && res.status !== 404) {
        throw new Error(`HTTP ${res.status}`);
      }

      // الحذف يُسجَّل على باقي شهادات نفس الموظف (السجل المحذوف راح مع تاريخه)
      const siblings = (rowsByEmployee.get(employeeKeyOf(row)) || []).filter(
        (r) => r._rid && r._rid !== rid
      );
      for (const s of siblings) {
        const rec = raw.find((x) => getId(x) === s._rid);
        const orig = rec?.payload || rec || {};
        try {
          await writePayload(
            s._rid,
            withEvent(orig, {
              type: "deleted",
              course: row.courseType || "",
              reason: `Issued ${row.issueDate || "—"} · expiry ${row.expiryDate || "—"}`,
            })
          );
        } catch (e) {
          console.warn("Logging the deletion failed:", e);
        }
      }

      await reload();
      setMsg("✅ Certificate deleted successfully.");
    } catch (err) {
      console.error("Delete certificate error:", err);
      setMsg("❌ Delete failed. Please try again.");
    } finally {
      setDeletingRid(null);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        padding: "1.5rem 1rem",
        background: "linear-gradient(180deg,#eaf3ff 0%,#f5f9ff 45%,#f8fafc 100%)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        direction: "ltr",
        boxSizing: "border-box",
        fontFamily: "Inter, Tahoma, Arial, sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "100%",
          background: "#ffffff",
          borderRadius: 22,
          padding: 0,
          boxShadow: "0 10px 30px rgba(30,64,175,0.08)",
          border: "1px solid #dbe4f0",
        }}
      >
        <div
          style={{
            background: "#ffffff",
            borderRadius: 22,
            padding: "1.5rem 1.5rem 1.25rem",
          }}
        >
          {/* Header */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              alignItems: "flex-start",
              marginBottom: 18,
            }}
          >
            <div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "2px 10px",
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: 0.6,
                  background:
                    "linear-gradient(135deg, rgba(59,130,246,0.08), rgba(8,47,73,0.08))",
                  color: "#1d4ed8",
                  border: "1px solid rgba(59,130,246,0.6)",
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "999px",
                    background:
                      "radial-gradient(circle, #3b82f6 0%, #1d4ed8 60%, #1e3a8a 100%)",
                  }}
                />
                Training Certificates Register
              </div>
              <h2
                style={{
                  margin: "8px 0 4px",
                  color: "#0f172a",
                  fontWeight: 800,
                  fontSize: 22,
                  letterSpacing: 0.2,
                }}
              >
                📋 All BFS / PIC / EFST / HACCP Certificates
              </h2>
              <div
                style={{
                  fontSize: 13,
                  color: "#4b5563",
                }}
              >
                View, edit, or delete training certificates saved from the BFS /
                PIC / EFST entry screen, per employee.
              </div>
            </div>

            <div
              style={{
                textAlign: "right",
                fontSize: 11,
                color: "#6b7280",
              }}
            >
              <div style={{ fontWeight: 600, color: "#111827" }}>
                Records:{" "}
                <span style={{ color: "#1d4ed8" }}>{rows.length}</span>
              </div>
              <button
                type="button"
                onClick={() => navigate("/training-certificates")}
                style={{
                  marginTop: 6,
                  padding: "6px 12px",
                  borderRadius: 999,
                  border: "1px solid #bfdbfe",
                  background: "#eff6ff",
                  color: "#1d4ed8",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                ↩ Back to Entry
              </button>
            </div>
          </div>

          {/* Stat cards */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(140px, 1fr))",
              gap: 10,
              marginBottom: 12,
            }}
          >
            <StatCard
              label="Total"
              value={stats.total}
              color="#1d4ed8"
              icon="📋"
              active={statusFilter === "all"}
              onClick={() => setStatusFilter("all")}
            />
            <StatCard
              label="Expired"
              value={stats.expired}
              color="#b91c1c"
              icon="⛔"
              active={statusFilter === "expired"}
              onClick={() => setStatusFilter("expired")}
            />
            <StatCard
              label="Expiring ≤ 30d"
              value={stats.expiring_soon}
              color="#c2410c"
              icon="⚠️"
              active={statusFilter === "expiring_soon"}
              onClick={() => setStatusFilter("expiring_soon")}
            />
            <StatCard
              label="Expiring ≤ 90d"
              value={stats.expiring}
              color="#a16207"
              icon="⏳"
              active={statusFilter === "expiring"}
              onClick={() => setStatusFilter("expiring")}
            />
            <StatCard
              label="Valid"
              value={stats.valid}
              color="#15803d"
              icon="✅"
              active={statusFilter === "valid"}
              onClick={() => setStatusFilter("valid")}
            />
            <StatCard
              label="No Expiry"
              value={stats.no_expiry}
              color="#6b7280"
              icon="∞"
              active={statusFilter === "no_expiry"}
              onClick={() => setStatusFilter("no_expiry")}
            />
            <StatCard
              label="Left Company"
              value={stats.left_company}
              color="#7c2d12"
              icon="🚪"
              active={statusFilter === "left_company"}
              onClick={() => setStatusFilter("left_company")}
            />
          </div>

          {/* Filter row 2: dropdowns + sort + actions */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <MultiSelect
              icon="🏢"
              label="Branch"
              options={branchList}
              value={adv.branches}
              onChange={(v) => setAdvPart({ branches: v })}
              counts={optionCounts.branch}
            />
            <MultiSelect
              icon="🎓"
              label="Course"
              options={courseList}
              value={adv.courses}
              onChange={(v) => setAdvPart({ courses: v })}
              counts={optionCounts.course}
              minWidth={160}
            />
            <MultiSelect
              icon="🌍"
              label="Nationality"
              options={nationalityList}
              value={adv.nationalities}
              onChange={(v) => setAdvPart({ nationalities: v })}
              counts={optionCounts.nat}
            />
            <MultiSelect
              icon="💼"
              label="Job"
              options={jobList}
              value={adv.jobs}
              onChange={(v) => setAdvPart({ jobs: v })}
              counts={optionCounts.job}
            />

            <button
              type="button"
              onClick={() => setShowMoreFilters((v) => !v)}
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                border: showMoreFilters
                  ? "1.5px solid #2563eb"
                  : "1px solid rgba(148,163,184,0.9)",
                background: showMoreFilters
                  ? "linear-gradient(135deg,#eff6ff,#dbeafe)"
                  : "linear-gradient(135deg,#ffffff,#f1f5f9)",
                color: "#0f172a",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              ⚙ More filters {showMoreFilters ? "▴" : "▾"}
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={selectStyle}
              title="Sort By"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  ↕ {o.label}
                </option>
              ))}
            </select>

            <label
              style={{
                display: "inline-flex",
                gap: 6,
                alignItems: "center",
                fontSize: 12,
                fontWeight: 700,
                color: "#374151",
                padding: "4px 10px",
                borderRadius: 999,
                background: groupByBranch
                  ? "linear-gradient(135deg,#dbeafe,#bfdbfe)"
                  : "transparent",
                border: "1px solid rgba(148,163,184,0.7)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={groupByBranch}
                onChange={(e) => setGroupByBranch(e.target.checked)}
                style={{ margin: 0 }}
              />
              Branch breakdown
            </label>

            <button
              type="button"
              onClick={() => setShowChecks((v) => !v)}
              title="Duplicates, missing data, directory mismatches"
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                border: showChecks || issueFilter ? "1.5px solid #d97706" : "1px solid #fcd34d",
                background: showChecks || issueFilter ? "#fef3c7" : "#fffbeb",
                color: "#92400e",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              🩺 Data checks
              {issueCounts.__any ? ` · ${issueCounts.__any}` : ""}
            </button>

            <button
              type="button"
              onClick={clearAllFilters}
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                border: "1px solid rgba(107,114,128,0.7)",
                background: "linear-gradient(135deg,#f3f4f6,#e5e7eb)",
                color: "#111827",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              ✕ Clear Filters
            </button>

            <div style={{ flex: 1 }} />

            <button
              type="button"
              onClick={() => setHistoryKey("__all__")}
              title="Every edit, transfer and status change"
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                border: "1px solid #c7d2fe",
                background: "#eef2ff",
                color: "#4338ca",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              🕘 Change log
            </button>

            <button
              type="button"
              onClick={() => setPdfOpen(true)}
              disabled={!rows.length && !selected.size}
              title="Export the certificate images as one PDF (ticked rows, or everything shown)"
              style={{
                padding: "7px 14px",
                borderRadius: 999,
                border: "none",
                background: "linear-gradient(135deg,#f43f5e,#be123c)",
                color: "#fff",
                fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 4px 10px rgba(244,63,94,0.35)",
              }}
            >
              📑 Certificates PDF{selected.size ? ` (${selected.size} ticked)` : ""}
            </button>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              disabled={!allRows.length}
              title="Choose records, columns, grouping and layout"
              style={{
                padding: "7px 14px",
                borderRadius: 999,
                border: "none",
                background: "linear-gradient(135deg,#10b981,#047857)",
                color: "#fff",
                fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 4px 10px rgba(16,185,129,0.35)",
              }}
            >
              📊 Export Excel…
            </button>

            <button
              type="button"
              onClick={exportCSV}
              title="Quick CSV of the rows shown below"
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                border: "1px solid #10b981",
                background: "#fff",
                color: "#047857",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              ⬇ CSV
            </button>

            <button
              type="button"
              onClick={printList}
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                border: "none",
                background: "linear-gradient(135deg,#6366f1,#4338ca)",
                color: "#fff",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: "0 4px 10px rgba(99,102,241,0.35)",
              }}
            >
              🖨 Print
            </button>
          </div>

          {/* More filters: date ranges, days left, image */}
          {showMoreFilters && (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: 12,
                padding: 12,
                marginBottom: 10,
                borderRadius: 14,
                border: "1px solid rgba(148,163,184,0.6)",
                background: "linear-gradient(135deg,#ffffff,#f1f5f9)",
              }}
            >
              <div>
                <div style={moreLbl}>Expiry date</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 6 }}>
                  {EXPIRY_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setAdvPart(p.range())}
                      style={presetChip}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div style={rangeGrid}>
                  <input type="date" value={adv.expiryFrom} onChange={(e) => setAdvPart({ expiryFrom: e.target.value })} style={rangeInput} />
                  <span>→</span>
                  <input type="date" value={adv.expiryTo} onChange={(e) => setAdvPart({ expiryTo: e.target.value })} style={rangeInput} />
                </div>
              </div>
              <div>
                <div style={moreLbl}>Issue date</div>
                <div style={rangeGrid}>
                  <input type="date" value={adv.issueFrom} onChange={(e) => setAdvPart({ issueFrom: e.target.value })} style={rangeInput} />
                  <span>→</span>
                  <input type="date" value={adv.issueTo} onChange={(e) => setAdvPart({ issueTo: e.target.value })} style={rangeInput} />
                </div>
                <div style={{ ...moreLbl, marginTop: 10 }}>Days left</div>
                <div style={rangeGrid}>
                  <input type="number" placeholder="min" value={adv.daysMin} onChange={(e) => setAdvPart({ daysMin: e.target.value })} style={rangeInput} />
                  <span>→</span>
                  <input type="number" placeholder="max" value={adv.daysMax} onChange={(e) => setAdvPart({ daysMax: e.target.value })} style={rangeInput} />
                </div>
              </div>
              <div>
                <div style={moreLbl}>Certificate image</div>
                <div style={{ display: "flex", gap: 6 }}>
                  {[
                    ["any", "Any"],
                    ["with", "Attached"],
                    ["without", "Missing"],
                  ].map(([v, t]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAdvPart({ image: v })}
                      style={{
                        flex: 1,
                        padding: "6px 10px",
                        borderRadius: 9,
                        border: adv.image === v ? "1.5px solid #2563eb" : "1px solid #cbd5e1",
                        background: adv.image === v ? "#dbeafe" : "#fff",
                        color: "#0f172a",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Active filter chips */}
          {advChips.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10, alignItems: "center" }}>
              <span style={{ fontWeight: 700, color: "#374151" }}>ACTIVE:</span>
              {advChips.map((c) => (
                <span
                  key={c.id}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "3px 4px 3px 10px",
                    borderRadius: 999,
                    background: "#dbeafe",
                    color: "#1e3a8a",
                    fontWeight: 700,
                  }}
                >
                  {c.text}
                  <button
                    type="button"
                    onClick={() => setAdv((p) => clearFilterPart(p, c.id))}
                    title="Remove this filter"
                    style={{
                      border: "none",
                      background: "#1d4ed8",
                      color: "#fff",
                      borderRadius: 999,
                      width: 20,
                      height: 20,
                      cursor: "pointer",
                      padding: 0,
                      lineHeight: "20px",
                    }}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Data checks: click an issue to list only those rows */}
          {(showChecks || issueFilter) && (
            <div
              style={{
                marginBottom: 10,
                padding: 12,
                borderRadius: 14,
                border: "1px solid #fde68a",
                background: "#fffbeb",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <b style={{ color: "#92400e" }}>🩺 Data checks</b>
                <span style={{ color: "#a16207" }}>
                  {issueCounts.__any
                    ? `${issueCounts.__any} row(s) need attention in the current view — click a check to list them.`
                    : "No problems found in the current view."}
                </span>
                <span style={{ flex: 1 }} />
                {issueFilter && (
                  <button type="button" onClick={() => setIssueFilter("")} style={linkBtnStyle}>
                    Show all rows
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowChecks(false);
                    setIssueFilter("");
                  }}
                  style={linkBtnStyle}
                >
                  Close
                </button>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {Object.entries(ISSUE_DEFS).map(([k, d]) => {
                  const n = issueCounts[k] || 0;
                  const on = issueFilter === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={!n && !on}
                      onClick={() => setIssueFilter(on ? "" : k)}
                      title={d.label}
                      style={{
                        padding: "5px 11px",
                        borderRadius: 999,
                        border: on ? "1.5px solid #b45309" : "1px solid #fcd34d",
                        background: on ? "#f59e0b" : n ? "#fff" : "#fefce8",
                        color: on ? "#fff" : n ? "#92400e" : "#cbd5e1",
                        fontWeight: 700,
                        cursor: n || on ? "pointer" : "default",
                      }}
                    >
                      {d.short} <b>{n}</b>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <HistoryDrawer
            open={!!historyKey}
            mode={historyKey === "__all__" ? "all" : "employee"}
            rows={historyRows}
            onClose={() => setHistoryKey(null)}
            onTransfer={(emp) => setTransferKey(employeeKeyOf(emp))}
            onOpenEmployee={(emp) => emp && setHistoryKey(employeeKeyOf(emp))}
          />
          <RenewModal
            open={!!renewRow}
            row={renewRow}
            onClose={() => setRenewRid(null)}
            onConfirm={doRenew}
            upload={(file) => uploadImage(file, TYPE)}
          />
          <TransferModal
            open={!!transferKey}
            employee={transferEmployee}
            rows={transferRows}
            allBranches={allBranchNames}
            onClose={() => setTransferKey(null)}
            onConfirm={doTransfer}
          />

          <CertPdfExportModal
            open={pdfOpen}
            onClose={() => setPdfOpen(false)}
            selectedRows={selectedRows}
            shownRows={rows}
            onClearSelection={() => setSelected(new Set())}
            describe={describeTrainingForPdf}
            title="Training Certificates"
            filePrefix="Training_certificates"
          />
          <CertExportModal
            open={exportOpen}
            onClose={() => setExportOpen(false)}
            allRows={allRows}
            initialFilters={pageFilters}
            lists={{
              branches: branchList,
              courses: courseList,
              nationalities: nationalityList,
              jobs: jobList,
            }}
          />

          {/* Search + status */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <input
              type="text"
              placeholder="🔎 Search by employee, name, branch, job, course, nationality..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                flex: 1,
                minWidth: 220,
                padding: "8px 10px",
                borderRadius: 999,
                border: "1px solid rgba(148,163,184,0.9)",
                background:
                  "linear-gradient(135deg,#f9fafb,#f1f5f9,#e5e7eb)",
                fontSize: 13,
                outline: "none",
              }}
            />
            <div
              style={{
                fontSize: 12,
                color: "#4b5563",
                fontWeight: 600,
              }}
            >
              Showing <b style={{ color: "#1d4ed8" }}>{rows.length}</b> of{" "}
              {statusFilter === "left_company" ? stats.left_company : stats.total}
              {statusFilter === "left_company" ? " who left" : " active"}
            </div>
            {loading && (
              <div
                style={{
                  fontSize: 12,
                  color: "#4b5563",
                  fontWeight: 600,
                }}
              >
                ⏳ Loading certificates…
              </div>
            )}
            {!loading && msg && (
              <div
                style={{
                  fontSize: 12,
                  color: msg.startsWith("✅") ? "#15803d" : "#b91c1c",
                  fontWeight: 600,
                }}
              >
                {msg}
              </div>
            )}
          </div>

          {/* Group by Branch summary (when active) */}
          {groupByBranch && (
            <div
              style={{
                marginBottom: 10,
                padding: 8,
                borderRadius: 12,
                border: "1px solid rgba(148,163,184,0.6)",
                background:
                  "linear-gradient(135deg,#f8fafc,#eef2ff,#e0e7ff)",
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#374151",
                  width: "100%",
                }}
              >
                BRANCH BREAKDOWN ({branchStats.length} branches)
              </div>
              {branchStats.map((b) => (
                <button
                  key={b.branch}
                  type="button"
                  onClick={() =>
                    setAdvPart({
                      branches: adv.branches.includes(b.branch)
                        ? adv.branches.filter((x) => x !== b.branch)
                        : [...adv.branches, b.branch],
                    })
                  }
                  style={{
                    padding: "6px 10px",
                    borderRadius: 10,
                    border:
                      adv.branches.includes(b.branch)
                        ? "2px solid #1d4ed8"
                        : "1px solid rgba(148,163,184,0.7)",
                    background:
                      adv.branches.includes(b.branch)
                        ? "linear-gradient(135deg,#dbeafe,#bfdbfe)"
                        : "#ffffff",
                    cursor: "pointer",
                    fontSize: 11,
                    textAlign: "left",
                    minWidth: 180,
                  }}
                >
                  <div
                    style={{
                      fontWeight: 700,
                      color: "#0f172a",
                      marginBottom: 2,
                    }}
                  >
                    {b.branch}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      gap: 6,
                      flexWrap: "wrap",
                      fontSize: 10,
                    }}
                  >
                    <span style={{ color: "#1d4ed8", fontWeight: 700 }}>
                      Total: {b.total}
                    </span>
                    {b.expired > 0 && (
                      <span style={{ color: "#b91c1c", fontWeight: 700 }}>
                        ⛔ {b.expired}
                      </span>
                    )}
                    {b.expiring_soon > 0 && (
                      <span style={{ color: "#c2410c", fontWeight: 700 }}>
                        ⚠ {b.expiring_soon}
                      </span>
                    )}
                    {b.expiring > 0 && (
                      <span style={{ color: "#a16207", fontWeight: 700 }}>
                        ⏳ {b.expiring}
                      </span>
                    )}
                    {b.valid > 0 && (
                      <span style={{ color: "#15803d", fontWeight: 700 }}>
                        ✓ {b.valid}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Table */}
          <div
            style={{
              borderRadius: 16,
              border: "1px solid #dbe4f0",
              overflow: "hidden",
              background: "#ffffff",
              boxShadow: "0 2px 10px rgba(15,23,42,0.05)",
            }}
          >
            <div style={{ maxHeight: "68vh", overflow: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, width: 30 }}>
                      <input
                        type="checkbox"
                        checked={allShownSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = selectedShown > 0 && !allShownSelected;
                        }}
                        onChange={toggleSelectAllShown}
                        title="Select every certificate shown (for the PDF export)"
                        aria-label="Select all shown"
                      />
                    </th>
                    <th style={thStyle}>#</th>
                    {[
                      ["name", "Employee"],
                      ["branch", "Branch"],
                      ["job", "Job Title"],
                      ["course", "Course"],
                      ["issue", "Issue Date"],
                      ["expiry", "Expiry Date"],
                      ["expiry", "Days Left", "days"],
                      ["status", "Status"],
                      ["saved", "Last Updated"],
                    ].map(([key, label, id]) => {
                      const [sk, sd] = String(sortBy).split("_");
                      const active = sk === key && (!id || id === "days");
                      return (
                        <th
                          key={id || key}
                          style={{ ...thStyle, cursor: "pointer", userSelect: "none" }}
                          onClick={() =>
                            setSortBy(
                              active && sd === "asc" ? `${key}_desc` : `${key}_asc`
                            )
                          }
                          title={`Sort by ${label}`}
                        >
                          {label}
                          <span style={{ marginLeft: 4, color: active ? "#1d4ed8" : "#94a3b8" }}>
                            {active ? (sd === "asc" ? "▲" : "▼") : "↕"}
                          </span>
                        </th>
                      );
                    })}
                    <th style={thStyle}>Image</th>
                    <th style={{ ...thStyle, textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && !loading && (
                    <tr>
                      <td colSpan={13} style={{ padding: 28, textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                        No certificates match these filters.{" "}
                        <button type="button" onClick={clearAllFilters} style={linkBtnStyle}>
                          Clear filters
                        </button>
                      </td>
                    </tr>
                  )}

                  {rows.map((r, idx) => {
                    const accent =
                      r.status.key === "expired"
                        ? "#dc2626"
                        : r.status.key === "expiring_soon"
                        ? "#ea580c"
                        : r.status.key === "expiring"
                        ? "#ca8a04"
                        : "transparent";
                    const issues = rowIssues.get(r._rid || r.idx) || [];
                    const empKey = employeeKeyOf(r);
                    const histCount = new Set(
                      (rowsByEmployee.get(empKey) || []).flatMap((x) => x.history.map((e) => e.id))
                    ).size;
                    const needsRenew = ["expired", "expiring_soon", "expiring"].includes(r.status.key);

                    let primary = null;
                    if (r._rid) {
                      if (r.leftCompany) {
                        primary = { label: "↩ Restore", onClick: () => toggleLeftCompany(r), tone: "green" };
                      } else if (needsRenew) {
                        primary = { label: "↻ Renew", onClick: () => setRenewRid(r._rid), tone: "orange" };
                      } else {
                        primary = { label: "✎ Edit", onClick: () => startEdit(r), tone: "blue" };
                      }
                    }

                    return (
                      <tr
                        key={r._rid || r.idx}
                        style={{
                          backgroundColor: r.leftCompany ? "#fafafa" : idx % 2 ? "#f8fafc" : "#ffffff",
                          boxShadow: `inset 4px 0 0 ${accent}`,
                          opacity: r.leftCompany ? 0.85 : 1,
                        }}
                      >
                        <td style={tdStyle}>
                          {r._rid && (
                            <input
                              type="checkbox"
                              checked={selected.has(r._rid)}
                              onChange={() => toggleSelect(r._rid)}
                              aria-label={`Select ${r.name || r.employeeNo} ${r.courseType || ""}`}
                            />
                          )}
                        </td>
                        <td style={{ ...tdStyle, color: "#94a3b8" }}>{idx + 1}</td>

                        {/* Employee: name (opens history) + number · nationality */}
                        <td style={{ ...tdStyle, whiteSpace: "normal", minWidth: 200 }}>
                          <button
                            type="button"
                            onClick={() => setHistoryKey(empKey)}
                            title="Open employee history"
                            style={{
                              border: 0,
                              background: "transparent",
                              padding: 0,
                              textAlign: "left",
                              fontWeight: 700,
                              color: "#0f172a",
                              cursor: "pointer",
                            }}
                          >
                            {r.name || "—"}
                          </button>
                          <div style={{ color: "#64748b", marginTop: 2, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                            <span>#{r.employeeNo || "—"}</span>
                            <span>·</span>
                            <span style={{ color: r.nationality ? "#64748b" : "#d97706" }}>
                              {r.nationality || "no nationality"}
                            </span>
                            {issues.length > 0 && (
                              <span
                                title={issues.map((k) => ISSUE_DEFS[k].label).join("\n")}
                                style={{
                                  padding: "0 6px",
                                  borderRadius: 999,
                                  background: "#fef3c7",
                                  color: "#92400e",
                                  fontWeight: 800,
                                  cursor: "help",
                                }}
                              >
                                ⚠ {issues.length}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Branch */}
                        <td style={{ ...tdStyle, whiteSpace: "normal", minWidth: 150 }}>
                          <div>{r.branch || "—"}</div>
                          {r.leftCompany && (
                            <span
                              style={{
                                display: "inline-block",
                                marginTop: 3,
                                fontWeight: 800,
                                color: "#9f1239",
                                background: "#ffe4e6",
                                border: "1px solid #fecdd3",
                                padding: "0 7px",
                                borderRadius: 999,
                              }}
                            >
                              Left company
                            </span>
                          )}
                        </td>

                        <td style={{ ...tdStyle, whiteSpace: "normal", minWidth: 120 }}>{r.job || "—"}</td>

                        <td style={tdStyle}>
                          <span
                            title={r.courseType}
                            style={{
                              display: "inline-block",
                              padding: "1px 8px",
                              borderRadius: 6,
                              background: "#eef2ff",
                              color: "#3730a3",
                              fontWeight: 800,
                            }}
                          >
                            {r.courseType || "—"}
                          </span>
                          {r.renewals.length > 0 && (
                            <span title={`Renewed ${r.renewals.length} time(s)`} style={{ marginLeft: 6, color: "#c2410c", fontWeight: 800 }}>
                              ↻{r.renewals.length}
                            </span>
                          )}
                        </td>

                        <td style={tdStyle}>{fmtDMY(r.issueDate)}</td>
                        <td style={tdStyle}>{r.expiryDate ? fmtDMY(r.expiryDate) : "—"}</td>

                        <td style={{ ...tdStyle, textAlign: "center", fontWeight: 800 }}>
                          {r.status.days === null ? (
                            <span style={{ color: "#94a3b8" }}>—</span>
                          ) : (
                            <span
                              style={{
                                color:
                                  r.status.days < 0
                                    ? "#b91c1c"
                                    : r.status.key === "expiring_soon"
                                    ? "#c2410c"
                                    : r.status.key === "expiring"
                                    ? "#a16207"
                                    : "#15803d",
                              }}
                              title={
                                r.status.days < 0
                                  ? `Expired ${Math.abs(r.status.days)} day(s) ago`
                                  : `${r.status.days} day(s) remaining`
                              }
                            >
                              {r.status.days}
                            </span>
                          )}
                        </td>

                        <td style={tdStyle}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "2px 9px",
                              borderRadius: 999,
                              fontWeight: 800,
                              color: STATUS_TONE[r.status.key].fg,
                              background: STATUS_TONE[r.status.key].bg,
                              border: `1px solid ${STATUS_TONE[r.status.key].bd}`,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {r.status.label}
                          </span>
                        </td>

                        <td style={{ ...tdStyle, color: "#64748b" }}>
                          {r.savedAt ? fmtDMY(r.savedAt) : "—"}
                        </td>

                        <td style={tdStyle}>
                          {isEfst(r.courseType) ? (
                            <div style={{ display: "flex", gap: 6 }}>
                              {renderViewThumb(r.instituteImage, "Institute")}
                              {renderViewThumb(r.imageData, "Municipality")}
                            </div>
                          ) : (
                            renderViewThumb(r.imageData, "")
                          )}
                        </td>

                        {/* Actions: one contextual button + menu */}
                        <td style={{ ...tdStyle, textAlign: "right" }}>
                          {!r._rid ? (
                            <span style={{ color: "#9ca3af" }}>—</span>
                          ) : (
                            <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                              <button
                                type="button"
                                onClick={primary.onClick}
                                style={{
                                  minWidth: 84,
                                  height: 28,
                                  padding: "0 12px",
                                  borderRadius: 8,
                                  fontWeight: 800,
                                  cursor: "pointer",
                                  ...(primary.tone === "orange"
                                    ? { border: 0, background: "linear-gradient(135deg,#fb923c,#ea580c)", color: "#fff" }
                                    : primary.tone === "green"
                                    ? { border: "1px solid #86efac", background: "#f0fdf4", color: "#15803d" }
                                    : { border: "1px solid #bfdbfe", background: "#eff6ff", color: "#1d4ed8" }),
                                }}
                              >
                                {primary.label}
                              </button>
                              <RowMenu
                                items={[
                                  { key: "edit", icon: "✎", label: "Edit certificate", onClick: () => startEdit(r), hidden: primary.tone === "blue" },
                                  {
                                    key: "renew",
                                    icon: "↻",
                                    label: "Renew certificate",
                                    color: "#ea580c",
                                    badge: r.renewals.length || null,
                                    onClick: () => setRenewRid(r._rid),
                                    hidden: r.leftCompany || primary.tone === "orange",
                                  },
                                  { key: "hist", icon: "🕘", label: "Employee history", badge: histCount || null, onClick: () => setHistoryKey(empKey) },
                                  { key: "transfer", icon: "⇄", label: "Transfer employee", color: "#2563eb", onClick: () => setTransferKey(empKey), hidden: r.leftCompany },
                                  { divider: true },
                                  {
                                    key: "left",
                                    icon: "⎋",
                                    label: "Mark employee as left",
                                    onClick: () => toggleLeftCompany(r),
                                    hidden: r.leftCompany,
                                  },
                                  {
                                    key: "del",
                                    icon: "🗑",
                                    label: deletingRid === r._rid ? "Deleting…" : "Delete certificate",
                                    danger: true,
                                    deleteAction: true,
                                    disabled: deletingRid === r._rid,
                                    onClick: () => handleDeleteCert(r),
                                  },
                                ]}
                              />
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Certificate Dialog */}
      {editingRid && editDraft && (() => {
        const st = getCertStatus(editDraft.expiryDate);
        const years = COURSE_DURATION_YEARS[String(editDraft.courseType || "").toUpperCase()];
        const initials =
          String(editDraft.name || "?")
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0])
            .join("")
            .toUpperCase() || "?";
        // نسبة المدة المنقضية من الإصدار حتى الانتهاء (للشريط الزمني)
        const issueD = parseDateOnly(editDraft.issueDate);
        const expD = parseDateOnly(editDraft.expiryDate);
        let elapsedPct = null;
        if (issueD && expD && expD > issueD) {
          elapsedPct = Math.min(
            100,
            Math.max(0, ((Date.now() - issueD) / (expD - issueD)) * 100)
          );
        }
        const otherCerts = allRows.filter(
          (x) =>
            x._rid !== editingRid &&
            String(x.employeeNo || "").trim() &&
            String(x.employeeNo).trim() === String(editOriginal?.employeeNo || "").trim()
        );
        const canSave =
          editChanged.size > 0 && !editDateError && !editUploading && !savingEdit;
        const saveError = msg && !String(msg).startsWith("✅") ? msg : "";

        const field = (k, label, input) => (
          <label key={k} style={editLabelStyle}>
            <span>
              {label}
              {editChanged.has(k) && <span style={changedDotStyle} title="Changed" />}
            </span>
            {input}
          </label>
        );
        const inputStyleFor = (k, extra) => ({
          ...editInputStyle,
          ...(editChanged.has(k)
            ? { borderColor: "#fbbf24", background: "#fffbeb" }
            : null),
          ...extra,
        });

        // الموظف المطابق للرقم الحالي في دليل الشركة
        const dirMatch = DIRECTORY_BY_NO.get(normalizeEmpNo(editDraft.employeeNo)) || null;
        const dirNameMismatch =
          !!dirMatch &&
          String(dirMatch.name).trim().toLowerCase() !==
            String(editDraft.name || "").trim().toLowerCase();

        // حقل بحث (رقم أو اسم) مع قائمة اقتراحات من الدليل
        const empLookupField = (k, label) => {
          const open = empSuggest.field === k;
          const matches = open ? searchCompany(editDraft[k], { limit: 8 }) : [];
          const activeIdx = Math.min(empSuggest.idx, Math.max(0, matches.length - 1));
          const onKeyDown = (e) => {
            if (!open || !matches.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const step = e.key === "ArrowDown" ? 1 : -1;
              setEmpSuggest({
                field: k,
                idx: (activeIdx + step + matches.length) % matches.length,
              });
            } else if (e.key === "Enter") {
              e.preventDefault();
              pickEmployee(matches[activeIdx]);
            }
          };
          return field(
            k,
            label,
            <div style={{ position: "relative" }}>
              <input
                type="text"
                value={editDraft[k] || ""}
                autoComplete="off"
                placeholder={k === "employeeNo" ? "Number or name…" : "Search by name…"}
                onChange={(e) => {
                  updateEditField(k, e.target.value);
                  setEmpSuggest({ field: k, idx: 0 });
                }}
                onFocus={() => setEmpSuggest({ field: k, idx: 0 })}
                onBlur={() =>
                  // تأخير بسيط حتى يصل النقر على الاقتراح قبل الإغلاق
                  setTimeout(
                    () => setEmpSuggest((s) => (s.field === k ? { field: "", idx: 0 } : s)),
                    150
                  )
                }
                onKeyDown={onKeyDown}
                style={inputStyleFor(k, { paddingLeft: 30 })}
              />
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: dirMatch ? "#15803d" : "#94a3b8",
                  fontSize: 13,
                  pointerEvents: "none",
                }}
              >
                {dirMatch ? "✓" : "⌕"}
              </span>
              {open && String(editDraft[k] || "").trim() && (
                <div
                  role="listbox"
                  style={{
                    position: "absolute",
                    top: "calc(100% + 4px)",
                    left: 0,
                    right: 0,
                    minWidth: 260,
                    zIndex: 5,
                    background: "#fff",
                    border: "1px solid #cbd5e1",
                    borderRadius: 12,
                    boxShadow: "0 14px 34px rgba(15,23,42,0.18)",
                    overflow: "hidden",
                    maxHeight: 280,
                    overflowY: "auto",
                  }}
                >
                  {matches.length === 0 ? (
                    <div style={{ padding: "10px 12px", fontSize: 12, color: "#94a3b8" }}>
                      No employee matches “{editDraft[k]}”.
                    </div>
                  ) : (
                    matches.map((d, i) => (
                      <button
                        key={d.empNo}
                        type="button"
                        role="option"
                        aria-selected={i === activeIdx}
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setEmpSuggest({ field: k, idx: i })}
                        onClick={() => pickEmployee(d)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          width: "100%",
                          padding: "8px 12px",
                          border: "none",
                          borderBottom: "1px solid #f1f5f9",
                          background: i === activeIdx ? "#f0f9ff" : "#fff",
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        <span
                          style={{
                            minWidth: 44,
                            padding: "2px 6px",
                            borderRadius: 6,
                            background: "#e0f2fe",
                            color: "#0369a1",
                            fontSize: 11,
                            fontWeight: 800,
                            textAlign: "center",
                          }}
                        >
                          {d.empNo}
                        </span>
                        <span style={{ minWidth: 0, flex: 1 }}>
                          <span
                            style={{
                              display: "block",
                              fontSize: 12,
                              fontWeight: 700,
                              color: "#0f172a",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {d.name}
                          </span>
                          <span
                            style={{
                              display: "block",
                              fontSize: 11,
                              color: "#64748b",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {[d.branch, d.job].filter(Boolean).join(" · ") || "—"}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        };

        return (
          <div
            onClick={requestCloseEdit}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.55)",
              backdropFilter: "blur(3px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
              zIndex: 9000,
            }}
          >
            <style>{"@keyframes tcSpin{to{transform:rotate(360deg)}}"}</style>
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Edit certificate"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "min(980px, 100%)",
                maxHeight: "94vh",
                display: "flex",
                flexDirection: "column",
                background: "#fff",
                borderRadius: 20,
                boxShadow: "0 30px 80px rgba(15,23,42,0.45)",
                overflow: "hidden",
                direction: "ltr",
              }}
            >
              {/* Header */}
              <div
                style={{
                  padding: "16px 20px",
                  borderBottom: "1px solid #e2e8f0",
                  background: "linear-gradient(135deg,#e0f2fe,#f8fafc 60%)",
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <div
                  style={{
                    width: 46,
                    height: 46,
                    flex: "0 0 46px",
                    borderRadius: 14,
                    background: "linear-gradient(135deg,#0ea5e9,#0369a1)",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 800,
                    fontSize: 16,
                    boxShadow: "0 6px 16px rgba(3,105,161,0.35)",
                  }}
                >
                  {initials}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 16,
                      fontWeight: 800,
                      color: "#0f172a",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {editDraft.name || "Unnamed employee"}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 6,
                      marginTop: 5,
                      alignItems: "center",
                    }}
                  >
                    <span style={headerChipStyle}>#{editDraft.employeeNo || "—"}</span>
                    {editDraft.branch && (
                      <span style={headerChipStyle}>{editDraft.branch}</span>
                    )}
                    {editDraft.courseType && (
                      <span
                        style={{
                          ...headerChipStyle,
                          background: "#0369a1",
                          color: "#fff",
                          borderColor: "#0369a1",
                        }}
                      >
                        {editDraft.courseType}
                      </span>
                    )}
                    <span
                      style={{
                        ...headerChipStyle,
                        background: st.bg,
                        color: "#fff",
                        border: "none",
                      }}
                    >
                      {st.label}
                      {st.days !== null &&
                        (st.days < 0
                          ? ` · ${Math.abs(st.days)}d ago`
                          : ` · ${st.days}d left`)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={requestCloseEdit}
                  disabled={savingEdit}
                  aria-label="Close"
                  title="Close (Esc)"
                  style={{
                    width: 34,
                    height: 34,
                    flex: "0 0 34px",
                    borderRadius: 999,
                    border: "1px solid #e2e8f0",
                    background: "#fff",
                    color: "#475569",
                    fontSize: 16,
                    cursor: "pointer",
                  }}
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  overflowY: "auto",
                  flex: 1,
                  minHeight: 0,
                }}
              >
                {/* Main column */}
                <div style={{ flex: "999 1 520px", minWidth: 0, padding: 20 }}>
                  <div style={editCardStyle}>
                    <div style={editSectionTitle}>👤 Employee</div>
                    <div style={editGrid}>
                      {empLookupField("employeeNo", "Employee No")}
                      {empLookupField("name", "Name")}
                      {[
                        ["nationality", "Nationality"],
                        ["branch", "Branch"],
                        ["job", "Job"],
                      ].map(([k, label]) =>
                        field(
                          k,
                          label,
                          <input
                            type="text"
                            value={editDraft[k] || ""}
                            onChange={(e) => updateEditField(k, e.target.value)}
                            onBlur={
                              k === "branch"
                                ? (e) => updateEditField(k, canonicalBranch(e.target.value))
                                : undefined
                            }
                            list={k === "branch" ? "tc-branch-list" : undefined}
                            style={inputStyleFor(k)}
                          />
                        )
                      )}
                      <datalist id="tc-branch-list">
                        {editBranchOpts.map((b) => (
                          <option key={b} value={b} />
                        ))}
                      </datalist>
                    </div>

                    {/* ربط الرقم الوظيفي بدليل الموظفين */}
                    <div style={{ marginTop: 10, fontSize: 11, fontWeight: 700 }}>
                      {!String(editDraft.employeeNo || "").trim() ? (
                        <span style={{ color: "#94a3b8" }}>
                          Type an employee number or a name to search the staff directory.
                        </span>
                      ) : dirMatch ? (
                        dirNameMismatch ? (
                          <span style={{ color: "#b45309" }}>
                            ⚠ #{dirMatch.empNo} is {dirMatch.name} in the staff directory.{" "}
                            <button
                              type="button"
                              onClick={() => pickEmployee(dirMatch)}
                              style={linkBtnStyle}
                            >
                              Use directory details
                            </button>
                          </span>
                        ) : (
                          <span style={{ color: "#15803d" }}>
                            ✓ Linked to the staff directory — {dirMatch.name}
                            {dirMatch.branch ? ` · ${dirMatch.branch}` : ""}
                          </span>
                        )
                      ) : (
                        <span style={{ color: "#b45309" }}>
                          ⚠ #{editDraft.employeeNo} is not in the staff directory.
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={editCardStyle}>
                    <div style={editSectionTitle}>🎓 Certificate</div>
                    <div style={editGrid}>
                      {field(
                        "courseType",
                        "Course Type",
                        <select
                          value={editDraft.courseType || ""}
                          onChange={(e) => updateEditField("courseType", e.target.value)}
                          style={inputStyleFor("courseType")}
                        >
                          {!COURSE_OPTIONS.some((o) => o.value === editDraft.courseType) &&
                            editDraft.courseType && (
                              <option value={editDraft.courseType}>
                                {editDraft.courseType}
                              </option>
                            )}
                          {COURSE_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      )}
                      {field(
                        "issueDate",
                        "Issue Date",
                        <input
                          type="date"
                          value={editDraft.issueDate || ""}
                          onChange={(e) => updateEditField("issueDate", e.target.value)}
                          style={inputStyleFor("issueDate")}
                        />
                      )}
                      {field(
                        "expiryDate",
                        "Expiry Date",
                        <input
                          type="date"
                          value={editDraft.expiryDate || ""}
                          onChange={(e) => updateEditField("expiryDate", e.target.value)}
                          style={inputStyleFor(
                            "expiryDate",
                            editDateError ? { borderColor: "#ef4444", background: "#fef2f2" } : null
                          )}
                        />
                      )}
                    </div>

                    {/* Validity timeline */}
                    <div style={{ marginTop: 14 }}>
                      {editDateError ? (
                        <div style={{ fontSize: 12, fontWeight: 700, color: "#b91c1c" }}>
                          ⚠ {editDateError}
                        </div>
                      ) : elapsedPct !== null ? (
                        <>
                          <div
                            style={{
                              position: "relative",
                              height: 8,
                              borderRadius: 999,
                              background: "#e2e8f0",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                width: `${elapsedPct}%`,
                                height: "100%",
                                borderRadius: 999,
                                background: st.bg,
                                transition: "width .3s",
                              }}
                            />
                          </div>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              fontSize: 11,
                              color: "#64748b",
                              marginTop: 6,
                              gap: 8,
                              flexWrap: "wrap",
                            }}
                          >
                            <span>Issued {editDraft.issueDate}</span>
                            <span style={{ fontWeight: 700, color: "#334155" }}>
                              {Math.round(elapsedPct)}% of validity used
                            </span>
                            <span>Expires {editDraft.expiryDate}</span>
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: 12, color: "#64748b" }}>
                          {editDraft.expiryDate
                            ? "Set an issue date to see the validity timeline."
                            : "No expiry date — this certificate does not expire."}
                        </div>
                      )}
                      {years && (
                        <div style={{ fontSize: 11, color: "#0369a1", marginTop: 6 }}>
                          ⓘ {String(editDraft.courseType).toUpperCase()} is valid for {years} years
                          — the expiry date is calculated from the issue date.
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ ...editCardStyle, marginBottom: 0 }}>
                    <div style={editSectionTitle}>
                      🖼 {isEfst(editDraft.courseType) ? "Certificate Images" : "Certificate Image"}
                    </div>
                    {isEfst(editDraft.courseType) && (
                      <div style={{ fontSize: 11, color: "#64748b", marginTop: -4, marginBottom: 10 }}>
                        EFST needs both: the Institute certificate and the Municipality certificate.
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                      {isEfst(editDraft.courseType) ? (
                        <>
                          {renderEditImageSlot("institute", "Institute Certificate", true)}
                          {renderEditImageSlot("main", "Municipality Certificate", true)}
                        </>
                      ) : (
                        renderEditImageSlot("main", "Certificate", false)
                      )}
                    </div>
                  </div>
                </div>

                {/* Side column: the employee's other certificates */}
                <div
                  style={{
                    flex: "1 1 250px",
                    minWidth: 0,
                    padding: 20,
                    background: "#f8fafc",
                    borderLeft: "1px solid #e2e8f0",
                  }}
                >
                  <div style={editSectionTitle}>
                    📋 Other certificates ({otherCerts.length})
                  </div>
                  {otherCerts.length === 0 ? (
                    <div style={{ fontSize: 12, color: "#94a3b8" }}>
                      No other certificates for this employee.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {otherCerts.map((x) => (
                        <div
                          key={x._rid || x.idx}
                          style={{
                            background: "#fff",
                            border: "1px solid #e2e8f0",
                            borderLeft: `4px solid ${
                              x.status.key === "expired"
                                ? "#b91c1c"
                                : x.status.key === "valid"
                                ? "#15803d"
                                : x.status.key === "no_expiry"
                                ? "#9ca3af"
                                : "#c2410c"
                            }`,
                            borderRadius: 10,
                            padding: "8px 10px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              gap: 6,
                              alignItems: "center",
                            }}
                          >
                            <span style={{ fontSize: 12, fontWeight: 800, color: "#0f172a" }}>
                              {x.courseType || "—"}
                            </span>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                color: "#fff",
                                background: x.status.bg,
                                padding: "1px 7px",
                                borderRadius: 999,
                                whiteSpace: "nowrap",
                              }}
                            >
                              {x.status.label}
                            </span>
                          </div>
                          <div style={{ fontSize: 11, color: "#64748b", marginTop: 3 }}>
                            {x.issueDate || "—"} → {x.expiryDate || "no expiry"}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      marginTop: 18,
                      fontSize: 11,
                      color: "#94a3b8",
                      lineHeight: 1.7,
                    }}
                  >
                    <div>
                      <kbd style={kbdStyle}>Ctrl</kbd> + <kbd style={kbdStyle}>S</kbd> save
                    </div>
                    <div>
                      <kbd style={kbdStyle}>Esc</kbd> close
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div
                style={{
                  padding: "12px 20px",
                  borderTop: "1px solid #e2e8f0",
                  background: "#fff",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: 1, minWidth: 160, fontSize: 12 }}>
                  {saveError ? (
                    <span style={{ color: "#b91c1c", fontWeight: 700 }}>⚠ {saveError}</span>
                  ) : editChanged.size ? (
                    <span style={{ color: "#b45309", fontWeight: 700 }}>
                      <span style={{ ...changedDotStyle, marginLeft: 0, marginRight: 6 }} />
                      {editChanged.size} unsaved change{editChanged.size > 1 ? "s" : ""}
                    </span>
                  ) : (
                    <span style={{ color: "#94a3b8" }}>No changes yet</span>
                  )}
                </div>
                {editChanged.size > 0 && (
                  <button
                    type="button"
                    onClick={resetEdit}
                    disabled={savingEdit}
                    title="Undo all changes"
                    style={{
                      ...editBtnStyle,
                      border: "1px solid transparent",
                      background: "transparent",
                      color: "#475569",
                    }}
                  >
                    ↺ Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={requestCloseEdit}
                  disabled={savingEdit}
                  style={{
                    ...editBtnStyle,
                    border: "1px solid #cbd5e1",
                    background: "#fff",
                    color: "#334155",
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveEdit}
                  disabled={!canSave}
                  title="Save (Ctrl + S)"
                  style={{
                    ...editBtnStyle,
                    border: `1px solid ${canSave ? "#0369a1" : "#94a3b8"}`,
                    background: canSave
                      ? "linear-gradient(135deg,#0ea5e9,#0369a1)"
                      : "#94a3b8",
                    color: "#fff",
                    cursor: canSave ? "pointer" : "default",
                    boxShadow: canSave ? "0 6px 16px rgba(3,105,161,0.3)" : "none",
                  }}
                >
                  {savingEdit ? (
                    <>
                      <span
                        style={{
                          ...spinnerStyle,
                          width: 12,
                          height: 12,
                          borderWidth: 2,
                          borderColor: "rgba(255,255,255,.4)",
                          borderTopColor: "#fff",
                          margin: 0,
                        }}
                      />
                      Saving…
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Image Preview Overlay */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15,23,42,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              maxWidth: "90%",
              maxHeight: "90%",
            }}
          >
            <img
              src={previewImage}
              alt="Certificate full"
              style={{
                maxWidth: "100%",
                maxHeight: "100%",
                borderRadius: 16,
                boxShadow: "0 20px 60px rgba(0,0,0,0.7)",
                border: "2px solid #e5e7eb",
              }}
            />
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              style={{
                position: "absolute",
                top: -10,
                right: -10,
                width: 32,
                height: 32,
                borderRadius: "999px",
                border: "none",
                background:
                  "linear-gradient(135deg,#111827,#1f2937,#111827)",
                color: "#f9fafb",
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const thStyle = {
  padding: "10px 10px",
  textAlign: "left",
  borderBottom: "1px solid #dbe4f0",
  position: "sticky",
  top: 0,
  zIndex: 2,
  fontWeight: 800,
  fontSize: 11,
  whiteSpace: "nowrap",
  background: "#f1f6fd",
  color: "#334155",
  textTransform: "uppercase",
  letterSpacing: 0.3,
};

// شارات الحالة (فاتحة، متناسقة مع Soft Sky)
const STATUS_TONE = {
  expired: { fg: "#b91c1c", bg: "#fee2e2", bd: "#fecaca" },
  expiring_soon: { fg: "#c2410c", bg: "#ffedd5", bd: "#fed7aa" },
  expiring: { fg: "#a16207", bg: "#fef9c3", bd: "#fde68a" },
  valid: { fg: "#15803d", bg: "#dcfce7", bd: "#bbf7d0" },
  no_expiry: { fg: "#475569", bg: "#f1f5f9", bd: "#e2e8f0" },
};

// فحوصات جودة البيانات (لوحة Data checks + علامة ⚠ على الصف)
const ISSUE_DEFS = {
  duplicate: { label: "Same course recorded twice for this employee", short: "Duplicate course" },
  leftMixed: { label: "Some certificates of this employee are marked left, others active", short: "Left / active mixed" },
  noNationality: { label: "Nationality is missing", short: "No nationality" },
  noImage: { label: "Certificate image is missing", short: "No image" },
  notInDirectory: { label: "Employee number is not in the staff directory", short: "Not in staff directory" },
  nameMismatch: { label: "Name differs from the staff directory", short: "Name ≠ directory" },
  branchSpelling: { label: "Branch saved with a non-standard spelling", short: "Branch spelling" },
};

// DD/MM/YYYY للعرض
function fmtDMY(v) {
  const s = String(v || "").slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s || "—";
}

const editBtnStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "7px 14px",
  borderRadius: 10,
  fontSize: 12,
  fontWeight: 700,
  cursor: "pointer",
};

const editInputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "8px 10px",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#fff",
  fontSize: 13,
  color: "#0f172a",
};

const editCardStyle = {
  border: "1px solid #e2e8f0",
  borderRadius: 14,
  padding: 16,
  marginBottom: 14,
  background: "#fff",
  boxShadow: "0 1px 2px rgba(15,23,42,0.04)",
};

const headerChipStyle = {
  display: "inline-flex",
  alignItems: "center",
  padding: "2px 9px",
  borderRadius: 999,
  border: "1px solid #cbd5e1",
  background: "#fff",
  color: "#334155",
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
};

// نقطة "تم التعديل" بجانب الحقل
const changedDotStyle = {
  display: "inline-block",
  width: 7,
  height: 7,
  borderRadius: 999,
  background: "#f59e0b",
  marginLeft: 6,
  verticalAlign: "middle",
};

// الحركة معرّفة في <style> داخل نافذة التعديل (tcSpin)
const spinnerStyle = {
  display: "inline-block",
  width: 22,
  height: 22,
  margin: "0 auto",
  borderRadius: 999,
  border: "3px solid #bae6fd",
  borderTopColor: "#0369a1",
  animation: "tcSpin .8s linear infinite",
};

const linkBtnStyle = {
  border: "none",
  padding: 0,
  background: "transparent",
  color: "#0369a1",
  fontWeight: 800,
  textDecoration: "underline",
  cursor: "pointer",
};

const kbdStyle = {
  display: "inline-block",
  padding: "0 5px",
  borderRadius: 5,
  border: "1px solid #cbd5e1",
  borderBottomWidth: 2,
  background: "#fff",
  color: "#475569",
  fontFamily: "inherit",
  fontSize: 10,
  fontWeight: 700,
};

const editSectionTitle = {
  fontSize: 12,
  fontWeight: 800,
  color: "#0369a1",
  marginBottom: 10,
};

const editGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
  gap: 12,
};

const editLabelStyle = {
  display: "flex",
  flexDirection: "column",
  gap: 5,
  fontSize: 11,
  fontWeight: 700,
  color: "#475569",
  textTransform: "uppercase",
  letterSpacing: 0.3,
};

const tdStyle = {
  padding: "6px 8px",
  borderBottom: "1px solid rgba(209,213,219,0.8)",
  color: "#111827",
  verticalAlign: "top",
  whiteSpace: "nowrap",
};

const selectStyle = {
  padding: "6px 12px",
  borderRadius: 999,
  border: "1px solid rgba(148,163,184,0.9)",
  background: "linear-gradient(135deg,#ffffff,#f1f5f9)",
  fontSize: 12,
  fontWeight: 600,
  color: "#0f172a",
  cursor: "pointer",
  outline: "none",
  minWidth: 200,
  maxWidth: 360,
  textOverflow: "ellipsis",
};

const moreLbl = {
  fontWeight: 800,
  color: "#475569",
  textTransform: "uppercase",
  letterSpacing: 0.3,
  marginBottom: 6,
};
const rangeGrid = {
  display: "grid",
  gridTemplateColumns: "1fr auto 1fr",
  gap: 6,
  alignItems: "center",
};
const rangeInput = {
  width: "100%",
  boxSizing: "border-box",
  padding: "6px 8px",
  borderRadius: 9,
  border: "1px solid #cbd5e1",
  background: "#fff",
  color: "#0f172a",
  outline: "none",
};
const presetChip = {
  padding: "3px 9px",
  borderRadius: 999,
  border: "1px solid #bfdbfe",
  background: "#eff6ff",
  color: "#1d4ed8",
  fontWeight: 700,
  cursor: "pointer",
};

function StatCard({ label, value, color, icon, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        textAlign: "left",
        padding: "10px 12px",
        borderRadius: 14,
        border: active
          ? `2px solid ${color}`
          : "1px solid rgba(148,163,184,0.6)",
        background: active
          ? `linear-gradient(135deg, ${color}15, ${color}30)`
          : "linear-gradient(135deg,#ffffff,#f8fafc)",
        cursor: "pointer",
        boxShadow: active
          ? `0 6px 18px ${color}55`
          : "0 2px 6px rgba(15,23,42,0.08)",
        transition: "all 0.15s ease",
      }}
    >
      <div
        style={{
          fontSize: 11,
          color: "#6b7280",
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: 0.4,
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <span>{icon}</span>
        <span>{label}</span>
      </div>
      <div
        style={{
          fontSize: 24,
          fontWeight: 800,
          color,
          marginTop: 2,
        }}
      >
        {value}
      </div>
    </button>
  );
}
