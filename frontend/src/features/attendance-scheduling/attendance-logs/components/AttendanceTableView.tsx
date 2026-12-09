import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, memo, useMemo } from "react";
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
  isFourPunchMode?: boolean;
  holidays?: Holiday[];
  shifts?: ManagedShift[];
  scheduleTemplates?: ScheduleTemplate[];
  onSelectRecord: (record: AttendanceRecord) => void;
  onEditRecord: (record: AttendanceRecord) => void;
  onDeleteRecord: (id: number | string) => void;
  onLogTimeForEmployee?: (employeeId: string) => void;
  onRebuildBiometric?: (employeeId: string, month: string) => void;
  sortField?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (field: string) => void;
}

export const AttendanceTableView = memo(function AttendanceTableView({
  records,
  todayYMD,
  canManage,
  isFourPunchMode = false,
  holidays = [],
  shifts = [],
  scheduleTemplates = [],
  onSelectRecord,
  onEditRecord,
  onDeleteRecord,
  onLogTimeForEmployee,
  onRebuildBiometric,
  sortField,
  sortOrder,
  onSort,
}: AttendanceTableViewProps) {
  const $ui = useAppUiText();
  const [selectedIds, setSelectedIds] = useState<Set<number | string>>(new Set());

  const holidayMap = useMemo(() => {
    const map = new Map<string, Holiday>();
    holidays.forEach((h) => map.set(h.date, h));
    return map;
  }, [holidays]);

  const allSelected = records.length > 0 && records.every((r) => selectedIds.has(r.id));

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(records.map((r) => r.id)));
    }
  };

  const handleToggleSelect = (id: number | string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-left text-xs border-collapse sm:table-auto">
          <AttendanceTableHeader
            allSelected={allSelected}
            onToggleSelectAll={handleToggleSelectAll}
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
                isSelected={selectedIds.has(record.id)}
                onToggleSelect={handleToggleSelect}
                todayYMD={todayYMD}
                canManage={canManage}
                isFourPunchMode={isFourPunchMode}
                holidayMap={holidayMap}
                shifts={shifts}
                scheduleTemplates={scheduleTemplates}
                onSelectRecord={onSelectRecord}
                onEditRecord={onEditRecord}
                onDeleteRecord={onDeleteRecord}
                onLogTimeForEmployee={onLogTimeForEmployee}
                onRebuildBiometric={onRebuildBiometric}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
