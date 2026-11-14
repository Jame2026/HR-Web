import { getUiLocale } from "@/i18n/locale";
export const MODULE_COLORS: Record<string, string> = {
  hire: "bg-violet-100 text-violet-700",
  leave: "bg-amber-100 text-amber-700",
  payroll: "bg-emerald-100 text-emerald-700",
  onboarding: "bg-sky-100 text-sky-700",
  employees: "bg-indigo-100 text-indigo-700",
  offboard: "bg-red-100 text-red-700",
  it: "bg-muted text-foreground",
  finance: "bg-teal-100 text-teal-700",
  benefits: "bg-pink-100 text-pink-700",
  tools: "bg-orange-100 text-orange-700",
  unity: "bg-cyan-100 text-cyan-700",
  branches: "bg-lime-100 text-lime-700",
  settings: "bg-muted text-foreground",
};

export const ACTION_ICONS: Record<string, string> = {
  created: "ri-add-circle-line",
  updated: "ri-edit-line",
  approved: "ri-checkbox-circle-line",
  rejected: "ri-close-circle-line",
  deleted: "ri-eraser-line",
  processed: "ri-refresh-line",
};

export const ACTION_COLORS: Record<string, string> = {
  created: "text-emerald-500",
  updated: "text-sky-500",
  approved: "text-emerald-500",
  rejected: "text-red-500",
  deleted: "text-red-500",
  processed: "text-teal-500",
};

export const MODULES = [
  "all",
  "hire",
  "leave",
  "payroll",
  "onboarding",
  "employees",
  "offboard",
  "it",
  "finance",
  "benefits",
  "tools",
  "unity",
  "branches",
  "settings",
] as const;

export function formatTime(ts: string): string {
  const d = new Date(ts);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 60000) return "just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return d.toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric", year: "numeric" });
}

export function formatAuditTimestamp(ts: string): string {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return ts;
  const day = String(d.getDate()).padStart(2, "0");
  const month = d.toLocaleString(getUiLocale("en-US"), { month: "short" });
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hours}:${minutes}`;
}
