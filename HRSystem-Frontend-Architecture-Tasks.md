# HRSystem Frontend — Feature Architecture & Module Migration Tasks

> **Planning source:** the supplied super-admin navigation audit: **6 sidebar groups, 44 destinations**. These are *UI navigation destinations*, not necessarily 44 distinct code modules. This plan groups them into **17 long-term frontend ownership modules**. The mapping is a proposal to verify against the real repository; it is not a claim that any file has already been moved.

**Stack:** React, TypeScript, Vite · **Target:** `client/src/` · **Pattern:** `app/` + `features/` + `shared/` · **Execution:** one reviewed module per Codex task.

**Key corrections:** Module 10 is **Missions Management only**. The former **Tasks** feature is not part of this frontend architecture. Preserve the separate **Working Outside** destination as Module 11. Do not delete a backend `/tasks` endpoint without a separate dependency audit.

## 0. Architecture boundaries

```text
client/
├── e2e/                      # Existing browser E2E test location
├── public/
└── src/
    ├── app/
    │   ├── layouts/           # Sidebar, TopBar, BottomNav, AppLayout
    │   ├── providers/         # Global providers only
    │   └── router/            # Route manifest, guards and navigation config
    ├── features/
    │   ├── auth/
    │   ├── self-service/
    │   ├── employees-hr/
    │   ├── organization/
    │   ├── attendance-scheduling/
    │   ├── biometric-devices/
    │   ├── leave-holidays/
    │   ├── recruitment-onboarding/
    │   ├── payroll-finance/
    │   ├── missions/
    │   ├── working-outside/
    │   ├── training-performance-meetings/
    │   ├── documents/
    │   ├── it-assets-tools/
    │   ├── dashboard-analytics-reports/
    │   ├── notifications-announcements/
    │   ├── system-admin-audit/
    ├── shared/
    │   ├── api/               # Existing HTTP client and API configuration
    │   ├── ui/                # Truly reusable presentation components
    │   ├── hooks/             # Domain-agnostic hooks
    │   ├── lib/               # Domain-agnostic utilities
    │   ├── i18n/
    │   ├── styles/
    │   └── types/
    ├── main.tsx
    └── index.css
```

**Standard optional feature shape** (do not add empty folders merely to match the template):

```text
features/<feature>/
├── pages/          # Routable pages
├── components/     # Feature-specific UI
├── hooks/          # Feature data/UI hooks
├── api/            # Requests to existing Express endpoints
├── context/        # Only if feature state is required
├── schemas/        # Forms and validation
├── types/          # Feature-specific types
├── utils/          # Domain-specific helpers
├── tests/          # Feature tests where appropriate
└── index.ts        # Narrow public exports
```

**Boundaries:** `app/` assembles routing, global providers and layout. `features/` owns business UI. `shared/` contains domain-neutral primitives. Avoid feature-to-feature private imports; export stable public interfaces only as needed. Do not duplicate API requests or state caches to satisfy a folder layout.

## 1. Source-of-truth navigation: 6 groups / 44 destinations

### Core — 8 destinations

- [ ] **Self-Service** → Module 02: `self-service/`
- [ ] **Dashboard** → Module 15: `dashboard-analytics-reports/`
- [ ] **Analytics** → Module 15: `dashboard-analytics-reports/`
- [ ] **Employees** → Module 03: `employees-hr/`
- [ ] **Change Status** → Module 03: `employees-hr/`
- [ ] **Exits** → Module 03: `employees-hr/`
- [ ] **Warnings** → Module 03: `employees-hr/`
- [ ] **Complaints/Suggestions** → Module 03: `employees-hr/`

### Workforce — 19 destinations

- [ ] **Onboarding** → Module 08: `recruitment-onboarding/`
- [ ] **Checklists** → Module 08: `recruitment-onboarding/`
- [ ] **Hire** → Module 08: `recruitment-onboarding/`
- [ ] **Org Chart** → Module 04: `organization/`
- [ ] **Attendance Logs** → Module 05: `attendance-scheduling/`
- [ ] **Monthly Attendance & Schedule** → Module 05: `attendance-scheduling/`
- [ ] **Schedule Templates** → Module 05: `attendance-scheduling/`
- [ ] **Shifts** → Module 05: `attendance-scheduling/`
- [ ] **Working Hours** → Module 05: `attendance-scheduling/`
- [ ] **Leaves** → Module 07: `leave-holidays/`
- [ ] **Holidays** → Module 07: `leave-holidays/`
- [ ] **Terminal: Devices** → Module 06: `biometric-devices/`
- [ ] **Clock Locations** → Module 06: `biometric-devices/`
- [ ] **Employee On Devices** → Module 06: `biometric-devices/`
- [ ] **Device Identifications** → Module 06: `biometric-devices/`
- [ ] **Device Migration** → Module 06: `biometric-devices/`
- [ ] **Training** → Module 12: `training-performance-meetings/`
- [ ] **Meeting Rooms** → Module 12: `training-performance-meetings/`
- [ ] **Performance** → Module 12: `training-performance-meetings/`

