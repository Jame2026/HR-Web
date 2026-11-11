# Frontend Task 18 - Cross-module Integration, Navigation, and Cleanup

## Navigation baseline and final matrix

Compared the current navigation against the pre-Task 06 menu snapshot in commit `1827c704` and the architecture matrix. The six group names and order are preserved. The current state had lost the Device Identifications destination (leaving 43 items) and the mobile drawer added a seventh Admin group with a second Admin Portal link. Restored Device Identifications as a real Terminal tab and kept the mobile Recycle Bin entry inside System; mobile now has six groups and one link for each destination. Desktop retains the standalone Recycle Bin link within the System navigation region.

The matrix below expands nested menu entries and includes Recycle Bin. All destinations have a route, permission key and icon.

| Group | Destination | Route | Permission key | Icon | Owner module |
| --- | --- | --- | --- | --- | --- |
| Core | Self-Service | `/self-service` | `self-service` | `ri-user-settings-line` | Task 02 Self-Service |
| Core | Dashboard | `/dashboard` | `dashboard` | `ri-dashboard-line` | Task 15 Dashboard, Analytics & Reports |
| Core | Analytics | `/analytics` | `analytics` | `ri-bar-chart-2-line` | Task 15 Dashboard, Analytics & Reports |
| Core | Employees | `/employees` | `employees` | `ri-team-line` | Task 03 Employee Management & HR Relations |
| Core | Change Status | `/change-statuses` | `employees` | `ri-route-line` | Task 03 Employee Management & HR Relations |
| Core | Exits | `/exit` | `exit` | `ri-user-unfollow-line` | Task 03 Employee Management & HR Relations |
| Core | Warnings | `/warnings` | `disciplinary` | `ri-error-warning-line` | Task 03 Employee Management & HR Relations |
| Core | Complaints/Suggestions | `/complaints` | `complaints` | `ri-feedback-line` | Task 03 Employee Management & HR Relations |
| Workforce | Onboarding | `/onboarding` | `onboarding` | `ri-user-add-line` | Task 08 Recruitment, Onboarding & Offboarding |
| Workforce | Checklists | `/onboarding-checklist` | `onboarding-checklist` | `ri-task-line` | Task 08 Recruitment, Onboarding & Offboarding |
| Workforce | Hire | `/hire` | `hire` | `ri-briefcase-line` | Task 08 Recruitment, Onboarding & Offboarding |
| Workforce | Org Chart | `/org-chart` | `org-chart` | `ri-organization-chart` | Task 04 Organization Management |
| Workforce | Attendance Logs | `/attendance` | `attendance` | `ri-fingerprint-line` | Task 05 Attendance & Scheduling |
| Workforce | Monthly Attendance & Schedule | `/attendance?tab=attendance-schedule` | `shifts` | `ri-calendar-todo-line` | Task 05 Attendance & Scheduling |
| Workforce | Schedule Templates | `/attendance?tab=schedule-templates` | `shifts` | `ri-calendar-schedule-line` | Task 05 Attendance & Scheduling |
| Workforce | Shifts | `/attendance?tab=shifts` | `shifts` | `ri-time-line` | Task 05 Attendance & Scheduling |
| Workforce | Working Hours | `/attendance?tab=working-hours` | `shifts` | `ri-time-zone-line` | Task 05 Attendance & Scheduling |
| Workforce | Leaves | `/leave` | `leave` | `ri-calendar-event-line` | Task 07 Leave & Holidays |
| Workforce | Holidays | `/holidays` | `leave-calendar` | `ri-sun-line` | Task 07 Leave & Holidays |
| Workforce | Devices | `/terminal/devices` | `terminal-devices` | `ri-device-line` | Task 06 Biometric & Device Management |
| Workforce | Clock Locations | `/terminal/clock-locations` | `terminal-clock-locations` | `ri-map-pin-2-line` | Task 06 Biometric & Device Management |
| Workforce | Employee On Devices | `/terminal/employee-on-devices` | `terminal-employee-on-devices` | `ri-user-shared-line` | Task 06 Biometric & Device Management |
| Workforce | Device Identifications | `/terminal/device-identifications` | `terminal-device-identifications` | `ri-smartphone-line` | Task 06 Biometric & Device Management |
| Workforce | Device Migration | `/terminal/device-migration` | `terminal-device-migration` | `ri-arrow-left-right-line` | Task 06 Biometric & Device Management |
| Workforce | Training | `/training` | `training` | `ri-graduation-cap-line` | Task 12 Training, Performance & Meeting Rooms |
| Workforce | Meeting Rooms | `/meeting-rooms` | `meeting-rooms` | `ri-door-open-line` | Task 12 Training, Performance & Meeting Rooms |
| Workforce | Performance | `/performance` | `performance` | `ri-star-line` | Task 12 Training, Performance & Meeting Rooms |
| Operations | Payroll | `/payroll-module` | `payroll` | `ri-money-dollar-circle-line` | Task 09 Payroll, Finance & Benefits |
| Operations | Pay Approval | `/payroll-approval` | `payroll-approval` | `ri-file-check-line` | Task 09 Payroll, Finance & Benefits |
| Operations | Finance | `/finance` | `finance` | `ri-bank-line` | Task 09 Payroll, Finance & Benefits |
| Operations | Assets | `/it-management` | `it-management` | `ri-computer-line` | Task 14 IT Assets & Tools |
| Operations | Benefits | `/benefits` | `benefits` | `ri-heart-pulse-line` | Task 09 Payroll, Finance & Benefits |
| Operations | Tools | `/tools` | `tools` | `ri-tools-line` | Task 14 IT Assets & Tools |
| Operations | Announcements | `/announcements` | `announcements` | `ri-megaphone-line` | Task 16 Notifications & Announcements |
| Operations | Documents | `/documents` | `documents` | `ri-folder-line` | Task 13 Documents & Storage |
| Mission Management & CRM | Missions | `/missions` | `missions` | `ri-plane-line` | Task 10 Missions Management |
| Mission Management & CRM | Working Outside | `/working-outside` | `working-outside` | `ri-map-pin-user-line` | Task 11 Working Outside |
| Insights | Reports | `/reports` | `reports` | `ri-file-chart-line` | Task 15 Dashboard, Analytics & Reports |
| Insights | Audit Log | `/audit-log` | `audit-log` | `ri-shield-check-line` | Task 17 System Administration & Audit |
| System | Notifications | `/notifications` | `notifications` | `ri-notification-3-line` | Task 16 Notifications & Announcements |
| System | Admin Portal | `/admin?tab=users` | `admin` | `ri-user-settings-line` | Task 17 System Administration & Audit |
| System | Organization | `/branches` | `branches` | `ri-building-line` | Task 04 Organization Management |
| System | Settings | `/settings` | `settings` | `ri-settings-3-line` | Task 17 System Administration & Audit |
| System | Recycle Bin | `/recycle-bin` | `admin` | `ri-delete-bin-6-line` | Task 17 System Administration & Audit |

