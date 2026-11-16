// Static lookup tables for the TopBar component tree.
//
// These were previously defined INSIDE component bodies (MobileDrawer,
// runSearch), which caused React to re-allocate them on every render.
// Moving them here to module scope means they are created exactly once
// when the module is first imported.

import type { SearchResult } from "./types";

export interface DrawerItem {
  path: string;
  label: string;
  icon: string;
  module: string;
  sublabel?: string;
  children?: { path: string; label: string; icon: string; module?: string }[];
}

export interface DrawerGroup {
  label: string;
  items: DrawerItem[];
}

const CORE_ITEMS: DrawerItem[] = [
  { path: "/self-service", label: "Self-Service", sublabel: "Employee view", icon: "ri-user-settings-line", module: "self-service" },
  {
    path: "/dashboard",
    label: "Dashboard & Analytics",
    sublabel: "Overview & charts",
    icon: "ri-dashboard-line",
    module: "dashboard",
    children: [
      { path: "/dashboard", label: "Dashboard", icon: "ri-dashboard-line", module: "dashboard" },
      { path: "/analytics", label: "Analytics", icon: "ri-bar-chart-2-line", module: "analytics" },
    ],
  },
  {
    path: "/employees",
    label: "Employment",
    sublabel: "Employment records",
    icon: "ri-user-search-line",
    module: "employees",
    children: [
      { path: "/employees", label: "Employees", icon: "ri-team-line", module: "employees" },
      { path: "/change-statuses", label: "Change Status", icon: "ri-route-line", module: "employees" },
      { path: "/exit", label: "Exits", icon: "ri-user-unfollow-line", module: "exit" },
      { path: "/warnings", label: "Warnings", icon: "ri-error-warning-line", module: "disciplinary" },
      { path: "/complaints", label: "Complaints/Suggestions", icon: "ri-feedback-line", module: "complaints" },
    ],
  },
];

const WORKFORCE_ITEMS: DrawerItem[] = [
  {
    path: "/onboarding",
    label: "Recruitment & Onboarding",
    sublabel: "Hiring, onboarding, checklists & org chart",
    icon: "ri-user-add-line",
    module: "onboarding",
    children: [
      { path: "/onboarding", label: "Onboarding", icon: "ri-user-add-line", module: "onboarding" },
      { path: "/onboarding-checklist", label: "Checklists", icon: "ri-task-line", module: "onboarding-checklist" },
      { path: "/hire", label: "Hire", icon: "ri-briefcase-line", module: "hire" },
      { path: "/org-chart", label: "Org Chart", icon: "ri-organization-chart", module: "org-chart" },
    ],
  },
  {
    path: "/attendance",
    label: "Time & Attendance",
    sublabel: "Punch records & schedules",
    icon: "ri-fingerprint-line",
    module: "attendance",
    children: [
      { path: "/attendance", label: "Attendance Logs", icon: "ri-fingerprint-line", module: "attendance" },
      { path: "/attendance?tab=attendance-schedule", label: "Monthly Attendance & Schedule", icon: "ri-calendar-todo-line", module: "shifts" },
      { path: "/attendance?tab=schedule-templates", label: "Schedule Templates", icon: "ri-calendar-schedule-line", module: "shifts" },
      { path: "/attendance?tab=shifts", label: "Shifts", icon: "ri-time-line", module: "shifts" },
      { path: "/attendance?tab=working-hours", label: "Working Hours", icon: "ri-time-zone-line", module: "shifts" },
      { path: "/leave", label: "Leaves", icon: "ri-calendar-event-line", module: "leave" },
      { path: "/holidays", label: "Holidays", icon: "ri-sun-line", module: "leave-calendar" },
    ],
  },
  {
    path: "/terminal",
    label: "Terminal",
    sublabel: "Biometric devices & sync",
    icon: "ri-calculator-line",
    module: "terminal",
    children: [
      { path: "/terminal/devices", label: "Devices", icon: "ri-device-line", module: "terminal-devices" },
      { path: "/terminal/clock-locations", label: "Clock Locations", icon: "ri-map-pin-2-line", module: "terminal-clock-locations" },
      { path: "/terminal/employee-on-devices", label: "Employee On Devices", icon: "ri-user-shared-line", module: "terminal-employee-on-devices" },
      { path: "/terminal/device-identifications", label: "Device Identifications", icon: "ri-smartphone-line", module: "terminal-device-identifications" },
      { path: "/terminal/device-migration", label: "Device Migration", icon: "ri-arrow-left-right-line", module: "terminal-device-migration" },
    ],
  },
  {
    path: "/training",
    label: "Talent & Development",
    sublabel: "Training, rooms & performance",
    icon: "ri-award-line",
    module: "training",
    children: [
      { path: "/training", label: "Training", icon: "ri-graduation-cap-line", module: "training" },
      { path: "/meeting-rooms", label: "Meeting Rooms", icon: "ri-door-open-line", module: "meeting-rooms" },
      { path: "/performance", label: "Performance", icon: "ri-star-line", module: "performance" },
    ],
  },
];

