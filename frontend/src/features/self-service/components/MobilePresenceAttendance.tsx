import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../types";
import { useCheckInData, type CheckInDataReturn } from "../hooks/useCheckInData";
import { MobileAttendanceHeader } from "./MobileAttendanceHeader";
import { MobileWeeklyStatusCard } from "./MobileWeeklyStatusCard";
import { MobileQuickActions } from "./MobileQuickActions";
import { MobileRecentActivity } from "./MobileRecentActivity";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { AttendanceReasonForm } from "./checkin/AttendanceReasonForm";

interface MobilePresenceAttendanceProps {
  employee: Employee;
  managerName?: string;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  unreadCount?: number;
  pendingLeaveCount?: number;
  checkInData?: CheckInDataReturn;
}

export const MobilePresenceAttendance = memo(function MobilePresenceAttendance(props: MobilePresenceAttendanceProps) {
  if (props.checkInData) {
    return <MobilePresenceAttendanceContent d={props.checkInData} {...props} />;
  }
  return <MobilePresenceAttendanceWithHook {...props} />;
});

function MobilePresenceAttendanceWithHook(props: MobilePresenceAttendanceProps) {
  const employeeName = formatKhmerFullName(props.employee);
  const d = useCheckInData({
    employeeId: props.employee.id,
    employeeName,
  });
  return <MobilePresenceAttendanceContent d={d} {...props} />;
}

function MobilePresenceAttendanceContent({
  setActiveTab,
  d,
}: MobilePresenceAttendanceProps & { d: CheckInDataReturn }) {
  const $ui = useAppUiText();

  const handleMobileClockOut = () => d.handleClockOut();

  return (
    <div className="space-y-4 font-sans text-foreground antialiased">
      {/* Primary attendance action */}
      <MobileAttendanceHeader
        isCheckedIn={d.isCheckedIn}
        isCheckedOut={d.isCheckedOut}
        clockInTime={d.todayRecord?.clock_in}
        clockOutTime={d.todayRecord?.clock_out}
        isOnTimeToCheckout={d.isCheckedIn && !d.isCheckedOut && !!d.isShiftEnded}
        loading={d.loading || d.branchLoading}
        processing={d.processing}
        checkInStep={d.checkInStep}
        onClockOut={handleMobileClockOut}
        onClockIn={d.handleRequestClockIn}
        hasReasonForm={Boolean(d.reasonAction)}
      />
      {d.reasonAction && (
        <AttendanceReasonForm
          key={d.reasonAction}
          action={d.reasonAction}
          processing={d.processing || d.checkInStep === "locating"}
          onSubmit={d.submitAttendanceReason}
          onCancel={d.cancelAttendanceReason}
        />
      )}

      {/* Geofence warning */}
      {(d.checkInStep === "denied" || d.checkInStep === "error") && (
        <div role="alert" className="rounded-xl border-2 border-rose-200 bg-rose-50/40 dark:bg-rose-950/30 dark:border-rose-800/70 p-4 shadow-[0_8px_24px_rgba(225,29,72,0.10)]">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-full bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center shrink-0 text-rose-600 dark:text-rose-400">
              <i className="ri-map-pin-range-fill text-2xl" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-base font-extrabold uppercase tracking-tight text-rose-700 dark:text-rose-300">{d.checkInStep === "denied" ? $ui("Outside Check-In Area") : $ui("Error")}</h4>
                <button
                  type="button"
                  aria-label={$ui("Close")}
                  onClick={d.resetCheckInFlow}
                  className="text-rose-300 hover:text-rose-500 dark:text-rose-400 dark:hover:text-rose-200 cursor-pointer"
                >
                  <i className="ri-close-line text-2xl" />
                </button>
              </div>
              <p className="text-[14px] leading-relaxed text-rose-800 dark:text-rose-200 mt-1">
                {d.checkInMessage}
              </p>
            </div>
          </div>
          {d.checkInDistance != null && (
            <div className="mt-4 flex flex-col sm:flex-row gap-3">
              <div className="flex-1 grid grid-cols-2 divide-x divide-rose-200 dark:divide-rose-800 rounded-2xl bg-rose-100/70 dark:bg-rose-900/40 px-3 py-2.5 text-rose-800 dark:text-rose-200">
                <div className="flex items-center gap-2 pr-3">
                  <i className="ri-map-pin-2-fill text-lg text-rose-700" />
                  <div>
                    <p className="text-xs">{$ui("Current Distance")}</p>
                    <p className="text-lg font-extrabold leading-tight">{d.checkInDistance} m</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pl-3">
                  <i className="ri-focus-3-line text-lg text-rose-700" />
                  <div>
                    <p className="text-xs">{$ui("Allowed Radius")}</p>
                    <p className="text-lg font-extrabold leading-tight">{d.branch?.geofence_radius_m || 100} m</p>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={d.isCheckedIn && !d.isCheckedOut ? handleMobileClockOut : d.handleRequestClockIn}
                disabled={d.processing}
                className="sm:w-40 py-3 px-4 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-2xl text-sm font-extrabold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-60"
              >
                <i className="ri-refresh-line text-lg" />
                <span>{d.isCheckedIn && !d.isCheckedOut ? $ui("Retry Check Out") : $ui("Retry Check-In")}</span>
              </button>
            </div>
          )}
        </div>
      )}

      <MobileWeeklyStatusCard
        timeZone={d.scheduleSettings.timezone}
        records={d.records}
        isCheckedIn={d.isCheckedIn}
        onViewCalendar={() => setActiveTab("attendance")}
      />

      <MobileQuickActions />
      <MobileRecentActivity records={d.records} timeZone={d.scheduleSettings.timezone} />
    </div>
  );
}
