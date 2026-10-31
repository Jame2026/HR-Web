import React, { useState, useMemo, useEffect } from "react";
import type { TimeRequest, Employee, WorkLocation } from "../../types";
import { formatDMY, exportTimeRequestsXLSX } from "../../exports";
import { RejectTimeRequestModal } from "./RejectTimeRequestModal";
import { toast } from "@/components/Toast";
import { TimeRequestListFilters } from "./TimeRequestListFilters";
import { filterTimeRequests, INITIAL_TIME_REQUEST_FILTERS } from "./timeRequestFilters";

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
}: TimeRequestsTableViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [listFilters, setListFilters] = useState(INITIAL_TIME_REQUEST_FILTERS);
  const [selectedForReject, setSelectedForReject] = useState<TimeRequest | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);

  const filteredRequests = useMemo(
    () => filterTimeRequests(requests, listFilters, searchQuery),
    [requests, listFilters, searchQuery],
  );

  useEffect(() => {
    onFilteredRequestsChange?.(filteredRequests);
  }, [filteredRequests, onFilteredRequestsChange]);

  const handleApproveClick = async (r: TimeRequest) => {
    setActioningId(r.id);
    try {
      await onApprove(r);
      toast("Request Approved", `Time request for ${r.employees?.first_name || "Employee"} confirmed & synced to attendance.`, "success");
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

  const getStatusBadge = (status: TimeRequest["status"]) => {
    switch (status) {
      case "cancelled":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border border-gray-200 dark:border-slate-700">
            <i className="ri-close-circle-line text-[11px]" />
            Cancelled
          </span>
        );
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
            <i className="ri-checkbox-circle-fill text-[11px]" />
            Approved
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            <i className="ri-close-circle-fill text-[11px]" />
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 animate-pulse">
            <i className="ri-time-line text-[11px]" />
            Pending
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Control bar - Corarl HR Style */}
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl p-4 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Left: Attached Search Bar (Screenshot 2) */}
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

        {/* Date, status, and available employee filters */}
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
              if (filteredRequests.length === 0) {
                toast("No Data", "There are no time requests to export.", "info");
                return;
              }
              try {
                await exportTimeRequestsXLSX(filteredRequests);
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

      {/* Table Container */}
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-gray-100 dark:border-slate-800 bg-gray-50/75 dark:bg-slate-800/50 text-[11px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-3 text-center w-12">No.</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Adjustment Date</th>
                <th className="py-3 px-4">Requested Punch</th>
                <th className="py-3 px-4">Remark / Reason</th>
                <th className="py-3 px-4">Supervisor (Approver)</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400">
                    <div className="w-6 h-6 border-2 border-[#253C7D] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span>Loading time requests...</span>
                  </td>
                </tr>
              ) : filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-400 dark:text-slate-500">
                    <i className="ri-file-list-3-line text-3xl mb-2 block" />
                    <p className="font-semibold text-gray-600 dark:text-slate-400">No Time Requests Found</p>
                    <p className="text-[11px] mt-0.5">There are no requests matching your search or filters.</p>
                  </td>
                </tr>
              ) : (
                filteredRequests.map((r, idx) => {
                  const emp = r.employees;
                  const approver = r.approvers;
                  const { dmy, day } = formatDMY(r.date);
                  const isTargetEmployee = currentEmployee?.id === r.employee_id;

                  // Strict supervisor-only action rule: ONLY the employee's assigned supervisor can click Approve / Reject.
                  // Target employee strictly CANNOT approve their own request.
                  // Admins / SuperAdmins who are NOT the supervisor cannot click Approve / Reject.
                  const isSupervisor = Boolean(
                    currentEmployee &&
                      ((r.approver_id && r.approver_id === currentEmployee.id) ||
                        (emp?.reports_to && emp.reports_to === currentEmployee.id))
                  );

                  const canApprove = !isTargetEmployee && isSupervisor;

                  const isActioning = actioningId === r.id;

                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      {/* 1. No. */}
                      <td className="py-3 px-3 text-center font-bold text-gray-400 dark:text-slate-500">
                        {idx + 1}
                      </td>

                      {/* 2. Employee */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {emp?.avatar_url ? (
                            <img
                              src={emp.avatar_url}
                              alt=""
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-gray-200 dark:border-slate-700"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#253C7D] to-[#17254E] text-white flex items-center justify-center font-bold text-xs shrink-0">
                              {(emp?.first_name?.[0] || "E").toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="font-bold text-gray-900 dark:text-slate-100">
                              {emp?.first_name} {emp?.last_name}
                            </p>
                            <p className="text-[10px] text-gray-400 dark:text-slate-500">
                              {emp?.employee_code || emp?.department || "Staff"}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* 3. Adjustment Date */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-bold text-gray-800 dark:text-slate-200">{dmy}</p>
                        <span className="inline-block px-1.5 py-0.2 text-[10px] font-semibold rounded bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300">
                          {day}
                        </span>
                      </td>

                      {/* 4. Requested Punch */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="space-y-0.5">
                          {r.requested_time_in && (
                            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                              <i className="ri-login-box-line text-xs" />
                              <span>In: {r.requested_time_in.slice(0, 5)}</span>
                            </div>
                          )}
                          {r.requested_time_out && (
                            <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-400 font-semibold">
                              <i className="ri-logout-box-line text-xs" />
                              <span>Out: {r.requested_time_out.slice(0, 5)}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 5. Remark / Reason */}
                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-medium text-gray-800 dark:text-slate-200 line-clamp-1" title={r.reason}>
                          {r.reason}
                        </p>
                        <div className="flex items-center gap-1.5 text-[10px] text-gray-400 dark:text-slate-500 mt-0.5">
                          <span>Req on: {new Date(r.created_at).toLocaleDateString()}</span>
                          {r.remark && <span>&bull; {r.remark}</span>}
                        </div>
                      </td>

                      {/* 6. Approver (Supervisor) */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        {approver ? (
                          <div className="flex items-center gap-2">
                            <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 flex items-center justify-center font-bold text-[10px]">
                              {(approver.first_name?.[0] || "S").toUpperCase()}
                            </div>
                            <span className="font-medium text-gray-700 dark:text-slate-300">
                              {approver.first_name} {approver.last_name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-gray-400 italic">Unassigned</span>
                        )}
                      </td>

                      {/* 7. Status */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {getStatusBadge(r.status)}
                      </td>

                      {/* 8. Action */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {r.status === "pending" ? (
                          canApprove ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isActioning}
                                onClick={() => handleApproveClick(r)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                title="Confirm and approve this time request"
                              >
                                <i className="ri-check-line" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={isActioning}
                                onClick={() => setSelectedForReject(r)}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                title="Reject this time request"
                              >
                                <i className="ri-close-line" />
                                <span>Reject</span>
                              </button>
                            </div>
                          ) : (
                            <span
                              className="text-[11px] text-gray-400 italic"
                              title={
                                isTargetEmployee
                                  ? "Employees cannot approve their own requests"
                                  : "Only the assigned supervisor can approve or reject this request"
                              }
                            >
                              Awaiting Supervisor
                            </span>
                          )
                        ) : (
                          <span className="text-[11px] text-gray-400">
                            {r.approved_at ? new Date(r.approved_at).toLocaleDateString() : "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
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
    </div>
  );
}
