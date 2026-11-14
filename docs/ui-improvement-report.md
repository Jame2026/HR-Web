# HRMS Frontend UI Improvement Report

**Date:** 2026-11-14
**Scope:** `frontend/src` (~180k lines, 15 feature domains, React 19 + Vite + Tailwind 3.4 + Redux Toolkit, dark mode via class strategy)

---

## Executive Summary

The frontend has a good architectural foundation: a feature-based directory layout, a nascent shared design system in `shared/components/ui` (DataTable, PageHeader, StatusBadge, ConfirmDialog), proper table semantics, loading/empty states, skeleton screens, and a mobile bottom navigation. The main problems are **consistency drift** (many one-off reimplementations of the same component), **no color design tokens** (thousands of hardcoded hex values patched by global dark-mode CSS), and **unused i18n** despite the product serving a Khmer-speaking market.

Priorities (impact × effort):

| # | Initiative | Impact | Effort | Priority |
|---|-----------|--------|--------|----------|
| 1 | Consolidate duplicated picker/table/pagination components | High | Medium | P0 |
| 2 | Introduce d<br/>esign tokens; fix dark-mode architecture | High | Medium | P0 |
| 3 | Wire up Khmer i18n (react-i18next already installed) | High (user-facing) | High | P1 |
| 4 | Accessibility pass on modals, dropdowns, icon buttons | Medium | Medium | P1 |
| 5 | Split mega-components (>800 lines) | Medium (enabler) | Medium | P2 |
| 6 | Small cleanups (dead dep, dead class, tablet breakpoint) | Low | Low | P2 |

---

## Strengths (keep doing)

- `shared/components/ui/` primitives with consistent API and dark-mode variants.
- `DataTable` handles loading, empty, and pagination states correctly.
- Responsive strategy is explicit and centralized in `index.css` media queries (desktop sidebar vs. mobile bottom nav at the 480px boundary).
- Semantic table markup (`<thead>`, `scope="col"`), `focus-visible` rings in 195 files.
- `PageLoadingSkeleton`, `ErrorBoundary`, `Toast` exist as shared concerns.
- Animated tab transitions and a polished auth flow show attention to UX detail.

---

## 1. Component Proliferation (P0)

### Problem
The same UI concept is re-implemented per feature instead of being shared, so look, feel, and behavior drift:

| Concept | Implementations found |
|---------|----------------------|
| Searchable select / combobox | `components/SearchableSelect.tsx`, `recruitment/.../ModernSearchSelect.tsx`, `PositionSearchSelect.tsx`, `LeaveApproverSearchSelect.tsx`, `EmployeeAutofillSelect.tsx` + inline dropdowns |
| Data table | `shared/components/ui/DataTable.tsx` **and** `dashboard-analytics-reports/reports/components/DataTable.tsx` |
| Pagination | `system-admin-audit/audit/components/Pagination.tsx` and `employees-hr/employees/components/Pagination.tsx` |

Each variant has its own keyboard handling, empty state, and dark-mode styling — users notice this as "some screens feel different" even when they can't name why.

### Recommendation
1. Build **one** shared `Combobox` (search input + option list, keyboard navigation: ↑/↓, Enter, Esc; `aria-activedescendant`; loading/empty states) in `shared/components/ui`. Migrate the five+ variants feature by feature.
2. Delete `reports/components/DataTable.tsx` and both feature-local `Pagination.tsx` files; route everything through `shared/components/ui`.
3. Add a lint convention (documented in the frontend README or an `AGENTS.md`) that new pickers/tables/pagination must come from `shared/components/ui`.

### Acceptance criteria
- `grep -r "DataTable" frontend/src --include=*.tsx | grep -v shared/components/ui` returns only re-exports.
- Keyboard-only navigation works through every picker (Tab in, arrows + Enter select, Esc close, focus returned to trigger).

---

## 2. Design Tokens & Dark Mode (P0)

### Problem
- `tailwind.config.ts` defines **no color palette** — components hardcode `indigo-600`, `gray-800`, etc.
- **7,531 raw hex values** across **1,211 files** (`grep -c '#[0-9a-fA-F]{6}'`).
- Dark mode is patched by five global CSS files (`styles/dark-*.css`, ~170 more hex overrides) using selectors like `html.dark input { background-color: #111827; ... }` in `base.css`. These global overrides fight Tailwind's `dark:` classes, which is why some controls look wrong in dark mode and every new component needs manual dark patching.

