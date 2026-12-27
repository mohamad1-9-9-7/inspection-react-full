// src/pages/monitor/branches/ftr1/FTR1FoodTastingView.jsx
// FTR 1 — Food Tasting Record viewer: date tree, one sheet per day, the
// tasters' ratings (one record per taster, VOTE_TYPE), the day's QR,
// edit (PUT by id, keeps the reference number), delete, PDF.
// EN / AR follows the account language.
import React, { useEffect, useMemo, useRef, useState } from "react";
import API_BASE from "../../../../config/api";
import { useLangState } from "../../../../utils/appLang";
import SignatureName from "../../../shared/SignatureName";
import CreatorBadge from "./CreatorBadge";
import TastingQrPanel from "./TastingQrPanel";
import { canDelete } from "../../../../utils/perms";
import { listReportDates, listReports, getReportById, getReportRowByDate, reportDateOf } from "../_shared/reportApi";
import { DateTreeSidebar } from "../_shared/branchViewKit";
import "../../../shared/EmailSendModal";
import { escapeHtml } from "../../../shared/emailReportUtils";
import {
  tastingSite, TASTING_DOC_NO, TASTING_TITLE,
  RECEIVED_DAYS, SENSES, senseName, senseOptions, senseLabel, tastingResult, avgScore, scoreColor,
  productKey, dmy, t, MAX_TASTING_PHOTOS,
} from "./ftr1Tasting";
import { notify } from '../../../../utils/notify';
import { useReportFormRef } from "../_shared/reportRules";
import { RowPhotosInput, RowPhotoThumbs, photosOf } from "../pos19/_shared/rowPhotos";

const getId = (r) => r?.id || r?._id || r?.payload?.id || r?.payload?._id;

const requirePassword = (ar, actionLabel) => {
  const pwd = window.prompt(ar ? "أدخل كلمة السر:" : `Enter password to ${actionLabel}:`);
  if (pwd === null) return false;
  if (pwd.trim() !== "9999") { notify(ar ? "❌ كلمة السر خاطئة." : "❌ Wrong password."); return false; }
  return true;
};

