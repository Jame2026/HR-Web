import { usePermissions } from "@/features/auth";
import { useStatusPreferences } from "./attendanceStatusPreferences";
import { scheduleActions } from "./recordVisibility";
import { memo, useCallback, useMemo, useState } from "react";
import type { AttendanceRecord, AttendanceScheduleOverride } from "../types";
import type { Holiday } from "@/features/leave-holidays";
import type { ManagedShift } from "./shifts-manager/types";
import type { ScheduleTemplate } from "@/features/attendance-scheduling/schedule-templates/types";
import type { AvailableShiftItem } from "@/features/attendance-scheduling/monthly-schedule/types";
import type { ScheduleOverrideAction } from "../services/attendanceSettingsService";
import { AttendanceTableHeader } from "./AttendanceTableHeader";
import { AttendanceTableRow } from "./AttendanceTableRow";
import { ScheduleMatrixContextMenu } from "../../monthly-schedule/ScheduleMatrixContextMenu";
import { getAttendanceEmployeeName } from "../utils/employeeNameUtils";

interface AttendanceTableViewProps {
  records: AttendanceRecord[];
  todayYMD: string;
  canManage: boolean;
  holidays?: Holiday[];
  shifts?: ManagedShift[];
  scheduleTemplates?: ScheduleTemplate[];
  scheduleOverrides?: AttendanceScheduleOverride[];
  availableShifts?: AvailableShiftItem[];
  canEditSchedule?: boolean;
  onScheduleOverride?: (employeeId: string, date: string, action: ScheduleOverrideAction) => void | Promise<void>;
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
  scheduleOverrides = [],
  availableShifts = [],
  canEditSchedule = false,
  onScheduleOverride,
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

  const scheduleOverrideMap = useMemo(() => {
    const map = new Map<string, AttendanceScheduleOverride>();
    scheduleOverrides.forEach((override) => {
      map.set(`${override.employee_id}_${override.date.slice(0, 10)}`, override);
    });
    return map;
  }, [scheduleOverrides]);

  const [scheduleMenu, setScheduleMenu] = useState<{
    position: { x: number; y: number };
    record: AttendanceRecord;
    employeeId: string;
    date: string;
  } | null>(null);

  const employee = scheduleMenu?.record.employees;
  const { hiddenActions } = useStatusPreferences();
  const { can, isSuperAdmin } = usePermissions();
  const allowOvertime = isSuperAdmin || can("overtime");
  const hasActions = scheduleActions.some(action => !hiddenActions?.includes(action) && (action !== "Overtime" || allowOvertime));
  const editableSchedule = Boolean(canEditSchedule && onScheduleOverride && hasActions);

  const handleOpenScheduleMenu = useCallback((record: AttendanceRecord, position: { x: number; y: number }) => {
    setScheduleMenu({ record, position, employeeId: record.employee_id, date: record.date.slice(0, 10) });
  }, []);

  const handleScheduleAction = useCallback((action: ScheduleOverrideAction) => {
    if (!scheduleMenu || !onScheduleOverride) return;
    const { employeeId, date } = scheduleMenu;
    setScheduleMenu(null);
    onScheduleOverride(employeeId, date, action);
  }, [scheduleMenu, onScheduleOverride]);

  return (
    <div className="bg-card text-card-foreground rounded-2xl border border-border shadow-2xs overflow-hidden">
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
                scheduleOverride={scheduleOverrideMap.get(`${record.employee_id}_${record.date.slice(0, 10)}`)}
                onOpenScheduleMenu={editableSchedule ? handleOpenScheduleMenu : undefined}
                onSelectRecord={onSelectRecord}
                onEditRecord={onEditRecord}
                onDeleteRecord={onDeleteRecord}
                onLogTimeForEmployee={onLogTimeForEmployee}
              />
            ))}
          </tbody>
        </table>
      </div>

      {editableSchedule && (
        <ScheduleMatrixContextMenu
          canEditSchedule
          employee={employee}
          target={scheduleMenu && {
            empId: scheduleMenu.employeeId, empName: getAttendanceEmployeeName(employee),
            employeeCode: employee?.employee_code ?? "", dateString: scheduleMenu.date,
            dayNumber: Number(scheduleMenu.date.slice(-2)), currentCode: "",
          }}
          position={scheduleMenu?.position ?? null}
          availableShifts={availableShifts}
          onClose={() => setScheduleMenu(null)}
          onSelectShift={(shiftId) => handleScheduleAction({ kind: "shift", shiftId })}
          onSetDayOff={() => handleScheduleAction({ kind: "off" })}
          onClearAssignment={() => handleScheduleAction({ kind: "clear" })}
        />
      )}
    </div>
  );
});
