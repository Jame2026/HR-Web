import type { ElementType } from "react";
import {
  BriefcaseIcon, ChartBarIcon, ClockIcon, Cog6ToothIcon, ComputerDesktopIcon, HomeIcon,
  Squares2X2Icon, UserGroupIcon, WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";
import { assetNavigationItems } from "@/features/it-assets-tools/it/assetNavigationItems";
import { DRAWER_GROUPS, pathToModule } from "../topbar/constants";
import { isNavRouteActive } from "./navigation";

export type MenuItem = { label: string; path?: string; children?: MenuItem[] };
export type MenuSection = { label: string; icon: ElementType; items: MenuItem[] };

interface Access {
  can: (module: string) => boolean;
  superAdmin: boolean;
  recycleBin: boolean;
  manageEmployees: boolean;
  syncAttendance: boolean;
  salary: boolean;
  employee: boolean;
  manageAssets: boolean;
}

const drawer = DRAWER_GROUPS.flatMap(group => group.items);
const groupIcons: Record<string, ElementType> = {
  Core: HomeIcon,
  Workforce: BriefcaseIcon,
  Operations: WrenchScrewdriverIcon,
  Insights: ChartBarIcon,
  System: Cog6ToothIcon,
};
const childrenOf = (path: string) => drawer.find(item => item.path === path)?.children ?? [];

export function desktopSections(access: Access): MenuSection[] {
  const { can } = access;
  const link = (label: string, path: string, module = pathToModule(path), allowed = true): MenuItem[] =>
    allowed && can(module) ? [{ label, path }] : [];
  const branch = (label: string, children: MenuItem[]): MenuItem[] =>
    children.length ? [{ label, children }] : [];
  const admin = childrenOf("/settings").filter(item => {
    if (item.path === "/admin/approval-flows") return access.superAdmin;
    if (item.path === "/recycle-bin") return access.recycleBin;
    if (item.path.startsWith("/admin?")) return access.recycleBin && can("admin");
    return can(item.module ?? "admin");
  });
  const attendance = childrenOf("/attendance");
  const schedule = attendance.filter(item => item.module === "shifts" && can("shifts"));
  const sections: MenuSection[] = [
    { label: "Main", icon: Squares2X2Icon, items: [
      ...link("Admin Dashboard", "/dashboard"),
      ...branch("Super Admin", admin),
    ] },
    { label: "Core HR", icon: UserGroupIcon, items: [
      ...link("Dashboard", "/core-hr/dashboard"),
      ...link("Employee List", "/employees"),
      ...link("Org Chart", "/org-chart"),
      ...link("Reports", "/reports?module=headcount"),
      ...link("Add Employee", "/employees?action=add", "employees", access.manageEmployees),
      { label: "Employee Profile", path: "/profile" },
      ...link("Salary & Compensation", "/reports?module=payroll", "reports", access.salary),
      ...link("Change Status", "/change-statuses"),
      ...link("Documents", "/documents"),
      ...link("Dependents", "/employees?view=dependents"),
    ] },
    { label: "Attendance", icon: ClockIcon, items: [
      ...link("Dashboard", "/attendance?subTab=summary"),
      ...link("My Attendance", "/self-service?tab=attendance"),
      ...link("Attendance Log", "/attendance"),
      ...link("Team Attendance View", "/attendance?subTab=matrix"),
      ...link("Mark Attendance", "/attendance?action=new-log"),
      ...link("Bulk Import", "/attendance?action=import", "attendance", access.syncAttendance),
      ...link("Reports", "/reports?module=attendance"),
      ...branch("Shift & Schedule", schedule),
      ...branch("Punch", [
        ...link("Live", "/attendance?subTab=live"),
        ...link("Time Request", "/attendance?view=time-requests", "time-requests"),
        ...link("Working Outside", "/working-outside"),
      ]),
    ] },
  ];
  return [...sections, ...remainingSections(access)].filter(section => section.items.length);
}

const moved = new Set([
  "/dashboard", "/core-hr/dashboard", "/employees", "/change-statuses", "/org-chart", "/working-outside",
  "/documents", "/notifications", ...childrenOf("/settings").map(child => child.path),
  ...childrenOf("/attendance").filter(child => child.module === "shifts" || child.module === "time-requests" ||
    child.path === "/attendance").map(child => child.path),
]);

function remainingSections({ can, employee, manageAssets }: Access): MenuSection[] {
  const sections = DRAWER_GROUPS.map(group => ({
    label: group.label,
    icon: groupIcons[group.label] ?? Squares2X2Icon,
    items: group.items.flatMap<MenuItem>(item => {
      if (!item.children) return !moved.has(item.path) && can(item.module) ? [item] : [];
      const children = item.children.filter(child => !moved.has(child.path) && can(child.module ?? item.module));
      if (children.length < 2) return children;
      return [{ label: item.label, children }];
    }),
  }));
  const assets = assetNavigationItems.filter(item => !item.manageOnly || manageAssets)
    .map(({ key, label, action }) => ({ label, path: "/assets?" + new URLSearchParams(action ? { tab: key, action } : { tab: key }) }));
  if (can("assets")) sections.push({ label: "Assets", icon: ComputerDesktopIcon, items: employee ? [{ label: "Assets", path: "/assets" }] : assets });
  if (can("settings")) sections.find(section => section.label === "System")?.items.push({ label: "Settings", path: "/settings" });
  return sections;
}

type Route = { pathname: string; search: string };

export function activePath(sections: MenuSection[], location: Route) {
  let best = "";
  function visit(item: MenuItem) {
    item.children?.forEach(visit);
    const path = item.path;
    if (!path || path.length <= best.length) return;
    if (isNavRouteActive(path, location, path.startsWith("/attendance"))) best = path;
  }
  sections.forEach(section => section.items.forEach(visit));
  return best;
}
