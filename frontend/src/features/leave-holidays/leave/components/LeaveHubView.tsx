import { memo, useEffect } from "react";
import { LeaveHeader } from "./LeaveHeader";
import { LeaveTabsBar } from "./LeaveTabsBar";
import { LeaveRequestsTabContent } from "./requests/LeaveRequestsTabContent";
import { LeaveCalendarTabContent } from "./calendar/LeaveCalendarTabContent";
import { LeaveModalsContainer } from "./modals/LeaveModalsContainer";
import { HolidaysModal } from "@/features/attendance-scheduling";
import type { useLeave } from "../hooks/useLeave";
import { usePermissions } from "@/features/auth";

interface LeaveHubViewProps {
  l: ReturnType<typeof useLeave>;
  canModifyLeaveSettings: boolean;
  onOpenLeaveSettings: () => void;
  onRequestLeaveSelf: () => void;
  onRequestLeaveFor: () => void;
  onDirectCreate: () => void;
  onOpenApprovalModal: (req: any, action: "approved" | "rejected") => void;
  onOpenCancelModal: (req: any) => void;
  showHolidaysModal: boolean;
  setShowHolidaysModal: (show: boolean) => void;
}

export const LeaveHubView = memo(function LeaveHubView({
  l,
  canModifyLeaveSettings,
  onOpenLeaveSettings,
  onRequestLeaveSelf,
  onRequestLeaveFor,
  onDirectCreate,
  onOpenApprovalModal,
  onOpenCancelModal,
  showHolidaysModal,
  setShowHolidaysModal,
}: LeaveHubViewProps) {
  const { can, role } = usePermissions();
  const isSuperAdmin = Boolean(
    l.isSuperAdmin ||
    l.actorRole?.toLowerCase().includes("super admin") ||
    l.actorRole?.toLowerCase().includes("superadmin")
  );
  const canRequests = isSuperAdmin || can("leave") || Boolean(role?.leave_approve);
  const canCalendar = isSuperAdmin || can("leave-calendar");

  useEffect(() => {
    if (!canRequests && l.activeTab === "requests" && canCalendar) {
      l.setActiveTab("calendar");
    } else if (!canCalendar && l.activeTab === "calendar" && canRequests) {
      l.setActiveTab("requests");
    }
  }, [canRequests, canCalendar, l]);

  return (
    <div className="space-y-4 md:space-y-6">
      <LeaveHeader
        onLeaveTodayCount={l.stats.onLeaveToday}
        canManage={l.canManage}
        onOpenHolidaysModal={() => setShowHolidaysModal(true)}
        holidayCount={l.holidays?.length || 0}
        canManageSettings={canModifyLeaveSettings}
        onOpenLeaveSettings={onOpenLeaveSettings}
        onCreateNewLeave={isSuperAdmin ? onDirectCreate : undefined}
        onRequestLeave={onRequestLeaveSelf}
        onRequestLeaveFor={onRequestLeaveFor}
      />

      <LeaveTabsBar
        activeTab={l.activeTab}
        setActiveTab={l.setActiveTab}
        pendingCount={l.stats.pending}
        onLeaveTodayCount={l.stats.onLeaveToday}
        onOpenHolidaysModal={() => setShowHolidaysModal(true)}
        holidayCount={l.holidays?.length || 0}
        isSuperAdmin={isSuperAdmin}
      />

      {l.activeTab === "requests" && (
        <LeaveRequestsTabContent
          searchQuery={l.searchQuery}
          setSearchQuery={l.setSearchQuery}
          statusFilter={l.statusFilter}
          setStatusFilter={l.setStatusFilter}
          leaveTypeFilter={l.leaveTypeFilter}
          setLeaveTypeFilter={l.setLeaveTypeFilter}
          departmentFilter={l.departmentFilter}
          setDepartmentFilter={l.setDepartmentFilter}
          departments={l.departments}
          buFilter={l.buFilter}
          setBuFilter={l.setBuFilter}
          siteFilter={l.siteFilter}
          setSiteFilter={l.setSiteFilter}
          divisionFilter={l.divisionFilter}
          setDivisionFilter={l.setDivisionFilter}
          positionFilter={l.positionFilter}
          setPositionFilter={l.setPositionFilter}
          buOptions={l.buOptions}
          siteOptions={l.siteOptions}
          divisions={l.divisions}
          positions={l.positions}
          pageSize={l.pageSize}
          setPageSize={l.setPageSize}
          page={l.page}
          setPage={l.setPage}
          pagedRows={l.pagedRows}
          totalRows={l.filteredRequests.length}
          pageStart={l.pageStart}
          pageEnd={l.pageEnd}
          safePage={l.safePage}
          totalPages={l.totalPages}
          canApproveLeave={l.canApproveLeave}
          myEmployeeId={l.myEmployee?.id || ""}
          myDepartment={l.myEmployee?.department || ""}
          actorRole={l.actorRole}
          isSuperAdmin={l.isSuperAdmin}
          isBranchAdmin={l.isBranchAdmin}
          hasRoleApprovalAccess={l.hasRoleApprovalAccess ?? (!!l.role?.leave_approve || !!l.role?.is_admin || !!l.isHrReviewer)}
          hasManagerEndorseAccess={!!l.role?.leave_manager_endorse}
          hasBuAdminEndorseAccess={!!l.role?.leave_bu_admin_endorse}
          isHrReviewer={l.isHrReviewer}
          onRequestLeave={onRequestLeaveSelf}
          onOpenApprovalModal={onOpenApprovalModal}
          onOpenCancelModal={onOpenCancelModal}
          onInspectRequest={l.setInspectRequest}
          onDeleteRequest={l.handleDeleteRequest}
          onBulkDelete={l.handleBulkDelete}
          onBulkApprove={l.handleBulkApprove}
          activeScope={l.activeScope}
          onSelectScope={l.onSelectScope}
          counts={l.scopeCounts}
          canViewOtherRequests={l.canViewOtherRequests}
          canReviewAnyRequest={l.canReviewAnyRequest}
          filteredRequests={l.filteredRequests}
          onToast={l.setToast}
        />
      )}

      {l.activeTab === "calendar" && (
        <LeaveCalendarTabContent
          calendarYear={l.calendarYear}
          calendarMonth={l.calendarMonth}
          selectedCalendarDay={l.selectedCalendarDay}
          setSelectedCalendarDay={l.setSelectedCalendarDay}
          calDeptFilter={l.calDeptFilter}
          setCalDeptFilter={l.setCalDeptFilter}
          departments={l.departments}
          calendarDays={l.calendarDays}
          firstDayOfWeek={l.firstDayOfWeek}
          prevMonth={l.prevMonth}
          nextMonth={l.nextMonth}
          todayMonth={l.todayMonth}
          selectedDayDateStr={l.selectedDayDateStr}
          selectedDayLeaves={l.selectedDayLeaves}
          selectedDayHoliday={l.selectedDayHoliday}
          onInspectRequest={l.setInspectRequest}
          onOpenHolidaysModal={() => setShowHolidaysModal(true)}
          holidayCount={l.holidays?.length || 0}
        />
      )}

      <LeaveModalsContainer
        {...l}
        onOpenApprovalModal={onOpenApprovalModal}
        onOpenCancelModal={onOpenCancelModal}
      />

      <HolidaysModal
        isOpen={showHolidaysModal}
        onClose={() => setShowHolidaysModal(false)}
        year={l.holidaysState.year}
        setYear={l.holidaysState.setYear}
        holidays={l.holidaysState.holidays}
        loading={l.holidaysState.loading}
        syncing={l.holidaysState.syncing}
        onSync={l.holidaysState.syncYear}
        onAddHoliday={l.holidaysState.addHoliday}
        onDeleteHoliday={l.holidaysState.removeHoliday}
        canManage={l.canManage}
      />
    </div>
  );
});
