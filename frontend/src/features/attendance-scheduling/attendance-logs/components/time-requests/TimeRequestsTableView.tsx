import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useMemo, useEffect } from "react";
import type { TimeRequest, Employee, WorkLocation } from "../../types";
import { RejectTimeRequestModal } from "./RejectTimeRequestModal";
import { TimeRequestTableHeader } from "./TimeRequestTableHeader";
import { Pagination } from "../Pagination";
import { TimeRequestTableRow, TimeRequestCard } from "./TimeRequestTableRow";
import { TimeRequestToolbar } from "./TimeRequestToolbar";
import { TimeRequestDeleteModal } from "./TimeRequestDeleteModal";
import { TimeRequestDetailView } from "./TimeRequestDetailView";
import { toast } from "@/components/Toast";
import { filterTimeRequests, INITIAL_TIME_REQUEST_FILTERS } from "./timeRequestFilters";
import { getAttendanceEmployeeName } from "../../utils/employeeNameUtils";

interface TimeRequestsTableViewProps {
  requests: TimeRequest[]; loading: boolean; currentEmployee: Employee | null;
  isSuperAdmin: boolean;
  onApprove: (request: TimeRequest) => Promise<void>;
  onReject: (requestId: string, reason: string) => Promise<void>;
  onDelete?: (requestId: string) => Promise<void>;
  onRefresh: () => void; onCreateNewRequest: () => void; canCreateTimeRequest: boolean;
  onDetailViewChange?: (isOpen: boolean) => void;
  employees?: Employee[]; branches?: { id: string; name: string }[]; workLocations?: WorkLocation[];
  divisions?: string[]; departments?: string[]; positions?: string[];
  employeeTypes?: string[]; employeeLevels?: string[];
  onFilteredRequestsChange?: (requests: TimeRequest[]) => void;
}

/**
 * Manage the request list, pagination, details, and action dialogs.
 */
