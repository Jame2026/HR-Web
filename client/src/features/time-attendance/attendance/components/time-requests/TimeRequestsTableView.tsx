import React, { useState, useMemo, useEffect } from "react";
import type { TimeRequest, Employee, WorkLocation } from "../../types";
import type { ManagedShift } from "../shifts-manager/types";
import type { ScheduleTemplate } from "../schedule-templates/types";
import { exportTimeRequestsXLSX } from "../../exports";
import { RejectTimeRequestModal } from "./RejectTimeRequestModal";
import { TimeRequestDetailModal } from "./TimeRequestDetailModal";
import { TimeRequestTableHeader } from "./TimeRequestTableHeader";
import { TimeRequestTableRow } from "./TimeRequestTableRow";
import { toast } from "@/components/Toast";
import { TimeRequestListFilters } from "./TimeRequestListFilters";
import { filterTimeRequests, INITIAL_TIME_REQUEST_FILTERS } from "./timeRequestFilters";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";

interface TimeRequestsTableViewProps {
  requests: TimeRequest[];
  loading: boolean;
  currentEmployee: Employee | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isLineManager: boolean;
  onApprove: (request: TimeRequest) => Promise<void>;
  onReject: (requestId: string, reason: string) => Promise<void>;
  onRefresh: () => void;
  onCreateNewRequest: () => void;
  canCreateTimeRequest: boolean;
  onBackToAttendanceLogs?: () => void;
  branches?: { id: string; name: string }[];
  workLocations?: WorkLocation[];
  divisions?: string[];
  departments?: string[];
  positions?: string[];
  employeeTypes?: string[];
  employeeLevels?: string[];
  onFilteredRequestsChange?: (requests: TimeRequest[]) => void;
  shifts?: ManagedShift[];
  scheduleTemplates?: ScheduleTemplate[];
}

