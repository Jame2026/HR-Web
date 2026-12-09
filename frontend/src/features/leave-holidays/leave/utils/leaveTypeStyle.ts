
const HEX = /^#[0-9a-fA-F]{6}$/;
export const DEFAULT_LEAVE_COLOR = "#3B82F6";

export function safeLeaveColor(color?: string | null): string {
  return typeof color === "string" && HEX.test(color.trim())
    ? color.trim().toUpperCase()
    : DEFAULT_LEAVE_COLOR;
}

export function withAlpha(color: string, alpha: number): string {
  const hex = safeLeaveColor(color);
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function readableTextOn(color: string): "#ffffff" | "#0f172a" {
  const hex = safeLeaveColor(color);
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.5 ? "#0f172a" : "#ffffff";
}

export interface LeaveRowStyle {
  rowStyle: React.CSSProperties;
  badgeStyle: React.CSSProperties;
  pendingBadgeStyle: React.CSSProperties;
  accentStyle: React.CSSProperties;
}
export function leaveRowStyle(color?: string | null): LeaveRowStyle {
  const hex = safeLeaveColor(color);
  return {
    rowStyle: { backgroundColor: withAlpha(hex, 0.1) },
    badgeStyle: { backgroundColor: hex, color: readableTextOn(hex), borderColor: hex },
    pendingBadgeStyle: {
      backgroundColor: withAlpha(hex, 0.08),
      color: hex,
      borderColor: hex,
      borderStyle: "dashed",
    },
    accentStyle: { boxShadow: `inset 3px 0 0 0 ${hex}` },
  };
}
export function onLeaveLabel(typeName: string, portion: "FULL" | "AM" | "PM"): string {
  const name = (typeName || "").trim() || "Leave";
  if (portion === "AM") return `On leave – ${name} (AM)`;
  if (portion === "PM") return `On leave – ${name} (PM)`;
  return `On leave – ${name}`;
}
