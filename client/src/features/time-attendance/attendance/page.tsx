import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useAttendance } from "./hooks/useAttendance";
import { AttendanceHeader } from "./components/AttendanceHeader";
import { AttendanceModals } from "./components/AttendanceModals";
import { useScheduleTemplates } from "./components/schedule-templates/useScheduleTemplates";
import { useShiftsManager } from "./components/shifts-manager/useShiftsManager";
import { AttendanceTabsRouter } from "./components/AttendanceTabsRouter";
import { AttendanceFullViewOverlay } from "./components/AttendanceFullViewOverlay";
import { useAttendanceLogNavigation } from "./hooks/useAttendanceLogNavigation";
import { usePermissions } from "@/hooks/usePermissions";
import { useAuth } from "@/context/AuthContext";
import { useCanCreateTimeRequest } from "./hooks/useCanCreateTimeRequest";
import { TimeRequestsTableView } from "./components/time-requests/TimeRequestsTableView";
import { CreateTimeRequestForView } from "./components/time-requests/CreateTimeRequestForView";
import { fetchTimeRequests, approveTimeRequest, rejectTimeRequest, deleteTimeRequest } from "./services/timeRequestService";
import type { TimeRequest } from "./types";
import { toast } from "@/components/Toast";

const MAIN_TAB_ORDER = ["attendance", "attendance-schedule", "schedule-templates", "shifts", "working-hours"] as const;
function getMainTabIndex(tab: string): number {
  const idx = MAIN_TAB_ORDER.indexOf(tab as any);
  return idx >= 0 ? idx : 0;
}

export default function AttendancePage() {
  const { user } = useAuth();
  const { can, isSuperAdmin, isAdmin, isLineManager } = usePermissions();
  const canCreateTimeRequest = useCanCreateTimeRequest();
  const canAttendance = isSuperAdmin || can("attendance");
  const canShifts = isSuperAdmin || can("shifts");

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab");
  const requestedTab =
    rawTab === "attendance-schedule" || rawTab === "schedule-templates" || rawTab === "shifts" || rawTab === "working-hours"
      ? rawTab
      : "attendance";

  let activeMainTab: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours" = requestedTab;
  if (requestedTab === "attendance" && !canAttendance && canShifts) {
    activeMainTab = "attendance-schedule";
  } else if (requestedTab !== "attendance" && !canShifts && canAttendance) {
    activeMainTab = "attendance";
  }

  const tabIdx = getMainTabIndex(activeMainTab);
  const prevTabIdxRef = useRef(tabIdx);
  const [slideDirection, setSlideDirection] = useState<"next" | "prev">("next");

  useEffect(() => {
    if (tabIdx > prevTabIdxRef.current) {
      setSlideDirection("next");
    } else if (tabIdx < prevTabIdxRef.current) {
      setSlideDirection("prev");
    }
    prevTabIdxRef.current = tabIdx;
  }, [tabIdx]);

  const [showTimeLogForm, setShowTimeLogForm] = useState(false);
  const [timeLogInitialEmployeeId, setTimeLogInitialEmployeeId] = useState<string | undefined>(undefined);

  const viewParam = searchParams.get("view");
  const requestedSubView = viewParam === "time-requests" || viewParam === "request" || viewParam === "request-for"
    ? viewParam : "records";
  const activeSubView = (requestedSubView === "request" || requestedSubView === "request-for") && !canCreateTimeRequest
    ? "time-requests" : requestedSubView;
  const isTimeRequestForm = activeSubView === "request" || activeSubView === "request-for";
  const [timeRequests, setTimeRequests] = useState<TimeRequest[]>([]);
  const [filteredTimeRequests, setFilteredTimeRequests] = useState<TimeRequest[] | null>(null);
  const [isTimeRequestDetailOpen, setIsTimeRequestDetailOpen] = useState(false);
  const [timeRequestsLoading, setTimeRequestsLoading] = useState(false);

  const scheduleTemplates = useScheduleTemplates(activeMainTab === "schedule-templates");
  const shiftsManager = useShiftsManager(activeMainTab === "shifts" || activeMainTab === "attendance-schedule");

  const {
    canManage, canViewAll,
    todayYMD, userBranchName, userBranchId, isFourPunchMode,
    selectedRecord, setSelectedRecord, editingRecord, setEditingRecord,
    showLogModal, setShowLogModal, newRecord, setNewRecord,
    myTodayRecord, data, filters, metrics, mutations,
    holidays, holidaysState,
    handleSaveNewRecord, handleUpdateRecord,
  } = useAttendance();
<<<<<<< HEAD
  const { fetchData, myEmployee } = data;
=======
  const { fetchData: refreshAttendance } = data;
>>>>>>> c1e7d4fb (fix code)

  const loadTimeRequests = useCallback(async () => {
    setTimeRequestsLoading(true);
    try {
      const dataReqs = await fetchTimeRequests({
        branchId: canViewAll ? undefined : userBranchId,
      });
      setTimeRequests(dataReqs);
    } catch (err) {
      console.error("Failed to load time requests:", err);
    } finally {
      setTimeRequestsLoading(false);
    }
  }, [canViewAll, userBranchId]);

  useEffect(() => {
    loadTimeRequests();
  }, [loadTimeRequests]);

  const handleSelectSubView = useCallback((v: "records" | "time-requests" | "request" | "request-for") => {
    setIsTimeRequestDetailOpen(false);
    if ((v === "request" || v === "request-for") && !canCreateTimeRequest) {
      toast("Access Denied", "Employees cannot create Time Requests. Please contact HR.", "error");
      return;
    }
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (v === "time-requests" || v === "request" || v === "request-for") {
        next.set("view", v);
        next.delete("tab");
      } else {
        next.delete("view");
      }
      return next;
    });
  }, [setSearchParams, canCreateTimeRequest]);

  useEffect(() => {
    const handleNavEvent = (e: any) => {
      const targetView = e.detail || (new URLSearchParams(window.location.search).get("view") || "records");
      if (targetView === "time-requests" || targetView === "records" || targetView === "request" || targetView === "request-for") {
        handleSelectSubView(targetView);
      }
    };
    window.addEventListener("navigate-attendance-view", handleNavEvent);
    return () => {
      window.removeEventListener("navigate-attendance-view", handleNavEvent);
    };
  }, [handleSelectSubView]);

  const handleSyncFromDevice = useCallback(async () => {
    toast("Syncing Device Logs", "Fetching latest attendance entries and biometric records...", "info");
    try {
<<<<<<< HEAD
      await fetchData();
=======
      await refreshAttendance();
>>>>>>> c1e7d4fb (fix code)
      await loadTimeRequests();
      toast("Sync Complete", "Attendance records and time requests are up to date.", "success");
    } catch (err: any) {
      toast("Sync Failed", err.message || "Failed to sync device records.", "error");
    }
<<<<<<< HEAD
  }, [fetchData, loadTimeRequests]);
