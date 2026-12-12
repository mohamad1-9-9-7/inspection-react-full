// src/pages/monitor/branches/pos19/Pos19KitchenQuick.jsx
// ───────────────────────────────────────────────────────────────────────────
// 📱 Al Warqa Kitchen phone entry — a QR sticker on each hot-holding unit and
// each grill / oven / fryer:
//
//   (stickers are printed from the QR bar above each sheet — PhoneQrPanel;
//    /monitor/pos19-quick alone redirects to the kitchen sheets)
//   /monitor/pos19-quick/hot-holding/:unit        hot-holding readings
//   /monitor/pos19-quick/cooking/:unit            core temperature of a batch
//
// The reading lands in the day's record of the sheet itself (Hot Holding Log /
// Cooking Record), so the desk sheet, its View page and exports show it. The
// desk sheet keeps phone readings when it saves (pos19Quick.mergeEntries).
// ───────────────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { canReport } from "../../../../utils/reportPerms";
import { ProductCodeInput, LockedName, nowTime12, todayDubai, BRANCH_LABEL } from "./_shared/pos19EntryKit";
import { applyToDay, readDayFresh, newRowId } from "./_shared/pos19Quick";
import { usePhoneSigner, SignerBar } from "./_shared/phoneSigner";
import { useChainSuggestions, CHAIN_TYPES } from "./_shared/cookChain";
import { COOK_CATEGORIES } from "./pos19_inputs/CookingTemperatureMonitoringInput";
import { HH_MAX, filledCount, nextSlot } from "./_shared/hotHoldingSlots";
import { QuickFormScreen, QUICK_FORMS } from "./Pos19QuickForms";
import { KITCHEN_UNITS } from "./_shared/kitchenUnits";
import { useQuickLang } from "./_shared/quickI18n";

export const POS19_QUICK_PATH = "/monitor/pos19-quick";

const KINDS = {
  "hot-holding": {
    title: "Hot Holding", icon: "♨️", reportId: "hotHoldingTemp", type: CHAIN_TYPES.hotHolding,
    units: KITCHEN_UNITS["hot-holding"].units,
    blank: { branch: "POS 19", formRef: "FS-HACCP/POS19/HHT/07", classification: "Official", section: "Kitchen", entries: [] },
  },
  cooking: {
    title: "Cooking", icon: "🔥", reportId: "cookingTemperature", type: CHAIN_TYPES.cooking,
    units: KITCHEN_UNITS.cooking.units,
    blank: {
      branch: "POS 19", formRef: "FSM-QM/REC/CR", classification: "Official", documentTitle: "Cooking Record",
      layout: "per-product", area: "Kitchen", entries: [],
    },
  },
};

