import { memo } from "react";
import { Link } from "react-router-dom";
import type { AttendanceRecord, BranchGeofence, OutsideWorkTask, CheckInStep } from "../../types";
import { fmtHM, fmtRecordHours } from "../../selfServiceUtils";
import { ClockGeofenceBanner } from "./ClockGeofenceBanner";

interface Props {
  activeOutsideWork: OutsideWorkTask | null; todayOutsideWork?: OutsideWorkTask | null;
  isCheckedIn: boolean; isCheckedOut: boolean; checkInStep: CheckInStep;
  checkInMessage: string; checkInDistance?: number | null; processing: boolean;
  notes: string; setNotes: (v: string) => void;
  earlyCheckoutReason: string; setEarlyCheckoutReason: (v: string) => void;
  earlyCheckoutMinutesNow: number; isEarlyCheckoutNow: boolean;
  isShiftEnded?: boolean; isWithinEndGrace?: boolean; rawEarlyMinutes?: number; workEndTime?: string | null;
  branch: BranchGeofence | null; branchLoading: boolean;
  todayRecord: AttendanceRecord | null;
  onRequestClockIn: () => void; onConfirmClockIn?: () => void;
  onClockOut: () => void; onResetCheckInFlow: () => void;
}

export const LiveClockActions = memo(function LiveClockActions(props: Props) {
  const {
    activeOutsideWork, todayOutsideWork, isCheckedIn, isCheckedOut, checkInStep,
    checkInMessage, checkInDistance, processing, notes, setNotes, earlyCheckoutReason,
    setEarlyCheckoutReason, earlyCheckoutMinutesNow, isEarlyCheckoutNow,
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
              {currentOutsideTask.work_status === "checked_in" ? "Field Work Active" : "Field Work Assigned"}
            </p>
          </div>
          <p className="text-[11.5px] text-amber-900/80 dark:text-slate-300 leading-snug line-clamp-2">{currentOutsideTask.title}</p>
          <Link
            to="/working-outside"
            className="w-full flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white font-bold py-2 px-3 rounded-lg text-xs transition-colors cursor-pointer shadow-xs"
          >
            <i className="ri-task-line text-xs" />
            <span>Go to Tasks</span>
          </Link>
        </div>
      )}

      {!hasOutsideToday && !isCheckedIn && (
        <div className="space-y-2">
          {!isDeniedOrError && (
            <div className="space-y-1">
            <label htmlFor="attendance-check-in-note" className="text-xs font-medium text-slate-600 dark:text-slate-300">Check-in note / late arrival reason</label>
            <input
              id="attendance-check-in-note"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Enter a reason if checking in late..."
              maxLength={2000}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#253C7D] transition-all shadow-2xs"
            />
            <p className="text-[11px] text-slate-500">A reason is required after the allowed grace period.</p>
            </div>
          )}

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
            className="w-full flex items-center justify-center gap-2 bg-[#253C7D] hover:bg-[#1E3066] active:bg-[#172554] text-white font-bold py-2.5 px-4 rounded-lg text-xs transition-all disabled:opacity-60 cursor-pointer active:scale-98 shadow-sm"
          >
            {processing || checkInStep === "locating" ? (
              <><i className="ri-loader-4-line animate-spin text-base" /><span>Checking In...</span></>
            ) : isDeniedOrError ? (
              <><i className="ri-refresh-line text-base" /><span>Retry Check In</span></>
            ) : (
              <><i className="ri-fingerprint-line text-base" /><span>Check In</span></>
            )}
          </button>

          {branch?.latitude && (
            <p className="text-slate-500 dark:text-slate-400 text-[10.5px] text-center truncate flex items-center justify-center gap-1">
              <i className="ri-map-pin-line text-xs text-slate-400" />
              <span>Within {branch.geofence_radius_m || 100}m of {branch.name}</span>
            </p>
          )}
        </div>
      )}

      {!hasOutsideToday && isCheckedIn && !isCheckedOut && (
        <div className="space-y-2">
          {isDeniedOrError && (
            <ClockGeofenceBanner
              checkInMessage={checkInMessage}
              checkInDistance={checkInDistance}
              branchRadius={branch?.geofence_radius_m || 100}
              onReset={onResetCheckInFlow}
            />
          )}

          {isEarlyCheckoutNow ? (
            <div className="space-y-1.5">
              <div className="bg-amber-50 dark:bg-amber-500/20 border border-amber-300 dark:border-amber-400/30 rounded-lg px-2.5 py-1.5">
                <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-1">
                  <i className="ri-alarm-warning-line text-xs text-amber-600 dark:text-amber-300 shrink-0" />
                  <span>Early Checkout ({earlyCheckoutMinutesNow}m early)</span>
                </p>
              </div>
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Reason for Early Departure *</span>
                <span className="text-slate-400 text-[10.5px] font-medium">{earlyCheckoutReason.length}/300</span>
              </div>
              <textarea
                value={earlyCheckoutReason}
                onChange={(e) => setEarlyCheckoutReason(e.target.value)}
                rows={2}
                maxLength={300}
                placeholder="Reason for early departure..."
                className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#253C7D] resize-none"
              />
            </div>
          ) : isShiftEnded ? (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/60 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
              <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                <i className="ri-checkbox-circle-fill text-xs text-emerald-600 dark:text-emerald-400" />
                <span>Shift Complete • On Time</span>
              </p>
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
              <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <i className="ri-time-line text-xs text-[#253C7D] dark:text-sky-400" />
                <span>Shift in Progress • Ends at {workEndTime || "17:00"} {rawEarlyMinutes > 0 ? `(${rawEarlyMinutes}m left)` : ""}</span>
              </p>
              {isWithinEndGrace && (
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                  On-Time Grace
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClockOut}
            disabled={processing || checkInStep === "locating" || (isEarlyCheckoutNow && !earlyCheckoutReason.trim())}
            className={`w-full flex items-center justify-center gap-2 text-white font-bold py-2.5 px-4 rounded-lg text-xs transition-all disabled:opacity-60 cursor-pointer active:scale-98 shadow-sm ${
              isShiftEnded
                ? "bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 ring-2 ring-emerald-500/30"
                : "bg-[#253C7D] hover:bg-[#1E3066] active:bg-[#172554]"
            }`}
          >
            {processing || checkInStep === "locating" ? (
              <><i className="ri-loader-4-line animate-spin text-base" /><span>Checking Out...</span></>
            ) : (
              <><i className="ri-logout-box-r-line text-base text-[#29ABE2]" /><span>{isShiftEnded ? "Check Out Now" : "Check Out"}</span></>
            )}
          </button>
        </div>
      )}

      {isCheckedOut && (
        <div className="bg-emerald-50 dark:bg-slate-800/90 border border-emerald-200 dark:border-slate-700 rounded-xl px-3.5 py-3 flex items-center gap-2.5 shadow-2xs">
          <i className="ri-checkbox-circle-fill text-emerald-600 dark:text-emerald-400 text-lg shrink-0" />
          <div className="min-w-0">
            <p className="font-bold text-xs text-emerald-900 dark:text-white">Day Complete</p>
            <p className="text-emerald-700 dark:text-slate-300 text-[11px]">
              {todayRecord?.clock_in
                ? `${fmtRecordHours(todayRecord.clock_in, todayRecord.clock_out, todayRecord.hours_worked)} logged`
                : todayRecord?.hours_worked
                ? `${fmtHM(todayRecord.hours_worked)} logged`
                : "Shift recorded"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
});
