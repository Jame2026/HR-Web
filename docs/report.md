# Engineering Report — Attendance Analytics & Dead Code Cleanup

**Branch:** `leave-feature`
**Date:** 2026-12-08
**Commits in scope:** `1492901c` (navigation), `101c96a2` (UI analytics), `b6f93cbc` (remove unused code),
plus the follow-up pass: `c5a7abed` (a11y), `51378f3a` (KPI label), `5eb7a0c3` (dead declarations),
`c01a67f3` (leave docs), `8ed2b404` (a11y gaps the first pass missed)

---

## 1. Summary

Three pieces of work landed in the first session:

1. **Attendance Analytics dashboard** — a new desktop/web analytics page built on real backend data.
2. **Employee ID column fix** — the table showed employee UUIDs instead of employee codes.
3. **Dead code removal** — 4 unused dependencies, 41 unused files, and 1 unused function deleted after independent verification.

Two optional tool passes were evaluated and one was acted on:

A follow-up pass then closed the items this report listed as outstanding: the 82
remaining dead declarations, the accessibility phases, and the two stale `leave.md`
entries. §8 tracks each one.

| Tool | Purpose | Outcome |
|---|---|---|
| `shrink-anything` | find dead code | **Acted on.** 130 verified candidates; 46 items removed. |
| `fast-anything` | port hot CPU functions to Rust | **No action.** No CPU hotspot found on the paths reachable without auth; every category read 0%, which is itself suspect. Backend is very likely I/O-bound. See §5 for why this is a weaker claim than it first looked. |
| `unslop-anything` | find AI-looking UI/UX | **Partly acted on.** 3,420 findings at the time of the original scan; the 892 accessibility ones were triaged and the shared-component subset fixed. Not a full sweep — see §6 and §8. |

---

## 2. Attendance Analytics dashboard

### Location

```
frontend/src/features/dashboard-analytics-reports/analytics/
├── page.tsx                      # route entry, layout composition
├── deriveAnalytics.ts           # pure aggregation (zero imports, unit-tested)
├── useAttendanceAnalytics.ts    # data fetching + filter state
├── analyticsExport.ts           # Excel / PDF export
└── components/
    ├── AnalyticsFiltersBar.tsx
    ├── KpiSummary.tsx
    ├── AttendanceTrendCard.tsx
    ├── DistributionCards.tsx
    ├── AttendanceExceptionsCard.tsx
    └── RecentAttendanceTable.tsx
```

### Data source

`GET /analytics/attendance-records?branchId&dateFrom&dateTo&recordStatus`

The endpoint already enforced `reports` or `analytics` module access and pinned non-global admins to their own branch via `assertRecordAccess`. The page therefore inherits permissions and branch scoping rather than reimplementing them.

### Layout

| Section | Behaviour |
|---|---|
| Header | Title + description; filters and exports below |
| Filters | From / To, Branch (disabled when branch-scoped), Department, Export Excel, Export PDF |
| KPIs | 4 across at `xl`, 2 at `sm`, stacked on phones |
| Main analytics | Trend chart (2 of 3 columns) + Monthly Comparison (1 of 3) |
| Secondary | Distribution, Department Comparison, Exceptions — 3 columns at `xl`, 2 at `lg` |
| Records | Full width; 9 columns on desktop, stacked cards below `md`, paginated 10/page |

Theme colours come from existing tokens (`bg-card`, `border-border`, `--success`, `--warning`, `--destructive`). No new colour system was introduced.

### Deliberate decisions

- **"Present Today" reads the newest day containing records**, not the wall clock. A wall-clock definition reports zero present when the range ends yesterday or on a weekend.
- **An open punch on the newest recorded day is not an exception.** The employee may still be working. Pinned by a test.
- **Month-over-month compares the same number of elapsed days.** Comparing 8 December against a full November always looks like a collapse.
- **`deriveAnalytics.ts` has zero imports.** `npm test` runs `.mjs` suites through plain `node`, which cannot resolve extensionless or `@/`-aliased TypeScript. Every testable module in this repo follows the same convention (`outsideWorkDetails.ts`, `checkInFlow.ts`, `permissionGrants.ts`).

### Tests