## Module ownership and boundaries

All 17 canonical feature roots from the architecture ownership index exist. Domain UI stays in those feature roots; shared app shell, routing, global branch/theme providers and generic shared UI remain under app/components/shared. Promoted the widely used Khmer employee-name formatter into `client/src/shared/lib/employeeName.ts`; its old feature path remains a compatibility re-export for local employee-module callers. Updated 79 files that imported the formatter through the employee feature path.

A static import scan found zero cross-feature imports of private feature subpaths after promoting consumed interfaces through feature public indexes. The Khmer employee-name formatter now lives in shared and remains re-exported for compatibility. A coarse feature-level graph scan still reports two strongly connected components; this does not prove module-level runtime cycles, and no file-level cycle tool is configured. Typecheck, build and browser suite passed after the migration; a file-level cycle tool is not configured in this repo.

The old `features/system-admin/` path contains no source files and has no references in `client/src` or `tests`; the empty directory tree is excluded from version control.

## Integration, API, and permissions verification

- The expanded configured frontend E2E suite passed **37/37**. The database-backed announcement browser test passed **1/1**, verifying create, fresh Express/PostgreSQL read, reload, delete, and zero Supabase REST/RPC calls. The real-API mission browser suite passed **4/4** across desktop and mobile, covering create, comment persistence, CSV export, void/delete, and attachment upload/download/removal. Test teardown removed temporary records and sessions.
- Task 18 focused navigation suite passed **8 tests**. The expanded route sweep passed all **44 destinations** at desktop (1440px) and mobile (390px), with no route errors, unresolved loading screens, horizontal overflow or uncaught browser errors. A second sweep injected HTTP 500 responses at all 44 destinations on both viewports and passed after adding safe error handling to the dashboard, Self-Service summary, attendance filter lookups, schedule lookups and Working Hours settings. A live local super-admin smoke review also opened Leave, Schedule Templates, Hiring, Onboarding, Documents, Payroll Approval, Missions and Working Outside at 390px. The attendance schedule matrix loaded without failed API calls, JavaScript errors or overflow.
- Local business-flow/API coverage passed: the server API E2E suite passed **71/71**; separate local Express/PostgreSQL checks passed employee leave submission through approval, payroll run approval mutations, and the lifecycle browser suite through offer approvals, contract signature, candidate hire with **18 documents transferred**, onboarding checklist completion (**17 tasks**), and offboarding completion. Fixtures and sessions were cleaned up. These checks verify real API/database behavior; they do not substitute for a browser-driven UI run for every workflow.
- Task 17's focused suite passed 6/6 (admin permissions, settings save, audit filters, recycle-bin actions, public health and mobile rendering).
- Search of `client/src` found no direct Supabase references. Existing settings SMTP test mail is sent through the documented Express `/api/settings/smtp/test` route. No Tasks destination/route was added.

## Remaining integration limits

Live local verification found the Leave screen sending `branchId=` when no branch was selected; Express rejected that empty UUID with HTTP 400. The client now omits the optional branch filter when it is empty. Real API-level checks verify leave submission/approval, payroll approval mutation, hire/document transfer, onboarding and offboarding state changes. The all-route sweeps cover representative desktop/mobile widths and injected API failures. Remaining unverified scope: browser-driven UI completion for each business flow; branch-admin permission matrices; every component-specific skeleton/empty/error variant; intermediate viewport widths; and lazy-loading timing. The report does not claim those exhaustive checks passed.

Final validation passed: full frontend E2E **37/37**, combined client/server TypeScript checks, client lint, client production bundle, and direct server TypeScript build. The combined `npm run build` command reached and completed the client bundle, but Prisma generation failed with Windows `EPERM` renaming `query_engine-windows.dll.node`; the local server process may be holding the engine file. No server process was stopped. The client build emits the existing PostCSS `from` warning and chunk-size warnings. Task 18 did not create a Git commit.
