import { memo, useMemo, type ReactNode } from "react";
import type { LeaveRequest } from "../../types";
import { LeaveFilterBar } from "./LeaveFilterBar";
import { LeaveTableView } from "./LeaveTableView";
import { LeaveCardView } from "./LeaveCardView";
import { LeavePagination } from "./LeavePagination";
import { LeaveEmptyState } from "./LeaveEmptyState";
import { useLeaveTypeOptions } from "../../hooks/useLeaveTypeOptions";
import { leaveTypeFilterOptions } from "../../utils/leaveTypeResolver";

interface LeaveRequestsTabContentProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  leaveTypeFilter: string;
  setLeaveTypeFilter: (type: string) => void;
  employeeFilter: string;
  setEmployeeFilter: (employeeId: string) => void;
  employeeOptions: Array<{ value: string; label: string }>;
  dateFrom: string;
  dateTo: string;
  setDateRange: (from: string, to: string) => void;
  buFilter: string;
  setBuFilter: (value: string) => void;
  siteFilter: string;
  setSiteFilter: (value: string) => void;
  divisionFilter: string;
  setDivisionFilter: (value: string) => void;
  positionFilter: string;
  setPositionFilter: (value: string) => void;
  buOptions: string[];
  siteOptions: string[];
  divisions: string[];
  positions: string[];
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
  isHrReviewer?: boolean;
  onRequestLeave: () => void;
  onOpenApprovalModal: (req: LeaveRequest, action: "approved" | "rejected") => void;
  onOpenCancelModal: (req: LeaveRequest) => void;
  onInspectRequest: (req: LeaveRequest) => void;
  onDeleteRequest?: (req: LeaveRequest) => void;
  onBulkDelete?: (ids: string[]) => void;
  onBulkApprove?: (ids: string[]) => void;
  filteredRequests?: LeaveRequest[];
  onToast?: (toast: { type: "success" | "info" | "error"; message: string }) => void;
  /** Export menu, rendered beside the filters so it exports the filtered rows. */
  exportSlot?: ReactNode;
}

export const LeaveRequestsTabContent = memo(function LeaveRequestsTabContent(props: LeaveRequestsTabContentProps) {
  const {
    searchQuery, setSearchQuery, statusFilter, setStatusFilter, leaveTypeFilter, setLeaveTypeFilter,
    employeeFilter, setEmployeeFilter, employeeOptions,
    dateFrom, dateTo, setDateRange,
    pageSize, setPageSize, setPage,
    pagedRows, totalRows, pageStart, pageEnd, safePage, totalPages, canApproveLeave,
    myEmployeeId, myDepartment, actorRole, isSuperAdmin, isBranchAdmin,
    hasRoleApprovalAccess, hasManagerEndorseAccess, hasBuAdminEndorseAccess,
    isHrReviewer,
    onRequestLeave, onOpenApprovalModal, onOpenCancelModal, onInspectRequest,
    onDeleteRequest, filteredRequests,
  } = props;

  // Live leave types drive both the type markers and the type filter, so a type
  // HR creates later shows up with its own colour and Khmer label.
  const leaveTypes = useLeaveTypeOptions();
  const typeFilterOptions = useMemo(
    () => leaveTypeFilterOptions(filteredRequests ?? pagedRows, leaveTypes),
    [filteredRequests, pagedRows, leaveTypes],
  );

  // Page 2 keeps counting where page 1 stopped (21, 22, …).
  const rowOffset = (safePage - 1) * pageSize;

  const viewProps = {
    requests: pagedRows,
    leaveTypes,
    rowOffset,
    canApproveLeave,
    myEmployeeId,
    myDepartment,
    actorRole,
    isSuperAdmin,
    isBranchAdmin,
    hasRoleApprovalAccess,
    hasManagerEndorseAccess,
    hasBuAdminEndorseAccess,
    isHrReviewer,
    onOpenApprovalModal,
    onOpenCancelModal,
    onInspectRequest,
    onDeleteRequest,
  };

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white max-md:rounded-none max-md:border-0 max-md:bg-transparent">
      <div className="border-b border-[#EEF2F6] p-4 max-md:border-0 max-md:p-0">
        <LeaveFilterBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          leaveTypeFilter={leaveTypeFilter}
          setLeaveTypeFilter={setLeaveTypeFilter}
          employeeFilter={employeeFilter}
          setEmployeeFilter={setEmployeeFilter}
          dateFrom={dateFrom}
          dateTo={dateTo}
          setDateRange={setDateRange}
          setPage={setPage}
          leaveTypeOptions={typeFilterOptions}
          employeeOptions={employeeOptions}
          actionSlot={props.exportSlot}
        />
      </div>

      {totalRows === 0 ? (
        <LeaveEmptyState onRequestLeave={onRequestLeave} />
      ) : (
        <>
          <LeaveTableView {...viewProps} />
          <LeaveCardView {...viewProps} />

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
  );
});
