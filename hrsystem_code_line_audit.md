# HRSystem Code-Line Audit — Warning and Failed Files

Source: User-provided `scripts/count-lines.mjs` output (report mode).

Only non-empty source code lines are counted toward limits: PASS ≤200, WARNING 201–250, FAILED >250.

## Project totals

| Category | Files | Total lines | Non-empty lines |
|---|---:|---:|---:|
| Client (`client/src`) | 2,422 | 283,642 | 262,490 |
| Project scripts (`scripts`) | 13 | 1,746 | 1,572 |
| Server (`server`) | 425 | 35,254 | 32,465 |
| **All code** | **2,860** | **320,642** | **296,527** |

**Explicit warning count:** 93. **Failed count visible in supplied extract:** 28. The pasted output starts partway through the client report, so there may be additional failed files in the omitted section.

## FAILED — visible in extract

| File | Non-empty lines | Over 250 by |
|---|---:|---:|
| `server/scripts/test-e2e.ts` | 1,466 | 1,216 |
| `server/docs/openapi-routes.ts` | 665 | 415 |
| `server/modules/employees/tests/database.live.test.mjs` | 553 | 303 |
| `client/src/lib/xlsx.ts` | 544 | 294 |
| `server/modules/auth/services/admin-auth.service.ts` | 507 | 257 |
| `server/modules/attendance/integrations/biometric/biometric.service.ts` | 496 | 246 |
| `server/modules/reference-tools/reference/services/reference-data.service.ts` | 445 | 195 |
| `server/modules/missions/missions/services/missions.service.ts` | 418 | 168 |
| `server/modules/auth/services/password-reset.service.ts` | 364 | 114 |
| `scripts/zkteco-sync-agent.mjs` | 361 | 111 |
| `server/modules/attendance/routes/attendance.routes.ts` | 354 | 104 |
| `server/modules/auth/services/auth.service.ts` | 354 | 104 |
| `server/controllers/record-router.controller.ts` | 350 | 100 |
| `client/src/features/training-performance-meetings/training/hooks/useCourseMutations.ts` | 345 | 95 |
| `client/src/styles/base.css` | 329 | 79 |
| `server/modules/recruitment/controllers/candidate.controller.ts` | 319 | 69 |
| `server/modules/auth/services/otp.service.ts` | 316 | 66 |
| `client/src/features/system-admin-audit/admin/hooks/roleMutationHelpers.ts` | 299 | 49 |
| `client/src/features/working-outside/hooks/useWorkingOutsideData.ts` | 293 | 43 |
| `server/middleware/security/rate-limit.middleware.ts` | 292 | 42 |
| `server/modules/employees/services/employee.service.ts` | 281 | 31 |
| `client/src/features/training-performance-meetings/training/components/modals/CourseDetailDrawer.tsx` | 280 | 30 |
| `client/src/features/training-performance-meetings/training/components/views/TrainingCalendarView.tsx` | 277 | 27 |
| `server/modules/recruitment/services/candidate.service.ts` | 271 | 21 |
| `client/src/services/notifications/notificationEngine.ts` | 268 | 18 |
| `client/src/features/training-performance-meetings/meetings/components/modals/BookingDetailModal.tsx` | 255 | 5 |
| `client/src/lib/deviceSessionCache.ts` | 252 | 2 |
| `server/modules/attendance/services/web-attendance-rules.ts` | 251 | 1 |

## WARNING — all listed in source summary

