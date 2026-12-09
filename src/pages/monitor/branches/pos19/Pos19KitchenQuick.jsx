// src/pages/monitor/branches/pos19/Pos19KitchenQuick.jsx
// ───────────────────────────────────────────────────────────────────────────
// 📱 Al Warqa Kitchen phone entry — a QR sticker on each hot-holding unit and
// each grill / oven / fryer:
//
//   /monitor/pos19-quick                          hub: units + stickers to print
//   /monitor/pos19-quick/hot-holding/:unit        hot-holding readings
//   /monitor/pos19-quick/cooking/:unit            core temperature of a batch
//
// The reading lands in the day's record of the sheet itself (Hot Holding Log /
// Cooking Record), so the desk sheet, its View page and exports show it. The
// desk sheet keeps phone readings when it saves (pos19Quick.mergeEntries).
// ───────────────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { buildPublicUrl } from "../../../../config/publicOrigin";
import { canReport, reportTabFilter } from "../../../../utils/reportPerms";
import { POS19_FORMS } from "./POS19Layout";
import { ProductCodeInput, LockedName, nowTime12, todayDubai, BRANCH_LABEL } from "./_shared/pos19EntryKit";
import { applyToDay, readDayFresh, newRowId } from "./_shared/pos19Quick";
import { useChainSuggestions, CHAIN_TYPES } from "./_shared/cookChain";
import { COOK_CATEGORIES } from "./pos19_inputs/CookingTemperatureMonitoringInput";
import { HH_MAX, filledCount, nextSlot } from "./_shared/hotHoldingSlots";
import { QuickFormScreen, QUICK_FORMS } from "./Pos19QuickForms";

export const POS19_QUICK_PATH = "/monitor/pos19-quick";

const KINDS = {
  "hot-holding": {
    title: "Hot Holding", icon: "♨️", reportId: "hotHoldingTemp", type: CHAIN_TYPES.hotHolding,
    units: ["Bain-marie 1", "Bain-marie 2", "Hot Cabinet"],
    blank: { branch: "POS 19", formRef: "FS-HACCP/POS19/HHT/07", classification: "Official", section: "Kitchen", entries: [] },
  },
  cooking: {
    title: "Cooking", icon: "🔥", reportId: "cookingTemperature", type: CHAIN_TYPES.cooking,
    units: ["Grill", "Oven", "Deep Fryer", "Stove"],
    blank: {
      branch: "POS 19", formRef: "FSM-QM/REC/CR", classification: "Official", documentTitle: "Cooking Record",
      layout: "per-product", area: "Kitchen", entries: [],
    },
  },
};

const HOT_MIN = 60;
const norm = (s) => String(s ?? "").trim();
const linkOf = (kind, unit) => buildPublicUrl(`${POS19_QUICK_PATH}/${kind}/${encodeURIComponent(unit)}`);

/** Grill → "Grill", Deep Fryer → "Deep fry" … (the Cooking Record's method list). */
function methodOf(unit) {
  const u = String(unit || "").toLowerCase();
  if (/fry/.test(u)) return "Deep fry";
  if (/grill|bbq|char/.test(u)) return "Grill";
  if (/oven/.test(u)) return "Oven";
  if (/steam/.test(u)) return "Steam";
  if (/stove|pan|hob/.test(u)) return "Pan fry";
  return "Other";
}
const limitOf = (cat) => (COOK_CATEGORIES.find((c) => c.value === cat) || COOK_CATEGORIES[0]).min;
function cookResult(r) {
  const min = limitOf(r.category);
  const t = parseFloat(r.coreTemp);
  if (!Number.isFinite(t)) return "";
  if (t >= min) return "PASS";
  const re = parseFloat(r.recheckTemp);
  return Number.isFinite(re) && re >= min ? "PASS (re-cooked)" : "FAIL";
}
/** The fields the desk save writes for older viewers / exports. */
const cookCompat = (r) => {
  const result = cookResult(r);
  return {
    ...r,
    criticalLimit: `≥ ${limitOf(r.category)}°C`,
    result,
    p1_name: r.productName, p1_nameCode: r.productCode, p1_time: r.endTime, p1_temp: r.coreTemp,
    comment: [result, r.correctiveAction, r.remarks].filter(Boolean).join(" · "),
  };
};

