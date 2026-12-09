import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { rateOf, type MonthlyComparison, type TrendPoint } from "../deriveAnalytics";

const TOOLTIP_STYLE = {
  backgroundColor: "hsl(var(--card))",
  borderColor: "hsl(var(--border))",
  borderRadius: "12px",
  color: "hsl(var(--card-foreground))",
  fontSize: "11px",
} as const;

interface AttendanceTrendCardProps {
  trend: TrendPoint[];
  overallRate: number;
  recordsInRange: number;
}

export const AttendanceTrendCard = memo(function AttendanceTrendCard({
  trend,
  overallRate,
  recordsInRange,
}: AttendanceTrendCardProps) {
  const $ui = useAppUiText();

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-foreground">{$ui("Attendance Trend")}</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {$ui("Daily check-ins across the selected range")}
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
            {$ui("Present")}
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span aria-hidden="true" className="size-2 rounded-full bg-amber-500" />
            {$ui("Late")}
          </span>
        </div>
      </div>

      {trend.length === 0 ? (
        <p className="grid h-56 place-items-center text-xs text-muted-foreground">
          {$ui("No attendance records in this range")}
        </p>
      ) : (
        <div className="mt-3 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
              <defs>
                <linearGradient id="presentFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="hsl(var(--muted-foreground))"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                minTickGap={16}
              />
              <YAxis
                stroke="hsl(var(--muted-foreground))"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                width={38}
              />
              <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ fontWeight: 700 }} />
              <Area
                type="monotone"
                dataKey="present"
                name={$ui("Present")}
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                fill="url(#presentFill)"
              />
              <Area
                type="monotone"
                dataKey="late"
                name={$ui("Late")}
                stroke="hsl(var(--warning))"
                strokeWidth={2}
                fill="transparent"
                strokeDasharray="4 3"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {$ui("Overall Attendance Rate")}
          </dt>
          <dd className="mt-0.5 text-sm font-bold tabular-nums text-foreground">{overallRate}%</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {$ui("Days Tracked")}
          </dt>
          <dd className="mt-0.5 text-sm font-bold tabular-nums text-foreground">{trend.length}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {$ui("Records")}
          </dt>
          <dd className="mt-0.5 text-sm font-bold tabular-nums text-foreground">{recordsInRange.toLocaleString()}</dd>
        </div>
      </dl>
    </section>
  );
});

interface MonthlyComparisonCardProps {
  monthly: MonthlyComparison;
}

export const MonthlyComparisonCard = memo(function MonthlyComparisonCard({ monthly }: MonthlyComparisonCardProps) {
  const $ui = useAppUiText();
  const improved = monthly.delta > 0;
  const flat = monthly.delta === 0;
  const maxRate = Math.max(monthly.currentRate, monthly.previousRate, 1);

  const rows = [
    { label: monthly.previousLabel, rate: monthly.previousRate, current: false },
    { label: monthly.currentLabel, rate: monthly.currentRate, current: true },
  ];

  return (
    <section className="flex h-full flex-col rounded-2xl border border-border bg-card p-4 shadow-2xs sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-foreground">{$ui("Monthly Comparison")}</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {$ui("Same number of elapsed days")}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
            flat
              ? "border-border bg-muted text-muted-foreground"
              : improved
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
          }`}
        >
          <i
            aria-hidden="true"
            className={flat ? "ri-subtract-line" : improved ? "ri-arrow-up-line" : "ri-arrow-down-line"}
          />
          {flat ? $ui("No change") : `${improved ? "+" : ""}${monthly.delta}%`}
        </span>
      </div>

      <div className="mt-4 flex-1 space-y-3">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="flex items-baseline justify-between gap-2 text-[11px]">
              <span className={row.current ? "font-semibold text-foreground" : "text-muted-foreground"}>
                {row.label}
              </span>
              <span className="font-bold tabular-nums text-foreground">{row.rate}%</span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${row.current ? "bg-primary" : "bg-muted-foreground/40"}`}
                style={{ width: `${Math.round((row.rate / maxRate) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{$ui("Present")}</dt>
          <dd className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{monthly.currentPresent}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{$ui("Late")}</dt>
          <dd className="text-sm font-bold tabular-nums text-amber-700 dark:text-amber-300">{monthly.currentLate}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{$ui("Absent")}</dt>
          <dd className="text-sm font-bold tabular-nums text-rose-700 dark:text-rose-300">{monthly.currentAbsent}</dd>
        </div>
      </dl>

      <p className="mt-2 text-[10px] text-muted-foreground">
        {$ui("Attendance rate today")}: {rateOf(monthly.currentPresent + monthly.currentLate, monthly.currentPresent + monthly.currentLate + monthly.currentAbsent)}%
      </p>
    </section>
  );
});
