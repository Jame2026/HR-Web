# Frontend Task 08 Verification Report

**Task:** Recruitment, Onboarding & Offboarding  
**Feature:** `client/src/features/recruitment-onboarding/`  
**Implementation commit:** `5b47b85e` (`Recruitment, Onboarding & Offboarding frontend module`)

## Migration review

- Recruitment, onboarding, checklists and offboarding code are grouped under the feature directory, with a public export file at `client/src/features/recruitment-onboarding/index.ts`.
- The application router now imports the existing onboarding, Hire, candidate detail, checklist, offboarding workflow, exit and exit settings pages from the new feature locations. Route declarations and their path strings were not changed in the migration diff.
- Existing dashboard, services and notification integrations continue to import feature types and helpers through the feature or its public exports.
- The feature retains two existing Supabase realtime subscriptions in candidate contract and approval UI. No new direct Supabase calls were introduced by the migration.
- Related checklist and onboarding files were moved from `features/workforce`; recruitment files were moved from `features/talent-recruitment`; exit/offboarding files were moved from their prior workforce/employee-relations locations. No legacy recruitment or onboarding imports were found under `client/src` in the final reference scan.

## Validation

| Check | Result |
|---|---|
| `npm run type --prefix client` | Passed |
| `npm run lint --prefix client` | Passed |
| `npm run build --prefix client` | Passed; emitted the existing PostCSS `from` warning and large-chunk warnings |
| `npm --prefix server run type-check` | Passed after the offer and contract audit-action corrections. |
| `npm run test:e2e:frontend -- --project=chromium --workers=1 tests/frontend/recruitment-onboarding.spec.ts` | Passed: 2 tests. Seven routes loaded without browser console errors; onboarding and offboarding start modals opened; Hire candidate approval action submitted; employee without Hire permission was denied direct URL access. |
| Existing `npm run test:e2e:frontend` suite | 1 passed, 1 failed before reaching Task 08 assertions: the existing API migration test timed out waiting for `/profile` to request `/api/v1/employees/me/profile-data`. |
| `npm --prefix server run test:e2e:recruitment` | Passed: cross-branch recruiter assignment rejected without mutation against the configured database. |
| `npm --prefix server run test:e2e:lifecycle` (extended with offer and contract transitions) | Passed after the audit-action correction: offer creation, four approval stages, issue and acceptance; contract creation, approvals, issue, signature and completion; candidate hire with 17 documents and 17 checklist tasks; checklist completion and audit; offboarding creation, status completion and clearance completion. Temporary records and the test session were cleaned up. |

## Completion status

The migration, frontend static checks and focused browser checks are complete. The browser checks use mocked API responses. Database-backed API checks now verify offers, contracts, onboarding, checklist completion and offboarding submission/completion. Verification exposed two backend audit failures, which have now been corrected:

- Offer decisions now map `approve` and `accept` to audit action `approved`, `issue` to `processed`, and `reject` to `rejected`. The original decision remains in `metadata.workflow_action`, along with the previous and next statuses.
- Contract advancement now uses audit action `updated` and records the previous and next statuses in metadata. Contract status transitions and permissions are preserved.

These values match the existing `audit_logs_action_check`; no database schema change is needed. The complete API lifecycle regression now passes against the configured database. Browser submissions against the real backend and mobile/responsive interaction remain unverified, so full Task 08 acceptance is still pending those checks.

During browser verification, the Hire data hook was found wrapping job and candidate arrays in `{ data }` and then treating those wrappers as arrays. It now consumes the arrays returned by the API client directly. The focused browser tests cover this path and report no console errors.

A subsequently reported Hire startup error (`Cannot access 'UNI_LOGO_BASE64' before initialization`) exposed a circular import through the feature's main export file. `formLogoConstants.ts` now imports the logos from a dedicated public `branding.ts` entry point containing only the two logo exports. The main feature exports remain compatible. The focused Chromium tests were rerun and passed (2/2), with uncaught browser errors now included in their assertions.

At verification time, unrelated uncommitted changes were present in self-service/payroll files. They were left untouched. Separate pre-existing uncommitted edits in recruitment files were also left untouched and are not attributed to this verification work.
