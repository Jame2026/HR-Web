# Task 10 — Missions Management

Status: Task 10 implementation and verification complete within the Missions scope. Final follow-up changes remain uncommitted and ready for review.

## Ownership and file moves

Missions owns its list, creation page, detail page, settings, modal, submission, notifications, types and helpers under `client/src/features/missions/`.

```text
features/missions/
  pages/                       # MissionsPage, CreateMissionPage, ViewMissionDetailPage
  components/                  # List, filters, detail and creation UI
    modals/CreateMissionModal.tsx
    create-mission/             # Includes schedule-cell mission fields/team table
  hooks/
  services/                    # Requests, submission and invitation notifications
  settings/
  types/                       # Employee and persisted record contracts
  utils/
  index.ts                     # Public types and small formatting/employee helpers
  api.ts                       # Mission type lookup and record parser
  ui.ts                        # Existing header, filters and loading skeleton
  schedule.ts                  # Mission modal and team table for schedule consumers
```

The [complete file map](frontend-task-10-file-map.csv) records all 71 moves. Most files moved from `features/operations/missions/` to `features/missions/`, with these ownership adjustments:

| Source | Destination |
|---|---|
| `operations/missions/page.tsx` | `missions/pages/MissionsPage.tsx` |
| Mission create/detail pages | `missions/pages/` |
| `operations/missions/shared/types.ts` | `missions/types/record.ts` |
| Mission notification service | `missions/services/missionNotificationService.ts` |
| Mission submission helper in monthly scheduling | `missions/services/submitMission.ts` |
| Mission modal, info fields and team table in monthly scheduling | `missions/components/modals/` and `missions/components/create-mission/` |
| Working Outside creation page, hook, form fields and table under the old mission folder | Existing `operations/working-outside/` owner |
| Outside-only check-in/media/location/attendance helpers under the old mission `shared/` folder | `operations/working-outside/shared/` |

Working Outside remains a separate destination and retains its existing owner directory for its later Task 11 migration. These moves remove outside-only files from the mission owner; they do not migrate the full Working Outside module to its final root.

The initial structural audit compared each moved file against the starting commit `ab9896a8`, excluding import declarations, blank lines and indentation: 70 of 71 implementations were identical. Following live verification, **69 of 71 files retain identical business text**, with two reviewed exceptions: the mission request service's three unused Outside Work request functions were removed after checking all frontend consumers, and mission detail attachment persistence was corrected as described below. The existing `outsideWorkService.ts` owns the live list/check-in/check-out functions and remains in use.

## Consumer and dependency updates

- Scheduling uses the public `missions/schedule` entry point for the mission modal. Mission submission and notification implementations now belong to Missions.
- `attendance-scheduling/mission-support.ts` exposes only the existing employee card, attachment control, name formatter and related types used by mission forms. This keeps the mission modal independent of scheduling's main page exports.
- Working Outside uses public mission record types, formatting helpers, type lookup/parser and common header/filter/skeleton UI. Its own creation page, table and check-in modal stay with its owner.
- Geofence attendance and Self-Service import the outside attendance synchronization helper through `operations/working-outside/attendance.ts`.
- The mission invitation service uses the new narrow `recruitment-onboarding/recipients.ts` entry point for the existing recipient resolver. It does not initialize recruitment pages through the main feature export file.
- Router lazy imports were updated to the new page paths. The old mission directory has no remaining imports. Scans also found no remaining references to the moved monthly-schedule paths.

Legacy `Task` record type names are retained for compatibility with the existing persisted mission/outside record shape. No Tasks screens, task boards, task navigation or new `/tasks` calls were introduced.

## Routes and integrations preserved

| Existing route | Existing permission |
|---|---|
| `/missions` | `missions` |
| `/missions/create` and its existing query modes | `missions` |
| `/missions/view/:id` and `/missions/:id` | `missions` |
| `/missions/settings` | `missions` or `settings`, plus the existing page-level admin check |
| `/working-outside`, `/working-outside/create`, `/working-outside/request` | `working-outside` |

Only the router's import paths changed. Its route declarations, guards, query handling and lazy boundaries remain unchanged. Sidebar, topbar and bottom navigation files are unchanged. Backend endpoints, schema and permission policies are unchanged. Follow-up storage verification corrected environment-name compatibility in `server/config/env.ts`.

Existing `/missions`, `/missions/:id`, comments, types, creation-context and scheduled-task payloads remain intact, as do storage and notification behavior. Working Outside keeps its own API transport. No direct Supabase imports were introduced in Missions. The source move audit confirms existing form validation, filtering, loading/error handling and labels remain intact.

The current implementation exposes request submission, existing status display, void/delete controls and settings; this refactor does not add an approval workflow that was absent from those screens.

## Verification

