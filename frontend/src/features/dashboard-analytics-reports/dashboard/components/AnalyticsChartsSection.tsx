import { uiText as appUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import type { AttendanceBucket, HiringTrendItem } from "../types";
import { pieColors } from "../constants";

interface AnalyticsChartsSectionProps {
  showAnalyticsCharts: boolean;
  attendanceData: AttendanceBucket[];
  deptData: Record<string, number>;
  hiringTrend: HiringTrendItem[];
  rangeLabel: string;
}

export const AnalyticsChartsSection = memo(function AnalyticsChartsSection({
  showAnalyticsCharts,
  attendanceData,
  deptData,
  hiringTrend,
  rangeLabel,
}: AnalyticsChartsSectionProps) {
  const $ui = useAppUiText();
  if (!showAnalyticsCharts) return null;

  const pieData = Object.entries(deptData ?? {}).map(([name, value]) => ({ name, value }));

  return (
    <div className="bg-card border border-border rounded-2xl shadow-2xs p-5 sm:p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-bold text-foreground">{$ui("Analytics Charts")}</h2>
        <span className="text-[11px] text-muted-foreground">{$ui(rangeLabel)}</span>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Weekly Attendance Overview */}
        <div className="border border-border rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-[12px] font-bold text-foreground uppercase tracking-wider">{$ui("Weekly Attendance Overview")}</h3>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1 font-semibold text-primary">
                <span className="size-2.5 rounded-full bg-primary" />{$ui("Present")}</span>
              <span className="inline-flex items-center gap-1 font-semibold text-destructive">
                <span className="size-2.5 rounded-full bg-destructive" />{$ui("Absent (No Scan)")}</span>
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceData}>
                <defs>
                  <linearGradient id="colorPresent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorAbsent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--destructive))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--destructive))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))", backgroundColor: "hsl(var(--card))", color: "hsl(var(--card-foreground))" }} />
                <Area type="monotone" dataKey="present" stroke="hsl(var(--primary))" fill="url(#colorPresent)" strokeWidth={2} name={appUiText("Present")} />
                <Area type="monotone" dataKey="absent" stroke="hsl(var(--destructive))" fill="url(#colorAbsent)" strokeWidth={2} name={appUiText("Absent (No Scan)")} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Department Distribution */}
        <div className="border border-border rounded-xl p-4">
          <h3 className="text-[12px] font-bold text-foreground uppercase tracking-wider mb-3">{$ui("Department Distribution")}</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={pieColors[index % pieColors.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-3 mt-3">
            {pieData.map((d, i) => (
              <div key={d.name} className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pieColors[i % pieColors.length] }} />
                <span className="text-[11px] text-foreground">
                  {d.name} ({d.value})
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Hiring vs Termination Trend */}
        <div className="border border-border rounded-xl p-4 lg:col-span-2">
          <h3 className="text-[12px] font-bold text-foreground uppercase tracking-wider mb-3">{$ui("Hiring vs Termination Trend")}</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hiringTrend} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                <Bar dataKey="hires" fill="#253C7D" radius={[4, 4, 0, 0]} name={appUiText("Hires")} />
                <Bar dataKey="terminations" fill="#E11D48" radius={[4, 4, 0, 0]} name={appUiText("Terminations")} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
});