### Recommendation
1. Extend `tailwind.config.ts` with a semantic palette, e.g. `primary` (50–900 scale), `surface`, `content`, and status colors, mapping to the indigo/gray values already in use.
2. Replace the global `html.dark input/select/textarea` overrides in `base.css` with per-component `dark:` classes (or CSS variables consumed by Tailwind).
3. Migrate the ~170 hardcoded dark-hex overrides in `dark-*.css` into the token system incrementally — file-by-file, not a big-bang rewrite.
4. Ban raw hex in new code (an eslint rule or code-review checklist).

### Acceptance criteria
- No `html.dark input`-style global element overrides remain in `base.css`.
- A new page can be built using only `primary-*`/`surface`/`content` tokens with correct dark mode and zero custom CSS.

---

## 3. Khmer i18n (P1)

### Problem
`i18next`, `react-i18next`, and `i18next-browser-languagedetector` are initialized in `frontend/src/i18n/index.ts` and imported by `App.tsx` — but there are **zero** `useTranslation()` calls in the codebase. Every label is hardcoded English. The product already depends on `khmer-chhankitek-calendar`, so the audience is Cambodian; employee-facing screens in English-only are the biggest user-facing gap.

### Recommendation
1. Decide scope: employee-facing surfaces first (self-service, attendance check-in/out, leave requests, payslips), admin screens can follow.
2. Set up `km` and `en` resource bundles, default to Khmer with a user-level language switcher.
3. Extract strings progressively per feature; use a consistent key naming convention (`feature.element.label`).
4. If Khmer UI is out of scope, remove the i18n dependencies instead of carrying dead weight.

### Acceptance criteria
- Self-service screens render fully in Khmer when the language is switched; no hardcoded English strings remain on those routes.

---

## 4. Accessibility (P1)

### Problem
Foundations are decent (table semantics, focus rings in many places), but with hundreds of icon-only buttons, custom dropdowns, and modals built per feature, coverage is inconsistent.

### Recommendation
- Audit icon-only buttons for `aria-label` (lucide/remixicon icons carry no accessible name).
- Modals: focus trap on open, `aria-modal`, `Esc` to close, focus restored to the trigger on close.
- Custom dropdowns/comboboxes: follow the WAI-ARIA combobox pattern (this comes free with initiative #1 if the shared Combobox is built to spec).
- Verify color contrast of status badges and muted text against WCAG AA (4.5:1).

---

## 5. Mega-Components (P2, enabler)

Files over ~800 lines are hard to change without visual regressions and typically accumulate local styling that drifts from the system:

| File | Lines |
|------|-------|
| `features/leave-holidays/leave/components/settings/LeaveSettingsView.tsx` | 1,238 |
| `features/recruitment-onboarding/recruitment/CandidateDetail.tsx` | 1,090 |
| `features/biometric-devices/terminal/components/EmployeeOnDevicesTab.tsx` | 862 |
| `features/leave-holidays/leave/components/settings/LeaveEntitlementRulesTabContent.tsx` | 774 |
| `features/recruitment-onboarding/recruitment/components/modals/JobDescriptionFormFields.tsx` | 752 |

### Recommendation
Split into container + presentational components (one per tab/section) using the existing patterns — pure refactor, no visual change. Do this lazily: split a file when you next touch it for features #1–#3.

---

## 6. Small Cleanups (P2)

1. **Remove `lucide-react`** from `frontend/package.json` — zero imports in `src` (icons are remixicon classes).
2. **`PageHeader.tsx:35`** uses `text-primary-600`, but no `primary` palette exists in the Tailwind config — the class is never generated, so breadcrumb hover styling silently does nothing. This is fixed automatically by initiative #2; until then use `text-indigo-600`.
3. **Tablet breakpoint:** mobile/desktop split is at 480px, so 480–768px devices (tablets) render the full desktop sidebar + desktop nav — verify usability on a real tablet and consider a `md:` tier with a collapsed drawer.
4. The `.sonarlint` directory suggests SonarQube runs in CI — add bundle-size and dependency-duplication checks there if not already present.

---

## Suggested execution order

1. **#6.1–6.2** (one-line fixes, immediate)
2. **#1** shared Combobox + delete duplicate DataTable/Pagination (visible consistency win)
3. **#2** design tokens, starting with `base.css` dark overrides (unblocks everything after)
4. **#3** Khmer i18n for self-service surfaces
5. **#4, #5** as ongoing hygiene while touching features
