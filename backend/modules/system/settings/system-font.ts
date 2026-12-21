const fonts = new Set(['aptos', 'open-sans', 'system', 'arial', 'verdana', 'georgia']);

export function isSystemFont(value: unknown): value is string {
  return typeof value === 'string' && fonts.has(value);
}
