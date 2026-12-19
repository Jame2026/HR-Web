import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useStatusPreferences } from "./attendanceStatusPreferences";
import { controlStyle } from "./recordAppearance";
import { RecordSettingsButton, StatusStyleMenuItem } from "./StatusStyleProvider";
import { memo, useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";

interface AttendanceHeaderProps {
  activeMainTab?: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours";
  activeSubView?: "records" | "time-requests" | "request" | "request-for" | "request-new";
  onOpenCreateTimeRequest?: () => void;
  onOpenCreateTimeRequestFor?: () => void;
  onOpenCreateNewTimeRequest?: () => void;
  canSyncAttendance?: boolean;
  onSyncFromDevice?: () => void | Promise<void>;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
}

export const AttendanceHeader = memo(function AttendanceHeader({
  activeMainTab = "attendance",
  activeSubView = "records",
  onOpenCreateTimeRequest,
  onOpenCreateTimeRequestFor,
  onOpenCreateNewTimeRequest,
  canSyncAttendance = false,
  onSyncFromDevice,
  searchValue = "",
  onSearchChange,
  searchPlaceholder,
}: AttendanceHeaderProps) {
  const $ui = useAppUiText();
  const { filters } = useStatusPreferences();
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncClick = useCallback(() => {
    if (!onSyncFromDevice || isSyncing) return;
    setIsSyncing(true);
    Promise.resolve()
      .then(onSyncFromDevice)
      .catch(() => toast($ui("Sync Failed"), $ui("Failed to sync device records."), "error"))
      .finally(() => setIsSyncing(false));
  }, [$ui, isSyncing, onSyncFromDevice]);

  if (activeMainTab !== "attendance") {
    return null;
  }

  const hasTimeRequestMenu = Boolean(onOpenCreateTimeRequest || onOpenCreateTimeRequestFor || onOpenCreateNewTimeRequest);
  const hasAttendanceMenu = Boolean(canSyncAttendance && onSyncFromDevice);

  return (
    <PageHeader
      title={activeSubView === "time-requests" ? $ui("Time Request") : $ui("Time & Attendance Hub")}
      subtitle={activeSubView === "time-requests" ? $ui("Adjustment Requests") : undefined}
      actionsClassName="max-sm:flex-nowrap"
      actions={
        <>
          {onSearchChange && activeSubView === "records" && (
            <div className="relative min-w-0 flex-1 sm:hidden">
              <i className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={searchValue}
                onChange={(event) => onSearchChange(event.target.value)}
                aria-label={searchPlaceholder ?? $ui("Search name, notes")}
                style={controlStyle(filters)}
                placeholder={filters?.placeholder ?? $ui("Search name, notes")}
                className="h-9 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
              />
            </div>
          )}
          {activeSubView === "time-requests" && !hasTimeRequestMenu && <RecordSettingsButton />}
          {activeSubView === "records" && !hasAttendanceMenu && <RecordSettingsButton />}
          {hasAttendanceMenu && activeSubView === "records" && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="group inline-flex shrink-0 items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2.5 rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer whitespace-nowrap max-sm:px-3"
                >
                  <span>{$ui("Attendance Logs")}</span>
                  <i className="ri-arrow-down-s-line text-xs transition-transform duration-150 group-data-[state=open]:rotate-180" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl p-1">
                <DropdownMenuItem
                  disabled={isSyncing}
                  onSelect={handleSyncClick}
                  className="gap-2.5 px-3.5 py-2 text-xs font-medium"
                >
                  <i className={`ri-refresh-line text-sm text-muted-foreground ${isSyncing ? "animate-spin" : ""}`} aria-hidden="true" />
                  {$ui("Sync From Device")}
                </DropdownMenuItem>
                <StatusStyleMenuItem compact />
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {hasTimeRequestMenu && activeSubView !== "records" && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="group inline-flex shrink-0 items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2.5 rounded-xl text-xs font-bold transition-colors shadow-xs cursor-pointer whitespace-nowrap max-sm:px-3"
                >
                  <span>{$ui("Time Request")}</span>
                  <i className="ri-arrow-down-s-line text-xs transition-transform duration-150 group-data-[state=open]:rotate-180" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-2rem)] rounded-xl">
                {onOpenCreateNewTimeRequest && (
                  <DropdownMenuItem onSelect={onOpenCreateNewTimeRequest}>
                    <i className="ri-add-circle-line text-base text-muted-foreground" aria-hidden="true" />
                    {$ui("Create New Time Request")}
                  </DropdownMenuItem>
                )}
                {onOpenCreateTimeRequest && (
                  <DropdownMenuItem onSelect={onOpenCreateTimeRequest}>
                    <i className="ri-file-add-line text-base text-muted-foreground" aria-hidden="true" />
                    {$ui("Create Time Request")}
                  </DropdownMenuItem>
                )}
                {onOpenCreateTimeRequestFor && (
                  <DropdownMenuItem onSelect={onOpenCreateTimeRequestFor}>
                    <i className="ri-user-shared-line text-base text-muted-foreground" aria-hidden="true" />
                    {$ui("Create Time Request for Member")}
                  </DropdownMenuItem>
                )}
                {activeSubView === "time-requests" && <StatusStyleMenuItem />}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      }
    />
  );
});

