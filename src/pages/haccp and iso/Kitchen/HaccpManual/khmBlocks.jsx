// src/pages/haccp and iso/Kitchen/HaccpManual/khmBlocks.jsx
// Renderers for every block type used in the Kitchen HACCP Manual content.
// Each renderer receives { block, ctx } where ctx = { lang, reg, go, printing,
// sections, chapters }. Everything shown follows ctx.lang.

import React from "react";
import mawashiLogo from "../../../../assets/almawashi-logo.jpg";
import { KHM_CHAPTERS, KHM_META, KHM_RECORDS, L, tx } from "./khmBase";
import {
  CCP_PLAN, FLOWS, HAZARDS, OPRP_PLAN, PRODUCTS, RECORDS_INDEX, VALIDATION, significance,
} from "./khmHaccp";
import { REGISTER_TABLES, isApproved } from "./khmRegister";
import { ovOf } from "./khmContent";
import { RichParagraphs, rich } from "./khmRich";
import { htmlToText } from "./khmRichCore";

/* ───────────────────────── register values in Arabic ─────────────────────────
   The register holds what people type (names, roles). The default role
   strings have an Arabic twin so the Arabic view never mixes languages. */

const DATA_AR = {
  "QC Manager — HACCP Team Leader": "مدير الجودة — قائد فريق HACCP",
  "QC Manager": "مدير الجودة",
  "Executive Manager": "المدير التنفيذي",
  "Head Chef — Person in Charge": "رئيس الطهاة — الشخص المسؤول",
  "Head Chef — Person in Charge, Al Warqa kitchen": "رئيس الطهاة — الشخص المسؤول، مطبخ الورقاء",
  "Head Chef / PIC": "رئيس الطهاة / الشخص المسؤول",
  "Kitchen Supervisor": "مشرف المطبخ",
  "QC Officer": "مسؤول الجودة",
  "Logistics In-charge": "مسؤول النقل",
  "Maintenance In-charge": "مسؤول الصيانة",
  Purchasing: "المشتريات",
  "Master — electronic (this system)": "النسخة الرئيسية — إلكترونية (هذا النظام)",
  Electronic: "إلكترونية",
  Printed: "مطبوعة",
  All: "الكل",
  "Top-management sponsor": "راعٍ من الإدارة العليا",
  "Team Leader": "قائد الفريق",
  "Member — production": "عضو — الإنتاج",
  "Member — quality": "عضو — الجودة",
  "Member — logistics": "عضو — النقل",
  "Member — engineering": "عضو — الهندسة",
  "Member — purchasing": "عضو — المشتريات",
  "Advanced HACCP": "HACCP متقدم",
  "EFST, HACCP": "EFST، HACCP",
  "Recall Coordinator": "منسق الاستدعاء",
  "Decision & authority liaison": "القرار والتواصل مع الجهات",
  "Production records & stock": "سجلات الإنتاج والمخزون",
  "Branch & delivery tracing": "تتبع الفروع والتوصيل",
  "Supplier liaison": "التواصل مع الموردين",
  "B1 — Cooked main course": "ب1 — الأطباق الرئيسية المطبوخة",
  "B2 — Salads & cold mezze": "ب2 — السلطات والمقبلات الباردة",
  "Al Mawashi Braai Restaurant L.L.C.": "مطعم المواشي براي ذ.م.م",
  "Al Warqa Co-operative premises, Al Warqa, Dubai, United Arab Emirates":
    "مبنى جمعية الورقاء التعاونية، الورقاء، دبي، الإمارات العربية المتحدة",
};

export function dataText(v, lang) {
  const s = v == null ? "" : String(v);
  if (lang !== "ar") return s;
  if (DATA_AR[s]) return DATA_AR[s];
  // Automatic amendment description (khmContent.autoReason).
  const auto = s.match(/^Text edited in section (.+)$/);
  return auto ? `تعديل نص في القسم ${auto[1]}` : s;
}

/** DD/MM/YYYY from YYYY-MM-DD (or as typed). */
export function fmtDate(v) {
  if (!v) return "";
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
}

const T = {
  records: L("Records in the system:", "السجلات في النظام:"),
  pending: L("Pending approval", "بانتظار الاعتماد"),
  draft: L("DRAFT — awaiting approval", "مسودة — بانتظار الاعتماد"),
  approvedOn: L("Approved", "معتمد"),
  toBeNamed: L("To be nominated", "يُحدَّد لاحقاً"),
  notSet: L("Not recorded yet", "لم يُسجَّل بعد"),
  notSetClick: L("Not recorded yet — click to record", "لم يُسجَّل بعد — اضغط للتسجيل"),
  add: L("Add", "إضافة"),
};

/* ───────────────────────── primitives ───────────────────────── */

/** Empty value: a plain marker, or — where it can be recorded — a button that opens recording. */
function Empty({ ctx, text }) {
  if (ctx.startRecord) {
    return (
      <button type="button" className="khm-empty-btn" onClick={ctx.startRecord}>
        ＋ {tx(text, ctx.lang)}
      </button>
    );
  }
  return <span className="empty">{tx(text, ctx.lang)}</span>;
}