| Check | Result |
|---|---|
| `npm run type --prefix client` | Passed |
| `npm --prefix server run type-check` | Passed |
| `npm run lint --prefix client` | Passed |
| `npm run build:client` | Passed; existing PostCSS `from` and large chunk warnings remain |
| `npm run test:e2e:frontend -- --project=chromium --workers=1 tests/frontend/missions.spec.ts` | Passed: 6 tests at desktop and mobile widths |
| `npm --prefix server run test:http -- --testMatch "**/storage*.test.mjs"` | Passed: 7 configuration and storage-adapter tests |
| `npx playwright test --config playwright.missions-db.config.ts` | Passed: 4 live browser tests covering mission lifecycle and attachments on desktop and mobile |
| `npx playwright test --config playwright.missions-db.config.ts -g "attachment upload"` | Passed: 2 targeted live rechecks after the mobile layout correction, including viewport bounds for Download/Remove controls |
| Business-text comparison and old-path reference audit | 69 identical implementations; reviewed duplicate-request removal and durable attachment fix |
| `git diff --check` | Passed after normalizing changed import lines |

The focused Chromium tests cover:

- Mission list data, search filtering and absence of a Tasks navigation link.
- Both detail URL aliases, settings and the legacy `?modal=self` request modal.
- Mission request submission through `/missions/scheduled-task` with the existing employee IDs, title, outside-work flag and mode.
- Rendering of Working Outside list/create/request routes after ownership separation.
- Denial of mission list, create, detail and settings routes to a role without mission permission, with no mission API reads from the denied pages.
- Console and uncaught browser errors across those flows.

An initial test expected the list to show the mission title; the existing list displays its description. The assertion was aligned with the preserved UI. Typecheck caught one legacy outside form importing the team table through the former scheduling export; that import now uses the public mission schedule entry point.

The six focused tests mock API responses. The separate live browser suite uses Express, PostgreSQL and actual configured object storage, with notification delivery suppressed. The unrelated generic `/profile` browser test issue recorded in earlier module reports was not rerun.

## Live verification and corrections

`playwright.missions-db.config.ts` runs separate desktop and mobile projects against the real frontend and API. A dedicated setup script creates a uniquely named temporary employee and a temporary administrator session. Teardown removes only that employee's test missions, comment records, audits, employee and session. Attachment tests delete their temporary storage objects through the real storage API.

The live cases exercise browser assignment/submission, fresh API reads, comments persisting across page reload, CSV download contents, voiding and deletion. Separate attachment cases upload a PDF, reload the detail page, download and verify its contents, remove the attachment reference, and delete the storage object.

Two runtime defects were found and corrected:

1. The detail attachment control persisted `blob:` URLs, which cease to be usable after the document closes. It now uses the existing `uploadFileToS3` helper, persists the returned durable URL and name, and attempts to remove a new upload if saving its mission reference fails. Any previously saved `blob:` links require the original file to be uploaded again; their file contents cannot be recovered from the URL alone.
2. The storage API returned HTTP 501 because deployed environment files and `server/.env.example` use `AWS_S3_BUCKET`, `AWS_S3_REGION`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, while the adapter only read `S3_*` names. Configuration now accepts those existing AWS aliases. Explicit `S3_*` settings retain precedence. Standard AWS storage derives its public URL when no explicit URL/endpoint is configured. Custom endpoints retain their existing explicit configuration. No credentials or bucket policies were changed.

Regression tests cover legacy AWS configuration, explicit S3/custom-endpoint precedence, disabled storage without credentials, and existing upload/download/delete adapter behavior. The actual upload/download/remove cases passed in both browser viewports after this correction.

Screenshot review also found clipped attachment actions on mobile. The attachment label/control grid now stacks below the small-screen breakpoint and constrains the file row so Download and Remove stay within the viewport. Both live attachment tests were rerun with explicit control-bound checks and passed. The final client production build also passed. Desktop and mobile screenshots were visually inspected.

Early live test attempts required locator corrections for decorative icon prefixes in action/back buttons. A rapid sequence of reloads also reached the existing API rate limit and redirected one test browser to login. The harness now respects that rate-limit window before starting each case and preserves refreshed session tokens across navigation; application security settings were not weakened.

Notification delivery is intentionally suppressed so verification does not message staff or Telegram groups. GPS/photo check-in belongs to the separate Working Outside destination and remains part of its Task 11 verification scope.

## Delivery

No commit was created by the assistant for Task 10. During verification, workspace HEAD advanced externally to `479cf3c4`, which already includes the structural moves, live-test setup and storage configuration compatibility correction. The final attachment layout, viewport assertions, checklist and report updates remain uncommitted and unstaged. The existing recruitment edits present at the start were preserved. All four live cases passed, followed by two passing attachment layout rechecks. Temporary employee, missions, comments, session and uploaded files were cleaned up. Task 10 is complete within its Missions scope; the full Task 11 root-directory migration has not been performed by this task.
