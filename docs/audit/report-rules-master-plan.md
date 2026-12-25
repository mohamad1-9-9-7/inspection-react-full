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

## Status — 25 Dec 2026

Commits are local only (nothing pushed). Server: `6952516`, `91ed9b9`,
`1828246`, `6bebcdd`. Client: `22c90e4`, `4fa8e66`, `0cb6e98`, `a595851`,
`4ed198e` (Daily Monitor sheets), `01ff677` (Excel backup headers).

**Done**
- Phase 0: server rules and reference settings, enforced on every gated
  write (POST, PUT upsert, PUT /:type, PUT/PATCH /:id, meat returns and qcs).
  Server tests: 34 run, 32 pass, 2 skipped (pre-existing), 0 fail.
- Phase 2 (settings and server): header required fields are chosen in
  Settings → Report rules; the line-rule editor covers the 8 receiving logs.
- Phase 4 (Excel): the backup builder tags each workbook with its type and
  record; `addDocHeader` writes the saved form number, then the current rule,
  then the exporter's literal. Register exports use the current rule.
- Phase 5 (names, part): English and Arabic names are in Settings and merged
  into printed titles (`mergeDocMeta`). Catalog and permission labels are not
  renamed yet.
- Phase 6 (numbering): `GET/PUT /api/reports/ref-config` and the Settings tab
  "Reference numbers" (brand mark and each prefix).
- Phase 1, Daily Monitor: most sheets read their number through the hooks
  (`useReportFormRef`, `useDocMeta`, `useRecordDocMeta`, `useRecordFormRef`,
  or a sheet that receives its payload). `WIRED_TYPES` lists the 74 slugs that
  read the rules (all branches); Settings marks the others "not connected".

**Done since the first status (same day)**
- Quick-entry POS 19 sheets (`pos19/_shared/pos19Quick.js` `applyToDay`) take
  the form number from the rules for a new sheet; the server stamps it anyway.
- Internal audit (QCS) header, the internal audit reports view (CAPA line),
  the POS 10/11 pest-control sheet (shared `BranchPestControlInput`), the
  production freezing viewer and the employee warning print
  (`warningFormNo`, which reads the rules when they are loaded).

**Not done — Daily Monitor (Phase 1)**
- `ftr1/ftr1Tasting.js` (`TASTING_DOC_NO`): seven consumers, two of them
  public pages (supplier-facing); needs a decision on what the public page
  shows.
- `qcs/QCSReportsView.jsx` (`CC_HEADER`, used by a module-level object).
- `monitor/internalAuditEmailConfig.js` (CAPA line in the e-mail text, built
  outside a component).
- `pages/Inspection.jsx` (`FS-QM/REC/CA/1`): the type it belongs to is not
  settled (it is not `qcs_corrective_action`, whose number is different).
- `prod_freezing.js` exports `DOC_NO` as the fallback only; the input page
  was not checked for its own copy.

**Not done — other branches (Phase 3)**
- HACCP trend reports (`CCPTrendReport`, `CustomerComplaintTrendReport`,
  `MockRecallTrendReport`, `ProductWithdrawalTrendReport`,
  `RealRecallTrendReport`): they have no catalog type yet.
- Supplier forms (`SupplierPerformance`, `halalDeclaration.js`,
  `supplierAsl.js`): no catalog type yet.
- Manuals and document lists (`FSMSManual`, `SOP`, `HalalAssurance`,
  `Kitchen/HaccpManual`, `DocumentRegister`, `FoodSafetyPolicy`): controlled
  documents, not reports; decide whether they belong in Report rules.
- `car/pages/CleaningReports.jsx` (fallback literal only).
- Other HSE forms have no literal form number in the page.

**Not done — other phases**
- Phase 2: the client shows the server's `RULE_VIOLATION` text through the
  save error (`reportOutbox.send` throws the server message); not every page
  was checked to display it.
- Phase 4: PDF and print builders that do not go through the header hooks
  (`utils/` PDF helpers) were not checked one by one.
- Phase 5: catalog labels and permission labels still use the old names.

**Known limits (documented in the server rules code)**
- Meat quick-reading (cooler) writes, cold-room stock writes, butcher-day
  writes, `routes/alerts.cjs`, `supplierPublic.cjs`, `tastingPublic.cjs`,
  `trainingSessions.cjs` and `supplierDocs.cjs` are not gated by the rules.
- `requiredFields` is skipped when a form does not save the key at all; an
  empty string counts as blank.
- A record keeps the number it was saved under; a rule change applies to new
  saves and to the printed header of records saved without a stamp.

**Checks run**
- `npx eslint --ext .js,.jsx` on `src/pages/monitor`, `src/pages/settings`,
  `src/companies`, `src/pages/car`, `src/pages/hse`, `src/pages/training`,
  `src/pages/admin/QCSRawMaterialView`: exit 0.
- Server `npm test`: 32 pass, 0 fail, 2 skipped (pre-existing).
- Not run: the browser (the owner runs `npm start`), and the CRA build
  (memory: the build runs out of memory on this machine).

**Open questions for the owner**
- Do FTR 1 and FTR 2 really share `TELT/QC/RECLOG/01`?
- Does a revision bump on every save, or only when marked?
- Should old incomplete records be blocked, or only flagged?
- Should line rules apply to every receiving log, or only the wired ones?
- Should the controlled manuals and SOP lists be in Report rules?