`frontend/tests/attendance-analytics.test.mjs` — 12 tests:

- KPIs count unique employees and read presence from the newest recorded day
- Overall rate counts late staff as present
- Distribution does not double-count half days
- Department filter narrows every widget
- Missing check-outs become exceptions, newest first
- An open punch on the newest recorded day is **not** an exception
- Month-over-month compares the same elapsed days
- Employee code is displayed while identity stays the UUID
- An employee without a code falls back rather than showing the UUID
- `emptyAnalytics()` reports failure instead of fake zeros
- An empty range does not divide by zero
- Formats employee codes, hours and late durations

### Internationalisation

32 new keys added to **both** `frontend/src/i18n/local/en/ui.ts` and `km/ui.ts`. `npm run check:i18n` reports no missing entries for this module.

---

## 3. Employee ID column fix

### Problem

The Recent Attendance Records table displayed employee UUIDs (`dd6b0164-598c-40d5-…`) in the Employee ID column.

### Root cause

Not a formatting issue. `getAttendanceReportRows` selected `first_name`, `last_name` and `department` from the joined employee, but **not** `employee_code`. The UI therefore had nothing to display and fell back to `employee_id` — the UUID.

Fix: one line in `backend/modules/dashboard-analytics/analytics/services/analytics.service.ts:39`, adding `employee_code: true` to the nested select.

### Second bug the fix would have introduced

The "View Details" button navigated using `record.employeeCode`, which was the UUID and only worked by accident. Once the code became `Tester001`, that link would have 404'd — the profile route (`employees/:id`) resolves by UUID.

Two concepts were separated on the record:

| Field | Value | Used for |
|---|---|---|
| `employeeId` | employee UUID | navigation, KPI headcount |
| `employeeCode` | human-facing code | table display, exports, exceptions |

Counting `totalEmployees` by UUID rather than code also fixes a latent issue: two employees sharing a blank code would have collapsed into one.

### Database verification

| Metric | Value |
|---|---|
| Employees | 164 |
| Missing `employee_code` | 1 (a test fixture with no code and no biometric ID) |
| Employees with `biometric_user_id` | 0 |

Falling back to `biometric_user_id` would help nobody — no employee has one. The single code-less account renders `—`.

---

## 4. Dead code removal — commit `b6f93cbc`

```
44 files changed, 1 insertion(+), 4518 deletions(-)
```

| Category | Count | Lines |
|---|---|---|
| Files deleted | 41 | 4,278 |
| Dependencies removed | 4 | — |
| Functions removed | 1 | 173 |

### Dependencies removed

`@reduxjs/toolkit` · `react-redux` · `@stripe/react-stripe-js` · `node-zklib`

All four confirmed unimported across `frontend/src`, `backend`, `scripts` and config files. They are leftovers from an abandoned Redux/Stripe integration.

### Files deleted

Every file was independently verified as never referenced anywhere in the repository, including through the ~30 `export *` barrel files. Notable removals:

- `shared/lib/queryClient.ts` (73 lines) — a hand-rolled react-query lookalike that nothing imported. It was dead on its own terms, not because of the Redux removal: no Redux-era or post-Redux file referenced it, so the two changes are unrelated
- `attendance-logs/tabs/OvertimeTab.tsx` (250)
- `status-changes/.../MovementHistoryGridCard.tsx` (242)
- `it/.../CategoryPhotoAttachmentSection.tsx` (230)
- `recruitment/.../useHiringFormActions.ts` (1) — an empty refactor stub

### Function removed

`processZkPunchRecord` in `scripts/zkteco-sync-agent.mjs` (173 lines). Verified definition-only; removed with brace-matched boundaries and confirmed with `node --check`.

### Deliberately preserved

`frontend/src/features/leave-holidays/leave/components/balances/LeaveBalancesTabContent.tsx`

`leave.md:279` documents it as **"exists but is deliberately unmounted… Do not re-add one without changing that test and confirming the product decision."** Kept despite being flagged as dead.

> **Documentation defect found:** the test it cites, `frontend/tests/global-filter-toolbar.test.mjs`, does not exist. The reference is stale, though the product decision it records still stands.

### Not removed — and why

