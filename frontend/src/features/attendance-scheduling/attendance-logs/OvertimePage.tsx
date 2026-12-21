import { useRecordControls } from "./components/requestAppearance";
import { RequestSettingsProvider } from "./components/StatusStyleProvider";
import { RequestActions } from "./components/RequestActions";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useBranchScope } from "@/context/BranchContext";
import { useUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";
import { api } from "@/shared/lib/apiClient";
import { OvertimeRequest } from "./components/overtime/OvertimeRequest";
import { OvertimeActionDropdown } from "./components/overtime/OvertimeActionDropdown";
import { OvertimeSettingsView } from "./components/overtime/OvertimeSettingsView";
import { useMyEmployee } from "@/hooks/useMyEmployee";
import { useCanSubmitOvertime } from "./hooks/useCreateOvertime";

import { Pagination } from "./components/Pagination";
import { FilterDropdown } from "@/shared/components/ui/filter-dropdown";
import { LeaveDateRangeFilter } from "@/features/leave-holidays/leave/components/requests/LeaveDateRangeFilter";
import { OvertimeRecords, type OvertimeRecord, type SortField } from "./components/overtime/OvertimeRecords";
import { OvertimeDetailView } from "./components/overtime/OvertimeDetailView";
import { getAttendanceEmployeeName } from "./utils/employeeNameUtils";

const statusOptions: { value: OvertimeRecord["status"]; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "voided", label: "Voided" },
  { value: "cancelled", label: "Cancelled" },
];

function sortValue(row: OvertimeRecord, field: SortField) {
  if (field === "employee") return getAttendanceEmployeeName(row.employees);
  return row[field];
}

function useOvertimeData<T>(url: string) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    async function load() {
      try {
        const result = await api.get<T>(url, { signal });
        if (!controller.signal.aborted) setData(result);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    const timer = setTimeout(load, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, revision]);

  function reload() {
    setFailed(false);
    setData(undefined);
    setRevision(previous => previous + 1);
  }
  return { data, failed, reload };
}

function LoadState({ failed, reload }: Readonly<{ failed: boolean; reload: () => void }>) {
  const ui = useUiText();
  return (
    <div className="flex items-center justify-center gap-3 p-8 text-sm text-muted-foreground">
      <output>{failed ? ui("An unexpected error occurred.") : ui("Loading...")}</output>
      {failed && <Button variant="outline" onClick={reload}>{ui("Try again")}</Button>}
    </div>
  );
}

