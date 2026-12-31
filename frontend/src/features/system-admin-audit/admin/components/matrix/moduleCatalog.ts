import {
  ArrowLeftRight, Bell, Briefcase, Building2, Calculator, Calendar, CalendarClock, CalendarDays, ChartColumn,
  CircleDollarSign, Clock, DoorOpen, FileChartColumn, FileCheck, Fingerprint, Folder, GraduationCap, HeartPulse,
  Landmark, Layers, LayoutDashboard, LayoutGrid, ListChecks, LogOut, MapPin, MapPinned, Megaphone, MessageSquare,
  Monitor, MonitorSmartphone, Network, PlaneTakeoff, Route, Settings, ShieldCheck, Star, Timer, TriangleAlert, UserCheck,
  UserMinus, UserPlus, Users, Wrench, type LucideIcon,
} from "lucide-react";
import { ALL_MODULES, MODULE_GROUPS, getModulePermissionActions } from "../../modulesConfig";
import type { ReasonPolicy } from "./types";

const MODULE_ICONS: Record<string, LucideIcon> = {
  "self-service": Layers, dashboard: LayoutDashboard, employees: Users, "change-statuses": Route,
  analytics: ChartColumn, onboarding: UserPlus, "onboarding-checklist": ListChecks, leave: CalendarDays,
  "leave-calendar": Calendar, hire: Briefcase, offboard: UserMinus, exit: LogOut, complaints: MessageSquare,
  "org-chart": Network, performance: Star, attendance: Fingerprint, "time-requests": Clock, terminal: Calculator,
  "terminal-devices": MonitorSmartphone, "terminal-clock-locations": MapPin,
  "terminal-employee-on-devices": UserCheck, "terminal-device-migration": ArrowLeftRight, training: GraduationCap,
  disciplinary: TriangleAlert, shifts: CalendarClock, "meeting-rooms": DoorOpen, missions: PlaneTakeoff,
  "working-outside": MapPinned, overtime: Timer, payroll: CircleDollarSign, "payroll-approval": FileCheck, finance: Landmark,
  "it-management": Monitor, benefits: HeartPulse, tools: Wrench, announcements: Megaphone, documents: Folder,
  reports: FileChartColumn, "audit-log": ShieldCheck, branches: Building2, notifications: Bell,
  "unity-apps": LayoutGrid, settings: Settings,
};

/** The attendance reason flags are role columns, not a module, but are listed like one. */
export const REASON_ENTRY_KEY = "attendance-reason-rules";

export const REASON_COLUMNS: { key: keyof ReasonPolicy; label: string }[] = [
  { key: "late", label: "Late check-in reason" },
  { key: "early", label: "Early check-out reason" },
];

export interface PermissionModule {
  key: string;
  label: string;
  group: string;
  description: string;
  icon: LucideIcon;
  /** Column headings: permission actions, or the reason rule names. */
  columns: string[];
}

export const PERMISSION_MODULES: PermissionModule[] = [
  {
    key: REASON_ENTRY_KEY,
    label: "Attendance Reason Rules",
    group: "Workforce",
    description: "",
    icon: Clock,
    columns: REASON_COLUMNS.map((column) => column.label),
  },
  ...ALL_MODULES.map((mod) => ({
    key: mod.key,
    label: mod.label,
    group: mod.group,
    description: mod.description ?? "",
    icon: MODULE_ICONS[mod.key] ?? Layers,
    columns: getModulePermissionActions(mod),
  })),
];

export const MODULE_CATEGORIES: readonly string[] = MODULE_GROUPS;

/** Matches the module name, key, description or any of its permission names. */
export function filterModules(
  modules: PermissionModule[],
  search: string,
  category: string,
  translate: (value: string) => string,
): PermissionModule[] {
  const query = search.trim().toLowerCase();
  return modules.filter((mod) => {
    if (category !== "all" && mod.group !== category) return false;
    if (!query) return true;
    const texts = [mod.key, mod.description, mod.label, ...mod.columns];
    return texts.some((text) => text.toLowerCase().includes(query) || translate(text).toLowerCase().includes(query));
  });
}
