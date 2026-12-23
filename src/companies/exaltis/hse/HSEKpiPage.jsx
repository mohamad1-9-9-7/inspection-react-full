// src/companies/exaltis/hse/HSEKpiPage.jsx
// KPI page for EXALTIS HSE: LTIFR and TRIR for a year, worked out from the monthly
// safety reports (the Monthly Safety Report form in hseConfigsB.js).
import React, { useEffect, useState } from "react";
import { usePageLang } from "../../../utils/pageLang";
import { S } from "../inspection/branchInspectionStyles";
import { fetchRecords } from "./hseRecordApi";
import { HSE_MONTHLY_TYPE } from "./hseConfigsB";
import { monthHeaders, monthlyTotals, ratesOf } from "./hseRecordModel";

const rate = (n) => (n == null ? "—" : n.toFixed(2));

export default function HSEKpiPage() {
  const isAr = usePageLang() === "ar";
  const tt = (en, ar) => (isAr ? ar : en);
  const [records, setRecords] = useState(null);
  const [error, setError] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));

  useEffect(() => {
    let alive = true;
    fetchRecords(HSE_MONTHLY_TYPE)
      .then((list) => {
        if (alive) setRecords(list);
      })
      .catch((err) => {
        if (alive) setError(err?.message || String(err));
      });
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <div style={S.errBox}>{tt(`Could not load the monthly reports (${error}).`, `تعذّر تحميل التقارير الشهرية (${error}).`)}</div>;
  if (records === null) return <div style={S.emptyBox}>{tt("Loading…", "جارٍ التحميل…")}</div>;
  if (!records.length) {
    return (
      <div style={S.emptyBox}>
        {tt("No monthly safety report yet. Fill in the Monthly Safety Report first.", "لا يوجد تقرير شهري للسلامة بعد. ابدأ بتعبئة التقرير الشهري للسلامة.")}
      </div>
    );
  }

  const years = [...new Set(records.map((r) => String(r.payload?.header?.date || "").slice(0, 4)))]
    .filter((y) => /^\d{4}$/.test(y))
    .sort()
    .reverse();
  const shownYears = years.includes(year) ? years : [year, ...years];
  const totals = monthlyTotals(records, year);
  const months = monthHeaders(records, year);

  const tiles = [
    [tt("Months reported", "أشهر مُبلّغ عنها"), totals.months],
    [tt("Man-hours", "ساعات العمل"), totals.manhours],
    [tt("Lost-time injuries (LTI)", "إصابات بفقد وقت العمل"), totals.lti],
    [tt("Recordable injuries", "الإصابات القابلة للتسجيل"), totals.recordable],
    ["LTIFR", rate(totals.ltifr)],
    ["TRIR", rate(totals.trir)],
  ];

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={S.toolbar}>
        <span style={S.fieldLabel}>{tt("Year", "السنة")}</span>
        <select style={{ ...S.input, minWidth: 120 }} value={year} onChange={(e) => setYear(e.target.value)}>
          {shownYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
      <div style={S.kpiRow}>
        {tiles.map(([label, value]) => (
          <div key={label} style={S.kpi}>
            <span style={S.kpiLabel}>{label}</span>
            <span style={S.kpiValue}>{value}</span>
          </div>
        ))}
      </div>
      <p style={S.note}>
        {tt(
          "LTIFR = LTI × 1,000,000 ÷ man-hours. TRIR = recordable injuries × 200,000 ÷ man-hours.",
          "LTIFR = إصابات بفقد وقت العمل × 1,000,000 ÷ ساعات العمل. TRIR = الإصابات القابلة للتسجيل × 200,000 ÷ ساعات العمل."
        )}
      </p>
      {!months.length ? (
        <div style={S.emptyBox}>{tt(`No monthly reports for ${year}.`, `لا توجد تقارير شهرية لسنة ${year}.`)}</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>{tt("Month", "الشهر")}</th>
                <th style={S.th}>{tt("Man-hours", "ساعات العمل")}</th>
                <th style={S.th}>LTI</th>
                <th style={S.th}>{tt("Recordable", "قابلة للتسجيل")}</th>
                <th style={S.th}>LTIFR</th>
                <th style={S.th}>TRIR</th>
              </tr>
            </thead>
            <tbody>
              {months.map((h) => {
                const r = ratesOf({ manhours: h.manhours, lti: h.lti, recordable: h.recordable });
                return (
                  <tr key={h.date}>
                    <td style={S.td}>{String(h.date).slice(0, 7)}</td>
                    <td style={S.td}>{h.manhours || "—"}</td>
                    <td style={S.td}>{h.lti || "0"}</td>
                    <td style={S.td}>{h.recordable || "0"}</td>
                    <td style={S.td}>{rate(r.ltifr)}</td>
                    <td style={S.td}>{rate(r.trir)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