**Update: these were removed in a later pass** — 90 declarations, 1,303 lines, 56 files, using the TypeScript compiler API as this section recommended. The history below is kept because it explains why the line-arithmetic approaches must not be retried.

**At the time of writing, 82 dead frontend declarations** (1,173 lines across 51 files) remained in the codebase.

Two removal attempts were made and both were reverted:

- **Attempt 1** used line counts from the scanner. It broke 6 files — the script extended upward over JSDoc comments and stripped the *next* function's doc block, leaving orphaned `*/`.
- **Attempt 2** used brace matching with string/template/comment masking. It removed 68 declarations cleanly but skipped 14 multi-line signatures and still corrupted 8 files.

Both times `tsc` caught the damage and `git checkout HEAD` restored every touched file. No broken code reached the commit.

**Recommendation:** use the TypeScript compiler API or `ts-morph`, not line arithmetic. These removals need AST-aware boundaries.

---

## 5. `fast-anything` evaluation — inconclusive, no action taken

**Verdict: no CPU hotspots were found in unauthenticated paths; the backend is very likely I/O-bound.** This is a narrower claim than "not applicable" — see the limits below.

### Procedure

1. Rebuilt `backend/dist` (the existing build was 5 days stale relative to source).
2. Generated a side-effect-free entry point with the four scheduled timers replaced by `0`, so the profiled process could not send Telegram messages or write attendance rows.
3. Bound it to port **4599** rather than the running 4000.
4. Composed `DATABASE_URL` from the `DB_*` parts without printing the password.
5. Profiled for 50 seconds while a second process drove concurrent HTTP traffic.

### Traffic delivered

```
51,015 responses; most were 401/429
/health                                   -> 200
/api/v1/health                            -> 200
/api/v1/reference/departments             -> 401 (auth required)
/api/v1/analytics/attendance-records      -> 401 (auth required)
                                        then 429 (rate limiter)
```

**Limit of this measurement:** every non-health endpoint returned 401 or 429, so only
unauthenticated paths were actually profiled. The authenticated work — Prisma queries,
aggregation, serialisation — was never exercised.

### Result

```
No functions from your own code showed up.
only 0.0% of the run is in your own named functions;
garbage collection 0%, node:internal 0%, V8 / native 0%

This usually means the app is I/O-bound ... a Rust port can't speed that up.
```

Every category read 0%, including garbage collection and `node:internal`, which is suspicious:
a Node process doing real request handling does spend time in `node:internal`. That pattern
is consistent with the sampler having watched an idle or wrong process, not with a genuinely
free run. The honest conclusion is therefore narrow: **no CPU hotspot was found on the paths
that were reachable without authentication.** The app is very likely I/O-bound, but that is an
inference from its shape (Express + Prisma + await-heavy middleware), not something this run proved.

Porting Express middleware that awaits Postgres to Rust would add FFI overhead across the
`await` boundary and make it slower. Re-running against an authenticated, side-effect-free
build with the rate limiter raised would settle it.

All profiling artifacts were removed afterwards; port 4599 released.

---

## 6. `unslop-anything` evaluation — triaged, accessibility subset fixed

**Detector result:** 3,420 findings in 1,086 of 2,622 files (980 noticeable, 2,440 minor).

> **Scope caveat.** These totals come from the original scan, which walked a narrower
> file set than a whole-repo run does (3,160 files). Later runs report more findings
> simply because they scan more files, so the numbers below and any later count are
> not directly comparable. Compare per-rule counts on the same file list instead.

### Findings by rule (top)

| Rule | Severity | Count |
|---|---|---|
| `tracked-caps-label` | minor | 965 |
| `transition-all` | minor | 470 |
| `placeholder-label` | noticeable | 391 |
| `clickable-div` | noticeable | 391 |
| `icon-tile` | minor | 313 |
| `reduced-motion` | minor | 312 |
| `status-dot` | minor | 120 |
| `focus-removed` | noticeable | 110 |
| `emoji-icon` | minor | 96 |
| `nested-cards` | noticeable | 52 |

### Verified as real (spot-checked against source)