### Operations — 8 destinations

- [ ] **Payroll** → Module 09: `payroll-finance/`
- [ ] **Pay Approval** → Module 09: `payroll-finance/`
- [ ] **Finance** → Module 09: `payroll-finance/`
- [ ] **Assets** → Module 14: `it-assets-tools/`
- [ ] **Benefits** → Module 09: `payroll-finance/`
- [ ] **Tools** → Module 14: `it-assets-tools/`
- [ ] **Announcements** → Module 16: `notifications-announcements/`
- [ ] **Documents** → Module 13: `documents/`

### Mission Management & CRM — 2 destinations

- [ ] **Missions** → Module 10: `missions/`
- [ ] **Working Outside** → Module 11: `working-outside/`

### Insights — 2 destinations

- [ ] **Reports** → Module 15: `dashboard-analytics-reports/`
- [ ] **Audit Log** → Module 17: `system-admin-audit/`

### System — 5 destinations

- [ ] **Notifications** → Module 16: `notifications-announcements/`
- [ ] **Admin Portal** → Module 17: `system-admin-audit/`
- [ ] **Organization** → Module 04: `organization/`
- [ ] **Settings** → Module 17: `system-admin-audit/`
- [ ] **Recycle Bin** → Module 17: `system-admin-audit/`

**Audit rule:** Preserve the six existing sidebar group names, all 44 destination labels, the current order, exact route paths, nested navigation, icons, role permissions and super-admin visibility behavior. Do not rename or remove destinations simply because internal code moves.

## 2. Frontend module ownership index

| Task | Proposed feature ownership | Sidebar destinations | Target directory |
|---|---|---:|---|
| 01 | Authentication & Access | 0 | `features/auth/` |
| 02 | Self-Service | 1 | `features/self-service/` |
| 03 | Employee Management & HR Relations | 5 | `features/employees-hr/` |
| 04 | Organization Management | 2 | `features/organization/` |
| 05 | Attendance & Scheduling | 5 | `features/attendance-scheduling/` |
| 06 | Biometric & Device Management | 5 | `features/biometric-devices/` |
| 07 | Leave & Holidays | 2 | `features/leave-holidays/` |
| 08 | Recruitment, Onboarding & Offboarding | 3 | `features/recruitment-onboarding/` |
| 09 | Payroll, Finance & Benefits | 4 | `features/payroll-finance/` |
| 10 | Missions Management | 1 | `features/missions/` |
| 11 | Working Outside | 1 | `features/working-outside/` |
| 12 | Training, Performance & Meeting Rooms | 3 | `features/training-performance-meetings/` |
| 13 | Documents & Storage | 1 | `features/documents/` |
| 14 | IT Assets & Tools | 2 | `features/it-assets-tools/` |
| 15 | Dashboard, Analytics & Reports | 3 | `features/dashboard-analytics-reports/` |
| 16 | Notifications & Announcements | 2 | `features/notifications-announcements/` |
| 17 | System Administration & Audit | 4 | `features/system-admin-audit/` |
| **Total** | **17 feature modules** | **44** | |

## Task 00 — Baseline and migration inventory (mandatory)

- [ ] Locate the actual sidebar configuration, routes, `ProtectedRoute` / `RequirePermission`, super-admin bypass logic, navigation translation labels, and permission evaluation. Record the exact 44 destinations and their paths.
- [ ] Inspect `client/src/features/`, `components/`, `context/`, `hooks/`, `lib/`, `router/`, `services/` and `shared/`. Build an import/dependency graph and a list of shared components used by multiple features.
- [ ] Capture current screenshots or browser E2E assertions for each sidebar group (desktop and mobile where supported), route-level permissions, and representative screens.
- [ ] Record current app behavior for admin/super-admin/ordinary roles. Sidebar visibility is not authorization: check route guards and backend permissions separately.
- [ ] Inventory active request clients (`fetch`, Axios, custom clients), every direct Supabase call still present, and existing query/state libraries. This task does NOT migrate the data layer.
- [ ] Record package manager and available `package.json` scripts. Run feasible TypeScript, lint, build, unit and E2E checks; distinguish baseline failures from new regressions.
- [ ] Map every existing file to an intended new owner and record cross-feature consumers; agree on public exports before moving shared files.
- [ ] Prepare a recoverable Git state/branch and document the incremental review/commit plan.

**Task 00 deliverables:** `/docs/frontend-baseline.md` (or repository-equivalent), sidebar route/permission matrix, file-move map, initial test evidence, known existing failures, and proposed module migration order.

