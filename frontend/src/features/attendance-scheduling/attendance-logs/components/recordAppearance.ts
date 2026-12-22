import { filterCategories } from "./recordVisibility";
import type { ActiveCategory } from "./filters/filterFlyoutTypes";
import type { CSSProperties } from "react";

export const columnNames = ["No.", "Date", "Employee", "Position", "Division", "Department", "Schedules", "Clock In-Out", "Status"] as const;
export const requestColumns = {
  employees: ["No.", "Employee", "Position", "Division", "Department", "Join Date", "Contract", "Rate", "Status"],
  "change-statuses": ["No.", "Effective date", "Status Type", "Employee Code", "Employee Name", "Division", "Department", "Position", "Business Unit", "Site", "Contract Type", "Status"],
  "attendance-schedule": ["No.", "Employee", "Position", "HRS", "Work Schedule(Hour)", "On Duty Hour"],
  shifts: ["No.", "Shift Code", "Shift Name", "Time", "Late & Grace Policy", "Color", "Total Hours"],
  "schedule-templates": ["No.", "Title", "Schedule Template Info", "Day Off/Weekend", "Working Days", "Total Employee", "Remark", "Status"],
  overtime: ["No.", "Employee", "Date", "Overtime Type", "Time In", "Time Out", "Hours", "Reason", "Status"],
  timeRequest: ["No.", "Employee", "Adjustment Date", "Requested Time", "Remark", "Status"],
  leave: ["No.", "Employee", "Leave Type", "Date", "Reason", "Remark", "Status"],
  mission: ["No.", "Employee", "Mission Type", "Date", "Subject", "Remark", "Status"],
  exit: ["No.", "Effective date", "Exit Type", "Employee", "Position", "Division", "Department", "Contract Type", "Rate", "Reason", "Pay Info", "Status"],
  warnings: ["No.", "Warning Type", "Warning Date", "Employee", "Description of Violation", "Employee Promise", "Status"],
  complaints: ["No.", "Filing Date", "Filed by", "Subject", "Complaint/Suggestion To", "Status", "Comment"],
  devices: ["BU", "Device Name", "Brand", "Description", "Last Synchronized", "Status"],
  "clock-locations": ["Site Name", "Location Name", "Total Employee", "Status"],
} as const;
export type RequestModule = keyof typeof requestColumns;
export type ColumnName = typeof columnNames[number] | typeof requestColumns[RequestModule][number];
export const allColumns = [...new Set<ColumnName>([...columnNames, ...Object.values(requestColumns).flat()])];
export const extraControls = ["Show Salary", "Reason Type", "BU", "Connection Type", "Device Type"] as const;
export type ControlName = ColumnName | typeof extraControls[number];
export const allControls = [...allColumns, ...extraControls] as const;
export const textSizes = ["11", "12", "13", "14", "15", "16"];
export const weights = { Normal: 400, Medium: 500, Bold: 700 };
export const controlHeights = { Compact: 34, Standard: 40, Comfortable: 46 };
export const corners = { Square: 2, Rounded: 10, Pill: 999 };

export interface ColumnStyle {
  label?: string;
  size?: string;
  weight?: string;
  color?: string;
}
export type ColumnStyles = Partial<Record<ColumnName, ColumnStyle>>;
export interface FilterStyle {
  timesheetLabel?: string;
  rosterLabel?: string;
  categoryLabels?: Partial<Record<ActiveCategory, string>>;
  dateLabel?: string;
  statusLabel?: string;
  typeLabel?: string;
  reasonLabel?: string;
  buLabel?: string;
  connectionLabel?: string;
  employeeLabel?: string;
  menuLabel?: string;
  placeholder?: string;
  label?: string;
  size?: string;
  height?: string;
  shape?: string;
  border?: string;
}

interface FilterField {
  key: "menuLabel" | "label" | "dateLabel" | "statusLabel" | "typeLabel" | "reasonLabel" | "buLabel" | "connectionLabel" | "employeeLabel" | "timesheetLabel" | "rosterLabel" | "showSalaryLabel";
  name: ControlName | "Filters" | "Time Sheet" | "Roster";
  placeholder: string;
}

const date: FilterField = { key: "dateLabel", name: "Date", placeholder: "All Dates" };
const status: FilterField = { key: "statusLabel", name: "Status", placeholder: "Status" };
const employeeFilters: FilterField = { key: "label", name: "Filters", placeholder: "Filters" };
const showSalaryControl: FilterField = { key: "showSalaryLabel", name: "Show Salary", placeholder: "Show Salary" };

