# Report customisation: what is hardcoded today (2026-12-25)

Audit of what a report owner would need to change in Settings, and where
the value lives in code now. Numbers come from grep over `src/` and
`../inspection-server` on this date.

## Summary

| Thing a user wants to change | Where it lives today | Scale |
|---|---|---|
| Form / document number (e.g. `FS-QM/REC/PH`) | a string literal in each input page | 54 distinct values across 164 files |
| Form revision (`hdr_revision_no`) | literal `"0"` in each input page | 5 copies, never incremented |
| Issued by (`hdr_issued_by`) | literal `"QA"` | 5 copies |
| Report title, English | JSX `title="…"` in each page | ~244 literal titles under `pages/monitor` |
| Report title, Arabic | only 36 files have an Arabic title | most reports are single-language |
| Report name in permissions / backups | `BRANCH_REPORTS` label in `utils/reportPerms.js` (23 entries) | second copy of the name |
| Report type list | `pages/settings/reportTypeCatalog.js` (45 entries) vs 47 `type=` slugs used in pages | the two lists already disagree |
| Reference number prefix (`AM-RET-000087`) | `server/industries/meat/refs.cjs`, prefix map | change needs a server deploy |
| Required fields | hardcoded per form (now: `handleSave` in `_shared/ReceivingLogForm.jsx`) | no config |
| Conditional rules (e.g. NC → Remarks) | hardcoded in each form | no config |
| Hidden columns (e.g. FTR 1 hides Country of origin) | `hideCols` prop in each wrapper | code change |
| Default values (default supplier, etc.) | prop in each wrapper | code change |

## Concrete gaps

1. **Form numbers are not data.** Each input page owns its `documentNo`.
   Revising a form (e.g. `…/01` → `…/02`) means editing a file, not a
   setting. Also `TELT/QC/RECLOG/01` is used by both FTR 1 and FTR 2
   receiving logs. This may be intentional (same form); confirm with QA.

2. **Revision number and issuer are fixed.** `hdr_revision_no` is always
   `"0"`, and `hdr_issued_by` is always `"QA"`. There is no revision history,
   so a re-issued form still prints revision 0.

3. **Report names exist in several places.** The same report has a title
   in its page, a label in `BRANCH_REPORTS`, and an entry in
   `reportTypeCatalog.js`. They can drift. Example: the catalog says
   `Meat Inspection FTR 2` in `BRANCH_REPORTS`, while the page title may
   differ.

4. **The catalog and the pages disagree.** The catalog lists 45 types, the
   pages use 47 `type=` slugs. Types missing from the catalog are invisible
   to backups and inventory (the file's own header warns about this).

5. **Arabic names are missing for most reports.** Only 36 monitor files
   carry a `titleAr`. The bilingual rule in memory ("one language per page")
   needs a per-report language setting, not a per-page guess.

6. **Required fields and conditional rules are code.** Done so far only for
   the receiving log, and it was reverted (see commits `28e27d3`, `a1677ac`).
   The rule model for the settings centre is still needed.

7. **Reference prefixes are server code.** `refs.cjs` holds the prefix map
   and the `AM` company mark. A new prefix or a second company's mark needs a
   deploy. The mark should come from the company record.

8. **Hidden columns and defaults are wrapper props.** FTR 1 vs FTR 2 differ
   only in props (`hideCols`, `defaultSupplier`, `photos`, `rowPhotos`). These
   should be per-report settings, so the wrapper files stop differing.

9. **No change log for report definitions.** MRP already logs config edits
   (`project_mrp_change_log`). Report numbers, names and rules have no log, so
   a revision change is not traceable.

## Proposed settings centre (phased)

**Phase 1 — rules per report (highest value):**
- Required fields per report (header and per line).
- Conditional required: "if field X = value, then field Y is required".
- Hidden columns.
- Default values (for example, default supplier).
- Minimum photo count per remark.
- Stored on the server per company, enforced on the server as well.
- Admin only, with a change log.

**Phase 2 — form identity:**
- Form number, revision (with a revision number that increments on change),
  issued by, effective date. Printed from the setting, not from the page.

**Phase 3 — names and language:**
- One name record per report type: English name, Arabic name, short name,
  card, branch and group. Feeds the catalog, `BRANCH_REPORTS`, page titles
  and backups from one place.
- Language per report (English only, Arabic only, or both).

**Phase 4 — numbering:**
- Reference prefix and company mark from settings, not from `refs.cjs`.

## Open questions for the owner

- Does FTR 1 and FTR 2 really share `TELT/QC/RECLOG/01`?
- Should a form revision bump the revision on every save, or only when a
  person marks a new revision?
- When rules change, should old incomplete records be blocked or only flagged?