## 3. Rules that apply to *every* module migration

- Refactor **only the named module**. Do not perform unrelated new features, visual redesign, design-system replacement, or backend migrations.
- Keep all **44 sidebar destinations** and all **6 navigation groups** intact; a feature module may own destinations in multiple groups.
- Keep the *actual* frontend route URLs, query parameters, deep links, navigation IDs, permission keys, and all redirect behavior unchanged.
- Preserve super-admin permission bypass behavior as currently implemented, without widening it to other roles or bypassing backend authorization.
- Preserve existing API methods, base URLs, payloads, response envelopes, auth credentials, caching behavior, validation errors, and request cancellation behavior.
- Prefer **skeleton loading states** for data-driven UI; preserve existing loading/error/empty behavior. Do not add route-level lazy loading or new loading UX as part of this structural change.
- Retain existing styling, labels, translations, accessibility behavior and responsive layouts. No unnecessary component rewrites or newly invented screens.
- Update all imports/exports, route references, aliases, tests and mocks; do not introduce circular dependencies or duplicate business logic.
- Do not delete a file or folder until all imports and runtime consumers have been audited and verified.
- Execute feasible tests and report the *actual* result. A skipped, blocked or missing test is **unverified**, never a pass.
- Use one reviewable commit per module after tests pass; stop for review before proceeding to the next task.

## Task 01 — Authentication & Access

**Objective:** Centralize login, password recovery, OTP, sessions, auth context, route guards, and client-side permission utilities without changing the existing auth mechanism.

**Target directory:** `client/src/features/auth/`

**Navigation ownership (0):** *None in the super-admin sidebar; this feature is used by sign-in and route protection.*

**Existing source areas to investigate (not confirmed file ownership):**
- `features/auth/auth/`
- `context/AuthContext.tsx`
- `context/authLoginService.ts`
- `context/authOtpService.ts`
- `context/authTypes.ts`
- `components/ProtectedRoute.tsx`
- `components/RequirePermission.tsx`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Login, forgot password, reset password, OTP and route-guard behavior; these are not necessarily sidebar destinations.
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/auth/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Keep login/reset-password pages in auth/pages/, auth-specific components/hooks in auth/, place auth API calls in auth/api/, move auth-only types into auth/types/. Keep shared application router guards in app/router/guards/ if they are truly app-wide.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Do not add an Authentication sidebar item. Preserve public/private route redirects, deep links, role rules, and super-admin navigation bypass exactly as currently implemented.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve credentials, OTP, token/cookie/session refresh/logout, login rate-limit behavior, loading/error messages, and protection against unauthorized access.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Reuse existing API transport and interceptors; do not convert session flows, token storage, or permissions during this structural task.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Successful/failed login, password reset and OTP, redirects, protected routes, permission-denied behavior, super-admin sidebar, ordinary user sidebar, browser refresh and deep links.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 01 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 02 — Self-Service

**Objective:** Provide the employee-facing self-service experience without duplicating ownership of leave, attendance, employee profiles or payroll.

**Target directory:** `client/src/features/self-service/`

**Navigation ownership (1):** `Self-Service`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/self-service/`
- `features/workforce/ (inspect)`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Self-Service destination and any subpages, cards, request overviews and profile shortcuts currently under it.
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/self-service/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Keep composition pages in self-service/pages/ and dashboard-like components in self-service/components/. Import public components/hooks from employee, leave, attendance and payroll features rather than copying their logic.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Keep the exact Self-Service menu path, label, permission requirement, nested pages and return navigation.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve employee-only data visibility, request forms, existing shortcuts, skeleton states, and mobile layouts.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Reuse the current APIs for underlying domains. Do not introduce self-service-specific duplicate endpoints, caches or data contracts for a structural change.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Self-Service landing and subpages, employee-specific access, navigation to each underlying workflow, mobile layout, empty/error/loading states.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 02 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 03 — Employee Management & HR Relations

**Objective:** Consolidate employee directory and HR relations UI under one domain with clear internal subfeatures for personnel, status changes, exits, warnings and complaints.

**Target directory:** `client/src/features/employees-hr/`

**Navigation ownership (5):** `Employees`, `Change Status`, `Exits`, `Warnings`, `Complaints/Suggestions`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/workforce/`
- `features/employee-relations/`
- `components/EmployeeSearchSelect.tsx (search exact path)`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Employees, Change Status, Exits, Warnings, Complaints/Suggestions.
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/employees-hr/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Introduce subdirectories employees/, status-changes/, exits/, warnings/, complaints/ as needed; keep reusable employee pickers with this owning feature and expose documented public exports.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Keep all five destinations in their existing Core sidebar positions; preserve filters, internal tabs, row actions, deep links and existing permissions.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve employee records, status transitions, exit processes, warning records, complaint confidentiality, forms, validations and responsive detail screens.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Keep existing /employees and /hr API contracts; preserve any HR-specific response or file upload behaviors and cache invalidation.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Employee CRUD/view, status change, exit process, warnings, complaint access control, list pagination/filtering, deep links and denied access.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 03 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 04 — Organization Management

