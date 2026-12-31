import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useStatusPreferences } from "./attendanceStatusPreferences";
import { controlStyle } from "./recordAppearance";
import { useSearchParams } from "react-router-dom";
import { memo, useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { RequestActions } from "./RequestActions";
import { DropdownMenuItem } from "@/shared/components/ui/dropdown-menu";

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
  const [params, setParams] = useSearchParams();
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

  const importing = hasAttendanceMenu && params.get("action") === "import";
  const closeImport = (open: boolean) => {
    if (open || !importing) return;
    const next = new URLSearchParams(params);
    next.delete("action");
    setParams(next, { replace: true });
  };

  return (
    <PageHeader
      divider={false}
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
          {activeSubView === "records" && (
            <RequestActions key={String(importing)} label={$ui("Attendance Logs")} showAddIcon={false}
              defaultOpen={importing} onOpenChange={closeImport}>
              {hasAttendanceMenu && (
                <DropdownMenuItem
                  disabled={isSyncing}
                  onSelect={handleSyncClick}
                  className="gap-2.5 px-3.5 py-2 text-xs font-medium"
                >
                  <i className={`ri-refresh-line text-sm text-muted-foreground ${isSyncing ? "animate-spin" : ""}`} aria-hidden="true" />
                  {$ui("Sync From Device")}
                </DropdownMenuItem>
              )}
            </RequestActions>
          )}
          {activeSubView === "time-requests" && (
            <RequestActions>
              {hasTimeRequestMenu && (
                <>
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
                </>
              )}
            </RequestActions>
          )}
        </>
      }
    />
  );
});

