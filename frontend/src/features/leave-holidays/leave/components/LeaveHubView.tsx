import { memo } from "react";
import { LeaveHeader } from "./LeaveHeader";
import { LeaveExportMenu } from "./LeaveExportMenu";
import { LeaveRequestsTabContent } from "./requests/LeaveRequestsTabContent";
import { LeaveModalsContainer } from "./modals/LeaveModalsContainer";
import { HolidaysModal } from "@/features/attendance-scheduling";
import type { useLeave } from "../hooks/useLeave";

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
  const isSuperAdmin = Boolean(
    l.isSuperAdmin ||
    l.actorRole?.toLowerCase().includes("super admin") ||
    l.actorRole?.toLowerCase().includes("superadmin")
  );

  return (
    <div className="space-y-4 md:space-y-6">
      <LeaveHeader
        requestCount={l.filteredRequests.length}
        exportSlot={
          <LeaveExportMenu
            filteredRequests={l.filteredRequests}
            onToast={l.setToast}
          />
        }
        canManage={l.canManage}
        onOpenHolidaysModal={() => setShowHolidaysModal(true)}
        canManageSettings={canModifyLeaveSettings}
        onOpenLeaveSettings={onOpenLeaveSettings}
        onCreateNewLeave={isSuperAdmin ? onDirectCreate : undefined}
        onRequestLeave={onRequestLeaveSelf}
        onRequestLeaveFor={onRequestLeaveFor}
      />

      <LeaveRequestsTabContent
        searchQuery={l.searchQuery}
        setSearchQuery={l.setSearchQuery}
        statusFilter={l.statusFilter}
        setStatusFilter={l.setStatusFilter}
        leaveTypeFilter={l.leaveTypeFilter}
        setLeaveTypeFilter={l.setLeaveTypeFilter}
        employeeFilter={l.employeeFilter}
        setEmployeeFilter={l.setEmployeeFilter}
        employeeOptions={l.employeeOptions}
        dateFrom={l.dateFrom}
        dateTo={l.dateTo}
        setDateRange={l.setDateRange}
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
        filteredRequests={l.filteredRequests}
        onToast={l.setToast}
      />

      <LeaveModalsContainer
        {...l}
        onOpenApprovalModal={onOpenApprovalModal}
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
