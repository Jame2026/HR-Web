# UX/UI Improvement Plan — HRM System Frontend

## Context

You asked to improve UX/UI across the app. Exploration shows the frontend (React 19 + Vite + Tailwind 3.4 + shadcn-style tokens, i18next en/km, Redux, Router v7) already has a **high-quality but badly under-adopted design foundation**. Per your answers: scope = **foundation + key pages**, users = **all roles**, pain points = **visual consistency, states, navigation, mobile**, target = **your frontend-ui-standards** (semantic tokens, restrained styling, Emil-style motion, accessibility).

Evidence of the adoption gap (1,413 feature TSX files, 181k lines):
- **1,573 hard-coded hex colors** + 138 inline style blocks in features (worst: `DecisionHiringRequestModal` 31, `ClockLocationsTab` 30, `DevicesTab` 28, `PayrollChartsSection` 22, `HolidaysView` 19) → inconsistent visuals, dark-mode breakage (e.g. `ErrorBoundary.tsx` uses `bg-white` → white flash in dark mode)
- **126 files use raw `<table>`; shared `DataTable` (which already has skeleton rows, empty state, pagination, aria-busy) is used by exactly 1**
- **`PageHeader` (breadcrumbs/title/actions) is used by 0 files; 95 files hand-roll `<h1>` headers**
- Skeleton loading in only **40 files**; only Leave has a route-level loading skeleton
- **No ErrorBoundary wraps the app** (`App.tsx` mounts Toast + ConfirmationHost but not ErrorBoundary; it exists but is only used in `RequirePermission`) → any render crash blanks the whole app
- `StatusBadge` used by 9 files, `FilterToolbar` by 10 → statuses/filters are ad-hoc everywhere else

What's already good and must **not** be rebuilt: token pairs (light/dark HSL), Button variants, Toast (typed, adopted by 99 files), promise-based confirmation system with tone inference, ThemeContext (system pref + localStorage), Sidebar/TopBar/BottomNav with permission filtering and gesture support, i18n with `check:i18n` parity enforcement, global 36px form-control baseline, `prefers-reduced-motion` handling.

## Ground rules (from your frontend-ui-standards + redesign skill)

- Semantic tokens only (`bg-card`, `text-muted-foreground`) — no raw hex or `bg-blue-500` in changed code; keep dark mode working everywhere.
- Motion: transform/opacity only; 100–150ms hovers, 200–300ms dialogs; ease-out curves; respect `prefers-reduced-motion`.
- Accessibility: visible focus rings, 44px touch targets on mobile, WCAG AA contrast, `aria-current` on nav, labeled icon-only buttons.
- **No new dependencies** (keep custom Toast, remixicon, Poppins/Khmer fonts — localization decisions).
- `gap-*`/`size-*` idiom, full `Card` composition.
- Every new user-facing string goes into **both** `src/i18n/local/en` and `src/i18n/local/km` (`check:i18n` enforces parity).
- Don't regress Leave (recently reworked) — it's the reference module; propagate its patterns outward.

## Phase 1 — Baseline & safety net

1. Record current state: run `pnpm lint`, `pnpm type-check`, `pnpm check:i18n`, `pnpm test` in `frontend/` — fix nothing yet, just capture what passes.
2. Run dev server; screenshot dashboard, leave, attendance, employees, assets in **light + dark + mobile viewport** as before-references.
3. Mount the existing `ErrorBoundary` at the top level in `src/App.tsx` (around `AppRoutes`) and tokenize its fallback (`bg-white` → `bg-card`, rose tones → `destructive`) in `src/components/ErrorBoundary.tsx`.

## Phase 2 — Foundation repairs (high leverage, low risk)

Files: `src/index.css`, `tailwind.config.ts`, `src/shared/components/ui/{DataTable,PageHeader,StatusBadge}.tsx`

