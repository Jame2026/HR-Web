import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord, BranchGeofence, OutsideWorkTask, CheckInStep } from "../../types";
import { fmtHM, fmtRecordHours } from "../../selfServiceUtils";
import { ClockGeofenceBanner } from "./ClockGeofenceBanner";

interface Props {
  activeOutsideWork: OutsideWorkTask | null; todayOutsideWork?: OutsideWorkTask | null;
  isCheckedIn: boolean; isCheckedOut: boolean; checkInStep: CheckInStep;
  checkInMessage: string; checkInDistance?: number | null; processing: boolean;
  isShiftEnded?: boolean; isWithinEndGrace?: boolean; rawEarlyMinutes?: number; workEndTime?: string | null;
  branch: BranchGeofence | null; branchLoading: boolean;
  todayRecord: AttendanceRecord | null;
  onRequestClockIn: () => void; onConfirmClockIn?: () => void;
  onClockOut: () => void; onResetCheckInFlow: () => void;
}

function renderCheckInButtonContent(
  isLocatingOrBusy: boolean,
  isDeniedOrError: boolean,
  $ui: ReturnType<typeof useAppUiText>,
) {
  if (isLocatingOrBusy) {
    return (
      <>
        <i className="ri-loader-4-line animate-spin text-base" />
        <span>{$ui("Checking In...")}</span>
      </>
    );
  }
  if (isDeniedOrError) {
    return (
      <>
        <i className="ri-refresh-line text-base" />
        <span>{$ui("Retry Check In")}</span>
      </>
    );
  }
  return (
    <>
      <i className="ri-fingerprint-line text-base" />
      <span>{$ui("Check In")}</span>
    </>
  );
}

function formatDayCompleteSummary(
  todayRecord: AttendanceRecord | null,
  $ui: ReturnType<typeof useAppUiText>,
): string {
  if (todayRecord?.clock_in) {
    return $ui("{{value0}} logged", {
      value0: fmtRecordHours(todayRecord.clock_in, todayRecord.clock_out, todayRecord.hours_worked),
    });
  }
  if (todayRecord?.hours_worked) {
    return $ui("{{value0}} logged", { value0: fmtHM(todayRecord.hours_worked) });
  }
  return $ui("Shift recorded");
}

export const LiveClockActions = memo(function LiveClockActions(props: Readonly<Props>) {
  const $ui = useAppUiText();
  const {
    activeOutsideWork, todayOutsideWork, isCheckedIn, isCheckedOut, checkInStep,
    checkInMessage, checkInDistance, processing,
    isShiftEnded = false, isWithinEndGrace = false, rawEarlyMinutes = 0, workEndTime,
    branch, branchLoading, todayRecord, onRequestClockIn,
    onClockOut, onResetCheckInFlow,
  } = props;

  const currentOutsideTask = todayOutsideWork || activeOutsideWork;
  const hasOutsideToday = !!(currentOutsideTask && currentOutsideTask.work_status !== "checked_out");
  const isDeniedOrError = checkInStep === "denied" || checkInStep === "error";

  return (
    <div className="flex flex-col gap-2 lg:w-72 shrink-0">
      {hasOutsideToday && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 rounded-xl p-3 space-y-2">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
            <p className="text-xs font-bold text-amber-800 dark:text-amber-200 truncate">
              {currentOutsideTask.work_status === "checked_in" ? $ui("Field Work Active") : $ui("Field Work Assigned")}
            </p>
          </div>
          <p className="text-[11.5px] text-amber-900/80 dark:text-slate-300 leading-snug line-clamp-2">{currentOutsideTask.title}</p>
        </div>
      )}

      {!hasOutsideToday && !isCheckedIn && (
        <div className="space-y-2">
          {isDeniedOrError && (
            <ClockGeofenceBanner
              checkInMessage={checkInMessage}
              checkInDistance={checkInDistance}
              branchRadius={branch?.geofence_radius_m || 100}
              onReset={onResetCheckInFlow}
            />
          )}

          <button
            type="button"
            onClick={onRequestClockIn}
            disabled={processing || branchLoading || checkInStep === "locating"}
            className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-[#1E3066] active:bg-[#172554] text-primary-foreground font-bold py-2.5 px-4 rounded-lg text-xs transition-all disabled:opacity-60 cursor-pointer active:scale-98 shadow-sm"
          >
            {renderCheckInButtonContent(processing || checkInStep === "locating", isDeniedOrError, $ui)}
          </button>

          {Boolean(branch?.latitude) && (
            <p className="text-muted-foreground text-[10.5px] text-center truncate flex items-center justify-center gap-1">
              <i className="ri-map-pin-line text-xs text-muted-foreground" />
              <span>{$ui("Within")}{" "}{branch.geofence_radius_m || 100}{$ui("m of")}{" "}{branch.name}</span>
            </p>
          )}
        </div>
      )}

      {isCheckedIn && !isCheckedOut && (
        <div className="space-y-2">
          {isDeniedOrError && (
            <ClockGeofenceBanner
              checkInMessage={checkInMessage}
              checkInDistance={checkInDistance}
              branchRadius={branch?.geofence_radius_m || 100}
              onReset={onResetCheckInFlow}
            />
          )}

          {isShiftEnded ? (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/60 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
              <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                <i className="ri-checkbox-circle-fill text-xs text-emerald-600 dark:text-emerald-400" />
                <span>{$ui("Shift Complete • On Time")}</span>
              </p>
            </div>
          ) : (
            <div className="bg-muted border border-border rounded-lg px-2.5 py-1.5 flex items-center justify-between">
              <p className="text-[11px] font-medium text-foreground flex items-center gap-1.5">
                <i className="ri-time-line text-xs text-primary dark:text-sky-400" />
                <span>{$ui("Shift in Progress • Ends at")}{" "}{workEndTime || "17:00"} {rawEarlyMinutes > 0 ? $ui("({{value0}}m left)", { value0: (rawEarlyMinutes) }) : ""}</span>
              </p>
              {isWithinEndGrace && (
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">{$ui("On-Time Grace")}</span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClockOut}
            disabled={processing || checkInStep === "locating"}
            className={`w-full flex items-center justify-center gap-2 text-primary-foreground font-bold py-2.5 px-4 rounded-lg text-xs transition-all disabled:opacity-60 cursor-pointer active:scale-98 shadow-sm ${
              isShiftEnded
                ? "bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 ring-2 ring-emerald-500/30"
                : "bg-primary hover:bg-[#1E3066] active:bg-[#172554]"
            }`}
          >
            {processing || checkInStep === "locating" ? (
              <><i className="ri-loader-4-line animate-spin text-base" /><span>{$ui("Checking Out...")}</span></>
            ) : (
              <><i className="ri-logout-box-r-line text-base text-primary" /><span>{isShiftEnded ? $ui("Check Out Now") : $ui("Check Out")}</span></>
            )}
          </button>
        </div>
      )}

      {isCheckedOut && (
        <div className="bg-emerald-50 dark:bg-slate-800/90 border border-emerald-200 dark:border-slate-700 rounded-xl px-3.5 py-3 flex items-center gap-2.5 shadow-2xs">
          <i className="ri-checkbox-circle-fill text-emerald-600 dark:text-emerald-400 text-lg shrink-0" />
          <div className="min-w-0">
            <p className="font-bold text-xs text-emerald-900 dark:text-white">{$ui("Day Complete")}</p>
            <p className="text-emerald-700 dark:text-slate-300 text-[11px]">
              {formatDayCompleteSummary(todayRecord, $ui)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
});
