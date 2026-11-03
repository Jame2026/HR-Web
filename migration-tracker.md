# Frontend Supabase to Express MVC + Prisma Migration Tracker

Baseline: the task definition tracks 50 target files. The current multiline scan of `client/src` finds 34 files still calling `supabase.from()` or `supabase.rpc()` directly. The original baseline scan found 45; the difference reflects files migrated in this workstream. Files without direct calls remain unverified until their workflow and validations are confirmed.
Architecture target: Frontend -> shared API client -> Express route -> controller -> service -> Prisma -> PostgreSQL.

Status: In Progress = actively being implemented; Pending = not yet migrated; Completed = migrated and validated; Blocked = external dependency prevents progress.

## Validation notes

- Task 01 architecture review: the frontend API client is `client/src/shared/lib/apiClient.ts`; it attaches the stored bearer token, refreshes unauthorized sessions, and unwraps the API response envelope. Express app setup is `server/app.ts`; routes mount under both `/api` and `/api/v1`, Swagger UI/JSON is exposed from the app, and domain routes are registered in `server/routes/index.ts`. Prisma is shared through `server/config/database.ts` and generated from `server/prisma/schema.prisma`.
- Direct-call scope from the current scan covers recruitment (`hiring_requests`, candidates, approvals/applications, job postings, interviews, contracts/offers, notifications, branches, role assignments, offer letters), reports (employees, shifts/assignments, work logs, room bookings, onboarding, leave/payroll, expenses, attendance), announcements/acknowledgements, outside work, employee assets/complaints/discipline/training/movements, leave approval context, and branch/work-location selectors. No `supabase.rpc()` calls were found in the current direct-call inventory; operations are table queries/mutations.
- Existing backend coverage reviewed in Task 01: candidate/job/hiring-modal/approval/interview APIs are under recruitment routes; announcements have urgent/read-count/pin/save/delete/acknowledge routes; outside-work has list/check-in/check-out/delete; missions has CRUD/types/creation context; leave settings and approval-flow/reference APIs exist; employee list/directory/profile APIs exist; employee complaints and legacy movement reads exist; reference branches/work-locations/departments/shifts exist; IT assets have write routes and IT management has an aggregate read; reports currently expose analytics/dashboard and domain APIs. These are authenticated and use Prisma in the backend, though some route modules still contain route-level Prisma logic instead of the desired controller/service separation.
- Known endpoint gaps to address during Task 02: announcements lacks a general list route; employee movement mutations and employee training/disciplinary/asset profile reads need operation-level comparison to existing routes; report fetchers need a consolidated query-by-query endpoint coverage check; recruitment flows need offer-letter/employment-contract and all existing interview/decision/notification operations compared against current routes before adding only missing APIs. Existing route names are candidate matches, not proof of response/authorization compatibility.
- Task 01 status: architecture, 50-file phase inventory, current direct-call count (45), affected tables, and backend route-family/gap inventory recorded. Detailed request/response and permission parity is checked when each file is migrated so Task 02 can reuse existing endpoints safely.
- Task 02 / Phase 04 (`useCreateWorkingOutsideForm.ts`): reused the scoped `/missions/creation-context?outsideWork=true` employee roster API and added authenticated `POST /working-outside` through route/controller/service, Zod validation, Prisma, and Swagger. The server derives branch/actor values, restricts ordinary requests to the signed-in employee, and allows admin assignment only within the caller's permitted scope. Server type-check, focused frontend lint, and Swagger contract smoke passed. Direct-call scan is now 44 files. Full client type-check still fails on pre-existing errors elsewhere (including other mission/task/self-service files); the migrated hook has no reported type error. No live DB operation was attempted because the configured database is remote and E2E scripts mutate records.
- Task 02 / Phase 05 (Announcements): added branch-scoped `GET /announcements` and current-user `GET /announcements/acknowledgements` in the existing controller/service/Prisma route, with Swagger entries. Also applied branch/visibility checks to the existing acknowledge/view endpoints and module/branch checks to pinning. The frontend list and acknowledgement reads now use those APIs; refresh is polled every 30 seconds in place of the Supabase realtime channel. Focused lint passed.
- Task 02 / Recruitment API coverage: added Prisma-backed offer-letter and employment-contract workflows, plus hiring-request list/create/update/assignment/stage-decision/soft-delete endpoints, all mounted under the authenticated recruitment router and documented in Swagger. Added candidate interview list and offer/approval/interview ID resolution APIs; both enforce hiring module and candidate branch access. Secured `GET /recruitment/hire-data` with hiring access, branch validation, and branch-scoped interviews, branches, hiring requests, employees, and role assignments. Existing destructive UI cascade behavior was not recreated; the API exposes safe soft-delete, and `candidate_offers` has no Prisma model/schema in this repository. Server `npm run type` passes. OpenAPI smoke confirms hiring dashboard, candidate resolver/interviews, requisition decisions, offer decisions, and contract advancement paths. Live database checks were not run because the configured database is remote and no isolated test DB was established.
- Task 02 / Reports API parity: added date-range and report-scope support to managed shifts and meeting-room bookings. Report queries use the reports module permission and caller branch scope; soft-deleted rows are available only with explicit `includeDeleted=true`. Shift assignments and room/booking deletion metadata are returned for report mapping. Query parameters are documented in Swagger. Server type-check and OpenAPI contract smoke passed. No live database operations were run.
- Task 02 status: backend API coverage for the tracked frontend workflows is complete based on the table/query inventory in Task 01 and endpoint parity audit. Routes use authenticated Express handlers, existing services/controllers where available, and Prisma for database operations. New or extended operations are documented in Swagger. Server type-check passes; OpenAPI smoke confirms report filters, attendance, managed shifts, meeting-room bookings, recruitment, and the previously listed routes. This does not claim Task 3 frontend migration is complete. Current direct-call scan finds 34 files.
- Task 03 / Recruitment requisition submission and deletion: `useHiringRequests.ts` now uses Express PATCH/DELETE endpoints; deletion goes through the authorized soft-delete API and no longer hard-deletes candidates, jobs, approvals, or notifications. `hiringRequestCreation.ts` submits through the server-generated requisition endpoint, and recruiter/HR branch lookups now use authenticated APIs. Focused ESLint passes. Client type-check still fails on pre-existing unrelated missions, tasks, self-service, settings, attendance, profile, and WebAuthn errors; none point to these changed files. Server type-check passes. Related notification delivery is still under migration/verification.
- Task 03 / Phase 06 (Self-Service): outside-work export, history, and check-in status reads now use the authenticated `/working-outside` API with own-employee scope. Added the missing `OutsideWorkStats` component that was already imported but absent, removing that self-service type-check blocker. Focused lint passes; full client type-check still reports unrelated existing errors elsewhere.
- Task 01 migration order remains the phase sequence below. Before implementing each endpoint, inspect whether an existing route/controller/service already covers it; add only missing operations, enforce the current authentication/module/branch scope, document new endpoints in OpenAPI, then migrate and validate the owning frontend file.
- A completed audit must also search indirect aliases/wrappers before the final zero-call claim; the current count specifically measures direct `supabase.from()`/`supabase.rpc()` references under `client/src`.

