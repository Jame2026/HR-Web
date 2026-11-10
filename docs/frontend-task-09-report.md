# Task 09 — Payroll, Finance & Benefits

Status: structural migration implemented; automated validation passed; ready for review.

## Ownership and move map

The four existing subfeatures already had their own pages, components, hooks, types, constants and exports under `client/src/features/payroll-finance/`. Their existing structure is retained:

```text
payroll-finance/
  payroll/             # Payroll views, policies, records, calculations and exports
    self-service/PayslipTab.tsx
  payroll-approval/    # Runs, approvals, itemized records and exports
  finance/            # Expenses, branch policies, filters, reports and exports
  benefits/           # Plans, enrollments, NSSF and exports
    self-service/BenefitsTab.tsx
  index.ts            # Only the two Self-Service widget exports
```

| Previous path under `client/src/features/` | New path |
|---|---|
| `self-service/components/PayslipTab.tsx` | `payroll-finance/payroll/self-service/PayslipTab.tsx` |
| `self-service/components/BenefitsTab.tsx` | `payroll-finance/benefits/self-service/BenefitsTab.tsx` |

Both moved files are byte-for-byte identical to their tracked originals, verified using Git object hashes (`5078c8a062818c74f31ca15d2c116a6c62a9175d` and `fe0d6c4a84222193b4451156d45e47113d42bb12`). This preserves their existing currency formatting, printing, enrollment/cancellation, loading, error and empty behavior.

The sole external UI consumer is `self-service/components/TabContent.tsx`. It now uses `SelfServicePayslipTab` and `SelfServiceBenefitsTab` from the feature's narrow public exports, passing the same employee ID/name props. Reference scans found no remaining imports of the removed component paths. The unrelated analytics component named `BenefitsTab` retains its own owner.

The existing `payroll-approval/` name is retained. No empty template directories or new caches are added. The public export file imports only the two widgets; neither widget imports the feature export file or Self-Service code, avoiding a return dependency into the composing feature.

## Navigation, permissions and integrations

| Destination | Existing URL | Existing route permission |
|---|---|---|
| Payroll | `/payroll-module` | `payroll` |
| Pay Approval | `/payroll-approval` | `payroll-approval` |
| Finance | `/finance` | `finance` |
| Benefits | `/benefits` | `benefits` |

The router and all sidebar/topbar/mobile navigation files are unchanged from the starting commit. Deep links, approval highlight handling, route guards, super-admin bypass, branch scope and page loading boundaries remain as implemented. Self-Service retains `?tab=payslips` and `?tab=benefits`.

The module continues to use the shared `recordTable` adapter and existing API client for `/payroll/records`, `/payroll/runs`, `/payroll/approvals`, payroll branch policies, `/finance/expenses`, finance branch policies, `/benefits/plans`, `/benefits/enrollments` and existing employee/reference lookups. The existing `/work-logs` transport remains shared. No direct Supabase imports were found in this feature. Payroll calculations, payloads, polling and cache behavior are unchanged.

The pending Self-Service moves and public exports existed in the working tree when this task began. They were audited and included as Task 09 work. Separate recruitment edits were excluded.

## Validation evidence

| Command/check | Result |
|---|---|
| `npm run type --prefix client` | Passed |
| `npm run lint --prefix client` | Passed |
| `npm run build:client` | Passed; existing PostCSS `from` and large chunk warnings remain |
| `npm run test:e2e:frontend -- --project=chromium --workers=1 tests/frontend/payroll-finance.spec.ts` | Passed, 6 tests |
| Old-path reference scan and unchanged navigation diff | Passed |
| Git content hashes for both moved components | Identical to originals |

The focused Chromium tests use desktop (1440 × 1000) and mobile (390 × 844) viewports. They check:

- All four destinations render without console or uncaught JavaScript errors.
- Payroll and finance searches hide nonmatching fixture records.
- Benefits catalog and enrollment roster display fixture data.
- Approval queue continues to request runs and approvals through the existing API paths.
- Both Self-Service widgets display existing financial values and retain own-employee request filters.
- An employee role with only Self-Service access is denied all four direct financial routes, with no financial module requests issued by those denied pages.

The first test attempts used an incorrect enrollment status (`active` instead of `enrolled`) and a first-name-first expectation; those fixtures were corrected. A Self-Service lazy-page wait was increased from 5 to 15 seconds after a run captured its loading skeleton during concurrent compilation. The final six tests passed.

## Review limits

These browser checks use mocked API responses; they verify frontend integration and route guards, not backend authorization or real financial writes. Live payroll disbursement, approval writes, benefit enrollment/cancellation, exports/printing, and exhaustive loading/error scenarios were not executed. Their implementations are preserved by the identical moves and unchanged domain files. The previously reported unrelated generic browser-suite `/profile` assertion failure was not rerun for this task.

Task 09 is ready for review. Full acceptance and checklist completion should reflect the verification scope above. Task 10 has not been started.
