import { useState, useMemo, useEffect } from "react";
import type { TimeRequest, Employee, WorkLocation } from "../../types";
import type { ManagedShift } from "../shifts-manager/types";
import type { ScheduleTemplate } from "../schedule-templates/types";
import { RejectTimeRequestModal } from "./RejectTimeRequestModal";
import { TimeRequestTableHeader } from "./TimeRequestTableHeader";
import { TimeRequestTableRow } from "./TimeRequestTableRow";
import { TimeRequestToolbar } from "./TimeRequestToolbar";
import { TimeRequestDeleteModal } from "./TimeRequestDeleteModal";
import { TimeRequestDetailView } from "./TimeRequestDetailView";
import { toast } from "@/components/Toast";
import { filterTimeRequests, INITIAL_TIME_REQUEST_FILTERS } from "./timeRequestFilters";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";

interface TimeRequestsTableViewProps {
  requests: TimeRequest[]; loading: boolean; currentEmployee: Employee | null;
  isAdmin: boolean; isSuperAdmin: boolean; isLineManager: boolean;
  onApprove: (request: TimeRequest) => Promise<void>;
  onReject: (requestId: string, reason: string) => Promise<void>;
  onDelete?: (requestId: string) => Promise<void>;
  onRefresh: () => void; onCreateNewRequest: () => void; canCreateTimeRequest: boolean;
  onBackToAttendanceLogs?: () => void; onDetailViewChange?: (isOpen: boolean) => void;
  employees?: Employee[]; branches?: { id: string; name: string }[]; workLocations?: WorkLocation[];
  divisions?: string[]; departments?: string[]; positions?: string[];
  employeeTypes?: string[]; employeeLevels?: string[];
  onFilteredRequestsChange?: (requests: TimeRequest[]) => void;
  shifts?: ManagedShift[]; scheduleTemplates?: ScheduleTemplate[];
}