**Objective:** Group organizational hierarchy, branches and organization configuration in one owner while retaining branch context that other modules consume.

**Target directory:** `client/src/features/organization/`

**Navigation ownership (2):** `Org Chart`, `Organization`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/organization/`
- `context/BranchContext.tsx`
- `context/branchContextUtils.ts`
- `context/branchTypes.ts`
- `context/useBranchData.ts`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Org Chart and Organization (in different sidebar groups).
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/organization/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Keep org chart views in organization/pages/ and organization-specific selectors/hooks/api in their feature. Retain a thin public branch-selection interface usable from app/providers if the provider is global.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Do not merge the two sidebar destinations or change their existing URLs, visibility or ordering.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve org chart interaction, branch filters, selected branch persistence (if currently implemented), hierarchy edits and permissions.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Preserve /organization requests and branch scope passed to dependent employee, attendance and reporting screens.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Org Chart navigation and rendering, Organization CRUD (where present), branch switching, cross-feature branch filtering, refresh and user permission differences.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 04 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 05 — Attendance & Scheduling

**Objective:** Consolidate attendance records and scheduling presentation, while leaving device administration and Working Outside navigation in their own feature owners.

**Target directory:** `client/src/features/attendance-scheduling/`

**Navigation ownership (5):** `Attendance Logs`, `Monthly Attendance & Schedule`, `Schedule Templates`, `Shifts`, `Working Hours`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/time-attendance/`
- `components/geofence/ (inspect usage)`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Attendance Logs, Monthly Attendance & Schedule, Schedule Templates, Shifts, Working Hours.
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/attendance-scheduling/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Organize attendance-logs/, monthly-schedule/, schedule-templates/, shifts/, working-hours/ components and hooks; relocate attendance-only UI helpers out of global components.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Preserve all five Workforce destinations, route paths, route params, schedule tabs, date selection, role restrictions and sidebar order.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve shift calculations shown to users, day/month navigation, schedule editing, timezones, calendar behavior, attendance status displays and skeleton loading.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Keep /attendance-related API calls and query parameters unchanged; ensure attendance mutations invalidate existing affected queries without broad rewrites.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Attendance tables, date range filters, monthly schedules, template actions, shift configuration, working-hour settings, loading/errors and attendance authorization.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 05 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 06 — Biometric & Device Management

**Objective:** Create a focused frontend home for terminal/device administration, biometric identity mapping and clock-location configuration.

**Target directory:** `client/src/features/biometric-devices/`

**Navigation ownership (5):** `Terminal: Devices`, `Clock Locations`, `Employee On Devices`, `Device Identifications`, `Device Migration`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/time-attendance/ (device areas)`
- `features/system-admin/ (inspect)`
- `components/geofence/ (location-only candidates)`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Terminal: Devices, Clock Locations, Employee On Devices, Device Identifications, Device Migration.
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/biometric-devices/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Group terminal/, clock-locations/, employee-device-mapping/, identifications/ and migration/ UI. Keep device-side data utilities with the feature; leave cross-feature geofence abstractions shared only if truly generic.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Preserve existing Workforce device menu destinations and route paths; do not confuse the device pages with employee-facing attendance check-in.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve identification mapping, migration confirmations, device form validation, access restrictions, and any polling/status indicators.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Preserve existing /terminal and /iclock administration interactions as implemented; do not change hardware protocols or backend integrations.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Device list/details, clock-location management, employee-device associations, identification records, migration preview/confirmation, authorization and error handling.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 06 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 07 — Leave & Holidays

**Objective:** Make leave requests, balances, approvals, leave settings and holiday presentation a well-defined feature, while supporting self-service entry points.

**Target directory:** `client/src/features/leave-holidays/`

**Navigation ownership (2):** `Leaves`, `Holidays`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/time-attendance/ (leave screens)`
- `features/self-service/ (leave entry points)`
- `features/workforce/ (inspect)`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Leaves and Holidays.
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/leave-holidays/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Group requests/, approvals/, balances/, settings/ and holidays/ pages, components, hooks, API and schemas. Keep self-service links but move domain logic to this feature.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Preserve both Workforce destinations plus any existing Self-Service links and approval deep links.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve fractional-hour/day leave display, half-day shifts, balance previews, date selection, approvals, holiday treatment, and existing validations; do not redefine leave rules.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Preserve /leaves and /holidays requests, data shapes, error messages and cache synchronization with attendance.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Leave submission, approve/reject, remaining balance, holiday calendar, hourly/half-day display, user vs manager access and edge-case shifts.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 07 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 08 — Recruitment, Onboarding & Offboarding