export function TimeRequestsTableView({
  requests,
  loading,
  currentEmployee,
  isAdmin,
  isSuperAdmin,
  isLineManager,
  onApprove,
  onReject,
  onRefresh,
  onCreateNewRequest,
  canCreateTimeRequest,
  onBackToAttendanceLogs,
  branches,
  workLocations,
  divisions,
  departments,
  positions,
  employeeTypes,
  employeeLevels,
  onFilteredRequestsChange,
  shifts = [],
  scheduleTemplates = [],
}: TimeRequestsTableViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [listFilters, setListFilters] = useState(INITIAL_TIME_REQUEST_FILTERS);
  const [selectedForReject, setSelectedForReject] = useState<TimeRequest | null>(null);
  const [selectedDetailRequest, setSelectedDetailRequest] = useState<TimeRequest | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<string>("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const filteredRequests = useMemo(
    () => filterTimeRequests(requests, listFilters, searchQuery),
    [requests, listFilters, searchQuery],
  );

  useEffect(() => {
    onFilteredRequestsChange?.(filteredRequests);
  }, [filteredRequests, onFilteredRequestsChange]);

  const sortedRequests = useMemo(() => {
    const list = [...filteredRequests];
    list.sort((a, b) => {
      if (sortField === "date") {
        const cmp = (a.date || "").localeCompare(b.date || "");
        return sortOrder === "asc" ? cmp : -cmp;
      }
      if (sortField === "employee") {
        const nameA = getAttendanceEmployeeName(a.employees);
        const nameB = getAttendanceEmployeeName(b.employees);
        const cmp = nameA.localeCompare(nameB);
        return sortOrder === "asc" ? cmp : -cmp;
      }
      if (sortField === "status") {
        const cmp = (a.status || "").localeCompare(b.status || "");
        return sortOrder === "asc" ? cmp : -cmp;
      }
      return 0;
    });
    return list;
  }, [filteredRequests, sortField, sortOrder]);

  const allSelected =
    sortedRequests.length > 0 && sortedRequests.every((r) => selectedIds.has(r.id));

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(sortedRequests.map((r) => r.id)));
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const handleApproveClick = async (r: TimeRequest) => {
    setActioningId(r.id);
    try {
      await onApprove(r);
      toast(
        "Request Approved",
        `Time request for ${getAttendanceEmployeeName(r.employees)} confirmed & synced to attendance.`,
        "success",
      );
      onRefresh();
    } catch (err: any) {
      toast("Approval Failed", err.message || "Failed to approve time request.", "error");
    } finally {
      setActioningId(null);
    }
  };

  const handleConfirmReject = async (requestId: string, reason: string) => {
    setActioningId(requestId);
    try {
      await onReject(requestId, reason);
      toast("Request Rejected", "Time request has been rejected.", "success");
      onRefresh();
    } catch (err: any) {
      toast("Rejection Failed", err.message || "Failed to reject time request.", "error");
    } finally {
      setActioningId(null);
    }
  };

  // Strict supervisor-only action rule: ONLY the employee's assigned supervisor can click Approve / Reject.
  // Target employee strictly CANNOT approve their own request.
  const isSupervisorForRequest = (r: TimeRequest) => {
    const emp = r.employees;
    const isTargetEmployee = currentEmployee?.id === r.employee_id;
    const isSupervisor = Boolean(
      currentEmployee &&
        ((r.approver_id && r.approver_id === currentEmployee.id) ||
          (emp?.reports_to && emp.reports_to === currentEmployee.id)),
    );
    return !isTargetEmployee && isSupervisor;
  };

  return (
    <div className="space-y-4">
      {/* Control bar - Corarl HR Style */}
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Left: Attached Search Bar */}
        <div className="flex items-center">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search..."
            className="w-56 sm:w-64 px-3.5 py-2 bg-white dark:bg-slate-800 border border-r-0 border-gray-200 dark:border-slate-700 rounded-l-xl text-xs text-gray-800 dark:text-slate-100 placeholder:text-gray-400 focus:outline-none focus:border-[#253C7D]"
          />
          <button
            type="button"
            className="px-3.5 py-2 bg-[#253C7D] hover:bg-[#1a2d61] text-white rounded-r-xl text-xs flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
            title="Search"
          >
            <i className="ri-search-line text-sm" />
          </button>
        </div>

        {/* Date, status, employee filters & buttons */}
        <div className="flex items-center gap-2 self-start xl:self-auto flex-wrap">
          <TimeRequestListFilters
            requests={requests}
            value={listFilters}
            onChange={setListFilters}
            branches={branches}
            workLocations={workLocations}
            divisions={divisions}
            departments={departments}
            positions={positions}
            employeeTypes={employeeTypes}
            employeeLevels={employeeLevels}
          />

          <button
            type="button"
            onClick={async () => {
              if (sortedRequests.length === 0) {
                toast("No Data", "There are no time requests to export.", "info");
                return;
              }
              try {
                await exportTimeRequestsXLSX(sortedRequests);
                toast("Export Complete", "Time requests report exported to Excel.", "success");
              } catch (err: any) {
                toast("Export Failed", err.message || "Failed to export time requests.", "error");
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-xs font-semibold text-gray-700 dark:text-slate-200 shadow-2xs transition-all cursor-pointer group"
            title="Export filtered time requests to Excel (.xlsx)"
          >
            <i className="ri-file-excel-2-line text-sm text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform" />
            <span>Export to Excel</span>
          </button>

          {canCreateTimeRequest && (
            <button
              type="button"
              onClick={onCreateNewRequest}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#253C7D] hover:bg-[#1a2d61] dark:bg-sky-600 dark:hover:bg-sky-500 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <i className="ri-add-circle-line text-sm" />
              <span>New Time Request</span>
            </button>
          )}
        </div>
      </div>

      {/* Table Container - Uses the exact same component structure & design as AttendanceTableView */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <TimeRequestTableHeader
              allSelected={allSelected}
              onToggleSelectAll={handleToggleSelectAll}
              sortField={sortField}
              sortOrder={sortOrder}
              onSort={handleSort}
            />
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-gray-400">
                    <div className="w-6 h-6 border-2 border-[#253C7D] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span>Loading time requests...</span>
                  </td>
                </tr>
              ) : sortedRequests.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-gray-400 dark:text-slate-500">
                    <i className="ri-file-list-3-line text-3xl mb-2 block" />
                    <p className="font-semibold text-gray-600 dark:text-slate-400">
                      No Time Requests Found
                    </p>
                    <p className="text-[11px] mt-0.5">
                      There are no requests matching your search or filters.
                    </p>
                  </td>
                </tr>
              ) : (
                sortedRequests.map((r, idx) => (
                  <TimeRequestTableRow
                    key={r.id}
                    request={r}
                    index={idx}
                    isSelected={selectedIds.has(r.id)}
                    onToggleSelect={handleToggleSelect}
                    canApprove={isSupervisorForRequest(r)}
                    isActioning={actioningId === r.id}
                    onApprove={handleApproveClick}
                    onRequestReject={(req) => setSelectedForReject(req)}
                    onViewDetails={(req) => setSelectedDetailRequest(req)}
                    shifts={shifts}
                    scheduleTemplates={scheduleTemplates}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reject Modal */}
      <RejectTimeRequestModal
        isOpen={Boolean(selectedForReject)}
        request={selectedForReject}
        onClose={() => setSelectedForReject(null)}
        onConfirmReject={handleConfirmReject}
      />

      {/* Detail Modal */}
      <TimeRequestDetailModal
        isOpen={Boolean(selectedDetailRequest)}
        request={selectedDetailRequest}
        onClose={() => setSelectedDetailRequest(null)}
        canApprove={selectedDetailRequest ? isSupervisorForRequest(selectedDetailRequest) : false}
        onApprove={handleApproveClick}
        onRequestReject={(req) => setSelectedForReject(req)}
        shifts={shifts}
        scheduleTemplates={scheduleTemplates}
      />
    </div>
  );
}
