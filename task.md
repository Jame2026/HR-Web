# TASK: Complete Frontend Supabase to Express MVC + Prisma Migration

## Objective

Migrate all 50 frontend files that still use direct Supabase database calls (`supabase.from()` or `supabase.rpc()`).

Target architecture:

**Frontend → API Client → Express Routes → Controllers → Services → Prisma → PostgreSQL**

Codex must implement the changes, not just provide a migration plan.

## TASK 01 — Analyze Existing Architecture

- Inspect the entire project structure.
- Identify all 50 frontend files containing Supabase database calls.
- Identify the affected tables, RPC functions, relationships, and business logic.
- Check existing Express routes, controllers, services, Prisma models, and API clients.
- Reuse existing backend functionality whenever possible.
- Identify missing API endpoints.
- Create a migration task tracker with all 50 files and their current status.

**Expected result:** Complete migration inventory and implementation plan.

## TASK 02 — Prepare Express MVC + Prisma Backend

For each required backend operation:

1. Create or reuse Express routes.
2. Create or reuse controllers.
3. Implement business logic in services.
4. Use Prisma for PostgreSQL database operations.
5. Apply authentication and authorization.
6. Validate incoming requests.
7. Handle errors and return consistent API responses.
8. Use database transactions when multiple operations must succeed together.

Follow the existing project architecture. Do not create duplicate endpoints or unnecessary database models.

**Expected result:** All backend APIs required by the 50 frontend files are available.

## TASK 03 — Migrate Frontend Files

Complete these workstreams in order. Each file must be fully migrated and verified before being marked completed.

| Phase | Module | Files |
|---|---|---:|
| 01 | Operations — Documents | 1 |
| 02 | Workforce — Profile | 2 |
| 03 | Operations — IT Assets | 1 |
| 04 | Operations — Missions / Outside Work | 2 |
| 05 | System Admin — Announcements | 1 |
| 06 | Self-Service | 3 |
| 07 | System Admin — Reports | 7 |
| 08 | Talent Recruitment / Hiring | 22 |
| 09 | Time Attendance — Leave | 2 |
| 10 | Workforce — Employee Management | 7 |
| 11 | Organization — Branches | 2 |
| **Total** | **All affected frontend files** | **50** |

For every file:

- Identify all direct Supabase reads and writes.
- Replace them with calls to the Express API.
- Use the existing frontend API client.
- Preserve TypeScript types and data contracts.
- Preserve the original UI behavior, filters, loading states, and error handling.
- Preserve all existing permissions and business rules.
- Remove unnecessary Supabase database dependencies.
- Ensure the affected functionality still works.

Do not remove existing functionality or replace real logic with placeholders.

## TASK 04 — Verify Database Operations

For every migrated workflow:

- Verify Prisma models and relationships.
- Verify query filters, sorting, pagination, and joins.
- Verify RPC business logic has an equivalent backend implementation.
- Verify create, read, update, and delete operations where applicable.
- Verify database transactions and rollback behavior.
- Prevent unauthorized access and cross-user data exposure.
- Preserve existing PostgreSQL data and schema compatibility.

Do not perform destructive database operations.

## TASK 05 — Fix Bugs and Validate

After completing each module:

1. Run TypeScript checks.
2. Run linting.
3. Run relevant unit tests.
4. Run backend API integration tests.
5. Fix all migration-related errors.
6. Repeat validation until the module passes.

Never skip validation or claim success without running the checks.

## TASK 06 — E2E Testing

Run end-to-end tests after each completed workstream.

Test:

- Frontend page loading
- Data fetching
- Form submissions
- CRUD operations
- Approval workflows
- Role-based permissions
- Input validation
- API failure handling
- Data consistency between frontend and PostgreSQL

Use the project's existing E2E framework. If relevant test coverage does not exist, add suitable automated E2E tests.

Run the full relevant regression suite after all 50 files are migrated.

If tests fail:

1. Identify the root cause.
2. Fix the implementation.
3. Rerun the failed tests.
4. Rerun affected regression tests.
5. Only mark the task complete after verification.

## TASK 07 — Final Supabase Database Audit

Search the frontend for remaining direct database calls, including:

- `supabase.from(`
- `supabase.rpc(`
- Equivalent calls using aliases or wrapper functions

Suggested scan:

`rg -n -U 'supabase\s*\.\s*(from|rpc)\s*\(' client/src/features`

Requirements:

- Zero direct Supabase database calls remaining in the 50 target files.
- All required database operations routed through Express APIs.
- Prisma handles backend database access.
- No broken imports.
- No unresolved TypeScript errors caused by the migration.
- No lost functionality.
- No unauthorized data access.

Do not remove legitimate Supabase authentication, storage, or real-time functionality unless its replacement is explicitly within scope.

## TASK 08 — Automatic Task Execution

Codex must follow this execution loop:

**ANALYZE → IMPLEMENT → VALIDATE → E2E TEST → FIX BUGS → RETEST → MARK COMPLETE → NEXT TASK**

Execution rules:

1. Start with Task 01 immediately.
2. Automatically continue to Task 02 after completing Task 01.
3. Continue through all migration phases.
4. After each phase, run validation and E2E tests.
5. Fix failures before marking the phase complete.
6. Automatically start the next pending phase.
7. Do not ask for confirmation between routine tasks.
8. Maintain a task tracker with Pending, In Progress, Completed, and Blocked statuses.
9. Do not mark incomplete or untested tasks as completed.
10. If blocked by missing credentials or external dependencies, record the blocker and continue with an independent task when safe.
11. Never modify production data, deploy to production, or perform destructive operations without explicit authorization.
12. Continue until all 50 files have been processed and the acceptance criteria are satisfied, or no further authorized work can proceed.

## TASK 09 — Final Completion Report

Produce a report containing:

- Total files migrated: X / 50
- API endpoints created or reused
- Controllers and services implemented
- Prisma operations implemented
- Remaining direct Supabase database calls
- Unit and integration test results
- E2E test results
- Bugs fixed
- Remaining blockers

## Definition of Done

The migration is complete only when:

- [ ] All 50 target frontend files are migrated.
- [ ] Required Express MVC endpoints work.
- [ ] Backend database operations use Prisma.
- [ ] Existing application functionality is preserved.
- [ ] Relevant TypeScript, lint, and automated tests pass.
- [ ] E2E tests verify the migrated workflows.
- [ ] No direct Supabase database calls remain in the target files.
- [ ] Final migration report is completed.

**IMPORTANT: Do not stop after analyzing or planning. Execute the tasks sequentially, implement real code changes, test them, fix failures, and automatically continue to the next pending task. Do not claim completion without evidence from executed checks.**