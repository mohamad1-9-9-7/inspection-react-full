// src/pages/haccp and iso/HalalAssurance/LabReportsPanel.jsx
// IHC item 19 — product test reports from an accredited (ISO/IEC 17025) lab,
// e.g. pork DNA / meat species. Each report is one PDF or a few photos.
//
// Files go to the server's /api/images (Cloudinary) — only the URLs are kept,
// in `labReports` inside the halal team record (HALAL_TEAM_TYPE), so they save
// through the same POST-then-PUT :id path as the team and the meetings.
import React, { useRef, useState } from "react";
import API_BASE from "../../../config/api";
import { Btn, Panel, Field, Pill, Note, Modal } from "../_shared/pageKit";

const MAX_MB = 15;

const TXT = {
  en: {
    title: "Accredited lab test reports", hint: "IHC item 19 — upload each report when the lab sends it (PDF, or photos of the pages).",
    add: "⬆ Upload report", none: "No lab report uploaded yet.", lab: "Laboratory", test: "Test / parameter",
    product: "Product / sample", sampleDate: "Sample date", reportNo: "Report no.", reportDate: "Report date",
    result: "Result", pass: "Pass — not detected", fail: "Fail — detected", pending: "Pending",
    file: "File (1 PDF or up to 10 photos)", choose: "Choose file…", uploading: "Uploading…", open: "Open", page: "Page",
    remove: "Remove", save: "💾 Save", confirmRemove: "Remove this lab report?",
    needFile: "Attach the report file first.", needLab: "Laboratory and report date are required.",
    mixErr: "Upload one PDF alone OR photos alone — not both.", tooBig: (n) => `${n} is larger than ${MAX_MB} MB.`,
    testHint: "e.g. Porcine DNA (PCR), meat species identification",
  },
  ar: {
    title: "تقارير الفحص من مختبر معتمد", hint: "البند 19 في قائمة IHC — ارفع كل تقرير عند وصوله من المختبر (PDF أو صور الصفحات).",
    add: "⬆ رفع تقرير", none: "لم يُرفع أي تقرير مختبر بعد.", lab: "المختبر", test: "الفحص / المعيار",
    product: "المنتج / العيّنة", sampleDate: "تاريخ العيّنة", reportNo: "رقم التقرير", reportDate: "تاريخ التقرير",
    result: "النتيجة", pass: "مطابق — غير مكتشف", fail: "غير مطابق — مكتشف", pending: "قيد الانتظار",
    file: "الملف (PDF واحد أو حتى 10 صور)", choose: "اختر ملفاً…", uploading: "جارٍ الرفع…", open: "فتح", page: "صفحة",
    remove: "إزالة", save: "💾 حفظ", confirmRemove: "إزالة تقرير المختبر هذا؟",
    needFile: "أرفق ملف التقرير أولاً.", needLab: "المختبر وتاريخ التقرير مطلوبان.",
    mixErr: "ارفع ملف PDF واحداً أو صوراً فقط — لا الاثنين معاً.", tooBig: (n) => `${n} أكبر من ${MAX_MB} ميغابايت.`,
    testHint: "مثال: DNA الخنزير (PCR)، تحديد نوع اللحم",
  },
};

const isPdf = (f) => String(f?.type || "").toLowerCase() === "application/pdf" || /\.pdf$/i.test(f?.name || "");

