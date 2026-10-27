import type { Employee, AttendanceRecord } from "../types";
import type { CheckInDataReturn } from "../hooks/useCheckInData";
import { ProfileBanner } from "./ProfileBanner";
import { TabsNav } from "./TabsNav";
import { TabContent } from "./TabContent";
import { SelfServiceExportMenu } from "./SelfServiceExportMenu";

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
  return (
    <div className="hidden md:block max-w-6xl mx-auto space-y-4 sm:space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
            <span>WORKSPACE</span>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span className="text-slate-600 dark:text-slate-400">SELF-SERVICE</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-0.5">
            Employee Self-Service
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
            Personal hub for payslips, leave requests, attendance logs, and benefits
          </p>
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
          processing={checkInData.processing || checkInData.checkInStep === "locating"}
        />
      )}

      {/* Desktop 100m Geofence Warning Banner if Outside */}
      {(checkInData.checkInStep === "denied" || checkInData.checkInStep === "error") && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-700/60 rounded-xl p-3.5 text-xs flex items-start gap-3 shadow-sm">
          <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center shrink-0 text-rose-600 dark:text-rose-400">
            <i className="ri-map-pin-range-line text-lg" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <p className="font-bold text-rose-900 dark:text-rose-200 text-xs uppercase tracking-wide">
                Outside 100m Building Area
              </p>
              <button
                type="button"
                onClick={checkInData.resetCheckInFlow}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>
            <p className="text-[12px] text-rose-700 dark:text-rose-300 leading-snug mt-1">
              {checkInData.checkInMessage}
            </p>
            {checkInData.checkInDistance != null && (
              <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-rose-100/80 dark:bg-rose-900/30 text-rose-800 dark:text-rose-300 text-[11px] font-semibold">
                <i className="ri-compass-3-line text-xs" />
                <span>Current: {checkInData.checkInDistance}m (Allowed: max {checkInData.branch?.geofence_radius_m || 100}m)</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab Navigation Strip */}
      <TabsNav activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Tab Content Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-2xs p-4 sm:p-6">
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
