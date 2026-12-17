import { useState, useEffect, useCallback } from "react";
import { useAuth, usePermissions } from "@/features/auth";
import { useScheduleTemplates } from "@/features/attendance-scheduling/schedule-templates/useScheduleTemplates";
import { useAttendance } from "./hooks/useAttendance";
import { useAttendanceLogNavigation } from "./hooks/useAttendanceLogNavigation";
import { useAttendancePageNavigation } from "./hooks/useAttendancePageNavigation";
import { useAttendanceTimeRequests } from "./hooks/useAttendanceTimeRequests";
import { useTimeRequestCreationAccess } from "./hooks/useTimeRequestCreationAccess";
import { useShiftsManager } from "./components/shifts-manager/useShiftsManager";
import { AttendanceHeader } from "./components/AttendanceHeader";
import { AttendanceModals } from "./components/AttendanceModals";
import { AttendanceFullViewOverlay } from "./components/AttendanceFullViewOverlay";
import { AttendancePageContent } from "./components/AttendancePageContent";
import { AttendanceMissionDaysProvider } from "./components/AttendanceMissionDaysProvider";

export default function AttendancePage() {
  const { user } = useAuth();
  const { can, role, loading: permissionsLoading, isEmployee, isSuperAdmin, isAdmin, isLineManager } = usePermissions();
  const canSyncAttendance = !permissionsLoading && Boolean(role) && !isEmployee &&
    (isSuperAdmin || ((isAdmin || isLineManager) && can("attendance")));
  const attendance = useAttendance();
  const { canCreateSelf, canCreateForMember, canCreateDirect } = useTimeRequestCreationAccess(attendance.data.myEmployee);
  const navigation = useAttendancePageNavigation({
    canAttendance: isSuperAdmin || can("attendance"),
    canShifts: isSuperAdmin || can("shifts"),
    canCreateSelf,
    canCreateForMember,
    canCreateDirect,
  });
  const {
    searchParams, activeMainTab, activeSubView, isTimeRequestForm,
    isTimeRequestDetailOpen, handleSelectSubView, handleTabChange,
  } = navigation;
  const [showTimeLogForm, setShowTimeLogForm] = useState(false);
  const [timeLogInitialEmployeeId, setTimeLogInitialEmployeeId] = useState<string | undefined>(undefined);
  const scheduleTemplates = useScheduleTemplates(activeMainTab === "schedule-templates");
  const shiftsManager = useShiftsManager(activeMainTab === "shifts" || activeMainTab === "attendance-schedule");
  const {
    canManage, canViewAll, userBranchName, userBranchId, isFourPunchMode,
    selectedRecord, setSelectedRecord, editingRecord, setEditingRecord,
    showLogModal, setShowLogModal, newRecord, setNewRecord,
    data, filters, metrics, mutations, handleSaveNewRecord, handleUpdateRecord,
  } = attendance;
  const { fetchData, myEmployee } = data;
  const requests = useAttendanceTimeRequests({
    canViewAll, userBranchId, myEmployee, fetchData, isSuperAdmin, isAdmin, isLineManager,
  });

  const handleOpenTimeLog = useCallback((employeeId?: string) => {
    setTimeLogInitialEmployeeId(employeeId || (canViewAll ? undefined : myEmployee?.id));
    setShowTimeLogForm(true);
  }, [canViewAll, myEmployee?.id]);

  useEffect(() => {
    if (searchParams.get("action") === "new-log") handleOpenTimeLog();
  }, [searchParams, handleOpenTimeLog]);

  const handleViewAttendanceLog = useAttendanceLogNavigation({
    handleTabChange,
    filters,
    data,
    shifts: shiftsManager.shifts,
  });

  const overlayView = (
    <AttendanceFullViewOverlay
      loading={data.loading}
      hasRecords={data.records.length > 0}
      isPartnerBranchBlocked={data.isPartnerBranchBlocked}
      activeTab={filters.activeTab}
      dateRangeBounds={filters.dateRangeBounds}
      userBranchName={userBranchName}
      userBranchId={userBranchId}
      showTimeLogForm={showTimeLogForm}
      onCloseTimeLog={() => {
        setShowTimeLogForm(false);
        setTimeLogInitialEmployeeId(undefined);
      }}
      employees={data.employees}
      workLocations={data.workLocations}
      timeLogInitialEmployeeId={timeLogInitialEmployeeId}
      canViewAll={canViewAll}
      myEmployee={data.myEmployee}
      onRefreshData={data.fetchData}
      scheduleTemplates={scheduleTemplates}
      shiftsManager={shiftsManager}
      selectedRecord={selectedRecord}
      onCloseRecordDetail={() => setSelectedRecord(null)}
      onEditRecord={(record) => setEditingRecord(record)}
      onDeleteRecord={mutations.handleDeleteRecord}
    />
  );

  if (data.loading && data.records.length === 0) return overlayView;
  if (data.isPartnerBranchBlocked) return overlayView;
  if (showTimeLogForm) return overlayView;
  if (scheduleTemplates.activeFormTemplate !== null) return overlayView;
  if (shiftsManager.activeFormShift !== null) return overlayView;
  if (selectedRecord !== null) return overlayView;

  return (
    <AttendanceMissionDaysProvider days={data.missionDays}>
    <div className="attendance-hub min-h-screen bg-background p-4 sm:p-7 lg:p-8 font-sans">
      {activeMainTab === "attendance" && !isTimeRequestForm && !isTimeRequestDetailOpen && (
        <AttendanceHeader
          activeTab={filters.activeTab}
          dateRangeBounds={filters.dateRangeBounds}
          canViewAll={canViewAll}
          hasEmployee={!!data.myEmployee}
          onOpenLogModal={() => handleOpenTimeLog()}
          activeMainTab={activeMainTab}
          setActiveMainTab={handleTabChange}
          records={filters.filteredRecords.length > 0 ? filters.filteredRecords : data.records}
          summaries={metrics.employeeSummary || []}
          isFourPunchMode={isFourPunchMode}
          shifts={shiftsManager.shifts}
          activeSubView={activeSubView}
          onSelectSubView={handleSelectSubView}
          onOpenCreateTimeRequest={canCreateSelf ? () => handleSelectSubView("request") : undefined}
          onOpenCreateTimeRequestFor={canCreateForMember ? () => handleSelectSubView("request-for") : undefined}
          onOpenCreateNewTimeRequest={canCreateDirect ? () => handleSelectSubView("request-new") : undefined}
          pendingTimeRequestsCount={requests.pendingTimeRequestsCount}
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
        onSaveNewRecord={handleSaveNewRecord}
        onUpdateRecord={handleUpdateRecord}
        onDeleteRecord={mutations.handleDeleteRecord}
      />
    </div>
    </AttendanceMissionDaysProvider>
  );
}