function Table({ head, rows, firstBold = true, className = "" }) {
  return (
    <div className="khm-table-wrap">
      <table className={`khm-table ${className}`}>
        {head ? (
          <thead>
            <tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr>
          </thead>
        ) : null}
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) => (
                <td key={j} className={j === 0 && firstBold ? "first" : ""}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Paragraphs({ text, className = "khm-p" }) {
  return String(text || "")
    .split(/\n{2,}/)
    .map((para, i) => <p key={i} className={className}>{para}</p>);
}

const decisionClass = (d) => (String(d).startsWith("CCP") ? "ccp" : String(d).startsWith("OPRP") ? "oprp" : "prp");

/* ───────────────────────── simple blocks ───────────────────────── */

function PBlock({ block, ctx }) {
  return <RichParagraphs value={block.text} lang={ctx.lang} className={block.added ? "khm-p added" : "khm-p"} />;
}

function HBlock({ block, ctx }) {
  return <h3 className="khm-h fs-md">{rich(block.text, ctx.lang)}</h3>;
}

function ListBlock({ block, ctx }) {
  const Tag = block.ordered ? "ol" : "ul";
  return (
    <Tag className={`khm-list ${block.columns === 2 ? "cols-2" : ""}`}>
      {block.items.map((it, i) => <li key={i}>{rich(it, ctx.lang)}</li>)}
    </Tag>
  );
}

function TableBlock({ block, ctx }) {
  return (
    <Table
      head={block.head?.map((h) => rich(h, ctx.lang))}
      rows={block.rows.map((r) => r.map((c) => rich(c, ctx.lang)))}
    />
  );
}

function NoteBlock({ block, ctx }) {
  const icon = { info: "ℹ️", warn: "⚠️", bad: "⛔", good: "✅" }[block.tone] || "ℹ️";
  return (
    <div className={`khm-note ${block.tone || "info"}`}>
      <span aria-hidden="true">{icon}</span>
      <span>{rich(block.text, ctx.lang)}</span>
    </div>
  );
}

function QuoteBlock({ block, ctx }) {
  return <div className="khm-quote">{rich(block.text, ctx.lang)}</div>;
}

function DefsBlock({ block, ctx }) {
  return (
    <div className="khm-defs">
      {block.items.map(([term, def], i) => (
        <div key={i} className="khm-def">
          <b>{rich(term, ctx.lang)}</b>
          <span>{rich(def, ctx.lang)}</span>
        </div>
      ))}
    </div>
  );
}

function LimitsBlock({ block, ctx }) {
  return (
    <div className="khm-limits">
      {block.items.map((it, i) => (
        <div key={i} className={`khm-limit ${block.tone === "ccp" ? "ccp" : ""}`}>
          <div className="lbl fs-sm">{rich(it.label, ctx.lang)}</div>
          <div className="val fs-lg">{rich(it.value, ctx.lang)}</div>
          {it.sub ? <div className="sub fs-xs">{rich(it.sub, ctx.lang)}</div> : null}
        </div>
      ))}
    </div>
  );
}

function RecordLinks({ keys, ctx }) {
  const items = keys.map((k) => ({ k, r: KHM_RECORDS[k] })).filter((x) => x.r);
  if (!items.length) return null;
  return (
    <div className="khm-records">
      <span className="lead fs-xs">{tx(T.records, ctx.lang)}</span>
      {items.map(({ k, r }) => (
        <button
          key={k}
          type="button"
          className="khm-rec fs-xs"
          onClick={() => ctx.go(r.route, r.title)}
          title={r.route}
        >
          📄 {tx(r.title, ctx.lang)}
          {r.ref ? <span className="fs-xxs" style={{ opacity: 0.7 }}>· {r.ref}</span> : null}
        </button>
      ))}
    </div>
  );
}

function RecordsBlock({ block, ctx }) {
  return <RecordLinks keys={block.keys} ctx={ctx} />;
}

/* ───────────────────────── register-driven blocks ───────────────────────── */

function cellValue(col, value, lang) {
  if (!value) return null;
  return col.type === "date" ? fmtDate(value) : dataText(value, lang);
}

export function RegisterBlock({ block, ctx }) {
  const def = REGISTER_TABLES[block.key];
  const rows = ctx.reg?.[block.key] || [];
  if (!def) return null;
  return (
    <div className="khm-table-wrap">
      <table className="khm-table">
        <thead>
          <tr>{def.cols.map((c) => <th key={c.key} style={c.width ? { width: c.width } : undefined}>{tx(c.label, ctx.lang)}</th>)}</tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((r, i) => (
            <tr key={i}>
              {def.cols.map((c, j) => {
                const v = cellValue(c, r[c.key], ctx.lang);
                const blank = c.key === "name" || c.key === "holder" ? T.toBeNamed : null;
                return (
                  <td key={c.key} className={j === 0 ? "first" : ""}>
                    {v || (blank ? <Empty ctx={ctx} text={blank} /> : ctx.startRecord ? <Empty ctx={ctx} text={T.add} /> : <span className="empty">—</span>)}
                  </td>
                );
              })}
            </tr>
          )) : (
            <tr><td colSpan={def.cols.length} className="center"><Empty ctx={ctx} text={T.notSet} /></td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function CoverBlock({ ctx }) {
  const { lang, reg } = ctx;
  const approved = isApproved(reg);
  const cells = [
    [L("Document no.", "رقم الوثيقة"), KHM_META.docNo],
    [L("Issue / Revision", "الإصدار / المراجعة"), `${reg.docIssue} / ${reg.docRevision}`],
    [L("Issue date", "تاريخ الإصدار"), fmtDate(reg.issueDate || reg.approval?.approved?.date) || tx(T.pending, lang)],
    [L("Status", "الحالة"), approved ? tx(T.approvedOn, lang) : tx(T.draft, lang)],
    [L("Supersedes", "يحل محل"), tx(KHM_META.supersedes, lang)],
    [L("Basis", "الأساس"), tx(KHM_META.standard, lang)],
  ];
  return (
    <div className="khm-cover">
      <img src={mawashiLogo} alt="Al Mawashi" />
      <div className="brand fs-sm">{KHM_META.brand}</div>
      <h1 className="fs-xxl">{tx(KHM_META.title, lang)}</h1>
      <div className="site fs-md">{tx(KHM_META.site, lang)}</div>
      <div className="company fs-sm">{tx(KHM_META.company, lang)}</div>
      <div className="grid">
        {cells.map(([k, v], i) => (
          <div key={i} className="cell">
            <span className="fs-xxs">{tx(k, lang)}</span>
            <b className={i === 3 ? (approved ? "" : "fs-sm") : "fs-sm"} style={i === 3 ? { color: approved ? "#0b7c71" : "#a16207" } : undefined}>{v}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export const APPROVAL_LABEL = {
  prepared: L("Prepared by", "أعدّه"),
  reviewed: L("Reviewed by", "راجعه"),
  approved: L("Approved by", "اعتمده"),
};

export function ApprovalBlock({ ctx }) {
  const a = ctx.reg?.approval || {};
  return (
    <div className="khm-approval">
      {["prepared", "reviewed", "approved"].map((k) => {
        const p = a[k] || {};
        return (
          <div key={k} className="box">
            <span className="fs-xxs">{tx(APPROVAL_LABEL[k], ctx.lang)}</span>
            <b className="fs-md">{p.name ? dataText(p.name, ctx.lang) : <Empty ctx={ctx} text={T.toBeNamed} />}</b>
            <em className="fs-sm">{dataText(p.role, ctx.lang)}</em>
            <div className={`date fs-xs ${p.date ? "" : "pending"}`}>
              {p.date ? `✔ ${fmtDate(p.date)}` : tx(T.pending, ctx.lang)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ApprovalLineBlock({ block, ctx }) {
  const p = ctx.reg?.approval?.[block.who] || {};
  return (
    <div className="khm-note good">
      <span aria-hidden="true">✍️</span>
      <span>
        {tx(APPROVAL_LABEL[block.who], ctx.lang)}: <b>{dataText(p.name, ctx.lang) || "—"}</b>
        {p.role ? ` — ${dataText(p.role, ctx.lang)}` : ""}
        {" · "}
        {p.date ? fmtDate(p.date) : tx(T.pending, ctx.lang)}
      </span>
    </div>
  );
}

export const SITE_FIELDS = [
  ["legalName", L("Legal entity", "الكيان القانوني")],
  ["address", L("Address", "العنوان")],
  ["tradeLicence", L("Trade licence no.", "رقم الرخصة التجارية")],
  ["dmPermit", L("DM food establishment permit", "تصريح المنشأة الغذائية من البلدية")],
  ["phone", L("Telephone", "الهاتف")],
  ["email", L("E-mail", "البريد الإلكتروني")],
  ["hours", L("Operating hours", "ساعات التشغيل")],
];

export function SiteInfoBlock({ ctx }) {
  const s = ctx.reg?.site || {};
  return (
    <Table
      rows={SITE_FIELDS.map(([k, label]) => [
        tx(label, ctx.lang),
        s[k] ? dataText(s[k], ctx.lang) : <Empty ctx={ctx} text={T.notSetClick} />,
      ])}
    />
  );
}

/* ───────────────────────── structural blocks ───────────────────────── */

function TocBlock({ ctx }) {
  return (
    <div className="khm-defs">
      {KHM_CHAPTERS.map((ch) => (
        <div key={ch.id} className="khm-def" style={{ gridTemplateColumns: "1fr" }}>
          <b className="fs-md">{ch.icon} {tx(ch.title, ctx.lang)}</b>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {ctx.sections.filter((s) => s.chapter === ch.id).map((s) => (
              <button key={s.id} type="button" className="khm-rec fs-xs" onClick={() => ctx.open(s.id)}>
                <b>{s.id}</b> {tx(s.title, ctx.lang)}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function OrgChartBlock({ ctx }) {
  const n = (en, ar, cls = "", sub) => (
    <div className={`node ${cls}`}>
      {tx(L(en, ar), ctx.lang)}
      {sub ? <small className="fs-xxs">{tx(sub, ctx.lang)}</small> : null}
    </div>
  );
  return (
    <div className="khm-org">
      <div className="row">{n("Executive Manager", "المدير التنفيذي", "top", L("Top Management", "الإدارة العليا"))}</div>
      <div className="down">▼</div>
      <div className="row">
        {n("QC Manager", "مدير الجودة", "qc", L("HACCP Team Leader", "قائد فريق HACCP"))}
        {n("Head Chef", "رئيس الطهاة", "", L("Person in Charge (PIC)", "الشخص المسؤول (PIC)"))}
        {n("Logistics In-charge", "مسؤول النقل")}
        {n("Maintenance In-charge", "مسؤول الصيانة")}
        {n("Purchasing", "المشتريات")}
      </div>
      <div className="down">▼</div>
      <div className="row">
        {n("QC Officer", "مسؤول الجودة", "qc")}
        {n("Kitchen Supervisors", "مشرفو المطبخ")}
        {n("Drivers", "السائقون")}
      </div>
      <div className="down">▼</div>
      <div className="row">{n("Cooks, salad & food handlers, stewards", "الطهاة وعمال السلطات ومتداولو الغذاء وعمال النظافة")}</div>
    </div>
  );
}

const TWELVE_STEPS = [
  [L("Assemble the HACCP team", "تشكيل فريق HACCP"), "1.6"],
  [L("Describe the products", "وصف المنتجات"), "A.1 · A.2"],
  [L("Identify intended use and consumers", "تحديد الاستخدام المقصود والمستهلكين"), "A.1 · A.2"],
  [L("Construct the flow diagrams", "إعداد مخططات العملية"), "B.1 · B.2"],
  [L("Confirm the flow diagrams on site", "التحقق الميداني من المخططات"), "B.3"],
  [L("List hazards, analyse and identify control measures", "حصر المخاطر وتحليلها وتحديد إجراءات التحكم"), "C.1 · C.2"],
  [L("Determine the CCPs", "تحديد نقاط التحكم الحرجة"), "1.8 · C"],
  [L("Establish validated critical limits", "وضع حدود حرجة مصادق عليها"), "D.1 · E"],
  [L("Establish monitoring for each CCP", "وضع المراقبة لكل نقطة حرجة"), "D.1"],
  [L("Establish corrective actions", "وضع الإجراءات التصحيحية"), "D.1 · 6.3"],
  [L("Validate the plan and establish verification", "المصادقة على الخطة ووضع التحقق"), "E · 6.4"],
  [L("Establish documentation and records", "وضع التوثيق والسجلات"), "6.7"],
];

function StepsBlock({ ctx }) {
  return (
    <div className="khm-steps">
      {TWELVE_STEPS.map(([label, ref], i) => (
        <div key={i} className="khm-step">
          <div className="n fs-sm">{i + 1}</div>
          <div>
            <b className="fs-sm">{tx(label, ctx.lang)}</b>
            <span className="fs-xxs">→ {ref}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

const TREE = [
  {
    q: L("Do control measures exist for the identified hazard at this step?", "هل توجد إجراءات تحكم للخطر المحدد في هذه الخطوة؟"),
    yes: L("Go to Q2", "انتقل إلى س2"),
    no: L("Is control at this step necessary for safety? Yes → modify the step, process or product. No → not a CCP.", "هل التحكم في هذه الخطوة ضروري للسلامة؟ نعم ← عدّل الخطوة أو العملية أو المنتج. لا ← ليست نقطة حرجة."),
  },
  {
    q: L("Is the step specifically designed to eliminate the hazard or reduce it to an acceptable level?", "هل الخطوة مصممة خصيصاً للقضاء على الخطر أو خفضه إلى مستوى مقبول؟"),
    yes: L("CCP", "نقطة تحكم حرجة CCP"),
    no: L("Go to Q3", "انتقل إلى س3"),
  },
  {
    q: L("Could contamination occur, or the hazard increase, to an unacceptable level?", "هل يمكن أن يحدث تلوث أو أن يزداد الخطر إلى مستوى غير مقبول؟"),
    yes: L("Go to Q4", "انتقل إلى س4"),
    no: L("Not a CCP", "ليست نقطة حرجة"),
  },
  {
    q: L("Will a later step eliminate the hazard or reduce it to an acceptable level?", "هل ستقضي خطوة لاحقة على الخطر أو تخفضه إلى مستوى مقبول؟"),
    yes: L("Not a CCP at this step (OPRP or PRP)", "ليست نقطة حرجة في هذه الخطوة (OPRP أو PRP)"),
    no: L("CCP", "نقطة تحكم حرجة CCP"),
  },
];

function DecisionTreeBlock({ ctx }) {
  return (
    <div className="khm-tree">
      {TREE.map((t, i) => (
        <div key={i} className="khm-q">
          <div className="tag fs-md">{ctx.lang === "ar" ? `س${i + 1}` : `Q${i + 1}`}</div>
          <div>
            <div className="text">{tx(t.q, ctx.lang)}</div>
            <div className="ans">
              <span className={`khm-chip ${tx(t.yes, "en") === "CCP" ? "ccp" : "good"} fs-xs`}>{ctx.lang === "ar" ? "نعم" : "Yes"} → {tx(t.yes, ctx.lang)}</span>
              <span className={`khm-chip ${tx(t.no, "en") === "CCP" ? "ccp" : "info"} fs-xs`}>{ctx.lang === "ar" ? "لا" : "No"} → {tx(t.no, ctx.lang)}</span>
            </div>
          </div>
        </div>
      ))}
      <div className="khm-note info">
        <span aria-hidden="true">ℹ️</span>
        <span>{tx(L(
          "Where the tree points to a CCP but monitoring cannot be done in real time against a critical limit, the team may categorise the control as an OPRP using the ISO 22000:2018 clause 8.5.2.4 criteria. The reason is written in the justification column of the hazard analysis.",
          "عندما تشير الشجرة إلى نقطة حرجة لكن لا يمكن المراقبة لحظياً مقابل حد حرج، يجوز للفريق تصنيف الضابط كبرنامج أولي تشغيلي OPRP وفق معايير البند 8.5.2.4 من ISO 22000:2018، ويُكتب السبب في عمود التبرير في تحليل المخاطر."
        ), ctx.lang)}</span>
      </div>
    </div>
  );
}

function MatrixBlock({ ctx }) {
  const lv = [L("Low (1)", "منخفض (1)"), L("Medium (2)", "متوسط (2)"), L("High (3)", "مرتفع (3)")];
  const cls = (score) => (score >= 6 ? "high" : score >= 4 ? "mid" : "low");
  return (
    <div className="khm-matrix">
      <div className="hd fs-xs">{tx(L("Severity ↓ / Likelihood →", "الشدة ↓ / الاحتمالية ←"), ctx.lang)}</div>
      {lv.map((l, i) => <div key={i} className="hd fs-xs">{tx(l, ctx.lang)}</div>)}
      {[3, 2, 1].map((sev) => (
        <React.Fragment key={sev}>
          <div className="hd fs-xs">{tx(lv[sev - 1], ctx.lang)}</div>
          {[1, 2, 3].map((lik) => {
            const score = sev * lik;
            return (
              <div key={lik} className={`cell ${cls(score)}`}>
                <span className="fs-lg">{score}</span>
                <span className="fs-xxs">{score >= 4 ? tx(L("Significant", "جوهري"), ctx.lang) : "PRP"}</span>
              </div>
            );
          })}
        </React.Fragment>
      ))}
    </div>
  );
}

function ZonesBlock({ ctx }) {
  const Z = ({ en, ar, cls }) => <span className={`khm-zone ${cls} fs-sm`}>{tx(L(en, ar), ctx.lang)}</span>;
  const A = () => <span className="khm-arrow">{ctx.lang === "ar" ? "←" : "→"}</span>;
  return (
    <div className="khm-zones">
      <Z en="Receiving" ar="الاستلام" cls="dirty" /><A />
      <Z en="Dry · chilled · frozen storage" ar="التخزين الجاف · المبرّد · المجمّد" cls="dirty" /><A />
      <Z en="Raw meat / poultry preparation" ar="تحضير اللحوم / الدواجن النيئة" cls="dirty" />
      <Z en="Vegetable washing & sanitising" ar="غسل وتعقيم الخضار" cls="dirty" /><A />
      <Z en="Cooking" ar="الطبخ" cls="hot" /><A />
      <Z en="Hot holding · blast chilling" ar="الحفظ الساخن · التبريد السريع" cls="hot" /><A />
      <Z en="Cold (high-risk) preparation" ar="التحضير البارد (عالي الخطورة)" cls="clean" /><A />
      <Z en="Packing & labelling" ar="التعبئة ووضع الملصقات" cls="clean" /><A />
      <Z en="Dispatch / driver handover" ar="الإرسال / التسليم للسائق" cls="clean" />
    </div>
  );
}

const COLORS = [
  ["#dc2626", L("Red — raw red meat", "أحمر — اللحوم الحمراء النيئة")],
  ["#facc15", L("Yellow — raw poultry", "أصفر — الدواجن النيئة")],
  ["#2563eb", L("Blue — raw fish & seafood", "أزرق — الأسماك والمأكولات البحرية النيئة")],
  ["#16a34a", L("Green — fruit, vegetables & salads", "أخضر — الفواكه والخضار والسلطات")],
  ["#92400e", L("Brown — cooked meat & poultry", "بني — اللحوم والدواجن المطبوخة")],
  ["#f8fafc", L("White — dairy & bakery", "أبيض — الألبان والمخبوزات")],
];

function ColorCodeBlock({ ctx }) {
  return (
    <div className="khm-colors">
      {COLORS.map(([c, label]) => (
        <div key={c} className="khm-color fs-sm"><i style={{ background: c }} />{tx(label, ctx.lang)}</div>
      ))}
    </div>
  );
}

const ALLERGENS = [
  [true, L("Cereals containing gluten (wheat, barley, oats…)", "الحبوب المحتوية على الغلوتين (القمح، الشعير، الشوفان…)")],
  [true, L("Crustaceans", "القشريات")],
  [true, L("Eggs", "البيض")],
  [true, L("Fish", "الأسماك")],
  [true, L("Peanuts", "الفول السوداني")],
  [true, L("Soybeans", "فول الصويا")],
  [true, L("Milk and dairy (incl. lactose)", "الحليب ومشتقاته (ومنها اللاكتوز)")],
  [true, L("Tree nuts (almond, cashew, pistachio, walnut…)", "المكسرات (اللوز، الكاجو، الفستق، الجوز…)")],
  [true, L("Sulphites ≥ 10 mg/kg", "الكبريتيت ≥ 10 ملغ/كغ")],
  [false, L("Sesame (tahini)", "السمسم (الطحينة)")],
  [false, L("Mustard", "الخردل")],
  [false, L("Celery", "الكرفس")],
  [false, L("Lupin", "الترمس")],
  [false, L("Molluscs", "الرخويات")],
];

function AllergensBlock({ ctx }) {
  return (
    <>
      <div className="khm-allergens">
        {ALLERGENS.map(([core, label], i) => (
          <div key={i} className={`khm-allergen fs-sm ${core ? "core" : ""}`}>
            <span aria-hidden="true">{core ? "🔴" : "🟠"}</span>{tx(label, ctx.lang)}
          </div>
        ))}
      </div>
      <p className="khm-p fs-xs" style={{ marginTop: 10, color: "#8a99ad" }}>
        {tx(L(
          "🔴 Mandatory declaration under UAE.S GSO 9.  🟠 Also declared by company policy — sesame is used widely (tahini, hummus, muttabal).",
          "🔴 إعلان إلزامي وفق UAE.S GSO 9.  🟠 يُعلن أيضاً بسياسة الشركة — السمسم مستخدم بكثرة (الطحينة، الحمص، المتبل)."
        ), ctx.lang)}
      </p>
    </>
  );
}

/* ───────────────────────── HACCP annex blocks ───────────────────────── */

function ProductBlock({ block, ctx }) {
  const p = PRODUCTS[block.id];
  if (!p) return null;
  return (
    <>
      <h3 className="khm-h fs-md">{tx(p.title, ctx.lang)}</h3>
      <Table
        head={[tx(L("Parameter", "البند"), ctx.lang), tx(L("Description", "الوصف"), ctx.lang)]}
        rows={p.rows.map(([k, v], r) => [tx(k, ctx.lang), rich(ovOf(ctx)(`data:product:${block.id}:${r}`, v), ctx.lang)])}
      />
      <RecordLinks keys={["menu"]} ctx={ctx} />
    </>
  );
}

function FlowBlock({ block, ctx }) {
  const f = FLOWS[block.id];
  if (!f) return null;
  const ccps = new Set();
  f.stages.flat().forEach((s) => s.code && ccps.add(s.code));
  return (
    <>
      <div className="khm-legend">
        <span className="khm-chip ccp fs-xs">🎯 CCP</span>
        <span className="khm-chip oprp fs-xs">◆ OPRP</span>
        <span className="khm-chip temp fs-xs">🌡️ {tx(L("Limit", "الحد"), ctx.lang)}</span>
        <span className="khm-chip fs-xs">{[...ccps].sort().join(" · ")}</span>
      </div>
      <div className="khm-flow">
        {f.stages.map((stage, i) => (
          <React.Fragment key={i}>
            {i > 0 ? <div className="conn fs-lg">▼</div> : null}
            <div className="stage" style={{ gridTemplateColumns: `repeat(${stage.length}, minmax(0, 1fr))` }}>
              {stage.map((s, j) => {
                const kind = s.code ? decisionClass(s.code) : "";
                return (
                  <div key={j} className={`node ${kind}`}>
                    <div className="fs-sm">{tx(s.label, ctx.lang)}</div>
                    {s.code || s.temp ? (
                      <div className="meta">
                        {s.code ? <span className={`khm-chip ${kind} fs-xxs`}>{kind === "ccp" ? "🎯" : "◆"} {s.code}</span> : null}
                        {s.temp ? <span className="khm-chip temp fs-xxs">🌡️ {s.temp}</span> : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </React.Fragment>
        ))}
        <div className="side fs-sm">🗑️ {tx(f.side, ctx.lang)}</div>
      </div>
    </>
  );
}

const TYPE_LABEL = {
  B: L("B — Biological", "ب — بيولوجي"),
  C: L("C — Chemical", "ك — كيميائي"),
  A: L("A — Allergen", "ح — مسبب حساسية"),
  P: L("P — Physical", "ف — فيزيائي"),
};
const TYPE_SHORT = { B: L("B", "ب"), C: L("C", "ك"), A: L("A", "ح"), P: L("P", "ف") };

function HazardKeyBlock({ ctx }) {
  return (
    <div className="khm-legend">
      {Object.values(TYPE_LABEL).map((l, i) => <span key={i} className="khm-chip fs-xs">{tx(l, ctx.lang)}</span>)}
      <span className="khm-chip fs-xs">L × S = {tx(L("score", "الدرجة"), ctx.lang)}</span>
      <span className="khm-chip good fs-xs">1–3 PRP</span>
      <span className="khm-chip oprp fs-xs">≥ 4 {tx(L("significant → decision tree", "جوهري ← شجرة القرار"), ctx.lang)}</span>
    </div>
  );
}

const yn = (v, lang) => (lang === "ar" ? { Y: "نعم", N: "لا" }[v] || v : v);

function HazardsBlock({ block, ctx }) {
  const data = HAZARDS[block.id];
  if (!data) return null;
  const { lang } = ctx;
  const ov = ovOf(ctx);
  const head = [
    L("Process step", "خطوة العملية"), L("Type", "النوع"), L("Hazard", "الخطر"),
    "L", "S", L("Score", "الدرجة"), L("Control measure", "إجراء التحكم"),
    lang === "ar" ? "س1" : "Q1", lang === "ar" ? "س2" : "Q2", lang === "ar" ? "س3" : "Q3", lang === "ar" ? "س4" : "Q4",
    L("Decision", "القرار"), L("Justification", "التبرير"),
  ];
  return (
    <div className="khm-table-wrap">
      <table className="khm-table" style={{ minWidth: 1180 }}>
        <thead>
          <tr>{head.map((h, i) => <th key={i} className={(i >= 3 && i <= 5) || (i >= 7 && i <= 10) ? "center" : ""}>{tx(h, lang)}</th>)}</tr>
        </thead>
        <tbody>
          {data.steps.map((st, si) =>
            st.hazards.map((hz, hi) => {
              const score = hz.l * hz.s;
              const sig = significance(score);
              return (
                <tr key={`${si}-${hi}`}>
                  {hi === 0 ? <td className="step" rowSpan={st.hazards.length}>{si + 1}. {tx(st.step, lang)}</td> : null}
                  <td className="center"><span className="khm-chip fs-xxs" title={tx(TYPE_LABEL[hz.type], lang)}>{tx(TYPE_SHORT[hz.type], lang)}</span></td>
                  <td>{rich(ov(`data:hazard:${block.id}:${si}:${hi}:hazard`, hz.hazard), lang)}</td>
                  <td className="num">{hz.l}</td>
                  <td className="num">{hz.s}</td>
                  <td className="num"><span className={`khm-chip ${sig === "significant" ? "oprp" : "good"} fs-xxs`}>{score}</span></td>
                  <td>{rich(ov(`data:hazard:${block.id}:${si}:${hi}:measure`, hz.measure), lang)}</td>
                  {hz.q.map((v, qi) => <td key={qi} className="num">{yn(v, lang)}</td>)}
                  <td className="center"><span className={`khm-chip ${decisionClass(hz.decision)} fs-xxs`}>{hz.decision}</span></td>
                  <td className="fs-xs">{rich(ov(`data:hazard:${block.id}:${si}:${hi}:why`, hz.why), lang)}</td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

function Field({ label, children, className = "" }) {
  return (
    <div className={`khm-ccp-field ${className}`}>
      <span className="fs-xxs">{label}</span>
      <div>{children}</div>
    </div>
  );
}

function CcpPlanBlock({ ctx }) {
  const { lang } = ctx;
  const ov = ovOf(ctx);
  return (
    <div>
      {CCP_PLAN.map((p) => (
        <div key={p.code} className="khm-ccp">
          <div className="khm-ccp-head">
            <span className="khm-chip ccp fs-sm">🎯 {p.code}</span>
            <b className="fs-md">{tx(p.step, lang)}</b>
          </div>
          <div className="khm-ccp-body">
            <Field label={tx(L("Significant hazard", "الخطر الجوهري"), lang)}>{rich(ov(`data:ccp:${p.code}:hazard`, p.hazard), lang)}</Field>
            <Field label={tx(L("Critical limit", "الحد الحرج"), lang)} className="limit">{rich(ov(`data:ccp:${p.code}:limit`, p.limit), lang)}</Field>
            <Field label={tx(L("Monitoring", "المراقبة"), lang)}>
              <div className="khm-ccp-mon fs-sm">
                <i>{tx(L("What", "ماذا"), lang)}</i><span>{rich(ov(`data:ccp:${p.code}:what`, p.what), lang)}</span>
                <i>{tx(L("How", "كيف"), lang)}</i><span>{rich(ov(`data:ccp:${p.code}:how`, p.how), lang)}</span>
                <i>{tx(L("When", "متى"), lang)}</i><span>{rich(ov(`data:ccp:${p.code}:freq`, p.freq), lang)}</span>
                <i>{tx(L("Who", "من"), lang)}</i><span>{rich(ov(`data:ccp:${p.code}:who`, p.who), lang)}</span>
              </div>
            </Field>
            <Field label={tx(L("Correction & corrective action", "التصحيح والإجراء التصحيحي"), lang)}>{rich(ov(`data:ccp:${p.code}:action`, p.action), lang)}</Field>
            <Field label={tx(L("Verification", "التحقق"), lang)}>{rich(ov(`data:ccp:${p.code}:verify`, p.verify), lang)}</Field>
            <Field label={tx(L("Records", "السجلات"), lang)}>
              <RecordLinks keys={p.records} ctx={ctx} />
            </Field>
          </div>
        </div>
      ))}
    </div>
  );
}

function OprpPlanBlock({ ctx }) {
  const { lang } = ctx;
  const ov = ovOf(ctx);
  return (
    <div>
      {OPRP_PLAN.map((p) => (
        <div key={p.code} className="khm-ccp oprp">
          <div className="khm-ccp-head">
            <span className="khm-chip oprp fs-sm">◆ {p.code}</span>
            <b className="fs-md">{tx(p.step, lang)}</b>
          </div>
          <div className="khm-ccp-body">
            <Field label={tx(L("Action criterion", "معيار الإجراء"), lang)} className="limit">{rich(ov(`data:oprp:${p.code}:criterion`, p.criterion), lang)}</Field>
            <Field label={tx(L("Monitoring", "المراقبة"), lang)}>{rich(ov(`data:oprp:${p.code}:monitoring`, p.monitoring), lang)}</Field>
            <Field label={tx(L("When not met", "عند عدم الاستيفاء"), lang)}>{rich(ov(`data:oprp:${p.code}:action`, p.action), lang)}</Field>
            <Field label={tx(L("Records", "السجلات"), lang)}><RecordLinks keys={p.records} ctx={ctx} /></Field>
          </div>
        </div>
      ))}
    </div>
  );
}

function ValidationBlock({ ctx }) {
  const { lang } = ctx;
  const ov = ovOf(ctx);
  const step = Object.fromEntries(CCP_PLAN.map((p) => [p.code, p.step]));
  return (
    <Table
      head={[tx(L("CCP", "النقطة"), lang), tx(L("Step", "الخطوة"), lang), tx(L("Critical limit", "الحد الحرج"), lang), tx(L("Validation basis", "أساس المصادقة"), lang)]}
      rows={VALIDATION.map(([code, limit, basis], r) => [
        <span className="khm-chip ccp fs-xxs">{code}</span>,
        tx(step[code], lang),
        <b>{rich(ov(`data:val:${r}:limit`, limit), lang)}</b>,
        rich(ov(`data:val:${r}:basis`, basis), lang),
      ])}
    />
  );
}

function RecordsIndexBlock({ ctx }) {
  const { lang } = ctx;
  return (
    <Table
      head={[tx(L("Record", "السجل"), lang), tx(L("Ref.", "المرجع"), lang), tx(L("Frequency", "التكرار"), lang), tx(L("Completed by", "يملؤه"), lang), ""]}
      rows={RECORDS_INDEX.map(([key, freq, who]) => {
        const r = KHM_RECORDS[key];
        return [
          tx(r.title, lang),
          <span className="fs-xs">{r.ref || "—"}</span>,
          tx(freq, lang),
          tx(who, lang),
          ctx.printing ? "" : <button type="button" className="khm-rec fs-xxs" onClick={() => ctx.go(r.route, r.title)}>{tx(L("Open", "فتح"), lang)} ↗</button>,
        ];
      })}
    />
  );
}

/* ───────────────────────── registry ───────────────────────── */

export const BLOCKS = {
  p: PBlock,
  h: HBlock,
  list: ListBlock,
  table: TableBlock,
  note: NoteBlock,
  quote: QuoteBlock,
  defs: DefsBlock,
  limits: LimitsBlock,
  records: RecordsBlock,
  register: RegisterBlock,
  cover: CoverBlock,
  approval: ApprovalBlock,
  approvalLine: ApprovalLineBlock,
  siteInfo: SiteInfoBlock,
  toc: TocBlock,
  orgChart: OrgChartBlock,
  steps: StepsBlock,
  decisionTree: DecisionTreeBlock,
  matrix: MatrixBlock,
  zones: ZonesBlock,
  colorCode: ColorCodeBlock,
  allergens: AllergensBlock,
  product: ProductBlock,
  flow: FlowBlock,
  hazardKey: HazardKeyBlock,
  hazards: HazardsBlock,
  ccpPlan: CcpPlanBlock,
  oprpPlan: OprpPlanBlock,
  validation: ValidationBlock,
  recordsIndex: RecordsIndexBlock,
};

export function SectionBody({ section, ctx }) {
  return section.blocks.map((b, i) => {
    const Comp = ctx.blockOverrides?.[b.type] || BLOCKS[b.type];
    if (!Comp) return null;
    return (
      <div key={i} className="khm-block">
        <Comp block={b} ctx={ctx} />
      </div>
    );
  });
}

/* ───────────────────────── search text ───────────────────────── */

/** Flatten everything a section shows (both languages) for the sidebar search. */
export function sectionSearchText(section) {
  const out = [section.id, section.title?.en, section.title?.ar];
  const push = (v) => {
    if (v == null) return;
    if (typeof v === "string" || typeof v === "number") out.push(htmlToText(String(v)));
    else if (Array.isArray(v)) v.forEach(push);
    else if (typeof v === "object") Object.values(v).forEach(push);
  };
  section.blocks.forEach((b) => {
    push(b.text); push(b.items); push(b.head); push(b.rows);
    if (b.type === "product") push(PRODUCTS[b.id]);
    if (b.type === "flow") push(FLOWS[b.id]);
    if (b.type === "hazards") push(HAZARDS[b.id]);
    if (b.type === "ccpPlan") push(CCP_PLAN);
    if (b.type === "oprpPlan") push(OPRP_PLAN);
    if (b.type === "validation") push(VALIDATION);
    if (b.type === "records") b.keys.forEach((k) => push(KHM_RECORDS[k]?.title));
  });
  return out.join(" ").toLowerCase();
}
