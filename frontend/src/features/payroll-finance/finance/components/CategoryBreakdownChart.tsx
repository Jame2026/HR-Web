import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { CategoryChartItem } from "../types";

interface CategoryBreakdownChartProps {
  categoryChartData: CategoryChartItem[];
  totalAmount: number;
}

export const CategoryBreakdownChart = memo(function CategoryBreakdownChart({
  categoryChartData,
  totalAmount,
}: CategoryBreakdownChartProps) {
  const $ui = useAppUiText();
  return (
    <div className="lg:col-span-2 bg-white rounded-3xl border border-border p-6 shadow-2xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <i className="ri-pie-chart-2-line text-primary" />{$ui("Spending by Expense Category")}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Operational cost allocation across categories")}</p>
        </div>
        <span className="text-xs font-bold text-muted-foreground bg-muted px-2.5 py-1 rounded-lg border border-border">
          {categoryChartData.length}{$ui("active categories")}</span>
      </div>

      <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
        {categoryChartData.map((item) => {
          const maxVal = categoryChartData[0]?.value || 1;
          const pct = Math.round((item.value / (totalAmount || 1)) * 100);

          return (
            <div key={item.name} className="flex items-center gap-3">
              <div className="w-32 shrink-0 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.fill }} />
                <span className="text-xs font-bold text-foreground truncate">{item.name}</span>
              </div>

              <div className="flex-1 h-2.5 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${(item.value / maxVal) * 100}%`,
                    backgroundColor: item.fill,
                  }}
                />
              </div>

              <div className="w-24 text-right shrink-0">
                <span className="text-xs font-black text-foreground">${item.value.toLocaleString()}</span>
                <span className="text-[10px] text-muted-foreground font-semibold block">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