- Phase 01 (`useDocumentsData.ts`): frontend direct database calls removed; MVC/Prisma list and atomic download-count endpoints added; Swagger route presence checked; server type-check and focused client lint passed.
- Phase 02 (`useProfileData.ts`, `useProfileAccountMutations.ts`): employee/candidate profile reads and employee-code duplicate checks use Express MVC and Prisma; server type-check and focused client lint passed.
- Full client type-check still fails on existing unrelated missions, tasks, self-service, settings, attendance, profile, and WebAuthn type errors.
- E2E suite is not run because it creates and deletes records and the configured database host is remote; running it could modify non-test data. Run it only against a confirmed isolated test database.

| # | Phase | File | Status |
| 1 | 01 Documents | `client/src\features\operations\documents\hooks\useDocumentsData.ts` | Completed |
| 2 | 03 Operations IT | `client/src\features\operations\it\components\modals\AssetModal.tsx` | Completed |
| 3 | 04 Missions / Outside Work | `client/src\features\operations\missions\hooks\useCreateMissionForm.ts` | Completed |
| 4 | 04 Missions / Outside Work | `client/src\features\operations\missions\hooks\useCreateWorkingOutsideForm.ts` | Completed |
| 5 | 11 Branches | `client/src\features\organization\branches\components\approvalFlow\useBranchApprovalFlow.ts` | Pending |
| 6 | 11 Branches | `client/src\features\organization\branches\components\profile\SiteSearchSelector.tsx` | Pending |
| 7 | 06 Self-Service | `client/src\features\self-service\self-service\components\SelfServiceExportMenu.tsx` | Completed |
| 8 | 06 Self-Service | `client/src\features\self-service\self-service\components\WorkOutsideTab.tsx` | Completed |
| 9 | 06 Self-Service | `client/src\features\self-service\self-service\hooks\checkin\useEmployeeOutsideWork.ts` | Completed |
| 10 | 05 Announcements | `client/src\features\system-admin\announcements\hooks\useAnnouncementsData.ts` | Completed |
| 11 | 07 Reports | `client/src\features\system-admin\reports\fetchers\attendanceFetchers.ts` | In Progress |
| 12 | 07 Reports | `client/src\features\system-admin\reports\fetchers\financeFetchers.ts` | Pending |
| 13 | 07 Reports | `client/src\features\system-admin\reports\fetchers\hrFetchers.ts` | Pending |
| 14 | 07 Reports | `client/src\features\system-admin\reports\fetchers\onboardingFetchers.ts` | Pending |
| 15 | 07 Reports | `client/src\features\system-admin\reports\fetchers\operationsFetchers.ts` | Pending |
| 16 | 07 Reports | `client/src\features\system-admin\reports\fetchers\shiftFetchers.ts` | Pending |
| 17 | 07 Reports | `client/src\features\system-admin\reports\hooks\useReportsData.ts` | In Progress |
| 18 | 08 Recruitment | `client/src\features\talent-recruitment\hire\CandidateDetail.tsx` | Pending |
| 19 | 08 Recruitment | `client/src\features\talent-recruitment\hire\components\candidate-detail\CandidateCredentialsSection.tsx` | Pending |
| 20 | 08 Recruitment | `client/src\features\talent-recruitment\hire\components\candidate-detail\edit-hiring\useHiringAutoSave.ts` | Pending |
| 21 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\candidate-detail\candidateDetailLoader.ts` | Pending |
| 22 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\candidate-detail\useCandidateDetailDocuments.ts` | Pending |
| 23 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\candidateMergeActions.ts` | Pending |
| 24 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\hiringDecisionExecutors.ts` | Pending |
| 25 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\hiringRequestCreation.ts` | In Progress |
| 26 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\interviewEvaluationActions.ts` | Pending |
| 27 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\interviewFeedbackActions.ts` | Pending |
| 28 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\useHiringRequestDecision.ts` | Pending |
| 29 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\useHiringRequests.ts` | In Progress |
| 30 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\useHrRecruiters.ts` | Pending |
| 31 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\useInterviewMutations.ts` | Pending |
| 32 | 08 Recruitment | `client/src\features\talent-recruitment\hire\hooks\useRecruitmentSlaWatcher.ts` | Pending |
| 33 | 08 Recruitment | `client/src\features\talent-recruitment\hire\services\contractService.ts` | Pending |
| 34 | 08 Recruitment | `client/src\features\talent-recruitment\hire\services\notifications\recruitmentRecipients.ts` | In Progress |
| 35 | 08 Recruitment | `client/src\features\talent-recruitment\hire\services\offers\offerDecisionService.ts` | Pending |
| 36 | 08 Recruitment | `client/src\features\talent-recruitment\hire\services\offers\offerStorage.ts` | Pending |
| 37 | 08 Recruitment | `client/src\features\talent-recruitment\hire\utils\candidateDocumentUtils.ts` | Pending |
| 38 | 08 Recruitment | `client/src\features\talent-recruitment\hire\utils\cvDuplicateMatcher.ts` | Pending |
| 39 | 08 Recruitment | `client/src\features\talent-recruitment\hire\utils\hiringRequestNotificationHelper.ts` | Completed |
| 40 | 09 Leave / Time Attendance | `client/src\features\time-attendance\leave\components\form\useApproverContextData.ts` | Pending |
| 41 | 09 Leave / Time Attendance | `client/src\features\time-attendance\leave\components\settings\approval-flow\LeaveApprovalFlowTabContent.tsx` | Pending |
| 42 | 10 Employee Management | `client/src\features\workforce\employees\components\add-employee\asset-tab\useAssetCatalogData.ts` | Pending |
| 43 | 10 Employee Management | `client/src\features\workforce\employees\components\overview\AssetInfoCard.tsx` | Pending |
| 44 | 10 Employee Management | `client/src\features\workforce\employees\components\overview\ComplaintSuggestionCard.tsx` | Pending |
| 45 | 10 Employee Management | `client/src\features\workforce\employees\components\overview\movements\editMovementService.ts` | Pending |
| 46 | 10 Employee Management | `client/src\features\workforce\employees\components\overview\movements\useEditMovementForm.ts` | Pending |
| 47 | 10 Employee Management | `client/src\features\workforce\employees\components\overview\TrainingInfoCard.tsx` | Pending |
| 48 | 10 Employee Management | `client/src\features\workforce\employees\components\overview\WarningInfoCard.tsx` | Pending |
| 49 | 02 Workforce Profile | `client/src\features\workforce\profile\hooks\useProfileAccountMutations.ts` | Completed |
| 50 | 02 Workforce Profile | `client/src\features\workforce\profile\hooks\useProfileData.ts` | Completed |
