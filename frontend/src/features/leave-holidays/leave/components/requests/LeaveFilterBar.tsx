import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { LeaveRequest } from "../../types";
import { LEAVE_TYPE_CONFIG, STATUS_CONFIG } from "../../constants";
import { LeaveExportMenu } from "../LeaveExportMenu";
import { LeaveOrgFilterDropdown } from "./LeaveOrgFilterDropdown";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { FilterToolbar, filterSelectClassName } from "@/shared/components/ui/filter-toolbar";

interface LeaveFilterBarProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  leaveTypeFilter: string;
  setLeaveTypeFilter: (type: string) => void;
  departmentFilter: string;
  setDepartmentFilter: (dept: string) => void;
  departments: string[];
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
  setPage: (page: number) => void;
  filteredRequests?: LeaveRequest[];
  selectedRequests?: LeaveRequest[];
  onToast?: (toast: { type: "success" | "info" | "error"; message: string }) => void;
}

export const LeaveFilterBar = memo(function LeaveFilterBar({
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  leaveTypeFilter,
  setLeaveTypeFilter,
  departmentFilter,
  setDepartmentFilter,
  departments,
  buFilter,
  setBuFilter,
  siteFilter,
  setSiteFilter,
  divisionFilter,
  setDivisionFilter,
  positionFilter,
  setPositionFilter,
  buOptions,
  siteOptions,
  divisions,
  positions,
  setPage,
  filteredRequests,
  selectedRequests,
  onToast,
}: LeaveFilterBarProps) {
  const $ui = useAppUiText();
  const [showFilters, setShowFilters] = useState(false);

  const filterCount = [
    statusFilter !== "all" && statusFilter,
    leaveTypeFilter !== "all" && leaveTypeFilter,
    departmentFilter !== "all" && departmentFilter,
    buFilter,
    siteFilter !== "all" && siteFilter,
    divisionFilter,
    positionFilter,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setLeaveTypeFilter("all");
    setDepartmentFilter("all");
    setBuFilter("");
    setSiteFilter("all");
    setDivisionFilter("");
    setPositionFilter("");
    setPage(1);
  };

  const resultCount = filteredRequests?.length;

  return (
    <section aria-label={$ui("Leave Requests")} className="rounded-xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-4 sm:px-5">
        <h2 className="text-sm font-semibold text-foreground">{$ui("Leave Requests")}</h2>
        {resultCount !== undefined && (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {$ui(resultCount === 1 ? "{{value0}} request" : "{{value0}} requests", { value0: resultCount.toLocaleString() })}
          </span>
        )}
      </div>
      <FilterToolbar
        className="border-b-0"
        searchValue={searchQuery}
        onSearchChange={(value) => {
          setSearchQuery(value);
          setPage(1);
        }}
        searchPlaceholder={$ui("Search employee or reason...")}
        searchAriaLabel={$ui("Search employee or reason...")}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowFilters((open) => !open)}
              aria-expanded={showFilters}
              aria-controls="leave-request-filters"
            >
              <AppIcon className="ri-filter-3-line size-4" />
              {$ui("Filters")}
              {filterCount > 0 && (
                <span className="rounded bg-primary/10 px-1.5 text-primary tabular-nums">{filterCount}</span>
              )}
            </Button>
            {filteredRequests && (
              <LeaveExportMenu
                filteredRequests={filteredRequests}
                selectedRequests={selectedRequests}
                onToast={onToast}
              />
            )}
          </>
        }
        quickFilters={
          <>
            <select
              aria-label={$ui("Status")}
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
              className={filterSelectClassName}
            >
              <option value="all">{$ui("All Statuses")}</option>
              {Object.keys(STATUS_CONFIG).map((status) => (
                <option key={status} value={status}>
                  {$ui(STATUS_CONFIG[status].label)}
                </option>
              ))}
            </select>
            <select
              aria-label={$ui("Leave Type")}
              value={leaveTypeFilter}
              onChange={(event) => {
                setLeaveTypeFilter(event.target.value);
                setPage(1);
              }}
              className={filterSelectClassName}
            >
              <option value="all">{$ui("All Leave Types")}</option>
              {Object.keys(LEAVE_TYPE_CONFIG).map((type) => (
                <option key={type} value={type}>
                  {$ui(LEAVE_TYPE_CONFIG[type].label)}
                </option>
              ))}
            </select>
            {(filterCount > 0 || searchQuery) && (
              <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
                {$ui("Clear Filters")}
              </Button>
            )}
          </>
        }
        advancedOpen={showFilters}
        advancedId="leave-request-filters"
        advancedFilters={
          <LeaveOrgFilterDropdown
            buFilter={buFilter}
            setBuFilter={setBuFilter}
            siteFilter={siteFilter}
            setSiteFilter={setSiteFilter}
            divisionFilter={divisionFilter}
            setDivisionFilter={setDivisionFilter}
            departmentFilter={departmentFilter}
            setDepartmentFilter={setDepartmentFilter}
            positionFilter={positionFilter}
            setPositionFilter={setPositionFilter}
            buOptions={buOptions}
            siteOptions={siteOptions}
            divisions={divisions}
            departments={departments}
            positions={positions}
          />
        }
      />
    </section>
  );
});
