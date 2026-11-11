# Frontend Task 14 — IT Assets & Tools

## Migration

Moved the 79-file IT management feature from `client/src/features/operations/it/` to `client/src/features/it-assets-tools/it/` and the 31-file Tools feature from `client/src/features/operations/tools/` to `client/src/features/it-assets-tools/tools/`. Added a narrow public index exporting both route pages and `STANDARD_ASSET_CATEGORIES`.

Updated lazy route imports in `client/src/router/config.tsx`; `/it-management`, `/assets`, and `/tools` paths and their existing `it-management` / `tools` permission keys are unchanged. Updated the employee add-form asset catalog to import the shared category constant through the new feature public interface. Employee asset booking/profile UI remains owned by `employees-hr`. IT ticket, security, and stationery UI stays with the IT assets feature because it is rendered by the existing IT management screen.

API clients and contracts were not changed. The feature still uses `/it/management-data`, `/it/assets`, `/it/tickets`, and `/tools` endpoints where already implemented.

## Verification

- Client TypeScript check — passed.
- Client lint — passed.
- Client production build — passed (existing PostCSS `from` warning remains).
- `npm run test:e2e:frontend -- --project=chromium --workers=1 tests/frontend/task14-it-assets-tools-migration.spec.ts` — passed. The route smoke test renders the category view, navigates to Asset Inventory, and renders Tools with mocked Express responses; it records no browser errors.
- Live local browser check — superadmin login API returned 200; `/assets` and `/tools` rendered; no HTTP failures or Supabase requests were observed.
- Stale path scan for `features/operations/it` and `features/operations/tools` — no matches in `client/src` or `tests`.

## Review status

The feature ownership migration and route smoke checks are complete. The asset creation/edit/delete, assignment/return, ticket mutations, detailed filters, and Tools access grant/revoke flows were not exercised; those business workflows were not modified by this structural migration.
