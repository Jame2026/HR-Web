import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { ScheduleActions } from "../ScheduleActions";
import { StatusStyleMenuItem } from "../attendance-logs/components/StatusStyleProvider";
import { DropdownMenuItem } from "@/shared/components/ui/dropdown-menu";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface ScheduleMatrixHeaderProps {
  onCreateNew?: () => void;
  onNavigateToTemplates?: () => void;
  activeTab: "schedules" | "no_schedules";
  setActiveTab: (tab: "schedules" | "no_schedules") => void;
  unscheduledCount: number;
}

export const ScheduleMatrixHeader = memo(function ScheduleMatrixHeader({
  activeTab,
  setActiveTab,
  unscheduledCount,
  onCreateNew,
  onNavigateToTemplates,
}: ScheduleMatrixHeaderProps) {
  const $ui = useAppUiText();

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm sm:flex"
          >
            <i className="ri-calendar-2-line text-xl" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {$ui("Attendance Schedule")}
            </h1>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {$ui("Manage employee attendance schedule")}
            </p>
          </div>
        </div>

        <ScheduleActions
          onCreateNew={onCreateNew}
          settings={
            <>
              {onNavigateToTemplates && (
                <DropdownMenuItem onSelect={onNavigateToTemplates}>
                  <AppIcon className="ri-calendar-line size-4 text-muted-foreground" />
                  {$ui("Schedule Templates")}
                </DropdownMenuItem>
              )}
              <StatusStyleMenuItem />
              <DropdownMenuItem onSelect={() => window.print()}>
                <AppIcon className="ri-printer-line size-4 text-muted-foreground" />
                {$ui("Print / Export Schedule")}
              </DropdownMenuItem>
            </>
          }
        />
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
