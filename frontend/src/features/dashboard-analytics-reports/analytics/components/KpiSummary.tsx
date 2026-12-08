import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceKpis } from "../deriveAnalytics";

interface KpiCardProps {
  label: string;
  value: number;
  icon: string;
  tone: "neutral" | "success" | "warning" | "destructive";
  footnote: string;
}

const TONE_CLASS: Record<KpiCardProps["tone"], string> = {
  neutral: "bg-primary/10 text-primary dark:bg-primary/15",
  success: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  warning: "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  destructive: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
};

const KpiCard = memo(function KpiCard({ label, value, icon, tone, footnote }: KpiCardProps) {
  const $ui = useAppUiText();
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-2xs">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {$ui(label)}
        </p>
        <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${TONE_CLASS[tone]}`}>
          <i aria-hidden="true" className={`${icon} text-sm`} />
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold leading-none tracking-tight tabular-nums text-foreground">
        {value.toLocaleString()}
      </p>
      <p className="mt-1.5 truncate text-[11px] text-muted-foreground">{$ui(footnote)}</p>
    </div>
  );
});

interface KpiSummaryProps {
  kpis: AttendanceKpis;
  latestDateLabel: string;
}

export const KpiSummary = memo(function KpiSummary({ kpis, latestDateLabel }: KpiSummaryProps) {
  const $ui = useAppUiText();
  // Four across on desktop, two across on tablet, stacked on the smallest phones.
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard
        label={$ui("Total Employees")}
        value={kpis.totalEmployees}
        icon="ri-group-line"
        tone="neutral"
        footnote="In the selected range"
      />
      <KpiCard
        label={$ui("Present Today")}
        value={kpis.presentToday}
        icon="ri-user-follow-line"
        tone="success"
        footnote={latestDateLabel}
      />
      <KpiCard
        label={$ui("Late Arrivals")}
        value={kpis.lateArrivals}
        icon="ri-time-line"
        tone="warning"
        footnote={latestDateLabel}
      />
      <KpiCard
        label={$ui("Absent Employees")}
        value={kpis.absentEmployees}
        icon="ri-user-unfollow-line"
        tone="destructive"
        footnote={latestDateLabel}
      />
    </div>
  );
});
