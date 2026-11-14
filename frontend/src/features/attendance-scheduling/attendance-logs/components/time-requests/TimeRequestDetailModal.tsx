import React, { useEffect } from "react";
import type { TimeRequest } from "../../types";
import { formatDMY } from "../../exports";
import { calcNetHours } from "../../constants";
import { formatBiometricId } from "@/lib/biometricUtils";
import { getAttendanceEmployeeName, getAttendanceEmployeeInitials } from "../../utils/employeeNameUtils";
import { resolveRecordSchedule } from "../../utils/scheduleDisplayUtils";
import { TimeRequestDetailContent } from "./TimeRequestDetailContent";
import { TimeRequestDetailFooter } from "./TimeRequestDetailFooter";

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
}: Readonly<TimeRequestDetailModalProps>) {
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
    if (Number.isNaN(d.getTime())) return String(dateStr);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours || 12;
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
            <i className="ri-circle-fill text-[8px] text-emerald-500" />{" "}
            Approved
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50/80 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-300 dark:border-rose-700">
            <i className="ri-circle-fill text-[8px] text-rose-500" />{" "}
            Rejected
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 border border-gray-200 dark:border-slate-700">
            <i className="ri-close-circle-line text-[11px]" />{" "}
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50/80 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-700">
            <i className="ri-circle-fill text-[8px] text-amber-500" />{" "}
            Pending
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close time request details"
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

          <TimeRequestDetailContent {...{
            request: r, employee: emp, approver, employeeName: empName, initials,
            biometricId: bioId, locationName, dateLabel: dmy, dayLabel: day, shiftTitle,
            windows, totalShiftHours, hasIn, hasOut, netHours,
            requestedOn: formattedReqOn, requestedBy: requestedByName,
          }} />
        </div>

        <TimeRequestDetailFooter
          request={r}
          onClose={onClose}
          canApprove={canApprove}
          isSuperAdmin={isSuperAdmin}
          onApprove={onApprove}
          onRequestReject={onRequestReject}
          onRequestDelete={onRequestDelete}
        />
      </div>
    </div>
  );
}
