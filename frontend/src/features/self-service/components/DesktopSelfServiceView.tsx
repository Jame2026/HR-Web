import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { PageHeader } from "@/shared/components/ui/PageHeader";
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
    <div className="w-full min-w-0 flex flex-col gap-4 sm:gap-5">
      <PageHeader
        title={$ui("Employee Self-Service")}
        breadcrumbs={[
          { label: "WORKSPACE", href: "/dashboard" },
          { label: "SELF-SERVICE" },
        ]}
        actions={<SelfServiceExportMenu activeTab={activeTab} employee={selectedEmployee} />}
      />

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
              prompt={checkInData.reasonPrompt}
              onSubmit={checkInData.submitAttendanceReason}
              onCancel={checkInData.cancelAttendanceReason}
            />
          )}
        />
      )}

      {/* Geofence and attendance errors */}
      {(checkInData.checkInStep === "denied" || checkInData.checkInStep === "error") && (
        <div role="alert" className="bg-destructive/10 border border-destructive/30 rounded-xl p-3.5 text-xs flex items-start gap-3 shadow-sm">
          <div className="size-8 rounded-lg bg-destructive/15 flex items-center justify-center shrink-0 text-destructive">
            <i className="ri-map-pin-range-line text-lg" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <p className="font-bold text-destructive text-xs uppercase tracking-wide">{checkInData.checkInStep === "denied" ? $ui("Outside Check-In Area") : $ui("Error")}</p>
              <button
                type="button"
                aria-label={$ui("Close")}
                onClick={checkInData.resetCheckInFlow}
                className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>
            <p className="text-sm text-foreground leading-snug mt-1">
              {checkInData.checkInMessage}
            </p>
            {checkInData.checkInDistance != null && (
              <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-destructive/15 text-destructive text-xs font-semibold">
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
