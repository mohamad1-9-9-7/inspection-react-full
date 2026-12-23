// src/companies/exaltis/inspection/BranchInspectionView.jsx
// The "View Inspection Reports" card: the saved branch inspections, newest first.
// Filters: period, branch, text, and only reports with open findings.
// Open shows one report read-only (printable). Edit reopens it in the form.
// Nothing here saves on its own.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePageLang } from "../../../utils/pageLang";
import { thumbUrl } from "../../../utils/imageUpload";
import BranchInspectionForm from "./BranchInspectionForm";
import { fetchBranchInspections } from "./branchInspectionApi";
import { S } from "./branchInspectionStyles";
import { branchesOf, filterReports, kpisOf, sortNewestFirst } from "./branchInspectionModel";

const PERIODS = [
  { id: "3m", en: "Last 3 months", ar: "آخر 3 أشهر" },
  { id: "6m", en: "Last 6 months", ar: "آخر 6 أشهر" },
  { id: "12m", en: "Last 12 months", ar: "آخر 12 شهراً" },
  { id: "all", en: "All time", ar: "كل الفترات" },
];
const RISK_TEXT = { Low: ["Low", "منخفض"], Medium: ["Medium", "متوسط"], High: ["High", "عالٍ"] };
const STATUS_TEXT = {
  Open: ["Open", "مفتوح"],
  "In Progress": ["In progress", "قيد التنفيذ"],
  Closed: ["Closed", "مغلق"],
};
// Printing shows only the report: the page chrome and the buttons are hidden.
const PRINT_CSS = `
@media print {
  body * { visibility: hidden; }
  .bi-print-area, .bi-print-area * { visibility: visible; }
  .bi-print-area { position: absolute; left: 0; top: 0; width: 100%; }
  .bi-no-print { display: none !important; }
}`;

function totalsOf(reports) {
  const t = { reports: reports.length, findings: 0, closed: 0, open: 0, high: 0 };
  for (const r of reports) {
    const k = kpisOf(r.findings);
    t.findings += k.total;
    t.closed += k.closed;
    t.open += k.open + k.inProgress;
    t.high += k.highRisk;
  }
  t.percentClosed = t.findings ? Math.round((t.closed / t.findings) * 100) : 0;
  return t;
}

const pickText = (map, key, isAr) => (map[key] ? map[key][isAr ? 1 : 0] : "—");

function Tiles({ items }) {
  return (
    <div style={S.kpiRow}>
      {items.map(([label, value]) => (
        <div key={label} style={S.kpi}>
          <span style={S.kpiLabel}>{label}</span>
          <span style={S.kpiValue}>{value}</span>
        </div>
      ))}
    </div>
  );
}

function Photos({ urls, tt }) {
  if (!urls.length) return <span>—</span>;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
      {urls.map((u, i) => (
        <a key={`${i}-${u}`} href={u} target="_blank" rel="noopener noreferrer">
          <img
            src={thumbUrl(u, 240)}
            alt={tt("Evidence photo", "صورة دليل")}
            loading="lazy"
            style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 6, border: "1px solid #cbd5e1", display: "block" }}
          />
        </a>
      ))}
    </div>
  );
}

