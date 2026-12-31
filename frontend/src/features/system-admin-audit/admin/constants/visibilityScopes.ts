/** Each record type is one choice on screen, stored in the two existing switches. */
export const VISIBILITY_SCOPES = [
  { module: "leave", label: "Leave requests" },
  { module: "attendance", label: "Attendance records" },
  { module: "performance", label: "Performance reviews" },
] as const;

export type VisibilityModule = (typeof VISIBILITY_SCOPES)[number]["module"];
export type ScopeLevel = "none" | "own" | "all";

const keysOf = (module: VisibilityModule) =>
  ({ own: `${module}_view_own_branch`, all: `${module}_view_all_employees` }) as const;

export const SCOPED_SWITCH_KEYS = new Set<string>(VISIBILITY_SCOPES.flatMap(({ module }) => Object.values(keysOf(module))));

export function scopeLevel(form: object, module: VisibilityModule): ScopeLevel {
  const values = form as Record<string, unknown>;
  const keys = keysOf(module);
  if (values[keys.all]) return "all";
  return values[keys.own] ? "own" : "none";
}

/**
 * "All" turns on both switches: the server ignores "all employees" for a role tied to one business unit,
 * so without "own branch" such a role would see less than with "Own business unit".
 */
export function withScopeLevel<T extends object>(form: T, module: VisibilityModule, level: ScopeLevel): T {
  const keys = keysOf(module);
  return { ...form, [keys.own]: level !== "none", [keys.all]: level === "all" };
}