- `placeholder-label` — `DatePickerDMY.tsx:199`, `DataTable.tsx:41`: placeholder with no `aria-label`/`<label>`
- `focus-removed` — `OvertimeTypeInfoSection.tsx:101`: `focus:outline-none` with no replacement
- `clickable-div` — `MobileFabQuickActions.tsx:30`: `<div onClick={...}>`, unreachable by keyboard
- `emoji-icon` — `ui.ts:275` = `"ui.⚠️ No requirements selected"`
- `nested-cards` — `DataTable.tsx:32`: card inside card

### Known false-positive classes

- **i18n catalogues** (34 + 32 findings) top the file list, but these are emoji inside translation strings, not markup.
- **`tracked-caps-label`** are overwhelmingly deliberate: `uppercase tracking-wider` small-caps table headers and KPI captions are a standard admin-dashboard convention.

### Worth acting on

The **892 accessibility findings** (`placeholder-label` 391, `clickable-div` 391, `focus-removed` 110 — 391 + 391 + 110 = 892) have real user impact and are the only high-severity group justified by the evidence.

### Analytics module score

62 findings, all `minor`, **zero noticeable, zero accessibility**. The `status-dot` hits are legend dots that carry real meaning and are paired with a text label — the rule's own stated exception.

---

## 7. Verification evidence

All commands run from the repository root unless noted.

| Check | Command | Result |
|---|---|---|
| TypeScript (frontend) | `cd frontend && npx tsc --noEmit -p tsconfig.app.json` | clean |
| TypeScript (backend) | `cd backend && npx tsc --noEmit` | clean |
| Lint | `cd frontend && npx eslint src/features` | no errors or warnings |
| Unit tests | `cd frontend && node --experimental-vm-modules --test tests/*.test.mjs` | **41 pass, 0 fail** (39 at the time of the original scan; two added since) |
| Module resolution | `node scripts/test-modules.mjs` | **PASSED: 43 checks** |
| i18n parity | `npm --prefix frontend run check:i18n` | no gaps for analytics |
| Production build | `npm --prefix frontend run build` | built in ~1m 33s |
| Script syntax | `node --check scripts/zkteco-sync-agent.mjs` | OK |

> **Prerequisite note:** `backend` typechecking requires a generated Prisma client (`npx prisma generate`). If a dev server is running it holds `query_engine-windows.dll.node` open and generation fails with `EPERM`. Stop the server first, or run generation before starting it.

---

## 8. Outstanding work

### Closed by the follow-up pass

| Item | Result |
|---|---|
| 82 dead frontend declarations (1,173 lines) | **Done.** Removed with the TypeScript compiler API (ts-morph is not installed here; TS 5.9.3 is): `ts.createProgram` over `tsconfig.app.json`, and a symbol was deleted only when `findReferences`-equivalent resolved to zero external sites, which also sees through the ~30 `export *` barrels. Whole statement spans went with their JSDoc. Actually 90 declarations across 56 files, 1,303 lines, in 4 batches with `tsc` after each. `LeaveBalancesTabContent.tsx` skipped — `leave.md` records it as deliberately unmounted. Script deleted after the run. |
| Accessibility fixes (892 findings) | **Partly done, high-severity phases only.** Phase A: `DataTable.tsx` and `DatePickerDMY.tsx` placeholders now have real labels (new `ui.*` keys in both `en` and `km`), and the nested card in `DataTable.tsx` is flattened. Phase B: `MobileFabQuickActions.tsx` backdrop is a `<button>`, `OvertimeTypeInfoSection.tsx` keeps its ring on `focus-visible`. Two more of each were fixed in shared components (`SetupRequirementsModal`, `MobileDrawer`, `popover`). Re-scanning those exact files afterwards showed the fixes were **incomplete on the first attempt** — a second pair of Time-out inputs in `OvertimeTypeInfoSection.tsx` still had a bare `focus:outline-none`, and `DataTable.tsx` still reported `nested-cards` because the density control kept its own `border`/`bg-card`/`shadow` inside an already-surfaced header. Both were fixed in a follow-up commit; the files now report neither rule. A whole-repo count is **not** comparable across runs: the original scan covered 2,622 files and the re-scan covers 3,160, so no before/after total is quoted here. Phase C (what is left, by area) is below. |
| Stale `leave.md` references | **Done.** The cited `frontend/tests/global-filter-toolbar.test.mjs` does not exist and no test in `frontend/tests/` mentions balances, so nothing guards the "no balances tab" rule. `leave.md` now says that instead of implying a guard. No test was added — whether the tab should return is a product decision. |
| `invalidateSelfServiceLeaveCache()` never called | **Done.** It was deleted with the dead declarations. `leave.md:192` was the stale half: `fetchLeave()` and the 60s poll each rewrite `cachedLeaveData`, so writes are picked up without invalidation. The doc now describes the cache instead of the removed helper. |
| Biometric matching never verified | **Investigated, works.** `biometric-protocol.ts:33-84` matches `biometric_user_id` first, then falls back to `employee_code`. Live data: 164 employees, **0** with `biometric_user_id`, **163** with `employee_code`, so every match takes the fallback — which is why attendance imports succeed despite the empty column. |
| `node-zklib` removal unverified | **Confirmed safe.** No code reference anywhere (`require`, `createRequire`, dynamic `import`), no deploy config, and `scripts/zkteco-sync-agent.mjs` `node --check` passes. The cleanup also removed the only function that used it. Stale `pnpm-lock.yaml` entries remain in the abandoned lockfile only. |