function ReportTable({ rows, tt, onOpen, onEdit }) {
  const head = [
    tt("Date", "التاريخ"),
    tt("Branch", "الفرع"),
    tt("Report no.", "رقم التقرير"),
    tt("Supervisor", "مشرف الفرع"),
    tt("Findings", "الملاحظات"),
    tt("Closed", "نسبة الإغلاق"),
    tt("Open", "مفتوح"),
    tt("High risk", "خطر عالٍ"),
    tt("Before / correction", "قبل / تصحيح"),
    tt("Actions", "إجراءات"),
  ];
  return (
    <div style={{ overflowX: "auto", border: "1px solid #cbd5e1", borderRadius: 10 }}>
      <table style={S.table}>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} style={S.th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const k = kpisOf(r.findings);
            return (
              <tr key={r.id}>
                <td style={S.td}>{r.header.date}</td>
                <td style={S.td}>{r.header.branch}</td>
                <td style={S.td}>{r.header.reportNo || "—"}</td>
                <td style={S.td}>{r.header.branchSupervisor || "—"}</td>
                <td style={S.td}>{k.total}</td>
                <td style={S.td}>{k.percentClosed}%</td>
                <td style={S.td}>{k.open + k.inProgress}</td>
                <td style={S.td}>{k.highRisk}</td>
                <td style={S.td}>
                  {k.withBeforePhoto} / {k.withCorrectionPhoto}
                </td>
                <td style={{ ...S.td, whiteSpace: "nowrap" }}>
                  <button type="button" style={S.btnSmall} onClick={() => onOpen(r.id)}>
                    {tt("Open", "فتح")}
                  </button>{" "}
                  <button type="button" style={S.btnSmall} onClick={() => onEdit(r.id)}>
                    {tt("Edit", "تعديل")}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ReportDetail({ report, tt, isAr, onBack, onEdit }) {
  const h = report.header;
  const k = kpisOf(report.findings);
  const head = [
    "#",
    tt("Finding", "الملاحظة"),
    tt("Root cause", "السبب الجذري"),
    tt("Corrective / preventive action", "الإجراء التصحيحي / الوقائي"),
    tt("Before", "قبل"),
    tt("Correction & action", "التصحيح والإجراء"),
    tt("Risk", "الخطر"),
    tt("Status", "الحالة"),
  ];
  const fields = [
    [tt("Inspection date", "تاريخ التفتيش"), h.date],
    [tt("Report no.", "رقم التقرير"), h.reportNo],
    [tt("Branch", "الفرع"), h.branch],
    [tt("Audited by", "قام بالتفتيش"), h.auditedBy],
    [tt("Branch supervisor", "مشرف الفرع"), h.branchSupervisor],
  ];
  return (
    <div style={S.page}>
      <style>{PRINT_CSS}</style>
      <div className="bi-no-print" style={S.toolbar}>
        <button type="button" style={S.btnGhost} onClick={onBack}>
          {tt("Back", "رجوع")}
        </button>
        <button type="button" style={S.btnPrimary} onClick={onEdit}>
          {tt("Edit", "تعديل")}
        </button>
        <button type="button" style={S.btnGhost} onClick={() => window.print()}>
          {tt("Print", "طباعة")}
        </button>
      </div>
      <div className="bi-print-area" style={S.printArea}>
        <div style={S.kicker}>{tt("Branch inspection report", "تقرير تفتيش الفرع")}</div>
        <h2 style={S.title}>
          {h.branch} — {h.date}
        </h2>
        <div style={S.metaGrid}>
          {fields.map(([label, value]) => (
            <div key={label} style={S.fieldBox}>
              <span style={S.fieldLabel}>{label}</span>
              <span style={{ fontWeight: 800 }}>{value || "—"}</span>
            </div>
          ))}
        </div>
        <Tiles
          items={[
            [tt("Findings", "الملاحظات"), k.total],
            [tt("Open", "مفتوح"), k.open],
            [tt("In progress", "قيد التنفيذ"), k.inProgress],
            [tt("Closed", "مغلق"), k.closed],
            [tt("High risk", "خطر عالٍ"), k.highRisk],
            [tt("Closed %", "نسبة الإغلاق"), `${k.percentClosed}%`],
          ]}
        />
        <div style={{ overflowX: "auto" }}>
          <table style={S.table}>
            <thead>
              <tr>
                {head.map((x) => (
                  <th key={x} style={S.th}>
                    {x}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.findings.map((f, i) => (
                <tr key={i}>
                  <td style={S.td}>{i + 1}</td>
                  <td style={S.td}>{f.finding || "—"}</td>
                  <td style={S.td}>{f.rootCause || "—"}</td>
                  <td style={S.td}>{f.corrective || "—"}</td>
                  <td style={S.td}>
                    <Photos urls={f.beforeImgs} tt={tt} />
                  </td>
                  <td style={S.td}>
                    <Photos urls={f.correctionImgs} tt={tt} />
                  </td>
                  <td style={S.td}>
                    <strong>{pickText(RISK_TEXT, f.risk, isAr)}</strong>
                    {f.riskNotes && <div>{f.riskNotes}</div>}
                  </td>
                  <td style={S.td}>{pickText(STATUS_TEXT, f.status, isAr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={S.metaGrid}>
          <div style={S.fieldBox}>
            <span style={S.fieldLabel}>{tt("Comment for the next inspection", "ملاحظات للتفتيش القادم")}</span>
            <span>{report.footer.commentForNext || "—"}</span>
          </div>
          <div style={S.fieldBox}>
            <span style={S.fieldLabel}>{tt("Reviewed and verified by", "تمت المراجعة والتحقق بواسطة")}</span>
            <span>{report.footer.reviewedBy || "—"}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BranchInspectionView() {
  const isAr = usePageLang() === "ar";
  const tt = (en, ar) => (isAr ? ar : en);
  const mounted = useRef(false);
  const [list, setList] = useState({ status: "loading", reports: [] });
  const [filters, setFilters] = useState({ period: "all", branch: "", query: "", onlyOpen: false });
  const [screen, setScreen] = useState({ name: "list", id: "" });
  const [notice, setNotice] = useState("");

  const reload = useCallback(async () => {
    setList((s) => ({ ...s, status: "loading" }));
    try {
      const reports = await fetchBranchInspections();
      if (mounted.current) setList({ status: "ready", reports: sortNewestFirst(reports) });
    } catch {
      if (mounted.current) setList({ status: "error", reports: [] });
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    reload();
    return () => {
      mounted.current = false;
    };
  }, [reload]);

  const branches = useMemo(() => branchesOf(list.reports), [list.reports]);
  const shown = useMemo(() => filterReports(list.reports, filters), [list.reports, filters]);
  const totals = useMemo(() => totalsOf(shown), [shown]);
  const setFilter = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const reportById = (id) => list.reports.find((r) => r.id === id) || null;
  const backToList = () => setScreen({ name: "list", id: "" });

  const editTarget = screen.name === "edit" ? reportById(screen.id) : null;
  if (editTarget) {
    return (
      <div style={S.page}>
        <div style={S.titleRow}>
          <div>
            <div style={S.kicker}>{tt("Branch inspection", "تفتيش الفرع")}</div>
            <h2 style={S.title}>{tt("Edit inspection report", "تعديل تقرير التفتيش")}</h2>
          </div>
        </div>
        <BranchInspectionForm
          key={editTarget.id}
          report={editTarget}
          onCancel={backToList}
          onSaved={() => {
            setNotice(tt("Report updated.", "تم تحديث التقرير."));
            backToList();
            reload();
          }}
        />
      </div>
    );
  }

  const openTarget = screen.name === "open" ? reportById(screen.id) : null;
  if (openTarget) {
    return (
      <ReportDetail
        report={openTarget}
        tt={tt}
        isAr={isAr}
        onBack={backToList}
        onEdit={() => setScreen({ name: "edit", id: openTarget.id })}
      />
    );
  }

  const hasReports = list.reports.length > 0;
  return (
    <div style={S.page}>
      <div style={S.titleRow}>
        <div>
          <div style={S.kicker}>{tt("Branch inspection", "تفتيش الفرع")}</div>
          <h2 style={S.title}>{tt("View inspection reports", "عرض تقارير التفتيش")}</h2>
        </div>
        <button type="button" style={S.btnGhost} onClick={reload} disabled={list.status === "loading"}>
          {tt("Reload", "تحديث")}
        </button>
      </div>

      {notice && <div style={S.okText}>{notice}</div>}

      <div style={S.filters}>
        <select
          value={filters.period}
          onChange={(e) => setFilter({ period: e.target.value })}
          style={{ ...S.input, maxWidth: 200 }}
          aria-label={tt("Period", "الفترة")}
        >
          {PERIODS.map((p) => (
            <option key={p.id} value={p.id}>
              {tt(p.en, p.ar)}
            </option>
          ))}
        </select>
        <select
          value={filters.branch}
          onChange={(e) => setFilter({ branch: e.target.value })}
          style={{ ...S.input, maxWidth: 200 }}
          aria-label={tt("Branch", "الفرع")}
        >
          <option value="">{tt("All branches", "كل الفروع")}</option>
          {branches.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <input
          value={filters.query}
          onChange={(e) => setFilter({ query: e.target.value })}
          placeholder={tt("Search findings, names, report no.", "بحث في الملاحظات والأسماء ورقم التقرير")}
          style={{ ...S.input, maxWidth: 320 }}
        />
        <label style={S.check}>
          <input
            type="checkbox"
            checked={filters.onlyOpen}
            onChange={(e) => setFilter({ onlyOpen: e.target.checked })}
          />
          {tt("Only reports with open findings", "التقارير التي فيها ملاحظات مفتوحة فقط")}
        </label>
      </div>

      <Tiles
        items={[
          [tt("Reports shown", "التقارير المعروضة"), totals.reports],
          [tt("Findings", "الملاحظات"), totals.findings],
          [tt("Open findings", "ملاحظات مفتوحة"), totals.open],
          [tt("High risk", "خطر عالٍ"), totals.high],
          [tt("Closed %", "نسبة الإغلاق"), `${totals.percentClosed}%`],
        ]}
      />

      {list.status === "error" && (
        <div style={S.errBox}>
          {tt(
            "Could not load the reports. Check the connection, then try again.",
            "تعذّر تحميل التقارير. تحقّق من الاتصال ثم حاول مرة أخرى."
          )}
          <div>
            <button type="button" style={{ ...S.btnGhost, marginTop: 8 }} onClick={reload}>
              {tt("Try again", "حاول مرة أخرى")}
            </button>
          </div>
        </div>
      )}
      {list.status === "loading" && !hasReports && <div style={S.emptyBox}>{tt("Loading…", "جارٍ التحميل…")}</div>}
      {list.status === "ready" && !hasReports && (
        <div style={S.emptyBox}>
          {tt(
            "No inspection reports yet. Use New Inspection Report to record the first one.",
            "لا توجد تقارير تفتيش بعد. استخدم «إدخال تقرير تفتيش» لتسجيل أول تقرير."
          )}
        </div>
      )}
      {hasReports && shown.length === 0 && (
        <div style={S.emptyBox}>{tt("No reports match these filters.", "لا توجد تقارير تطابق هذه الفلاتر.")}</div>
      )}
      {shown.length > 0 && (
        <ReportTable
          rows={shown}
          tt={tt}
          onOpen={(id) => {
            setNotice("");
            setScreen({ name: "open", id });
          }}
          onEdit={(id) => {
            setNotice("");
            setScreen({ name: "edit", id });
          }}
        />
      )}
    </div>
  );
}
