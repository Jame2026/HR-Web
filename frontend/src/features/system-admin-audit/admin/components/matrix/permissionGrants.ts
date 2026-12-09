/**
 * Permission grants live in `app_roles.allowed_modules` as flat strings.
 *
 * A bare module key ("payroll") grants the whole module; an action grant
 * ("payroll:Manage Payroll") grants the module while recording which column the
 * admin ticked. resolveModuleAccess() treats both as module access, so a narrow
 * grant is never widened into module-wide access on save.
 */

export const GRANT_SEPARATOR = ":";

/** One module and its permission columns, supplied by the caller. */
export interface ModuleCatalogEntry {
  key: string;
  actions: string[];
}

export function actionGrantKey(moduleKey: string, action: string): string {
  return `${moduleKey}${GRANT_SEPARATOR}${action}`;
}

export function isActionGrantKey(entry: string): boolean {
  return entry.includes(GRANT_SEPARATOR);
}

export function moduleKeyOf(entry: string): string {
  const at = entry.indexOf(GRANT_SEPARATOR);
  return at === -1 ? entry : entry.slice(0, at);
}

/**
 * Which checkboxes are ticked.
 *
 * A bare module key and the wildcard light up every column of that module, so
 * roles that already hold module access keep it. Action grants light only their
 * own column.
 */
export function buildCheckedGrants(entries: string[], catalog: ModuleCatalogEntry[]): Set<string> {
  const checked = new Set<string>();
  const wildcard = entries.includes("*");
  const bareModules = new Set(entries.filter((entry) => !isActionGrantKey(entry) && entry !== "*"));

  for (const mod of catalog) {
    if (wildcard || bareModules.has(mod.key)) {
      for (const action of mod.actions) checked.add(actionGrantKey(mod.key, action));
      continue;
    }
    for (const entry of entries) {
      if (!isActionGrantKey(entry)) continue;
      const action = entry.slice(entry.indexOf(GRANT_SEPARATOR) + 1);
      if (moduleKeyOf(entry) === mod.key && mod.actions.includes(action)) checked.add(entry);
    }
  }
  return checked;
}

/**
 * Which stored strings represent a set of ticked checkboxes.
 *
 * A fully ticked module collapses to its module key, and a fully ticked catalog
 * to the wildcard. Partially ticked modules are sent as action grants so the
 * matrix can render exactly what was chosen.
 */
export function buildStoredGrants(checked: Set<string>, catalog: ModuleCatalogEntry[]): string[] {
  const stored = new Set<string>();
  let everything = catalog.length > 0;

  for (const mod of catalog) {
    const granted = mod.actions.filter((action) => checked.has(actionGrantKey(mod.key, action)));
    if (granted.length === 0) {
      everything = false;
      continue;
    }
    if (granted.length === mod.actions.length) {
      stored.add(mod.key);
    } else {
      everything = false;
      for (const action of granted) stored.add(actionGrantKey(mod.key, action));
    }
  }

  if (everything) return ["*"];
  return Array.from(stored).sort();
}

/** Number of (roleId, permissionKey) pairs that differ from the snapshot. */
export function countPermissionDiff(
  original: Map<number, Set<string>>,
  draft: Map<number, Set<string>>,
): number {
  let changed = 0;
  for (const [roleId, draftKeys] of draft) {
    const originalKeys = original.get(roleId) ?? new Set<string>();
    for (const key of draftKeys) if (!originalKeys.has(key)) changed += 1;
    for (const key of originalKeys) if (!draftKeys.has(key)) changed += 1;
  }
  return changed;
}