**Objective:** Unify recruitment and lifecycle workflows as subfeatures; keep hiring, onboarding and checklist screens discoverable without merging their public URLs.

**Target directory:** `client/src/features/recruitment-onboarding/`

**Navigation ownership (3):** `Onboarding`, `Checklists`, `Hire`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/talent-recruitment/`
- `features/workforce/ (inspect onboarding/offboarding)`
- `features/employee-relations/ (inspect exits only)`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Onboarding, Checklists and Hire; include offboarding screens only if routes exist outside the named sidebar destinations.
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/recruitment-onboarding/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Define recruitment/, onboarding/, checklists/ and offboarding/ folders as justified. Organize candidate, offer, contract and checklist forms; do not invent missing screens.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Preserve the three Workforce destinations, candidate detail routes, modals and any unlisted deep links for offer/contract/offboarding screens.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve candidate statuses, approval flow, document actions, onboarding task progress, checklists, conversion to employee and permissions.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Keep /recruitment, /onboarding and /offboarding API contracts where currently used, including storage and notification dependencies.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Hire flow, candidate approvals, offer/contract lifecycle, onboarding and checklist completion, permission checks and any existing offboarding screens.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 08 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 09 — Payroll, Finance & Benefits

**Objective:** Keep sensitive financial UI together with clear boundaries between payroll, pay approval, finance and employee benefits.

**Progress (2026-11-10):** Structural migration implemented and automated validation passed; ready for review. See [Task 09 report](docs/frontend-task-09-report.md) for the move map, six passing desktop/mobile browser tests, and verification limits. Checklist acceptance remains pending review.

**Target directory:** `client/src/features/payroll-finance/`

**Navigation ownership (4):** `Payroll`, `Pay Approval`, `Finance`, `Benefits`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/payroll-finance/`
- `features/self-service/ (payslips/benefits entry points)`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Payroll, Pay Approval, Finance and Benefits.
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/payroll-finance/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Create payroll/, approvals/, finance/ and benefits/ UI areas as needed; co-locate APIs, hooks, types and forms; provide narrow reusable read-only widgets for Self-Service.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Preserve all four Operations destinations, role-specific visibility and existing deep links to approvals and payroll details.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve currency/number formatting, masking, approval confirmation, financial filters, totals and no data exposure to unauthorized users.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Preserve /payroll, /finance, /benefits and /work-logs API usage where present; do not change payroll calculations or API schemas.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Payroll views and filters, pay approval permissions, benefits screens, finance reports, sensitive data visibility, mobile behavior and error/loading states.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 09 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 10 — Missions Management

**Objective:** Own the Missions destination exclusively. The former Tasks feature is not part of the current frontend architecture.

**Progress (2026-11-10):** Implementation and Missions verification complete. See [Task 10 report](docs/frontend-task-10-report.md) for the file map, four passing live desktop/mobile tests, attachment rechecks, and remaining Working Outside scope. Final follow-up changes remain uncommitted at the user's request; no Task 10 commit was created by the assistant.

**Target directory:** `client/src/features/missions/`

**Navigation ownership (1):** `Missions`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/operations/ (inspect missions)`
- `components/ (mission-specific UI to locate)`
- `services/ (mission requests to locate)`

### Step 1 — Analyze existing implementation
- [x] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [x] Map current screens and important interactions: Missions only; include the mission records, details, requests, approvals and reporting pages only if currently implemented.
- [x] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [x] Propose the minimal `features/missions/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [x] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [x] Move mission pages/components/hooks/API/types/utils into features/missions/. Move mission-only helpers from generic folders; do not scaffold task boards, task calendars or task reports.
- [x] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [x] Preserve the Missions entry under Mission Management & CRM with its exact route and permissions. Do not add a Tasks navigation entry.
- [x] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [x] Preserve mission submission, editing, assignment, approval and detail views only as supported by the existing implementation.
- [x] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [x] Keep existing /missions API requests unchanged. A backend /tasks registration, if still present, must be audited separately; do not delete server endpoints as part of this frontend refactor.
- [x] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [x] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [x] Functional checks: Missions sidebar entry, mission list/detail/forms, supported approval flow, filters, access control, responsive layouts; confirm no Tasks sidebar item is introduced.
- [x] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [x] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [x] Mark Task 10 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 11 — Working Outside

**Objective:** Make Working Outside an independently navigable feature while keeping attendance and location integrations consistent.

**Target directory:** `client/src/features/working-outside/`

