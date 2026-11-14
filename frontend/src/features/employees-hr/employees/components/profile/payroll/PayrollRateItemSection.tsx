import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee, EmployeeRateItem } from "../../../types";

// Default rate items matching the screenshot
const DEFAULT_RATE_ITEMS: EmployeeRateItem[] = [
  { name: "Gasoline", amount: 0, remark: "" },
  { name: "Attendance", amount: 0, remark: "" },
  { name: "Accommodation", amount: 0, remark: "" },
  { name: "Transportation", amount: 0, remark: "Covering on transportation fees and maintenance." },
  { name: "Parking", amount: 0, remark: "For staff at store PP0003 only - 6.5 USD!" },
  { name: "Phone", amount: 0, remark: "" },
  { name: "13th month salary", amount: 0, remark: "Offer to specific employees with latest basic salary every anniversary." },
  { name: "N.OT Allowance", amount: 0, remark: "An allowance is provided to an employee for 1 time normal OT." },
  { name: "Position", amount: 0, remark: "" },
];

interface Props {
  employee: Employee;
}

export const PayrollRateItemSection = memo(function PayrollRateItemSection({ employee }: Props) {
  const $ui = useAppUiText();
  const rateItems: EmployeeRateItem[] =
    employee.rate_items && (employee.rate_items as EmployeeRateItem[]).length > 0
      ? (employee.rate_items as EmployeeRateItem[])
      : DEFAULT_RATE_ITEMS;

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
            {rateItems.map((item, idx) => (
              <tr
                key={idx}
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
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
