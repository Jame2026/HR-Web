# Task 05 — Attendance & Time module

Attendance and time routes, handlers, services, rules, access policy and biometric integration are organized under `server/modules/attendance/`. The central router loads module exports while retaining `/attendance`, `/holidays`, `/working-outside`, `/terminal`, and `/iclock`. Compatibility exports remain for legacy imports. The attendance reminder service was moved into the module during final inventory; the server bootstrap now imports its module path.

No Prisma schema or migration, device protocol, endpoint, or database record was changed. Employee shift assignment remains employee-owned; shared auth, storage, notifications, time helpers, and Prisma access remain shared.

Verification:

- Full type-check and client lint passed.
- Backend HTTP suite: 7 suites, 134 tests passed, including device plain-text callbacks, raw punch parsing, duplicate-punch handling, and reminder idempotency.
- Attendance access, device command, and web attendance rule unit tests: 18 passed, covering access scopes, device identifiers, shift/grace calculations, time zones, early leave and break deduction.
- Module smoke suite: 57 checks passed.
- `git diff --check` passed.

Database-backed punch-import comparison against production attendance records and the scratch-only schedule/shift mutation smokes were not run. Existing service implementations were relocated without business-body changes; this remaining production-data comparison is recorded as unverified.

Rollback by restoring the old bootstrap import and implementation paths from the compatibility files, then removing the corresponding files under `server/modules/attendance/`. No database rollback is needed.
