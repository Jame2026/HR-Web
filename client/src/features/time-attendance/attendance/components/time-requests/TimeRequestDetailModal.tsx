import React, { useEffect } from "react";
import type { TimeRequest } from "../../types";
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
  isSuperAdmin?: boolean;
  onApprove?: (r: TimeRequest) => void;
  onRequestReject?: (r: TimeRequest) => void;
  onRequestDelete?: (r: TimeRequest) => void;
  shifts?: any[];
  scheduleTemplates?: any[];
}

export function TimeRequestDetailModal({
  isOpen,
  request: r,
  onClose,
  canApprove,
  isSuperAdmin,
  onApprove,
  onRequestReject,
  onRequestDelete,
  shifts = [],
  scheduleTemplates = [],
}: TimeRequestDetailModalProps) {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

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

  const formatRequestedOn = (dateStr?: string | null) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    const strHours = String(hours).padStart(2, "0");
    return `${day}/${month}/${year} ${strHours}:${minutes} ${ampm}`;
  };

  const formattedReqOn = formatRequestedOn(r.created_at);
  const requestedByName =
    r.requester_name ||
    (emp ? `${emp.first_name || ""} ${emp.last_name || ""}`.trim() : "") ||
    "Staff";

  const getStatusBadge = () => {
    switch (r.status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700">
            <i className="ri-circle-fill text-[8px] text-emerald-500" />
            Approved
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50/80 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-300 dark:border-rose-700">
            <i className="ri-circle-fill text-[8px] text-rose-500" />
            Rejected
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border border-gray-200 dark:border-slate-700">
            <i className="ri-close-circle-line text-[11px]" />
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50/80 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-700">
            <i className="ri-circle-fill text-[8px] text-amber-500" />
            Pending
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Slide-over Drawer from Right */}
      <div className="relative w-full sm:w-[480px] md:w-[540px] bg-white dark:bg-slate-900 h-full overflow-y-auto shadow-2xl flex flex-col justify-between animate-in slide-in-from-right duration-200 z-10 border-l border-gray-200 dark:border-slate-800">
        <div>
          {/* Drawer Header */}
          <div className="p-5 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0077b6]/10 dark:bg-sky-950/50 text-[#0077b6] dark:text-sky-400 flex items-center justify-center font-bold text-lg">
                <i className="ri-history-line" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-gray-900 dark:text-slate-100">
                    Time Request Details
                  </h3>
                  {getStatusBadge()}
                </div>
                <p className="text-xs text-gray-400 dark:text-slate-500 mt-0.5">
                  Created on {new Date(r.created_at).toLocaleString()}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <i className="ri-close-line text-xl" />
            </button>
          </div>

          <div className="p-5 space-y-5">
            {/* Employee Profile Summary Card */}
            <div className="p-4 rounded-xl bg-gray-50/80 dark:bg-slate-800/50 border border-gray-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden ring-2 ring-white dark:ring-slate-800">
                  {emp?.avatar_url ? (
                    <img src={emp.avatar_url} alt={empName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#253C7D] to-[#17254E] text-white flex items-center justify-center font-bold text-sm">
                      {initials}
                    </div>
                  )}
                </div>
                <div>
                  <p className="font-bold text-gray-900 dark:text-slate-100 text-sm leading-tight">
                    {empName}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    {bioId && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        <i className="ri-fingerprint-line text-[#0077b6] dark:text-sky-400" />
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {/* Date & Shift */}
              <div className="p-3.5 rounded-xl border border-gray-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
                <p className="font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
                  Adjustment Date
                </p>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-gray-900 dark:text-slate-100">{dmy}</p>
                  <span className="px-1.5 py-0.2 text-[10.5px] font-semibold rounded border bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border-gray-200 dark:border-slate-700">
                    {day}
                  </span>
                </div>
                <div className="pt-2 border-t border-gray-100 dark:border-slate-800">
                  <p className="text-[11px] font-semibold text-gray-800 dark:text-slate-200 flex items-center gap-1">
                    <i className="ri-calendar-schedule-line text-[#0077b6] dark:text-sky-400 text-xs" />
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
              <div className="p-3.5 rounded-xl border border-gray-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
                    Requested Punch
                  </p>
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {r.request_type}
                  </span>
                </div>

                <div className="space-y-1 pt-0.5">
                  {r.requested_time_in && (
                    <div className="flex items-center gap-1.5 text-teal-600 dark:text-teal-400 font-semibold text-xs">
                      <i className="ri-login-box-line text-xs" />
                      <span>In: {r.requested_time_in.slice(0, 5)}</span>
                    </div>
                  )}
                  {r.requested_time_out && (
                    <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-semibold text-xs">
                      <i className="ri-logout-box-line text-xs" />
                      <span>Out: {r.requested_time_out.slice(0, 5)}</span>
                    </div>
                  )}
                </div>

                {hasIn && hasOut && (
                  <p className="text-[11px] font-semibold text-gray-500 dark:text-slate-400">
                    Duration: {netHours}
                  </p>
                )}

                <div className="pt-2 border-t border-gray-100 dark:border-slate-800">
                  <p className="text-[10px] font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">
                    Supervisor (Approver)
                  </p>
                  {approver ? (
                    <div className="flex items-center gap-1.5 mt-1">
                      <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-[#253C7D] dark:text-sky-300 flex items-center justify-center font-bold text-[10px]">
                        {(approver.first_name?.[0] || "S").toUpperCase()}
                      </div>
                      <span className="font-medium text-gray-700 dark:text-slate-300 text-xs">
                        {approver.first_name} {approver.last_name}
                      </span>
                    </div>
                  ) : (
                    <span className="text-gray-400 italic text-[11px]">Unassigned</span>
                  )}
                </div>
              </div>
            </div>

            {/* Reason & Remark */}
            <div className="p-3.5 rounded-xl border border-gray-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
              <p className="font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
                Adjustment Reason / Remark
              </p>
              <p className="text-xs text-gray-800 dark:text-slate-200 leading-relaxed font-semibold">
                {r.reason || "Manual adjustment requested"}
              </p>
              {r.remark && (
                <p className="text-[11px] text-gray-600 dark:text-slate-400 pt-2 border-t border-gray-100 dark:border-slate-800">
                  <span className="font-semibold text-gray-700 dark:text-slate-300">Remark:</span> {r.remark}
                </p>
              )}
              <div className="flex items-center gap-1.5 text-[10.5px] pt-2 border-t border-gray-100 dark:border-slate-800 flex-wrap">
                <span className="inline-flex items-center px-2 py-0.5 rounded border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/60 whitespace-nowrap shadow-2xs">
                  <span className="text-gray-400 dark:text-slate-500 mr-1">Requested on:</span>
                  <span className="font-medium text-gray-700 dark:text-slate-300">{formattedReqOn}</span>
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/60 whitespace-nowrap shadow-2xs">
                  <span className="text-gray-400 dark:text-slate-500 mr-1">Requested by:</span>
                  <span className="font-medium text-gray-700 dark:text-slate-300">{requestedByName}</span>
                </span>
              </div>
            </div>

            {/* Attachment */}
            {r.attachment_url && (
              <div className="p-3.5 rounded-xl border border-gray-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <i className="ri-attachment-2 text-[#0077b6] dark:text-sky-400 text-base" />
                  <span className="text-xs text-gray-700 dark:text-slate-300 font-medium truncate max-w-[240px]">
                    {r.attachment_name || "Attachment"}
                  </span>
                </div>
                <a
                  href={r.attachment_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1 text-xs font-bold text-white bg-[#0077b6] hover:bg-[#005a8c] rounded-lg transition-colors flex items-center gap-1 shadow-2xs"
                >
                  <span>View File</span>
                  <i className="ri-external-link-line" />
                </a>
              </div>
            )}

            {/* Rejection Reason */}
            {r.rejection_reason && (
              <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/60 dark:bg-rose-950/20 text-xs">
                <p className="font-bold text-rose-700 dark:text-rose-400 mb-1 flex items-center gap-1">
                  <i className="ri-error-warning-line" />
                  Rejection Reason
                </p>
                <p className="text-rose-900 dark:text-rose-200">{r.rejection_reason}</p>
              </div>
            )}
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="p-4 border-t border-gray-100 dark:border-slate-800 bg-gray-50/70 dark:bg-slate-900/90 flex items-center justify-between gap-2">
          <div>
            {isSuperAdmin && onRequestDelete && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestDelete(r);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <i className="ri-delete-bin-line" />
                <span>Delete</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 border border-gray-200 dark:border-slate-700 transition-colors cursor-pointer shadow-2xs"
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
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                >
                  <i className="ri-close-line" />
                  <span>Reject</span>
                </button>
              )}
              {onApprove && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onApprove(r);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                >
                  <i className="ri-check-line" />
                  <span>Approve</span>
                </button>
              )}
            </>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