**Navigation ownership (1):** `Working Outside`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/operations/`
- `features/time-attendance/`
- `components/geofence/ (inspect ownership)`

### Step 1 — Analyze existing implementation
- [x] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [x] Map current screens and important interactions: Working Outside.
- [x] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [x] Propose the minimal `features/working-outside/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [x] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [x] Group request pages, forms, approval UI, location/time UI and module-specific hooks under features/working-outside/. Keep truly shared geofence primitives at a single agreed owner.
- [x] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [x] Preserve Working Outside under Mission Management & CRM; do not silently move it to Attendance sidebar even if its backend API is time-related.
- [x] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [x] Preserve request submission, approval, on-site/outside-location displays, location permissions, repeated location exits, and applicable reminders as implemented.
- [x] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [x] Preserve /working-outside API usage and existing geolocation handling; do not add browser location tracking beyond existing behavior.
- [x] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [x] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Working Outside pages, location-permission denial, multiple exit/re-entry scenarios where supported, requests/approvals, device/browser compatibility and unauthorized users. Route rendering and denied-geolocation behavior are verified; outside-work request/approval submission, repeated exit/re-entry, and real device/browser GPS behavior remain unverified.
- [x] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [x] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 11 complete **only after** verification and review. Structural migration is implemented; the unverified functional workflows above remain before final acceptance. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 12 — Training, Performance & Meeting Rooms

**Objective:** Group people-development and scheduling screens initially, while retaining internal feature boundaries that allow future separation.

**Target directory:** `client/src/features/training-performance-meetings/`

**Navigation ownership (3):** `Training`, `Meeting Rooms`, `Performance`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/workforce/ (inspect)`
- `features/operations/ (inspect)`
- `features/employee-relations/ (inspect)`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Training, Meeting Rooms and Performance.
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/training-performance-meetings/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Organize training/, meetings/ and performance/ subfolders with pages/components/hooks/api. Identify booking forms, attendee UI, evaluations and reusable calendar components.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Preserve the three Workforce destinations, training attendee deep links and both meeting-room route aliases if used.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve training enrollment/status, room booking conflict displays, attendance lists, evaluation workflows and role-specific controls.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Preserve /meeting-rooms and /hr/meeting-rooms API use and existing training/performance requests; keep date and timezone handling consistent.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Training lists/attendees, meeting bookings/conflict handling, performance views/forms, date/time edge cases and permissions.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 12 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 13 — Documents & Storage

**Objective:** Own the Documents navigation destination and document-oriented UI while using shared storage transport where appropriate.

**Target directory:** `client/src/features/documents/`

**Navigation ownership (1):** `Documents`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/operations/ (inspect)`
- `features/system-admin/ (inspect)`
- `components/ (document UI to locate)`

### Step 1 — Analyze existing implementation
- [ ] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [ ] Map current screens and important interactions: Documents.
- [ ] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [ ] Propose the minimal `features/documents/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [ ] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [ ] Group document list/detail, folder explorer, uploader, preview, search and permissions UI in features/documents/. Keep generic file-picker primitives in shared/ui if reused across modules.
- [ ] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [ ] Preserve Documents under Operations and all document/folder detail links, including access from employee/recruitment pages.
- [ ] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [ ] Preserve file preview, uploads/downloads, access-denied UX, folder navigation, metadata display, progress states and existing limits.
- [ ] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [ ] Preserve /documents, /document-folders and /storage API usage, presigned URL behavior and upload headers. Do not expose storage secrets to the browser.
- [ ] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [ ] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [ ] Functional checks: Document list/search, folder navigation, uploads, downloads/previews, bad-file errors, unauthorized access, signed URL expiry behavior and deep links.
- [ ] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [ ] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [ ] Mark Task 13 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 14 — IT Assets & Tools ? Complete

**Objective:** Organize the currently visible Assets and Tools destinations without incorrectly merging unrelated generic helpers into IT business logic.

**Target directory:** `client/src/features/it-assets-tools/`

**Navigation ownership (2):** `Assets`, `Tools`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/operations/ (inspect)`
- `features/system-admin/ (inspect)`
- `components/ (asset/tool UI to locate)`

