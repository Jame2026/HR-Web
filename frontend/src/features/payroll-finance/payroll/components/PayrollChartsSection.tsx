import { uiText as appUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import type { CompensationChartItem, DeptDistributionItem } from "../types";

interface PayrollChartsSectionProps {
  chartData: CompensationChartItem[];
  deptDistributionData: DeptDistributionItem[];
  isDark: boolean;
}

export const PayrollChartsSection = memo(function PayrollChartsSection({
  chartData,
  deptDistributionData,
  isDark,
}: PayrollChartsSectionProps) {
  const $ui = useAppUiText();
  if (chartData.length === 0 && deptDistributionData.length === 0) return null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-6">
      {/* Compensation Distribution Bar Chart */}
      <div className="xl:col-span-2 bg-card rounded-3xl border border-border p-5 sm:p-6 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-extrabold text-foreground">{$ui("Compensation Breakdown (in $k)")}</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Comparison of base salary, additions, deductions, and net payout")}</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-bold">
            <span className="flex items-center gap-1 text-primary dark:text-sky-400">
              <span className="w-2 h-2 rounded-full bg-primary dark:bg-sky-400" />{$ui("Base")}</span>
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />{$ui("Bonus")}</span>
            <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
              <span className="w-2 h-2 rounded-full bg-rose-500" />{$ui("Deduct")}</span>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={"hsl(var(--border))"} />
              <XAxis
                dataKey="name"
                stroke={"hsl(var(--muted-foreground))"}
                fontSize={10}
                tickLine={false}
                interval={0}
                angle={-25}
                textAnchor="end"
              />
              <YAxis
                stroke={"hsl(var(--muted-foreground))"}
                fontSize={10}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `$${v}k`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  borderColor: "hsl(var(--border))",
                  borderRadius: "12px",
                  color: "hsl(var(--card-foreground))",
                  fontSize: "11px",
                }}
              />
              <Bar dataKey="base" fill={"hsl(var(--primary))"} radius={[4, 4, 0, 0]} name={appUiText("Base Salary")} />
              <Bar dataKey="bonus" fill="hsl(var(--success))" radius={[4, 4, 0, 0]} name={appUiText("Bonus")} />
              <Bar dataKey="deductions" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} name={appUiText("Deductions")} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Department Breakdown Donut */}
      <div className="bg-card rounded-3xl border border-border p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
        <div>
          <h3 className="text-sm font-extrabold text-foreground">{$ui("Payout by Department")}</h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Net compensation allocation")}</p>
        </div>

        <div className="h-56 w-full relative my-2">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={deptDistributionData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={75}
                paddingAngle={3}
                dataKey="value"
              >
                {deptDistributionData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip
                formatter={(v: any) => [`$${Number(v).toLocaleString()}`, "Net Pay"]}
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  borderColor: "hsl(var(--border))",
                  borderRadius: "12px",
                  color: "hsl(var(--card-foreground))",
                  fontSize: "11px",
                }}
              />
              <Legend
                verticalAlign="bottom"
                height={36}
                formatter={(val) => (
                  <span style={{ color: "hsl(var(--muted-foreground))", fontSize: "11px", fontWeight: 600 }}>
                    {val}
                  </span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="text-[10px] text-muted-foreground text-center border-t border-border pt-2">{$ui("Aggregated across active filter parameters")}</div>
      </div>
    </div>
  );
});
