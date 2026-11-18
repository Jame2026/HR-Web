import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeRateItem } from "../../../types";

interface CompRateItemsSectionProps {
  rateItems: EmployeeRateItem[];
  onRateItemChange: (idx: number, field: keyof EmployeeRateItem, value: any) => void;
  loading?: boolean;
}

export const CompRateItemsSection = memo(function CompRateItemsSection({
  rateItems,
  onRateItemChange,
  loading = false,
}: CompRateItemsSectionProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-4 pt-4 border-t border-border">
      <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("RATE ITEM INFO")}</h3>

      <div className="border border-border rounded-md overflow-hidden bg-white">
        <table data-ui="rate-item-table" className="w-full text-xs text-left">
          <thead className="bg-muted border-b border-border text-foreground font-bold text-xs">
            <tr>
              <th className="py-2.5 px-4 w-14 text-center font-bold text-foreground">{$ui("No.")}</th>
              <th className="py-2.5 px-4 w-52 font-bold text-foreground">{$ui("Rate Item Name")}</th>
              <th className="py-2.5 px-4 w-36 font-bold text-foreground">{$ui("Amount")}</th>
              <th className="py-2.5 px-4 font-bold text-foreground">{$ui("Remark")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading && (
              <tr>
                <td colSpan={4} className="py-6 px-4 text-center text-muted-foreground">{$ui("Loading...")}</td>
              </tr>
            )}
            {!loading && rateItems.length === 0 && (
              <tr>
                <td colSpan={4} className="py-6 px-4 text-center text-muted-foreground">{$ui("No active rate items")}</td>
              </tr>
            )}
            {!loading && rateItems.map((item, idx) => (
              <tr key={idx} className="hover:bg-accent transition-colors">
                <td className="py-2 px-4 text-center text-foreground font-medium">
                  {idx + 1}
                </td>
                <td className="py-2 px-4 text-foreground font-medium">
                  {item.name}
                </td>
                <td className="py-2 px-4">
                  <input
                    type="number"
                    step="0.01"
                    value={item.amount}
                    onChange={(e) => onRateItemChange(idx, "amount", e.target.value)}
                    placeholder="0"
                    className="w-full max-w-[110px] px-3 py-1.5 rounded-md border border-input text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white transition-all"
                  />
                </td>
                <td className="py-2 px-4">
                  <input
                    type="text"
                    value={item.remark}
                    onChange={(e) => onRateItemChange(idx, "remark", e.target.value)}
                    placeholder=""
                    className="w-full px-3 py-1.5 rounded-md border border-input text-xs text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white transition-all"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