### Step 1 — Analyze existing implementation
- [x] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [x] Map current screens and important interactions: Assets and Tools. Non-sidebar IT ticket routes may remain reachable if currently implemented.
- [x] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [x] Propose the minimal `features/it-assets-tools/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [x] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [x] Group assets/ and tools/ subfeatures, then separate genuine IT-specific tools from globally reusable shared/lib utilities; keep ticket UI if discovered, without inventing a sidebar item.
- [x] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [x] Preserve Assets and Tools in Operations, existing nested routes and permission scopes.
- [x] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [x] Preserve inventory details, assignment, filtering, status, tool confirmation flows and existing IT access restrictions.
- [x] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [x] Preserve /it/assets and /it/management-data calls where present; /tools API contracts must be inspected before assuming shared ownership.
- [x] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [x] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [x] Functional checks: Asset list/detail/assignment, Tools screens, filters, role restrictions, forms, navigation and any existing IT ticket deep links.
- [x] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [x] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [x] Mark Task 14 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 15 - Dashboard, Analytics & Reports - Complete

**Objective:** Give dashboards, analytics and reporting UI one coherent presentation module, without absorbing business-domain data ownership.

**Target directory:** `client/src/features/dashboard-analytics-reports/`

**Navigation ownership (3):** `Dashboard`, `Analytics`, `Reports`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/home/`
- `features/system-admin/ (report pages)`
- `features/operations/ (report consumers)`

### Step 1 — Analyze existing implementation
- [x] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [x] Map current screens and important interactions: Dashboard, Analytics and Reports (across Core and Insights sidebar groups).
- [x] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [x] Propose the minimal `features/dashboard-analytics-reports/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [x] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [x] Group dashboard/, analytics/ and reports/ presentation, widgets, charts, filters and report-viewer hooks; keep domain APIs with their owners when practical.
- [x] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [x] Preserve Dashboard and Analytics under Core, Reports under Insights, and all current detail/export links.
- [x] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [x] Preserve report filters, saved views, pagination, charts, totals, exports, skeleton loading and permission-based report access.
- [x] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [x] Preserve /dashboard, /analytics and existing reporting API calls; do not alter aggregation calculations or response shapes.
- [x] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [x] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [x] Functional checks: Dashboard cards, analytics filters, report viewer, exports, empty/error/loading states, permissions and responsive chart layouts.
- [x] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [x] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [x] Mark Task 15 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 16 - Notifications & Announcements - Complete

**Objective:** Centralize notification center, announcements and client-facing delivery preferences without mixing delivery services into unrelated screens.

**Target directory:** `client/src/features/notifications-announcements/`

**Navigation ownership (2):** `Announcements`, `Notifications`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/operations/ (announcements)`
- `features/system-admin/ (notifications)`
- `components/ (notification alerts to locate)`
- `services/ (notification services to locate)`

