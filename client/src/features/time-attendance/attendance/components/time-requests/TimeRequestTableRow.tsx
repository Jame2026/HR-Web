import { memo, useState, useRef, useEffect } from "react";
import type { TimeRequest } from "../../types";
import type { ManagedShift } from "../shifts-manager/types";
import type { ScheduleTemplate } from "../schedule-templates/types";
import { formatDMY } from "../../exports";
import { formatTime, calcNetHours } from "../../constants";
import { formatBiometricId } from "@/lib/biometricUtils";
import { getAttendanceEmployeeName, getAttendanceEmployeeInitials } from "../../utils/employeeNameUtils";
import { resolveRecordSchedule } from "../../utils/scheduleDisplayUtils";

interface TimeRequestTableRowProps {
  request: TimeRequest;
  index: number;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  canApprove: boolean;
  isActioning: boolean;
  onApprove: (r: TimeRequest) => void;
  onRequestReject: (r: TimeRequest) => void;
  onViewDetails: (r: TimeRequest) => void;
  shifts?: ManagedShift[];
  scheduleTemplates?: ScheduleTemplate[];
}

export const TimeRequestTableRow = memo(function TimeRequestTableRow({
  request: r,
  index,
  isSelected,
  onToggleSelect,
  canApprove,
  isActioning,
  onApprove,
  onRequestReject,
  onViewDetails,
  shifts = [],
  scheduleTemplates = [],
}: TimeRequestTableRowProps) {
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setActionMenuOpen(false);
      }
    }
    if (actionMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [actionMenuOpen]);

  const emp = r.employees;
  const approver = r.approvers;
  const empName = getAttendanceEmployeeName(emp);
  const initials = getAttendanceEmployeeInitials(emp);

  const rawBio = emp?.biometric_user_id || emp?.employee_code;
  const bName = Array.isArray(emp?.branches)
    ? emp.branches[0]?.name
    : emp?.branches?.name || r.work_locations?.name || r.branches?.name || "";
  const bioId = formatBiometricId(rawBio, bName);

  const locationName =
    r.work_locations?.name ||
    (emp as any)?.work_locations?.name ||
    emp?.site ||
    emp?.branches?.name ||
    (Array.isArray(emp?.branches) ? emp.branches[0]?.name : "") ||
    "Main Office";

  const { dmy, day } = formatDMY(r.date);
  const { shiftTitle, windows, totalShiftHours } = resolveRecordSchedule(
    r,
    emp,
    shifts,
    scheduleTemplates
  );

  const hasIn = Boolean(r.requested_time_in);
  const hasOut = Boolean(r.requested_time_out);
  const netHours = calcNetHours(r.requested_time_in || null, r.requested_time_out || null);

  const isSunday = day === "Sun";

  return (
    <tr
      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors border-b border-gray-100 dark:border-slate-800/80 text-xs ${
        isSunday ? "bg-purple-50/20 dark:bg-purple-950/10" : ""
      }`}
    >
      {/* 1. Checkbox */}
      <td className="py-2.5 px-3 text-center">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect && onToggleSelect(r.id)}
          className="w-3.5 h-3.5 rounded border-gray-300 dark:border-slate-700 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
        />
      </td>

      {/* 2. No. */}
      <td className="py-2.5 px-2.5 text-left font-bold text-gray-400 dark:text-slate-500">
        {index + 1}
      </td>

      {/* 3. Date */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        <p className="font-bold text-gray-800 dark:text-slate-200 text-xs">{dmy}</p>
        <span
          className={`inline-block px-1.5 py-0.2 text-[10.5px] font-semibold rounded border ${
            isSunday
              ? "bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800"
              : "bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700"
          }`}
        >
          {day}
        </span>
      </td>

      {/* 4. Employee */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden ring-1 ring-black/5 dark:ring-white/10">
            {emp?.avatar_url ? (
              <img
                src={emp.avatar_url}
                alt={empName}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{initials}</span>
            )}
          </div>
          <div className="min-w-0 flex flex-col justify-center">
            <button
              type="button"
              onClick={() => onViewDetails(r)}
              className="font-bold text-gray-900 dark:text-slate-100 hover:text-[#253C7D] dark:hover:text-sky-400 text-left text-xs leading-snug cursor-pointer truncate max-w-[200px] block hover:underline"
              title="Click to view details"
            >
              {empName}
            </button>
            {bioId ? (
              <div className="mt-0.5">
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-700/80 shrink-0"
                  title={`Biometric ID: ${bioId}`}
                >
                  <i className="ri-fingerprint-line text-[10.5px] text-[#253C7D] dark:text-sky-400" />
                  <span>{bioId}</span>
                </span>
              </div>
            ) : (
              <p className="text-[10px] font-mono text-gray-400 dark:text-slate-500 mt-0.5">—</p>
            )}
          </div>
        </div>
      </td>

      {/* 5. Position */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        <p
          className="font-medium text-gray-800 dark:text-slate-200 text-xs truncate max-w-[150px]"
          title={emp?.position || emp?.role || "Staff Member"}
        >
          {emp?.position || emp?.role || "Staff Member"}
        </p>
      </td>

      {/* 6. Division */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        <p
          className="font-medium text-gray-800 dark:text-slate-200 text-xs truncate max-w-[140px]"
          title={emp?.division || "—"}
        >
          {emp?.division || "—"}
        </p>
      </td>

      {/* 7. Department */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        <p className="font-bold text-gray-800 dark:text-slate-200 uppercase tracking-tight text-xs">
          {emp?.department || "—"}
        </p>
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.2 text-[10.5px] font-medium text-gray-600 dark:text-slate-300 bg-gray-100 dark:bg-slate-800 rounded border border-gray-200 dark:border-slate-700 max-w-[150px] truncate"
          title={locationName}
        >
          <i className="ri-building-line text-[10.5px] text-gray-400 dark:text-slate-500 shrink-0" />
          <span className="truncate">{locationName}</span>
        </span>
      </td>

      {/* 8. Schedules */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        <p className="text-[11px] font-semibold text-gray-800 dark:text-slate-200 flex items-center gap-1 leading-tight">
          <i className="ri-calendar-schedule-line text-[#253C7D] dark:text-sky-400 text-xs" />
          <span>{shiftTitle}</span>
        </p>
        <div className="space-y-0.5 mt-1 text-[11px] text-gray-600 dark:text-slate-400">
          {windows.map((w, i) => (
            <div key={w.id || i} className="flex items-center gap-1 leading-tight">
              <i className="ri-time-line text-gray-400 text-[10px]" />
              <span>
                {w.time_in} - {w.time_out}
              </span>
            </div>
          ))}
          <p className="text-[10px] font-medium text-gray-500 dark:text-slate-400 leading-tight">
            {Number(totalShiftHours).toFixed(2)} Hours
          </p>
        </div>
      </td>

      {/* 9. Clock In-Out */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        <div className="flex items-center gap-1.5 text-[11px] text-gray-700 dark:text-slate-300 font-sans">
          <span
            className={
              hasIn
                ? "font-semibold text-gray-900 dark:text-slate-100"
                : "text-gray-400 dark:text-slate-500"
            }
          >
            {hasIn ? formatTime(r.requested_time_in || null) : "—"}
          </span>
          <span className="text-gray-400 text-[10px]">→</span>
          <span
            className={
              hasOut
                ? "font-semibold text-gray-900 dark:text-slate-100"
                : "text-gray-400 dark:text-slate-500"
            }
          >
            {hasOut ? formatTime(r.requested_time_out || null) : "—"}
          </span>
          {hasIn && hasOut && (
            <span className="text-[10px] font-semibold text-gray-500 dark:text-slate-400">
              ({netHours})
            </span>
          )}
          <span className="ml-1 inline-flex items-center px-1.5 py-0.2 rounded text-[9.5px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80">
            {r.request_type}
          </span>
        </div>
      </td>

      {/* 10. Remark / Reason */}
      <td className="py-2.5 px-3 max-w-[180px]">
        <p
          className="font-medium text-gray-800 dark:text-slate-200 text-xs truncate"
          title={r.reason}
        >
          {r.reason}
        </p>
        <div className="flex items-center gap-1.5 text-[10px] text-gray-400 dark:text-slate-500 mt-0.5">
          <span>Req: {formatDMY(r.created_at.slice(0, 10)).dmy}</span>
          {r.remark && <span className="truncate">&bull; {r.remark}</span>}
        </div>
      </td>

      {/* 11. Supervisor (Approver) */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        {approver ? (
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-[#253C7D] dark:text-sky-300 flex items-center justify-center font-bold text-[10px] shrink-0">
              {(approver.first_name?.[0] || "S").toUpperCase()}
            </div>
            <span className="font-medium text-gray-700 dark:text-slate-300 text-xs truncate max-w-[120px]">
              {getAttendanceEmployeeName(approver)}
            </span>
          </div>
        ) : (
          <span className="text-gray-400 italic text-xs">Unassigned</span>
        )}
      </td>

      {/* 12. Status */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        <div className="flex items-center gap-1">
          {r.status === "approved" ? (
            <span className="px-2 py-0.5 rounded text-[11px] font-bold inline-flex items-center gap-1 shadow-2xs bg-emerald-700 dark:bg-emerald-800 text-white">
              <i className="ri-checkbox-circle-fill text-[11px]" />
              Approved
            </span>
          ) : r.status === "rejected" ? (
            <span className="px-2 py-0.5 rounded text-[11px] font-bold inline-flex items-center gap-1 shadow-2xs bg-red-600 dark:bg-red-700 text-white">
              <i className="ri-close-circle-fill text-[11px]" />
              Rejected
            </span>
          ) : r.status === "cancelled" ? (
            <span className="px-2 py-0.5 rounded text-[11px] font-bold inline-flex items-center gap-1 shadow-2xs bg-slate-500 dark:bg-slate-600 text-white">
              <i className="ri-close-circle-line text-[11px]" />
              Cancelled
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded text-[11px] font-bold inline-flex items-center gap-1 shadow-2xs bg-amber-500 text-white animate-pulse">
              <i className="ri-time-line text-[11px]" />
              Pending
            </span>
          )}
        </div>
      </td>

      {/* 13. Action */}
      <td className="py-2.5 px-3 text-right whitespace-nowrap">
        <div className="inline-flex items-center justify-end gap-1.5 relative">
          {/* Quick Approve / Reject buttons when supervisor has permission */}
          {r.status === "pending" && canApprove && (
            <>
              <button
                type="button"
                disabled={isActioning}
                onClick={() => onApprove(r)}
                className="px-2 py-1 rounded-lg text-[11px] font-bold text-white bg-teal-600 hover:bg-teal-700 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                title="Confirm and approve this time request"
              >
                <i className="ri-check-line" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                disabled={isActioning}
                onClick={() => onRequestReject(r)}
                className="px-2 py-1 rounded-lg text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                title="Reject this time request"
              >
                <i className="ri-close-line" />
                <span>Reject</span>
              </button>
            </>
          )}

          {/* Options Gear Button (Matching AttendanceRowActions) */}
          <div ref={actionMenuRef} className="relative inline-block text-left">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActionMenuOpen((p) => !p);
              }}
              className="inline-flex items-center justify-center gap-1 w-8 h-7 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 shadow-2xs transition-colors cursor-pointer"
              title="Options"
            >
              <i className="ri-settings-3-line text-xs text-[#253C7D] dark:text-sky-400" />
              <i className="ri-arrow-down-s-line text-[10px] text-gray-400" />
            </button>

            {actionMenuOpen && (
              <div className="absolute right-0 top-full mt-1 w-44 bg-white dark:bg-slate-800 border border-gray-200/80 dark:border-slate-700 rounded-xl shadow-lg py-1 z-30 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setActionMenuOpen(false);
                    onViewDetails(r);
                  }}
                  className="w-full px-3 py-1.5 text-left text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
                >
                  <i className="ri-file-list-3-line text-[#253C7D] dark:text-sky-400" />
                  <span>View Details</span>
                </button>

                {r.status === "pending" && canApprove && (
                  <>
                    <div className="border-t border-gray-100 dark:border-slate-700 my-1" />
                    <button
                      type="button"
                      disabled={isActioning}
                      onClick={() => {
                        setActionMenuOpen(false);
                        onApprove(r);
                      }}
                      className="w-full px-3 py-1.5 text-left text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center gap-2 cursor-pointer"
                    >
                      <i className="ri-check-line" />
                      <span>Approve Request</span>
                    </button>
                    <button
                      type="button"
                      disabled={isActioning}
                      onClick={() => {
                        setActionMenuOpen(false);
                        onRequestReject(r);
                      }}
                      className="w-full px-3 py-1.5 text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer"
                    >
                      <i className="ri-close-line" />
                      <span>Reject Request</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
});