const HOT_MIN = 60;
const norm = (s) => String(s ?? "").trim();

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
  const L = useQuickLang();
  const cfg = KINDS[kind];
  if (kind === "form") {
    const spec = QUICK_FORMS[unit];
    if (!spec) return <Navigate to="/monitor/pos19" replace />;
    if (!canReport("POS 19", spec.tab, "input")) {
      return <Shell L={L}><Note tone="bad">{L.T(`You don't have access to the ${spec.title} sheet.`, `ما عندك صلاحية على سجل ${L.tq(spec.title)}.`)}</Note></Shell>;
    }
    return <QuickFormScreen formKey={unit} />;
  }
  // no QR hub page any more: every sheet carries its own stickers (PhoneQrPanel)
  if (!kind || !cfg) return <Navigate to="/monitor/pos19" replace />;
  if (!canReport("POS 19", cfg.reportId, "input")) {
    return <Shell L={L}><Note tone="bad">{L.T(`You don't have access to the ${cfg.title} sheet.`, `ما عندك صلاحية على سجل ${L.tq(cfg.title)}.`)}</Note></Shell>;
  }
  if (!unit) return <Navigate to={`/monitor/pos19?tab=${cfg.reportId}`} replace />;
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
  const signer = usePhoneSigner();
  const [temps, setTemps] = useState({}); // rowId → typed °C
  const [notes, setNotes] = useState({}); // rowId → corrective action
  const [pick, setPick] = useState({ code: "", name: "" });
  const chain = useChainSuggestions([{ stage: "cooking" }, { stage: "reheating" }], date);
  const L = useQuickLang();

  const rows = day.entries;
  const mine = rows.filter((r) => norm(r.unit) === unit);
  const others = rows.filter((r) => norm(r.unit) !== unit && (norm(r.foodItem) || norm(r.foodItemCode)));
  const onSheet = new Set(rows.map((r) => norm(r.foodItemCode).toUpperCase() || norm(r.foodItem).toLowerCase()));

  const save = async (label, mutate) => {
    const who = signer.error();
    if (who) { setMsg(who); return false; }
    setBusy(label); setMsg("");
    try {
      const r = await applyToDay({ type: cfg.type, reportDate: date, blank: cfg.blank, mutate, label: `Al Warqa Kitchen Hot Holding ${date} (QR ${unit})` });
      setMsg(r.queued ? r.message : L.T("✅ Saved to today's Hot Holding sheet", "✅ انحفظ في سجل الحفظ الساخن لليوم"));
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
        _rowId: newRowId(), _src: "qr", unit, foodItemCode: code, foodItem: name, targetTemp: "≥ 60°C", correctiveAction: "", ...signer.stamp("checkedBy"),
        t1_time: "", t1_temp: "",
      }],
    })).then((ok) => ok && setPick({ code: "", name: "" }));
  };

  const addReading = (row) => {
    const id = row._rowId;
    const t = norm(temps[id]);
    if (!t || !Number.isFinite(parseFloat(t))) { setMsg(L.T("⚠️ Type the temperature first", "⚠️ اكتب الحرارة أولاً")); return; }
    const low = parseFloat(t) < HOT_MIN;
    if (low && !norm(notes[id])) { setMsg(L.T(`⚠️ Below ${HOT_MIN}°C — write the corrective action (reheat to ≥ 75°C or discard)`, `⚠️ أقل من ${HOT_MIN}°C — اكتب الإجراء التصحيحي (إعادة تسخين ≥ 75°C أو إتلاف)`)); return; }
    save(id, (p) => {
      const list = [...(p.entries || [])];
      const i = list.findIndex((r) => r._rowId === id);
      if (i < 0) return p;
      const r = { ...list[i] };
      const slot = nextSlot(r);
      if (!slot) throw new Error(L.T(`All ${HH_MAX} readings of this product are already filled`, `كل القراءات الـ ${HH_MAX} لهذا المنتج معبّاة`));
      r[`${slot}_time`] = nowTime12();
      r[`${slot}_temp`] = t;
      Object.assign(r, signer.stamp("checkedBy")); // the latest reader signs the row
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
    <Shell L={L} title={`${cfg.icon} ${unit}`} subtitle={`${L.tq("Hot Holding")} · ${L.T(BRANCH_LABEL, "مطبخ الورقاء")} · ${date}`} sheet="/monitor/pos19?tab=hotHoldingTemp">
      <SignerBar signer={signer} />
      <Note>{L.ar ? <>الحد الحرج: الطعام المحفوظ ساخناً ≥ <b>{HOT_MIN}°C</b>. افحص كل ساعتين — أضف قراءة بكل فحص.</> : <>Critical limit: hot-held food ≥ <b>{HOT_MIN}°C</b>. Check every 2 hours — add a reading each time you check.</>}</Note>
      {msg && <Note tone={/❌|⚠️/.test(msg) ? "bad" : "ok"}>{msg}</Note>}
      {day.error && <Note tone="bad">{L.T("Could not load today's sheet:", "تعذر تحميل سجل اليوم:")} {day.error}</Note>}
      {day.loading && <Note>{L.T("Loading…", "جارٍ التحميل…")}</Note>}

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
              {filled.length === 0 && <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 700 }}>{L.T("No reading yet", "لا توجد قراءة بعد")}</span>}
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
              <Note>{L.T(`All ${HH_MAX} readings are filled for today.`, `كل القراءات الـ ${HH_MAX} معبّاة لليوم.`)}</Note>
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
                    {busy === r._rowId ? "⏳" : `💾 ${L.T("Reading", "قراءة")} ${filled.length + 1}`}
                  </button>
                </div>
                {low && (
                  <input
                    placeholder={L.T("Corrective action (reheat to ≥ 75°C / discard)", "الإجراء التصحيحي (إعادة تسخين ≥ 75°C / إتلاف)")}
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
        <div style={{ fontWeight: 900, marginBottom: 8 }}>{L.T("＋ Put a product in this unit", "＋ ضع منتجاً في هذه الوحدة")}</div>
        <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 6 }}>
          <ProductCodeInput code={pick.code} name={pick.name} onChange={({ code, name }) => setPick({ code, name })} style={TEXT_INPUT} />
          <LockedName name={pick.name} style={{ padding: "10px 8px" }} />
        </div>
        <button type="button" disabled={!pick.name || !!busy} onClick={() => addProduct(pick.code, pick.name)} style={{ ...BTN("#2563eb"), width: "100%", marginTop: 8 }}>
          {busy === "add" ? "⏳" : L.T("Add to this unit", "إضافة لهذه الوحدة")}
        </button>
        {chain.items.length > 0 && (
          <>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#64748b", margin: "12px 0 6px" }}>{L.T("💡 Cooked / reheated today", "💡 مطبوخ / مُعاد تسخينه اليوم")}</div>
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
          <div style={{ fontWeight: 900, marginBottom: 6 }}>{L.T("On today's sheet (other units / no unit)", "على سجل اليوم (وحدات أخرى / بدون وحدة)")}</div>
          {others.map((r, i) => (
            <div key={r._rowId || i} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", padding: "6px 0", borderTop: "1px solid #f1f5f9" }}>
              <span style={{ fontSize: 13 }}>{r.foodItem} {r.unit ? <span style={{ color: "#94a3b8" }}>· {r.unit}</span> : null}</span>
              <button type="button" disabled={!!busy} onClick={() => claim(r)} style={{ ...CHIP, whiteSpace: "nowrap" }}>{L.T("Move here", "انقل هنا")}</button>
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
  const signer = usePhoneSigner();
  const [form, setForm] = useState({ code: "", name: "", category: "meat", batch: "", temp: "", action: "" });
  const [rechecks, setRechecks] = useState({});
  const L = useQuickLang();

  const mine = day.entries.filter((r) => norm(r.unit) === unit);
  const min = limitOf(form.category);
  const typed = parseFloat(form.temp);
  const low = Number.isFinite(typed) && typed < min;

  const save = async (label, mutate) => {
    const who = signer.error();
    if (who) { setMsg(who); return false; }
    setBusy(label); setMsg("");
    try {
      const r = await applyToDay({ type: cfg.type, reportDate: date, blank: cfg.blank, mutate, label: `Al Warqa Kitchen Cooking Record ${date} (QR ${unit})` });
      setMsg(r.queued ? r.message : L.T("✅ Saved to today's Cooking Record", "✅ انحفظ في سجل الطبخ لليوم"));
      await day.reload();
      return true;
    } catch (e) {
      setMsg("❌ " + (e?.message || e));
      return false;
    } finally { setBusy(""); }
  };

  const submit = () => {
    if (!norm(form.name)) { setMsg(L.T("⚠️ Pick the product (code or name)", "⚠️ اختر المنتج (الكود أو الاسم)")); return; }
    if (!Number.isFinite(typed)) { setMsg(L.T("⚠️ Type the core temperature", "⚠️ اكتب الحرارة الداخلية")); return; }
    if (low && !norm(form.action)) { setMsg(L.T(`⚠️ Below ${min}°C — keep cooking and re-check, or write the corrective action`, `⚠️ أقل من ${min}°C — كمّل الطبخ وأعد الفحص، أو اكتب الإجراء التصحيحي`)); return; }
    const row = cookCompat({
      _rowId: newRowId(), _src: "qr", unit, ...signer.stamp("monitoredBy"),
      productCode: form.code, productName: form.name, category: form.category, method: methodOf(unit), batch: norm(form.batch),
      startTime: "", endTime: nowTime12(), coreTemp: norm(form.temp), recheckTemp: "", correctiveAction: norm(form.action), remarks: "",
    });
    save("add", (p) => ({ ...p, entries: [...(p.entries || []), row] }))
      .then((ok) => ok && setForm((f) => ({ ...f, code: "", name: "", batch: "", temp: "", action: "" })));
  };

  const recheck = (r) => {
    const v = norm(rechecks[r._rowId]);
    if (!Number.isFinite(parseFloat(v))) { setMsg(L.T("⚠️ Type the re-check temperature", "⚠️ اكتب حرارة إعادة الفحص")); return; }
    save(r._rowId, (p) => ({
      ...p,
      entries: (p.entries || []).map((e) => (e._rowId === r._rowId ? cookCompat({ ...e, recheckTemp: v }) : e)),
    })).then((ok) => ok && setRechecks((s) => ({ ...s, [r._rowId]: "" })));
  };

  return (
    <Shell L={L} title={`${cfg.icon} ${unit}`} subtitle={`${L.tq("Cooking Record")} · ${L.T(BRANCH_LABEL, "مطبخ الورقاء")} · ${date}`} sheet="/monitor/pos19?tab=cookingTemperature">
      <SignerBar signer={signer} />
      {msg && <Note tone={/❌|⚠️/.test(msg) ? "bad" : "ok"}>{msg}</Note>}
      {day.error && <Note tone="bad">{L.T("Could not load today's sheet:", "تعذر تحميل سجل اليوم:")} {day.error}</Note>}

      <Card>
        <div style={{ fontWeight: 900, marginBottom: 8 }}>{L.T("Core temperature of a batch", "الحرارة الداخلية لدفعة")}</div>
        <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 6 }}>
          <ProductCodeInput code={form.code} name={form.name} onChange={({ code, name }) => setForm((f) => ({ ...f, code, name }))} style={TEXT_INPUT} />
          <LockedName name={form.name} style={{ padding: "10px 8px" }} />
        </div>
        <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} style={{ ...TEXT_INPUT, marginTop: 8 }}>
          {COOK_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{L.tq(c.label)} — ≥ {c.min}°C</option>)}
        </select>
        <input placeholder={L.tq("Batch (optional)")} value={form.batch} onChange={(e) => setForm((f) => ({ ...f, batch: e.target.value }))} style={{ ...TEXT_INPUT, marginTop: 8 }} />
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input
            type="number" inputMode="decimal" step="0.1" placeholder={`°C (≥ ${min})`}
            value={form.temp} onChange={(e) => setForm((f) => ({ ...f, temp: e.target.value }))}
            style={{ ...BIG_INPUT, borderColor: low ? "#ef4444" : "#c7d2fe", background: low ? "#fef2f2" : "#fff" }}
          />
          <button type="button" disabled={!!busy} onClick={submit} style={BTN("#ea580c")}>{busy === "add" ? "⏳" : L.T("💾 Save", "💾 حفظ")}</button>
        </div>
        {low && (
          <input
            placeholder={L.T("Corrective action (continue cooking & re-check …)", "الإجراء التصحيحي (كمّل الطبخ وأعد الفحص …)")}
            value={form.action} onChange={(e) => setForm((f) => ({ ...f, action: e.target.value }))}
            style={{ ...TEXT_INPUT, marginTop: 8, borderColor: "#ef4444" }}
          />
        )}
        <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>{L.T("Method:", "الطريقة:")} <b>{L.tq(methodOf(unit))}</b> · {L.T("time is stamped when you save.", "الوقت بينسجل عند الحفظ.")}</div>
      </Card>

      {mine.length > 0 && (
        <Card>
          <div style={{ fontWeight: 900, marginBottom: 6 }}>{L.T(`Cooked on ${unit} today`, `مطبوخ على ${unit} اليوم`)}</div>
          {mine.slice().reverse().map((r) => {
            const res = cookResult(r);
            const fail = res === "FAIL";
            return (
              <div key={r._rowId} style={{ padding: "8px 0", borderTop: "1px solid #f1f5f9" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <span style={{ fontWeight: 800, fontSize: 13 }}>{r.productName}</span>
                  <span style={{ fontWeight: 900, fontSize: 12, color: fail ? "#b91c1c" : "#15803d" }}>{r.coreTemp}°C · {res}</span>
                </div>
                <div style={{ fontSize: 11, color: "#64748b" }}>{[r.endTime, r.batch && `${L.T("Batch", "دفعة")} ${r.batch}`, r.recheckTemp && `${L.T("re-check", "إعادة فحص")} ${r.recheckTemp}°C`].filter(Boolean).join(" · ")}</div>
                {fail && (
                  <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                    <input type="number" inputMode="decimal" step="0.1" placeholder={L.T("Re-check °C", "إعادة الفحص °C")} value={rechecks[r._rowId] || ""}
                      onChange={(e) => setRechecks((s) => ({ ...s, [r._rowId]: e.target.value }))} style={{ ...TEXT_INPUT, flex: 1 }} />
                    <button type="button" disabled={!!busy} onClick={() => recheck(r)} style={BTN("#16a34a")}>{busy === r._rowId ? "⏳" : L.T("Save", "حفظ")}</button>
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

/* ─────────────────────────────── bits */

function Shell({ title, subtitle, sheet, children, L = { ar: false, dir: "ltr" } }) {
  return (
    <div dir={L.dir} style={{ minHeight: "100vh", background: "#f0f7ff", padding: "16px 12px 40px" }}>
      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        <div className="k-noprint" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: 20, color: "#0b1f4d" }}>{title || (L.ar ? "📱 إدخال المطبخ بالباركود" : "📱 Kitchen QR entry")}</div>
            {subtitle && <div style={{ fontSize: 12, color: "#475569", fontWeight: 700 }}>{subtitle}</div>}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {sheet && <Link to={sheet} style={{ ...CHIP, textDecoration: "none" }}>{L.ar ? "السجل" : "Sheet"}</Link>}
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