| File | Non-empty lines | Over 200 by |
|---|---:|---:|
| `client/src/features/auth/hooks/usePermissions.ts` | 250 | 50 |
| `client/src/features/employees-hr/employees/components/ImportEmployeesModal.tsx` | 250 | 50 |
| `client/src/features/payroll-finance/benefits/components/BatchEnrollModal.tsx` | 250 | 50 |
| `client/src/features/attendance-scheduling/attendance-logs/components/AttendanceHeader.tsx` | 249 | 49 |
| `client/src/lib/authStorage.ts` | 249 | 49 |
| `server/modules/reference-tools/reference/controllers/reference.controller.ts` | 248 | 48 |
| `server/modules/meetings-training/meeting-rooms/controllers/meeting-rooms.controller.ts` | 247 | 47 |
| `client/src/features/employees-hr/status-changes/page.tsx` | 246 | 46 |
| `server/services/redis.service.ts` | 246 | 46 |
| `client/src/features/attendance-scheduling/attendance-logs/components/shifts-manager/ShiftsListView.tsx` | 245 | 45 |
| `client/src/features/system-admin-audit/admin/components/matrix/MatrixTableHeader.tsx` | 245 | 45 |
| `server/modules/organization/routes/organization-configuration.routes.ts` | 245 | 45 |
| `client/src/components/layout/topbar/MobileDrawer.tsx` | 241 | 41 |
| `client/src/components/PrivacyPinModal.tsx` | 241 | 41 |
| `client/src/components/SearchableSelect.tsx` | 241 | 41 |
| `client/src/features/attendance-scheduling/attendance-logs/tabs/OvertimeTab.tsx` | 241 | 41 |
| `client/src/features/training-performance-meetings/training/components/modals/EnrollModal.tsx` | 241 | 41 |
| `client/src/features/employees-hr/employees/components/add-employee/org/OrgContractInfoSection.tsx` | 240 | 40 |
| `client/src/features/leave-holidays/leave/hooks/useLeaveData.ts` | 240 | 40 |
| `client/src/features/recruitment-onboarding/recruitment/hooks/useHiringRequests.ts` | 240 | 40 |
| `client/src/features/recruitment-onboarding/recruitment/hooks/useOrgMasterCategories.ts` | 240 | 40 |
| `server/modules/organization/routes/organization-work-sites.routes.ts` | 240 | 40 |
| `server/modules/dashboard-analytics/analytics/services/analytics.service.ts` | 239 | 39 |
| `client/src/features/employees-hr/employees/components/AddEmployeeModal.tsx` | 238 | 38 |
| `client/src/features/recruitment-onboarding/recruitment/components/modals/HireModalsContainer.tsx` | 238 | 38 |
| `client/src/features/payroll-finance/benefits/self-service/BenefitsTab.tsx` | 237 | 37 |
| `client/src/features/employees-hr/status-changes/components/detail/MovementHistoryGridCard.tsx` | 236 | 36 |
| `client/src/features/employees-hr/employees/components/overview/movements/EmployeeMovementAttachmentSection.tsx` | 235 | 35 |
| `client/src/features/employees-hr/employees/components/profile/joining/JoiningMainInfoSection.tsx` | 235 | 35 |
| `client/src/features/recruitment-onboarding/recruitment/components/candidate-detail/useEvaluationFormState.ts` | 234 | 34 |
| `scripts/backup-db-to-s3.mjs` | 234 | 34 |
| `client/src/features/organization/branches/components/employeeLevels/EmployeeLevelsTable.tsx` | 233 | 33 |
| `client/src/features/system-admin-audit/admin/components/matrix/useRolePermissionMatrix.ts` | 232 | 32 |
| `client/src/features/attendance-scheduling/attendance-logs/components/AttendanceTableRow.tsx` | 231 | 31 |
| `client/src/features/employees-hr/employees/components/phone-account/SetUpPhoneAccountForm.tsx` | 231 | 31 |
| `client/src/features/missions/components/create-mission/MissionInfoFields.tsx` | 231 | 31 |
| `client/src/features/leave-holidays/leave/components/settings/LeaveEntitlementRuleModal.tsx` | 230 | 30 |
| `client/src/features/missions/components/create-mission/CreateMissionBasicInfoSection.tsx` | 230 | 30 |
| `server/scripts/test-lifecycle-e2e.ts` | 230 | 30 |
| `client/src/features/employees-hr/employees/components/overview/TrainingInfoCard.tsx` | 229 | 29 |
| `client/src/features/working-outside/hooks/useCreateWorkingOutsideForm.ts` | 229 | 29 |
| `client/src/features/self-service/hooks/leave/useSelfServiceLeaveMutations.ts` | 228 | 28 |
| `client/src/features/auth/hooks/useLogin.ts` | 227 | 27 |
| `client/src/features/recruitment-onboarding/recruitment/services/notifications/recruitmentEventTriggers.ts` | 226 | 26 |
| `client/src/features/leave-holidays/leave/hooks/useLeaveMutations.ts` | 225 | 25 |
| `client/src/features/organization/branches/components/contractTypes/ContractTypesTable.tsx` | 225 | 25 |
| `client/src/features/organization/branches/components/departments/DepartmentsTable.tsx` | 224 | 24 |
| `client/src/features/recruitment-onboarding/recruitment/components/candidate-detail/OfferActionButtons.tsx` | 224 | 24 |
| `client/src/features/system-admin-audit/admin/components/UsersFilterBar.tsx` | 223 | 23 |
| `client/src/features/organization/branches/hooks/useBranchMutations.ts` | 222 | 22 |
| `client/src/features/self-service/components/SelfServiceExportMenu.tsx` | 222 | 22 |
| `client/src/features/system-admin-audit/admin/components/RoleBuScopeSelector.tsx` | 222 | 22 |
| `client/src/features/working-outside/components/OutsideWorkTableRow.tsx` | 222 | 22 |
| `server/modules/attendance/services/working-outside.service.ts` | 222 | 22 |
| `client/src/features/it-assets-tools/it/components/modals/AssetModalFormFields.tsx` | 221 | 21 |
| `client/src/features/recruitment-onboarding/onboarding/components/cards/OnboardingDocumentItem.tsx` | 221 | 21 |
| `client/src/features/self-service/components/leave/LeaveRequestsList.tsx` | 220 | 20 |
| `client/src/features/attendance-scheduling/working-hours/WorkingHoursView.tsx` | 219 | 19 |
| `client/src/features/it-assets-tools/it/components/categories/modal/CategoryPhotoAttachmentSection.tsx` | 219 | 19 |
| `client/src/features/organization/branches/components/contractTypes/CreateOrEditContractTypeForm.tsx` | 219 | 19 |
| `client/src/features/missions/pages/CreateMissionPage.tsx` | 218 | 18 |
| `client/src/features/organization/branches/components/departments/CreateOrEditDepartmentForm.tsx` | 218 | 18 |
| `client/src/features/organization/branches/components/BiometricDeviceModal.tsx` | 217 | 17 |
| `client/src/styles/dark-employee-modal.css` | 217 | 17 |
| `client/src/styles/dark-palettes.css` | 217 | 17 |
| `client/src/features/employees-hr/employees/settings/tabs/GeneralSettingTab.tsx` | 216 | 16 |
| `client/src/features/leave-holidays/leave/constants.ts` | 216 | 16 |
| `client/src/features/working-outside/shared/taskUtils.ts` | 216 | 16 |
| `client/src/features/dashboard-analytics-reports/dashboard/dashboardUtils.ts` | 215 | 15 |
| `client/src/features/employees-hr/employees/components/EmployeesGridView.tsx` | 214 | 14 |
| `client/src/features/employees-hr/employees/components/profile/basic-info/ProfileHiringTermsFields.tsx` | 214 | 14 |
| `client/src/features/it-assets-tools/it/hooks/useAssetMutations.ts` | 214 | 14 |
| `client/src/features/missions/components/view-detail/ViewMissionTabs.tsx` | 214 | 14 |
| `client/src/features/employees-hr/status-changes/components/import/importChangeStatusParser.ts` | 213 | 13 |
| `client/src/features/working-outside/components/working-outside/WorkingOutsideFormFields.tsx` | 213 | 13 |
| `client/src/components/layout/topbar/constants.ts` | 211 | 11 |
| `client/src/features/auth/utils/loginRateLimiter.ts` | 211 | 11 |
| `client/src/features/notifications-announcements/announcements/preferences/components/UrgentAlertSoundConfig.tsx` | 210 | 10 |
| `client/src/features/recruitment-onboarding/recruitment/components/modals/JobModal.tsx` | 208 | 8 |
| `server/modules/recruitment/services/hiring-request.service.ts` | 208 | 8 |
| `client/src/features/employees-hr/status-changes/components/ViewEmployeeChangeStatusDetail.tsx` | 207 | 7 |
| `client/src/features/employees-hr/employees/components/add-employee/org/OrgJoiningInfoSection.tsx` | 206 | 6 |
| `client/src/features/system-admin-audit/settings/components/OtpRateLimitSection.tsx` | 206 | 6 |
| `client/src/lib/assistiveTouchChat.ts` | 206 | 6 |
| `client/src/features/attendance-scheduling/monthly-schedule/ScheduleMatrixContextMenu.tsx` | 205 | 5 |
| `client/src/features/employees-hr/complaints/exports/generateComplaintPdfHtml.ts` | 204 | 4 |
| `client/src/features/recruitment-onboarding/recruitment/components/candidates/CandidateCard.tsx` | 204 | 4 |
| `client/src/features/training-performance-meetings/meetings/components/MeetingRoomsFilterBar.tsx` | 204 | 4 |
| `client/src/features/attendance-scheduling/attendance-logs/tabs/DayRosterTab.tsx` | 203 | 3 |
| `client/src/features/attendance-scheduling/attendance-logs/components/LogAttendanceModal.tsx` | 202 | 2 |
| `client/src/features/system-admin-audit/settings/hooks/useCacheSettings.ts` | 202 | 2 |
| `client/src/features/leave-holidays/leave/components/settings/approval-flow/LeaveApprovalFlowStepFormFields.tsx` | 201 | 1 |
| `client/src/features/recruitment-onboarding/recruitment/components/candidate-detail/edit-hiring/EditHiringTermsTab.tsx` | 201 | 1 |

## Advice

Treat these as size-limit violations, not build/test failures. Refactor by separating responsibilities; do not split files mechanically merely to pass an arbitrary LOC limit. Prioritize large services with mixed responsibilities, and run unit, integration, type-check, and E2E tests after refactoring.