export function TimeRequestsTableView(props: Readonly<TimeRequestsTableViewProps>) {
  const $ui = useAppUiText();
  const {
    requests, loading, currentEmployee, isSuperAdmin, onApprove, onReject, onDelete,
    onRefresh,
    onDetailViewChange, onFilteredRequestsChange,
  } = props;

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");
  const [listFilters, setListFilters] = useState(INITIAL_TIME_REQUEST_FILTERS);
  const [selectedForReject, setSelectedForReject] = useState<TimeRequest | null>(null);
  const [selectedForDelete, setSelectedForDelete] = useState<TimeRequest | null>(null);
  const [selectedDetailRequest, setSelectedDetailRequest] = useState<TimeRequest | null>(null);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<string>("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  /**
   * Change the sort field or direction and return to page one.
   */
  const handleSort = (field: string) => {
    setPage(1);
    setSortField(field);
    setSortOrder((previous) => {
      if (sortField !== field) return "asc";
      return previous === "asc" ? "desc" : "asc";
    });
  };

  /**
   * Index employees by ID for quick lookups.
   */
  const empMap = useMemo(() => new Map((props.employees || []).map((e) => [e.id, e])), [props.employees]);
  /**
   * Fill missing avatars from the employee directory without changing the source request.
   */
  const enrich = (r: TimeRequest) => {
    const avatar = r.employees?.avatar_url || empMap.get(r.employee_id)?.avatar_url;
    return avatar && !r.employees?.avatar_url ? { ...r, employees: { ...r.employees, avatar_url: avatar } as any } : r;
  };

  /**
   * Filter all requests before sorting, pagination, and export.
   */
  const filtered = useMemo(() => filterTimeRequests(requests, listFilters, searchQuery), [requests, listFilters, searchQuery]);
  /**
   * Share all matching requests with the parent for export.
   */
  useEffect(() => { onFilteredRequestsChange?.(filtered); }, [filtered, onFilteredRequestsChange]);

  /**
   * Sort a copy of the filtered requests by the selected field and direction.
   */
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

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const rowOffset = (safePage - 1) * pageSize;
  const pagedRows = sorted.slice(rowOffset, rowOffset + pageSize);
  /**
   * Update the search text and return to page one.
   */
  const changeSearch = (value: string) => { setSearchQuery(value); setPage(1); };
  /**
   * Apply the selected filters and return to page one.
   */
  const changeFilters = (value: typeof listFilters) => { setListFilters(value); setPage(1); };

  /**
   * Show decisions to the assigned approver or supervisor, excluding self-approval.
   */
  const isSupervisorForRequest = (r: TimeRequest) => {
    const isTarget = currentEmployee?.id === r.employee_id;
    const isSupervisor = Boolean(currentEmployee && ((r.approver_id === currentEmployee.id) || (r.employees?.reports_to === currentEmployee.id)));
    return !isTarget && isSupervisor;
  };

  /**
   * Open or close request details and notify the parent.
   */
  const setDetail = (req: TimeRequest | null) => {
    setSelectedDetailRequest(req ? enrich(req) : null);
    onDetailViewChange?.(Boolean(req));
  };

  /**
   * Approve the request, refresh the list, and show the result.
   */
  const handleApprove = async (r: TimeRequest) => {
    setActioningId(r.id);
    try {
      await onApprove(r);
      toast(appUiText("Request Approved"), appUiText("Time request for {{value0}} confirmed & synced.", { value0: (getAttendanceEmployeeName(r.employees)) }), "success");
      onRefresh();
      if (selectedDetailRequest?.id === r.id) setDetail(null);
    } catch (err: any) {
      toast(appUiText("Approval Failed"), err.message || appUiText("Failed to approve time request."), "error");
    } finally { setActioningId(null); }
  };

  /**
   * Submit the rejection reason, refresh on success, and close the dialog.
   */
  const handleReject = async (requestId: string, reason: string) => {
    setActioningId(requestId);
    try {
      await onReject(requestId, reason);
      toast(appUiText("Request Rejected"), appUiText("Time request has been rejected."), "success");
      onRefresh();
      if (selectedDetailRequest?.id === requestId) setDetail(null);
    } catch (err: any) {
      toast(appUiText("Rejection Failed"), err.message || appUiText("Failed to reject time request."), "error");
    } finally { setActioningId(null); setSelectedForReject(null); }
  };

  /**
   * Run the delete callback and show the result; refresh the list on failure.
   */
  const handleDelete = async (requestId: string) => {
    setSelectedForDelete(null);
    if (selectedDetailRequest?.id === requestId) setDetail(null);
    setActioningId(requestId);
    try {
      if (onDelete) await onDelete(requestId);
      toast(appUiText("Request Deleted"), appUiText("Time request has been deleted."), "success");
    } catch (err: any) {
      toast(appUiText("Delete Failed"), err.message || appUiText("Failed to delete time request."), "error");
      onRefresh();
    } finally { setActioningId(null); }
  };

  /**
   * Confirm bulk deletion, then clear selection and refresh on success.
   */
  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (!onDelete || ids.length === 0 || !await confirmAction(appUiText("Delete {{value0}} selected time request{{value1}}?", { value0: (ids.length), value1: (ids.length === 1 ? "" : "s") }))) return;
    setActioningId("bulk-delete");
    try {
      await Promise.all(ids.map((id) => onDelete(id)));
      setSelectedIds(new Set());
      toast(appUiText("Requests Deleted"), appUiText("{{value0}} time requests deleted.", { value0: (ids.length) }), "success");
      onRefresh();
    } catch (err: any) {
      toast(appUiText("Bulk Delete Failed"), err.message || appUiText("Failed to delete."), "error");
    } finally { setActioningId(null); }
  };

  if (selectedDetailRequest) {
    return (
      <div className="space-y-4">
        <TimeRequestDetailView
          request={selectedDetailRequest} employee={empMap.get(selectedDetailRequest.employee_id)} onBack={() => setDetail(null)}
          canApprove={isSupervisorForRequest(selectedDetailRequest)} isSuperAdmin={isSuperAdmin}
          onApprove={handleApprove} onRequestReject={(req) => setSelectedForReject(req)}
          onRequestDelete={(req) => setSelectedForDelete(req)}
          onRequestUpdated={(updated) => { setDetail(updated); onRefresh(); }}
        />
        <RejectTimeRequestModal isOpen={Boolean(selectedForReject)} request={selectedForReject} onClose={() => setSelectedForReject(null)} onConfirmReject={handleReject} />
        <TimeRequestDeleteModal isOpen={Boolean(selectedForDelete)} request={selectedForDelete} isActioning={actioningId === selectedForDelete?.id} onClose={() => setSelectedForDelete(null)} onConfirm={handleDelete} />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card">
      <TimeRequestToolbar
        searchQuery={searchQuery} onSearchChange={changeSearch} requests={requests} sortedRequests={sorted}
        listFilters={listFilters} onFilterChange={changeFilters} selectedCount={selectedIds.size} onBulkDelete={handleBulkDelete}
        isActioningBulkDelete={actioningId === "bulk-delete"} canDelete={Boolean(onDelete)}
        branches={props.branches} workLocations={props.workLocations}
        divisions={props.divisions} departments={props.departments} positions={props.positions} employeeTypes={props.employeeTypes} employeeLevels={props.employeeLevels}
      />
      <div className="hidden min-h-[220px] overflow-x-auto md:block">
          <table className="w-full min-w-[1140px] border-collapse text-left">
            <TimeRequestTableHeader sortField={sortField} sortOrder={sortOrder} onSort={handleSort} />
            <tbody className="bg-card">
              {loading && (
                <tr><td colSpan={7} className="py-12 text-center text-muted-foreground"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" /><span>{$ui("Loading time requests...")}</span></td></tr>
              )}
              {!loading && sorted.length === 0 && (
                <tr><td colSpan={7} className="py-12 text-center text-muted-foreground"><i className="ri-file-list-3-line text-3xl mb-2 block" /><p className="font-semibold text-foreground">{$ui("No Time Requests Found")}</p><p className="text-[11px] mt-0.5">{$ui("There are no requests matching your search or filters.")}</p></td></tr>
              )}
              {!loading && sorted.length > 0 && (
                pagedRows.map((r, idx) => {
                  const reqWithAvatar = enrich(r);
                  return (
                    <TimeRequestTableRow
                      key={r.id} request={reqWithAvatar} index={rowOffset + idx}
                      canApprove={isSupervisorForRequest(r)} isSuperAdmin={isSuperAdmin} isActioning={actioningId === r.id}
                      onApprove={handleApprove} onRequestReject={(req) => setSelectedForReject(req)}
                      onRequestDelete={(req) => setSelectedForDelete(req)} onViewDetails={(req) => setDetail(req)}
                    />
                  );
                })
              )}
            </tbody>
          </table>
      </div>
      <div className="space-y-3 p-3 md:hidden">
        {loading && <p role="status" className="py-10 text-center text-sm text-muted-foreground">{$ui("Loading time requests...")}</p>}
        {!loading && sorted.length === 0 && <div className="py-10 text-center"><p className="text-sm font-semibold">{$ui("No Time Requests Found")}</p><p className="mt-1 text-xs text-muted-foreground">{$ui("There are no requests matching your search or filters.")}</p></div>}
        {!loading && pagedRows.map((request, index) => <TimeRequestCard key={request.id} request={enrich(request)} index={rowOffset + index}
          canApprove={isSupervisorForRequest(request)} isSuperAdmin={isSuperAdmin} isActioning={actioningId === request.id}
          onApprove={handleApprove} onRequestReject={setSelectedForReject} onRequestDelete={setSelectedForDelete} onViewDetails={setDetail} />)}
      </div>
      {!loading && <Pagination totalCount={sorted.length} pageSize={pageSize} setPageSize={setPageSize} page={safePage} setPage={setPage} totalPages={totalPages} recordLabel="requests" embedded />}
      <RejectTimeRequestModal isOpen={Boolean(selectedForReject)} request={selectedForReject} onClose={() => setSelectedForReject(null)} onConfirmReject={handleReject} />
      <TimeRequestDeleteModal isOpen={Boolean(selectedForDelete)} request={selectedForDelete} isActioning={actioningId === selectedForDelete?.id} onClose={() => setSelectedForDelete(null)} onConfirm={handleDelete} />
    </div>
  );
}
