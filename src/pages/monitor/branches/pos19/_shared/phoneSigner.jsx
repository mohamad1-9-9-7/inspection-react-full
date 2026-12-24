// src/pages/monitor/branches/pos19/_shared/phoneSigner.jsx
// ───────────────────────────────────────────────────────────────────────────
// Who saved a kitchen reading from a phone (QR sticker screens).
//
//   • the name is ALWAYS the signed-in account — never typed;
//   • the employee number is typed once on the phone and is required before
//     any save. It is remembered on this phone per account (a convenience
//     cache only — the number that counts is the one saved on every row).
//
// Every phone row gets:
//   enteredBy   — account name
//   enteredByNo — employee number
// and the sheet's own "who" column (Checked by / Monitored by / Verified by …)
// gets "Name (#1234)" so the View pages and exports show both at once.
// ───────────────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from "react";
import { getCurrentUser } from "../../../../../utils/perms";
import { useKitchenLang } from "./ReportHeader";

const norm = (s) => String(s ?? "").trim();

export const accountName = () => {
  const u = getCurrentUser() || {};
  return norm(u.displayName || u.name || u.fullName || u.username);
};
const accountKey = () => {
  const u = getCurrentUser() || {};
  return `pos19PhoneEmpNo:${norm(u.username || u.id || u.name) || "anon"}`;
};

/** "Name (#1234)" — what the sheet's who-column shows. */
export const signerLabel = (name, empNo) => [norm(name), norm(empNo) && `(#${norm(empNo)})`].filter(Boolean).join(" ");

/**
 * The phone signer: account name + typed employee number.
 *   signer.error()        → "" or why a save must wait
 *   signer.stamp(whoKey)  → fields to spread on a saved row
 */
export function usePhoneSigner() {
  const name = accountName();
  const ar = useKitchenLang() === "ar";
  const [empNo, setEmpNoState] = useState(() => {
    try { return localStorage.getItem(accountKey()) || ""; } catch { return ""; }
  });
  useEffect(() => {
    try { if (norm(empNo)) localStorage.setItem(accountKey(), norm(empNo)); } catch (err) { console.warn("phoneSigner.jsx: ignored error", err); /* cache only */  }
  }, [empNo]);
  const setEmpNo = (v) => setEmpNoState(String(v ?? "").replace(/[^\dA-Za-z-]/g, "").slice(0, 20));

  const error = () => {
    if (!name) return ar ? "⚠️ سجّل الدخول أولاً — التقرير بينحفظ باسم حسابك" : "⚠️ Sign in first — the report is saved under your account name";
    if (!norm(empNo)) return ar ? "⚠️ اكتب رقمك الوظيفي أولاً (أعلى الصفحة)" : "⚠️ Type your employee number first (top of the page)";
    return "";
  };
  const stamp = (whoKey) => {
    const s = { enteredBy: name, enteredByNo: norm(empNo) };
    if (whoKey && whoKey !== "enteredBy") s[whoKey] = signerLabel(name, empNo);
    return s;
  };
  return { name, empNo, setEmpNo, error, stamp, ar, label: signerLabel(name, empNo) };
}

/** The bar at the top of every phone screen: locked account name + employee number box. */
export function SignerBar({ signer }) {
  const missingNo = !norm(signer.empNo);
  const T = (en, a) => (signer.ar ? a : en);
  return (
    <div style={{
      background: "#fff", border: `1px solid ${missingNo ? "#fca5a5" : "#bbf7d0"}`, borderRadius: 14,
      padding: 12, marginBottom: 10, boxShadow: "0 2px 10px rgba(15,23,42,.05)",
    }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: 8, alignItems: "end" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: "#64748b", marginBottom: 4 }}>👤 {T("Checked by (your account)", "الفاحص (حسابك)")}</div>
          <div title={T("Comes from the signed-in account", "من الحساب المسجّل")} style={{
            padding: "10px 12px", borderRadius: 10, background: "#f1f5f9", border: "1px solid #e2e8f0",
            fontWeight: 900, color: "#0b1f4d", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          }}>
            {signer.name || T("— not signed in —", "— غير مسجّل الدخول —")}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 800, color: missingNo ? "#b91c1c" : "#64748b", marginBottom: 4 }}>🪪 {T("Employee no.", "الرقم الوظيفي")}</div>
          <input
            value={signer.empNo}
            onChange={(e) => signer.setEmpNo(e.target.value)}
            inputMode="numeric"
            placeholder={T("e.g. 1234", "مثلاً 1234")}
            style={{
              width: "100%", boxSizing: "border-box", borderRadius: 10, padding: "10px 12px", fontSize: 16, fontWeight: 900,
              textAlign: "center", border: `1.5px solid ${missingNo ? "#ef4444" : "#86efac"}`, background: missingNo ? "#fef2f2" : "#fff",
            }}
          />
        </div>
      </div>
    </div>
  );
}
