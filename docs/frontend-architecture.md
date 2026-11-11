# Frontend Architecture

The React client is organized into three layers:

- `client/src/app/` assembles routing, global providers, and application layout.
- `client/src/features/` owns business modules and their UI, state, and API adapters.
- `client/src/shared/` contains cross-feature utilities and generic UI primitives.

## Canonical feature ownership

| Task | Feature owner | Directory |
| --- | --- | --- |
| 01 | Authentication & Access | `features/auth/` |
| 02 | Self-Service | `features/self-service/` |
| 03 | Employee Management & HR Relations | `features/employees-hr/` |
| 04 | Organization Management | `features/organization/` |
| 05 | Attendance & Scheduling | `features/attendance-scheduling/` |
| 06 | Biometric & Device Management | `features/biometric-devices/` |
| 07 | Leave & Holidays | `features/leave-holidays/` |
| 08 | Recruitment, Onboarding & Offboarding | `features/recruitment-onboarding/` |
| 09 | Payroll, Finance & Benefits | `features/payroll-finance/` |
| 10 | Missions Management | `features/missions/` |
| 11 | Working Outside | `features/working-outside/` |
| 12 | Training, Performance & Meeting Rooms | `features/training-performance-meetings/` |
| 13 | Documents & Storage | `features/documents/` |
| 14 | IT Assets & Tools | `features/it-assets-tools/` |
| 15 | Dashboard, Analytics & Reports | `features/dashboard-analytics-reports/` |
| 16 | Notifications & Announcements | `features/notifications-announcements/` |
| 17 | System Administration & Audit | `features/system-admin-audit/` |

## Navigation and verification

The super-admin navigation matrix contains six groups and 44 destinations. The before/after route, icon, permission-key, and owner matrix and the cross-module verification record are maintained in [the Task 18 report](./frontend-task-18-report.md). The source-of-truth task checklist remains [HRSystem-Frontend-Architecture-Tasks.md](../HRSystem-Frontend-Architecture-Tasks.md).

Feature-to-feature dependencies should use stable feature exports. Promote truly cross-domain utilities to `shared/` only after checking every consumer. Use the shared API client for authenticated Express endpoints; avoid direct Supabase calls from the client.
