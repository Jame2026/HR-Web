import { useMemo } from "react";
import type { EmployeeRateItem } from "../types";
import { mergeRateItemSettings } from "./rateItemSettings";
import { useEmployeeRateItems } from "./useEmployeeRateItems";

/**
 * Rate items for a saved employee/record, with names, order and remarks taken from the
 * Rate Item setup page and amounts taken from the saved values.
 */
export function useMergedRateItems(savedItems?: EmployeeRateItem[] | null): EmployeeRateItem[] {
  const { rateItems: settings } = useEmployeeRateItems(true, { silent: true });
  return useMemo(() => mergeRateItemSettings(settings, savedItems || []), [settings, savedItems]);
}