const OPERATIONS_ITEMS: DrawerItem[] = [
  {
    path: "/payroll-module",
    label: "Operations",
    sublabel: "Payroll, assets & services",
    icon: "ri-stack-line",
    module: "payroll",
    children: [
      { path: "/payroll-module", label: "Payroll", icon: "ri-money-dollar-circle-line", module: "payroll" },
      { path: "/payroll-approval", label: "Pay Approval", icon: "ri-file-check-line", module: "payroll-approval" },
      { path: "/finance", label: "Finance", icon: "ri-bank-line", module: "finance" },
      { path: "/it-management", label: "Assets", icon: "ri-computer-line", module: "it-management" },
      { path: "/benefits", label: "Benefits", icon: "ri-heart-pulse-line", module: "benefits" },
      { path: "/tools", label: "Tools", icon: "ri-tools-line", module: "tools" },
      { path: "/announcements", label: "Announcements", icon: "ri-megaphone-line", module: "announcements" },
      { path: "/documents", label: "Documents", icon: "ri-folder-line", module: "documents" },
    ],
  },
];

const MISSION_ITEMS: DrawerItem[] = [
  { path: "/missions", label: "Missions", sublabel: "Official assignments", icon: "ri-plane-line", module: "missions" },
  { path: "/working-outside", label: "Working Outside", sublabel: "Off-site punch logs", icon: "ri-map-pin-user-line", module: "working-outside" },
];
const INSIGHTS_ITEMS: DrawerItem[] = [
  {
    path: "/reports",
    label: "Insights",
    sublabel: "Reports & audit activity",
    icon: "ri-file-chart-line",
    module: "reports",
    children: [
      { path: "/reports", label: "Reports", icon: "ri-file-chart-line", module: "reports" },
      { path: "/audit-log", label: "Audit Log", icon: "ri-shield-check-line", module: "audit-log" },
    ],
  },
];

const SYSTEM_ITEMS: DrawerItem[] = [
  { path: "/notifications", label: "Notifications", sublabel: "Alerts & updates", icon: "ri-notification-3-line", module: "notifications" },
  {
    path: "/settings",
    label: "Administration",
    sublabel: "Admin, units & settings",
    icon: "ri-settings-3-line",
    module: "settings",
    children: [
      { path: "/admin?tab=users", label: "Admin Portal", icon: "ri-user-settings-line", module: "admin" },
      { path: "/branches", label: "Organization", icon: "ri-building-line", module: "branches" },
      { path: "/recycle-bin", label: "Recycle Bin", icon: "ri-delete-bin-6-line", module: "admin" },
    ],
  },
];

export const DRAWER_GROUPS: DrawerGroup[] = [
  { label: "Core", items: CORE_ITEMS },
  { label: "Workforce", items: WORKFORCE_ITEMS },
  { label: "Operations", items: OPERATIONS_ITEMS },
  { label: "Mission Management & CRM", items: MISSION_ITEMS },
  { label: "Insights", items: INSIGHTS_ITEMS },
  { label: "System", items: SYSTEM_ITEMS },
];

export const MODULE_SEARCH_RESULTS: SearchResult[] = [
  ...CORE_ITEMS,
  ...WORKFORCE_ITEMS,
  ...OPERATIONS_ITEMS,
  ...MISSION_ITEMS,
  ...INSIGHTS_ITEMS,
  ...SYSTEM_ITEMS,
].flatMap((item) => {
  const main: SearchResult = {
    id: `m-${item.module}`,
    label: item.label,
    sublabel: item.sublabel || "",
    icon: item.icon,
    path: item.path,
    module: item.module,
    category: "Module" as const,
  };
  const childResults: SearchResult[] = (item.children || []).map((c) => ({
    id: `m-${c.path}`,
    label: c.label,
    sublabel: `${item.label} module`,
    icon: c.icon,
    path: c.path,
    module: c.module || item.module,
    category: "Module" as const,
  }));
  return [main, ...childResults];
});

export const PATH_MODULE_OVERRIDES: Record<string, string> = {
  "/": "self-service",
  "/dashboard": "dashboard",
  "/payroll-module": "payroll",
  "/admin": "admin",
  "/holidays": "leave-calendar",
  "/terminal": "terminal",
  "/terminal/devices": "terminal-devices",
  "/terminal/clock-locations": "terminal-clock-locations",
  "/terminal/employee-on-devices": "terminal-employee-on-devices",
  "/terminal/device-identifications": "terminal-device-identifications",
  "/terminal/device-migration": "terminal-device-migration",
  "/missions": "missions",
  "/missions/settings": "missions",
  "/working-outside": "working-outside",
};

export function pathToModule(path: string): string {
  const cleanPath = path.split("?")[0];
  return PATH_MODULE_OVERRIDES[cleanPath] ?? cleanPath.slice(1);
}
