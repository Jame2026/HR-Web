import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Employee, AttendanceRecord } from "../types";
import type { CheckInDataReturn } from "../hooks/useCheckInData";
import { ProfileBanner } from "./ProfileBanner";
import { TabsNav } from "./TabsNav";
import { TabContent } from "./TabContent";
import { SelfServiceExportMenu } from "./SelfServiceExportMenu";
import { AttendanceReasonForm } from "./checkin/AttendanceReasonForm";

interface DesktopSelfServiceViewProps {
  selectedEmployee: Employee | null;
  employeeName: string;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  managerName?: string;
  todayAttendance: AttendanceRecord | null;
  quickCheckIn?: boolean;
  quickCheckOut?: boolean;
  checkInData: CheckInDataReturn;
}

export function DesktopSelfServiceView({
  selectedEmployee,
  employeeName,
  activeTab,
  setActiveTab,
  managerName,
  todayAttendance,
  quickCheckIn,
  quickCheckOut,
  checkInData,
}: DesktopSelfServiceViewProps) {
  const $ui = useAppUiText();
  return (
    <div className="w-full min-w-0 space-y-4 sm:space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground uppercase tracking-widest">
            <span>{$ui("WORKSPACE")}</span>
            <span className="text-slate-300 dark:text-foreground">/</span>
            <span className="text-foreground">{$ui("SELF-SERVICE")}</span>
          </div>
          <h1 className="text-2xl font-semibold text-foreground tracking-tight mt-2">{$ui("Employee Self-Service")}</h1>
        </div>

        {/* Export Action */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <SelfServiceExportMenu activeTab={activeTab} employee={selectedEmployee} />
        </div>
      </div>

      {/* Profile Identity Card */}
      {selectedEmployee && (
        <ProfileBanner
          employee={selectedEmployee}
          managerName={managerName}
          todayAttendance={checkInData.todayRecord || todayAttendance}
          onClockIn={checkInData.handleRequestClockIn}
          onClockOut={checkInData.handleClockOut}
          loading={checkInData.loading || checkInData.branchLoading}
          processing={checkInData.processing || checkInData.checkInStep === "locating"}
          reasonForm={checkInData.reasonAction && (
            <AttendanceReasonForm
              key={checkInData.reasonAction}
              action={checkInData.reasonAction}
              processing={checkInData.processing || checkInData.checkInStep === "locating"}
              onSubmit={checkInData.submitAttendanceReason}
              onCancel={checkInData.cancelAttendanceReason}
            />
          )}
        />
      )}

      {/* Geofence and attendance errors */}
      {(checkInData.checkInStep === "denied" || checkInData.checkInStep === "error") && (
        <div role="alert" className="bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-700/60 rounded-xl p-3.5 text-xs flex items-start gap-3 shadow-sm">
          <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center shrink-0 text-rose-600 dark:text-rose-400">
            <i className="ri-map-pin-range-line text-lg" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <p className="font-bold text-rose-900 dark:text-rose-200 text-xs uppercase tracking-wide">{checkInData.checkInStep === "denied" ? $ui("Outside Check-In Area") : $ui("Error")}</p>
              <button
                type="button"
                aria-label={$ui("Close")}
                onClick={checkInData.resetCheckInFlow}
                className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer"
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>
            <p className="text-sm text-rose-700 dark:text-rose-300 leading-snug mt-1">
              {checkInData.checkInMessage}
            </p>
            {checkInData.checkInDistance != null && (
              <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-rose-100/80 dark:bg-rose-900/30 text-rose-800 dark:text-rose-300 text-xs font-semibold">
                <i className="ri-compass-3-line text-xs" />
                <span>{$ui("Current:")}{" "}{checkInData.checkInDistance}{$ui("m (Allowed: max")}{" "}{checkInData.branch?.geofence_radius_m || 100}m)</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab Navigation Strip */}
      <TabsNav activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Tab Content Container */}
      <div id="self-service-content" className="min-w-0 bg-card border border-border rounded-xl shadow-sm p-4 sm:p-6">
        {selectedEmployee && (
          <TabContent
            activeTab={activeTab}
            employee={selectedEmployee}
            employeeName={employeeName}
            quickCheckIn={quickCheckIn}
            quickCheckOut={quickCheckOut}
            checkInData={checkInData}
          />
        )}
      </div>
    </div>
  );
}
