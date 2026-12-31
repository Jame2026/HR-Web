import { useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "@/components/Toast";
import { uiText } from "@/i18n/ui-text";
import { useAuth, usePermissions } from "@/features/auth";
import { useScheduleTemplates } from "@/features/attendance-scheduling/schedule-templates/useScheduleTemplates";
import { useAttendance } from "./hooks/useAttendance";
import { useAttendanceLogNavigation } from "./hooks/useAttendanceLogNavigation";
import { useAttendancePageNavigation } from "./hooks/useAttendancePageNavigation";
import { useAttendanceTimeRequests } from "./hooks/useAttendanceTimeRequests";
import { useTimeRequestCreationAccess } from "./hooks/useTimeRequestCreationAccess";
import { ShiftCatalog, useShiftsManager } from "./components/shifts-manager/useShiftsManager";
import { StatusStyleProvider } from "./components/StatusStyleProvider";
import { AttendanceHeader } from "./components/AttendanceHeader";
import { AttendanceModals } from "./components/AttendanceModals";
import { AttendanceFullViewOverlay } from "./components/AttendanceFullViewOverlay";
import { AttendancePageContent } from "./components/AttendancePageContent";
import { AttendanceMissionDaysProvider } from "./components/AttendanceMissionDaysProvider";

function reportUnexpectedError() {
  toast(uiText("Error"), uiText("An unexpected error occurred."), "error");
}

export default function AttendancePage() {
  const { user } = useAuth();
  const { can, role, loading: permissionsLoading, isEmployee, isSuperAdmin, isAdmin, isLineManager } = usePermissions();
  const canSyncAttendance = !permissionsLoading && Boolean(role) && !isEmployee &&
    (isSuperAdmin || ((isAdmin || isLineManager) && can("attendance")));
  const attendance = useAttendance();
  const { canCreateSelf, canCreateForMember, canCreateDirect } = useTimeRequestCreationAccess(attendance.data.myEmployee);
  const canEditSchedule = isSuperAdmin || can("shifts");
  const navigation = useAttendancePageNavigation({
    canAttendance: isSuperAdmin || can("attendance"),
    canShifts: canEditSchedule,
    canTimeRequests: isSuperAdmin || can("time-requests") || can("attendance"),
    canCreateSelf,
    canCreateForMember,
    canCreateDirect,
  });
  const {
    searchParams, activeMainTab, activeSubView, isTimeRequestForm,
    isTimeRequestDetailOpen, handleSelectSubView, handleTabChange,
  } = navigation;
  const [, setParams] = useSearchParams();
  const newLog = searchParams.get("action") === "new-log";
  const [localTimeLog, setShowTimeLogForm] = useState(false);
  const showTimeLogForm = newLog || localTimeLog;
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>();
  const scheduleTemplates = useScheduleTemplates(
    activeMainTab === "schedule-templates" ||
    activeMainTab === "attendance" ||
    activeMainTab === "attendance-schedule"
  );
  const shiftsManager = useShiftsManager(
    activeMainTab === "shifts" ||
    activeMainTab === "attendance-schedule" ||
    (activeMainTab === "attendance" && canEditSchedule)
  );
  const {
    canManage, canViewAll, userBranchName, userBranchId,
    selectedRecord, setSelectedRecord, editingRecord, setEditingRecord,
    showLogModal, setShowLogModal, newRecord, setNewRecord,
    data, filters, mutations, handleSaveNewRecord, handleUpdateRecord,
  } = attendance;
  const { fetchData, myEmployee } = data;
  const requests = useAttendanceTimeRequests({
    canViewAll, userBranchId, myEmployee, fetchData, isSuperAdmin, isAdmin, isLineManager,
  });

  const handleOpenTimeLog = useCallback((employeeId?: string) => {
    setSelectedEmployeeId(employeeId);
    setShowTimeLogForm(true);
  }, []);

  const handleViewAttendanceLog = useAttendanceLogNavigation({
    handleTabChange,
    filters,
    data,
    shifts: shiftsManager.shifts,
  });

  const { handleDeleteRecord } = mutations;
  const deleteRecord = useCallback((id: number | string) => {
    handleDeleteRecord(id).catch(reportUnexpectedError);
  }, [handleDeleteRecord]);

  const overlayView = (
    <AttendanceFullViewOverlay
      loading={data.loading}
      hasRecords={data.records.length > 0}
      isPartnerBranchBlocked={data.isPartnerBranchBlocked}
      userBranchName={userBranchName}
      userBranchId={userBranchId}
      showTimeLogForm={showTimeLogForm}
      onCloseTimeLog={() => {
        if (newLog) {
          const next = new URLSearchParams(searchParams);
          next.delete("action");
          setParams(next, { replace: true });
        }
        setShowTimeLogForm(false);
        setSelectedEmployeeId(undefined);
      }}
      employees={data.employees}
      workLocations={data.workLocations}
      timeLogInitialEmployeeId={canViewAll ? selectedEmployeeId : myEmployee?.id}
      canViewAll={canViewAll}
      myEmployee={data.myEmployee}
      onRefreshData={() => { fetchData().catch(reportUnexpectedError); }}
      scheduleTemplates={scheduleTemplates}
      shiftsManager={shiftsManager}
      selectedRecord={selectedRecord}
      onCloseRecordDetail={() => setSelectedRecord(null)}
      onEditRecord={(record) => setEditingRecord(record)}
      onDeleteRecord={deleteRecord}
    />
  );

  const initialLoading = data.loading && data.records.length === 0;
  const editingSchedule = scheduleTemplates.activeFormTemplate !== null || shiftsManager.activeFormShift !== null;
  if (initialLoading || data.isPartnerBranchBlocked || showTimeLogForm || editingSchedule || selectedRecord !== null) {
    return overlayView;
  }

  const timeRequests = activeMainTab === "attendance" && activeSubView === "time-requests";
  const scheduleModule = activeMainTab === "shifts" || activeMainTab === "schedule-templates" || activeMainTab === "attendance-schedule"
    ? activeMainTab : undefined;
  const recordModule = timeRequests ? "timeRequest" : scheduleModule;
  return (
    <AttendanceMissionDaysProvider days={data.missionDays}>
    <ShiftCatalog value={shiftsManager}>
    <StatusStyleProvider key={`${user?.id}:${recordModule}`} userId={user?.id}
      module={recordModule}
      enabled={Boolean(recordModule) || activeSubView === "records"}>
    <div className="attendance-hub min-h-screen bg-background p-3 sm:p-4 lg:p-5 font-sans">
      {activeMainTab === "attendance" && !isTimeRequestForm && !isTimeRequestDetailOpen && filters.activeTab !== "summary" && (
        <AttendanceHeader
          activeMainTab={activeMainTab}
          activeSubView={activeSubView}
          onOpenCreateTimeRequest={canCreateSelf ? () => handleSelectSubView("request") : undefined}
          onOpenCreateTimeRequestFor={canCreateForMember ? () => handleSelectSubView("request-for") : undefined}
          onOpenCreateNewTimeRequest={canCreateDirect ? () => handleSelectSubView("request-new") : undefined}
          canSyncAttendance={canSyncAttendance}
          onSyncFromDevice={requests.handleSyncFromDevice}
          searchValue={filters.searchQuery}
          onSearchChange={filters.setSearchQuery}
        />
      )}

      <AttendancePageContent
        attendance={attendance}
        navigation={navigation}
        requests={requests}
        scheduleTemplates={scheduleTemplates}
        shiftsManager={shiftsManager}
        currentUserId={user?.id}
        isSuperAdmin={isSuperAdmin}
        isAdmin={isAdmin}
        canEditSchedule={canEditSchedule}
        canCreateTimeRequest={canCreateSelf || canCreateForMember || canCreateDirect}
        onOpenTimeLog={handleOpenTimeLog}
        onViewAttendanceLog={handleViewAttendanceLog}
      />

      <AttendanceModals
        selectedRecord={selectedRecord}
        setSelectedRecord={setSelectedRecord}
        editingRecord={editingRecord}
        setEditingRecord={setEditingRecord}
        showLogModal={showLogModal}
        setShowLogModal={setShowLogModal}
        newRecord={newRecord}
        setNewRecord={setNewRecord}
        canManage={canManage}
        employees={data.employees}
        workLocations={data.workLocations}
        myEmployee={data.myEmployee}
        saving={mutations.saving}
        onSaveNewRecord={event => { handleSaveNewRecord(event).catch(reportUnexpectedError); }}
        onUpdateRecord={event => { handleUpdateRecord(event).catch(reportUnexpectedError); }}
        onDeleteRecord={deleteRecord}
      />
    </div>
    </StatusStyleProvider>
    </ShiftCatalog>
    </AttendanceMissionDaysProvider>
  );
}
