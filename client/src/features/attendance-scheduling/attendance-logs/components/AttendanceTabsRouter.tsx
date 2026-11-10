import { memo, type ComponentProps } from "react";
import { AttendanceScheduleMatrixView } from "@/features/attendance-scheduling/monthly-schedule/AttendanceScheduleMatrixView";
import { ScheduleTemplatesView } from "@/features/attendance-scheduling/schedule-templates/ScheduleTemplatesView";
import { ShiftsListView } from "./shifts-manager/ShiftsListView";
import { WorkingHoursView } from "@/features/attendance-scheduling/working-hours/WorkingHoursView";
import { AttendanceLogsTabView } from "../tabs/AttendanceLogsTabView";

interface Props {
  activeMainTab: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours";
  onTabChange: (tab: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours") => void;
  scheduleTemplates: any;
  shiftsManager: any;
  logsProps: ComponentProps<typeof AttendanceLogsTabView>;
  onViewAttendanceLog?: (target: any) => void;
  slideDirection?: "next" | "prev";
  branches?: Array<{ id: string; name: string }>;
  userBranchId?: string;
  canManage?: boolean;
}

export const AttendanceTabsRouter = memo(function AttendanceTabsRouter({
  activeMainTab,
  onTabChange,
  scheduleTemplates,
  shiftsManager,
  logsProps,
  onViewAttendanceLog,
  slideDirection = "next",
  branches = [],
  userBranchId,
  canManage = true,
}: Props) {
  let content = null;

  if (activeMainTab === "attendance-schedule") {
    content = (
      <AttendanceScheduleMatrixView
        onNavigateToTemplates={() => onTabChange("schedule-templates")}
        onNavigateToShifts={() => onTabChange("shifts")}
        onViewAttendanceLog={onViewAttendanceLog}
      />
    );
  } else if (activeMainTab === "schedule-templates") {
    content = (
      <ScheduleTemplatesView
        templates={scheduleTemplates.templates}
        onCreateNew={() => scheduleTemplates.setActiveFormTemplate("new")}
        onEdit={(t) => scheduleTemplates.setActiveFormTemplate(t)}
        onDelete={scheduleTemplates.handleDeleteTemplate}
        onToggleStatus={scheduleTemplates.handleToggleStatus}
        onDuplicate={scheduleTemplates.handleDuplicateTemplate}
        onNavigateToShifts={() => onTabChange("shifts")}
        onNavigateToLateEarly={() => onTabChange("working-hours")}
      />
    );
  } else if (activeMainTab === "shifts") {
    content = (
      <ShiftsListView
        shifts={shiftsManager.shifts}
        onCreateNew={() => shiftsManager.setActiveFormShift("new")}
        onEdit={(s) => shiftsManager.setActiveFormShift(s)}
        onDelete={shiftsManager.handleDeleteShift}
        onDuplicate={shiftsManager.handleDuplicateShift}
        onNavigateToScheduleTemplates={() => onTabChange("schedule-templates")}
        onNavigateToLateEarly={() => onTabChange("working-hours")}
      />
    );
  } else if (activeMainTab === "working-hours") {
    content = (
      <WorkingHoursView
        branches={branches.length > 0 ? branches : logsProps.branches}
        defaultBranchId={userBranchId}
        canManage={canManage}
        onNavigateToShifts={() => onTabChange("shifts")}
      />
    );
  } else {
    content = <AttendanceLogsTabView {...logsProps} />;
  }

  return (
    <div
      key={activeMainTab}
      className={`w-full max-w-full overflow-x-hidden ${
        slideDirection === "prev" ? "animate-cover-slide-left" : "animate-cover-slide-right"
      }`}
    >
      {content}
    </div>
  );
});