### Step 1 — Analyze existing implementation
- [x] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [x] Map current screens and important interactions: Announcements under Operations; Notifications under System.
- [x] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [x] Propose the minimal `features/notifications-announcements/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [x] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names.

### Step 3 — Move and align files
- [x] Group notification-center/, announcements/ and preferences/ screens, hooks and APIs. Keep reusable toasts in shared/ui while domain notification logic stays in this feature.
- [x] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [x] Preserve both separate destinations, unread badges, links opened from notifications and existing permission rules.
- [x] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [x] Preserve read/unread state, notification counts, announcement visibility, templates/settings UI and real-time/reconnect behavior where present.
- [x] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [x] Preserve /notifications, /notifications/telegram and /announcements API usage as implemented; never send Telegram credentials from client.
- [x] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [x] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [x] Functional checks: Notification center, unread badge, open/deep links, announcements, preferences, real-time fallback/refresh where present, permissions.
- [x] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [x] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [x] Mark Task 16 complete **only after** verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 17 — System Administration & Audit

**Objective:** Consolidate privileged system-management screens while keeping generic app theming and public health behavior out of the admin domain.

**Target directory:** `client/src/features/system-admin-audit/`

**Navigation ownership (4):** `Admin Portal`, `Settings`, `Recycle Bin`, `Audit Log`

**Existing source areas to investigate (not confirmed file ownership):**
- `features/system-admin/`
- `components/PartnerBranchPrivacyShield.tsx (inspect)`
- `context/ThemeContext.tsx (app provider candidate)`

### Step 1 — Analyze existing implementation
- [x] Find the actual routes/pages, all rendered components, hooks, request clients, types, stores/contexts, selectors, data mappers, tests and permission checks that belong to this domain.
- [x] Map current screens and important interactions: Admin Portal, Settings, Recycle Bin, Audit Log.
- [x] Identify every caller outside the feature and document deep imports, shared components, and route aliases before moving anything.

### Step 2 — Design feature structure
- [x] Propose the minimal `features/system-admin-audit/` structure using only needed `pages/`, `components/`, `hooks/`, `api/`, `types/`, `schemas/`, `utils/`, `context/` and `tests/` folders.
- [x] Produce an old-path → new-path mapping, public exports plan, and a dependency-risk note. Do not change the existing URL hierarchy to match folder names. See `docs/frontend-task-17-report.md`.

### Step 3 — Move and align files
- [x] Group admin-portal/, settings/, recycle-bin/ and audit/ UI with module APIs, hooks, forms and permissions. Move ThemeContext to app/providers/ if it is global.
- [x] Update every affected import, export, alias, test, mock and router reference. Avoid duplicate components, services, and server-state caches.

### Step 4 — Preserve routing, sidebar and permissions
- [x] Preserve Admin Portal, Settings and Recycle Bin under System; Audit Log under Insights. Keep all existing route guards and permission checks.
- [x] Confirm this feature still renders through the same route paths, query strings, guards, breadcrumbs, menu IDs and navigation links. Preserve super-admin and non-super-admin behavior.

### Step 5 — Preserve UI and business behavior
- [x] Preserve administrative forms, audit read-only views, restore confirmations, system configuration validation and sensitive data visibility.
- [x] Maintain current text/translations, accessibility, keyboard interactions, mobile/responsive layout, skeleton/empty/error states and form handling.

### Step 6 — Preserve API, state and integrations
- [x] Preserve /settings, /settings/system, /audit-logs, /recycle-bin and existing health/public integrations where consumed; do not add unintended access.
- [x] Preserve authentication propagation, query keys, refetch/invalidation, caching, subscriptions and abort logic where present. Do not introduce any new Supabase direct calls.

### Step 7 — Validate this module
- [x] Run the repo-defined TypeScript, lint and build checks and relevant component tests / browser E2E tests that are available.
- [x] Functional checks: Admin-only permissions, Admin Portal, settings save, audit filtering, recycle-bin restore/delete, non-admin denial, public route behavior, navigation, and mobile rendering. See `docs/frontend-task-17-report.md`.
- [x] Compare before/after route registration and sidebar entries. Inspect console/network errors and check desktop/mobile interaction.

### Step 8 — Final migration report and stop
- [x] Document old/new tree; moved/edited files; renamed imports; public exports; unaffected dependencies; API/routes/permissions comparison; test commands and actual results; unresolved risks.
- [x] Mark Task 17 complete after verification and review. Stop here; do not start the next module automatically.

**Definition of done:** Existing screens, routes, permissions and API calls behave the same; the new module owns its feature code; no new unresolved imports or failing tests are introduced.

---

## Task 18 — Cross-module integration, navigation and cleanup

- [x] Reconfirm exact **6 groups / 44 destinations** against the pre-refactor sidebar matrix (labels, position, URLs, icons, permission keys and desktop/mobile navigation).
- [x] Check all 17 canonical modules have one clear owner; audit shared/domain boundaries and promote the common employee-name formatter. Empty legacy `features/system-admin/` has no source or references; other legacy roots are retained pending deeper consumer audit.
- [x] Verify super-admin navigation inventory and mobile duplicates; Task 17 E2E independently covers non-admin filtering and direct route denial.
- [x] Verify key end-to-end business transitions beyond route continuity (employee leave approval, document transfer, onboarding state changes, payroll approval mutation) through real local Express/PostgreSQL API and lifecycle E2E flows. Frontend-specific limitations remain listed in `docs/frontend-task-18-report.md`.
- [x] Audit that no new Tasks feature or Tasks sidebar destination was introduced. Treat any legacy backend `/tasks` endpoint as a separate server deprecation decision.
- [x] Run all available frontend typecheck/lint/build/unit/integration/browser E2E checks and document baseline vs new failures.
- [x] Verify API calls still use approved Express endpoints, with no new direct Supabase usage, and verify error/session/permission behavior.
- [x] Review module exports for cycles and inappropriate private imports, and confirm common components are genuinely reusable.
- [x] Sweep all 44 destinations at representative desktop (1440px) and mobile (390px) widths for route rendering, page overflow, and injected API failures. Exhaustive component-specific skeleton/empty states, intermediate breakpoints and lazy-loading timing remain listed in the report.
- [x] Remove obsolete legacy directories only after checking references, routes, tests, translation keys and build artifacts.
- [x] Update architecture README and before/after navigation and module ownership report. Commit intentionally left undone per prior instruction.

**Final acceptance:** All 44 destinations are accounted for exactly once in the ownership matrix; all six sidebar groups remain unchanged; working routes and API contracts are preserved; unverified tests are explicitly listed rather than called passes.

## Codex operating instruction (copy/paste)

```text
Read frontend-task.md and inspect the actual React frontend before making changes.
Complete Task 00 first. After its baseline has been reviewed, execute exactly ONE assigned module task.
For that module: inventory existing files/route IDs/permissions, propose file moves, refactor structure only,
update references, run available tests, compare navigation and API behavior, report evidence, and STOP.
Do not automatically start another module. Do not invent pages, rename routes, alter permissions,
change data contracts, reintroduce Tasks, or perform backend migrations.
```

**Note on verified scope:** This task plan uses the navigation audit and screenshots supplied in the conversation. The repository was not inspected directly; Codex must confirm actual source paths, scripts and files before implementation.