### Still outstanding

| Item | Priority | Notes |
|---|---|---|
| Remaining a11y findings (386 placeholder-label, 364 clickable-div, 143 focus-removed) | High | Phases A and B of the shared components are fixed; the long tail is still unreviewed. Only three of the remaining sites are in shared components. See the grouped list below. |
| Frontend `tsc` takes ~2m15s | Medium | Biggest available wall-clock win. Project references + `tsc --build` would help; Rust cannot. |
| Attendance analytics fetches up to 10,000 rows | Low | Aggregation happens in the browser. A server-side summary endpoint would scale beyond month-scale ranges. |
| Profiling never reached authenticated code | Medium | §5 measured only 401/429 paths. Re-run against a test token with the rate limiter raised to get a real verdict. |

### Accessibility work left, by file

Measured on the current tree, all three rule classes (893 findings across 470 files):

- `placeholder-label` (386 across 230 files) — concentrated in `employees-hr` add-employee and profile forms, `recruitment-onboarding` candidate editing, `organization` branch profile sections, and `biometric-devices` terminal forms. These are form fields whose visible text sits in a sibling heading, not a `<label>`.
- `clickable-div` (364) — card and row containers in `recruitment` lists, `it` asset tables, `announcements` feed items, `meetings` room cards, plus table wrappers in `organization`. Mostly `onClick` navigation wrappers that should be `<button>` or `<Link>`.
- `focus-removed` (143 across 69 files) — worst offenders are `JobDescriptionFormFields.tsx` (8), `DevicesTab.tsx`, `TermsContractInfoSection.tsx` and `TrainingFilterBar.tsx` (4 each). Most are `focus:outline-none` with a `focus:border-primary` sibling that only works for mouse users.

**Only three of these live in shared/common components**, so the "fix the shared ones centrally" lever is mostly exhausted: `shared/components/ui/hierarchical-filter-dropdown.tsx` and `components/PrivacyPinModal.tsx` are real. `shared/components/ui/DataTable.tsx:141` is reported as `clickable-div` but already has `role="button"`, `tabIndex={0}`, an Enter/Space handler and a `focus-visible` ring — a detector false positive, left as is.

---

## 9. Notes on tooling

- **`shrink-anything`** (`@el4cteo/shrink-anything`) is installed globally and worked correctly. Its safety model is "delete, then run your check; revert what breaks" — which requires a passing check command *before* any change.
- **`unslop-anything`** is **not** published under the `@el4cteo` scope. The real package is unscoped `unslop-anything@3.5.0` by a different author (erkamyaman). Its skill installs to `~/.claude/skills/unslop-anything` and `~/.agents/skills/unslop-anything`.
- Both `fast-anything` and `shrink-anything` were evaluated on throwaway targets before being pointed at this repository.

### Installed globally

```
@el4cteo/fast-anything@1.7.0
@el4cteo/shrink-anything@0.1.3
```
