import { CreateTimeRequestForView } from "./time-requests/CreateTimeRequestForView";
import { TimeRequestsTableView } from "./time-requests/TimeRequestsTableView";
import { AttendanceTabsRouter } from "./AttendanceTabsRouter";
import { AttendanceDashboard } from "../dashboard/AttendanceDashboard";
import { getTimeRequestCreationRole, type useAttendanceTimeRequests } from "../hooks/useAttendanceTimeRequests";
import type { useAttendance } from "../hooks/useAttendance";
import type { useAttendancePageNavigation } from "../hooks/useAttendancePageNavigation";
import type { useAttendanceLogNavigation } from "../hooks/useAttendanceLogNavigation";
import type { useScheduleTemplates } from "@/features/attendance-scheduling/schedule-templates/useScheduleTemplates";
import type { useShiftsManager } from "./shifts-manager/useShiftsManager";
import { useAttendanceScheduleOverrides } from "../hooks/useAttendanceScheduleOverrides";

interface AttendancePageContentProps {
  attendance: ReturnType<typeof useAttendance>;
  navigation: ReturnType<typeof useAttendancePageNavigation>;
  requests: ReturnType<typeof useAttendanceTimeRequests>;
  scheduleTemplates: ReturnType<typeof useScheduleTemplates>;
  shiftsManager: ReturnType<typeof useShiftsManager>;
  currentUserId?: string;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  canEditSchedule: boolean;
  canCreateTimeRequest: boolean;
  onOpenTimeLog: (employeeId?: string) => void;
  onViewAttendanceLog: ReturnType<typeof useAttendanceLogNavigation>;
}

export function AttendancePageContent({
  attendance, navigation, requests, scheduleTemplates, shiftsManager,
  currentUserId, isSuperAdmin, isAdmin, canEditSchedule, canCreateTimeRequest, onOpenTimeLog, onViewAttendanceLog,
}: Readonly<AttendancePageContentProps>) {
  const { data, filters, mutations, todayYMD, userBranchId, canManage, isFourPunchMode, holidays, setSelectedRecord, setEditingRecord } = attendance;
  const { activeMainTab, activeSubView, isTimeRequestForm, handleSelectSubView, handleTabChange, slideDirection, setIsTimeRequestDetailOpen } = navigation;
  const { timeRequests, timeRequestsLoading, loadTimeRequests, handleApproveTimeRequest, handleRejectTimeRequest, handleDeleteTimeRequest, setFilteredTimeRequests } = requests;
  const { scheduleOverrides, availableShifts, updateScheduleOverride } = useAttendanceScheduleOverrides({
    shifts: shiftsManager.catalogShifts,
    templates: scheduleTemplates.templates,
    overrides: data.scheduleOverrides,
    setScheduleOverrides: data.setScheduleOverrides,
  });

  if (activeMainTab === "attendance" && isTimeRequestForm) {
    const actorName = data.myEmployee ? (data.myEmployee.display_name || `${data.myEmployee.first_name} ${data.myEmployee.last_name}`) : "HR Administrator";
    return (
      <CreateTimeRequestForView
        key={activeSubView}
        autoApprove={isSuperAdmin && activeSubView === "request-new"}
        mode={activeSubView === "request" ? "self" : "for-employee"}
        currentEmployee={data.myEmployee}
        employees={data.employees}
        workLocations={data.workLocations}
        branches={data.branches}
        divisions={data.divisions}
        departments={data.depts}
        positions={data.positions}
        employeeTypes={data.employeeTypes}
        employeeLevels={data.employeeLevels}
        currentUserId={currentUserId}
        actorName={actorName}
        actorRole={getTimeRequestCreationRole(isSuperAdmin, isAdmin)}
        onBack={() => handleSelectSubView("time-requests")}
        onSuccess={() => {
          loadTimeRequests();
          if (activeSubView === "request-new") data.fetchData();
          handleSelectSubView("time-requests");
        }}
        allRecords={data.records}
      />
    );
  }

  if (activeMainTab === "attendance" && activeSubView === "time-requests") {
    return (
      <TimeRequestsTableView
        requests={timeRequests}
        loading={timeRequestsLoading}
        currentEmployee={data.myEmployee}
        employees={data.employees}
        isSuperAdmin={isSuperAdmin}
        onApprove={handleApproveTimeRequest}
        onReject={handleRejectTimeRequest}
        onDelete={handleDeleteTimeRequest}
        onRefresh={loadTimeRequests}
        onCreateNewRequest={() => handleSelectSubView("request")}
        canCreateTimeRequest={canCreateTimeRequest}
        onFilteredRequestsChange={setFilteredTimeRequests}
        branches={data.branches}
        workLocations={data.workLocations}
        divisions={data.divisions}
        departments={data.depts}
        positions={data.positions}
        employeeTypes={data.employeeTypes}
        employeeLevels={data.employeeLevels}
        onDetailViewChange={setIsTimeRequestDetailOpen}
      />
    );
  }

  if (activeMainTab === "attendance" && filters.activeTab === "summary") {
    // Opening the log from the dashboard shows the chosen day, or the whole list.
    const viewLog = (date?: string) => {
      filters.setActiveTab("records");
      if (!date) return;
      filters.setFilterDatePreset("single_date");
      filters.setSingleDate(date);
      filters.setFromDate(date);
      filters.setToDate(date);
      filters.setPage(1);
    };
    return (
      <AttendanceDashboard
        records={data.records}
        employees={data.employees}
        targetBranch={data.targetBranch}
        onRefresh={() => { void data.fetchData({ force: true }); }}
        onViewLog={viewLog}
      />
    );
  }

  return (
    <AttendanceTabsRouter
      activeMainTab={activeMainTab}
      onTabChange={handleTabChange}
      scheduleTemplates={scheduleTemplates}
      shiftsManager={shiftsManager}
      onViewAttendanceLog={onViewAttendanceLog}
      slideDirection={slideDirection}
      branches={data.branches}
      userBranchId={userBranchId}
      canManage={canManage}
      logsProps={{
        filters,
        employees: data.employees,
        workLocations: data.workLocations,
        branches: data.branches,
        divisions: data.divisions,
        departments: data.depts,
        positions: data.positions,
        employeeTypes: data.employeeTypes,
        employeeLevels: data.employeeLevels,
        todayYMD,
        canManage,
        isFourPunchMode,
        holidays,
        shifts: shiftsManager.catalogShifts,
        scheduleTemplates: scheduleTemplates.templates,
        scheduleOverrides,
        availableShifts,
        canEditSchedule,
        onScheduleOverride: updateScheduleOverride,
        onSelectRecord: setSelectedRecord,
        onEditRecord: setEditingRecord,
        onDeleteRecord: mutations.handleDeleteRecord,
        onOpenTimeLog,
      }}
    />
  );
}
