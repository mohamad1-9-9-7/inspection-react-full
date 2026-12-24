// src/pages/haccp-iso/Kitchen/HaccpManual/KitchenHaccpManual.jsx
// 📕 Kitchen HACCP Manual — Al Warqa Central (Cloud) Kitchen, POS 19.
// A readable, searchable, printable manual built from data (khmSections*.js,
// khmHaccp.js). People, dates and site details come from one server record
// (khmRegister.js) edited from the page by users with "edit" on the ISO section.
//
// Route: /haccp-iso/kitchen/haccp-manual   (?s=<section id> deep-links)

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import mawashiLogo from "../../../../assets/almawashi-logo.jpg";
import { canEdit, getCurrentUser } from "../../../../utils/perms";
import { HaccpLangToggle } from "../../_shared/haccpI18n";
import { useKitchenLang } from "../kitchenI18n";
import { KHM_CHAPTERS, KHM_META, L, tx } from "./khmBase";
import { SectionBody, sectionSearchText } from "./khmBlocks";
import { applyOverrides, applySectionEdit, makeOv, sectionIsEdited } from "./khmContent";
import ContentEditor from "./khmContentEditor";
import { RECORDABLE_BLOCKS } from "./khmInline";
import RecordPreview from "./khmPreview";
import { loadBookmarks, readCache, saveBookmarks, toggleId } from "./khmBookmarks";
import { isApproved, loadRegister, mergeRegister, saveRegisterFresh } from "./khmRegister";
import RegisterEditor from "./khmRegisterEditor";
import { SECTIONS_ANNEX } from "./khmSectionsAnnex";
import { SECTIONS_GENERAL } from "./khmSectionsGeneral";
import { SECTIONS_OPS } from "./khmSectionsOps";
import { SECTIONS_SYSTEM } from "./khmSectionsSystem";
import { KHM_CSS } from "./khmStyles";

export const KHM_SECTIONS = [...SECTIONS_GENERAL, ...SECTIONS_OPS, ...SECTIONS_SYSTEM, ...SECTIONS_ANNEX];

// Reading size: larger body text by default. The app-wide Aa menu (--app-fs)
// still scales it; the per-page A−/A+ control was removed (it felt like zoom).
const FONT_PX = 20;
const SIDE_KEY = "khm_side_hidden";

const T = {
  back: L("← Kitchen", "→ المطبخ"),
  search: L("Search the manual…", "ابحث في الدليل…"),
  noResults: L("No section matches your search.", "لا يوجد قسم يطابق البحث."),
  print: L("Print / PDF", "طباعة / PDF"),
  edit: L("Edit register", "تعديل السجل"),
  contents: L("Contents", "المحتويات"),
  hideContents: L("Hide contents", "إخفاء القائمة"),
  showContents: L("Show contents", "إظهار القائمة"),
  prev: L("Previous", "السابق"),
  next: L("Next", "التالي"),
  draft: L("Draft", "مسودة"),
  approved: L("Approved", "معتمد"),
  loading: L("Loading the register…", "جارٍ تحميل السجل…"),
  loadFailed: L(
    "Could not load the register from the server — showing default values. Editing is disabled until it loads.",
    "تعذّر تحميل السجل من الخادم — تظهر القيم الافتراضية. التعديل معطّل حتى يتم التحميل."
  ),
  saved: L("Register saved ✔", "تم حفظ السجل ✔"),
  bookmarks: L("Bookmarks", "العلامات"),
  bmAdd: L("Bookmark this page", "ضع علامة على الصفحة"),
  bmRemove: L("Remove bookmark", "إزالة العلامة"),
  bmOn: L("Bookmarked", "معلّمة"),
  bmFailed: L("Could not save the bookmark — try again.", "تعذّر حفظ العلامة — حاول مرة أخرى."),
  savedEdit: L("Changes saved and recorded in the amendment record ✔", "تم حفظ التعديلات وتسجيلها في سجل التعديلات ✔"),
  nothingChanged: L("Nothing changed — nothing was saved.", "لم يتغيّر شيء — لم يُحفظ شيء."),
  editSection: L("Edit this section", "تعديل هذا القسم"),
  edited: L("Edited", "معدّل"),
  saveFailed: L("Save failed — nothing was changed. Try again.", "فشل الحفظ — لم يتغيّر شيء. حاول مرة أخرى."),
  issue: L("Issue", "الإصدار"),
  rev: L("Rev", "المراجعة"),
  page: L("Section", "القسم"),
  of: L("of", "من"),
};

