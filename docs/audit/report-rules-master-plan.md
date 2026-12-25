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
