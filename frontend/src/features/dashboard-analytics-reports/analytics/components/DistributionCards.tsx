import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { DepartmentComparison, DistributionSlice } from "../deriveAnalytics";

const TOOLTIP_STYLE = {
  backgroundColor: "hsl(var(--card))",
  borderColor: "hsl(var(--border))",
  borderRadius: "12px",
  color: "hsl(var(--card-foreground))",
  fontSize: "11px",
} as const;

interface DistributionCardProps {
  distribution: DistributionSlice[];
  total: number;
}

export const DistributionCard = memo(function DistributionCard({ distribution, total }: DistributionCardProps) {
  const $ui = useAppUiText();

  return (
    <section className="flex h-full flex-col rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5">
      <div className="min-w-0">
        <h2 className="text-sm font-bold text-foreground">{$ui("Attendance Distribution")}</h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {$ui("Every record in the selected range")}
        </p>
      </div>

      {distribution.length === 0 ? (
        <p className="grid h-48 place-items-center text-xs text-muted-foreground">
          {$ui("No attendance records in this range")}
        </p>
      ) : (
        <>
          <div className="relative mt-2 h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distribution}
                  dataKey="value"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={46}
                  outerRadius={68}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {distribution.map((slice) => (
                    <Cell key={slice.key} fill={slice.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <div className="text-center">
                <p className="text-lg font-bold leading-none tabular-nums text-foreground">{total.toLocaleString()}</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">{$ui("Records")}</p>
              </div>
            </div>
          </div>

          <ul className="mt-2 space-y-1.5">
            {distribution.map((slice) => (
              <li key={slice.key} className="flex items-center gap-2 text-[11px]">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: slice.fill }} />
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{$ui(slice.label)}</span>
                <span className="font-semibold tabular-nums text-foreground">{slice.value}</span>
                <span className="w-9 text-right tabular-nums text-muted-foreground">
                  {total > 0 ? Math.round((slice.value / total) * 100) : 0}%
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
});

interface DepartmentComparisonCardProps {
  departments: DepartmentComparison[];
}

export const DepartmentComparisonCard = memo(function DepartmentComparisonCard({
  departments,
}: DepartmentComparisonCardProps) {
  const $ui = useAppUiText();

  return (
    <section className="flex h-full flex-col rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5">
      <div className="min-w-0">
        <h2 className="text-sm font-bold text-foreground">{$ui("Department Attendance Comparison")}</h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {$ui("Attendance rate by department")}
        </p>
      </div>

      {departments.length === 0 ? (
        <p className="grid h-40 place-items-center text-xs text-muted-foreground">
          {$ui("No attendance records in this range")}
        </p>
      ) : (
        <ul className="mt-3 flex-1 space-y-2.5">
          {departments.map((row) => (
            <li key={row.department}>
              <div className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="min-w-0 truncate font-medium text-foreground">{row.department}</span>
                <span className="shrink-0 font-bold tabular-nums text-foreground">{row.rate}%</span>
              </div>
              <div className="mt-1 flex h-2 w-full overflow-hidden rounded-full bg-muted">
                {/* Proportions inside the bar keep absence visible without a second chart. */}
                <span className="h-full bg-emerald-500" style={{ width: `${widthOf(row.present, row)}%` }} />
                <span className="h-full bg-amber-500" style={{ width: `${widthOf(row.late, row)}%` }} />
                <span className="h-full bg-rose-500" style={{ width: `${widthOf(row.absent, row)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex items-center gap-3 border-t border-border pt-2 text-[10px] font-semibold text-muted-foreground">
        <span className="flex items-center gap-1">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
          {$ui("Present")}
        </span>
        <span className="flex items-center gap-1">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />
          {$ui("Late")}
        </span>
        <span className="flex items-center gap-1">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-rose-500" />
          {$ui("Absent")}
        </span>
      </div>
    </section>
  );
});

function widthOf(count: number, row: DepartmentComparison): number {
  const total = row.present + row.late + row.absent;
  if (!total) return 0;
  return Math.round((count / total) * 100);
}
