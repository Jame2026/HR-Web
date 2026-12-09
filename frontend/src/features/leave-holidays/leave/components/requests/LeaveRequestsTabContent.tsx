import { memo, useMemo } from "react";
import type { LeaveRequest } from "../../types";
import { useLeaveSelection } from "../../hooks/useLeaveSelection";
import { LeaveFilterBar } from "./LeaveFilterBar";
import { LeaveTableView } from "./LeaveTableView";
import { LeaveCardView } from "./LeaveCardView";
import { LeavePagination } from "./LeavePagination";
import { LeaveSelectionActionBar } from "./LeaveSelectionActionBar";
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
}

export const LeaveRequestsTabContent = memo(function LeaveRequestsTabContent(props: LeaveRequestsTabContentProps) {
  const {
    searchQuery, setSearchQuery, statusFilter, setStatusFilter, leaveTypeFilter, setLeaveTypeFilter,
    employeeFilter, setEmployeeFilter, employeeOptions,
    dateFrom, dateTo, setDateRange,
    buFilter, setBuFilter, siteFilter, setSiteFilter, divisionFilter, setDivisionFilter,
    positionFilter, setPositionFilter, buOptions, siteOptions, divisions, positions,
    pageSize, setPageSize, page: _p, setPage,
    pagedRows, totalRows, pageStart, pageEnd, safePage, totalPages, canApproveLeave,
    myEmployeeId, myDepartment, actorRole, isSuperAdmin, isBranchAdmin,
    hasRoleApprovalAccess, hasManagerEndorseAccess, hasBuAdminEndorseAccess,
    isHrReviewer,
    onRequestLeave, onOpenApprovalModal, onOpenCancelModal, onInspectRequest,
    onDeleteRequest, onBulkDelete, onBulkApprove,
    filteredRequests, onToast,
  } = props;

  const canAdminBulkDelete = Boolean(isSuperAdmin || isBranchAdmin);

  // Live leave types drive both the badges and the type filter, so a type HR creates
  // later shows up with its own colour and label without a code change.
  const leaveTypes = useLeaveTypeOptions();
  const typeFilterOptions = useMemo(
    () => leaveTypeFilterOptions(props.filteredRequests ?? props.pagedRows, leaveTypes),
    [props.filteredRequests, props.pagedRows, leaveTypes],
  );

  const {
    selectedIds, handleToggleSelect, handleSelectAll,
    handleTriggerBulkDelete, handleTriggerBulkApprove, handleClearSelection,
  } = useLeaveSelection({
    pagedRows,
    isSuperAdmin,
    onBulkDelete: canAdminBulkDelete ? onBulkDelete : undefined,
    onBulkApprove,
  });

  const selectedRequests = useMemo(
    () => pagedRows.filter((r) => selectedIds.has(r.id)),
    [pagedRows, selectedIds]
  );

  const commonViewProps = {
    requests: pagedRows,
    leaveTypes,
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
    <div className="space-y-4">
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
        buFilter={buFilter}
        setBuFilter={setBuFilter}
        siteFilter={siteFilter}
        setSiteFilter={setSiteFilter}
        divisionFilter={divisionFilter}
        setDivisionFilter={setDivisionFilter}
        positionFilter={positionFilter}
        setPositionFilter={setPositionFilter}
        buOptions={buOptions}
        siteOptions={siteOptions}
        divisions={divisions}
        positions={positions}
        setPage={setPage}
        filteredRequests={filteredRequests}
        selectedRequests={selectedRequests}
        leaveTypeOptions={typeFilterOptions}
        employeeOptions={employeeOptions}
        onToast={onToast}
      />

      <LeaveSelectionActionBar
        selectedCount={selectedIds.size}
        canApproveLeave={canApproveLeave}
        onBulkApprove={onBulkApprove ? handleTriggerBulkApprove : undefined}
        onBulkDelete={canAdminBulkDelete && onBulkDelete ? handleTriggerBulkDelete : undefined}
        onClear={handleClearSelection}
      />

      <div className="bg-transparent lg:overflow-hidden lg:rounded-xl lg:border lg:border-border lg:bg-card lg:shadow-sm">
        {totalRows === 0 ? (
          <LeaveEmptyState onRequestLeave={onRequestLeave} />
        ) : (
          <>
            <LeaveTableView
              {...commonViewProps}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onSelectAll={handleSelectAll}
            />

            <LeaveCardView {...commonViewProps} />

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
