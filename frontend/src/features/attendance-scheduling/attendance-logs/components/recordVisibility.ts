import type { ActiveCategory } from "./filters/filterFlyoutTypes";

export const filterCategories: { id: ActiveCategory; label: string }[] = [
  { id: "bu", label: "BU" },
  { id: "site", label: "Site" },
  { id: "division", label: "Division" },
  { id: "department", label: "Department" },
  { id: "position", label: "Position" },
  { id: "employee_type", label: "Employee Type" },
  { id: "employee_level", label: "Employee Level" },
];

export const scheduleActions = ["Shift", "Day Off", "Leave", "Mission", "Overtime"] as const;
export type ScheduleAction = typeof scheduleActions[number];

export function hiddenItems<T extends string>(input: unknown, valid: readonly T[]) {
  if (!Array.isArray(input)) return undefined;
  const hidden = valid.filter(id => input.includes(id));
  return hidden.length ? hidden : undefined;
}
