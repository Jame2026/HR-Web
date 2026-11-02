import React from "react";
import type { MissionRecord } from "../types";
import { formatDateDDMMYYYY, formatTime, formatDuration, getWorkType } from "../utils";

interface OutsideWorkTableRowProps {
  record: MissionRecord;
  isMenuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onSelectRecord: (record: MissionRecord) => void;
  onCheckOut?: (record: MissionRecord) => void;
  onDeleteRecord?: (record: MissionRecord) => void;
  canManage?: boolean;
}

export function OutsideWorkTableRow({
  record: r,
  isMenuOpen,
  onToggleMenu,
  onCloseMenu,
  onSelectRecord,
  onCheckOut,
  onDeleteRecord,
  canManage,
}: OutsideWorkTableRowProps) {
  const dateRaw = r.work_checked_in_at || r.from_date || r.created_at;
  const { date, weekday } = formatDateDDMMYYYY(dateRaw);
  const checkInTime = formatTime(r.work_checked_in_at);
  const checkOutTime = formatTime(r.work_checked_out_at);
  const duration = formatDuration(r.work_checked_in_at, r.work_checked_out_at);
  const isCheckedOut = r.work_status === "checked_out" || r.status === "done";
  const isCheckedIn = r.work_status === "checked_in";

  const emp = r.employees;
  const empName =
    emp?.display_name?.trim() ||
    (emp?.first_name || emp?.last_name ? `${emp.first_name || ""} ${emp.last_name || ""}`.trim() : "") ||
    emp?.full_name?.trim() ||
    "—";
  const initials = (
    emp?.first_name && emp?.last_name
      ? `${emp.first_name[0]}${emp.last_name[0]}`
      : empName.slice(0, 2)
  ).toUpperCase();
  const empCode = emp?.employee_code || "";

  return (
    <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group">
      <td className="py-3.5 px-5 whitespace-nowrap">
        <div className="font-medium text-slate-800 dark:text-slate-100">{date}</div>
        {weekday && <div className="text-[11px] text-slate-400 font-normal">{weekday}</div>}
      </td>

      <td className="py-3.5 px-5 whitespace-nowrap">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-200 flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden ring-1 ring-black/5 dark:ring-white/10">
            {emp?.avatar_url ? (
              <img src={emp.avatar_url} alt={empName} loading="lazy" decoding="async" className="w-full h-full object-cover" />
            ) : (
              <span>{initials}</span>
            )}
          </div>
          <div className="min-w-0 flex flex-col justify-center">
            <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs leading-snug truncate max-w-[180px]">
              {empName}
            </span>
            {empCode ? (
              <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                {empCode}
              </span>
            ) : (
              <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">—</span>
            )}
          </div>
        </div>
      </td>

      <td className="py-3.5 px-5 whitespace-nowrap">
        <span className="font-medium text-slate-700 dark:text-slate-300 text-xs truncate max-w-[150px] block" title={emp?.position || emp?.role || "—"}>
          {emp?.position || emp?.role || "—"}
        </span>
      </td>

      <td className="py-3.5 px-5 whitespace-nowrap">
        <span className="font-medium text-slate-700 dark:text-slate-300 text-xs truncate max-w-[140px] block" title={emp?.division || "—"}>
          {emp?.division || "—"}
        </span>
      </td>

      <td className="py-3.5 px-5 whitespace-nowrap">
        <span className="font-medium text-slate-700 dark:text-slate-300 text-xs truncate max-w-[140px] block" title={emp?.department || "—"}>
          {emp?.department || "—"}
        </span>
      </td>

      <td className="py-3.5 px-5 font-medium text-slate-800 dark:text-slate-200">
        {getWorkType(r)}
      </td>

      <td className="py-3.5 px-5 whitespace-nowrap font-normal text-slate-600 dark:text-slate-300">
        {checkInTime}
      </td>

      <td className="py-3.5 px-5 whitespace-nowrap font-normal text-slate-600 dark:text-slate-300">
        {checkOutTime}
      </td>

      <td className="py-3.5 px-5 whitespace-nowrap font-normal text-slate-600 dark:text-slate-300">
        {duration}
      </td>

      <td className="py-3.5 px-5 whitespace-nowrap">
        {isCheckedOut ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
            <i className="ri-checkbox-circle-fill text-emerald-600 text-xs" />
            Done
          </span>
        ) : isCheckedIn ? (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
            In Progress
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            Pending
          </span>
        )}
      </td>

      <td className="py-3.5 px-5 text-right whitespace-nowrap">
        <div className="inline-flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => onSelectRecord(r)}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900/60 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors shadow-2xs cursor-pointer"
          >
            <i className="ri-eye-line text-xs" />
            View
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMenu();
              }}
              className="inline-flex items-center justify-center w-8 h-7 text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors cursor-pointer"
            >
              <i className="ri-more-fill text-sm" />
            </button>

            {isMenuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={onCloseMenu} />
                <div className="absolute right-0 top-full mt-1.5 w-36 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-30 py-1 text-left text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      onSelectRecord(r);
                    }}
                    className="w-full px-3 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
                  >
                    <i className="ri-eye-line text-blue-500" />
                    View Details
                  </button>

                  {isCheckedIn && onCheckOut && (
                    <button
                      type="button"
                      onClick={() => {
                        onCloseMenu();
                        onCheckOut(r);
                      }}
                      className="w-full px-3 py-1.5 text-left text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-2 cursor-pointer"
                    >
                      <i className="ri-logout-circle-r-line text-blue-500" />
                      Check Out
                    </button>
                  )}

                  {canManage && onDeleteRecord && (
                    <button
                      type="button"
                      onClick={() => {
                        onCloseMenu();
                        onDeleteRecord(r);
                      }}
                      className="w-full px-3 py-1.5 text-left text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2 cursor-pointer"
                    >
                      <i className="ri-delete-bin-line" />
                      Delete
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}

