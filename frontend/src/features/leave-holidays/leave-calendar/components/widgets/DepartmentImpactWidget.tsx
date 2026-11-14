import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { DepartmentImpact } from "../../types";
import { MONTHS } from "../../constants";

interface DepartmentImpactWidgetProps {
  departmentStats: DepartmentImpact[];
  month: number;
}

export const DepartmentImpactWidget = memo(function DepartmentImpactWidget({
  departmentStats,
  month,
}: DepartmentImpactWidgetProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-3xl border border-border p-5 sm:p-6 shadow-2xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-extrabold text-foreground">{$ui("Department Leave Impact &middot;")}{MONTHS[month]}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Staff absence load across divisions")}</p>
        </div>
      </div>

      <div className="space-y-3">
        {departmentStats.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">{$ui("No department data recorded")}</p>
        ) : (
          departmentStats.slice(0, 5).map((d) => (
            <div key={d.dept} className="p-3 bg-muted rounded-2xl border border-border">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-extrabold text-foreground">{d.dept}</span>
                <span className="font-bold text-foreground">
                  {d.awayCount} / {d.staffCount}{" "}{$ui("staff (")}{d.pctAway}%)
                </span>
              </div>
              <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    d.pctAway > 40 ? "bg-rose-500" : d.pctAway > 20 ? "bg-amber-500" : "bg-primary"
                  }`}
                  style={{ width: `${d.pctAway}%` }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
});