=======
  }, [refreshAttendance, loadTimeRequests]);
>>>>>>> c1e7d4fb (fix code)

  const pendingTimeRequestsCount = useMemo(() => {
    return timeRequests.filter((r) => r.status === "pending").length;
  }, [timeRequests]);

  const handleApproveTimeRequest = useCallback(async (req: TimeRequest) => {
    const approver = myEmployee;
    const approverName = approver ? (approver.display_name || `${approver.first_name} ${approver.last_name}`) : "Administrator";
    const approverId = approver?.id || "system-admin";
    const actorRole = isSuperAdmin ? "super_admin" : isAdmin ? "admin" : isLineManager ? "line_manager" : "supervisor";

    await approveTimeRequest({
      request: req,
      approverEmployeeId: approverId,
      approverName,
      actorRole,
    });

    await loadTimeRequests();
<<<<<<< HEAD
    await fetchData();
  }, [myEmployee, isSuperAdmin, isAdmin, isLineManager, loadTimeRequests, fetchData]);
=======
    await refreshAttendance();
  }, [data.myEmployee, isSuperAdmin, isAdmin, isLineManager, loadTimeRequests, refreshAttendance]);
>>>>>>> c1e7d4fb (fix code)

  const handleRejectTimeRequest = useCallback(async (requestId: string, reason: string) => {
    const approver = myEmployee;
    const approverName = approver ? (approver.display_name || `${approver.first_name} ${approver.last_name}`) : "Administrator";
    const approverId = approver?.id || "system-admin";
    const actorRole = isSuperAdmin ? "super_admin" : isAdmin ? "admin" : isLineManager ? "line_manager" : "supervisor";

    await rejectTimeRequest({
      requestId,
      approverEmployeeId: approverId,
      rejectionReason: reason,
      approverName,
      actorRole,
    });

    await loadTimeRequests();
  }, [myEmployee, isSuperAdmin, isAdmin, isLineManager, loadTimeRequests]);

  const handleDeleteTimeRequest = useCallback(async (requestId: string) => {
    setTimeRequests((prev) => (prev ? prev.filter((r) => r.id !== requestId) : []));
    const actor = myEmployee;
    const actorName = actor ? (actor.display_name || `${actor.first_name} ${actor.last_name}`) : "Administrator";
    const actorRole = isSuperAdmin ? "super_admin" : "admin";

    await deleteTimeRequest({
      requestId,
      actorName,
      actorRole,
    });
  }, [myEmployee, isSuperAdmin]);

  const handleOpenTimeLog = useCallback((empId?: string) => {
    setTimeLogInitialEmployeeId(empId || (canViewAll ? undefined : myEmployee?.id));
    setShowTimeLogForm(true);
  }, [canViewAll, myEmployee?.id]);

  useEffect(() => {
    if (searchParams.get("action") === "new-log") handleOpenTimeLog();
  }, [searchParams, handleOpenTimeLog]);

  const handleTabChange = useCallback((tab: "attendance" | "attendance-schedule" | "schedule-templates" | "shifts" | "working-hours") => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tab === "attendance") {
        next.delete("tab");
      } else {
        next.set("tab", tab);
      }
      return next;
    });
  }, [setSearchParams]);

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
      currentTime={data.currentTime}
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
      onRefreshData={refreshAttendance}
      scheduleTemplates={scheduleTemplates}
      shiftsManager={shiftsManager}
      selectedRecord={selectedRecord}
      onCloseRecordDetail={() => setSelectedRecord(null)}
      onEditRecord={(r) => setEditingRecord(r)}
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
    <div className="attendance-hub min-h-screen bg-[#F8F9FB] p-5 sm:p-7 lg:p-8 font-sans">
      {activeMainTab === "attendance" && !isTimeRequestForm && !isTimeRequestDetailOpen && (
        <AttendanceHeader
          currentTime={data.currentTime}
          activeTab={filters.activeTab}
          dateRangeBounds={filters.dateRangeBounds}
          canViewAll={canViewAll}
          hasEmployee={!!data.myEmployee}
          onExportCSV={filters.handleExportCSV}
          onOpenLogModal={() => handleOpenTimeLog()}
          activeMainTab={activeMainTab}
          setActiveMainTab={handleTabChange}
          records={filters.filteredRecords.length > 0 ? filters.filteredRecords : data.records}
          summaries={metrics.employeeSummary || []}
          isFourPunchMode={isFourPunchMode}
          shifts={shiftsManager.shifts}
          activeSubView={activeSubView}
          onSelectSubView={handleSelectSubView}
          onOpenCreateTimeRequest={() => handleSelectSubView("request")}
          onOpenCreateTimeRequestFor={() => handleSelectSubView("request-for")}
          pendingTimeRequestsCount={pendingTimeRequestsCount}
          canManageTimeRequests={canCreateTimeRequest}
          onSyncFromDevice={handleSyncFromDevice}
          timeRequests={filteredTimeRequests ?? timeRequests}
        />
      )}

      {activeMainTab === "attendance" && isTimeRequestForm ? (
        <CreateTimeRequestForView
          key={activeSubView}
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
          currentUserId={user?.id}
          actorName={data.myEmployee ? (data.myEmployee.display_name || `${data.myEmployee.first_name} ${data.myEmployee.last_name}`) : "HR Administrator"}
          actorRole={isSuperAdmin ? "super_admin" : isAdmin ? "admin" : "hr_admin"}
          onBack={() => handleSelectSubView("time-requests")}
          onSuccess={() => {
            loadTimeRequests();
            handleSelectSubView("time-requests");
          }}
          allRecords={data.records}
        />
      ) : activeMainTab === "attendance" && activeSubView === "time-requests" ? (
        <TimeRequestsTableView
          requests={timeRequests}
          loading={timeRequestsLoading}
          currentEmployee={data.myEmployee}
          employees={data.employees}
          isAdmin={isAdmin}
          isSuperAdmin={isSuperAdmin}
          isLineManager={isLineManager}
          onApprove={handleApproveTimeRequest}
          onReject={handleRejectTimeRequest}
          onDelete={handleDeleteTimeRequest}
          onRefresh={loadTimeRequests}
          onCreateNewRequest={() => handleSelectSubView("request")}
          canCreateTimeRequest={canCreateTimeRequest}
          onFilteredRequestsChange={setFilteredTimeRequests}
          onBackToAttendanceLogs={() => handleSelectSubView("records")}
          branches={data.branches}
          workLocations={data.workLocations}
          divisions={data.divisions}
          departments={data.depts}
          positions={data.positions}
          employeeTypes={data.employeeTypes}
          employeeLevels={data.employeeLevels}
          shifts={shiftsManager.shifts}
          scheduleTemplates={scheduleTemplates.templates}
          onDetailViewChange={setIsTimeRequestDetailOpen}
        />
      ) : (
        <AttendanceTabsRouter
          activeMainTab={activeMainTab}
          onTabChange={handleTabChange}
          scheduleTemplates={scheduleTemplates}
          shiftsManager={shiftsManager}
          onViewAttendanceLog={handleViewAttendanceLog}
          slideDirection={slideDirection}
          branches={data.branches}
          userBranchId={userBranchId}
          canManage={canManage}
          logsProps={{
            myEmployee: data.myEmployee,
            myTodayRecord,
            todayHoliday: holidaysState.todayHoliday,
            metrics,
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
            shifts: shiftsManager.shifts,
            scheduleTemplates: scheduleTemplates.templates,
            totalRecordsCount: data.records.length,
            onSelectRecord: setSelectedRecord,
            onEditRecord: setEditingRecord,
            onDeleteRecord: mutations.handleDeleteRecord,
            onOpenTimeLog: handleOpenTimeLog,
            onRebuildBiometric: mutations.handleRebuildBiometric,
          }}
        />
      )}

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
  );
}
