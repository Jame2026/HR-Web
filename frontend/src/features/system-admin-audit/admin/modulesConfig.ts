export interface ModuleConfig {
  key: string;
  label: string;
  icon: string;
  group: typeof MODULE_GROUPS[number];
  description?: string;
}

export const MODULE_GROUPS = ["Core", "Workforce", "Operations", "Insights", "System"] as const;

export const ALL_MODULES: ModuleConfig[] = [
  { key: "self-service", label: "Self-Service", icon: "ri-user-settings-line", group: "Core", description: "Personal profile, requests, and self attendance." },
  { key: "dashboard", label: "Dashboard", icon: "ri-dashboard-line", group: "Core", description: "Operational overview, stats, and pending tasks." },
  { key: "employees", label: "Employees", icon: "ri-user-search-line", group: "Core", description: "Directory, master profile records, and contracts." },
  { key: "change-statuses", label: "Change Status", icon: "ri-route-line", group: "Core", description: "Employee status changes, promotions, transfers, and history." },
  { key: "analytics", label: "Analytics", icon: "ri-bar-chart-2-line", group: "Core", description: "Workforce demographics, metrics, and org stats." },
  { key: "onboarding", label: "Onboarding", icon: "ri-user-add-line", group: "Workforce", description: "New hire workflows and documentation intake." },
  { key: "onboarding-checklist", label: "Onboarding Checklist", icon: "ri-task-line", group: "Workforce", description: "Task checklists for newly joined team members." },
  { key: "leave", label: "Leave Requests", icon: "ri-calendar-event-line", group: "Workforce", description: "Leave application submission and balance tracking." },
  { key: "leave-calendar", label: "Leave Calendar", icon: "ri-calendar-2-line", group: "Workforce", description: "Company-wide holiday and leave timeline calendar." },
  { key: "hire", label: "Recruitment", icon: "ri-briefcase-line", group: "Workforce", description: "Job vacancies, ATS candidate pipeline, and interviews." },
  { key: "offboard", label: "Offboarding", icon: "ri-user-unfollow-line", group: "Workforce", description: "Staff separation, handovers, and clearance approvals." },
  { key: "exit", label: "Exit Management", icon: "ri-logout-box-r-line", group: "Workforce", description: "Exit interviews and feedback collection." },
  { key: "complaints", label: "Complaints & Suggestions", icon: "ri-feedback-line", group: "Workforce", description: "Confidential employee grievances and feedback." },
  { key: "org-chart", label: "Org Chart", icon: "ri-organization-chart", group: "Workforce", description: "Visual corporate hierarchy and reporting structures." },
  { key: "performance", label: "Performance", icon: "ri-star-line", group: "Workforce", description: "KPI evaluations, 360 appraisals, and goals." },
  { key: "attendance", label: "Time & Attendance", icon: "ri-fingerprint-line", group: "Workforce", description: "Clock in/out records and biometric logs." },
  { key: "overtime", label: "Overtime", icon: "ri-timer-line", group: "Workforce", description: "Overtime requests, records, and approvals." },
  { key: "time-requests", label: "Time Request", icon: "ri-time-line", group: "Workforce", description: "Time adjustment requests, reviews, and approvals." },
  { key: "terminal", label: "Terminal (All)", icon: "ri-calculator-line", group: "Workforce", description: "Biometric attendance machines, clock locations, employee sync, and device migration." },
  { key: "terminal-devices", label: "Terminal: Devices", icon: "ri-device-line", group: "Workforce", description: "View and manage physical biometric attendance devices and commands." },
  { key: "terminal-clock-locations", label: "Terminal: Clock Locations", icon: "ri-map-pin-2-line", group: "Workforce", description: "Configure GPS coordinates, geofences, and clocking locations." },
  { key: "terminal-employee-on-devices", label: "Terminal: Employee On Devices", icon: "ri-user-shared-line", group: "Workforce", description: "View and sync employees enrolled on attendance devices." },
  { key: "terminal-device-migration", label: "Terminal: Device Migration", icon: "ri-arrow-left-right-line", group: "Workforce", description: "Migrate employee biometric profiles and logs between devices." },
  { key: "training", label: "Training", icon: "ri-graduation-cap-line", group: "Workforce", description: "Skill development, course enrollments, and certs." },
  { key: "disciplinary", label: "Disciplinary", icon: "ri-alert-line", group: "Workforce", description: "Warning letters, code of conduct, and investigations." },
  { key: "shifts", label: "Attendance Schedules", icon: "ri-calendar-schedule-line", group: "Workforce", description: "Shift assignments, roster rotations, and schedules." },
  { key: "meeting-rooms", label: "Meeting Rooms", icon: "ri-door-open-line", group: "Workforce", description: "Meeting room booking and facility scheduling." },
  { key: "missions", label: "Missions", icon: "ri-flight-takeoff-line", group: "Workforce", description: "Mission records, requests, and settings." },
  { key: "working-outside", label: "Working Outside", icon: "ri-map-pin-user-line", group: "Workforce", description: "Employee field-work assignments and working-outside approval requests." },
  { key: "payroll", label: "Payroll", icon: "ri-money-dollar-circle-line", group: "Operations", description: "Salary slips, tax withholdings, and compensation." },
  { key: "payroll-approval", label: "Payroll Approval", icon: "ri-file-check-line", group: "Operations", description: "Multi-stage payroll verification and disbursement." },
  { key: "finance", label: "Finance", icon: "ri-bank-line", group: "Operations", description: "Expense claims, reimbursement, and corporate budgets." },
  { key: "it-management", label: "IT Management", icon: "ri-computer-line", group: "Operations", description: "Hardware assets, licenses, and IT support tickets." },
  { key: "benefits", label: "Benefits", icon: "ri-heart-pulse-line", group: "Operations", description: "Health insurance, medical claims, and staff perks." },
  { key: "tools", label: "HR Tools", icon: "ri-tools-line", group: "Operations", description: "Utility calculators and document generators." },
  { key: "announcements", label: "Announcements", icon: "ri-megaphone-line", group: "Operations", description: "Company-wide broadcasts and policy updates." },
  { key: "documents", label: "Documents", icon: "ri-folder-line", group: "Operations", description: "Document vault, templates, handbook, and contracts." },
  { key: "reports", label: "Reports", icon: "ri-file-chart-line", group: "Insights", description: "Custom tabular reports and Excel data exports." },
  { key: "audit-log", label: "Audit Log", icon: "ri-shield-check-line", group: "Insights", description: "Security audit trails and system modification logs." },
  { key: "branches", label: "Organization", icon: "ri-building-line", group: "System", description: "Business units, branch locations, and departments." },
  { key: "notifications", label: "Notifications", icon: "ri-notification-3-line", group: "System", description: "Alert triggers, email dispatch rules, and notices." },
  { key: "unity-apps", label: "Unity Apps", icon: "ri-apps-line", group: "System", description: "Connected ecosystem apps and single sign-on links." },
  { key: "settings", label: "Settings", icon: "ri-settings-3-line", group: "System", description: "System configurations, SMTP email, and PIN security." },
];

