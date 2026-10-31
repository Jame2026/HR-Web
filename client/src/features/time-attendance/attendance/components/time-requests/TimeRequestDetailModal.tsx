import React from "react";
import type { TimeRequest } from "../../types";
import type { ManagedShift } from "../shifts-manager/types";
import type { ScheduleTemplate } from "../schedule-templates/types";
import { formatDMY } from "../../exports";
import { formatTime, calcNetHours } from "../../constants";
import { formatBiometricId } from "@/lib/biometricUtils";
import { getAttendanceEmployeeName, getAttendanceEmployeeInitials } from "../../utils/employeeNameUtils";
import { resolveRecordSchedule } from "../../utils/scheduleDisplayUtils";

interface TimeRequestDetailModalProps {
  isOpen: boolean;
  request: TimeRequest | null;
  onClose: () => void;
  canApprove?: boolean;
  onApprove?: (r: TimeRequest) => void;
  onRequestReject?: (r: TimeRequest) => void;
  shifts?: ManagedShift[];
  scheduleTemplates?: ScheduleTemplate[];
}

export function TimeRequestDetailModal({
  isOpen,
  request: r,
  onClose,
  canApprove,
  onApprove,
  onRequestReject,
  shifts = [],
  scheduleTemplates = [],
}: TimeRequestDetailModalProps) {
  if (!isOpen || !r) return null;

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

  const getStatusBadge = () => {
    switch (r.status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold bg-emerald-700 dark:bg-emerald-800 text-white shadow-2xs">
            <i className="ri-checkbox-circle-fill text-xs" />
            Approved
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold bg-red-600 dark:bg-red-700 text-white shadow-2xs">
            <i className="ri-close-circle-fill text-xs" />
            Rejected
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold bg-slate-500 dark:bg-slate-600 text-white shadow-2xs">
            <i className="ri-close-circle-line text-xs" />
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-bold bg-amber-500 text-white shadow-2xs animate-pulse">
            <i className="ri-time-line text-xs" />
            Pending Approval
          </span>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-xl shadow-2xl border border-gray-100 dark:border-slate-800 p-6 animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#253C7D]/10 dark:bg-sky-950/50 text-[#253C7D] dark:text-sky-400 flex items-center justify-center font-bold text-lg">
              <i className="ri-history-line" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-gray-900 dark:text-slate-100">
                  Time Request Details
                </h3>
                {getStatusBadge()}
              </div>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Created on {new Date(r.created_at).toLocaleString()}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        {/* Employee Summary Banner */}
        <div className="mt-4 p-4 rounded-xl bg-gray-50/80 dark:bg-slate-800/50 border border-gray-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden ring-2 ring-white dark:ring-slate-800">
              {emp?.avatar_url ? (
                <img src={emp.avatar_url} alt={empName} className="w-full h-full object-cover" />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <div>
              <p className="font-bold text-gray-900 dark:text-slate-100 text-sm leading-tight">
                {empName}
              </p>
              <div className="flex items-center gap-2 mt-1">
                {bioId && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-700/80">
                    <i className="ri-fingerprint-line text-[#253C7D] dark:text-sky-400" />
                    <span>{bioId}</span>
                  </span>
                )}
                <span className="text-xs text-gray-500 dark:text-slate-400">
                  {emp?.position || emp?.role || "Staff Member"}
                </span>
              </div>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs font-bold uppercase tracking-tight text-gray-800 dark:text-slate-200">
              {emp?.department || "—"}
            </p>
            <span className="inline-flex items-center gap-1 text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
              <i className="ri-building-line text-gray-400" />
              <span>{locationName}</span>
            </span>
          </div>
        </div>

        {/* Request Information Grid */}
        <div className="grid grid-cols-2 gap-4 mt-4 text-xs">
          {/* Date & Shift */}
          <div className="p-3.5 rounded-xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-1.5">
            <p className="font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
              Adjustment Date
            </p>
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-gray-900 dark:text-slate-100">{dmy}</p>
              <span className="px-1.5 py-0.2 text-[10.5px] font-semibold rounded border bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700">
                {day}
              </span>
            </div>
            <div className="pt-2 border-t border-gray-100 dark:border-slate-800/60">
              <p className="text-[11px] font-semibold text-gray-800 dark:text-slate-200 flex items-center gap-1">
                <i className="ri-calendar-schedule-line text-[#253C7D] dark:text-sky-400 text-xs" />
                <span>{shiftTitle}</span>
              </p>
              <div className="mt-1 space-y-0.5 text-[11px] text-gray-600 dark:text-slate-400">
                {windows.map((w, i) => (
                  <div key={w.id || i} className="flex items-center gap-1">
                    <i className="ri-time-line text-gray-400 text-[10px]" />
                    <span>{w.time_in} - {w.time_out}</span>
                  </div>
                ))}
                <p className="text-[10px] text-gray-500">{Number(totalShiftHours).toFixed(2)} Hours</p>
              </div>
            </div>
          </div>

          {/* Requested Punches */}
          <div className="p-3.5 rounded-xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
                Requested Punch
              </p>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                {r.request_type}
              </span>
            </div>

            <div className="flex items-center gap-2 pt-1 font-sans text-sm">
              <span className={hasIn ? "font-bold text-gray-900 dark:text-slate-100" : "text-gray-400"}>
                {hasIn ? formatTime(r.requested_time_in || null) : "—"}
              </span>
              <span className="text-gray-400">→</span>
              <span className={hasOut ? "font-bold text-gray-900 dark:text-slate-100" : "text-gray-400"}>
                {hasOut ? formatTime(r.requested_time_out || null) : "—"}
              </span>
            </div>

            {hasIn && hasOut && (
              <p className="text-[11px] font-semibold text-gray-500 dark:text-slate-400 pt-1">
                Duration: {netHours}
              </p>
            )}

            <div className="pt-2 border-t border-gray-100 dark:border-slate-800/60">
              <p className="text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                Supervisor
              </p>
              {approver ? (
                <div className="flex items-center gap-1.5 mt-1">
                  <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-[#253C7D] dark:text-sky-300 flex items-center justify-center font-bold text-[10px]">
                    {(approver.first_name?.[0] || "S").toUpperCase()}
                  </div>
                  <span className="font-medium text-gray-700 dark:text-slate-300">
                    {getAttendanceEmployeeName(approver)}
                  </span>
                </div>
              ) : (
                <span className="text-gray-400 italic text-[11px]">Unassigned</span>
              )}
            </div>
          </div>
        </div>

        {/* Reason & Remark */}
        <div className="mt-4 space-y-3">
          <div className="p-3.5 rounded-xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900/60">
            <p className="font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider text-[10px] mb-1">
              Reason
            </p>
            <p className="text-xs text-gray-800 dark:text-slate-200 leading-relaxed font-medium">
              {r.reason}
            </p>
            {r.remark && (
              <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-2 pt-2 border-t border-gray-100 dark:border-slate-800">
                <span className="font-semibold text-gray-700 dark:text-slate-300">Remark:</span> {r.remark}
              </p>
            )}
          </div>

          {r.attachment_url && (
            <div className="p-3 rounded-xl border border-gray-100 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <i className="ri-attachment-2 text-[#253C7D] dark:text-sky-400 text-base" />
                <span className="text-xs text-gray-700 dark:text-slate-300 font-medium">
                  {r.attachment_name || "Attached File"}
                </span>
              </div>
              <a
                href={r.attachment_url}
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 text-xs font-bold text-[#253C7D] dark:text-sky-400 hover:underline flex items-center gap-1"
              >
                <span>View File</span>
                <i className="ri-external-link-line" />
              </a>
            </div>
          )}

          {r.rejection_reason && (
            <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 text-xs">
              <p className="font-bold text-rose-700 dark:text-rose-400 mb-1 flex items-center gap-1">
                <i className="ri-error-warning-line" />
                Rejection Reason
              </p>
              <p className="text-rose-900 dark:text-rose-200">{r.rejection_reason}</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-4 mt-4 border-t border-gray-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
          {canApprove && r.status === "pending" && (
            <>
              {onRequestReject && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestReject(r);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors flex items-center gap-1"
                >
                  <i className="ri-close-line" />
                  <span>Reject Request</span>
                </button>
              )}
              {onApprove && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onApprove(r);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 transition-colors flex items-center gap-1"
                >
                  <i className="ri-check-line" />
                  <span>Approve Request</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
