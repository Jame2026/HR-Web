import { assetNavigationItems } from "@/features/it-assets-tools/it/assetNavigationItems";
import { DRAWER_GROUPS, pathToModule } from "../topbar/constants";
import { isNavRouteActive } from "./navigation";

export type MenuItem = { label: string; path?: string; children?: MenuItem[] };
export type MenuSection = { label: string; items: MenuItem[] };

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
const childrenOf = (path: string) => drawer.find(item => item.path === path)?.children ?? [];

// Shared menus keep the icons they already have; the rest are desktop-only labels.
const itemIcons = new Map<string, string>([
  ...drawer.flatMap(item => [item, ...(item.children ?? [])]),
  ...assetNavigationItems,
].map(item => [item.label, item.icon]));
Object.entries({
  "Admin Dashboard": "ri-dashboard-line",
  "Super Admin": "ri-shield-user-line",
  "Employee List": "ri-team-line",
  "Add Employee": "ri-user-add-line",
  "Employee Profile": "ri-profile-line",
  "Salary & Compensation": "ri-money-dollar-circle-line",
  "Dependents": "ri-parent-line",
  "My Attendance": "ri-user-follow-line",
  "Attendance Log": "ri-file-list-2-line",
  "Team Attendance View": "ri-grid-line",
  "Mark Attendance": "ri-checkbox-circle-line",
  "Bulk Import": "ri-upload-2-line",
  "Shift & Schedule": "ri-calendar-schedule-line",
  "Punch": "ri-fingerprint-line",
  "Live": "ri-broadcast-line",
  "Assets": "ri-computer-line",
  "Settings": "ri-settings-3-line",
}).forEach(([label, icon]) => itemIcons.set(label, icon));
export const menuIcon = (label: string) => itemIcons.get(label) ?? "ri-circle-line";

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
    { label: "Main", items: [
      ...link("Admin Dashboard", "/dashboard"),
      ...branch("Super Admin", admin),
    ] },
    { label: "Core HR", items: [
      ...link("Dashboard", "/core-hr/dashboard"),
      ...link("Employee List", "/employees"),
      ...link("Org Chart", "/org-chart"),
      ...link("Reports", "/reports?group=core-hr"),
      ...link("Add Employee", "/employees?action=add", "employees", access.manageEmployees),
      { label: "Employee Profile", path: "/profile" },
      ...link("Salary & Compensation", "/reports?module=payroll", "reports", access.salary),
      ...link("Change Status", "/change-statuses"),
      ...link("Documents", "/documents"),
      ...link("Dependents", "/employees?view=dependents"),
    ] },
    { label: "Attendance", items: [
      ...link("Dashboard", "/attendance?subTab=summary"),
      ...link("My Attendance", "/self-service?tab=attendance"),
      ...link("Attendance Log", "/attendance"),
      ...link("Team Attendance View", "/attendance?subTab=matrix"),
      ...link("Mark Attendance", "/attendance?action=new-log"),
      ...link("Bulk Import", "/attendance?action=import", "attendance", access.syncAttendance),
      ...link("Reports", "/reports?group=attendance"),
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
    items: group.items.flatMap<MenuItem>(item => {
      if (!item.children) return !moved.has(item.path) && can(item.module) ? [item] : [];
      const children = item.children.filter(child => !moved.has(child.path) && can(child.module ?? item.module));
      if (children.length < 2) return children;
      return [{ label: item.label, children }];
    }),
  }));
  const assets = assetNavigationItems.filter(item => !item.manageOnly || manageAssets)
    .map(({ key, label, action }) => ({ label, path: "/assets?" + new URLSearchParams(action ? { tab: key, action } : { tab: key }) }));
  if (can("assets")) sections.push({ label: "Assets", items: employee ? [{ label: "Assets", path: "/assets" }] : assets });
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