export function TimeRequestsTableView(props: TimeRequestsTableViewProps) {
  const {
    requests, loading, currentEmployee, isSuperAdmin, onApprove, onReject, onDelete,
    onRefresh, onCreateNewRequest, canCreateTimeRequest, shifts = [], scheduleTemplates = [],
    onDetailViewChange, onFilteredRequestsChange,
  } = props;

  const [searchQuery, setSearchQuery] = useState("");
  const [listFilters, setListFilters] = useState(INITIAL_TIME_REQUEST_FILTERS);
  const [selectedForReject, setSelectedForReject] = useState<TimeRequest | null>(null);
  const [selectedForDelete, setSelectedForDelete] = useState<TimeRequest | null>(null);
  const [selectedDetailRequest, setSelectedDetailRequest] = useState<TimeRequest | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<string>("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const empMap = useMemo(() => new Map((props.employees || []).map((e) => [e.id, e])), [props.employees]);
  const enrich = (r: TimeRequest) => {
    const avatar = r.employees?.avatar_url || empMap.get(r.employee_id)?.avatar_url;
    return avatar && !r.employees?.avatar_url ? { ...r, employees: { ...r.employees, avatar_url: avatar } as any } : r;
  };

  const filtered = useMemo(() => filterTimeRequests(requests, listFilters, searchQuery), [requests, listFilters, searchQuery]);
  useEffect(() => { onFilteredRequestsChange?.(filtered); }, [filtered, onFilteredRequestsChange]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    list.sort((a, b) => {
      if (sortField === "date") return sortOrder === "asc" ? (a.date || "").localeCompare(b.date || "") : (b.date || "").localeCompare(a.date || "");
      if (sortField === "employee") {
        const nameA = getAttendanceEmployeeName(a.employees);
        const nameB = getAttendanceEmployeeName(b.employees);
        return sortOrder === "asc" ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
      }
      if (sortField === "status") return sortOrder === "asc" ? (a.status || "").localeCompare(b.status || "") : (b.status || "").localeCompare(a.status || "");
      return 0;
    });
    return list;
  }, [filtered, sortField, sortOrder]);

  const allSelected = sorted.length > 0 && sorted.every((r) => selectedIds.has(r.id));
  const isSupervisorForRequest = (r: TimeRequest) => {
    const isTarget = currentEmployee?.id === r.employee_id;
    const isSupervisor = Boolean(currentEmployee && ((r.approver_id === currentEmployee.id) || (r.employees?.reports_to === currentEmployee.id)));
    return !isTarget && isSupervisor;
  };

  const setDetail = (req: TimeRequest | null) => {
    setSelectedDetailRequest(req ? enrich(req) : null);
    onDetailViewChange?.(Boolean(req));
  };

  const handleApprove = async (r: TimeRequest) => {
    setActioningId(r.id);
    try {
      await onApprove(r);
      toast("Request Approved", `Time request for ${getAttendanceEmployeeName(r.employees)} confirmed & synced.`, "success");
      onRefresh();
      if (selectedDetailRequest?.id === r.id) setDetail(null);
    } catch (err: any) {
      toast("Approval Failed", err.message || "Failed to approve time request.", "error");
    } finally { setActioningId(null); }
  };

  const handleReject = async (requestId: string, reason: string) => {
    setActioningId(requestId);
    try {
      await onReject(requestId, reason);
      toast("Request Rejected", "Time request has been rejected.", "success");
      onRefresh();
      if (selectedDetailRequest?.id === requestId) setDetail(null);
    } catch (err: any) {
      toast("Rejection Failed", err.message || "Failed to reject time request.", "error");
    } finally { setActioningId(null); setSelectedForReject(null); }
  };

  const handleDelete = async (requestId: string) => {
    setSelectedForDelete(null);
    if (selectedDetailRequest?.id === requestId) setDetail(null);
    setActioningId(requestId);
    try {
      if (onDelete) await onDelete(requestId);
      toast("Request Deleted", "Time request has been deleted.", "success");
    } catch (err: any) {
      toast("Delete Failed", err.message || "Failed to delete time request.", "error");
      onRefresh();
    } finally { setActioningId(null); }
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!onDelete || ids.length === 0 || !confirm(`Delete ${ids.length} selected time request${ids.length === 1 ? "" : "s"}?`)) return;
    setActioningId("bulk-delete");
    try {
      await Promise.all(ids.map((id) => onDelete(id)));
      setSelectedIds(new Set());
      toast("Requests Deleted", `${ids.length} time requests deleted.`, "success");
      onRefresh();
    } catch (err: any) {
      toast("Bulk Delete Failed", err.message || "Failed to delete.", "error");
    } finally { setActioningId(null); }
  };

  if (selectedDetailRequest) {
    return (
      <div className="space-y-4">
        <TimeRequestDetailView
          request={selectedDetailRequest} employee={empMap.get(selectedDetailRequest.employee_id)} onBack={() => setDetail(null)}
          canApprove={isSupervisorForRequest(selectedDetailRequest)} isSuperAdmin={isSuperAdmin}
          onApprove={handleApprove} onRequestReject={(req) => setSelectedForReject(req)}
          onRequestDelete={(req) => setSelectedForDelete(req)} shifts={shifts} scheduleTemplates={scheduleTemplates}
        />
        <RejectTimeRequestModal isOpen={Boolean(selectedForReject)} request={selectedForReject} onClose={() => setSelectedForReject(null)} onConfirmReject={handleReject} />
        <TimeRequestDeleteModal isOpen={Boolean(selectedForDelete)} request={selectedForDelete} isActioning={actioningId === selectedForDelete?.id} onClose={() => setSelectedForDelete(null)} onConfirm={handleDelete} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <TimeRequestToolbar
        searchQuery={searchQuery} onSearchChange={setSearchQuery} requests={requests} sortedRequests={sorted}
        listFilters={listFilters} onFilterChange={setListFilters} selectedCount={selectedIds.size} onBulkDelete={handleBulkDelete}
        isActioningBulkDelete={actioningId === "bulk-delete"} canDelete={Boolean(onDelete)}
        branches={props.branches} workLocations={props.workLocations}
        divisions={props.divisions} departments={props.departments} positions={props.positions} employeeTypes={props.employeeTypes} employeeLevels={props.employeeLevels}
      />
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-200/80 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <TimeRequestTableHeader allSelected={allSelected} onToggleSelectAll={() => setSelectedIds(allSelected ? new Set() : new Set(sorted.map((r) => r.id)))} sortField={sortField} sortOrder={sortOrder} onSort={(f) => { setSortField(f); setSortOrder((p) => sortField === f ? (p === "asc" ? "desc" : "asc") : "asc"); }} />
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan={6} className="py-12 text-center text-gray-400"><div className="w-6 h-6 border-2 border-[#253C7D] border-t-transparent rounded-full animate-spin mx-auto mb-2" /><span>Loading time requests...</span></td></tr>
              ) : sorted.length === 0 ? (
                <tr><td colSpan={6} className="py-12 text-center text-gray-400 dark:text-slate-500"><i className="ri-file-list-3-line text-3xl mb-2 block" /><p className="font-semibold text-gray-600 dark:text-slate-400">No Time Requests Found</p><p className="text-[11px] mt-0.5">There are no requests matching your search or filters.</p></td></tr>
              ) : (
                sorted.map((r, idx) => {
                  const reqWithAvatar = enrich(r);
                  return (
                    <TimeRequestTableRow
                      key={r.id} request={reqWithAvatar} index={idx} isSelected={selectedIds.has(r.id)}
                      onToggleSelect={(id) => setSelectedIds((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; })}
                      canApprove={isSupervisorForRequest(r)} isSuperAdmin={isSuperAdmin} isActioning={actioningId === r.id}
                      onApprove={handleApprove} onRequestReject={(req) => setSelectedForReject(req)}
                      onRequestDelete={(req) => setSelectedForDelete(req)} onViewDetails={(req) => setDetail(req)}
                      shifts={shifts} scheduleTemplates={scheduleTemplates}
                    />
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      <RejectTimeRequestModal isOpen={Boolean(selectedForReject)} request={selectedForReject} onClose={() => setSelectedForReject(null)} onConfirmReject={handleReject} />
      <TimeRequestDeleteModal isOpen={Boolean(selectedForDelete)} request={selectedForDelete} isActioning={actioningId === selectedForDelete?.id} onClose={() => setSelectedForDelete(null)} onConfirm={handleDelete} />
    </div>
  );
}
