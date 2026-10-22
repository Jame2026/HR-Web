import { memo } from "react";
import type { LeaveRequest } from "../../types";
import type { LeaveRequestScope, LeaveScopeCount } from "../../types/scope";
import { useLeaveSelection } from "../../hooks/useLeaveSelection";
import { LeaveFilterBar } from "./LeaveFilterBar";
import { LeaveTableView } from "./LeaveTableView";
import { LeaveCardView } from "./LeaveCardView";
import { LeavePagination } from "./LeavePagination";
import { LeaveScopeTabs } from "./LeaveScopeTabs";
import { LeaveSelectionActionBar } from "./LeaveSelectionActionBar";
import { LeaveEmptyState } from "./LeaveEmptyState";

interface LeaveRequestsTabContentProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  leaveTypeFilter: string;
  setLeaveTypeFilter: (type: string) => void;
  departmentFilter: string;
  setDepartmentFilter: (dept: string) => void;
  departments: string[];
  pageSize: number;
  setPageSize: (size: number) => void;
  page: number;
  setPage: (page: number) => void;
  pagedRows: LeaveRequest[];
  totalRows: number;
  pageStart: number;
  pageEnd: number;
  safePage: number;
  totalPages: number;
  canApproveLeave: boolean;
  myEmployeeId: string;
  myDepartment?: string;
  actorRole?: string;
  isSuperAdmin?: boolean;
  isBranchAdmin?: boolean;
  hasRoleApprovalAccess?: boolean;
  hasManagerEndorseAccess?: boolean;
  hasBuAdminEndorseAccess?: boolean;
  onRequestLeave: () => void;
  onOpenApprovalModal: (req: LeaveRequest, action: "approved" | "rejected") => void;
  onOpenCancelModal: (req: LeaveRequest) => void;
  onInspectRequest: (req: LeaveRequest) => void;
  onDeleteRequest?: (req: LeaveRequest) => void;
  onBulkDelete?: (ids: string[]) => void;
  onBulkApprove?: (ids: string[]) => void;
  activeScope?: LeaveRequestScope;
  onSelectScope?: (scope: LeaveRequestScope) => void;
  counts?: LeaveScopeCount;
  canViewOtherRequests?: boolean;
  canReviewAnyRequest?: boolean;
}

export const LeaveRequestsTabContent = memo(function LeaveRequestsTabContent({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  leaveTypeFilter,
  setLeaveTypeFilter,
  departmentFilter,
  setDepartmentFilter,
  departments,
  pageSize,
  setPageSize,
  setPage,
  pagedRows,
  totalRows,
  pageStart,
  pageEnd,
  safePage,
  totalPages,
  canApproveLeave,
  myEmployeeId,
  myDepartment,
  actorRole,
  isSuperAdmin,
  isBranchAdmin,
  hasRoleApprovalAccess,
  hasManagerEndorseAccess,
  hasBuAdminEndorseAccess,
  onRequestLeave,
  onOpenApprovalModal,
  onOpenCancelModal,
  onInspectRequest,
  onDeleteRequest,
  onBulkDelete,
  onBulkApprove,
  activeScope,
  onSelectScope,
  counts,
  canViewOtherRequests = false,
  canReviewAnyRequest = false,
}: LeaveRequestsTabContentProps) {
  const {
    selectedIds,
    handleToggleSelect,
    handleSelectAll,
    handleTriggerBulkDelete,
    handleTriggerBulkApprove,
    handleClearSelection,
  } = useLeaveSelection({
    pagedRows,
    isSuperAdmin,
    onBulkDelete,
    onBulkApprove,
  });

  return (
    <div className="space-y-4">
      {activeScope && onSelectScope && counts && (
        <LeaveScopeTabs
          activeScope={activeScope}
          onSelectScope={onSelectScope}
          counts={counts}
          canViewOtherRequests={canViewOtherRequests}
          canReviewAnyRequest={canReviewAnyRequest}
        />
      )}

      <LeaveFilterBar
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        leaveTypeFilter={leaveTypeFilter}
        setLeaveTypeFilter={setLeaveTypeFilter}
        departmentFilter={departmentFilter}
        setDepartmentFilter={setDepartmentFilter}
        departments={departments}
        pageSize={pageSize}
        setPageSize={setPageSize}
        setPage={setPage}
      />

      <LeaveSelectionActionBar
        selectedCount={selectedIds.size}
        canApproveLeave={canApproveLeave}
        onBulkApprove={onBulkApprove ? handleTriggerBulkApprove : undefined}
        onBulkDelete={onBulkDelete ? handleTriggerBulkDelete : undefined}
        onClear={handleClearSelection}
      />

      <div className="bg-transparent lg:bg-white rounded-3xl lg:border lg:border-gray-200/80 lg:shadow-2xs">
        {totalRows === 0 ? (
          <LeaveEmptyState
            activeScope={activeScope}
            onRequestLeave={onRequestLeave}
          />
        ) : (
          <>
            <LeaveTableView
              requests={pagedRows}
              canApproveLeave={canApproveLeave}
              myEmployeeId={myEmployeeId}
              myDepartment={myDepartment}
              actorRole={actorRole}
              isSuperAdmin={isSuperAdmin}
              isBranchAdmin={isBranchAdmin}
              hasRoleApprovalAccess={hasRoleApprovalAccess}
              hasManagerEndorseAccess={hasManagerEndorseAccess}
              hasBuAdminEndorseAccess={hasBuAdminEndorseAccess}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onSelectAll={handleSelectAll}
              onOpenApprovalModal={onOpenApprovalModal}
              onOpenCancelModal={onOpenCancelModal}
              onInspectRequest={onInspectRequest}
              onDeleteRequest={onDeleteRequest}
            />

            <LeaveCardView
              requests={pagedRows}
              canApproveLeave={canApproveLeave}
              myEmployeeId={myEmployeeId}
              myDepartment={myDepartment}
              actorRole={actorRole}
              isSuperAdmin={isSuperAdmin}
              isBranchAdmin={isBranchAdmin}
              hasRoleApprovalAccess={hasRoleApprovalAccess}
              hasManagerEndorseAccess={hasManagerEndorseAccess}
              hasBuAdminEndorseAccess={hasBuAdminEndorseAccess}
              onOpenApprovalModal={onOpenApprovalModal}
              onOpenCancelModal={onOpenCancelModal}
              onInspectRequest={onInspectRequest}
              onDeleteRequest={onDeleteRequest}
            />

            <LeavePagination
              pageStart={pageStart}
              pageEnd={pageEnd}
              totalRows={totalRows}
              safePage={safePage}
              totalPages={totalPages}
              setPage={setPage}
              pageSize={pageSize}
              setPageSize={setPageSize}
            />
          </>
        )}
      </div>
    </div>
  );
});