const fmtTime = (iso) => {
  const d = iso ? new Date(iso) : null;
  if (!d || isNaN(d)) return "";
  try { return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" }); } catch { return ""; }
};

/* site = a key of TASTING_SITES ("ftr1", "ftr2"): FTR 2 renders this same viewer. */
export default function FTR1FoodTastingView({ site = "ftr1" }) {
  const S = tastingSite(site);
  const TYPE = S.type;
  /* Form number: Settings → Report rules for this tasting type, else the default. */
  const DOC_NO = useReportFormRef(TYPE, TASTING_DOC_NO);
  const VOTE_TYPE = S.voteType;
  const BRANCH = S.branchName;
  const [lang] = useLangState("en");
  const ar = lang === "ar";
  const T = t(ar, { b: S.code });

  const [reports, setReports] = useState([]);
  const [selected, setSelected] = useState(null);
  const [votes, setVotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [, setEmailOpen] = useState(false);
  const reportRef = useRef(null);

  async function fetchReports() {
    setLoading(true);
    try {
      setReports(await listReportDates(TYPE));
      setEditMode(false);
      setDraft(null);
    } catch (e) {
      console.error(e);
      notify(ar ? "⚠️ تعذّر جلب البيانات من السيرفر." : "⚠️ Failed to fetch data from server.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { fetchReports(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function openRow(row) {
    setLoadingReport(true);
    try {
      const id = getId(row);
      let full = id ? await getReportById(id) : null;
      if (!full) full = await getReportRowByDate(TYPE, reportDateOf(row));
      setSelected(full);
    } finally {
      setLoadingReport(false);
    }
  }

  const p = selected?.payload || {};
  const day = String(p.reportDate || "").slice(0, 10);

  // Every taster record of the open day.
  async function loadVotes(d) {
    if (!d) { setVotes([]); return; }
    try {
      const rows = await listReports(VOTE_TYPE, { from: d, to: d });
      setVotes(rows.map((r) => r?.payload || {}).filter((v) => v.date === d)
        .sort((a, b) => String(a.ratedAt || "").localeCompare(String(b.ratedAt || ""))));
    } catch (e) {
      console.error(e);
      setVotes([]);
    }
  }
  useEffect(() => { loadVotes(day); }, [day]);

  const treeItems = useMemo(() => reports
    .map((r) => {
      const iso = reportDateOf(r);
      return { key: getId(r) || iso, dateISO: iso, label: dmy(iso) || "No date", data: r };
    })
    .filter((it) => /^\d{4}-\d{2}-\d{2}$/.test(it.dateISO)), [reports]);

  // Open the newest sheet on arrival instead of an empty panel.
  const autoOpenedRef = useRef(false);
  useEffect(() => {
    if (autoOpenedRef.current || loading || selected || !treeItems.length) return;
    autoOpenedRef.current = true;
    const newest = treeItems.reduce((a, b) => (b.dateISO > a.dateISO ? b : a), treeItems[0]);
    openRow(newest.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [treeItems, loading, selected]);

  const cur = editMode ? draft : p;
  const entries = Array.isArray(cur?.entries) ? cur.entries : [];
  const accepted = entries.filter((e) => tastingResult(e).key === "accept").length;
  const rejected = entries.filter((e) => tastingResult(e).key === "reject").length;

  // Tasters' average per product (over every taster who scored it).
  const panelAvg = useMemo(() => {
    const acc = new Map();
    votes.forEach((v) => (v.ratings || []).forEach((r) => {
      const a = avgScore(r.scores);
      if (a == null) return;
      const k = r.key || productKey(r.itemCode, r.productName);
      const x = acc.get(k) || { sum: 0, n: 0 };
      acc.set(k, { sum: x.sum + a, n: x.n + 1 });
    }));
    return new Map([...acc].map(([k, x]) => [k, { avg: x.sum / x.n, n: x.n }]));
  }, [votes]);

  const startEdit = () => {
    if (!selected || !requirePassword(ar, "edit this report")) return;
    setDraft({ ...p, entries: (p.entries || []).map((e) => ({ ...e })) });
    setEditMode(true);
  };
  const cancelEdit = () => { setEditMode(false); setDraft(null); };
  const updateDraftRow = (i, key, val) =>
    setDraft((prev) => ({ ...prev, entries: prev.entries.map((e, j) => (j === i ? { ...e, [key]: val } : e)) }));

  async function saveEdit() {
    if (!draft || !selected || busy) return;
    const bad = [];
    draft.entries.forEach((e, i) => {
      const row = ar ? `سطر ${i + 1}` : `Row ${i + 1}`;
      const res = tastingResult(e);
      if (!String(e.time || "").trim()) bad.push(ar ? `${row}: أدخل وقت التذوق.` : `${row}: enter the tasting time.`);
      if (!res.key) bad.push(ar ? `${row}: حدّد الفحوصات الخمسة.` : `${row}: mark all five checks.`);
      if (res.key === "reject" && !String(e.correctiveAction || "").trim())
        bad.push(ar ? `${row}: مرفوض — اكتب الإجراء التصحيحي.` : `${row}: rejected — write the corrective action.`);
    });
    if (bad.length) return notify((ar ? "⚠️ يرجى التصحيح:\n\n- " : "⚠️ Please fix:\n\n- ") + bad.join("\n- "));
    const payload = { ...draft, entries: draft.entries.map((e) => ({ ...e, result: tastingResult(e).key })), savedAt: Date.now() };
    try {
      setBusy(true);
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(getId(selected))}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reporter: S.key, type: TYPE, payload }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSelected((s) => ({ ...s, payload }));
      setEditMode(false);
      setDraft(null);
      notify(ar ? "✅ تم حفظ التعديلات." : "✅ Changes saved.");
    } catch (e) {
      console.error(e);
      notify((ar ? "❌ فشل حفظ التعديلات.\n" : "❌ Failed to save changes.\n") + (e?.message || ""));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!selected || !requirePassword(ar, "delete this report")) return;
    if (!window.confirm(ar ? "هل أنت متأكد من حذف هذا التقرير؟" : "Are you sure you want to delete this report?")) return;
    try {
      const res = await fetch(`${API_BASE}/api/reports/${encodeURIComponent(getId(selected))}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      notify(ar ? "✅ تم حذف التقرير." : "✅ Report deleted.");
      setSelected(null);
      autoOpenedRef.current = false;
      fetchReports();
    } catch (e) {
      console.error(e);
      notify(ar ? "⚠️ فشل حذف التقرير." : "⚠️ Failed to delete report.");
    }
  }

  /* One PDF builder for the download button and the e-mail attachment. */
  async function renderPdf() {
    const node = reportRef.current;
    if (!node) return null;
    const { renderNodeToPdf } = await import("../../../../utils/nodeToPdf");
    const hidden = node.querySelectorAll(".no-pdf");
    hidden.forEach((el) => { el.dataset.prev = el.style.display; el.style.display = "none"; });
    /* The product table is wider than the screen panel and scrolls sideways, so
       the capture cut its last column (Checked by). Unclip it for the capture. */
    const scrollers = [...node.querySelectorAll("[data-pdf-unclip]")];
    scrollers.forEach((el) => { el.dataset.prevOv = el.style.overflowX; el.style.overflowX = "visible"; });
    const prevW = node.style.width;
    node.style.width = `${Math.max(node.scrollWidth, ...scrollers.map((el) => el.scrollWidth + 4))}px`;
    try {
      /* Was: one PNG at scale 3 squeezed onto a single A4 page — ~45 MB and the
         top of the sheet cut off when the page was scrolled. Now: scale 2,
         JPEG pages, split over as many A4 pages as the report needs, and the
         capture ignores the window's scroll position. */
      return await renderNodeToPdf(node, {
        orientation: "l",
        margin: 18,
        scale: 2,
        quality: 0.82,
        // Pages fill the full width; a page only ends where a section or a
        // taster's block starts, never inside one.
        breakSelector: "[data-pdf-break]",
        canvasOptions: {
          scrollX: -window.scrollX,
          scrollY: -window.scrollY,
          windowWidth: node.scrollWidth,
          windowHeight: node.scrollHeight,
        },
      });
    } finally {
      hidden.forEach((el) => { el.style.display = el.dataset.prev || ""; });
      scrollers.forEach((el) => { el.style.overflowX = el.dataset.prevOv || ""; });
      node.style.width = prevW;
    }
  }
  const pdfName = () => `${S.code.replace(/\s+/g, "")}_FoodTasting_${day || "report"}.pdf`;

  async function handleExportPDF() {
    const pdf = await renderPdf();
    if (pdf) pdf.save(pdfName());
  }

  /* E-mail: the same shared modal the other reports use (recipients, templates,
     server send / Outlook / WhatsApp, /api/email-history audit). The PDF is the
     report on screen, so it is generated while this view stays mounted. */
useMemo(() => (selected ? {
    ...p,
    reportDate: day,
    _rows: (Array.isArray(p.entries) ? p.entries : []).map((e) => {
      const pa = panelAvg.get(productKey(e.itemCode, e.productName));
      return {
        product: [e.itemCode, e.productName].filter(Boolean).join(" — ") || "—",
        result: tastingResult(e, ar).label || "—",
        panel: pa ? `${pa.avg.toFixed(1)} / 5 (${pa.n})` : "—",
        remarks: e.remarks || "",
      };
    }),
    _accepted: accepted,
    _rejected: rejected,
    _tasters: votes.length,
  } : null), [selected, p, day, panelAvg, accepted, rejected, votes.length, ar]);
useMemo(() => {
    const title = `${T("title")} — ${S.code}`;
    const head = [T("product"), T("result"), T("panelAvg"), T("remarks")];
    return {
      reportTitle: title,
      reportType: TYPE,
      allowServerSend: true,
      getSubject: (rep) => `${title} — ${dmy(rep?.reportDate)}${rep?.refNo ? ` (${rep.refNo})` : ""}`,
      generatePdf: async () => {
        const pdf = await renderPdf();
        if (!pdf) return null;
        return { blob: pdf.output("blob"), filename: pdfName() };
      },
      buildHtml: (rep, { note, intro, includeTable } = {}) => {
        const rows = rep?._rows || [];
        const para = (x) => (x ? `<p style="white-space:pre-wrap;margin:0 0 12px">${escapeHtml(x)}</p>` : "");
        const table = includeTable === false || !rows.length ? "" :
          `<table style="border-collapse:collapse;font-size:13px;margin-top:8px" dir="${ar ? "rtl" : "ltr"}">
            <tr>${head.map((h) => `<th style="border:1px solid #cbd5e1;background:#e0e7ff;padding:6px 8px">${escapeHtml(h)}</th>`).join("")}</tr>
            ${rows.map((r) => `<tr>${[r.product, r.result, r.panel, r.remarks].map((c) => `<td style="border:1px solid #cbd5e1;padding:6px 8px">${escapeHtml(c)}</td>`).join("")}</tr>`).join("")}
          </table>`;
        return `<div dir="${ar ? "rtl" : "ltr"}" style="font-family:Arial,sans-serif;color:#0f172a">
          ${para(intro)}
          <p style="margin:0 0 8px"><b>${escapeHtml(title)}</b> — ${escapeHtml(dmy(rep?.reportDate))}</p>
          <p style="margin:0 0 8px">${escapeHtml(T("accepted"))}: ${rep?._accepted || 0} · ${escapeHtml(T("rejected"))}: ${rep?._rejected || 0} · ${escapeHtml(T("tasters"))}: ${rep?._tasters || 0}</p>
          ${table}
          ${para(note)}
        </div>`;
      },
      buildText: (rep, { note, pdfUrl, intro } = {}) => [
        intro || "",
        `${title} — ${dmy(rep?.reportDate)}`,
        `${T("accepted")}: ${rep?._accepted || 0} · ${T("rejected")}: ${rep?._rejected || 0} · ${T("tasters")}: ${rep?._tasters || 0}`,
        ...(rep?._rows || []).map((r) => `• ${r.product}: ${r.result} · ${r.panel}`),
        note || "",
        pdfUrl ? `PDF: ${pdfUrl}` : "",
      ].filter(Boolean).join("\n"),
      getImages: () => [],
      getCertificate: () => null,
      getSummary: (rep) => ({
        fields: [
          { label: T("reportDate"), value: dmy(rep?.reportDate) },
          { label: T("accepted"), value: String(rep?._accepted || 0) },
          { label: T("rejected"), value: String(rep?._rejected || 0) },
          { label: T("tasters"), value: String(rep?._tasters || 0) },
        ],
      }),
      getDefaultTo: () => [],
      getDefaultCc: () => [],
      getReportDate: (rep) => rep?.reportDate || null,
      getReportRef: (rep) => rep?.refNo || (rep?.reportDate ? `FTR1 tasting ${rep.reportDate}` : null),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ar, day]);
  const options = senseOptions(ar);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "280px minmax(0, 1fr)", gap: "1rem", alignItems: "start", direction: "ltr" }}>
      <DateTreeSidebar
        title={ar ? "🗓️ التقارير المحفوظة" : "🗓️ Saved Reports"}
        items={treeItems}
        activeKey={getId(selected) || null}
        onPick={(it) => { openRow(it.data); cancelEdit(); }}
        loading={loading}
        emptyText={ar ? "لا توجد تقارير" : "No reports"}
      />

      <div dir={ar ? "rtl" : "ltr"} style={{ minWidth: 0, background: "#eef3f8", padding: "1.5rem", borderRadius: 14, boxShadow: "0 4px 18px #d2b4de44" }}>
        {loadingReport ? (
          <p>⏳ {T("loading")}</p>
        ) : !selected ? (
          <p>{ar ? "📅 اختر تاريخاً من القائمة لفتح تقريره." : "📅 Pick a date from the list to open its report."}</p>
        ) : (
          <div ref={reportRef}>
            <div className="no-pdf" style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", padding: "0 0 12px", flexWrap: "wrap" }}>
              {!editMode && <button onClick={startEdit} style={btn("#8b5cf6")}>✏️ {ar ? "تعديل" : "Edit"}</button>}
              {editMode && (
                <>
                  <button onClick={saveEdit} disabled={busy} style={btn("#22c55e")}>{busy ? T("saving") : (ar ? "💾 حفظ التعديلات" : "💾 Save Changes")}</button>
                  <button onClick={cancelEdit} style={btn("#ef4444")}>✖ {ar ? "إلغاء" : "Cancel"}</button>
                </>
              )}
              {canDelete("daily") && (
                <button onClick={handleDelete} style={btn("#c0392b")} data-delete-action="true">🗑 {ar ? "حذف" : "Delete"}</button>
              )}
              <button onClick={handleExportPDF} style={btn("#27ae60")}>⬇ PDF</button>
              {!editMode && <button onClick={() => setEmailOpen(true)} style={btn("#2563eb")}>📧 {ar ? "إرسال بالإيميل" : "Send by e-mail"}</button>}
              <button onClick={() => { fetchReports(); loadVotes(day); }} style={btn("#16a34a")} disabled={loading}>⟳ {ar ? "تحديث" : "Refresh"}</button>
            </div>

            <div className="no-pdf"><TastingQrPanel date={day} ar={ar} site={site} /></div>

            {/* Document-control header stays English (the controlled form's identity). */}
            <table dir="ltr" style={topTable}>
              <tbody>
                <tr>
                  <td rowSpan={4} style={{ ...tdHeader, width: 140, textAlign: "center" }}>
                    <div style={{ fontWeight: 900, color: "#a00", fontSize: 14, lineHeight: 1.2 }}>AL<br />MAWASHI</div>
                  </td>
                  <td style={tdHeader}><b>Document Title:</b> {TASTING_TITLE}</td>
                  <td style={tdHeader}><b>Document No:</b> {p.documentNo || DOC_NO}</td>
                </tr>
                <tr>
                  <td style={tdHeader}><b>Issue Date:</b> 18/12/2026</td>
                  <td style={tdHeader}><b>Revision No:</b> 0</td>
                </tr>
                <tr>
                  <td style={tdHeader}><b>Area:</b> QA</td>
                  <td style={tdHeader}><b>Issued by:</b> MOHAMAD ABDULLAH</td>
                </tr>
                <tr>
                  <td style={tdHeader}><b>Controlling Officer:</b> Quality Controller</td>
                  <td style={tdHeader}><b>Approved by:</b> Hussam O. Sarhan</td>
                </tr>
              </tbody>
            </table>

            <div style={band1}>TRANS EMIRATES LIVESTOCK MEAT TRADING LLC</div>
            <div style={band2}>{T("title")} — {dmy(day)}</div>

            <div style={rulesBox}>
              <div>{T("directionBody", { n: RECEIVED_DAYS })}</div>
              {p.receivedWindow?.from && (
                <div style={{ marginTop: 4, fontWeight: 700 }}>
                  📦 {dmy(p.receivedWindow.from)} – {dmy(p.receivedWindow.to)}
                </div>
              )}
              <div style={{ marginTop: 6 }}><b>{T("limit")}:</b> {T("limitBody")}</div>
              <div style={{ marginTop: 8, display: "flex", gap: 10, flexWrap: "wrap" }}>
                <span style={pill("#dcfce7", "#166534")}>{T("accepted")}: {accepted}</span>
                <span style={pill("#fee2e2", "#991b1b")}>{T("rejected")}: {rejected}</span>
                <span style={pill("#e0f2fe", "#075985")}>👥 {T("tasters")}: {votes.length}</span>
              </div>
            </div>

            <div data-pdf-unclip style={{ overflowX: "auto" }}>
              <table style={gridTable}>
                <thead>
                  <tr>
                    <th style={thW(36)}>#</th>
                    <th style={thW(75)}>{T("time")}</th>
                    <th style={thW(240)}>{T("product")}</th>
                    <th style={thW(95)}>{T("receivedOn")}</th>
                    <th style={thW(75)}>{T("temp")}</th>
                    {SENSES.map((s) => <th key={s.key} style={thW(editMode ? 110 : 80)}>{senseName(s, ar)}</th>)}
                    <th style={thW(90)}>{T("result")}</th>
                    <th style={thW(95)}>{T("panelAvg")}</th>
                    <th style={thW(160)}>{T("remarks")}</th>
                    <th style={thW(190)}>{T("corrective")}</th>
                    <th style={thW(editMode ? 340 : 160)}>📷 {T("photos")}</th>
                    <th style={thW(140)}>Checked by</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e, i) => {
                    const res = tastingResult(e, ar);
                    const pa = panelAvg.get(productKey(e.itemCode, e.productName));
                    return (
                      <tr key={i} style={{ background: res.key === "reject" ? "#fff5f5" : undefined }}>
                        <td style={tdC}>{i + 1}</td>
                        <td style={tdC}>
                          {editMode
                            ? <input type="time" value={e.time || ""} onChange={(ev) => updateDraftRow(i, "time", ev.target.value)} style={input} />
                            : (e.time || "")}
                        </td>
                        <td style={tdL}>{[e.itemCode, e.productName].filter(Boolean).join(" — ")}</td>
                        <td style={tdC}>{dmy(e.receivedOn)}</td>
                        <td style={tdC}>
                          {editMode
                            ? <input type="number" step="0.1" value={e.temp || ""} onChange={(ev) => updateDraftRow(i, "temp", ev.target.value)} style={input} placeholder="°C" />
                            : (e.temp || "")}
                        </td>
                        {SENSES.map((s) => (
                          <td key={s.key} style={{ ...tdC, color: e[s.key] === "nok" ? "#b91c1c" : "#166534", fontWeight: 800 }}>
                            {editMode ? (
                              <select value={e[s.key] || ""} onChange={(ev) => updateDraftRow(i, s.key, ev.target.value)} style={input}>
                                {options.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
                              </select>
                            ) : senseLabel(e[s.key])}
                          </td>
                        ))}
                        <td style={tdC}>
                          <span style={{ display: "inline-block", padding: "2px 10px", borderRadius: 999, background: res.bg, color: res.color, fontWeight: 800 }}>{res.label}</span>
                        </td>
                        <td style={{ ...tdC, color: scoreColor(pa?.avg ?? null), fontWeight: 900 }}>
                          {pa ? `${pa.avg.toFixed(1)} / 5` : "—"}
                          {pa && <div style={{ fontSize: 10, color: "#64748b", fontWeight: 600 }}>👥 {pa.n}</div>}
                        </td>
                        <td style={tdL}>
                          {editMode
                            ? <input value={e.remarks || ""} onChange={(ev) => updateDraftRow(i, "remarks", ev.target.value)} style={input} />
                            : (e.remarks || "")}
                        </td>
                        <td style={tdL}>
                          {editMode
                            ? <input value={e.correctiveAction || ""} onChange={(ev) => updateDraftRow(i, "correctiveAction", ev.target.value)} style={input} />
                            : (e.correctiveAction || "")}
                        </td>
                        <td style={tdC}>
                          {editMode
                            ? <RowPhotosInput value={e.photos} onChange={(urls) => updateDraftRow(i, "photos", urls)} ar={ar} purpose="tasting_photo" max={MAX_TASTING_PHOTOS} />
                            : <RowPhotoThumbs photos={photosOf(e.photos)} />}
                        </td>
                        <td style={tdL}>{e.checkedBy || ""}</td>
                      </tr>
                    );
                  })}
                  {!entries.length && (
                    <tr><td colSpan={12 + SENSES.length} style={{ ...tdC, fontStyle: "italic" }}>—</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Tasters' ratings: one block per taster */}
            <div style={{ marginTop: 14 }} data-pdf-break="">
              <div style={{ fontWeight: 900, fontSize: 16, marginBottom: 8 }}>👥 {T("tasters")} ({votes.length})</div>
              {!votes.length ? (
                <div style={{ ...rulesBox, marginBottom: 0 }}>{T("noTasters")}</div>
              ) : (
                <div data-pdf-unclip style={{ overflowX: "auto" }}>
                  <table style={gridTable}>
                    <thead>
                      <tr>
                        <th style={thW(170)}>{T("taster")}</th>
                        <th style={thW(90)}>{T("empNo")}</th>
                        <th style={thW(75)}>{T("ratedAt")}</th>
                        <th style={thW(220)}>{T("product")}</th>
                        {SENSES.map((s) => <th key={s.key} style={thW(70)}>{senseName(s, ar)}</th>)}
                        <th style={thW(80)}>{T("average")}</th>
                        <th style={thW(200)}>{T("comment")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {votes.flatMap((v, vi) => {
                        const ratings = v.ratings || [];
                        return ratings.map((r, ri) => {
                          const a = avgScore(r.scores);
                          /* Background on the cells, not the <tr>: the PDF capture
                             paints each later row's background over the taster's
                             rowSpan cells, which left name / number / time blank. */
                          const bg = vi % 2 ? "#f8fafc" : "#fff";
                          return (
                            <tr key={`${vi}-${ri}`} data-pdf-break={ri === 0 ? "" : undefined}>
                              {ri === 0 && (
                                <>
                                  <td rowSpan={ratings.length} style={{ ...tdL, background: bg, fontWeight: 800 }}>{v.name}</td>
                                  <td rowSpan={ratings.length} style={{ ...tdC, background: bg }}>{v.empNo}</td>
                                  <td rowSpan={ratings.length} style={{ ...tdC, background: bg }}>{fmtTime(v.ratedAt)}</td>
                                </>
                              )}
                              <td style={{ ...tdL, background: bg }}>{[r.itemCode, r.productName].filter(Boolean).join(" — ")}</td>
                              {SENSES.map((s) => (
                                <td key={s.key} style={{ ...tdC, background: bg, color: scoreColor(r.scores?.[s.key] ?? null), fontWeight: 800 }}>{r.scores?.[s.key] ?? ""}</td>
                              ))}
                              <td style={{ ...tdC, background: bg, color: scoreColor(a), fontWeight: 900 }}>{a == null ? "" : a.toFixed(1)}</td>
                              <td style={{ ...tdL, background: bg }}>{r.comment || ""}</td>
                            </tr>
                          );
                        });
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div dir="ltr" style={signRow} data-pdf-break="">
              {p.createdBy ? <CreatorBadge name={p.createdBy} empNo={p.createdByEmpNo} /> : null}
              <div>Verified By:- <SignatureName name={p.verifiedBy} underline={false} inline /></div>
              <div>Branch:- <span style={{ fontWeight: 500 }}>{p.branch || BRANCH}</span></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* === Styles (same family as the Cooking Temperature Log viewer) === */
const topTable = { width: "100%", borderCollapse: "collapse", marginBottom: 8, fontSize: "0.9rem", border: "1px solid #9aa4ae", background: "#f8fbff" };
const tdHeader = { border: "1px solid #9aa4ae", padding: "6px 8px", verticalAlign: "middle" };
const band1 = { textAlign: "center", background: "#bfc7cf", color: "#2c3e50", fontWeight: 700, padding: "6px 4px", border: "1px solid #9aa4ae", borderTop: "none" };
const band2 = { textAlign: "center", background: "#dde3e9", color: "#2c3e50", fontWeight: 700, padding: "6px 4px", border: "1px solid #9aa4ae", borderTop: "none", marginBottom: 8 };
const rulesBox = { border: "1px solid #9aa4ae", background: "#f1f5f9", padding: "8px 10px", fontSize: "0.92rem", marginBottom: 10, lineHeight: 1.6 };
const gridTable = { width: "100%", borderCollapse: "collapse", border: "1px solid #9aa4ae", background: "#ffffff", tableLayout: "fixed" };
const thCell = { border: "1px solid #9aa4ae", padding: "6px 6px", textAlign: "center", background: "#e0e6ed", fontWeight: 700, fontSize: "0.9rem" };
/* globals.css wipes <col> widths — widths sit on the header cells. */
const thW = (w) => ({ ...thCell, width: w, minWidth: w, maxWidth: w });
const tdC = { border: "1px solid #9aa4ae", padding: "6px 6px", textAlign: "center", color: "#2c3e50", fontWeight: 600 };
const tdL = { border: "1px solid #9aa4ae", padding: "6px 6px", textAlign: "start", wordBreak: "break-word" };
const signRow = { display: "flex", justifyContent: "space-between", marginTop: 12, fontWeight: 700, gap: 12, flexWrap: "wrap" };
const btn = (bg) => ({ padding: "6px 12px", borderRadius: 6, background: bg, color: "#fff", fontWeight: 600, border: "none", cursor: "pointer" });
const input = { width: "100%", boxSizing: "border-box", border: "1px solid #cbd5e1", borderRadius: 6, padding: "4px 6px" };
const pill = (bg, color) => ({ background: bg, color, borderRadius: 999, padding: "2px 12px", fontWeight: 800 });
