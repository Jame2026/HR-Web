import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord, ViewMode } from "../types";
import { Pagination } from "../components/Pagination";
import { AttendanceTableView } from "../components/AttendanceTableView";

import type { Holiday } from "@/features/leave-holidays";

interface RecordsTabProps {
  filteredRecords: AttendanceRecord[];
  pagedRecords: AttendanceRecord[];
  viewMode?: ViewMode;
  todayYMD: string;
  canManage: boolean;
  isFourPunchMode?: boolean;
  holidays?: Holiday[];
  shifts?: import("@/features/attendance-scheduling/attendance-logs/components/shifts-manager/types").ManagedShift[];
  scheduleTemplates?: import("@/features/attendance-scheduling/schedule-templates/types").ScheduleTemplate[];
  pageSize: number;
  setPageSize: (size: number) => void;
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
  onSelectRecord: (record: AttendanceRecord) => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onDeleteRecord: (id: number | string) => void;
  onLogTimeForEmployee?: (employeeId: string) => void;
  onRebuildBiometric?: (employeeId: string, month: string) => void;
  totalRecordsCount?: number;
  onResetFilters?: () => void;
  isFiltered?: boolean;
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
}

export const RecordsTab = memo(function RecordsTab({
  filteredRecords,
  pagedRecords,
  todayYMD,
  canManage,
  isFourPunchMode = false,
  holidays = [],
  shifts = [],
  scheduleTemplates = [],
  pageSize,
  setPageSize,
  page,
  setPage,
  totalPages,
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
  onLogTimeForEmployee,
  onRebuildBiometric,
  totalRecordsCount,
  onResetFilters,
  isFiltered,
  sortField,
  sortOrder,
  onSort,
}: RecordsTabProps) {
  const $ui = useAppUiText();
  if (filteredRecords.length === 0) {
    return (
      <div className="text-center py-16 bg-white rounded-3xl border border-border shadow-2xs">
        <div className="w-14 h-14 bg-muted text-muted-foreground rounded-2xl flex items-center justify-center text-3xl mx-auto mb-3">
          <i className="ri-calendar-close-line" />
        </div>
        <h3 className="text-base font-bold text-foreground">{$ui("No Attendance Records Found")}</h3>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{$ui("No entries match your selected date range and filter parameters. Try adjusting your date range or search.")}</p>
      </div>
    );
  }

  return (
    <div>
      {isFiltered && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/80 px-4 py-2.5 text-xs text-blue-900 shadow-2xs dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-200">
          <div className="hidden items-center gap-2 flex-wrap sm:flex">
            <i className="ri-filter-3-fill text-primary dark:text-sky-400 text-sm" />
            <span>
              {$ui("Filters are active: Showing")}{" "}
              <strong>{filteredRecords.length}</strong>{" "}
              {totalRecordsCount !== undefined ? $ui("of {{value0}}", { value0: (totalRecordsCount) }) : ""}{" "}
              {$ui("records.")}
            </span>
          </div>
          {onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-bold text-primary hover:underline dark:text-sky-400"
            >
              <i className="ri-refresh-line" />
              <span className="sm:hidden">{$ui("Clear Filters")}</span>
              <span className="hidden sm:inline">{$ui("Clear Filters (Show All Dates)")}</span>
            </button>
          )}
        </div>
      )}

      <AttendanceTableView
        records={pagedRecords}
        todayYMD={todayYMD}
        canManage={canManage}
        isFourPunchMode={isFourPunchMode}
        holidays={holidays}
        shifts={shifts}
        scheduleTemplates={scheduleTemplates}
        onSelectRecord={onSelectRecord}
        onEditRecord={onEditRecord}
        onDeleteRecord={onDeleteRecord}
        onLogTimeForEmployee={onLogTimeForEmployee}
        onRebuildBiometric={onRebuildBiometric}
        sortField={sortField}
        sortOrder={sortOrder}
        onSort={onSort}
      />

      <Pagination
        totalCount={filteredRecords.length}
        pageSize={pageSize}
        setPageSize={setPageSize}
        page={page}
        setPage={setPage}
        totalPages={totalPages}
      />
    </div>
  );
});
