// src/pages/settings/EmployeesRegisterTab.jsx
// ───────────────────────────────────────────────────────────────────────────
// 👥 Employees register — number · name · job title · place of work, editable.
//
// This is the company register every screen reads (OHC, training, butcher
// log, workforce, "Checked By" supervisor check …). It used to be a hardcoded
// object in pages/ohc/OHCUpload.jsx; the edited copy now lives on the server
// (utils/companyEmployees.js). Nothing is saved until "Save changes".
//
// Tabs: Employees (filter · sort · inline edit · bulk move) · Issues (data
// problems with one-click fixes) · Branches (rename / merge a place-of-work
// label for everyone at once) · Change log.
// ───────────────────────────────────────────────────────────────────────────
import React, { useEffect, useMemo, useState } from "react";
import {
  diffEmployees,
  getEmployees,
  getEmployeesMeta,
  loadCompanyEmployees,
  normalizeEmployee,
  saveCompanyEmployees,
  sortEmployees,
  useEmployeesVersion,
} from "../../utils/companyEmployees";
import { INSPECTION_BRANCHES } from "../inspection/inspectionBranches";
import { branchMatcher } from "../monitor/branches/_shared/branchSupervisor";
import { useSettingsLang } from "./_shared/settingsI18n";
import { Button, ConfirmModal, PageHeader, StatusMessage, ui } from "./_shared/SettingsUIKit";

