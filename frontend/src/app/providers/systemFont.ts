export const systemFonts = {
  aptos: { label: "Aptos", family: "Aptos" },
  "open-sans": { label: "Open Sans", family: '"Open Sans"' },
  system: { label: "System default", family: "system-ui" },
  arial: { label: "Arial", family: "Arial" },
  verdana: { label: "Verdana", family: "Verdana" },
  georgia: { label: "Georgia", family: "Georgia" },
} as const;

export type SystemFont = keyof typeof systemFonts;

const CUSTOM_PREFIX = "custom:";
const CUSTOM_FONT_RE = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/;

export function isSystemFont(value: unknown): value is SystemFont {
  return typeof value === "string" && Object.hasOwn(systemFonts, value);
}

export function sanitizeCustomFont(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replaceAll(/\s+/g, " ");
  return CUSTOM_FONT_RE.test(trimmed) ? trimmed : null;
}

export function toCustomFontValue(name: string): string | null {
  const safe = sanitizeCustomFont(name);
  return safe ? `${CUSTOM_PREFIX}${safe}` : null;
}

export function getCustomFontName(value: string): string | null {
  if (!value.startsWith(CUSTOM_PREFIX)) return null;
  return sanitizeCustomFont(value.slice(CUSTOM_PREFIX.length));
}

export function isFontPreference(value: unknown): value is string {
  if (isSystemFont(value)) return true;
  if (typeof value !== "string") return false;
  return getCustomFontName(value) !== null;
}

export function resolveFontFamily(value: string): string {
  if (isSystemFont(value)) return systemFonts[value].family;
  const custom = getCustomFontName(value);
  return custom ? `"${custom}"` : systemFonts.aptos.family;
}

export function resolveFontLabel(value: string): string {
  if (isSystemFont(value)) return systemFonts[value].label;
  return getCustomFontName(value) ?? systemFonts.aptos.label;
}
