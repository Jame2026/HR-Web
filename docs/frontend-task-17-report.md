# Frontend Task 17 - System Administration and Audit

## Migration and path mapping

| Previous location | New location |
| --- | --- |
| `features/system-admin/admin/` | `features/system-admin-audit/admin/` |
| `features/system-admin/settings/` | `features/system-admin-audit/settings/` |
| `features/system-admin/recycle-bin/` | `features/system-admin-audit/recycle-bin/` |
| `features/system-admin/audit/` | `features/system-admin-audit/audit/` |
| `context/ThemeContext.tsx` | `app/providers/ThemeContext.tsx` |

Updated the route loaders and external feature callers. The feature entry point exposes page loaders and the functions/constants required by employee account actions, branch branding, and notification settings. The implementation remains split into its four domain screens under the new feature owner; global theme state stays in app providers.

## Preserved contracts

- Kept `/admin?tab=users`, `/settings`, `/recycle-bin`, and `/audit-log`, existing sidebar placement, route guards, and permission checks.
- Kept the existing `/settings`, `/settings/system`, `/audit-logs`, and `/recycle-bin` API calls and their authentication flow.
- The `/health` endpoint remains public. No new direct Supabase requests were added.
- Dependency risk is limited to consumers importing through the new feature entry point and the global theme provider relocation. The stale import scan found no references to the old paths.

## Verification

- Client TypeScript check: passed.
- Client lint: passed.
- Client production build: passed; existing PostCSS `from` warning remains.
- `npx playwright test tests/frontend/task17-system-admin-audit-migration.spec.ts --project=chromium --workers=1`: passed (6 tests). Covers all four pages, superadmin route access, non-admin denial for Admin Portal/Audit Log/Settings, notification preference save payload, audit search and clear, recycle-bin restore and delete confirmation/API calls using isolated fixtures, public health probe, mobile page rendering, and browser error checks.
- Live local superadmin browser check: all four pages rendered using the local API; no page/HTTP failures or Supabase requests observed.
- Direct local `GET /health`: HTTP 200 with healthy status.
- `git diff --check`: no whitespace errors (Git reports expected Windows line-ending conversion notices).
- Old feature path and old ThemeContext import scan: no matches in `client/src` or `tests`.

Settings notification controls use boolean/select values rather than a free-form validation form. The test verifies a changed value is sent and saved. SMTP server side validation/error cases and non-superadmin branch-admin variants were not separately exercised; existing workflows were not changed by this relocation.