function OvertimeList({ branchId }: Readonly<{ branchId: string | null }>) {
  const ui = useUiText();
  const { attributes, filters: appearance, hiddenControls } = useRecordControls();
  const [params] = useSearchParams();
  const highlight = params.get("highlight");
  const canSubmit = useCanSubmitOvertime();
  const { employee } = useMyEmployee();
  const { isSuperAdmin } = useBranchScope();
  const [action, setAction] = useState<"direct" | "request" | "request_for" | "settings" | null>(null);
  const close = () => setAction(null);
  const [search, setSearch] = useState("");
  const [detailId, setDetailId] = useState<string>();
  const [status, setStatus] = useState("all");
  const [dateRange, setDateRange] = useState<{ start: string; end: string } | null>(null);
  const hideDate = hiddenControls?.includes("Date");
  const hideStatus = hiddenControls?.includes("Status");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<{ field: SortField; ascending: boolean }>({ field: "from_date", ascending: false });
  // The picker spans branches. Let the server apply the viewer's attendance scope.
  const { data, failed, reload } = useOvertimeData<OvertimeRecord[]>("/attendance/overtime");

  useEffect(() => {
    if (hideDate) setDateRange(null);
    if (hideStatus) setStatus("all");
    if (hideDate || hideStatus) setPage(1);
  }, [hideDate, hideStatus]);

  function refresh() {
    setPage(1);
    reload();
  }

  function clearFilters() {
    setSearch("");
    setStatus("all");
    setDateRange(null);
    setPage(1);
  }

  function showSavedRecords() {
    clearFilters();
    refresh();
  }

  if (canSubmit && action === "request" && employee) {
    const self = { ...employee, role: employee.role ?? "", department: employee.department ?? "" };
    return <OvertimeRequest key={self.id} mode="request" employee={self} onBack={close} onSaved={showSavedRecords} />;
  }
  if (canSubmit && (action === "request_for" || action === "direct")) {
    return <OvertimeRequest key={action} mode={action} branchId={branchId} onBack={close} onSaved={showSavedRecords} />;
  }
  if (canSubmit && action === "settings") {
    return <OvertimeSettingsView onBack={close} canManage={isSuperAdmin} />;
  }
  const detail = detailId && data?.find(row => row.id === detailId);
  if (detail) {
    return <OvertimeDetailView key={detail.id} record={detail}
      onBack={() => setDetailId(undefined)}
      onSaved={() => { setDetailId(undefined); reload(); }} />;
  }
  const term = search.trim().toLowerCase();
  const filtered = (data ?? []).filter(row => {
    if (status !== "all" && row.status !== status) return false;
    if (dateRange?.start && row.to_date < dateRange.start) return false;
    if (dateRange?.end && row.from_date > dateRange.end) return false;
    const employee = row.employees;
    return [getAttendanceEmployeeName(employee), employee?.display_name, employee?.full_name,
      employee?.first_name, employee?.last_name, row.overtime_type, row.reason, row.remark]
      .join(" ").toLowerCase().includes(term);
  });
  filtered.sort((a, b) => {
    const comparison = sortValue(a, sort.field).localeCompare(sortValue(b, sort.field));
    return sort.ascending ? comparison : -comparison;
  });
  const highlightedIndex = highlight ? filtered.findIndex(row => row.id === highlight) : -1;
  if (highlightedIndex > 0) filtered.unshift(...filtered.splice(highlightedIndex, 1));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages);
  const offset = (currentPage - 1) * pageSize;

  return (
    <div className="w-full space-y-5 p-3 font-sans sm:p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <h1 className="text-xl font-normal tracking-tight sm:text-2xl">{ui("Overtime")}</h1>
        <div className="flex items-center gap-2">
          {!canSubmit && <RequestActions />}
          {canSubmit && <OvertimeActionDropdown
            canRequestSelf={Boolean(employee)}
            onCreateNew={() => setAction("direct")}
            onCreateRequest={() => setAction("request")}
            onCreateRequestFor={() => setAction("request_for")}
            onOpenSettings={() => setAction("settings")}
          />}
        </div>
      </div>
      <div className="rounded-xl border border-border bg-card">
        <section {...attributes} aria-label={ui("Overtime Logs")} className="flex flex-col gap-2.5 border-b border-border p-4 md:flex-row md:flex-wrap md:items-center">
          <div className="relative w-full md:max-w-sm md:flex-1">
            <i aria-hidden="true" className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground" />
            <input type="search" aria-label={ui("Search")} placeholder={appearance?.placeholder ?? ui("Search...")}
              className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm focus-visible:ring-2 focus-visible:ring-primary md:h-10"
              value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
          </div>
          <div className="record-filter-actions flex flex-wrap items-center gap-2 md:ml-auto">
            {!hideDate && <LeaveDateRangeFilter
              emptyLabel={appearance?.dateLabel}
              dateFrom={dateRange?.start ?? ""}
              dateTo={dateRange?.end ?? ""}
              onChange={(start, end) => {
                setDateRange(start || end ? { start, end } : null);
                setPage(1);
              }}
            />}
            {!hideStatus && <FilterDropdown
              label={appearance?.label ?? ui("Status")}
              value={status}
              options={[
                { value: "all", label: appearance?.label ?? ui("All Statuses") },
                ...statusOptions.map(option => ({ ...option, label: ui(option.label) })),
              ]}
              onChange={value => { setStatus(value); setPage(1); }}
            />}
            <Button type="button" variant="outline" size="sm" className="h-9 rounded-full shadow-none md:h-10 md:rounded-lg" disabled={!data} onClick={refresh}>
              <i aria-hidden="true" className="ri-refresh-line" />{ui("Refresh")}
            </Button>
            {Boolean(search || status !== "all" || dateRange) && (
              <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>{ui("Clear filters")}</Button>
            )}
          </div>
        </section>
        {data ? <>
          <OvertimeRecords records={filtered.slice(offset, offset + pageSize)} offset={offset} highlight={highlight}
            onView={setDetailId} onSaved={reload} sort={sort} onSort={field => {
              setSort(previous => ({ field, ascending: previous.field !== field || !previous.ascending }));
              setPage(1);
            }} />
          <Pagination totalCount={filtered.length} pageSize={pageSize} setPageSize={setPageSize}
            page={currentPage} setPage={setPage} totalPages={pages} recordLabel="Overtime Logs" embedded />
        </> : <LoadState failed={failed} reload={refresh} />}
      </div>
    </div>
  );
}

export default function OvertimePage() {
  const { loading, targetBranch, isPartnerBranchBlocked, userBranchName, userBranchId } = useBranchScope();
  const ui = useUiText();
  if (loading) return <output className="block p-5">{ui("Loading...")}</output>;
  if (isPartnerBranchBlocked) {
    return <PartnerBranchPrivacyShield moduleName="Time & Attendance" userBranchName={userBranchName} hasNoBranch={!userBranchId} />;
  }
  return (
    <RequestSettingsProvider module="overtime">
      <OvertimeList key={targetBranch} branchId={targetBranch} />
    </RequestSettingsProvider>
  );
}