/**
 * Presentational sub-permission columns per module card.
 *
 * Display-only: every column in a card is coupled to that module's single
 * allowed_modules key — toggling any column grants or revokes the whole
 * module. The data format (role.allowed_modules: string[]) is unchanged.
 */
export const MODULE_PERMISSION_ACTIONS: Record<string, string[]> = {
  "self-service": ["View Profile", "Edit Profile", "Submit Requests"],
  dashboard: ["View Dashboard", "View Statistics", "Export Data"],
  employees: ["View Employees", "Create / Edit", "Delete", "Export"],
  "change-statuses": ["View Change Status", "Create / Edit", "Delete", "Export"],
  analytics: ["View Analytics", "View Statistics", "Export Data"],

  onboarding: ["View Onboarding", "Manage Intake", "Approve Joiners"],
  "onboarding-checklist": ["View Checklists", "Manage Tasks"],
  leave: ["View Leave", "Request Leave", "Approve Leave", "View Balances"],
  "leave-calendar": ["View Calendar", "Manage Holidays"],
  hire: ["View Candidates", "Manage Pipeline", "Approve Offers"],
  offboard: ["View Exits", "Manage Offboarding", "Approve Clearance"],
  exit: ["View Exits", "Run Interviews", "Collect Feedback"],
  complaints: ["View Complaints", "Respond", "Close Cases"],
  "org-chart": ["View Org Chart", "Manage Structure", "Export"],
  performance: ["View Reviews", "Set Goals", "Run Appraisals"],
  attendance: ["View Attendance", "Edit Records", "Export Data"],
  "time-requests": ["View Time Request", "Create / Edit", "Approve / Reject", "Delete", "Export"],
  terminal: ["View Devices", "Manage Devices", "Sync Employees", "Migrate Devices"],
  "terminal-devices": ["View Devices", "Manage Devices", "Run Commands"],
  "terminal-clock-locations": ["View Locations", "Manage Locations"],
  "terminal-employee-on-devices": ["View Enrollments", "Sync Employees"],
  "terminal-device-migration": ["Run Migration", "View History"],
  training: ["View Training", "Enroll Employees", "Manage Courses"],
  disciplinary: ["View Cases", "Issue Warnings", "Close Cases"],
  shifts: ["View Schedules", "Manage Shifts", "Assign Rosters"],
  "meeting-rooms": ["View Rooms", "Book Rooms", "Approve Requests"],
  missions: ["View Missions", "Create Requests", "Approve Missions"],
  "working-outside": ["View Requests", "Approve Requests"],
  overtime: ["View Overtime", "Create Requests", "Approve Overtime"],

  payroll: ["View Payroll", "Manage Payroll", "Export Payroll"],
  "payroll-approval": ["View Runs", "Approve Runs"],
  finance: ["View Expenses", "Manage Claims", "Approve Claims"],
  "it-management": ["View Assets", "Manage Assets", "Assign Assets"],
  benefits: ["View Benefits", "Manage Benefits"],
  tools: ["Run Calculators", "Use Generators"],
  announcements: ["View Announcements", "Publish", "Manage"],
  documents: ["View Documents", "Upload", "Manage Files"],

  reports: ["Run Reports", "Export Data"],
  "audit-log": ["View Audit Log", "Export Data"],

  branches: ["View Organization", "Manage Branches", "Manage Departments"],
  notifications: ["View Notifications", "Manage Rules"],
  "unity-apps": ["View Apps", "Manage SSO Links"],
  settings: ["View Settings", "Manage Settings"],
};

/** Fallback columns for any module not listed above. */
export const DEFAULT_PERMISSION_ACTIONS: string[] = ["View", "Create / Edit", "Delete", "Export"];

export function getModulePermissionActions(mod: ModuleConfig): string[] {
  return MODULE_PERMISSION_ACTIONS[mod.key] ?? DEFAULT_PERMISSION_ACTIONS;
}
