import { useState } from "react";
import { createPortal } from "react-dom";
import { usePermissions } from "@/features/auth";
import { AttendanceScheduleEditMenu } from "../attendance-logs/components/AttendanceScheduleEditMenu";
import { CreateOvertimeForm } from "../attendance-logs/components/overtime/CreateOvertimeForm";
import type { Employee } from "../attendance-logs/types";
import { ScheduleMatrixModalsContainer } from "./ScheduleMatrixModalsContainer";
import type { AvailableShiftItem } from "./types";

export interface ContextMenuTarget {
  empId: string;
  empName: string;
  employeeCode: string;
  dateString: string;
  dayNumber: number;
  currentCode: string;
  status?: string;
  clockIn?: string | null;
  clockOut?: string | null;
}

interface ScheduleMatrixContextMenuProps {
  position: { x: number; y: number } | null;
  target: ContextMenuTarget | null;
  onClose: () => void;
  employee?: Employee;
  onViewAttendanceLog?: (target: ContextMenuTarget) => void;
  showLog?: boolean;
  canEditSchedule: boolean;
  availableShifts: AvailableShiftItem[];
  onSelectShift: (shiftId: string) => void;
  onSetDayOff: () => void;
  onClearAssignment: () => void;
}

type Request = { target: ContextMenuTarget; mode: "self" | "for_employee" };

export function ScheduleMatrixContextMenu({
  position, target, employee, onViewAttendanceLog, showLog, ...actions
}: Readonly<ScheduleMatrixContextMenuProps>) {
  const { can, isSuperAdmin } = usePermissions();
  const [log, setLog] = useState<ContextMenuTarget | null>(null);
  const [leave, setLeave] = useState<Request | null>(null);
  const [mission, setMission] = useState<Request | null>(null);
  const [overtime, setOvertime] = useState<{ employee: Employee; date: string } | null>(null);
  const allowOvertime = isSuperAdmin || can("overtime");

  return <>
    {position && target && <AttendanceScheduleEditMenu
      {...actions}
      position={position}
      onViewAttendanceLog={showLog ? () => (onViewAttendanceLog ?? setLog)(target) : undefined}
      onCreateLeave={mode => setLeave({ target, mode })}
      onCreateMission={mode => setMission({ target, mode })}
      onOvertime={allowOvertime && employee ? () => setOvertime({ employee, date: target.dateString }) : undefined}
    />}
    {(leave || mission || log) && <ScheduleMatrixModalsContainer
      logModalTarget={log} leaveModal={leave} missionModal={mission}
      onCloseLog={() => setLog(null)} onCloseLeave={() => setLeave(null)} onCloseMission={() => setMission(null)}
    />}
    {overtime && createPortal(
      <div className="request-form-panel fixed inset-0 z-[45] overflow-y-auto bg-background md:left-[var(--sidebar-width,280px)] sidebar-aware-panel">
        <CreateOvertimeForm employees={[overtime.employee]} initialEmployeeId={overtime.employee.id}
          initialDate={overtime.date} isEmployeeFixed formMode="request_for" onBack={() => setOvertime(null)} />
      </div>, document.body)}
  </>;
}
