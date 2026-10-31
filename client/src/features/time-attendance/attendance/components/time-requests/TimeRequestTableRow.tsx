import { memo } from "react";
import type { TimeRequest } from "../../types";
import { formatDMY } from "../../exports";

interface TimeRequestTableRowProps {
  request: TimeRequest;
  index: number;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  canApprove: boolean;
  isActioning: boolean;
  onApprove: (r: TimeRequest) => void;
  onRequestReject: (r: TimeRequest) => void;
  onViewDetails?: (r: TimeRequest) => void;
  shifts?: any[];
  scheduleTemplates?: any[];
}

export const TimeRequestTableRow = memo(function TimeRequestTableRow({
  request: r,
  index,
  canApprove,
  isActioning,
  onApprove,
  onRequestReject,
  onViewDetails,
}: TimeRequestTableRowProps) {
  const emp = r.employees;
  const approver = r.approvers;
  const { dmy, day } = formatDMY(r.date);

  const getStatusBadge = (status: TimeRequest["status"]) => {
    switch (status) {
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
  const displayRemark = r.remark || r.reason || "—";
  const requestedByName =
    r.requester_name ||
    (emp ? `${emp.first_name || ""} ${emp.last_name || ""}`.trim() : "") ||
    "Staff";
  const actionDate = r.approved_at
    ? new Date(r.approved_at).toLocaleDateString()
    : r.created_at
      ? new Date(r.created_at).toLocaleDateString()
      : "—";

  return (
    <tr
      onClick={() => onViewDetails?.(r)}
      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors border-b border-gray-100 dark:border-slate-800/80 text-xs cursor-pointer"
    >
      {/* 1. NO. */}
      <td className="py-3 px-3 text-center font-bold text-gray-400 dark:text-slate-500 w-12">
        {index + 1}
      </td>

      {/* 2. EMPLOYEE */}
      <td className="py-3 px-4">
        <div className="flex items-center gap-3">
          {emp?.avatar_url ? (
            <img
              src={emp.avatar_url}
              alt=""
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-gray-200 dark:border-slate-700"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#253C7D] to-[#17254E] text-white flex items-center justify-center font-bold text-xs shrink-0">
              {(emp?.first_name?.[0] || "E").toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-bold text-gray-900 dark:text-slate-100">
              {emp?.first_name} {emp?.last_name}
            </p>
            <p className="text-[10px] text-gray-400 dark:text-slate-500">
              {emp?.employee_code || emp?.department || "Staff"}
            </p>
          </div>
        </div>
      </td>

      {/* 3. ADJUSTMENT DATE */}
      <td className="py-3 px-4 whitespace-nowrap">
        <p className="font-bold text-gray-800 dark:text-slate-200">{dmy}</p>
        <span className="inline-block px-1.5 py-0.2 text-[10px] font-semibold rounded bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300">
          {day}
        </span>
      </td>

      {/* 4. REQUESTED PUNCH */}
      <td className="py-3 px-4 whitespace-nowrap">
        <div className="space-y-0.5">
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
      </td>

      {/* 5. REMARK */}
      <td className="py-3 px-4 min-w-[280px] max-w-md">
        <p
          className="font-semibold text-gray-800 dark:text-slate-200 text-xs line-clamp-1"
          title={displayRemark}
        >
          {displayRemark}
        </p>
        <div className="flex items-center gap-1.5 text-[10.5px] mt-1 flex-wrap">
          <span className="inline-flex items-center px-2 py-0.5 rounded border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/60 whitespace-nowrap shadow-2xs">
            <span className="text-gray-400 dark:text-slate-500 mr-1">Requested on:</span>
            <span className="font-medium text-gray-700 dark:text-slate-300">{formattedReqOn}</span>
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded border border-gray-200 dark:border-slate-700 bg-gray-50/70 dark:bg-slate-800/60 whitespace-nowrap shadow-2xs">
            <span className="text-gray-400 dark:text-slate-500 mr-1">Requested by:</span>
            <span className="font-medium text-gray-700 dark:text-slate-300">{requestedByName}</span>
          </span>
        </div>
      </td>

      {/* 6. SUPERVISOR (APPROVER) */}
      <td className="py-3 px-4 whitespace-nowrap">
        {approver ? (
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-[#253C7D] dark:text-sky-300 flex items-center justify-center font-bold text-[10px] shrink-0">
              {(approver.first_name?.[0] || "S").toUpperCase()}
            </div>
            <span className="font-medium text-gray-700 dark:text-slate-300">
              {approver.first_name} {approver.last_name}
            </span>
          </div>
        ) : (
          <span className="text-gray-400 italic">Unassigned</span>
        )}
      </td>

      {/* 7. STATUS */}
      <td className="py-3 px-3 text-center whitespace-nowrap">
        {getStatusBadge(r.status)}
      </td>

      {/* 8. ACTION */}
      <td
        className="py-3 px-4 text-right whitespace-nowrap"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="inline-flex items-center gap-2 justify-end">
          {r.status === "pending" ? (
            canApprove ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isActioning}
                  onClick={() => onApprove(r)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  title="Confirm and approve this time request"
                >
                  <i className="ri-check-line" />
                  <span>Approve</span>
                </button>
                <button
                  type="button"
                  disabled={isActioning}
                  onClick={() => onRequestReject(r)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  title="Reject this time request"
                >
                  <i className="ri-close-line" />
                  <span>Reject</span>
                </button>
              </div>
            ) : (
              <span
                className="text-[11px] text-gray-400 italic"
                title="Only the assigned supervisor can approve or reject this request"
              >
                Awaiting Supervisor
              </span>
            )
          ) : (
            <span className="text-[11px] text-gray-400">
              {actionDate}
            </span>
          )}

          {/* View Detail button */}
          <button
            type="button"
            onClick={() => onViewDetails?.(r)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gray-700 dark:text-slate-200 bg-white hover:bg-gray-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-gray-200 dark:border-slate-700 shadow-2xs transition-colors cursor-pointer"
            title="View full details"
          >
            <i className="ri-eye-line text-xs text-[#0077b6] dark:text-sky-400" />
            <span>Detail</span>
          </button>
        </div>
      </td>
    </tr>
  );
});
