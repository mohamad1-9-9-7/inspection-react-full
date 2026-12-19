// src/pages/settings/ArabicNamesTool.jsx
//
// 🔤 Arabic names for the whole catalog at once.
//   ⬇ Download — Excel: Code · English name · Arabic name (all products, or
//     only the ones still without an Arabic name)
//   ⬆ Import   — the same sheet back; a preview shows what changes, nothing is
//     written until "Apply". An EMPTY Arabic cell changes nothing (so a sheet
//     with a few rows filled is safe); to remove a name type a single "-".
//     Codes the catalog doesn't hold (e.g. recipe-only codes) are saved too
//     and counted apart, so the recipes still show them in Arabic.
// Names land in product_media.nameAr (utils/productMedia.setArabicNames), the
// one place every screen reads the Arabic name from (utils/productNames).

import React, { useMemo, useRef, useState } from "react";
import { nameArOf, setArabicNames } from "../../utils/productMedia";

const CSS = `
.ant-bg{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:1200;display:flex;align-items:center;justify-content:center;padding:16px}
.ant{background:#fff;border-radius:18px;width:min(640px,100%);max-height:90vh;overflow:auto;box-shadow:0 24px 60px rgba(2,6,23,.3)}
.ant h3{margin:0;padding:16px 20px;background:linear-gradient(135deg,#0369a1,#0ea5e9);color:#fff;border-radius:18px 18px 0 0}
.ant .bd{padding:16px 20px;display:flex;flex-direction:column;gap:12px}
.ant .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ant .muted{color:#64748b}
.ant table{width:100%;border-collapse:collapse}
.ant td,.ant th{border-bottom:1px solid #e2e8f0;padding:6px 8px;text-align:left}
.ant .ar{direction:rtl;text-align:right;font-weight:700}
.ant .old{color:#94a3b8;text-decoration:line-through}
.ant .bar{height:10px;border-radius:99px;background:#e2e8f0;overflow:hidden}
.ant .bar b{display:block;height:100%;background:#16a34a}
`;

export default function ArabicNamesTool({ rows, media, onDone, user, flash }) {
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState(null); // { changes:[{code,name,old,next}], unknown:n, rows:n }
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const have = useMemo(() => rows.filter((r) => nameArOf(media, r.code)).length, [rows, media]);

  const download = async (onlyMissing) => {
    const XLSX = await import("xlsx");
    const list = rows.filter((r) => !onlyMissing || !nameArOf(media, r.code));
    const aoa = [["Code", "English name", "Arabic name"], ...list.map((r) => [r.code, r.name, nameArOf(media, r.code)])];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 12 }, { wch: 48 }, { wch: 48 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Arabic names");
    XLSX.writeFile(wb, `Product names AR ${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const read = async (file) => {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" });
    const head = (aoa[0] || []).map((h) => String(h).trim().toLowerCase());
    const ci = head.findIndex((h) => h === "code" || h === "الكود");
    const ai = head.findIndex((h) => h.includes("arabic") || h.includes("عربي"));
    const ei = head.findIndex((h) => h.includes("english"));
    if (ci < 0 || ai < 0) throw new Error('The first row needs the columns "Code" and "Arabic name".');
    const byCode = new Map(rows.map((r) => [String(r.code).trim(), r]));
    const changes = [];
    let unknown = 0;
    aoa.slice(1).forEach((line) => {
      const code = String(line[ci] ?? "").trim();
      const raw = String(line[ai] ?? "").replace(/\s+/g, " ").trim();
      if (!code || !raw) return;
      const r = byCode.get(code);
      const next = raw === "-" ? "" : raw;
      const old = nameArOf(media, code);
      if (old === next) return;
      if (!r) unknown += 1;
      changes.push({ code, name: r ? r.name : String(ei >= 0 ? line[ei] : "").trim(), old, next, extra: !r });
    });
    return { changes, unknown, rows: aoa.length - 1 };
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try { setPlan(await read(f)); } catch (err) { flash(err?.message || String(err), true); }
  };

  const apply = async () => {
    if (!plan?.changes.length) return;
    setBusy(true);
    try {
      const names = Object.fromEntries(plan.changes.map((c) => [c.code, c.next]));
      const { map, changed } = await setArabicNames(names, user());
      onDone(map);
      flash(`✅ ${changed} Arabic name${changed === 1 ? "" : "s"} saved — every screen shows them now`);
      setPlan(null);
    } catch (err) {
      flash("Could not save: " + (err?.message || err), true);
    } finally { setBusy(false); }
  };

  const pct = rows.length ? Math.round((have / rows.length) * 100) : 0;

  return (
    <>
      <button type="button" className="b" onClick={() => setOpen(true)} title="Arabic names of the products — download, fill, import">
        🔤 Arabic names <small>{have}/{rows.length}</small>
      </button>
      {open && (
        <div className="ant-bg" onClick={(e) => { if (e.target === e.currentTarget && !busy) { setOpen(false); setPlan(null); } }}>
          <style>{CSS}</style>
          <div className="ant" role="dialog" aria-label="Arabic names">
            <h3>🔤 Arabic names</h3>
            <div className="bd">
              <div>
                <b>{have}</b> of <b>{rows.length}</b> products have an Arabic name ({pct}%).
                <div className="bar" style={{ marginTop: 6 }}><b style={{ width: `${pct}%` }} /></div>
              </div>
              <div className="muted">
                One name per product in each language: English is the catalog name, Arabic is set here or in the product window (✏️).
                Arabic accounts see it in the recipes and everywhere the product is shown.
              </div>
              {!plan && (
                <>
                  <div className="row">
                    <button type="button" className="b" onClick={() => download(true)}>⬇ Download — only missing ({rows.length - have})</button>
                    <button type="button" className="b" onClick={() => download(false)}>⬇ Download — all</button>
                  </div>
                  <div className="row">
                    <button type="button" className="b" onClick={() => fileRef.current?.click()}>⬆ Import the filled sheet</button>
                    <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={onFile} />
                  </div>
                  <div className="muted">An empty Arabic cell changes nothing. Type a single “-” to remove a name.</div>
                </>
              )}
              {plan && (
                <>
                  <div>
                    <b>{plan.changes.length}</b> name{plan.changes.length === 1 ? "" : "s"} will change
                    {plan.unknown ? <span className="muted"> · {plan.unknown} of them not in the catalog (recipe codes) — saved too</span> : null}
                  </div>
                  {plan.changes.length > 0 && (
                    <div style={{ maxHeight: 320, overflow: "auto" }}>
                      <table>
                        <thead><tr><th>Code</th><th>English</th><th className="ar">العربي</th></tr></thead>
                        <tbody>
                          {plan.changes.slice(0, 300).map((c) => (
                            <tr key={c.code}>
                              <td>{c.code}{c.extra && <span className="muted" title="Not in the catalog"> *</span>}</td>
                              <td>{c.name}</td>
                              <td className="ar">{c.old && <div className="old">{c.old}</div>}{c.next || <span className="muted">(removed)</span>}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {plan.changes.length > 300 && <div className="muted">… and {plan.changes.length - 300} more</div>}
                    </div>
                  )}
                  <div className="row">
                    <button type="button" className="b" disabled={busy || !plan.changes.length} onClick={apply}>{busy ? "Saving…" : `✅ Apply ${plan.changes.length}`}</button>
                    <button type="button" className="b" disabled={busy} onClick={() => setPlan(null)}>Back</button>
                  </div>
                </>
              )}
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button type="button" className="b" disabled={busy} onClick={() => { setOpen(false); setPlan(null); }}>✕ Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
