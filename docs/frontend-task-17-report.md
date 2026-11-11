# Frontend Task 17 - System Administration and Audit

## Migration

Moved Admin Portal, Settings, Recycle Bin, and Audit Log implementation into `client/src/features/system-admin-audit/`. Moved the globally used ThemeContext to `client/src/app/providers/ThemeContext.tsx`. Updated route loaders and cross-feature callers to use the new feature entry point. Existing URL paths, query strings, route guards, permission keys, API endpoints, and request behavior remain in place.

The feature entry point exposes page loaders and the functions/constants needed by employee account actions, branch branding, and notification settings. No new Supabase calls were added.

## Verification

- Client TypeScript check: passed.
- Client lint: passed.
- Client production build: passed; existing Vite PostCSS `from` warning remains.
- `npx playwright test tests/frontend/task17-system-admin-audit-migration.spec.ts --project=chromium`: passed (2 tests). Covers all four destinations and non-admin denial of Admin Portal access with mocked API responses.
- Live local superadmin browser check: all four pages rendered using the local API; no page/HTTP failures or Supabase requests observed.
- Stale import scan for old system-admin paths and old ThemeContext path: no matches in `client/src` or `tests`.

## Remaining workflow coverage

Settings edits and save validation, audit filtering, recycle-bin restore/permanent-delete confirmations, public health behavior, mobile interactions, and non-superadmin access across each destination were not exhaustively exercised. The migration primarily relocates code and keeps these existing workflows/API contracts intact; those flows still need focused end-to-end checks before treating this as a full business-workflow regression pass.
