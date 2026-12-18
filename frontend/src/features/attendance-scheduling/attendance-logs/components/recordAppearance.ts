import type { CSSProperties } from "react";

export const columnNames = ["No.", "Date", "Employee", "Position", "Division", "Department", "Schedules", "Clock In-Out", "Status"] as const;
export type ColumnName = typeof columnNames[number];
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
  placeholder?: string;
  label?: string;
  size?: string;
  height?: string;
  shape?: string;
  border?: string;
}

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
  for (const name of columnNames) {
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
  const style = {
    label: label(input.label),
    placeholder: label(input.placeholder),
    height: choice(input.height, Object.keys(controlHeights)),
    shape: choice(input.shape, Object.keys(corners)),
    size: choice(input.size, textSizes),
    border: color(input.border),
  };
  return Object.values(style).some(Boolean) ? style : undefined;
}