1. **Add missing semantic tokens** `success`, `warning`, `info` (+ `-foreground`) to `:root` and `.dark` in `src/index.css`, register in `tailwind.config.ts`. Needed by StatusBadge expansion and the drift sweep; replaces ad-hoc `amber-600`/`sky-600` in `ConfirmationHost.tsx` tone classes.
2. **DataTable**: keep its skeleton/empty/pagination core; add optional `stickyHeader`, row-click handler (`onRowClick` + keyboard-accessible rows), and a `mobileCard` render slot so pages can render cards on small screens instead of a squished table. Behavior-preserving for existing API.
3. **PageHeader**: swap `<a href>` breadcrumbs for react-router `Link`; adopt as the canonical header.
4. **StatusBadge**: extend with a standard status→tone map covering leave statuses (pending/approved/rejected/cancelled), attendance, asset statuses (active/assigned/retired/maintenance) — colors from the new semantic tokens.
5. Update `ConfirmationHost.tsx` tone classes to the new tokens.

## Phase 3 — Key pages (foundation adoption on the 6 highest-traffic surfaces)

Pattern applied identically to each page (this is the repeatable playbook):
- Route-level loading skeleton matching the page layout (`src/router/config.tsx` already supports a third element — Leave uses it; wire it for the others)
- `PageHeader` replaces ad-hoc `<h1>` header blocks
- `DataTable` replaces raw `<table>` (with mobile card slot where lists are row-heavy)
- `StatusBadge` for all status chips
- Empty/error states: reuse the existing `DataTable` empty pattern; API failures surface via existing toast + inline retry where a whole panel fails
- Check in dark mode + mobile viewport

Pages, in order (paths under `src/features/`):
1. **Dashboard** `dashboard-analytics-reports/dashboard/` — already well decomposed; adopt tokens/StatusBadge, composed empty states for sections.
2. **Employees directory** `employees-hr/employees/` — table→DataTable migration, PageHeader, filter toolbar consistency.
3. **Attendance** `attendance-scheduling/` — table migration, status badges, loading skeleton.
4. **Self-service (mobile employee home)** `self-service/` — touch-target audit (44px), safe-area behavior already present; leave/attendance/payslip tabs consistent.
5. **Assets** `it-assets-tools/it/` — `AssetAssignmentsTabContent.tsx` (810 lines) table+filter migration, PageHeader; this module has the worst hex drift outside biometric terminal.
6. **Leave** — polish only (it's the flagship): align it to the new `success`/`warning`/`info` tokens where it hard-codes tones; no structural change.

## Phase 4 — Navigation & findability audit (no rebuild)

Files: `src/components/layout/topbar/constants.tsx` (DRAWER_GROUPS), `Sidebar.tsx`, `BottomNav.tsx`
- Review group ordering/labels/duplicates in DRAWER_GROUPS against the 16 feature modules; fix any mislabeled/duplicated entries and inconsistent casing.
- Verify keyboard traversal and focus visibility across sidebar ↔ topbar ↔ drawer; icon-only items get tooltips + accessible names (most already do).
- Leave structure intact — it's permission-filtered and gesture-supported already.

## Phase 5 — Bounded drift sweep

Not all 1,573 hex values — mechanical churn with review risk. Instead:
- The 5 worst-offender files listed in Context (~130 hex values), replacing with semantic equivalents.
- Any `bg-white`/`bg-black`/`bg-gray-*` in shared components (`src/components/`, `src/shared/`) — these are dark-mode bugs like the ErrorBoundary one.

## Verification

1. `pnpm lint && pnpm type-check && pnpm check:i18n && pnpm test` in `frontend/` — all must pass (i18n parity critical: every new string in en **and** km).
2. Dev server manual pass: each Phase 3 page exercised in light, dark, and 375px mobile viewport — loading skeleton → content → empty state (filter to nonsense) → error path (backend stopped) → dark mode.
3. Regression check: leave request flow end-to-end (create, approve, reject) since Leave is the reference; confirmation dialogs still tone-correct; toasts still fire.
4. Commit per phase (fix/feat commits on `development`), so any regression is bisectable.

## Explicitly out of scope

No framework/UI-library migration, no font swap, no Sonner/lucide swap, no rewrite of Leave or the >1,000-line settings views (that's a refactor, not UX), no blanket sweep of all remaining hex values, no new dependencies.