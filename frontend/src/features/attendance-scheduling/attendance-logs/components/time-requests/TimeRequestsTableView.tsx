import { useSearchParams, useLocation } from "react-router-dom";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import type { TimeRequest, Employee, WorkLocation } from "../../types";
import { TimeRequestDecisionDialog, type TimeRequestDecision } from "./TimeRequestDecisionDialog";
import { voidTimeRequest } from "../../services/timeRequestApprovalService";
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
  onApprove: (request: TimeRequest, remark: string) => Promise<TimeRequest>;
  onReject: (request: TimeRequest, reason: string) => Promise<void>;
  /** Soft-deletes with the reason typed in the delete dialog. */
  onDelete?: (requestId: string, reason: string) => Promise<void>;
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
  const [urlParams, setUrlParams] = useSearchParams();
  const highlightedRequestId = urlParams.get("highlight");
  const {
    requests, loading, currentEmployee, isSuperAdmin, onApprove, onReject, onDelete,
    onRefresh,
    onDetailViewChange, onFilteredRequestsChange,
  } = props;

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");
  const [listFilters, setListFilters] = useState(INITIAL_TIME_REQUEST_FILTERS);
  const [decision, setDecision] = useState<{ request: TimeRequest; action: TimeRequestDecision } | null>(null);
  const [selectedForDelete, setSelectedForDelete] = useState<TimeRequest | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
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
  const enrich = useCallback((r: TimeRequest) => {
    const avatar = r.employees?.avatar_url || empMap.get(r.employee_id)?.avatar_url;
    return avatar && !r.employees?.avatar_url ? { ...r, employees: { ...r.employees, avatar_url: avatar } as any } : r;
  }, [empMap]);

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
   * Show decisions to Super Admins and to assigned reviewers for other employees.
   */
  const canReviewRequest = (r: TimeRequest) => {
    if (r.approval_instance_id) return r.approval_decision_version !== undefined;
    const isTarget = currentEmployee?.id === r.employee_id;
    const isAssigned = Boolean(currentEmployee && (
      r.approver_id === currentEmployee.id || r.employees?.reports_to === currentEmployee.id
    ));
    return isSuperAdmin || (!isTarget && isAssigned);
  };

  /**
   * Open or close request details and notify the parent.
   */
  const setDetail = (req: TimeRequest | null) => {
    setSelectedDetailRequest(req ? enrich(req) : null);
    onDetailViewChange?.(Boolean(req));
  };

  // Clicking "Time Request" in the sidebar navigates to this same URL: go back to the list.
  const location = useLocation();
  const lastLocationKeyRef = useRef(location.key);
  const ignoreNextLocationRef = useRef(false);
  useEffect(() => {
    if (lastLocationKeyRef.current === location.key) return;
    lastLocationKeyRef.current = location.key;
    if (ignoreNextLocationRef.current) {
      ignoreNextLocationRef.current = false;
      return;
    }
    if (new URLSearchParams(location.search).has("highlight")) return;
    setSelectedDetailRequest(null);
    onDetailViewChange?.(false);
  }, [location.key, location.search, onDetailViewChange]);

  useEffect(() => {
    if (!highlightedRequestId || loading) return;
    const request = requests.find(row => row.id === highlightedRequestId);
    if (!request) return;
    setSelectedDetailRequest(enrich(request));
    onDetailViewChange?.(true);
    ignoreNextLocationRef.current = true;
    setUrlParams(current => {
      const next = new URLSearchParams(current);
      next.delete("highlight");
      return next;
    }, { replace: true });
  }, [highlightedRequestId, loading, requests, enrich, onDetailViewChange, setUrlParams]);

  const openDecision = (request: TimeRequest, action: TimeRequestDecision) => setDecision({ request, action });

  const submitDecision = async (request: TimeRequest, action: TimeRequestDecision, remark: string) => {
    setActioningId(request.id);
    try {
      const updated = action === "approve" ? await onApprove(request, remark) : null;
      if (action === "reject") await onReject(request, remark);
      if (action === "void") await voidTimeRequest(request.id, remark);
      const titles = { approve: "Request Approved", reject: "Request Rejected", void: "Request Voided" };
      toast(appUiText(updated?.status === "pending" ? "Approval step completed" : titles[action]), "", "success");
      if (!updated) onRefresh();
      if (selectedDetailRequest?.id === request.id) setDetail(null);
    } finally {
      setActioningId(null);
    }
  };

  /**
   * Run the delete callback and show the result; refresh the list on failure.
   */
  // Same rule as the detail page: only Super Admin may delete, and only when deleting is wired up.
  const deleteFromRow = isSuperAdmin && onDelete ? (request: TimeRequest) => setSelectedForDelete(request) : undefined;

  const handleDelete = async (reason: string) => {
    const request = selectedForDelete;
    if (!request) return;
    const requestId = request.id;
    setSelectedForDelete(null);
    if (selectedDetailRequest?.id === requestId) setDetail(null);
    setActioningId(requestId);
    try {
      if (onDelete) await onDelete(requestId, reason);
      toast(appUiText("Request Deleted"), appUiText("Moved to the Recycle Bin."), "success");
    } catch (err: any) {
      toast(appUiText("Delete Failed"), err.message || appUiText("Failed to delete time request."), "error");
      onRefresh();
    } finally { setActioningId(null); }
  };

  /**
   * Delete every selected request with one reason, then clear the selection and refresh.
   */
  const handleBulkDelete = () => {
    if (onDelete && selectedIds.size > 0) setBulkDeleteOpen(true);
  };

  const confirmBulkDelete = async (reason: string) => {
    const ids = Array.from(selectedIds);
    if (!onDelete || ids.length === 0) return;
    setActioningId("bulk-delete");
    try {
      await Promise.all(ids.map((id) => onDelete(id, reason)));
      setSelectedIds(new Set());
      setBulkDeleteOpen(false);
      toast(appUiText("Requests Deleted"), appUiText("{{value0}} time requests moved to the Recycle Bin.", { value0: (ids.length) }), "success");
      onRefresh();
    } catch (err: any) {
      toast(appUiText("Bulk Delete Failed"), err.message || appUiText("Failed to delete."), "error");
      onRefresh();
    } finally { setActioningId(null); }
  };

  const deleteModals = (
    <>
      <TimeRequestDeleteModal isOpen={Boolean(selectedForDelete)} request={selectedForDelete} isActioning={actioningId === selectedForDelete?.id} onClose={() => setSelectedForDelete(null)} onConfirm={handleDelete} />
      <TimeRequestDeleteModal isOpen={bulkDeleteOpen} request={null} count={selectedIds.size} isActioning={actioningId === "bulk-delete"} onClose={() => setBulkDeleteOpen(false)} onConfirm={confirmBulkDelete} />
    </>
  );

  const decisionDialog = decision && (
    <TimeRequestDecisionDialog
      key={`${decision.request.id}:${decision.action}`}
      request={decision.request}
      action={decision.action}
      onClose={() => setDecision(null)}
      onConfirm={(remark) => submitDecision(decision.request, decision.action, remark)}
    />
  );

  if (selectedDetailRequest) {
    return (
      <div className="space-y-4">
        <TimeRequestDetailView
          request={selectedDetailRequest} employee={empMap.get(selectedDetailRequest.employee_id)} onBack={() => setDetail(null)}
          canApprove={canReviewRequest(selectedDetailRequest)} isSuperAdmin={isSuperAdmin}
          onApprove={(req) => openDecision(req, "approve")} onRequestReject={(req) => openDecision(req, "reject")}
          onRequestVoid={(req) => openDecision(req, "void")}
          onRequestDelete={(req) => setSelectedForDelete(req)}
          onRequestUpdated={(updated) => { setDetail(updated); onRefresh(); }}
        />
        {decisionDialog}
        {deleteModals}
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
                      canApprove={canReviewRequest(r)} isActioning={actioningId === r.id}
                      onDecision={openDecision} onViewDetails={(req) => setDetail(req)} onDelete={deleteFromRow}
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
          canApprove={canReviewRequest(request)} isActioning={actioningId === request.id}
          onDecision={openDecision} onViewDetails={setDetail} onDelete={deleteFromRow} />)}
      </div>
      {!loading && <Pagination totalCount={sorted.length} pageSize={pageSize} setPageSize={setPageSize} page={safePage} setPage={setPage} totalPages={totalPages} recordLabel="requests" embedded />}
      {decisionDialog}
      {deleteModals}
    </div>
  );
}
