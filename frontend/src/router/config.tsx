import { lazy, Suspense, type ReactElement, type ComponentType } from "react";
import { PageTransition } from "@/shared/components/ui/PageTransition";
import { type RouteObject, Navigate } from "react-router-dom";
import { WorkspaceHome } from "./WorkspaceHome";
import AppLayout from "@/components/layout/AppLayout";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { LeaveLoadingSkeleton } from "@/features/leave-holidays/leave/components/LeaveLoadingSkeleton";
import { DashboardLoadingSkeleton } from "@/features/dashboard-analytics-reports/dashboard/components/DashboardLoadingSkeleton";
import { EmployeesLoadingSkeleton } from "@/features/employees-hr/employees/components/EmployeesLoadingSkeleton";
import { AttendanceLoadingSkeleton } from "@/features/attendance-scheduling/attendance-logs/components/AttendanceLoadingSkeleton";
import { SelfServiceLoadingSkeleton } from "@/features/self-service/components/SelfServiceLoadingSkeleton";
import { AssetRouteLoadingSkeleton } from "@/features/it-assets-tools/it/components/AssetRouteLoadingSkeleton";
import ProtectedRoute from "@/app/router/guards/ProtectedRoute";
import { RequireAdmin, RequireModule, RequireRecycleBin } from "@/app/router/guards/RequirePermission";

function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(() =>
    factory().catch((err) => {
      console.warn("Retrying dynamic module load...", err);
      return new Promise<{ default: T }>((resolve, reject) => {
        setTimeout(() => {
          factory().then(resolve, () => {
            const hasReloaded = sessionStorage.getItem("chunk_retry_reload");
            if (!hasReloaded) {
              sessionStorage.setItem("chunk_retry_reload", "true");
              window.location.reload();
            } else {
              sessionStorage.removeItem("chunk_retry_reload");
              reject(err);
            }
          });
        }, 300);
      });
    })
  );
}

