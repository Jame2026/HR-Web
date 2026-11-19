import type { EmployeeRateItem } from "../types";
import type { EmployeeRateItemSetting } from "./types";

const normalizeName = (value: unknown) => String(value ?? "").trim().toLowerCase();

/**
 * The setup list (Employee → Settings → Rate Items) is the single source of rate item names,
 * order and remarks; an employee's saved values only supply the amounts.
 *
 * Names saved under a definition that setup no longer has are NOT appended: after a rename that
 * would render the same item twice (for example "13th month salary" next to "5th month salary").
 */
export function mergeRateItemSettings(
  settings: EmployeeRateItemSetting[],
  savedItems: EmployeeRateItem[] = []
): EmployeeRateItem[] {
  const savedByName = new Map(
    (savedItems || []).map((item) => [normalizeName(item.name), item])
  );

  return (settings || [])
    .filter((item) => item.status === "active")
    .sort((a, b) => a.display_order - b.display_order)
    .map((item) => {
      const saved = savedByName.get(normalizeName(item.name));
      return {
        name: item.name,
        amount: saved?.amount ?? item.default_amount ?? 0,
        remark: saved?.remark ?? item.remark ?? "",
      };
    });
}