// Keep the original "label" preference tied to each page's existing button.
export const filterFields: Record<RequestModule | "attendance", FilterField[]> = {
  employees: [status, showSalaryControl, employeeFilters],
  "change-statuses": [status, showSalaryControl, employeeFilters],
  "attendance-schedule": [
    { key: "timesheetLabel", name: "Time Sheet", placeholder: "Time Sheet" },
    { key: "rosterLabel", name: "Roster", placeholder: "Roster" },
    { ...employeeFilters, placeholder: "Filter" },
  ],
  shifts: [],
  "schedule-templates": [],
  attendance: [{ ...status, placeholder: "All Statuses" }, date, employeeFilters],
  overtime: [date, { ...status, key: "label", placeholder: "All Statuses" }],
  timeRequest: [date, status, employeeFilters],
  leave: [
    { key: "label", name: "Status", placeholder: "All statuses" },
    date,
    { key: "typeLabel", name: "Leave Type", placeholder: "All leave types" },
    { key: "employeeLabel", name: "Employee", placeholder: "All employees" },
    { ...employeeFilters, key: "menuLabel" },
  ],
  mission: [date, status, { key: "typeLabel", name: "Mission Type", placeholder: "All mission types" }, employeeFilters],
  exit: [
    { key: "reasonLabel", name: "Reason Type", placeholder: "Reason Type" },
    { key: "typeLabel", name: "Exit Type", placeholder: "Exit Type" },
    showSalaryControl,
    employeeFilters,
  ],
  warnings: [
    { key: "typeLabel", name: "Warning Type", placeholder: "Warning Type" },
    status,
    date,
    employeeFilters,
  ],
  complaints: [status, date, employeeFilters],
  devices: [
    { key: "buLabel", name: "BU", placeholder: "All BUs" },
    { key: "connectionLabel", name: "Connection Type", placeholder: "Connection Type" },
    { key: "typeLabel", name: "Device Type", placeholder: "Device Type" },
    status,
  ],
  "clock-locations": [
    { key: "buLabel", name: "BU", placeholder: "All BUs" },
    { key: "typeLabel", name: "Device Type", placeholder: "Device Type" },
    status,
  ],
};

function option(options: Record<string, number>, key?: string) {
  return key && Object.hasOwn(options, key) ? options[key] : undefined;
}

export function relativeLuminance(color: string) {
  const [r, g, b] = [1, 3, 5].map(offset => {
    const channel = Number.parseInt(color.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function readableColumnColor(color?: string) {
  if (!color) return undefined;
  const luminance = relativeLuminance(color);
  const light = luminance <= 0.16 ? color : `color-mix(in srgb, ${color} 40%, black)`;
  const dark = luminance >= 0.29 ? color : `color-mix(in srgb, ${color} 35%, white)`;
  return `light-dark(${light}, ${dark})`;
}

export function columnStyle(value?: ColumnStyle): CSSProperties | undefined {
  if (!value) return undefined;
  return {
    fontSize: value.size ? Number(value.size) : undefined,
    fontWeight: option(weights, value.weight),
    color: readableColumnColor(value.color),
  };
}

export function controlStyle(value?: FilterStyle): CSSProperties {
  return {
    height: option(controlHeights, value?.height),
    borderRadius: option(corners, value?.shape),
    fontSize: value?.size ? Number(value.size) : undefined,
    borderColor: value?.border,
  };
}

export function filterAttributes(value?: FilterStyle) {
  if (!value) return {};
  const style = controlStyle(value);
  return {
    "data-record-controls": true,
    "data-height": style.height,
    "data-shape": style.borderRadius,
    "data-size": style.fontSize,
    "data-border": style.borderColor,
    style: {
      "--record-height": style.height ? `${style.height}px` : undefined,
      "--record-radius": style.borderRadius ? `${style.borderRadius}px` : undefined,
      "--record-size": style.fontSize ? `${style.fontSize}px` : undefined,
      "--record-border": style.borderColor,
    } as CSSProperties,
  };
}

function label(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 40) || undefined : undefined;
}

function color(value: unknown) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : undefined;
}

function choice(value: unknown, options: string[]) {
  return typeof value === "string" && options.includes(value) ? value : undefined;
}

export function cleanColumns(input?: ColumnStyles): ColumnStyles {
  const result: ColumnStyles = {};
  for (const name of allColumns) {
    const item = input?.[name];
    if (!item) continue;
    const style = {
      label: label(item.label),
      size: choice(item.size, textSizes),
      weight: choice(item.weight, Object.keys(weights)),
      color: color(item.color),
    };
    if (Object.values(style).some(Boolean)) result[name] = style;
  }
  return result;
}

export function cleanFilters(input?: FilterStyle): FilterStyle | undefined {
  if (!input) return undefined;
  const categoryLabels: FilterStyle["categoryLabels"] = {};
  for (const { id } of filterCategories) {
    const text = label(input.categoryLabels?.[id]);
    if (text) categoryLabels[id] = text;
  }
  const style = {
    categoryLabels: Object.keys(categoryLabels).length ? categoryLabels : undefined,
    label: label(input.label),
    dateLabel: label(input.dateLabel),
    statusLabel: label(input.statusLabel),
    typeLabel: label(input.typeLabel),
    reasonLabel: label(input.reasonLabel),
    buLabel: label(input.buLabel),
    connectionLabel: label(input.connectionLabel),
    employeeLabel: label(input.employeeLabel),
    menuLabel: label(input.menuLabel),
    placeholder: label(input.placeholder),
    timesheetLabel: label(input.timesheetLabel),
    rosterLabel: label(input.rosterLabel),
    height: choice(input.height, Object.keys(controlHeights)),
    shape: choice(input.shape, Object.keys(corners)),
    size: choice(input.size, textSizes),
    border: color(input.border),
  };
  return Object.values(style).some(Boolean) ? style : undefined;
}