const Home = lazy(() => import("@/features/dashboard-analytics-reports").then((feature) => feature.loadDashboardPage()));
const NotFound = lazy(() => import("@/features/NotFound"));
const Login = lazy(() => import("@/features/auth/pages/login"));
const ForgotPassword = lazy(() => import("@/features/auth/pages/forgot-password"));
const ResetPassword = lazy(() => import("@/features/auth/pages/reset-password"));
const Employees = lazy(() => import("@/features/employees-hr/employees/page"));
const EmployeeProfile = lazy(() => import("@/features/employees-hr/employees/EmployeeProfile"));
const EmployeeSettingsPage = lazy(() => import("@/features/employees-hr/employees/settings/EmployeeSettingsPage"));
const ChangeStatusSettingPage = lazy(() => import("@/features/employees-hr/status-changes/settings/ChangeStatusSettingPage"));
const Onboarding = lazy(() => import("@/features/recruitment-onboarding/onboarding/page"));
const Leave = lazy(() => import("@/features/leave-holidays").then((feature) => ({ default: feature.LeavePage })));
const LeaveCalendarPage = lazy(() => import("@/features/leave-holidays").then((feature) => ({ default: feature.LeaveCalendarPage })));
const Finance = lazy(() => import("@/features/payroll-finance/finance/page"));
const AssetInventoryRoute = lazy(() => import("@/features/it-assets-tools/it/AssetInventoryRoute"));
const ITManagement = lazy(() => import("@/features/it-assets-tools").then((feature) => ({ default: feature.ITManagementPage })));
const Hire = lazy(() => import("@/features/recruitment-onboarding/recruitment/page"));
const CandidateDetail = lazy(() => import("@/features/recruitment-onboarding/recruitment/CandidateDetail"));
const Offboard = lazy(() => import("@/features/recruitment-onboarding/offboarding/workflows/page"));
const ExitPage = lazy(() => import("@/features/recruitment-onboarding/offboarding/exits/page"));
const TurnoverRatePage = lazy(() => import("@/features/employees-hr/turnover/page"));
const ExitSettingsPage = lazy(() => import("@/features/recruitment-onboarding/offboarding/exits/settings/ExitSettingsPage"));
const ComplaintsPage = lazy(() => import("@/features/employees-hr/complaints/page"));
const OrgChart = lazy(() => import("@/features/organization/orgchart/page"));
const Tools = lazy(() => import("@/features/it-assets-tools").then((feature) => ({ default: feature.ToolsPage })));
const Benefits = lazy(() => import("@/features/payroll-finance/benefits/page"));
const Preferences = lazy(() => import("@/features/system-admin-audit").then((feature) => feature.loadPreferencesPage()));
const Settings = lazy(() => import("@/features/system-admin-audit").then((feature) => feature.loadSettingsPage()));
const UnityApps = lazy(() => import("@/features/organization/unity/page"));
const Branches = lazy(() => import("@/features/organization/branches/page"));
const Notifications = lazy(() => import("@/features/notifications-announcements").then((feature) => feature.loadNotificationsPage()));
const CoreHrDashboard = lazy(() => import("@/templates/hr-dashboard/Dashboard"));
const EmployeeProfileTemplate = lazy(() => import("@/templates/employee-profile/EmployeeProfile"));
const Analytics = lazy(() => import("@/features/dashboard-analytics-reports").then((feature) => feature.loadAnalyticsPage()));
const Reports = lazy(() => import("@/features/dashboard-analytics-reports").then((feature) => feature.loadReportsPage()));
const AuditLog = lazy(() => import("@/features/system-admin-audit").then((feature) => feature.loadAuditPage()));
const SelfService = lazy(() => import("@/features/self-service/pages/page"));
const NewRequestPage = lazy(() => import("@/features/self-service/pages/NewRequestPage"));
const AttendanceDetailPage = lazy(() => import("@/features/self-service/pages/AttendanceDetailPage"));
const OnboardingChecklist = lazy(() => import("@/features/recruitment-onboarding/checklists/page"));
const PayrollComingSoon = lazy(() => import("@/features/payroll-finance/comingSoon").then((feature) => ({ default: feature.PayrollComingSoon })));
const PayrollApprovalComingSoon = lazy(() => import("@/features/payroll-finance/comingSoon").then((feature) => ({ default: feature.PayrollApprovalComingSoon })));
const Performance = lazy(() => import("@/features/training-performance-meetings/performance/page"));
const Announcements = lazy(() => import("@/features/notifications-announcements").then((feature) => feature.loadAnnouncementsPage()));
const Shifts = lazy(() => import("@/features/attendance-scheduling/shifts/page"));
const HolidaysPage = lazy(() => import("@/features/leave-holidays").then((feature) => ({ default: feature.HolidaysPage })));
const MeetingRooms = lazy(() => import("@/features/training-performance-meetings/meetings/page"));
const Attendance = lazy(() => import("@/features/attendance-scheduling/attendance-logs/page"));
const Overtime = lazy(() => import("@/features/attendance-scheduling/attendance-logs/OvertimePage"));
const TerminalPage = lazyWithRetry(() => import("@/features/biometric-devices"));
const Training = lazy(() => import("@/features/training-performance-meetings/training/page"));
const TrainingCourse = lazy(() => import("@/features/training-performance-meetings/training/components/course/CoursePage"));
const Disciplinary = lazy(() => import("@/features/employees-hr/warnings/page"));
const WarningSettingsPage = lazy(() => import("@/features/employees-hr/warnings/settings/WarningSettingsPage"));
const Documents = lazy(() => import("@/features/documents/page"));
const Movements = lazy(() => import("@/features/employees-hr/status-changes/page"));
const AdminPortal = lazy(() => import("@/features/system-admin-audit").then((feature) => feature.loadAdminPage()));
const ApprovalFlows = lazy(() => import("@/features/system-admin-audit/approval-flows/page"));
const MissionTeamNotice = lazy(() => import("@/features/missions/pages/MissionTeamNoticePage"));
const ApprovalReview = lazy(() => import("@/features/system-admin-audit/approval-flows/ApprovalReviewPage"));
const ApprovalRequestRedirect = lazy(() => import("@/features/system-admin-audit/approval-flows/ApprovalRequestRedirect"));
const RecycleBin = lazy(() => import("@/features/system-admin-audit").then((feature) => feature.loadRecycleBinPage()));
const Profile = lazy(() => import("@/features/employees-hr/employees/profile/page"));
const Missions = lazy(() => import("@/features/missions/pages/MissionsPage"));
const WorkingOutside = lazy(() => import("@/features/working-outside/page"));
const MissionSettingsPage = lazy(() => import("@/features/missions/settings/MissionSettingsPage"));
const CreateMissionPage = lazy(() => import("@/features/missions/pages/CreateMissionPage"));
const ViewMissionDetailPage = lazy(() => import("@/features/missions/pages/ViewMissionDetailPage"));

