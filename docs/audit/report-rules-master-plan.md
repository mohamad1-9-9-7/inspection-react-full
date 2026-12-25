# Report rules — master plan (all report types)

Goal: every report type in the system (the ones entered today and the ones
that exist in the catalog) gets its settings from one place — Settings →
Report Rules — and the app obeys them on every screen that prints, saves,
views, exports or backs up that report.

## What "a report" touches

A report type has more than one screen. Each screen must read the same settings:

| Layer | Examples | Reads from |
|---|---|---|
| Input form | `*Input.jsx` (94 files) | identity (form no., revision) + line/header rules |
| Print / header | `AlMawashiHeader`, `PRDReportHeader`, `ReportHeader` | identity (form no., revision, issue date) |
| View / report page | `*View.jsx` (143 files) | identity in the printed header |
| Excel export | `excel-exporters/*` | identity in the sheet header |
| Backup ZIP | `reportTypeCatalog.js` | names (EN/AR) |
| Server save | `routes/reports.cjs` | rules (`utils/reportRules.cjs`) |
| Permissions | `reportPerms.js` | unchanged (separate system) |

## Phases

**Phase 0 — foundation (done).**
- Server record `report_rules_config`, per company, admin-only writes.
- `utils/reportRules.cjs`: sanitize, line rules, identity; enforced on POST,
  PUT upsert, PUT /:type, PUT /:id. Tests in `test/reportRules.test.cjs`.
- Client `useReportRules(type)` with a shared cache and an update event.
- Settings tab lists the 118 Daily Monitor reports from the catalog.
- The 8 receiving logs are wired (identity + line rules).

**Phase 1 — identity everywhere in Daily Monitor (current).**
- Every input page that has a hard-coded form ref / doc no / revision takes
  it from `useReportIdentity(TYPE)` with the old literal as the fallback.
- Header components accept the identity so the printed sheet shows it.
- Views show the same identity as the input (the saved record keeps the
  form ref it was made with; old records keep theirs).
- Exit check: `grep` for literal form refs in Daily Monitor inputs returns
  only fallbacks.

**Phase 2 — required fields in Daily Monitor.**
- Line-based forms: the shared receiving form (done); any other form with a
  line table gets the same `lineRequired` / `lineRequiredWhen` through the
  shared kit, not a copy.
- Header-based forms (single record per day): declare the fields once and
  add `requiredFields` / `requiredWhen` to the rule model; enforce on the
  server with the same rules code.

**Phase 3 — the rest of the catalog.**
- ISO & HACCP (42 types), HSE (24), Returns (14), Internal Training (7),
  Fleet (7), Inventory (Butcher, MRP, Workforce, Products, Labels), Email,
  System config. Same identity + rules pattern.
- Kit industries (restaurant, retail, warehouse, factory) and the
  Confectionery company: their kit registries get the same hook.

**Phase 4 — views, exports and backups.**
- View pages and Excel exporters read the identity from the record first,
  then from the current rule.
- The backup ZIP names come from the catalog (already single-source).

**Phase 5 — names and language.**
- One name record per report (EN + AR), used by the catalog, permissions
  labels and page titles.

**Phase 6 — numbering.**
- Reference prefixes and the company mark move from `refs.cjs` to settings.

## Definition of done (per report type)

1. Its input page prints the identity from the rules (or its literal fallback).
2. Its required fields (if any) are set in the rules and enforced on save
   on the server.
3. Its view page prints the same identity.
4. It appears in the Settings list under its branch.
5. Lint is clean for the files touched, and its server rules test passes.

## Verification

- `npx eslint --ext .js,.jsx <changed files>` for every batch.
- `npm test` in the server repo (rules + existing tests).
- A grep check that no literal form ref is left unwired in a finished batch.
- Browser checks are done by the owner on `npm start` (dev server is not
  started from here).

## Not in this plan (decide later)

- Changing the Excel template layouts themselves (only their header values).
- Re-numbering existing records.
- Changing the permission model.

## Status — 26 Dec 2026

Everything below is committed locally on `main`. Nothing is pushed.

**Commits**
- Client (`D:\inspection-react-full`): every commit whose subject starts with
  `Report rules:` from `0cb6e98` onward (`git log --oneline --grep="Report rules"`).
- Server (`D:\inspection-server`): `6952516`, `91ed9b9`, `1828246`, `6bebcdd`, `8254bbe`.

**Done**
- Server rules (Phases 0 and 2): every gated report write is checked: POST,
  PUT upsert, PUT by type, PUT and PATCH by id, and the meat returns and qcs
  writes. A refused save returns 400 with `code: "RULE_VIOLATION"`, a readable
  `error` and a `problems` list.
- Form identity on save: an insert stamps `payload._form` (form number,
  revision, issue date, issued by) from Settings. An update keeps the `_form`
  the record was first filed under (KEEP_REF), so a later change in Settings
  does not re-number a sheet already filed. A record saved before the stamp
  existed takes the current identity on its next save. This is decision 1 under
  open questions.
- Server boot (`8254bbe`): `routes/reports.cjs` assigned `refConfigOf` before
  its declaration, so route registration threw and the server did not start.
- Server tests: `test/reportGate.test.cjs` (10 tests) runs the real write routes
  against a stub pool: the 400 shape, the identity stamp, a failed rules read
  that is not cached, PATCH and PUT by id and by type, and the reference
  settings. It stubs `routes/mailer.cjs`, which starts a timer when it loads.
- Failed reads are not cached, on the server (rules and reference settings) and
  on the client.
