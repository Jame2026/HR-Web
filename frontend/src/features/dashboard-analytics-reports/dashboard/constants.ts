import type { QuickActionItem } from "./types";

export const QUICK_ACTIONS: QuickActionItem[] = [
  {
    label: "Log Attendance",
    icon: "ri-fingerprint-line",
    path: "/self-service?tab=checkin",
    module: "self-service",
    color: "bg-emerald-500",
    note: "Check in / out",
  },
  {
    label: "Submit Leave",
    icon: "ri-calendar-event-line",
    path: "/self-service?tab=leave",
    module: "self-service",
    color: "bg-amber-500",
    note: "Request time off",
  },
  {
    label: "New Employee",
    icon: "ri-user-add-line",
    path: "/employees",
    module: "employees",
    color: "bg-violet-500",
    note: "Add to directory",
  },
  {
    label: "Notifications",
    icon: "ri-notification-3-line",
    path: "/notifications",
    module: "notifications",
    color: "bg-rose-500",
    note: "Check alerts",
  },
];