export default function KitchenHaccpManual() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { lang, toggle, dir } = useKitchenLang();
  const t = useCallback((v) => tx(v, lang), [lang]);

  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState({});
  const [sideCollapsed, setSideCollapsed] = useState(true);
  const [sideHidden, setSideHidden] = useState(() => {
    try { return localStorage.getItem(SIDE_KEY) === "1"; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem(SIDE_KEY, sideHidden ? "1" : "0"); } catch (err) { console.warn("KitchenHaccpManual.jsx: ignored error", err); }
  }, [sideHidden]);
  const [printing, setPrinting] = useState(false);

  const [reg, setReg] = useState(() => mergeRegister(null));
  const [, setServerId] = useState(null);
  const [regState, setRegState] = useState("loading"); // loading | ready | failed
  const [editing, setEditing] = useState(false);
  const [editingSection, setEditingSection] = useState(null);
  const [preview, setPreview] = useState(null); // { route, title } — linked page in a pop-up

  /* ── bookmarks (per account, server record; localStorage = cache) ── */
  const bmUser = useMemo(() => {
    const u = getCurrentUser();
    return String(u?.username || u?.id || u?.name || "guest");
  }, []);
  const [bookmarks, setBookmarks] = useState(() => readCache(bmUser));
  const bmServerId = useRef(null);
  const bmLoaded = useRef(false);
  useEffect(() => {
    let alive = true;
    loadBookmarks(bmUser)
      .then((r) => {
        if (!alive) return;
        bmServerId.current = r.serverId;
        bmLoaded.current = true;
        setBookmarks(r.ids);
      })
      .catch(() => { bmLoaded.current = false; });
    return () => { alive = false; };
  }, [bmUser]);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const mainRef = useRef(null);
  const editable = canEdit("iso");

  /* ── register ── */
  useEffect(() => {
    let alive = true;
    loadRegister()
      .then((r) => {
        if (!alive) return;
        setReg(r.register);
        setServerId(r.serverId);
        setRegState("ready");
      })
      .catch(() => alive && setRegState("failed"));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const handleSave = async (draft) => {
    setSaving(true);
    try {
      const u = getCurrentUser();
      const reporter = u?.username || u?.name || "admin";
      // Fresh read first; keep the latest text edits and audit trail untouched.
      const r = await saveRegisterFresh(
        (latest) => ({ ...draft, content: latest.content, history: latest.history }),
        reporter
      );
      setServerId(r.serverId);
      setReg(r.register);
      setEditing(false);
      setToast({ tone: "good", text: T.saved });
    } catch {
      setToast({ tone: "bad", text: T.saveFailed });
    } finally {
      setSaving(false);
    }
  };

  /* ── controlled text edits (one section at a time) ── */
  const handleContentSave = async ({ edits, extra, reason, fields }) => {
    setSaving(true);
    try {
      const u = getCurrentUser();
      const reporter = u?.username || u?.name || "admin";
      const by = u?.name || u?.displayName || u?.username || "—";
      let outcome = null;
      const r = await saveRegisterFresh((latest) => {
        outcome = applySectionEdit(latest, { section: editingSection, edits, extra, reason, by, fields });
        return outcome.changes.length ? outcome.register : null;
      }, reporter);
      setServerId(r.serverId);
      setReg(r.register);
      setEditingSection(null);
      if (!r.saved) setToast({ tone: "good", text: T.nothingChanged });
      else if (outcome?.revisedTo) {
        setToast({
          tone: "warn",
          text: L(
            `Saved — the manual is now Draft Rev ${outcome.revisedTo} and needs re-approval.`,
            `تم الحفظ — أصبح الدليل مسودة بالمراجعة ${outcome.revisedTo} ويحتاج إعادة اعتماد.`
          ),
        });
      } else setToast({ tone: "good", text: T.savedEdit });
    } catch {
      setToast({ tone: "bad", text: T.saveFailed });
    } finally {
      setSaving(false);
    }
  };

  const toggleBookmark = useCallback(async (id) => {
    const prev = bookmarks;
    const next = toggleId(prev, id, KHM_SECTIONS.map((x) => x.id));
    setBookmarks(next); // instant
    try {
      if (!bmLoaded.current) {
        // Never overwrite a list we couldn't read: load it first.
        const r = await loadBookmarks(bmUser);
        bmServerId.current = r.serverId;
        bmLoaded.current = true;
        const merged = toggleId(r.ids, id, KHM_SECTIONS.map((x) => x.id));
        setBookmarks(merged);
        bmServerId.current = await saveBookmarks(bmUser, merged, bmServerId.current);
        return;
      }
      bmServerId.current = await saveBookmarks(bmUser, next, bmServerId.current);
    } catch {
      setBookmarks(prev);
      setToast({ tone: "bad", text: T.bmFailed });
    }
  }, [bookmarks, bmUser]);

  /* ── record one part of the register in place (site, approval, a table…) ── */
  const saveRegisterPart = useCallback(async (build) => {
    const u = getCurrentUser();
    const reporter = u?.username || u?.name || "admin";
    const r = await saveRegisterFresh(build, reporter);
    setServerId(r.serverId);
    setReg(r.register);
    setToast({ tone: "good", text: T.saved });
  }, []);

  /* ── current section (deep link ?s=) ── */
  const currentId = params.get("s") && KHM_SECTIONS.some((s) => s.id === params.get("s"))
    ? params.get("s")
    : KHM_SECTIONS[0].id;
  const index = KHM_SECTIONS.findIndex((s) => s.id === currentId);
  const section = KHM_SECTIONS[index];

  const open = useCallback(
    (id) => {
      setParams((p) => {
        const next = new URLSearchParams(p);
        next.set("s", id);
        return next;
      }, { replace: false });
      setSideCollapsed(true);
      if (mainRef.current) mainRef.current.scrollTop = 0;
      if (window.innerWidth <= 960) window.scrollTo({ top: 0 });
    },
    [setParams]
  );

  // Linked records / modules open in a pop-up over the manual, not a new page.
  const go = useCallback((route, title) => setPreview({ route, title: tx(title, lang) || route }), [lang]);
  const closePreview = useCallback(() => setPreview(null), []);

  /* ── search ── */
  const searchIndex = useMemo(() => {
    const m = {};
    KHM_SECTIONS.forEach((s) => { m[s.id] = sectionSearchText(applyOverrides(s, reg.content)); });
    return m;
  }, [reg.content]);

  const q = query.trim().toLowerCase();
  const matches = useCallback((s) => !q || searchIndex[s.id].includes(q), [q, searchIndex]);

  /* ── print ── */
  const handlePrint = () => setPrinting(true);
  useEffect(() => {
    if (!printing) return undefined;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    const id = setTimeout(() => window.print(), 120);
    return () => {
      clearTimeout(id);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  const ov = useMemo(() => makeOv(reg.content), [reg.content]);
  const ctx = {
    lang, reg, go, open, ov, printing: false, sections: KHM_SECTIONS,
    mayRecord: editable,
    canRecord: editable && regState === "ready",
    registerState: regState,
    saveRegisterPart,
    blockOverrides: RECORDABLE_BLOCKS,
  };
  const printCtx = { ...ctx, printing: true };
  const approved = isApproved(reg);
  const chapterOf = (s) => KHM_CHAPTERS.find((c) => c.id === s.chapter);
  const prev = KHM_SECTIONS[index - 1];
  const next = KHM_SECTIONS[index + 1];

  return (
    <div className="khm khm-page" dir={dir} lang={lang} style={{ "--khm-px": `${FONT_PX}px` }}>
      <style>{KHM_CSS}</style>

      {/* ── top bar ── */}
      <header className="khm-top">
        <div className="khm-top-title">
          <img src={mawashiLogo} alt="Al Mawashi" />
          <div style={{ minWidth: 0 }}>
            <b className="fs-md">📕 {t(KHM_META.title)}</b>
            <span className="fs-xs">{t(KHM_META.site)}</span>
          </div>
        </div>
        <div className="khm-tools">
          <button
            type="button"
            className="khm-btn khm-side-btn"
            onClick={() => setSideHidden((v) => !v)}
            aria-expanded={!sideHidden}
            title={t(sideHidden ? T.showContents : T.hideContents)}
          >
            {sideHidden ? "☰" : (dir === "rtl" ? "⇥" : "⇤")} {t(sideHidden ? T.showContents : T.hideContents)}
          </button>
          <span className="khm-chip info fs-xs">{KHM_META.docNo}</span>
          <span className="khm-chip fs-xs">{t(T.issue)} {reg.docIssue} · {t(T.rev)} {reg.docRevision}</span>
          <span className={`khm-chip ${approved ? "good" : "oprp"} fs-xs`}>{approved ? `✔ ${t(T.approved)}` : `✎ ${t(T.draft)}`}</span>
          <HaccpLangToggle lang={lang} toggle={toggle} />
          <button type="button" className="khm-btn" onClick={handlePrint}>🖨️ {t(T.print)}</button>
          {editable ? (
            <button
              type="button"
              className="khm-btn primary"
              onClick={() => setEditing(true)}
              disabled={regState !== "ready"}
              title={regState === "failed" ? t(T.loadFailed) : undefined}
            >
              ✏️ {t(T.edit)}
            </button>
          ) : null}
          <button type="button" className="khm-btn soft" onClick={() => navigate("/haccp-iso/kitchen")}>{t(T.back)}</button>
        </div>
      </header>

      <div className={`khm-body ${sideHidden ? "side-hidden" : ""}`}>
        {/* ── sidebar ── */}
        <aside className={`khm-side ${sideCollapsed ? "collapsed" : ""}`}>
          <input
            className="khm-search"
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); if (e.target.value) setSideCollapsed(false); }}
            placeholder={t(T.search)}
          />
          <button
            type="button"
            className="khm-btn khm-side-toggle"
            style={{ width: "100%", marginTop: 10 }}
            onClick={() => setSideCollapsed((v) => !v)}
          >
            {sideCollapsed ? "☰" : "▲"} {t(T.contents)} — {section.id}
          </button>
          <nav className="khm-nav">
            {bookmarks.length && !q ? (
              <div className="khm-chapter khm-bm-group">
                <div className="khm-chapter-head fs-sm" style={{ cursor: "default" }}>
                  <span aria-hidden="true">⭐</span>
                  <span>{t(T.bookmarks)}</span>
                  <span className="count fs-xxs">{bookmarks.length}</span>
                </div>
                {bookmarks.map((id) => {
                  const s = KHM_SECTIONS.find((x) => x.id === id);
                  if (!s) return null;
                  return (
                    <div key={id} className="khm-nav-row">
                      <button
                        type="button"
                        className={`khm-nav-item fs-sm ${s.id === currentId ? "active" : ""}`}
                        onClick={() => open(s.id)}
                      >
                        <span className="no fs-xs">{s.id}</span>
                        <span>{t(s.title)}</span>
                      </button>
                      <button type="button" className="khm-star on" onClick={() => toggleBookmark(s.id)} title={t(T.bmRemove)} aria-label={t(T.bmRemove)}>★</button>
                    </div>
                  );
                })}
              </div>
            ) : null}
            {KHM_CHAPTERS.map((ch) => {
              const items = KHM_SECTIONS.filter((s) => s.chapter === ch.id && matches(s));
              if (!items.length) return null;
              const isClosed = !q && closed[ch.id] && ch.id !== section.chapter;
              return (
                <div key={ch.id} className="khm-chapter">
                  <button
                    type="button"
                    className="khm-chapter-head fs-sm"
                    onClick={() => setClosed((c) => ({ ...c, [ch.id]: !isClosed }))}
                    aria-expanded={!isClosed}
                  >
                    <span aria-hidden="true">{ch.icon}</span>
                    <span>{t(ch.title)}</span>
                    <span className="count fs-xxs">{isClosed ? "▸" : "▾"} {items.length}</span>
                  </button>
                  {isClosed ? null : items.map((s) => {
                    const marked = bookmarks.includes(s.id);
                    return (
                      <div key={s.id} className="khm-nav-row">
                        <button
                          type="button"
                          className={`khm-nav-item fs-sm ${s.id === currentId ? "active" : ""}`}
                          onClick={() => open(s.id)}
                          aria-current={s.id === currentId ? "page" : undefined}
                        >
                          <span className="no fs-xs">{s.id}</span>
                          <span>{t(s.title)}</span>
                        </button>
                        <button
                          type="button"
                          className={`khm-star ${marked ? "on" : ""}`}
                          onClick={() => toggleBookmark(s.id)}
                          title={t(marked ? T.bmRemove : T.bmAdd)}
                          aria-label={t(marked ? T.bmRemove : T.bmAdd)}
                          aria-pressed={marked}
                        >
                          {marked ? "★" : "☆"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
            {q && !KHM_SECTIONS.some(matches) ? (
              <p className="khm-p fs-sm" style={{ color: "#8a99ad", marginTop: 14 }}>{t(T.noResults)}</p>
            ) : null}
          </nav>
        </aside>

        {/* ── reading pane ── */}
        <main className="khm-main" ref={mainRef}>
          <div className="khm-main-inner">
            {regState === "loading" ? (
              <div className="khm-note info" style={{ marginBottom: 14 }}><span aria-hidden="true">⏳</span><span>{t(T.loading)}</span></div>
            ) : regState === "failed" ? (
              <div className="khm-note warn" style={{ marginBottom: 14 }}><span aria-hidden="true">⚠️</span><span>{t(T.loadFailed)}</span></div>
            ) : null}

            <div className="khm-docbar fs-xs">
              <div className="ids">
                <span>{chapterOf(section)?.icon} {t(chapterOf(section)?.title)}</span>
                <span><b>{KHM_META.docNo}</b> · {t(T.issue)} <b>{reg.docIssue}</b> / {t(T.rev)} <b>{reg.docRevision}</b></span>
              </div>
              <span>{t(T.page)} {index + 1} {t(T.of)} {KHM_SECTIONS.length}</span>
            </div>

            <article className="khm-section" key={section.id}>
              <div className="khm-section-head">
                <span className="no fs-lg">{section.id}</span>
                <h2 className="fs-xl">{t(section.title)}</h2>
                {sectionIsEdited(section, reg.content) ? <span className="khm-chip oprp fs-xxs">✎ {t(T.edited)}</span> : null}
                <button
                  type="button"
                  className={`khm-btn fs-sm khm-bm-btn ${bookmarks.includes(section.id) ? "on" : ""}`}
                  onClick={() => toggleBookmark(section.id)}
                  aria-pressed={bookmarks.includes(section.id)}
                >
                  {bookmarks.includes(section.id) ? `★ ${t(T.bmOn)}` : `☆ ${t(T.bmAdd)}`}
                </button>
                {editable ? (
                  <button
                    type="button"
                    className="khm-btn soft khm-edit-btn fs-sm"
                    onClick={() => setEditingSection(section)}
                    disabled={regState !== "ready"}
                    title={regState === "failed" ? t(T.loadFailed) : undefined}
                  >
                    ✏️ {t(T.editSection)}
                  </button>
                ) : null}
              </div>
              <SectionBody section={applyOverrides(section, reg.content)} ctx={ctx} />
            </article>

            <div className="khm-pager">
              {prev ? (
                <button type="button" onClick={() => open(prev.id)}>
                  <span className="fs-xs">{dir === "rtl" ? "→" : "←"} {t(T.prev)}</span>
                  <b className="fs-sm">{prev.id} · {t(prev.title)}</b>
                </button>
              ) : <span />}
              {next ? (
                <button type="button" className="next" onClick={() => open(next.id)}>
                  <span className="fs-xs">{t(T.next)} {dir === "rtl" ? "←" : "→"}</span>
                  <b className="fs-sm">{next.id} · {t(next.title)}</b>
                </button>
              ) : null}
            </div>
          </div>
        </main>
      </div>

      {editing ? (
        <RegisterEditor
          lang={lang}
          register={reg}
          saving={saving}
          onCancel={() => setEditing(false)}
          onSave={handleSave}
        />
      ) : null}

      {editingSection ? (
        <ContentEditor
          lang={lang}
          section={editingSection}
          register={reg}
          approved={isApproved(reg)}
          saving={saving}
          onCancel={() => setEditingSection(null)}
          onSave={handleContentSave}
        />
      ) : null}

      {preview ? (
        <RecordPreview
          lang={lang}
          route={preview.route}
          title={preview.title}
          onClose={closePreview}
          onOpenFull={() => { const r = preview.route; setPreview(null); navigate(r); }}
        />
      ) : null}

      {toast ? (
        <div className="khm-toast fs-sm" style={{ color: toast.tone === "bad" ? "#be3455" : toast.tone === "warn" ? "#a16207" : "#0b7c71" }}>{t(toast.text)}</div>
      ) : null}

      {/* ── whole manual, rendered only while printing ── */}
      {printing ? (
        <div className="khm-print-root khm" dir={dir} lang={lang}>
          {KHM_SECTIONS.map((s) => (
            <article key={s.id} className="khm-section">
              <div className="khm-docbar fs-xs">
                <div className="ids">
                  <span><b>{KHM_META.docNo}</b> · {t(T.issue)} {reg.docIssue} / {t(T.rev)} {reg.docRevision}</span>
                  <span>{t(KHM_META.site)}</span>
                </div>
                <span>{approved ? t(T.approved) : t(T.draft)}</span>
              </div>
              <div className="khm-section-head">
                <span className="no fs-lg">{s.id}</span>
                <h2 className="fs-xl">{t(s.title)}</h2>
              </div>
              <SectionBody section={applyOverrides(s, reg.content)} ctx={printCtx} />
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}
