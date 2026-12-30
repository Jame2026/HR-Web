import type { ModuleItem } from "./types";
import { REPORTS } from "./reportCatalog";

/** Ready reports, in the order of the viewer's report menu. */
export const MODULES: ModuleItem[] = REPORTS.filter((report) => report.ready)
  .sort((a, b) => (a.menuOrder ?? Infinity) - (b.menuOrder ?? Infinity))
  .map((report) => ({
    id: report.key, label: report.title, desc: report.description,
    icon: report.icon ?? "ri-bar-chart-line", color: report.color ?? "bg-indigo-50 text-indigo-700 border-indigo-200",
  }));

export const EMPLOYEE_SCOPED_MODULES = new Set(
  REPORTS.filter((report) => report.filters.includes("employee")).map((report) => report.key),
);
