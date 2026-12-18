import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AttendanceRecord, AttendanceScheduleOverride } from "../types";
import { Pagination } from "../components/Pagination";
import { AttendanceTableView } from "../components/AttendanceTableView";

import type { Holiday } from "@/features/leave-holidays";
import type { AvailableShiftItem } from "@/features/attendance-scheduling/monthly-schedule/types";
import type { ScheduleOverrideAction } from "../services/attendanceSettingsService";

interface RecordsTabProps {
  filteredRecords: AttendanceRecord[];
  pagedRecords: AttendanceRecord[];
  todayYMD: string;
  canManage: boolean;
  holidays?: Holiday[];
  shifts?: import("@/features/attendance-scheduling/attendance-logs/components/shifts-manager/types").ManagedShift[];
  scheduleTemplates?: import("@/features/attendance-scheduling/schedule-templates/types").ScheduleTemplate[];
  scheduleOverrides?: AttendanceScheduleOverride[];
  availableShifts?: AvailableShiftItem[];
  canEditSchedule?: boolean;
  onScheduleOverride?: (employeeId: string, date: string, action: ScheduleOverrideAction) => void | Promise<void>;
  pageSize: number;
  setPageSize: (size: number) => void;
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
  onSelectRecord: (record: AttendanceRecord) => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onDeleteRecord: (id: number | string) => void;
  onLogTimeForEmployee?: (employeeId: string) => void;
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
}

export const RecordsTab = memo(function RecordsTab({
  filteredRecords,
  pagedRecords,
  todayYMD,
  canManage,
  holidays = [],
  shifts = [],
  scheduleTemplates = [],
  scheduleOverrides = [],
  availableShifts = [],
  canEditSchedule = false,
  onScheduleOverride,
  pageSize,
  setPageSize,
  page,
  setPage,
  totalPages,
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
  onLogTimeForEmployee,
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
      <AttendanceTableView
        records={pagedRecords}
        todayYMD={todayYMD}
        canManage={canManage}
        holidays={holidays}
        shifts={shifts}
        scheduleTemplates={scheduleTemplates}
        scheduleOverrides={scheduleOverrides}
        availableShifts={availableShifts}
        canEditSchedule={canEditSchedule}
        onScheduleOverride={onScheduleOverride}
        onSelectRecord={onSelectRecord}
        onEditRecord={onEditRecord}
        onDeleteRecord={onDeleteRecord}
        onLogTimeForEmployee={onLogTimeForEmployee}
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
