import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo } from "react";
import type { LeaveRequest } from "../../types";
import {
  formatDMY,
  formatDateTime,
  formatMinutesOfDay,
  getLeaveEmployeeName,
  getLeaveEmployeeInitials,
  extractReasonAndRemark,
} from "../../utils/leaveDisplayUtils";
import { LeaveRowActionsDropdown } from "./LeaveRowActionsDropdown";
import { formatBiometricId } from "@/lib/biometricUtils";
import { resolveLeaveType, type LeaveTypeOption } from "../../utils/leaveTypeResolver";
import { readableTextOn, safeLeaveColor, withAlpha } from "../../utils/leaveTypeStyle";

interface LeaveTableRowProps {
  request: LeaveRequest;
  /** Live leave types, so a type created later renders with its own colour. */
  leaveTypes: LeaveTypeOption[];
  index: number;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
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

export const LeaveTableRow = memo(function LeaveTableRow({
  request: r,
  leaveTypes,
  index,
  isSelected,
  onToggleSelect,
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
  const $ui = useAppUiText();
  const typeInfo = resolveLeaveType(r.leave_type, leaveTypes);
  const typeColor = safeLeaveColor(typeInfo.color);
  const periodLabel = r.period === "hourly" ? "Hourly" : r.period === "half" ? "Half shift" : "Daily";
  // Half days are stored on the same row as the requested minutes, so show which half.
  const halfLabel = useMemo(() => {
    if (r.period !== "hourly") return "";
    const start = r.start_minute;
    const end = r.end_minute;
    if (start == null || end == null) return "";
    return `${formatMinutesOfDay(start)}–${formatMinutesOfDay(end)}`;
  }, [r.period, r.start_minute, r.end_minute]);
  const empName = getLeaveEmployeeName(r.employees);
  const empCode = r.employees?.employee_code || r.employees?.biometric_user_id || r.employee_id.slice(0, 5);
  const rawBio = r.employees?.biometric_user_id || r.employees?.employee_code;
  const bName = Array.isArray((r.employees as any)?.branches)
    ? (r.employees as any)?.branches[0]?.name
    : (r.employees as any)?.branches?.name || (r.employees as any)?.bu_full_name || "";
  const bioId = formatBiometricId(rawBio, bName);

  const { cleanReason, cleanRemark } = extractReasonAndRemark(r.reason, r.remark);

  const dateRangeStr = r.start_date === r.end_date
    ? `${formatDMY(r.start_date)} - ${formatDMY(r.end_date)}`
    : `${formatDMY(r.start_date)} - ${formatDMY(r.end_date)}`;

  const approver = r.approvers?.[0] ?? null;

  return (
    <tr
      className={`border-b border-border hover:bg-accent transition-colors ${
        isSelected ? "bg-blue-50/40" : ""
      }`}
    >
      <td className="px-4 py-3 text-center">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(r.id)}
          className="w-4 h-4 rounded border-input text-primary focus:ring-0 cursor-pointer"
        />
      </td>

      <td className="px-3 py-3 text-xs text-muted-foreground font-medium">
        {index + 1}
      </td>

      <td className="px-4 py-3 min-w-[220px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
            style={{ backgroundColor: typeColor, color: readableTextOn(typeColor) }}
          >
            <i className="ri-calendar-event-line text-[11px]" aria-hidden="true" />
            <span>{typeInfo.code}</span>
          </span>
          <span className="font-semibold text-foreground text-[13px] leading-snug">{typeInfo.name}</span>
        </div>
        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
          <span
            className="px-1.5 py-0.5 text-[10px] font-medium rounded"
            style={{ backgroundColor: withAlpha(typeColor, 0.14), color: typeColor }}
          >
            {$ui(periodLabel)}
          </span>
          <span className="px-1.5 py-0.5 bg-white border border-input text-foreground text-[10px] font-medium rounded">
            {r.days} {r.days === 1 ? $ui("day") : $ui("days")}
          </span>
        </div>
      </td>

      <td className="px-4 py-3 whitespace-nowrap min-w-[170px]">
        <div className="flex items-center gap-2.5">
          {r.employees?.avatar_url ? (
            <img
              src={r.employees.avatar_url}
              alt={empName}
              className="w-8 h-8 rounded-full object-cover border border-border"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-200 text-foreground font-semibold text-xs flex items-center justify-center shrink-0">
              {$ui(getLeaveEmployeeInitials(r.employees))}
            </div>
          )}
          <div className="min-w-0">
            <div className="font-bold text-foreground text-[13px]">{empName}</div>
            {bioId ? (
              <div className="mt-0.5">
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-muted border border-border text-foreground shrink-0"
                  title={$ui("Biometric ID: {{value0}}", { value0: (bioId) })}
                >
                  <i className="ri-fingerprint-line text-[10.5px] text-primary" />
                  <span>{bioId}</span>
                </span>
              </div>
            ) : (
              <span className="inline-block mt-0.5 px-1 py-0.1 border border-input rounded text-[10px] text-muted-foreground font-mono">
                {empCode}
              </span>
            )}
          </div>
        </div>
      </td>

      <td className="px-4 py-3 whitespace-nowrap min-w-[190px]">
        <div className="text-xs font-semibold text-foreground">{dateRangeStr}</div>
        <div className="flex items-center gap-1 mt-1.5 flex-wrap">
          <span className="px-1.5 py-0.5 bg-[#3b82f6] text-white text-[10px] font-semibold rounded">
            {r.days} {$ui("Days")}
          </span>
          <span
            className="px-1.5 py-0.5 text-[10px] font-semibold rounded"
            style={{ backgroundColor: typeColor, color: readableTextOn(typeColor) }}
          >
            {typeInfo.code} : - {r.days} {$ui("Days")}
          </span>
          {halfLabel && (
            <span className="px-1.5 py-0.5 border border-input text-[10px] font-medium rounded text-foreground">
              {halfLabel}
            </span>
          )}
        </div>
      </td>

      <td className="px-4 py-3 min-w-[200px]">
        <div className="text-xs text-foreground font-medium line-clamp-1">{cleanReason}</div>
        <div className="text-[11px] text-muted-foreground mt-1">{$ui("Requested by")}<span className="font-medium text-foreground">{empName}</span>{" "}{$ui("on")}{" "}
          <span>{$ui(formatDateTime(r.created_at))}</span>
        </div>
      </td>

      <td className="px-4 py-3 min-w-[150px]">
        {cleanRemark !== "—" ? (
          <div className="text-xs text-foreground font-medium line-clamp-2">{cleanRemark}</div>
        ) : (
          <span className="text-muted-foreground text-xs font-normal">—</span>
        )}
        <div className="mt-1 text-[11px] text-muted-foreground">
          {$ui("Approver")}{": "}
          {approver ? (
            <span className="font-medium text-foreground" title={formatDateTime(approver.at)}>{approver.name}</span>
          ) : (
            <span className="font-normal">—</span>
          )}
        </div>
      </td>

      <td className="px-4 py-3 text-center whitespace-nowrap">
        {r.status === "approved" ? (
          <span className="inline-block px-3 py-1 bg-[#14b8a6] text-white text-[11px] font-semibold rounded shadow-2xs">{$ui("Approved")}</span>
        ) : r.status === "rejected" ? (
          <span className="inline-block px-3 py-1 bg-rose-500 text-white text-[11px] font-semibold rounded shadow-2xs">{$ui("Rejected")}</span>
        ) : r.status === "cancelled" ? (
          <span className="inline-block px-3 py-1 bg-slate-400 text-white text-[11px] font-semibold rounded shadow-2xs">{$ui("Cancelled")}</span>
        ) : (
          <span className="inline-block px-3 py-1 bg-[#38bdf8] text-white text-[11px] font-semibold rounded shadow-2xs">{$ui("Pending")}</span>
        )}
      </td>

      <td className="px-4 py-3 text-right whitespace-nowrap">
        <LeaveRowActionsDropdown
          request={r}
          canAct={canAct}
          actionLabel={actionLabel}
          canCancel={canCancel}
          canDelete={canDelete}
          onInspect={onInspect}
          onApprove={(req) => onApprove(req)}
          onReject={(req) => onReject(req)}
          onCancel={(req) => onCancel(req)}
          onDelete={onDelete}
        />
      </td>
    </tr>
  );
});
