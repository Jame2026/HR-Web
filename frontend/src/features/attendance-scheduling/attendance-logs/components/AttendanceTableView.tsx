import { memo, useMemo } from "react";
import type { AttendanceRecord } from "../types";
import type { Holiday } from "@/features/leave-holidays";
import type { ManagedShift } from "./shifts-manager/types";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";
import { AttendanceTableHeader } from "./AttendanceTableHeader";
import { AttendanceTableRow } from "./AttendanceTableRow";

interface AttendanceTableViewProps {
  records: AttendanceRecord[];
  todayYMD: string;
  canManage: boolean;
  holidays?: Holiday[];
  shifts?: ManagedShift[];
  scheduleTemplates?: ScheduleTemplate[];
  onSelectRecord: (record: AttendanceRecord) => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onDeleteRecord: (id: number | string) => void;
  onLogTimeForEmployee?: (employeeId: string) => void;
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
}

export const AttendanceTableView = memo(function AttendanceTableView({
  records,
  todayYMD,
  canManage,
  holidays = [],
  shifts = [],
  scheduleTemplates = [],
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
  onLogTimeForEmployee,
  sortField,
  sortOrder,
  onSort,
}: AttendanceTableViewProps) {
  const holidayMap = useMemo(() => {
    const map = new Map<string, Holiday>();
    holidays.forEach((h) => map.set(h.date, h));
    return map;
  }, [holidays]);

  return (
    <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-left text-xs border-collapse sm:table-auto">
          <AttendanceTableHeader
            sortField={sortField}
            sortOrder={sortOrder}
            onSort={onSort}
          />
          <tbody className="divide-y divide-border">
            {records.map((record, idx) => (
              <AttendanceTableRow
                key={record.id}
                record={record}
                index={idx}
                todayYMD={todayYMD}
                canManage={canManage}
                holidayMap={holidayMap}
                shifts={shifts}
                scheduleTemplates={scheduleTemplates}
                onSelectRecord={onSelectRecord}
                onEditRecord={onEditRecord}
                onDeleteRecord={onDeleteRecord}
                onLogTimeForEmployee={onLogTimeForEmployee}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
