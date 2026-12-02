import { memo } from "react";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import type { AttendanceRecord, Employee, WorkLocation } from "../types";
import { AttendanceHeader } from "./AttendanceHeader";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { CreateTimeLogForm } from "./CreateTimeLogForm";
import { CreateScheduleTemplateForm } from "@/features/attendance-scheduling/schedule-templates/CreateScheduleTemplateForm";
import { CreateShiftManagerForm } from "./shifts-manager/CreateShiftManagerForm";
import { ViewTimeLogDetailView } from "./ViewTimeLogDetailView";

interface Props {
  loading: boolean;
  hasRecords: boolean;
  isPartnerBranchBlocked: boolean;
  activeTab?: any;
  dateRangeBounds: any;
  userBranchName?: string;
  userBranchId?: string | null;
  showTimeLogForm: boolean;
  onCloseTimeLog: () => void;
  employees: Employee[];
  workLocations: WorkLocation[];
  timeLogInitialEmployeeId?: string;
  canViewAll: boolean;
  myEmployee: Employee | null;
  onRefreshData: () => void;
  scheduleTemplates: any;
  shiftsManager: any;
  selectedRecord: AttendanceRecord | null;
  onCloseRecordDetail: () => void;
  onEditRecord: (r: AttendanceRecord) => void;
  onDeleteRecord: (id: number | string) => void;
}

export const AttendanceFullViewOverlay = memo(function AttendanceFullViewOverlay({
  loading,
  hasRecords,
  isPartnerBranchBlocked,
  activeTab,
  dateRangeBounds,
  userBranchName,
  userBranchId,
  showTimeLogForm,
  onCloseTimeLog,
  employees,
  workLocations,
  timeLogInitialEmployeeId,
  canViewAll,
  myEmployee,
  onRefreshData,
  scheduleTemplates,
  shiftsManager,
  selectedRecord,
  onCloseRecordDetail,
  onEditRecord,
  onDeleteRecord,
}: Props) {
  if (loading && !hasRecords) {
    return (
      <div className="attendance-hub min-h-screen bg-[#F8F9FB] dark:bg-slate-900">
        <PageLoadingSkeleton />
      </div>
    );
  }

  if (isPartnerBranchBlocked) {
    return (
      <div className="attendance-hub min-h-screen bg-[#F8F9FB] p-5 sm:p-7 lg:p-8 font-sans">
        <AttendanceHeader
          activeTab={activeTab}
          dateRangeBounds={dateRangeBounds}
          canViewAll={false}
          hasEmployee={false}

          onOpenLogModal={() => {}}
        />
        <PartnerBranchPrivacyShield
          moduleName="Time & Attendance"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  if (showTimeLogForm) {
    return (
      <CreateTimeLogForm
        onBack={onCloseTimeLog}
        employees={employees}
        workLocations={workLocations}
        initialEmployeeId={timeLogInitialEmployeeId}
        isEmployeeFixed={!canViewAll && !!myEmployee}
        onSaved={onRefreshData}
        activeBranchId={userBranchId || null}
      />
    );
  }

  if (scheduleTemplates.activeFormTemplate !== null) {
    return (
      <CreateScheduleTemplateForm
        initialData={typeof scheduleTemplates.activeFormTemplate === "object" ? scheduleTemplates.activeFormTemplate : null}
        employees={employees}
        workLocations={workLocations}
        shifts={shiftsManager.shifts}
        onBack={() => scheduleTemplates.setActiveFormTemplate(null)}
        onSave={scheduleTemplates.handleSaveTemplate}
      />
    );
  }

  if (shiftsManager.activeFormShift !== null) {
    return (
      <CreateShiftManagerForm
        initialData={typeof shiftsManager.activeFormShift === "object" ? shiftsManager.activeFormShift : null}
        onBack={() => shiftsManager.setActiveFormShift(null)}
        onSave={shiftsManager.handleSaveShift}
      />
    );
  }

  if (selectedRecord !== null) {
    return (
      <ViewTimeLogDetailView
        record={selectedRecord}
        onBack={onCloseRecordDetail}
        onEdit={(r) => {
          onCloseRecordDetail();
          onEditRecord(r);
        }}
        onDelete={(id) => {
          onCloseRecordDetail();
          onDeleteRecord(id);
        }}
      />
    );
  }

  return null;
});
