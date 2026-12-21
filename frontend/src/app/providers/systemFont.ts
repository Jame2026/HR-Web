export const systemFonts = {
  aptos: { label: "Aptos", family: "Aptos" },
  "open-sans": { label: "Open Sans", family: '"Open Sans"' },
  system: { label: "System default", family: "system-ui" },
  arial: { label: "Arial", family: "Arial" },
  verdana: { label: "Verdana", family: "Verdana" },
  georgia: { label: "Georgia", family: "Georgia" },
} as const;

export type SystemFont = keyof typeof systemFonts;

export function isSystemFont(value: unknown): value is SystemFont {
  return typeof value === "string" && Object.hasOwn(systemFonts, value);
}
