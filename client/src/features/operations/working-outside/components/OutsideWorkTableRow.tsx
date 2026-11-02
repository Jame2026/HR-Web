import React, { useRef, useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import type { MissionRecord } from "../types";
import { formatDateDDMMYYYY, formatTime, formatDuration, getWorkType } from "../utils";
import { calculateFlexibleMenuPosition } from "../../missions/utils/menuPositionUtils";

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

  const buttonRef = useRef<HTMLButtonElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const updateMenuPosition = useCallback(() => {
    if (!buttonRef.current) return;
    const pos = calculateFlexibleMenuPosition(buttonRef.current, 176, 120, 8);
    setCoords(pos);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    updateMenuPosition();
    const handleScrollOrResize = () => updateMenuPosition();
    const handleOutsideClick = (e: MouseEvent) => {
      if (buttonRef.current && !buttonRef.current.contains(e.target as Node)) {
        const menuEl = document.getElementById(`outside-work-menu-${r.id}`);
        if (menuEl && !menuEl.contains(e.target as Node)) {
          onCloseMenu();
        }
      }
    };
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isMenuOpen, onCloseMenu, updateMenuPosition, r.id]);

  return (
    <tr
      onClick={() => onSelectRecord(r)}
      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
    >
      <td className="py-3 px-3.5 whitespace-nowrap">
        <div className="font-medium text-slate-800 dark:text-slate-100">{date}</div>
        {weekday && <div className="text-[11px] text-slate-400 font-normal">{weekday}</div>}
      </td>

      <td className="py-3 px-3.5 whitespace-nowrap">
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

      <td className="py-3 px-3.5 whitespace-nowrap">
        <span className="font-medium text-slate-700 dark:text-slate-300 text-xs truncate max-w-[150px] block" title={emp?.position || emp?.role || "—"}>
          {emp?.position || emp?.role || "—"}
        </span>
      </td>

      <td className="py-3 px-3.5 whitespace-nowrap">
        <span className="font-medium text-slate-700 dark:text-slate-300 text-xs truncate max-w-[140px] block" title={emp?.division || "—"}>
          {emp?.division || "—"}
        </span>
      </td>

      <td className="py-3 px-3.5 whitespace-nowrap">
        <span className="font-medium text-slate-700 dark:text-slate-300 text-xs truncate max-w-[140px] block" title={emp?.department || "—"}>
          {emp?.department || "—"}
        </span>
      </td>

      <td className="py-3 px-3.5 font-medium text-slate-800 dark:text-slate-200">
        {getWorkType(r)}
      </td>

      <td className="py-3 px-3.5 whitespace-nowrap font-normal text-slate-600 dark:text-slate-300">
        {checkInTime}
      </td>

      <td className="py-3 px-3.5 whitespace-nowrap font-normal text-slate-600 dark:text-slate-300">
        {checkOutTime}
      </td>

      <td className="py-3 px-3.5 whitespace-nowrap font-normal text-slate-600 dark:text-slate-300">
        {duration}
      </td>

      <td className="py-3 px-3.5 whitespace-nowrap">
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

      <td className="py-3 px-4 text-right whitespace-nowrap sticky right-0 bg-white dark:bg-slate-900 group-hover:bg-slate-50/90 dark:group-hover:bg-slate-800/90 shadow-[-6px_0_8px_-4px_rgba(0,0,0,0.06)] z-10">
        <div className="inline-flex items-center justify-end relative">
          <div className="relative">
            <button
              ref={buttonRef}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMenu();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-medium shadow-2xs transition-colors cursor-pointer"
              aria-label="Actions"
            >
              <i className="ri-settings-3-line text-xs" />
              <i className="ri-arrow-down-s-fill text-[10px]" />
            </button>

            {isMenuOpen &&
              coords &&
              createPortal(
                <div
                  id={`outside-work-menu-${r.id}`}
                  style={{
                    position: "fixed",
                    top: `${coords.top}px`,
                    left: `${coords.left}px`,
                  }}
                  className="w-44 rounded-md shadow-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1 z-50 animate-in fade-in-50 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      onSelectRecord(r);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <i className="ri-eye-line text-sm text-slate-400" />
                    <span>View this record</span>
                  </button>

                  {isCheckedIn && onCheckOut && (
                    <button
                      type="button"
                      onClick={() => {
                        onCloseMenu();
                        onCheckOut(r);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <i className="ri-logout-circle-r-line text-sm text-blue-500" />
                      <span>Check Out</span>
                    </button>
                  )}

                  {canManage && onDeleteRecord && (
                    <button
                      type="button"
                      onClick={() => {
                        onCloseMenu();
                        onDeleteRecord(r);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <i className="ri-delete-bin-line text-sm text-rose-500" />
                      <span>Delete this record</span>
                    </button>
                  )}
                </div>,
                document.body
              )}
          </div>
        </div>
      </td>
    </tr>
  );
}
