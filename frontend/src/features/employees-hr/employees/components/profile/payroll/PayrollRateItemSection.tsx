import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee, EmployeeRateItem } from "../../../types";
import { useMergedRateItems } from "../../../settings/useMergedRateItems";

interface Props {
  employee: Employee;
}

export const PayrollRateItemSection = memo(function PayrollRateItemSection({ employee }: Props) {
  const $ui = useAppUiText();
  // Names, order and remarks come from the Rate Item setup page; amounts from the employee.
  const rateItems = useMergedRateItems(employee.rate_items as EmployeeRateItem[] | null | undefined);

  return (
    <div className="space-y-3 pt-4 border-t border-border">
      <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("RATE ITEM INFO")}</h3>

      <div className="border border-border rounded-sm overflow-x-auto">
        <table className="w-full text-[13px] text-left">
          <thead className="bg-muted border-b border-border text-xs font-bold text-foreground">
            <tr>
              <th className="py-2 px-3 w-12 text-center">{$ui("No.")}</th>
              <th className="py-2 px-4">{$ui("Rate Item Name")}</th>
              <th className="py-2 px-4">{$ui("Amount")}</th>
              <th className="py-2 px-4">{$ui("Remark")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rateItems.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 px-4 text-center text-xs text-muted-foreground">
                  {$ui("No rate items recorded")}
                </td>
              </tr>
            ) : (
              rateItems.map((item, idx) => (
                <tr
                  key={`${item.name}-${idx}`}
                  className="hover:bg-accent text-foreground"
                >
                  <td className="py-2 px-3 text-center text-foreground">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-4 text-sky-600 dark:text-sky-400 font-medium">
                    {item.name}
                  </td>
                  <td className="py-2 px-4 text-sky-600 dark:text-sky-400">
                    {Number(item.amount || 0)}
                  </td>
                  <td className="py-2 px-4 text-foreground">
                    {item.remark || ""}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
});