/* ═════════════════════════════════════════════ tokens */
const C = {
  accent: "#0f766e", accentSoft: "#ecfdf5", ink: "#0f172a", muted: "#64748b",
  line: "rgba(15,23,42,0.10)", raised: "#f8fafc", sky: "#eff6ff", skyLine: "#bfdbfe",
  high: "#b91c1c", highSoft: "#fef2f2", mid: "#b45309", midSoft: "#fffbeb", low: "#475569", lowSoft: "#f1f5f9",
};
const SEV = {
  high: { fg: C.high, bg: C.highSoft, en: "Error", ar: "خطأ" },
  mid: { fg: C.mid, bg: C.midSoft, en: "Warning", ar: "تنبيه" },
  low: { fg: C.low, bg: C.lowSoft, en: "Check", ar: "مراجعة" },
};
const input = {
  height: 34, padding: "0 10px", borderRadius: 8, border: `1px solid ${C.line}`,
  background: "#fff", color: C.ink, fontWeight: 600, boxSizing: "border-box", minWidth: 0,
};
const th = { textAlign: "start", padding: "10px 10px", fontWeight: 900, color: C.muted, whiteSpace: "nowrap", cursor: "pointer", userSelect: "none", borderBottom: `1px solid ${C.line}`, background: C.raised };
const td = { padding: "8px 10px", borderBottom: `1px solid ${C.line}`, verticalAlign: "middle" };
const chip = (fg, bg) => ({ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 9px", borderRadius: 999, fontWeight: 800, color: fg, background: bg, whiteSpace: "nowrap" });

const norm = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const keyNo = (v) => String(v ?? "").trim().replace(/^0+(?=\d)/, "");
const currentUserName = () => {
  try {
    const u = JSON.parse(localStorage.getItem("currentUser") || "{}");
    return u.displayName || u.username || "";
  } catch { return ""; }
};

/* ═════════════════════════════════════════════ branch label vs app branch code
   The register's labels come from the HR export ("AL AIN BUTCHERY (POS 14)").
   The app's own branch list (inspectionBranches) says which POS number each
   named site really is. A label whose NAME points to one site while its
   NUMBER points to another is reported, because every POS check reads the
   number. */
const posOf = (label) => {
  const m = String(label || "").toUpperCase().match(/POS\s*0*(\d+)/);
  return m ? `POS ${m[1]}` : "";
};
/* Only SITE names count ("AL AIN BUTCHERY", "MOTOR CITY") — a bare city
   ("ABU DHABI", "AL AIN") is shared by many sites and proves nothing. */
const SITE_WORD = /BUTCHERY|MARKET|COOP|MALL|SAFEER|MOTOR CITY|STORE/i;
const NAMED_ALIASES = INSPECTION_BRANCHES.flatMap((b) =>
  (b.aliases || [])
    .filter((a) => /^[A-Z ]+$/i.test(a) && SITE_WORD.test(a))
    .map((a) => ({ code: b.code, alias: a.toUpperCase() }))
).sort((x, y) => y.alias.length - x.alias.length);
export function labelConflict(label) {
  const pos = posOf(label);
  if (!pos) return null;
  const up = String(label).toUpperCase().replace(/[-–]/g, " ").replace(/\s+/g, " ");
  const hit = NAMED_ALIASES.find((a) => up.includes(a.alias)); // longest site name wins
  if (!hit || hit.code === pos) return null;
  return { pos, named: hit.code };
}
const appBranch = (code) => INSPECTION_BRANCHES.find((b) => b.code === code);

/* ═════════════════════════════════════════════ workforce (read-only cross-check) */
async function fetchWorkforcePeople() {
  try {
    const { fetchWorkforce } = await import("../workforce/workforceConfig");
    const wf = await fetchWorkforce();
    return (wf?.people || []).filter((p) => p && p.empNo);
  } catch { return []; }
}

/* ═════════════════════════════════════════════ issues engine */
function findIssues(rows, wfPeople) {
  const out = [];
  const add = (sev, code, empNo, en, ar, fix) => out.push({ id: `${code}:${empNo}:${out.length}`, sev, code, empNo, en, ar, fix });

  const byKey = new Map();
  const byName = new Map();
  const labelCount = new Map();
  rows.forEach((e) => {
    const k = keyNo(e.empNo);
    byKey.set(k, [...(byKey.get(k) || []), e]);
    if (e.name) byName.set(e.name.toUpperCase(), [...(byName.get(e.name.toUpperCase()) || []), e]);
    if (e.branch) labelCount.set(e.branch, (labelCount.get(e.branch) || 0) + 1);
  });

  // label → the most used register label that matches a given app code
  const labelForCode = (code) => {
    const isOwn = branchMatcher(code);
    let best = "", n = 0;
    labelCount.forEach((cnt, label) => {
      if (isOwn(label) && !labelConflict(label) && cnt > n) { best = label; n = cnt; }
    });
    return best;
  };

  rows.forEach((e) => {
    if (!e.name) add("high", "no_name", e.empNo, "Name is missing", "الاسم فاضي");
    if (!e.branch) add("high", "no_branch", e.empNo, "Place of work is missing", "مكان العمل فاضي");
    if (!e.job) add("mid", "no_job", e.empNo, "Job title is missing", "المسمّى الوظيفي فاضي");
    if (e.name && (/[a-z]/.test(e.name) || /[0-9]/.test(e.name))) {
      add("low", "name_format", e.empNo,
        /[0-9]/.test(e.name) ? "Name contains digits" : "Name is not in capitals like the rest",
        /[0-9]/.test(e.name) ? "الاسم فيه أرقام" : "الاسم مش بأحرف كبيرة متل الباقي",
        /[0-9]/.test(e.name) ? null : { en: "Make capitals", ar: "حوّل لأحرف كبيرة", patch: { name: e.name.toUpperCase() } });
    }
    if ((byKey.get(keyNo(e.empNo)) || []).length > 1) {
      add("high", "dup_no", e.empNo, "Same employee number appears twice", "نفس الرقم الوظيفي مكرّر");
    }
    if (e.name && (byName.get(e.name.toUpperCase()) || []).length > 1) {
      const others = byName.get(e.name.toUpperCase()).filter((x) => x.empNo !== e.empNo).map((x) => x.empNo).join(", ");
      add("mid", "dup_name", e.empNo, `Same name as employee no. ${others}`, `نفس اسم الموظف رقم ${others}`);
    }
    const conflict = e.branch ? labelConflict(e.branch) : null;
    if (conflict) {
      const b = appBranch(conflict.named);
      add("high", "label_conflict", e.empNo,
        `"${e.branch}" — the name is ${b?.labelEn || conflict.named} but the number says ${conflict.pos}. Branch checks read the number.`,
        `«${e.branch}» — الاسم بيدلّ على ${b?.labelAr || conflict.named} بس الرقم ${conflict.pos}. فحص الفرع بيقرأ الرقم.`,
        { en: "Fix in Branches tab", ar: "صلّحها من تبويب الفروع", tab: "branches" });
    } else if (e.branch && labelCount.get(e.branch) === 1) {
      add("low", "rare_label", e.empNo, `Only employee at "${e.branch}" — check the spelling`, `الموظف الوحيد بـ«${e.branch}» — تأكّد من الكتابة`);
    }
  });

  // Workforce (butcher transfers) vs register
  const regByKey = new Map(rows.map((e) => [keyNo(e.empNo), e]));
  wfPeople.forEach((p) => {
    const e = regByKey.get(keyNo(p.empNo));
    const site = String(p.site || (p.sites || [])[0] || "").trim();
    const active = !p.status || p.status === "active";
    if (!e) {
      add("mid", "not_in_register", p.empNo,
        `In Workforce (${site || "no site"}) but not in this register`,
        `موجود بالقوى العاملة (${site || "بلا ملحمة"}) بس مش بهالسجل`,
        { en: "Add to register", ar: "أضفه للسجل", addRow: { empNo: p.empNo, name: norm(p.name || p.nameEn || ""), job: "", branch: site ? labelForCode(site) : "" } });
      return;
    }
    if (site && e.branch && !branchMatcher(site)(e.branch)) {
      const target = labelForCode(site);
      add("high", "wf_mismatch", e.empNo,
        `Workforce has this person at ${site}, the register says "${e.branch}"`,
        `القوى العاملة حاطّته بـ${site}، والسجل بيقول «${e.branch}»`,
        target ? { en: `Move to ${target}`, ar: `انقله لـ ${target}`, patch: { branch: target } } : null);
    }
    if (active && e.active === false) {
      add("mid", "left_but_active", e.empNo, "Marked as left here, still active in Workforce", "معلّم «مغادر» هون، وشغّال بالقوى العاملة");
    }
  });

  const rank = { high: 0, mid: 1, low: 2 };
  return out.sort((a, b) => rank[a.sev] - rank[b.sev] || Number(a.empNo) - Number(b.empNo));
}

/* ═════════════════════════════════════════════ component */
export default function EmployeesRegisterTab() {
  const { t, dir, isAr } = useSettingsLang();
  const version = useEmployeesVersion();

  const [saved, setSaved] = useState(() => getEmployees());
  const [rows, setRows] = useState(() => getEmployees());
  const [wfPeople, setWfPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [tab, setTab] = useState("list");

  // filters
  const [q, setQ] = useState("");
  const [fBranch, setFBranch] = useState("");
  const [fJob, setFJob] = useState("");
  const [fStatus, setFStatus] = useState("active");
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [sort, setSort] = useState({ key: "empNo", dir: 1 });

  // editing
  const [editNo, setEditNo] = useState(null);
  const [draft, setDraft] = useState(null);
  const [adding, setAdding] = useState(null);
  const [picked, setPicked] = useState(() => new Set());
  const [bulkBranch, setBulkBranch] = useState("");
  const [bulkJob, setBulkJob] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [issueSev, setIssueSev] = useState("");

  useEffect(() => {
    let alive = true;
    Promise.all([loadCompanyEmployees({ force: true }), fetchWorkforcePeople()]).then(([, wf]) => {
      if (!alive) return;
      setWfPeople(wf);
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  // a save (here or in another tab) refreshes the saved copy; keep unsaved edits only if none exist
  useEffect(() => {
    const fresh = getEmployees();
    setSaved(fresh);
    setRows((cur) => (cur === saved ? fresh : cur));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const meta = getEmployeesMeta();

  /* ── derived ── */
  const dirty = useMemo(() => {
    if (rows === saved) return 0;
    const a = new Map(saved.map((e) => [e.empNo, JSON.stringify(e)]));
    const b = new Map(rows.map((e) => [e.empNo, JSON.stringify(e)]));
    let n = 0;
    b.forEach((v, k) => { if (a.get(k) !== v) n += 1; });
    a.forEach((_, k) => { if (!b.has(k)) n += 1; });
    return n;
  }, [rows, saved]);

  const branches = useMemo(() => {
    const m = new Map();
    rows.forEach((e) => { if (e.branch) m.set(e.branch, (m.get(e.branch) || 0) + 1); });
    return [...m.entries()].map(([label, count]) => ({ label, count, conflict: labelConflict(label) }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [rows]);
  const jobs = useMemo(() => {
    const m = new Map();
    rows.forEach((e) => { if (e.job) m.set(e.job, (m.get(e.job) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [rows]);

  const issues = useMemo(() => findIssues(rows, wfPeople), [rows, wfPeople]);
  const issuesByNo = useMemo(() => {
    const m = new Map();
    issues.forEach((i) => m.set(i.empNo, [...(m.get(i.empNo) || []), i]));
    return m;
  }, [issues]);

  const visible = useMemo(() => {
    const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = rows.filter((e) => {
      if (fStatus === "active" && e.active === false) return false;
      if (fStatus === "left" && e.active !== false) return false;
      if (fBranch && e.branch !== fBranch) return false;
      if (fJob && e.job !== fJob) return false;
      if (onlyIssues && !issuesByNo.has(e.empNo)) return false;
      if (terms.length) {
        const hay = `${e.empNo} ${e.name} ${e.job} ${e.branch} ${e.note} ${e.phone || ""}`.toLowerCase();
        if (!terms.every((x) => hay.includes(x))) return false;
      }
      return true;
    });
    const k = sort.key;
    return list.sort((a, b) => {
      if (k === "empNo") return (Number(a.empNo) - Number(b.empNo) || a.empNo.localeCompare(b.empNo)) * sort.dir;
      if (k === "issues") return ((issuesByNo.get(a.empNo)?.length || 0) - (issuesByNo.get(b.empNo)?.length || 0)) * sort.dir;
      if (k === "active") return ((a.active === false) - (b.active === false)) * sort.dir;
      return String(a[k] || "").localeCompare(String(b[k] || "")) * sort.dir;
    });
  }, [rows, q, fBranch, fJob, fStatus, onlyIssues, sort, issuesByNo]);

  // edits made since the last Save — shown in the change log straight away
  const pending = useMemo(() => (rows === saved ? [] : diffEmployees(saved, rows, currentUserName())), [rows, saved]);

  const counts = useMemo(() => ({
    total: rows.length,
    active: rows.filter((e) => e.active !== false).length,
    high: issues.filter((i) => i.sev === "high").length,
  }), [rows, issues]);

  /* ── mutations (local until Save) ── */
  const patchRow = (empNo, patch) => setRows((cur) => cur.map((e) => (e.empNo === empNo ? normalizeEmployee({ ...e, ...patch }) : e)));
  const patchMany = (nos, patch) => setRows((cur) => cur.map((e) => (nos.has(e.empNo) ? normalizeEmployee({ ...e, ...patch }) : e)));

  const startEdit = (e) => { setEditNo(e.empNo); setDraft({ ...e }); };
  const commitEdit = () => {
    const d = normalizeEmployee(draft);
    if (!d?.name) { setMsg({ kind: "err", text: t({ en: "Name is required.", ar: "الاسم مطلوب." }) }); return; }
    patchRow(editNo, d);
    setEditNo(null); setDraft(null);
  };

  const commitAdd = () => {
    const d = normalizeEmployee(adding);
    if (!d?.empNo || !d.name) { setMsg({ kind: "err", text: t({ en: "Employee number and name are required.", ar: "الرقم الوظيفي والاسم مطلوبين." }) }); return; }
    if (rows.some((e) => keyNo(e.empNo) === keyNo(d.empNo))) {
      setMsg({ kind: "err", text: t({ en: `Number ${d.empNo} already exists.`, ar: `الرقم ${d.empNo} موجود من قبل.` }) }); return;
    }
    setRows((cur) => sortEmployees([...cur, d]));
    setAdding(null);
    setMsg({ kind: "info", text: t({ en: `Added ${d.name} — press Save to keep it.`, ar: `انضاف ${d.name} — اضغط حفظ لتثبيته.` }) });
  };

  const renameLabel = (from, to) => {
    const target = norm(to);
    if (!target || target === from) return;
    setRows((cur) => cur.map((e) => (e.branch === from ? { ...e, branch: target } : e)));
    if (fBranch === from) setFBranch(target);
  };

  const applyFix = (issue) => {
    const f = issue.fix;
    if (!f) return;
    if (f.tab) { setTab(f.tab); return; }
    if (f.patch) patchRow(issue.empNo, f.patch);
    if (f.addRow) { setTab("list"); setAdding({ active: true, note: "", ...f.addRow }); }
  };

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const { changes } = await saveCompanyEmployees(rows, currentUserName());
      const fresh = getEmployees();
      setSaved(fresh); setRows(fresh); setPicked(new Set());
      setMsg({ kind: "ok", text: t({ en: `✅ Saved — ${changes} change(s). Every report now reads the new data.`, ar: `✅ انحفظ — ${changes} تعديل. كل التقارير صارت تقرأ البيانات الجديدة.` }) });
    } catch (e) {
      setMsg({ kind: "err", text: `❌ ${e.message || "Save failed"}` });
    } finally { setBusy(false); }
  };

  const exportExcel = async () => {
    const XLSX = await import("xlsx");
    const data = visible.map((e) => ({
      "Employee No": e.empNo, Name: e.name, "Job Title": e.job, "Place of Work": e.branch,
      Status: e.active === false ? "Left" : "Active", Note: e.note,
      Issues: (issuesByNo.get(e.empNo) || []).map((i) => i.en).join(" | "),
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    ws["!cols"] = [{ wch: 12 }, { wch: 42 }, { wch: 26 }, { wch: 38 }, { wch: 9 }, { wch: 24 }, { wch: 60 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Employees");
    if (issues.length) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(issues.map((i) => ({
        Severity: SEV[i.sev].en, "Employee No": i.empNo, Name: rows.find((e) => e.empNo === i.empNo)?.name || "", Issue: i.en,
      }))), "Issues");
    }
    XLSX.writeFile(wb, `employees-register-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const togglePick = (no) => setPicked((s) => { const n = new Set(s); if (n.has(no)) n.delete(no); else n.add(no); return n; });
  const allPicked = visible.length > 0 && visible.every((e) => picked.has(e.empNo));
  const sortBy = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }));
  const arrow = (key) => (sort.key === key ? (sort.dir === 1 ? " ▲" : " ▼") : "");

  /* ═════════════════════════════════════════════ render */
  const tabs = [
    { id: "list", en: "Employees", ar: "الموظفين", n: rows.length },
    { id: "issues", en: "Issues", ar: "الأخطاء", n: issues.length, warn: counts.high > 0 },
    { id: "branches", en: "Places of work", ar: "أماكن العمل", n: branches.length },
    { id: "log", en: "Change log", ar: "سجل التعديلات", n: (meta.history || []).length + pending.length, warn: pending.length > 0 },
  ];

  return (
    <div dir={dir} style={{ paddingBottom: dirty ? 90 : 0 }}>
      <PageHeader
        eyebrow={t({ en: "Data Tools", ar: "أدوات البيانات" })}
        title={t({ en: "Employees", ar: "الموظفين" })}
        subtitle={t({
          en: "The company register every report reads: number, name, job title and place of work. Edit here, press Save, and the forms, supervisor checks and training pick it up.",
          ar: "سجل الشركة اللي بتقرأ منه كل التقارير: الرقم والاسم والمسمّى ومكان العمل. عدّل هون واضغط حفظ، والنماذج وفحص المشرف والتدريب بياخدوا التعديل.",
        })}
        actions={
          <>
            <Button tone="primary" onClick={() => { setTab("list"); setAdding({ empNo: "", name: "", job: "", branch: "", active: true, note: "" }); }}>
              ➕ {t({ en: "Add employee", ar: "إضافة موظف" })}
            </Button>
            <Button onClick={exportExcel}>⬇️ {t({ en: "Excel", ar: "إكسل" })}</Button>
          </>
        }
      />

      <StatusMessage message={msg} />

      {/* KPIs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 16 }}>
        {[
          { en: "Employees", ar: "الموظفين", v: counts.total, sub: t({ en: `${counts.active} active`, ar: `${counts.active} على رأس العمل` }) },
          { en: "Places of work", ar: "أماكن العمل", v: branches.length, go: "branches" },
          { en: "Job titles", ar: "المسمّيات", v: jobs.length },
          { en: "Errors", ar: "أخطاء", v: counts.high, tone: counts.high ? C.high : C.accent, go: "issues", sub: t({ en: `${issues.length} issues in total`, ar: `${issues.length} ملاحظة بالمجموع` }) },
        ].map((k) => (
          <button key={k.en} type="button" onClick={() => k.go && setTab(k.go)}
            style={{ ...ui.card, textAlign: "start", cursor: k.go ? "pointer" : "default", padding: 14, border: `1px solid ${C.line}` }}>
            <div style={{ color: C.muted, fontWeight: 800 }}>{t(k)}</div>
            <div style={{ fontWeight: 1000, fontSize: 26, color: k.tone || C.ink }}>{k.v}</div>
            {k.sub && <div style={{ color: C.muted, fontWeight: 600 }}>{k.sub}</div>}
          </button>
        ))}
      </div>

      <div style={{ color: C.muted, fontWeight: 600, marginBottom: 12 }}>
        {loading ? t({ en: "Loading the server copy…", ar: "عم يحمّل نسخة السيرفر…" })
          : meta.fromServer
            ? t({ en: `Last saved ${meta.updatedAt ? new Date(meta.updatedAt).toLocaleString("en-GB") : ""}${meta.updatedBy ? ` by ${meta.updatedBy}` : ""}`, ar: `آخر حفظ ${meta.updatedAt ? new Date(meta.updatedAt).toLocaleString("en-GB") : ""}${meta.updatedBy ? ` — ${meta.updatedBy}` : ""}` })
            : t({ en: "Not saved on the server yet — showing the built-in list. The first Save stores it.", ar: "لسّا ما انحفظ عالسيرفر — هاي القائمة المدمجة بالبرنامج. أول حفظ بيخزّنها." })}
      </div>

      {/* tabs */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        {tabs.map((x) => (
          <button key={x.id} type="button" onClick={() => setTab(x.id)}
            style={{
              padding: "8px 14px", borderRadius: 999, fontWeight: 900, cursor: "pointer",
              border: `1px solid ${tab === x.id ? C.accent : C.line}`,
              background: tab === x.id ? C.accent : "#fff", color: tab === x.id ? "#fff" : C.ink,
            }}>
            {t(x)} <span style={{ ...chip(tab === x.id ? C.accent : x.warn ? C.high : C.muted, tab === x.id ? "#fff" : x.warn ? C.highSoft : C.lowSoft), marginInlineStart: 6 }}>{x.n}</span>
          </button>
        ))}
      </div>

      {tab === "list" && (
        <>
          {/* filters */}
          <div style={{ ...ui.card, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", padding: 12, marginBottom: 12 }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t({ en: "Search number, name, job, branch… (several words narrow it)", ar: "ابحث بالرقم أو الاسم أو المسمّى أو الفرع… (كذا كلمة بتضيّق)" })}
              style={{ ...input, flex: "1 1 260px" }} />
            <select value={fBranch} onChange={(e) => setFBranch(e.target.value)} style={{ ...input, flex: "0 1 260px" }}>
              <option value="">{t({ en: "All places of work", ar: "كل أماكن العمل" })}</option>
              {branches.map((b) => <option key={b.label} value={b.label}>{b.conflict ? "⚠️ " : ""}{b.label} ({b.count})</option>)}
            </select>
            <select value={fJob} onChange={(e) => setFJob(e.target.value)} style={{ ...input, flex: "0 1 200px" }}>
              <option value="">{t({ en: "All job titles", ar: "كل المسمّيات" })}</option>
              {jobs.map(([j, n]) => <option key={j} value={j}>{j} ({n})</option>)}
            </select>
            <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} style={{ ...input, flex: "0 1 150px" }}>
              <option value="active">{t({ en: "Active", ar: "على رأس العمل" })}</option>
              <option value="left">{t({ en: "Left", ar: "مغادر" })}</option>
              <option value="">{t({ en: "Everyone", ar: "الكل" })}</option>
            </select>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 800, color: C.ink }}>
              <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} />
              {t({ en: "With issues only", ar: "اللي عندهم أخطاء بس" })}
            </label>
            {(q || fBranch || fJob || fStatus !== "active" || onlyIssues) && (
              <Button tone="muted" onClick={() => { setQ(""); setFBranch(""); setFJob(""); setFStatus("active"); setOnlyIssues(false); }}>
                {t({ en: "Clear", ar: "مسح" })}
              </Button>
            )}
            <span style={{ color: C.muted, fontWeight: 700, marginInlineStart: "auto" }}>
              {t({ en: `${visible.length} shown`, ar: `${visible.length} معروض` })}
            </span>
          </div>

          {/* bulk bar */}
          {picked.size > 0 && (
            <div style={{ ...ui.card, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", padding: 12, marginBottom: 12, background: C.sky, borderColor: C.skyLine }}>
              <b>{t({ en: `${picked.size} selected`, ar: `${picked.size} محدّد` })}</b>
              <input list="emp-branches" value={bulkBranch} onChange={(e) => setBulkBranch(e.target.value)} placeholder={t({ en: "Move to place of work…", ar: "انقل لمكان عمل…" })} style={{ ...input, flex: "1 1 220px" }} />
              <Button tone="primary" disabled={!norm(bulkBranch)} onClick={() => { patchMany(picked, { branch: bulkBranch }); setBulkBranch(""); }}>
                🔀 {t({ en: "Move", ar: "نقل" })}
              </Button>
              <input list="emp-jobs" value={bulkJob} onChange={(e) => setBulkJob(e.target.value)} placeholder={t({ en: "Set job title…", ar: "غيّر المسمّى…" })} style={{ ...input, flex: "1 1 180px" }} />
              <Button disabled={!norm(bulkJob)} onClick={() => { patchMany(picked, { job: bulkJob }); setBulkJob(""); }}>
                {t({ en: "Apply", ar: "طبّق" })}
              </Button>
              <Button onClick={() => patchMany(picked, { active: false })}>🚪 {t({ en: "Mark left", ar: "مغادر" })}</Button>
              <Button onClick={() => patchMany(picked, { active: true })}>✅ {t({ en: "Mark active", ar: "على رأس العمل" })}</Button>
              <Button tone="muted" onClick={() => setPicked(new Set())}>{t({ en: "Unselect", ar: "إلغاء التحديد" })}</Button>
            </div>
          )}

          <datalist id="emp-branches">{branches.map((b) => <option key={b.label} value={b.label} />)}</datalist>
          <datalist id="emp-jobs">{jobs.map(([j]) => <option key={j} value={j} />)}</datalist>

          <div style={{ ...ui.card, padding: 0, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
              <thead>
                <tr>
                  <th style={{ ...th, width: 36, cursor: "default" }}>
                    <input type="checkbox" checked={allPicked}
                      onChange={() => setPicked(allPicked ? new Set() : new Set(visible.map((e) => e.empNo)))} />
                  </th>
                  <th style={th} onClick={() => sortBy("empNo")}>{t({ en: "No.", ar: "الرقم" })}{arrow("empNo")}</th>
                  <th style={th} onClick={() => sortBy("name")}>{t({ en: "Name", ar: "الاسم" })}{arrow("name")}</th>
                  <th style={th} onClick={() => sortBy("job")}>{t({ en: "Job title", ar: "المسمّى الوظيفي" })}{arrow("job")}</th>
                  <th style={th} onClick={() => sortBy("branch")}>{t({ en: "Place of work", ar: "مكان العمل" })}{arrow("branch")}</th>
                  <th style={{ ...th, cursor: "default" }}>{t({ en: "Phone", ar: "رقم الهاتف" })}</th>
                  <th style={th} onClick={() => sortBy("active")}>{t({ en: "Status", ar: "الحالة" })}{arrow("active")}</th>
                  <th style={th} onClick={() => sortBy("issues")}>{t({ en: "Issues", ar: "الأخطاء" })}{arrow("issues")}</th>
                  <th style={{ ...th, cursor: "default" }} />
                </tr>
              </thead>
              <tbody>
                {adding && (
                  <tr style={{ background: C.accentSoft }}>
                    <td style={td} />
                    <td style={td}><input autoFocus value={adding.empNo} onChange={(e) => setAdding({ ...adding, empNo: e.target.value })} placeholder="No." style={{ ...input, width: 90 }} /></td>
                    <td style={td}><input value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value.toUpperCase() })} placeholder={t({ en: "FULL NAME", ar: "الاسم الكامل" })} style={{ ...input, width: "100%" }} /></td>
                    <td style={td}><input list="emp-jobs" value={adding.job} onChange={(e) => setAdding({ ...adding, job: e.target.value })} style={{ ...input, width: "100%" }} /></td>
                    <td style={td}><input list="emp-branches" value={adding.branch} onChange={(e) => setAdding({ ...adding, branch: e.target.value })} style={{ ...input, width: "100%" }} /></td>
                    <td style={td}><input value={adding.phone || ""} onChange={(e) => setAdding({ ...adding, phone: e.target.value })} placeholder={t({ en: "Phone", ar: "رقم الهاتف" })} style={{ ...input, width: "100%" }} /></td>
                    <td style={td}><span style={chip(C.accent, "#fff")}>{t({ en: "New", ar: "جديد" })}</span></td>
                    <td style={td} />
                    <td style={{ ...td, whiteSpace: "nowrap" }}>
                      <Button tone="primary" onClick={commitAdd}>✓</Button>{" "}
                      <Button tone="muted" onClick={() => setAdding(null)}>✕</Button>
                    </td>
                  </tr>
                )}
                {visible.map((e) => {
                  const its = issuesByNo.get(e.empNo) || [];
                  const worst = its[0]?.sev;
                  const orig = saved.find((s) => s.empNo === e.empNo);
                  const changed = !orig || JSON.stringify(orig) !== JSON.stringify(e);
                  if (editNo === e.empNo && draft) {
                    return (
                      <tr key={e.empNo} style={{ background: C.sky }}>
                        <td style={td} />
                        <td style={{ ...td, fontWeight: 900 }}>{e.empNo}</td>
                        <td style={td}><input autoFocus value={draft.name} onChange={(x) => setDraft({ ...draft, name: x.target.value.toUpperCase() })} style={{ ...input, width: "100%" }} /></td>
                        <td style={td}><input list="emp-jobs" value={draft.job} onChange={(x) => setDraft({ ...draft, job: x.target.value })} style={{ ...input, width: "100%" }} /></td>
                        <td style={td}><input list="emp-branches" value={draft.branch} onChange={(x) => setDraft({ ...draft, branch: x.target.value })} style={{ ...input, width: "100%" }} /></td>
                        <td style={td}><input value={draft.phone || ""} onChange={(x) => setDraft({ ...draft, phone: x.target.value })} placeholder={t({ en: "Phone", ar: "رقم الهاتف" })} style={{ ...input, width: "100%" }} /></td>
                        <td style={td}>
                          <select value={draft.active ? "1" : "0"} onChange={(x) => setDraft({ ...draft, active: x.target.value === "1" })} style={input}>
                            <option value="1">{t({ en: "Active", ar: "على رأس العمل" })}</option>
                            <option value="0">{t({ en: "Left", ar: "مغادر" })}</option>
                          </select>
                        </td>
                        <td style={td}><input value={draft.note} onChange={(x) => setDraft({ ...draft, note: x.target.value })} placeholder={t({ en: "Note", ar: "ملاحظة" })} style={{ ...input, width: "100%" }} /></td>
                        <td style={{ ...td, whiteSpace: "nowrap" }}>
                          <Button tone="primary" onClick={commitEdit}>✓</Button>{" "}
                          <Button tone="muted" onClick={() => { setEditNo(null); setDraft(null); }}>✕</Button>
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={e.empNo} style={{ background: changed ? "#fefce8" : picked.has(e.empNo) ? C.sky : "#fff", opacity: e.active === false ? 0.65 : 1 }}>
                      <td style={td}><input type="checkbox" checked={picked.has(e.empNo)} onChange={() => togglePick(e.empNo)} /></td>
                      <td style={{ ...td, fontWeight: 900 }}>{e.empNo}</td>
                      <td style={{ ...td, fontWeight: 700 }} onDoubleClick={() => startEdit(e)}>
                        {e.name || <span style={{ color: C.high }}>—</span>}
                        {e.note && <div style={{ color: C.muted, fontWeight: 500 }}>📝 {e.note}</div>}
                      </td>
                      <td style={td} onDoubleClick={() => startEdit(e)}>{e.job || <span style={{ color: C.mid }}>—</span>}</td>
                      <td style={td} onDoubleClick={() => startEdit(e)}>
                        <button type="button" onClick={() => setFBranch(e.branch)} title={t({ en: "Show everyone here", ar: "اعرض كل اللي هون" })}
                          style={{ background: "none", border: 0, padding: 0, cursor: "pointer", color: labelConflict(e.branch) ? C.high : C.ink, fontWeight: 700, textAlign: "start" }}>
                          {labelConflict(e.branch) ? "⚠️ " : ""}{e.branch || "—"}
                        </button>
                      </td>
                      <td style={td} onDoubleClick={() => startEdit(e)} dir="ltr">{e.phone || <span style={{ color: C.mid }}>—</span>}</td>
                      <td style={td}>
                        {e.active === false
                          ? <span style={chip(C.low, C.lowSoft)}>{t({ en: "Left", ar: "مغادر" })}</span>
                          : <span style={chip(C.accent, C.accentSoft)}>{t({ en: "Active", ar: "على رأس العمل" })}</span>}
                      </td>
                      <td style={td}>
                        {its.length > 0 && (
                          <button type="button" onClick={() => { setTab("issues"); setIssueSev(""); setQ(e.empNo); }}
                            title={its.map((i) => (isAr ? i.ar : i.en)).join("\n")}
                            style={{ ...chip(SEV[worst].fg, SEV[worst].bg), border: 0, cursor: "pointer" }}>
                            ⚠️ {its.length}
                          </button>
                        )}
                      </td>
                      <td style={{ ...td, whiteSpace: "nowrap" }}>
                        <Button onClick={() => startEdit(e)} title={t({ en: "Edit", ar: "تعديل" })}>✏️</Button>{" "}
                        <Button tone="muted" onClick={() => setConfirm(e)} title={t({ en: "Delete", ar: "حذف" })}>🗑️</Button>
                      </td>
                    </tr>
                  );
                })}
                {!visible.length && (
                  <tr><td colSpan={8} style={{ ...td, textAlign: "center", color: C.muted, padding: 30 }}>
                    {t({ en: "Nobody matches these filters.", ar: "ما في حدا بيطابق هالفلاتر." })}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div style={{ color: C.muted, marginTop: 8, fontWeight: 600 }}>
            {t({ en: "Tip: double-click a cell to edit · click a place of work to filter by it · yellow rows are not saved yet.", ar: "نصيحة: دبل كليك عالخانة للتعديل · اضغط على مكان العمل لتفلتر عليه · الصفوف الصفرا لسّا ما انحفظت." })}
          </div>
        </>
      )}

      {tab === "issues" && (
        <IssuesPanel issues={issues} rows={rows} t={t} isAr={isAr} sev={issueSev} setSev={setIssueSev}
          q={q} setQ={setQ} onFix={applyFix}
          onEdit={(no) => { const e = rows.find((r) => r.empNo === no); if (e) { setTab("list"); setFStatus(""); setQ(no); startEdit(e); } }} />
      )}

      {tab === "branches" && (
        <BranchesPanel branches={branches} t={t} isAr={isAr} onRename={renameLabel}
          onShow={(label) => { setFBranch(label); setFStatus(""); setTab("list"); }} />
      )}

      {tab === "log" && <LogPanel history={meta.history || []} pending={pending} t={t} />}

      {/* unsaved bar — fixed, because #root overflow breaks position:sticky */}
      {dirty > 0 && (
        <div style={{
          position: "fixed", insetInline: 0, bottom: 0, zIndex: 70, padding: "12px 16px", // above the floating "All Tools" button (60)
          background: "#fffbeb", borderTop: "1px solid #fcd34d", display: "flex", gap: 12, alignItems: "center", justifyContent: "center", flexWrap: "wrap",
          boxShadow: "0 -6px 20px rgba(15,23,42,.08)",
        }}>
          <b style={{ color: C.mid }}>{t({ en: `${dirty} unsaved change(s)`, ar: `${dirty} تعديل ما انحفظ` })}</b>
          <Button tone="primary" disabled={busy} onClick={save}>{busy ? "…" : `💾 ${t({ en: "Save changes", ar: "حفظ التعديلات" })}`}</Button>
          <Button tone="muted" disabled={busy} onClick={() => { setRows(saved); setPicked(new Set()); setEditNo(null); setAdding(null); }}>
            {t({ en: "Discard", ar: "تراجع" })}
          </Button>
        </div>
      )}

      <ConfirmModal
        open={!!confirm}
        title={t({ en: "Delete this employee?", ar: "حذف هالموظف؟" })}
        body={confirm ? t({
          en: `${confirm.empNo} · ${confirm.name}. Old reports keep the name they were saved with. If the person simply left, use "Left" instead so the number still resolves.`,
          ar: `${confirm.empNo} · ${confirm.name}. التقارير القديمة بتحتفظ بالاسم اللي انحفظت فيه. إذا الموظف ترك الشغل بس، خلّيه «مغادر» بدل الحذف حتى يضل رقمه معروف.`,
        }) : ""}
        confirmText={t({ en: "Delete", ar: "حذف" })}
        cancelText={t({ en: "Cancel", ar: "إلغاء" })}
        onConfirm={() => { setRows((cur) => cur.filter((e) => e.empNo !== confirm.empNo)); setConfirm(null); }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}

/* ═════════════════════════════════════════════ issues tab */
function IssuesPanel({ issues, rows, t, isAr, sev, setSev, q, setQ, onFix, onEdit }) {
  const nameOf = (no) => rows.find((e) => e.empNo === no)?.name || "";
  const list = issues.filter((i) => (!sev || i.sev === sev) && (!q || `${i.empNo} ${nameOf(i.empNo)}`.toLowerCase().includes(q.toLowerCase())));
  const groups = {};
  list.forEach((i) => { (groups[i.code] = groups[i.code] || []).push(i); });
  const count = (s) => issues.filter((i) => i.sev === s).length;

  return (
    <>
      <div style={{ ...ui.card, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", padding: 12, marginBottom: 12 }}>
        {["", "high", "mid", "low"].map((s) => (
          <button key={s || "all"} type="button" onClick={() => setSev(s)}
            style={{ ...chip(s ? SEV[s].fg : C.ink, sev === s ? (s ? SEV[s].bg : C.lowSoft) : "#fff"), border: `1px solid ${sev === s ? (s ? SEV[s].fg : C.ink) : C.line}`, cursor: "pointer", padding: "6px 12px" }}>
            {s ? t(SEV[s]) : t({ en: "All", ar: "الكل" })} ({s ? count(s) : issues.length})
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t({ en: "Number or name…", ar: "رقم أو اسم…" })} style={{ ...input, flex: "1 1 200px" }} />
      </div>

      {!list.length && (
        <div style={{ ...ui.card, textAlign: "center", color: C.accent, fontWeight: 900, padding: 30 }}>
          ✅ {t({ en: "No issues here.", ar: "ما في أخطاء هون." })}
        </div>
      )}

      {Object.entries(groups).map(([code, items]) => (
        <div key={code} style={{ ...ui.card, padding: 0, marginBottom: 12, overflow: "hidden" }}>
          <div style={{ padding: "10px 14px", background: SEV[items[0].sev].bg, color: SEV[items[0].sev].fg, fontWeight: 900, display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <span>{ISSUE_TITLES[code] ? t(ISSUE_TITLES[code]) : code}</span>
            <span>{items.length}</span>
          </div>
          {items.map((i) => (
            <div key={i.id} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "9px 14px", borderTop: `1px solid ${C.line}` }}>
              <b style={{ minWidth: 56 }}>{i.empNo}</b>
              <span style={{ fontWeight: 700, flex: "1 1 200px" }}>{nameOf(i.empNo) || "—"}</span>
              <span style={{ color: C.muted, flex: "2 1 280px" }}>{isAr ? i.ar : i.en}</span>
              <span style={{ display: "inline-flex", gap: 6 }}>
                {i.fix && <Button tone="primary" onClick={() => onFix(i)}>{t(i.fix)}</Button>}
                {nameOf(i.empNo) && <Button onClick={() => onEdit(i.empNo)}>✏️ {t({ en: "Edit", ar: "تعديل" })}</Button>}
              </span>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

const ISSUE_TITLES = {
  label_conflict: { en: "Place of work: name and POS number disagree", ar: "مكان العمل: الاسم ورقم الـPOS مش متطابقين" },
  wf_mismatch: { en: "Different branch in Workforce (after a transfer)", ar: "فرع مختلف بالقوى العاملة (بعد نقل)" },
  dup_no: { en: "Duplicate employee number", ar: "رقم وظيفي مكرّر" },
  no_name: { en: "Missing name", ar: "اسم ناقص" },
  no_branch: { en: "Missing place of work", ar: "مكان عمل ناقص" },
  no_job: { en: "Missing job title", ar: "مسمّى وظيفي ناقص" },
  dup_name: { en: "Same name on two numbers", ar: "نفس الاسم على رقمين" },
  not_in_register: { en: "In Workforce, missing from the register", ar: "بالقوى العاملة ومش بالسجل" },
  left_but_active: { en: "Left here, active in Workforce", ar: "مغادر هون وشغّال بالقوى العاملة" },
  name_format: { en: "Name format", ar: "صيغة الاسم" },
  rare_label: { en: "Place of work used by one person only", ar: "مكان عمل لشخص واحد بس" },
};

/* ═════════════════════════════════════════════ places of work tab */
function BranchesPanel({ branches, t, isAr, onRename, onShow }) {
  const [edit, setEdit] = useState(null);
  const [val, setVal] = useState("");
  const all = branches.map((b) => b.label);

  return (
    <>
      <div style={{ ...ui.card, padding: 12, marginBottom: 12, background: C.sky, borderColor: C.skyLine, fontWeight: 600 }}>
        {t({
          en: "Renaming a place of work changes it for everyone there at once. Typing an existing name merges the two. Branch checks on the reports read the POS number in the name, so it must match the app's branch.",
          ar: "تغيير اسم مكان العمل بيغيّره لكل الموظفين فيه دفعة وحدة. إذا كتبت اسم موجود بيندمجوا. فحص الفرع بالتقارير بيقرأ رقم الـPOS من الاسم، فلازم يطابق فرع البرنامج.",
        })}
      </div>
      <datalist id="emp-branches-all">{all.map((l) => <option key={l} value={l} />)}</datalist>
      <div style={{ ...ui.card, padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 700 }}>
          <thead>
            <tr>
              <th style={{ ...th, cursor: "default" }}>{t({ en: "Place of work", ar: "مكان العمل" })}</th>
              <th style={{ ...th, cursor: "default" }}>{t({ en: "Employees", ar: "الموظفين" })}</th>
              <th style={{ ...th, cursor: "default" }}>{t({ en: "App branch", ar: "فرع البرنامج" })}</th>
              <th style={{ ...th, cursor: "default" }} />
            </tr>
          </thead>
          <tbody>
            {branches.map((b) => {
              const pos = posOf(b.label);
              const app = appBranch(pos);
              const named = b.conflict ? appBranch(b.conflict.named) : null;
              return (
                <tr key={b.label} style={{ background: b.conflict ? C.highSoft : "#fff" }}>
                  <td style={{ ...td, fontWeight: 800 }}>
                    {edit === b.label ? (
                      <input autoFocus list="emp-branches-all" value={val} onChange={(e) => setVal(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { onRename(b.label, val); setEdit(null); } if (e.key === "Escape") setEdit(null); }}
                        style={{ ...input, width: "100%" }} />
                    ) : b.label}
                    {b.conflict && (
                      <div style={{ color: C.high, fontWeight: 700, marginTop: 4 }}>
                        ⚠️ {t({
                          en: `The name points to ${named?.labelEn || b.conflict.named}, the number to ${app?.labelEn || pos}.`,
                          ar: `الاسم بيدلّ على ${named?.labelAr || b.conflict.named}، والرقم على ${app?.labelAr || pos}.`,
                        })}
                      </div>
                    )}
                  </td>
                  <td style={td}><button type="button" onClick={() => onShow(b.label)} style={{ ...chip(C.accent, C.accentSoft), border: 0, cursor: "pointer" }}>{b.count}</button></td>
                  <td style={{ ...td, color: C.muted, fontWeight: 600 }}>{app ? (isAr ? app.labelAr : app.labelEn) : "—"}</td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>
                    {edit === b.label ? (
                      <>
                        <Button tone="primary" onClick={() => { onRename(b.label, val); setEdit(null); }}>✓</Button>{" "}
                        <Button tone="muted" onClick={() => setEdit(null)}>✕</Button>
                      </>
                    ) : (
                      <Button onClick={() => { setEdit(b.label); setVal(b.label); }}>✏️ {t({ en: "Rename", ar: "تغيير الاسم" })}</Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ═════════════════════════════════════════════ change log tab */
function LogPanel({ history, pending = [], t }) {
  const [q, setQ] = useState("");
  const KIND = {
    add: { en: "Added", ar: "إضافة", c: C.accent },
    edit: { en: "Edited", ar: "تعديل", c: "#1d4ed8" },
    transfer: { en: "Moved", ar: "نقل", c: "#6d28d9" },
    delete: { en: "Deleted", ar: "حذف", c: C.high },
  };
  const FIELD = { name: { en: "name", ar: "الاسم" }, job: { en: "job", ar: "المسمّى" }, branch: { en: "place of work", ar: "مكان العمل" }, active: { en: "status", ar: "الحالة" }, note: { en: "note", ar: "الملاحظة" }, phone: { en: "phone", ar: "رقم الهاتف" } };
  const match = (h) => !q || `${h.empNo} ${h.name} ${h.by}`.toLowerCase().includes(q.toLowerCase());
  const list = [
    ...[...pending].reverse().map((h) => ({ ...h, pending: true })),
    ...history,
  ].filter(match);
  if (!history.length && !pending.length) {
    return (
      <div style={{ ...ui.card, textAlign: "center", color: C.muted, padding: 30, fontWeight: 700 }}>
        {t({
          en: "No changes yet. Every edit shows up here at once (marked “not saved”), and stays here with who and when after you press Save.",
          ar: "لسّا ما في تعديلات. أي تعديل بيطلع هون فوراً (معلّم «ما انحفظ»)، وبعد ما تضغط حفظ بيضل هون مع مين عدّل وإيمتى.",
        })}
      </div>
    );
  }
  return (
    <>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t({ en: "Number, name or who…", ar: "رقم أو اسم أو مين عدّل…" })} style={{ ...input, width: "100%", marginBottom: 12 }} />
      <div style={{ ...ui.card, padding: 0 }}>
        {list.map((h, i) => {
          const k = KIND[h.kind] || KIND.edit;
          const fmt = (v) => (h.field === "active" ? (v === false || v === "false" ? t({ en: "Left", ar: "مغادر" }) : t({ en: "Active", ar: "على رأس العمل" })) : (v === "" || v == null ? "—" : String(v)));
          return (
            <div key={i} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", padding: "9px 14px", borderTop: i ? `1px solid ${C.line}` : 0, background: h.pending ? "#fefce8" : "#fff" }}>
              <span style={{ ...chip(k.c, "#fff"), border: `1px solid ${k.c}` }}>{t(k)}</span>
              {h.pending && <span style={chip(C.mid, C.midSoft)}>{t({ en: "Not saved", ar: "ما انحفظ" })}</span>}
              <b>{h.empNo}</b>
              <span style={{ fontWeight: 700 }}>{h.name}</span>
              {h.field && (
                <span style={{ color: C.muted }}>
                  {t(FIELD[h.field] || { en: h.field, ar: h.field })}: <s>{fmt(h.from)}</s> → <b style={{ color: C.ink }}>{fmt(h.to)}</b>
                </span>
              )}
              <span style={{ color: C.muted, marginInlineStart: "auto" }}>{h.pending ? t({ en: "press Save to keep it", ar: "اضغط حفظ لتثبيته" }) : `${h.by || "—"} · ${h.at ? new Date(h.at).toLocaleString("en-GB") : ""}`}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}
