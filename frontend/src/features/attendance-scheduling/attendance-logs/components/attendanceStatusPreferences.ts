import type { ActiveCategory } from "./filters/filterFlyoutTypes";
import { filterCategories, hiddenItems, scheduleActions, type ScheduleAction } from "./recordVisibility";
import { createContext, useContext, type CSSProperties } from "react";
import { allColumns, allControls, cleanColumns, cleanFilters, relativeLuminance, type ColumnName, type ColumnStyles, type ControlName, type FilterStyle } from "./recordAppearance";

const attendanceColors = {
  Late: "#dc2626", Early: "#dc2626", Miss: "#7f1d1d", Absent: "#be123c",
  "Outside Checkout": "#047857", Leave: "#3b82f6", Mission: "#f97316",
  Holiday: "#8b5cf6", "Not Working": "#000000",
};
export const statusColors = {
  Present: "#2563eb",
  ...attendanceColors,
  Active: "#15803d", Disabled: "#b45309", Overnight: "#7e22ce",
  Pending: "#b45309", Approved: "#15803d", Rejected: "#be123c", Cancelled: "#64748b",
  Voided: "#475569", Record: "#0369a1", Recorded: "#0369a1", "No Approval": "#64748b",
  Exited: "#64748b", "Black List": "#be123c", Employed: "#15803d",
  Suspended: "#d97706", "In Review": "#2563eb", Resolved: "#15803d", Dismissed: "#64748b",
  Inactive: "#64748b",
};
export const requestStatuses = {
  employees: ["Employed", "Exited", "Black List"],
  "change-statuses": ["Active", "Recorded", "Disabled"],
  "attendance-schedule": ["Present", "Late", "Absent", "Miss", "Not Working", "Leave", "Holiday"],
  shifts: ["Overnight"],
  "schedule-templates": ["Active", "Disabled"],
  overtime: ["Pending", "Approved", "Rejected", "Voided", "Cancelled"],
  timeRequest: ["Pending", "Approved", "Recorded", "Rejected", "Voided", "Cancelled"],
  leave: ["Pending", "Approved", "Recorded", "Rejected", "Cancelled"],
  mission: ["Pending", "Approved", "Record", "Rejected", "No Approval"],
  exit: ["Recorded", "Inactive", "Exited", "Suspended", "Cancelled", "Black List"],
  warnings: ["Recorded", "Voided"],
  complaints: ["Pending", "In Review", "Resolved", "Dismissed"],
  devices: ["Active", "Inactive"],
  "clock-locations": ["Active", "Inactive"],
} as const;
export type Status = keyof typeof statusColors;
const accent = "var(--badge-accent)";
const clear = { backgroundColor: "transparent", color: "hsl(var(--foreground))", borderWidth: 0 };
const tinted = { ...clear, backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)` };
const outline = { ...clear, borderWidth: 1, borderStyle: "solid" } as const;
export const shapes = {
  Diagonal: { borderRadius: "0 5px 0 5px" },
  Rounded: { borderRadius: "6px" },
  Pill: { borderRadius: "999px" },
  Outline: outline,
  "Soft / Tinted": tinted,
  "Left Accent": { ...tinted, boxShadow: `inset 3px 0 ${accent}`, borderRadius: "0 4px 4px 0" },
  "Cut Corner": { borderRadius: 0, clipPath: "polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px)" },
  Dashed: { ...outline, borderStyle: "dashed" },
  "Dot Indicator": {
    ...clear, paddingInline: "1rem 0.45rem",
    backgroundImage: `radial-gradient(circle at 7px 50%, ${accent} 3px, transparent 4px)`,
  },
  "Ribbon / Tag": { borderRadius: 0, paddingInline: "0.75rem", clipPath: "polygon(0 0,100% 0,calc(100% - 6px) 50%,100% 100%,0 100%,6px 50%)" },
  Underline: { ...clear, borderRadius: 0, boxShadow: `inset 0 -2px ${accent}` },
  Square: { borderRadius: 0 },
  "Pill Outline": { ...outline, borderRadius: "999px" },
  "Double Border": { ...outline, borderWidth: 3, borderStyle: "double" },
  "Side Bars": { ...tinted, boxShadow: `inset 3px 0 ${accent}, inset -3px 0 ${accent}` },
  "Raised": { boxShadow: "0 2px 3px #0003, inset 0 -2px #0003, inset 0 1px #ffffff55" },
  "Chevron": { borderRadius: 0, paddingInline: "0.8rem", clipPath: "polygon(0 0,calc(100% - 7px) 0,100% 50%,calc(100% - 7px) 100%,0 100%,7px 50%)" },
} satisfies Record<string, CSSProperties>;
type Shape = keyof typeof shapes;
export type BadgePreference = { color: string; shape: Shape };
export const statusTextLimit = 24;
export type Preferences = Partial<Record<Status, BadgePreference>> & {
  labels?: Partial<Record<Status, string>>;
  columns?: ColumnStyles;
  filters?: FilterStyle;
  hiddenFilters?: ActiveCategory[];
  hiddenColumns?: ColumnName[];
  hiddenControls?: ControlName[];
  hiddenActions?: ScheduleAction[];
};

export function normalizePreferences(input: Preferences): Preferences {
  const { columns, filters, labels, hiddenFilters, hiddenActions, hiddenColumns, hiddenControls, ...badges } = input;
  const cleaned: Preferences = badges;
  const excludedColumns = hiddenItems(hiddenColumns, allColumns);
  const excludedControls = hiddenItems(hiddenControls, allControls);
  if (excludedColumns) cleaned.hiddenColumns = excludedColumns;
  if (excludedControls) cleaned.hiddenControls = excludedControls;
  const excludedFilters = hiddenItems(hiddenFilters, filterCategories.map(item => item.id));
  const excludedActions = hiddenItems(hiddenActions, scheduleActions);
  if (excludedFilters) cleaned.hiddenFilters = excludedFilters;
  if (excludedActions) cleaned.hiddenActions = excludedActions;
  for (const status of allStatuses) {
    const text = labels?.[status];
    if (typeof text === "string" && text.trim()) {
      cleaned.labels ??= {};
      cleaned.labels[status] = text.trim().slice(0, statusTextLimit);
    }
  }
  const headings = cleanColumns(columns);
  if (Object.keys(headings).length) cleaned.columns = headings;
  const controls = cleanFilters(filters);
  if (controls) cleaned.filters = controls;
  return cleaned;
}

export const statuses = Object.keys(attendanceColors) as (keyof typeof attendanceColors)[];
const allStatuses = Object.keys(statusColors) as Status[];

export function isShape(value: unknown): value is Shape {
  return typeof value === "string" && Object.hasOwn(shapes, value);
}

export function readPreferences(key: string): Preferences {
  const result: Preferences = {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw || raw.length > 8192) return result;
    const parsed = JSON.parse(raw);
    result.hiddenColumns = parsed?.hiddenColumns;
    result.hiddenControls = parsed?.hiddenControls;
    result.hiddenFilters = parsed?.hiddenFilters;
    result.hiddenActions = parsed?.hiddenActions;
    result.labels = parsed?.labels;
    result.columns = parsed?.columns;
    result.filters = parsed?.filters;
    for (const status of allStatuses) {
      const entry = parsed?.[status];
      if (typeof entry?.color === "string" && /^#[0-9a-f]{6}$/i.test(entry.color)
        && isShape(entry.shape)) {
        result[status] = { color: entry.color, shape: entry.shape };
      }
    }
  } catch {
    return {};
  }
  return normalizePreferences(result);
}

export function badgeStyle(pref?: BadgePreference, pending = false): CSSProperties | undefined {
  if (!pref) return undefined;
  const { color, shape } = pref;
  const contrastColor = relativeLuminance(color) > 0.179 ? "#000" : "#fff";
  const style = {
    "--badge-accent": color,
    backgroundColor: color,
    borderColor: color,
    color: contrastColor,
    borderRadius: "5px",
    paddingInline: "0.45rem",
    width: "auto",
    minWidth: "2.75rem",
    textAlign: "center",
    justifyContent: "center",
    ...shapes[shape],
  } satisfies CSSProperties & { "--badge-accent": string };
  if (!pending) return style;
  return {
    ...style, backgroundColor: "transparent", color: "inherit", clipPath: "none",
    borderWidth: 1, borderStyle: "dashed", boxShadow: "none",
  };
}

export const StatusPreferences = createContext<Preferences>({});
export const useStatusPreferences = () => useContext(StatusPreferences);

export const MISSING_PUNCH_DETAIL_LINES: Record<string, string[]> = {
  "No Clock in / No Clock Out": ["No Clock in", "No Clock Out"],
  "No Clock in": ["No Clock in"],
  "No Clock Out": ["No Clock Out"],
};

const statusAliases: Record<string, string> = { "Early Check Out": "Early", "Day Off": "Not Working" };

export function resolveBadgeStatus(label: string) {
  if (Object.hasOwn(MISSING_PUNCH_DETAIL_LINES, label)) return "Miss";
  const name = statusAliases[label] ?? label.split(":")[0];
  return statuses.find(status => status === name);
}
