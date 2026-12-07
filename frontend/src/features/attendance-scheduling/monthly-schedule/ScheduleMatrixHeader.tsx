import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface ScheduleMatrixHeaderProps {
  activeTab: "schedules" | "no_schedules";
  setActiveTab: (tab: "schedules" | "no_schedules") => void;
  unscheduledCount: number;
}

export const ScheduleMatrixHeader = memo(function ScheduleMatrixHeader({
  activeTab,
  setActiveTab,
  unscheduledCount,
}: ScheduleMatrixHeaderProps) {
  const $ui = useAppUiText();

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm"
          >
            <i className="ri-calendar-2-line text-xl" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {$ui("Attendance Schedule")}
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {$ui("Manage employee attendance schedule")}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
        >
          <i className="ri-printer-line text-sm" aria-hidden="true" />
          {$ui("Print / Export Schedule")}
        </button>
      </div>

      <div className="mt-4 flex items-center gap-1 border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab("schedules")}
          className={`-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-bold transition-colors ${
            activeTab === "schedules"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <i className="ri-team-line text-sm" aria-hidden="true" />
          {$ui("Scheduled Staff")}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("no_schedules")}
          className={`-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-xs font-bold transition-colors ${
            activeTab === "no_schedules"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <i className="ri-user-unfollow-line text-sm" aria-hidden="true" />
          <span>{$ui("Unscheduled Staff")}</span>
          {unscheduledCount > 0 && (
            <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-bold text-amber-800">
              {unscheduledCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
});
