import { memo } from "react";
import type { TimeRequest } from "../../types";
import { TimeRequestRowActionMenu } from "./TimeRequestRowActionMenu";

interface TimeRequestTableRowProps {
  request: TimeRequest;
  index: number;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  canApprove: boolean;
  isSuperAdmin?: boolean;
  isActioning: boolean;
  onApprove: (r: TimeRequest) => void;
  onRequestReject: (r: TimeRequest) => void;
  onRequestDelete?: (r: TimeRequest) => void;
  onViewDetails?: (r: TimeRequest) => void;
  shifts?: any[];
  scheduleTemplates?: any[];
}

export const TimeRequestTableRow = memo(function TimeRequestTableRow({
  request: r,
  index,
  canApprove,
  isSuperAdmin,
  isActioning,
  onApprove,
  onRequestReject,
  onRequestDelete,
  onViewDetails,
}: TimeRequestTableRowProps) {
  const emp = r.employees;

  const formatAdjustmentDate = (dateStr?: string | null) => {
    if (!dateStr) return "—";
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      const [y, m, d] = parts;
      return `${d}/${m}/${y}`;
    }
    return dateStr;
  };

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

  const getStatusBadge = (status: TimeRequest["status"]) => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold text-white bg-[#26A69A] shadow-2xs leading-tight">
            Approved
          </span>
        );
      case "rejected":
        return (
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold text-white bg-[#EF5350] shadow-2xs leading-tight">
            Rejected
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold text-white bg-gray-400 shadow-2xs leading-tight">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold text-white bg-[#FFA726] shadow-2xs leading-tight">
            Pending
          </span>
        );
    }
  };

  const displayRemark = r.remark || r.reason || "";
  const requestedByName =
    r.requester_name ||
    (emp ? `${emp.first_name || ""} ${emp.last_name || ""}`.trim() : "") ||
    "Staff";
  const employeeFullName = emp
    ? `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || emp.display_name || "Employee"
    : "Employee";

  return (
    <tr
      onClick={() => onViewDetails?.(r)}
      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors border-b border-gray-100 dark:border-slate-800/80 cursor-pointer"
    >
      {/* 1. NO. */}
      <td className="py-2.5 px-3 text-left font-medium text-gray-500 dark:text-slate-400 text-[11px] w-12">
        {index + 1}
      </td>

      {/* 2. EMPLOYEE */}
      <td className="py-2.5 px-3">
        <div className="flex items-center gap-2.5">
          {emp?.avatar_url ? (
            <img
              src={emp.avatar_url}
              alt=""
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-gray-200 dark:border-slate-700"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-300 flex items-center justify-center font-bold text-[10px] shrink-0">
              <i className="ri-user-fill text-sm text-slate-400 dark:text-slate-500" />
            </div>
          )}
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 dark:text-slate-100 text-[11.5px] leading-snug truncate">
              {employeeFullName}
            </p>
            <span className="inline-block mt-0.5 px-1 py-0.1 border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded text-[9.5px] font-mono text-gray-500 dark:text-slate-400 leading-tight">
              {emp?.employee_code || "—"}
            </span>
          </div>
        </div>
      </td>

      {/* 3. ADJUSTMENT DATE */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        <span className="inline-block border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded px-2 py-0.5 text-[11px] text-gray-700 dark:text-slate-200 font-mono shadow-2xs">
          {formatAdjustmentDate(r.date)}
        </span>
      </td>

      {/* 4. REMARK */}
      <td className="py-2.5 px-3 min-w-[240px] max-w-md">
        {displayRemark ? (
          <p className="font-normal text-gray-800 dark:text-slate-200 text-[11px] line-clamp-1 leading-snug" title={displayRemark}>
            {displayRemark}
          </p>
        ) : (
          <span className="text-gray-300 dark:text-slate-600 italic text-[10px] block h-3.5">—</span>
        )}
        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
          <span className="inline-flex items-center px-1.5 py-0.5 border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded text-[9.5px] text-gray-500 dark:text-slate-400 whitespace-nowrap shadow-2xs">
            <span className="text-gray-400 dark:text-slate-500 mr-1">Requested on:</span>
            <span className="font-medium text-gray-700 dark:text-slate-300">{formatRequestedOn(r.created_at)}</span>
          </span>
          <span className="inline-flex items-center px-1.5 py-0.5 border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded text-[9.5px] text-gray-500 dark:text-slate-400 whitespace-nowrap shadow-2xs">
            <span className="text-gray-400 dark:text-slate-500 mr-1">Requested by:</span>
            <span className="font-medium text-gray-700 dark:text-slate-300">{requestedByName}</span>
          </span>
        </div>
      </td>

      {/* 5. STATUS */}
      <td className="py-2.5 px-3 whitespace-nowrap">
        {getStatusBadge(r.status)}
      </td>

      {/* 6. ACTION (Gear dropdown matching Corarl HR) */}
      <td
        className="py-2.5 px-3 text-right whitespace-nowrap w-16"
        onClick={(e) => e.stopPropagation()}
      >
        <TimeRequestRowActionMenu
          request={r}
          canApprove={canApprove}
          isSuperAdmin={isSuperAdmin}
          isActioning={isActioning}
          onApprove={onApprove}
          onRequestReject={onRequestReject}
          onDelete={onRequestDelete}
          onViewDetails={onViewDetails}
        />
      </td>
    </tr>
  );
});