/* ═══════════════════════════════════════════════════════════════ page */

export default function Pos19KitchenQuick() {
  const { kind, unit } = useParams();
  const cfg = KINDS[kind];
  if (kind === "form") {
    const spec = QUICK_FORMS[unit];
    if (!spec) return <Hub />;
    if (!canReport("POS 19", spec.tab, "input")) {
      return <Shell><Note tone="bad">You don't have access to the {spec.title} sheet.</Note></Shell>;
    }
    return <QuickFormScreen formKey={unit} />;
  }
  if (!kind || !cfg) return <Hub />;
  if (!canReport("POS 19", cfg.reportId, "input")) {
    return <Shell><Note tone="bad">You don't have access to the {cfg.title} sheet.</Note></Shell>;
  }
  if (!unit) return <Hub kind={kind} />;
  return kind === "cooking" ? <CookingUnit unit={unit} cfg={cfg} /> : <HotHoldingUnit unit={unit} cfg={cfg} />;
}

/* ─────────────────────────────── shared day loader */

function useDay(type, date) {
  const [state, setState] = useState({ loading: true, entries: [], error: "" });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const row = await readDayFresh(type, date);
      setState({ loading: false, entries: Array.isArray(row?.payload?.entries) ? row.payload.entries : [], error: "" });
    } catch (e) {
      setState({ loading: false, entries: [], error: String(e?.message || e) });
    }
  }, [type, date]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

/* ─────────────────────────────── ♨️ hot holding */