async function uploadOne(file) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("purpose", "halal_lab_report");
  const res = await fetch(`${API_BASE}/api/images`, { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  const url = data?.url || data?.secure_url || data?.optimized_url || "";
  if (!res.ok || !url) throw new Error(data?.error || `Upload failed (HTTP ${res.status})`);
  return url;
}

const RESULT_TONE = { pass: "green", fail: "red", pending: "amber" };

export default function LabReportsPanel({ team, lang, editable, onChange }) {
  const t = TXT[lang] || TXT.en;
  const fileRef = useRef(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const reports = [...(team.labReports || [])].sort((a, b) => String(b.reportDate).localeCompare(String(a.reportDate)));

  const blank = () => ({ lab: "", test: "", product: "", sampleDate: "", reportNo: "", reportDate: new Date().toISOString().slice(0, 10), result: "pass", files: [] });
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));

  const pick = async (fileList) => {
    const list = Array.from(fileList || []);
    if (!list.length) return;
    setErr("");
    const pdfs = list.filter(isPdf);
    if ((pdfs.length && pdfs.length !== list.length) || pdfs.length > 1) { setErr(t.mixErr); return; }
    const big = list.find((f) => f.size > MAX_MB * 1024 * 1024);
    if (big) { setErr(t.tooBig(big.name)); return; }
    const files = list.slice(0, 10);
    try {
      const out = [];
      for (let i = 0; i < files.length; i++) {
        setBusy(`${t.uploading} ${i + 1} / ${files.length}`);
        out.push({ url: await uploadOne(files[i]), name: files[i].name, pdf: isPdf(files[i]) });
      }
      setDraft((d) => ({ ...d, files: out }));
    } catch (e) {
      setErr(String(e?.message || e));
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = () => {
    if (!draft.files?.length) { setErr(t.needFile); return; }
    if (!draft.lab.trim() || !draft.reportDate) { setErr(t.needLab); return; }
    const list = team.labReports || [];
    const row = { ...draft, uploadedAt: draft.uploadedAt || new Date().toISOString() };
    const next = draft.id ? list.map((r) => (r.id === draft.id ? row : r)) : [...list, { ...row, id: `lab-${Date.now()}` }];
    onChange({ ...team, labReports: next });
    setDraft(null);
  };

  const remove = (r) => {
    if (!window.confirm(t.confirmRemove)) return;
    onChange({ ...team, labReports: (team.labReports || []).filter((x) => x.id !== r.id) });
  };

  return (
    <Panel title={`🧪 ${t.title}`} hint={t.hint}
      actions={editable && <Btn small kind="primary" onClick={() => { setErr(""); setDraft(blank()); }}>{t.add}</Btn>}>
      {reports.length === 0 && <Note>{t.none}</Note>}
      {reports.length > 0 && (
        <div className="pgk-tablewrap">
          <table className="pgk-table">
            <thead><tr><th>{t.reportDate}</th><th>{t.lab}</th><th>{t.test}</th><th>{t.product}</th><th>{t.result}</th><th className="pgk-noprint" /></tr></thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id}>
                  <td>{r.reportDate}{r.reportNo && <div style={{ color: "#64748b" }}>{r.reportNo}</div>}</td>
                  <td><b>{r.lab}</b></td>
                  <td>{r.test || "—"}</td>
                  <td>{r.product || "—"}{r.sampleDate && <div style={{ color: "#64748b" }}>{t.sampleDate}: {r.sampleDate}</div>}</td>
                  <td><Pill tone={RESULT_TONE[r.result] || "grey"}>{t[r.result] || r.result}</Pill></td>
                  <td className="pgk-noprint" style={{ whiteSpace: "nowrap" }}>
                    {(r.files || []).map((f, i) => (
                      <Btn key={f.url} small style={{ marginInlineEnd: 6 }} onClick={() => window.open(f.url, "_blank", "noopener")}>
                        {(r.files.length > 1 ? `${t.page} ${i + 1}` : t.open)}{f.pdf ? " 📄" : " 🖼️"}
                      </Btn>
                    ))}
                    {editable && <Btn small kind="danger" onClick={() => remove(r)}>{t.remove}</Btn>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!draft} title={t.add} onClose={() => !busy && setDraft(null)} lang={lang}
        actions={<Btn kind="ok" small onClick={save} disabled={!!busy}>{t.save}</Btn>}>
        {draft && (
          <div className="pgk-grid">
            <Field label={t.lab} required><input className="pgk-in" value={draft.lab} onChange={set("lab")} /></Field>
            <Field label={t.reportNo}><input className="pgk-in" value={draft.reportNo} onChange={set("reportNo")} /></Field>
            <Field label={t.test}><input className="pgk-in" value={draft.test} placeholder={t.testHint} onChange={set("test")} /></Field>
            <Field label={t.product}><input className="pgk-in" value={draft.product} onChange={set("product")} /></Field>
            <Field label={t.sampleDate}><input type="date" className="pgk-in" value={draft.sampleDate} onChange={set("sampleDate")} /></Field>
            <Field label={t.reportDate} required><input type="date" className="pgk-in" value={draft.reportDate} onChange={set("reportDate")} /></Field>
            <Field label={t.result}>
              <select className="pgk-in" value={draft.result} onChange={set("result")}>
                <option value="pass">{t.pass}</option>
                <option value="fail">{t.fail}</option>
                <option value="pending">{t.pending}</option>
              </select>
            </Field>
            <Field label={t.file} required wide>
              <div>
                <Btn small onClick={() => fileRef.current?.click()} disabled={!!busy}>{busy || t.choose}</Btn>
                <input ref={fileRef} type="file" accept="application/pdf,image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
                {(draft.files || []).map((f) => <div key={f.url} style={{ marginTop: 4 }}>{f.pdf ? "📄" : "🖼️"} {f.name}</div>)}
              </div>
            </Field>
            {err && <div style={{ gridColumn: "1 / -1" }}><Note error>{err}</Note></div>}
          </div>
        )}
      </Modal>
    </Panel>
  );
}
