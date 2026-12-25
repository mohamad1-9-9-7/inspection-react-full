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

Everything below is committed locally on `main`. Nothing is pushed.

**Commits**
- Client (`D:\inspection-react-full`): every commit whose subject starts with
  `Report rules:` from `0cb6e98` onward (`git log --oneline --grep="Report rules"`).
- Server (`D:\inspection-server`): `6952516`, `91ed9b9`, `1828246`, `6bebcdd`.

**Done**
- Server rules (Phases 0 and 2): every gated report write is checked: POST,
  PUT upsert, PUT by type, PUT and PATCH by id, and the meat returns and qcs
  writes. A refused save returns 400 with `code: "RULE_VIOLATION"`, a readable
  `error` and a `problems` list. An accepted write stamps `payload._form` with
  the form identity it was saved under.
- Required fields (Phase 2): a header field is checked only when the record
  carries that key, and an empty value counts as blank. Line-required fields
  apply only to filled lines. The receiving logs take the line rules.
- Form numbers on screen (Phase 1): the Daily Monitor input pages and views read
  their number through `useReportFormRef`, `useDocMeta`, `useRecordDocMeta` or
  `useRecordFormRef`. The latest commits wire the POS 19 quick-entry sheets, the
  pest-control sheet, the internal audit header and PDF, the QCS reports list,
  the freezing viewer, the employee warning print and the FTR 1 tasting pages.
  `WIRED_EXTRA` in `reportRules.js` lists 77 slugs on top of the rule reports.
  Settings marks the other types "Not connected yet".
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

**Checks run**
- Server `npm test`: 34 tests, 32 pass, 0 fail, 2 skipped (existing skip markers).
- ESLint on the whole `src` folder: exit 0, after the last source edit.
- Not run: the browser (the owner runs `npm start`) and the production build.

**Open questions for the owner**
- Do FTR 1 and FTR 2 share `TELT/QC/RECLOG/01`?
- Does a revision bump on every save, or only when marked?
- Should old incomplete records be blocked, or only flagged?
- Should line rules apply to every receiving log, or only the wired ones?
- Should the controlled manuals and SOP lists be in Report rules?
- Which report type does the `Inspection.jsx` CA form belong to?
- Should the training reference sheet footer follow the training session number?
