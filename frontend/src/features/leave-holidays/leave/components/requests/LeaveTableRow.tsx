import { RecordStatus, useRecordColumns } from "@/features/attendance-scheduling/attendance-logs/components/requestAppearance";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";
import {
  extractReasonAndRemark,
  formatDateTime,
  formatDMY,
  formatLeaveApprovalLine,
  formatLeaveDurationLine,
  getLeaveEmployeeName,
  leaveStatusStyle,
} from "../../utils/leaveDisplayUtils";
import { formatBiometricId } from "@/lib/biometricUtils";
import { resolveLeaveType, type LeaveTypeOption } from "../../utils/leaveTypeResolver";
import { safeLeaveColor } from "../../utils/leaveTypeStyle";
import { withoutClosingNote } from "../../utils/leaveDecisionNotes";
import { EmployeeAvatar } from "./EmployeeAvatar";
import { LeaveDecisionNotes } from "./LeaveDecisionNotes";
import { LeaveRowActionsDropdown } from "./LeaveRowActionsDropdown";

interface LeaveTableRowProps {
  request: LeaveRequest;
  /** Live leave types, so a type created later renders with its own colour. */
  leaveTypes: LeaveTypeOption[];
  /** Absolute position in the filtered list, so page 2 starts at 21. */
  rowNumber: number;
  canAct: boolean;
  actionLabel: string;
  canCancel: boolean;
  canDelete?: boolean;
  onInspect: (req: LeaveRequest) => void;
  onApprove: (req: LeaveRequest) => void;
  onReject: (req: LeaveRequest) => void;
  onCancel: (req: LeaveRequest) => void;
  onDelete?: (req: LeaveRequest) => void;
}

const cell = "px-3.5 py-3 align-middle";

export const LeaveTableRow = memo(function LeaveTableRow({
  request: r,
  leaveTypes,
  rowNumber,
  canAct,
  actionLabel,
  canCancel,
  canDelete,
  onInspect,
  onApprove,
  onReject,
  onCancel,
  onDelete,
}: LeaveTableRowProps) {
  const { columnProps } = useRecordColumns();
  const $ui = useAppUiText();
  const type = resolveLeaveType(r.leave_type, leaveTypes);
  const status = leaveStatusStyle(r.status);
  const { cleanReason, cleanRemark } = extractReasonAndRemark(r.reason, r.remark);
  const reason = withoutClosingNote(cleanReason) || "—";
  const empName = getLeaveEmployeeName(r.employees);
  const bioId = formatBiometricId(r.employees?.biometric_user_id || r.employees?.employee_code);
  const isRecorded = r.status === "recorded";
  const approverName = isRecorded ? "" : formatLeaveApprovalLine(r, $ui);
  const dateRange = r.start_date === r.end_date
    ? formatDMY(r.start_date)
    : `${formatDMY(r.start_date)} – ${formatDMY(r.end_date)}`;
  const requestedAt = formatDateTime(r.created_at);

  return (
    <tr
      id={`leave-request-desktop-${r.id}`}
      className="border-b border-[#EEF2F6] transition-colors last:border-0 hover:bg-[#F8FAFC]"
    >
      <td {...columnProps("No.")} className={`${cell} text-xs tabular-nums text-[#64748B]`}>{rowNumber}</td>

      <td {...columnProps("Employee")} className={cell}>
        <div className="flex items-center gap-2.5">
          <EmployeeAvatar employee={r.employees} size={34} />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-[#0F172A]">{empName}</div>
            {bioId && <div className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">{$ui("ID")} {bioId}</div>}
          </div>
        </div>
      </td>

      <td {...columnProps("Leave Type")} className={cell}>
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-[2px]" style={{ backgroundColor: safeLeaveColor(type.color) }} />
          <span className="text-[13px] font-medium text-[#0F172A]">{type.name}</span>
        </div>
        {type.khmerName && (
          <p className="mt-0.5 pl-4 text-[11px] text-[#64748B]" lang="km">{type.khmerName}</p>
        )}
      </td>

      <td {...columnProps("Date")} className={`${cell} whitespace-nowrap`}>
        <div className="text-[13px] font-semibold tabular-nums text-[#0F172A]">{dateRange}</div>
        <div className="mt-0.5 text-[11px] text-[#64748B]">{formatLeaveDurationLine(r)}</div>
      </td>

      <td {...columnProps("Reason")} className={cell}>
        <p className="max-w-[260px] truncate text-[13px] text-[#0F172A]" title={reason}>{reason}</p>
        <LeaveDecisionNotes request={r} className="mt-0.5 max-w-[260px] text-[11px] text-[#64748B]" />
        {requestedAt && (
          <div className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">{$ui("Requested")} {requestedAt}</div>
        )}
      </td>

      <td {...columnProps("Remark")} className={cell}>
        <p className={`max-w-[220px] truncate text-[13px] ${cleanRemark === "—" ? "text-[#64748B]" : "text-[#0F172A]"}`}>
          {cleanRemark}
        </p>
        <div className="mt-0.5 max-w-[220px] whitespace-normal break-words text-[11px] text-[#64748B]" title={isRecorded ? (r.recorded_by || "") : approverName}>
          {isRecorded ? (r.recorded_by || "—") : (approverName || "—")}
        </div>
      </td>

      <td {...columnProps("Status")} className={`${cell} whitespace-nowrap text-center`}>
        <RecordStatus {...status} />
      </td>

      <td className="px-2 py-1 text-right">
        <LeaveRowActionsDropdown
          request={r}
          canAct={canAct}
          actionLabel={actionLabel}
          canCancel={canCancel}
          canDelete={canDelete}
          onInspect={onInspect}
          onApprove={onApprove}
          onReject={onReject}
          onCancel={onCancel}
          onDelete={onDelete}
        />
      </td>
    </tr>
  );
});
