import type { EmployeeRateItem } from "../types";
import type { EmployeeRateItemSetting } from "./types";

const normalizeName = (value: unknown) => String(value ?? "").trim().toLowerCase();

/**
 * The setup list (Employee → Settings → Rate Items) is the source of rate item names,
 * order and remarks. An employee's saved values only supply the amounts.
 * Items saved under a name that setup no longer defines are kept at the end so a
 * recorded amount is never silently dropped.
 */
export function mergeRateItemSettings(
  settings: EmployeeRateItemSetting[],
  savedItems: EmployeeRateItem[] = []
): EmployeeRateItem[] {
  const savedByName = new Map(
    (savedItems || []).map((item) => [normalizeName(item.name), item])
  );

  const merged = (settings || [])
    .filter((item) => item.status === "active")
    .sort((a, b) => a.display_order - b.display_order)
    .map((item) => {
      const key = normalizeName(item.name);
      const saved = savedByName.get(key);
      savedByName.delete(key);
      return {
        name: item.name,
        amount: saved?.amount ?? item.default_amount ?? 0,
        remark: saved?.remark ?? item.remark ?? "",
      };
    });

  merged.push(...savedByName.values());
  return merged;
}