const fallback = <PageLoadingSkeleton />;

// Wraps a lazy page in its Suspense boundary plus a module-permission guard.
// `module` must match key(s) in ALL_MODULES / app_roles.allowed_modules.
// `routeFallback`, when given, is the skeleton shown while the page's code
// bundle and permission check resolve — so the loading state matches the page
// being opened instead of a generic layout.
function mod(module: string | string[], element: ReactElement, routeFallback?: ReactElement) {
  return (
    <Suspense fallback={routeFallback ?? fallback}>
      <RequireModule module={module} loadingFallback={routeFallback}>
        <PageTransition>{element}</PageTransition>
      </RequireModule>
    </Suspense>
  );
}

const routes: RouteObject[] = [
  { path: "/login", element: <Suspense fallback={fallback}><PageTransition><Login /></PageTransition></Suspense> },
  { path: "/forgot-password", element: <Suspense fallback={fallback}><PageTransition><ForgotPassword /></PageTransition></Suspense> },
  { path: "/reset-password", element: <Suspense fallback={fallback}><PageTransition><ResetPassword /></PageTransition></Suspense> },
  {
    path: "/",
    element: <ProtectedRoute><AppLayout /></ProtectedRoute>,
    children: [
      { index: true, element: <WorkspaceHome /> },
      { path: "dashboard", element: mod("dashboard", <Home />, <DashboardLoadingSkeleton />) },
      { path: "employees", element: mod("employees", <Employees />, <EmployeesLoadingSkeleton />) },
      { path: "employees/settings", element: mod("employees", <EmployeeSettingsPage />) },
      { path: "employees/:id", element: mod("employees", <EmployeeProfile />) },
      { path: "onboarding", element: mod("onboarding", <Onboarding />) },
      { path: "leave", element: mod("leave", <Leave />, <LeaveLoadingSkeleton />) },
      { path: "payroll-module", element: mod("payroll", <PayrollComingSoon />) },
      { path: "finance", element: mod("finance", <Finance />) },
      { path: "it-management", element: mod(["it-management", "assets"], <ITManagement />, <AssetRouteLoadingSkeleton />) },
      { path: "assets", element: <Suspense fallback={<AssetRouteLoadingSkeleton />}><AssetInventoryRoute /></Suspense> },
      { path: "hire", element: mod("hire", <Hire />) },
      { path: "hire/candidate/:id", element: mod("hire", <CandidateDetail />) },
      { path: "hire/candidates/:id", element: mod("hire", <CandidateDetail />) },
      { path: "offboard", element: mod("offboard", <Offboard />) },
      { path: "exit", element: mod("exit", <ExitPage />) },
      { path: "turnover-rate", element: mod("exit", <TurnoverRatePage />) },
      { path: "exit/settings", element: mod("exit", <ExitSettingsPage />) },
      { path: "complaints", element: mod("complaints", <ComplaintsPage />) },
      { path: "org-chart", element: mod("org-chart", <OrgChart />) },
      { path: "tools", element: mod("tools", <Tools />) },
      { path: "benefits", element: mod("benefits", <Benefits />) },
      { path: "settings", element: mod("settings", <Settings />) },
      { path: "settings/preferences", element: <Suspense fallback={fallback}><PageTransition><Preferences /></PageTransition></Suspense> },
      { path: "unity-apps", element: mod("unity-apps", <UnityApps />) },
      { path: "branches", element: mod("branches", <Branches />) },
      { path: "notifications", element: mod("notifications", <Notifications />) },
      { path: "core-hr/dashboard", element: mod("analytics", <CoreHrDashboard />) },
      { path: "core-hr/employee-profile", element: mod("employees", <EmployeeProfileTemplate />) },
      { path: "analytics", element: mod("analytics", <Analytics />) },
      { path: "reports", element: mod("reports", <Reports />) },
      { path: "audit-log", element: mod("audit-log", <AuditLog />) },
      { path: "self-service", element: mod("self-service", <SelfService />, <SelfServiceLoadingSkeleton />) },
      { path: "self-service/new-request", element: mod("self-service", <NewRequestPage />) },
      { path: "self-service/attendance/:date", element: mod("self-service", <AttendanceDetailPage />) },
      { path: "onboarding-checklist", element: mod("onboarding-checklist", <OnboardingChecklist />) },
      { path: "leave-calendar", element: mod("leave-calendar", <LeaveCalendarPage />) },
      { path: "payroll-approval", element: mod("payroll-approval", <PayrollApprovalComingSoon />) },
      { path: "performance", element: mod("performance", <Performance />) },
      { path: "announcements", element: mod("announcements", <Announcements />) },
      { path: "shifts", element: mod("shifts", <Shifts />) },
      { path: "holidays", element: mod("leave-calendar", <HolidaysPage />) },
      { path: "meeting-rooms", element: mod("meeting-rooms", <MeetingRooms />) },
      { path: "missions", element: mod("missions", <Missions />) },
      { path: "missions/create", element: mod("missions", <CreateMissionPage />) },
      { path: "missions/view/:id", element: mod("missions", <ViewMissionDetailPage />) },
      { path: "missions/:id", element: mod("missions", <ViewMissionDetailPage />) },
      { path: "missions/settings", element: mod(["missions", "settings"], <MissionSettingsPage />) },
      { path: "working-outside", element: mod("working-outside", <WorkingOutside />) },
      { path: "attendance", element: mod(["attendance", "shifts", "time-requests"], <Attendance />, <AttendanceLoadingSkeleton />) },
      { path: "overtime", element: mod("attendance", <Overtime />) },
      { path: "terminal", element: <Navigate to="/terminal/devices" replace /> },
      { path: "terminal/:tab", element: mod(["terminal", "terminal-devices", "terminal-clock-locations", "terminal-employee-on-devices", "terminal-device-identifications", "terminal-device-migration"], <TerminalPage />) },
      { path: "training", element: mod("training", <Training />) },
      { path: "training/:id", element: mod("training", <TrainingCourse />) },
      { path: "disciplinary", element: mod("disciplinary", <Disciplinary />) },
      { path: "disciplinary/create", element: mod("disciplinary", <Disciplinary />) },
      { path: "disciplinary/settings", element: mod("disciplinary", <WarningSettingsPage />) },
      { path: "warnings", element: mod("disciplinary", <Disciplinary />) },
      { path: "warnings/create", element: mod("disciplinary", <Disciplinary />) },
      { path: "warnings/settings", element: mod("disciplinary", <WarningSettingsPage />) },
      { path: "warning-settings", element: mod("disciplinary", <WarningSettingsPage />) },
      { path: "documents", element: mod("documents", <Documents />) },
      { path: "movements", element: mod("employees", <Movements />) },
      { path: "change-status", element: mod("employees", <Movements />) },
      { path: "movements/settings", element: mod("employees", <ChangeStatusSettingPage />) },
      { path: "change-status/settings", element: mod("employees", <ChangeStatusSettingPage />) },
      { path: "change-statuses", element: mod("change-statuses", <Movements />) },
      { path: "change-statuses/settings", element: mod("change-statuses", <ChangeStatusSettingPage />) },
      { path: "profile", element: <Suspense fallback={fallback}><PageTransition><Profile /></PageTransition></Suspense> },
      {
        path: "admin",
        element: <Suspense fallback={fallback}><RequireAdmin><PageTransition><AdminPortal /></PageTransition></RequireAdmin></Suspense>,
      },
      {
        path: "admin/approval-flows",
        element: <Suspense fallback={fallback}><RequireAdmin><PageTransition><ApprovalFlows /></PageTransition></RequireAdmin></Suspense>,
      },
      {
        path: "mission-team-notice/:id",
        element: <Suspense fallback={fallback}><PageTransition><MissionTeamNotice /></PageTransition></Suspense>,
      },
      {
        path: "approval-review/:id",
        element: <Suspense fallback={fallback}><PageTransition><ApprovalReview /></PageTransition></Suspense>,
      },
      {
        path: "approval-request/:id",
        element: <Suspense fallback={fallback}><ApprovalRequestRedirect /></Suspense>,
      },
      {
        path: "recycle-bin",
        element: <Suspense fallback={fallback}><RequireRecycleBin><PageTransition><RecycleBin /></PageTransition></RequireRecycleBin></Suspense>,
      },
    ],
  },
  { path: "*", element: <Suspense fallback={fallback}><PageTransition><NotFound /></PageTransition></Suspense> },
];

export default routes;