function HotHoldingUnit({ unit, cfg }) {
  const date = todayDubai();
  const day = useDay(cfg.type, date);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [temps, setTemps] = useState({}); // rowId → typed °C
  const [notes, setNotes] = useState({}); // rowId → corrective action
  const [pick, setPick] = useState({ code: "", name: "" });
  const chain = useChainSuggestions([{ stage: "cooking" }, { stage: "reheating" }], date);

  const rows = day.entries;
  const mine = rows.filter((r) => norm(r.unit) === unit);
  const others = rows.filter((r) => norm(r.unit) !== unit && (norm(r.foodItem) || norm(r.foodItemCode)));
  const onSheet = new Set(rows.map((r) => norm(r.foodItemCode).toUpperCase() || norm(r.foodItem).toLowerCase()));

  const save = async (label, mutate) => {
    setBusy(label); setMsg("");
    try {
      const r = await applyToDay({ type: cfg.type, reportDate: date, blank: cfg.blank, mutate, label: `Al Warqa Kitchen Hot Holding ${date} (QR ${unit})` });
      setMsg(r.queued ? r.message : "✅ Saved to today's Hot Holding sheet");
      await day.reload();
      return true;
    } catch (e) {
      setMsg("❌ " + (e?.message || e));
      return false;
    } finally { setBusy(""); }
  };

  const addProduct = (code, name) => {
    if (!norm(name)) return;
    save("add", (p) => ({
      ...p,
      entries: [...(p.entries || []), {
        _rowId: newRowId(), _src: "qr", unit, foodItemCode: code, foodItem: name, targetTemp: "≥ 60°C", correctiveAction: "",
        t1_time: "", t1_temp: "",
      }],
    })).then((ok) => ok && setPick({ code: "", name: "" }));
  };

  const addReading = (row) => {
    const id = row._rowId;
    const t = norm(temps[id]);
    if (!t || !Number.isFinite(parseFloat(t))) { setMsg("⚠️ Type the temperature first"); return; }
    const low = parseFloat(t) < HOT_MIN;
    if (low && !norm(notes[id])) { setMsg(`⚠️ Below ${HOT_MIN}°C — write the corrective action (reheat to ≥ 75°C or discard)`); return; }
    save(id, (p) => {
      const list = [...(p.entries || [])];
      const i = list.findIndex((r) => r._rowId === id);
      if (i < 0) return p;
      const r = { ...list[i] };
      const slot = nextSlot(r);
      if (!slot) throw new Error(`All ${HH_MAX} readings of this product are already filled`);
      r[`${slot}_time`] = nowTime12();
      r[`${slot}_temp`] = t;
      if (low) r.correctiveAction = [norm(r.correctiveAction), norm(notes[id])].filter(Boolean).join(" · ");
      list[i] = r;
      return { ...p, entries: list };
    }).then((ok) => ok && (setTemps((s) => ({ ...s, [id]: "" })), setNotes((s) => ({ ...s, [id]: "" }))));
  };

  const claim = (row) => save(row._rowId || "claim", (p) => ({
    ...p,
    entries: (p.entries || []).map((r, i) => {
      const same = row._rowId ? r._rowId === row._rowId : i === rows.indexOf(row);
      return same ? { ...r, _rowId: r._rowId || newRowId(), unit } : r;
    }),
  }));

  return (
    <Shell title={`${cfg.icon} ${unit}`} subtitle={`Hot Holding · ${BRANCH_LABEL} · ${date}`} sheet="/monitor/pos19?tab=hotHoldingTemp">
      <Note>Critical limit: hot-held food ≥ <b>{HOT_MIN}°C</b>. Check every 2 hours — add a reading each time you check.</Note>
      {msg && <Note tone={/❌|⚠️/.test(msg) ? "bad" : "ok"}>{msg}</Note>}
      {day.error && <Note tone="bad">Could not load today's sheet: {day.error}</Note>}
      {day.loading && <Note>Loading…</Note>}

      {mine.map((r) => {
        const filled = Array.from({ length: filledCount(r) }, (_, k) => `t${k + 1}`);
        const full = filled.length >= HH_MAX;
        const typed = parseFloat(temps[r._rowId]);
        const low = Number.isFinite(typed) && typed < HOT_MIN;
        return (
          <Card key={r._rowId || r.foodItem}>
            <div style={{ fontWeight: 900, fontSize: 16, color: "#0b1f4d" }}>
              {r.foodItemCode ? <span style={{ color: "#4f46e5" }}>{r.foodItemCode} · </span> : null}{r.foodItem}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "8px 0" }}>
              {filled.length === 0 && <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 700 }}>No reading yet</span>}
              {filled.map((k) => {
                const v = norm(r[`${k}_temp`]);
                const bad = v && parseFloat(v) < HOT_MIN;
                return (
                  <span key={k} style={{
                    padding: "4px 8px", borderRadius: 8, fontSize: 12, fontWeight: 800,
                    background: !v ? "#f1f5f9" : bad ? "#fee2e2" : "#dcfce7", color: !v ? "#94a3b8" : bad ? "#b91c1c" : "#15803d",
                  }}>
                    {v ? `${v}°C · ${r[`${k}_time`] || ""}` : "—"}
                  </span>
                );
              })}
            </div>
            {full ? (
              <Note>All {HH_MAX} readings are filled for today.</Note>
            ) : (
              <>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    type="number" inputMode="decimal" step="0.1" placeholder="°C"
                    value={temps[r._rowId] || ""}
                    onChange={(e) => setTemps((s) => ({ ...s, [r._rowId]: e.target.value }))}
                    style={{ ...BIG_INPUT, borderColor: low ? "#ef4444" : "#c7d2fe", background: low ? "#fef2f2" : "#fff" }}
                  />
                  <button type="button" disabled={!!busy} onClick={() => addReading(r)} style={BTN("#16a34a")}>
                    {busy === r._rowId ? "⏳" : `💾 Reading ${filled.length + 1}`}
                  </button>
                </div>
                {low && (
                  <input
                    placeholder="Corrective action (reheat to ≥ 75°C / discard)"
                    value={notes[r._rowId] || ""}
                    onChange={(e) => setNotes((s) => ({ ...s, [r._rowId]: e.target.value }))}
                    style={{ ...TEXT_INPUT, marginTop: 8, borderColor: "#ef4444" }}
                  />
                )}
              </>
            )}
          </Card>
        );
      })}

      <Card>
        <div style={{ fontWeight: 900, marginBottom: 8 }}>＋ Put a product in this unit</div>
        <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 6 }}>
          <ProductCodeInput code={pick.code} name={pick.name} onChange={({ code, name }) => setPick({ code, name })} style={TEXT_INPUT} />
          <LockedName name={pick.name} style={{ padding: "10px 8px" }} />
        </div>
        <button type="button" disabled={!pick.name || !!busy} onClick={() => addProduct(pick.code, pick.name)} style={{ ...BTN("#2563eb"), width: "100%", marginTop: 8 }}>
          {busy === "add" ? "⏳" : "Add to this unit"}
        </button>
        {chain.items.length > 0 && (
          <>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#64748b", margin: "12px 0 6px" }}>💡 Cooked / reheated today</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {chain.items.map((s, i) => {
                const done = onSheet.has(norm(s.code).toUpperCase() || norm(s.name).toLowerCase());
                return (
                  <button key={`${s.code}-${s.name}-${i}`} type="button" disabled={!!busy} onClick={() => addProduct(s.code, s.name)} style={{
                    ...CHIP, opacity: done ? 0.55 : 1, borderColor: done ? "#e2e8f0" : "#bfdbfe",
                  }}>
                    {done ? "✓ " : "＋ "}{s.name}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {others.length > 0 && (
        <Card>
          <div style={{ fontWeight: 900, marginBottom: 6 }}>On today's sheet (other units / no unit)</div>
          {others.map((r, i) => (
            <div key={r._rowId || i} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", padding: "6px 0", borderTop: "1px solid #f1f5f9" }}>
              <span style={{ fontSize: 13 }}>{r.foodItem} {r.unit ? <span style={{ color: "#94a3b8" }}>· {r.unit}</span> : null}</span>
              <button type="button" disabled={!!busy} onClick={() => claim(r)} style={{ ...CHIP, whiteSpace: "nowrap" }}>Move here</button>
            </div>
          ))}
        </Card>
      )}
    </Shell>
  );
}

/* ─────────────────────────────── 🔥 cooking */

function CookingUnit({ unit, cfg }) {
  const date = todayDubai();
  const day = useDay(cfg.type, date);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ code: "", name: "", category: "meat", batch: "", temp: "", action: "" });
  const [rechecks, setRechecks] = useState({});

  const mine = day.entries.filter((r) => norm(r.unit) === unit);
  const min = limitOf(form.category);
  const typed = parseFloat(form.temp);
  const low = Number.isFinite(typed) && typed < min;

  const save = async (label, mutate) => {
    setBusy(label); setMsg("");
    try {
      const r = await applyToDay({ type: cfg.type, reportDate: date, blank: cfg.blank, mutate, label: `Al Warqa Kitchen Cooking Record ${date} (QR ${unit})` });
      setMsg(r.queued ? r.message : "✅ Saved to today's Cooking Record");
      await day.reload();
      return true;
    } catch (e) {
      setMsg("❌ " + (e?.message || e));
      return false;
    } finally { setBusy(""); }
  };

  const submit = () => {
    if (!norm(form.name)) { setMsg("⚠️ Pick the product (code or name)"); return; }
    if (!Number.isFinite(typed)) { setMsg("⚠️ Type the core temperature"); return; }
    if (low && !norm(form.action)) { setMsg(`⚠️ Below ${min}°C — keep cooking and re-check, or write the corrective action`); return; }
    const row = cookCompat({
      _rowId: newRowId(), _src: "qr", unit,
      productCode: form.code, productName: form.name, category: form.category, method: methodOf(unit), batch: norm(form.batch),
      startTime: "", endTime: nowTime12(), coreTemp: norm(form.temp), recheckTemp: "", correctiveAction: norm(form.action), remarks: "",
    });
    save("add", (p) => ({ ...p, entries: [...(p.entries || []), row] }))
      .then((ok) => ok && setForm((f) => ({ ...f, code: "", name: "", batch: "", temp: "", action: "" })));
  };

  const recheck = (r) => {
    const v = norm(rechecks[r._rowId]);
    if (!Number.isFinite(parseFloat(v))) { setMsg("⚠️ Type the re-check temperature"); return; }
    save(r._rowId, (p) => ({
      ...p,
      entries: (p.entries || []).map((e) => (e._rowId === r._rowId ? cookCompat({ ...e, recheckTemp: v }) : e)),
    })).then((ok) => ok && setRechecks((s) => ({ ...s, [r._rowId]: "" })));
  };

  return (
    <Shell title={`${cfg.icon} ${unit}`} subtitle={`Cooking Record · ${BRANCH_LABEL} · ${date}`} sheet="/monitor/pos19?tab=cookingTemperature">
      {msg && <Note tone={/❌|⚠️/.test(msg) ? "bad" : "ok"}>{msg}</Note>}
      {day.error && <Note tone="bad">Could not load today's sheet: {day.error}</Note>}

      <Card>
        <div style={{ fontWeight: 900, marginBottom: 8 }}>Core temperature of a batch</div>
        <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 6 }}>
          <ProductCodeInput code={form.code} name={form.name} onChange={({ code, name }) => setForm((f) => ({ ...f, code, name }))} style={TEXT_INPUT} />
          <LockedName name={form.name} style={{ padding: "10px 8px" }} />
        </div>
        <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} style={{ ...TEXT_INPUT, marginTop: 8 }}>
          {COOK_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label} — ≥ {c.min}°C</option>)}
        </select>
        <input placeholder="Batch (optional)" value={form.batch} onChange={(e) => setForm((f) => ({ ...f, batch: e.target.value }))} style={{ ...TEXT_INPUT, marginTop: 8 }} />
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input
            type="number" inputMode="decimal" step="0.1" placeholder={`°C (≥ ${min})`}
            value={form.temp} onChange={(e) => setForm((f) => ({ ...f, temp: e.target.value }))}
            style={{ ...BIG_INPUT, borderColor: low ? "#ef4444" : "#c7d2fe", background: low ? "#fef2f2" : "#fff" }}
          />
          <button type="button" disabled={!!busy} onClick={submit} style={BTN("#ea580c")}>{busy === "add" ? "⏳" : "💾 Save"}</button>
        </div>
        {low && (
          <input
            placeholder="Corrective action (continue cooking & re-check …)"
            value={form.action} onChange={(e) => setForm((f) => ({ ...f, action: e.target.value }))}
            style={{ ...TEXT_INPUT, marginTop: 8, borderColor: "#ef4444" }}
          />
        )}
        <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>Method: <b>{methodOf(unit)}</b> · time is stamped when you save.</div>
      </Card>

      {mine.length > 0 && (
        <Card>
          <div style={{ fontWeight: 900, marginBottom: 6 }}>Cooked on {unit} today</div>
          {mine.slice().reverse().map((r) => {
            const res = cookResult(r);
            const fail = res === "FAIL";
            return (
              <div key={r._rowId} style={{ padding: "8px 0", borderTop: "1px solid #f1f5f9" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ fontWeight: 800, fontSize: 13 }}>{r.productName}</span>
                  <span style={{ fontWeight: 900, fontSize: 12, color: fail ? "#b91c1c" : "#15803d" }}>{r.coreTemp}°C · {res}</span>
                </div>
                <div style={{ fontSize: 11, color: "#64748b" }}>{[r.endTime, r.batch && `Batch ${r.batch}`, r.recheckTemp && `re-check ${r.recheckTemp}°C`].filter(Boolean).join(" · ")}</div>
                {fail && (
                  <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                    <input type="number" inputMode="decimal" step="0.1" placeholder="Re-check °C" value={rechecks[r._rowId] || ""}
                      onChange={(e) => setRechecks((s) => ({ ...s, [r._rowId]: e.target.value }))} style={{ ...TEXT_INPUT, flex: 1 }} />
                    <button type="button" disabled={!!busy} onClick={() => recheck(r)} style={BTN("#16a34a")}>{busy === r._rowId ? "⏳" : "Save"}</button>
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}
    </Shell>
  );
}

/* ─────────────────────────────── hub + stickers */

function Hub({ kind }) {
  const navigate = useNavigate();
  const [extra, setExtra] = useState("");
  const kinds = kind ? [kind] : Object.keys(KINDS).filter((k) => canReport("POS 19", KINDS[k].reportId, "input"));
  const stickers = useMemo(
    () => kinds.flatMap((k) => KINDS[k].units.map((u) => ({ kind: k, unit: u }))),
    [kinds.join("|")] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const allow = reportTabFilter("POS 19", "input");
  const forms = kind ? [] : POS19_FORMS.filter((f) => allow(f.key));
  const quick = kind ? [] : Object.entries(QUICK_FORMS).filter(([, q]) => allow(q.tab));

  return (
    <Shell title="📱 Kitchen QR entry" subtitle={`${BRANCH_LABEL} — scan the sticker on the unit`}>
      <style>{`@media print { .k-noprint { display:none !important } .k-sheet { display:grid !important } body { background:#fff } }`}</style>
      <div className="k-noprint">
        {quick.length > 0 && (
          <Card>
            <div style={{ fontWeight: 900, marginBottom: 4 }}>⚡ Quick phone screens</div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>Enter only the reading — the time is stamped and the limits are checked.</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {quick.map(([k, q]) => (
                <Link key={k} to={`${POS19_QUICK_PATH}/form/${k}`} style={{ ...CHIP, textDecoration: "none", color: "#1d4ed8" }}>{q.icon} {q.title}</Link>
              ))}
            </div>
          </Card>
        )}
        {forms.length > 0 && (
          <Card>
            <div style={{ fontWeight: 900, marginBottom: 4 }}>📋 All kitchen forms</div>
            <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>Every sheet opens in phone layout — each row is a card.</div>
            {[["daily", "Daily"], ["asNeeded", "As needed"]].map(([g, label]) => {
              const list = forms.filter((f) => f.group === g);
              if (!list.length) return null;
              return (
                <div key={g} style={{ marginBottom: 8 }}>
                  <div style={{ fontSize: 11, fontWeight: 900, color: "#94a3b8", textTransform: "uppercase", letterSpacing: ".06em", margin: "6px 0" }}>{label}</div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {list.map((f) => (
                      <Link key={f.key} to={`/monitor/pos19?tab=${f.key}`} style={{
                        display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, textDecoration: "none",
                        padding: "10px 12px", borderRadius: 10, border: "1px solid #e2e8f0", borderLeft: `4px solid ${f.accent || "#2563eb"}`, color: "#0b1f4d", fontWeight: 800,
                      }}>
                        <span>{f.title}</span>
                        <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 700, whiteSpace: "nowrap" }}>{f.cadence} ›</span>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </Card>
        )}
        {kinds.map((k) => (
          <Card key={k}>
            <div style={{ fontWeight: 900, marginBottom: 8 }}>{KINDS[k].icon} {KINDS[k].title}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {KINDS[k].units.map((u) => (
                <Link key={u} to={`${POS19_QUICK_PATH}/${k}/${encodeURIComponent(u)}`} style={{ ...CHIP, textDecoration: "none", color: "#1d4ed8" }}>{u}</Link>
              ))}
            </div>
          </Card>
        ))}
        <Card>
          <div style={{ fontWeight: 900, marginBottom: 6 }}>Another unit</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <input placeholder="Unit name (e.g. Bain-marie 3)" value={extra} onChange={(e) => setExtra(e.target.value)} style={{ ...TEXT_INPUT, flex: "1 1 180px" }} />
            {kinds.map((k) => (
              <button key={k} type="button" disabled={!norm(extra)} onClick={() => navigate(`${POS19_QUICK_PATH}/${k}/${encodeURIComponent(norm(extra))}`)} style={BTN("#2563eb")}>
                {KINDS[k].icon} {KINDS[k].title}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>Open it, then print its sticker from the browser (the link is the unit).</div>
        </Card>
        <button type="button" onClick={() => window.print()} style={{ ...BTN("#0f172a"), width: "100%" }}>🖨️ Print stickers</button>
      </div>

      <div className="k-sheet" style={{ display: "none", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginTop: 12 }}>
        {!kind && (
          <div style={{ border: "2px solid #0b1f4d", borderRadius: 12, padding: 12, textAlign: "center", breakInside: "avoid" }}>
            <div style={{ fontWeight: 900 }}>📋 All kitchen forms</div>
            <div style={{ fontWeight: 900, fontSize: 18, margin: "4px 0 8px" }}>{BRANCH_LABEL}</div>
            <QRCodeSVG value={buildPublicUrl(POS19_QUICK_PATH)} size={150} level="M" />
            <div style={{ fontSize: 11, marginTop: 6 }}>scan to open the forms</div>
          </div>
        )}
        {quick.map(([k, q]) => (
          <div key={`q-${k}`} style={{ border: "2px solid #0b1f4d", borderRadius: 12, padding: 12, textAlign: "center", breakInside: "avoid" }}>
            <div style={{ fontWeight: 900 }}>{q.icon} Quick entry</div>
            <div style={{ fontWeight: 900, fontSize: 15, margin: "4px 0 8px" }}>{q.title}</div>
            <QRCodeSVG value={buildPublicUrl(`${POS19_QUICK_PATH}/form/${k}`)} size={150} level="M" />
            <div style={{ fontSize: 11, marginTop: 6 }}>{BRANCH_LABEL} · scan to record</div>
          </div>
        ))}
        {stickers.map((s) => (
          <div key={`${s.kind}-${s.unit}`} style={{ border: "2px solid #0b1f4d", borderRadius: 12, padding: 12, textAlign: "center", breakInside: "avoid" }}>
            <div style={{ fontWeight: 900 }}>{KINDS[s.kind].icon} {KINDS[s.kind].title}</div>
            <div style={{ fontWeight: 900, fontSize: 18, margin: "4px 0 8px" }}>{s.unit}</div>
            <QRCodeSVG value={linkOf(s.kind, s.unit)} size={150} level="M" />
            <div style={{ fontSize: 11, marginTop: 6 }}>{BRANCH_LABEL} · scan to record</div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

/* ─────────────────────────────── bits */

function Shell({ title = "📱 Kitchen QR entry", subtitle, sheet, children }) {
  return (
    <div style={{ minHeight: "100vh", background: "#f0f7ff", padding: "16px 12px 40px" }}>
      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        <div className="k-noprint" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: 20, color: "#0b1f4d" }}>{title}</div>
            {subtitle && <div style={{ fontSize: 12, color: "#475569", fontWeight: 700 }}>{subtitle}</div>}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <Link to={POS19_QUICK_PATH} style={{ ...CHIP, textDecoration: "none" }}>Units</Link>
            {sheet && <Link to={sheet} style={{ ...CHIP, textDecoration: "none" }}>Sheet</Link>}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
function Card({ children }) {
  return <div style={{ background: "#fff", border: "1px solid #dbe3f4", borderRadius: 14, padding: 14, marginBottom: 10, boxShadow: "0 2px 10px rgba(15,23,42,.05)" }}>{children}</div>;
}
function Note({ tone, children }) {
  const c = tone === "bad" ? ["#fef2f2", "#b91c1c", "#fecaca"] : tone === "ok" ? ["#f0fdf4", "#15803d", "#bbf7d0"] : ["#eff6ff", "#1e3a8a", "#bfdbfe"];
  return <div style={{ background: c[0], color: c[1], border: `1px solid ${c[2]}`, borderRadius: 10, padding: "8px 12px", fontSize: 13, fontWeight: 700, marginBottom: 10 }}>{children}</div>;
}

const TEXT_INPUT = { width: "100%", boxSizing: "border-box", border: "1px solid #c7d2fe", borderRadius: 10, padding: "10px 12px", fontSize: 15, background: "#fff" };
const BIG_INPUT = { ...TEXT_INPUT, flex: 1, fontSize: 22, fontWeight: 900, textAlign: "center" };
const BTN = (bg) => ({ background: bg, color: "#fff", border: "none", borderRadius: 10, padding: "12px 16px", fontWeight: 900, fontSize: 15, cursor: "pointer", whiteSpace: "nowrap" });
const CHIP = { background: "#fff", border: "1px solid #bfdbfe", borderRadius: 999, padding: "6px 12px", fontWeight: 800, fontSize: 13, cursor: "pointer", color: "#0b1f4d" };
