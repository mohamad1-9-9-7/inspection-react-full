# Al Mawashi front-end audit — 23 Dec 2026

Scope: `src/` (pages, components, utils, config, styles, `App.jsx`, `ReturnsMenu.jsx`).
EXALTIS (`src/companies/`) is covered only where it shares files with Al Mawashi.

## Method

- **Import graph** from `src/index.js` and `src/App.jsx`: 1,268 JS/JSX files including tests.
  Every non-test file is reachable, so no orphan file was found.
- **ESLint** over all of `src` (the same config `npm start` uses).
- **Design classification** of the 162 report pages (68 input, 94 view). Stub pages were
  resolved through their local imports before classifying.
  - View is modern when it renders `IsoShell` / `ISO_UI`.
  - Input is modern when it uses `BranchFormShell`, `PRDReportHeader`, `AlMawashiHeader` or `ReceivingLogForm`.
- **Project rules** scanned: base64 storage, `data-delete-action` on row removal,
  `window.location.origin` in links, hard-coded localhost, PUT without an id.
- **Dead-export scan**: exported names that nothing in `src` mentions.

## Done in this pass

| # | Finding | Change |
|---|---|---|
| 1 | Billing smoke test: 8 lint findings. The rule assumes Testing Library, but the file uses plain React `act`. | Added the file-level disable header the other plain-`act` tests already use. ESLint over `src`: 0 findings. |
| 2 | 14 POS 19 view pages rendered the old gradient header (`pos19/_shared/ReportHeader`) inside the ISO shell. | Switched them to `AlMawashiHeader`, the header the POS 19 input pages already use. Props unchanged. No file default-imports the old header now. |
| 3 | Drawn signatures were stored as base64 inside report payloads (CCP monitoring, mock recall) and inside FSMS signature records. This breaks the no-base64 rule. | Signatures upload to Cloudinary at save time through `utils/signatureUpload.js` (which calls `uploadImage`). Hosted URLs pass through unchanged. An existing base64 value is uploaded on its next save. `SignaturePad` sets `crossOrigin` for hosted URLs, so redrawing does not taint the canvas. |
| 4 | Change log: the 🕒 list showed entry and last-edit times, but no edit history. | Each row opens that report's audit trail: create, edit, delete, account, time and device address. Admin only, as before. |

Tests added: `components/EntryLogPanel.test.jsx` (1), `utils/signatureUpload.test.js` (4).

## Old design still in use (31 report pages, no shared kit)

All 12 QCS input forms are in this list. The branch input forms should move to `BranchFormShell`,
and the views to `IsoShell`. Each one needs a visual check on the local server.

Inputs (26):
- `ftr1/FTR1CookingTemperatureLogInput.jsx`, `ftr1/FTR1FoodTastingInput.jsx`
- `ftr2/FTR2CookingTemperatureLogInput.jsx`
- `pos 10/POS10PestControlInput.jsx`, `pos 10/POS10TemperatureInput.jsx`, `pos 10/TraceabilityLogInput.jsx`
- `POS 11/POS11PestControlInput.jsx`, `POS 11/POS11TemperatureInput.jsx`, `POS 11/TraceabilityLogInput.jsx`
- `pos15/POS15EquipmentInspectionSanitizingLogInput.jsx`, `pos15/POS15PestControlInput.jsx`,
  `pos15/POS15TemperatureInput.jsx`, `pos15/POS15TraceabilityLogInput.jsx`
- `pos19/pos19_inputs/NonConformanceReportInput.jsx`
- `qcs/CorrectiveActionReportInput.jsx`, `qcs/EmployeeReturnToWorkInput.jsx`, `qcs/EmployeeWarningInput.jsx`,
  `qcs/GarbageDisposalInput.jsx`, `qcs/InternalAuditInput.jsx`, `qcs/MeatWasteDisposalInput.jsx`,
  `qcs/NonConformanceReportInput.jsx`, `qcs/PestControlInput.jsx`, `qcs/ProductRejectionInput.jsx`,
  `qcs/StaffSicknessInput.jsx`, `qcs/StockRotationInput.jsx`, `qcs/VisitorChecklistInput.jsx`

Views (5):
- `production/DriedMeatProcessView.jsx`
- `qcs/EmployeeWarningView.jsx`, `qcs/InternalAuditView.jsx`, `qcs/ProductRejectionView.jsx`, `qcs/QCSReportsView.jsx`

## Duplicates

- **Exact copy:** `src/companies/exaltis/reports/pdfImageUtils.js` = `src/pages/monitor/branches/qcs/pdfImageUtils.js`.
  Kept. EXALTIS must not import Al Mawashi code.
- **Near-copy forks** (branch-specific, so merging is a refactor, not a deletion):
  - `ohc/OHCView.jsx` vs `industry-kit/health-cards/OHCView.jsx` (76% shared lines)
  - `ohc/OHCUpload.jsx` vs `industry-kit/health-cards/OHCUpload.jsx` (44%)
  - `TraceabilityLogInput.jsx` in `pos 10`, `POS 11` and `pos19` (26–57%)

## Unused code

- About 400 exported names in 187 files are not mentioned anywhere in `src`. This is an
  estimate: the import parser is approximate, and test files were not re-checked for those names.
  Removing them is a mechanical pass, not yet done.
- `utils/imageUpload.js` exports `stripBase64Deep`, which nothing calls.

## Missing reports (candidates, to confirm)

- 40 view pages have no input with the same name in their branch, and 14 inputs have no view.
- Many of these are served by shared inputs (`BranchPestControlInput`, `ReceivingLogForm`, the
  `TraceabilityLogInput` variants), so treat this as a checklist, not a list of confirmed gaps.

## Kitchen (`pages/haccp and iso/Kitchen`, 41 files)

- No project-rule violations. The one `dangerouslySetInnerHTML` (`khmRich.jsx`) renders HTML that
  `toHtml` passes through `sanitizeHtml` first.
- Separate design family: `kitchenUI.js` ("Soft Sky", 18 px base type, Cairo font). It is not the
  ISO look of the branch views and not the kit the input forms use.
- Large files: `MenuNutritionInput.jsx` 1,297 lines, `MenuNutritionView.jsx` 970, `khmBlocks.jsx` 883.
- Kitchen recipes (`pages/recipes`): no rule violations. Its `PUT` calls go through `/api/reports`
  with an id.

## Design tokens

At least five separate token sets are in use: `GLASS` and `ISO_UI` (`branchViewKit`), the
`kitchenUI` tokens, the EXALTIS `branchInspectionStyles`, the HACCP style objects, and the
`AlMawashiHeader` table palette. One token file is the fix for the unified-design goal. Choosing its
palette is a decision, not a mechanical change.

## Verification

- `npm run check`: passes.
- ESLint over `src`: 8 findings before, 0 after.
- Jest, full suite: 47 suites, 470 tests, all passing.
- Not verified in a browser. The dev server is run by the owner, so the 14 POS 19 pages, the
  🕒 history and the signature upload still need a visual check on the local server.