- Required fields (Phase 2): a header field is checked only when the record
  carries that key, and an empty value counts as blank. Line-required fields
  apply only to filled lines. The receiving logs take the line rules.
- Form numbers on screen (Phase 1): the Daily Monitor input pages and views read
  their number through `useReportFormRef`, `useDocMeta`, `useRecordDocMeta` or
  `useRecordFormRef`. The latest commits wire the POS 19 quick-entry sheets, the
  pest-control sheet, the internal audit header and PDF, the QCS reports list,
  the freezing viewer, the employee warning print and the FTR 1 tasting pages.
  `WIRED_EXTRA` in `reportRules.js` lists 87 slugs on top of the rule reports.
  Ten were added on 26 Dec: `qcs-clean`, the two food-tasting types and the
  seven `*_receiving_rejection` types. Settings marks the other types "Not
  connected yet".
- Settings → Report rules (26 Dec):
  - Save re-reads the rules the server holds first, then writes only the reports
    changed on this page. Before, it sent the whole object from the page's own
    copy, so a stale or failed read could drop other reports' rules.
  - A failed first read shows a message. Save re-reads again and refuses the save
    if that read fails too.
- Rules cache on the client: re-read after 5 minutes. A read gives up after 8
  seconds, so a save never waits longer than that for the rules.
- Other branches (Phase 3): training sessions (both companies), the car loading
  log, the HSE evacuation drills, raw material inspection (form, details and
  editor), and the truck daily cleaning sheet and report read the rules.
- Excel backups (Phase 4): each workbook is tagged with its type and record.
  `addDocHeader` writes the saved form number, then the current rule, then the
  exporter's literal.
- Names (Phase 5, part): the English and Arabic names from Settings are merged
  into printed titles through `mergeDocMeta`.
- Numbering (Phase 6): Settings → Report rules → Reference numbers sets the
  company mark and each prefix. The server reads them from
  `GET /api/reports/ref-config`. They are saved as the `report_refs_config`
  record through `PUT /api/reports`.
- Save errors: reportOutbox turns the server's `error` text into the thrown
  message, and forms such as the receiving log show it. The `problems` list is
  sent, but I did not check each page for rendering it.
- Offline saves (checked 26 Dec): a queued report that the server refuses on
  replay (400) is set aside as "failed" with the server's message
  (`utils/offlineOutbox.js`). Other queued saves still go out, and nothing is
  dropped silently: `OutboxBar` lists the failed entry with its message, a retry
  button and a discard button that asks first.
- Phase 1 exit check: a search for the known form numbers finds only fallbacks,
  plus `src/pages/Inspection.jsx` and the training reference footers (below).

**Not done**
- `src/pages/Inspection.jsx` (`FS-QM/REC/CA/1` in `payload.header.documentNumber`):
  the report type it belongs to is not settled.
- HACCP trend reports under `src/pages/haccp-iso/` (CCP, CMP, MOCK, WD, RECALL,
  SUP-PERF): no catalog type, so they are not in Report rules.
- Controlled manuals, SOPs and policies under `src/pages/haccp-iso/`: they are
  documents rather than reports. Decide whether they belong in Report rules.
- Training reference sheet footer (`Doc No: FS-QM/REC/TR/1`) in `src/pages/training/`
  and `src/companies/exaltis/training/`: a static reference sheet, not a saved
  record, so it is not wired.
- Server gate gaps: meat quick-reading writes, cold-room stock writes, butcher-day
  writes, and the routes `alerts.cjs`, `supplierPublic.cjs`, `tastingPublic.cjs`,
  `trainingSessions.cjs` and `supplierDocs.cjs` (in `routes/`).
- Phase 4: PDF and print builders outside the header hooks were not checked one
  by one.
- Phase 5: catalog and permission labels still use the old names.
- A queued sheet refused on replay can be retried or discarded from the outbox,
  not corrected there.

**Known limitations**
- A rule that names a key the form never saves is not enforced, and nothing says
  so. Rule authors must match the keys the form saves.
- The rules record is written as one object, so two admins saving at the same
  moment can overwrite each other's change. The Settings tab re-reads before it
  saves, which narrows the window but does not close it.
- A page keeps the rules it read for up to 5 minutes, so a changed form number
  can show late on that page. The server still enforces the rules and stamps the
  identity on each write.

**Checks run**
- Server `npm test`: 44 tests, 42 pass, 0 fail, 2 skipped (the existing skip
  markers). The 10 gate tests are part of the 44.
- Server runtime harness (scratchpad, not committed): 11 of 11 checks pass,
  including the failed-read path. The committed gate tests cover the same routes.
- Client ESLint over every `.js` and `.jsx` file under `src` (1305 files): exit 0,
  no messages.
- Client test `ReceivingRejectionForm.test.js`: passes (1 of 1).
- Not run: the browser (the owner runs `npm start`) and the production build.

**Open questions for the owner**
- Decision 1, form number on update: keep the number a sheet was first filed
  under (current behaviour), or re-stamp it with the current Settings on every save?
- Decision 2, a queued sheet refused on replay: is a "correct and resend" action
  wanted in the outbox, or is retry or discard enough?
- Do FTR 1 and FTR 2 share `TELT/QC/RECLOG/01`?
- Does a revision bump on every save, or only when marked?
- Should old incomplete records be blocked, or only flagged?
- Should line rules apply to every receiving log, or only the wired ones?
- Should the controlled manuals and SOP lists be in Report rules?
- Which report type does the `Inspection.jsx` CA form belong to?
- Should the training reference sheet footer follow the training session number?
