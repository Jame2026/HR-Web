import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import type { LeaveRequest } from "../types";
import { LeaveExportMenu } from "./LeaveExportMenu";

interface LeaveHeaderProps {
  onLeaveTodayCount: number;
  filteredRequests: LeaveRequest[];
  onRequestLeave: () => void;
  canManage?: boolean;
  onRequestLeaveFor?: () => void;
  onCreateNewLeave?: () => void;
  onOpenLeaveSettings?: () => void;
  onOpenLeaveDeductions?: () => void;
  onOpenHolidaysModal?: () => void;
  holidayCount?: number;
  canManageSettings?: boolean;
  onToast?: (toast: { type: "success" | "info" | "error"; message: string }) => void;
  isSuperAdmin?: boolean;
}

export const LeaveHeader = memo(function LeaveHeader({
  onLeaveTodayCount: _onLeaveTodayCount,
  filteredRequests,
  onRequestLeave,
  canManage = true,
  onRequestLeaveFor,
  onCreateNewLeave,
  onOpenLeaveSettings,
  onOpenLeaveDeductions,
  onOpenHolidaysModal: _onOpenHolidaysModal,
  holidayCount: _holidayCount,
  canManageSettings = true,
  onToast,
  isSuperAdmin = false,
}: LeaveHeaderProps) {
  const $ui = useAppUiText();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
      <div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">
          <span>{$ui("Portal")}</span>
          <span className="text-slate-300">/</span>
          <span className="text-foreground">{$ui("Leave Management")}</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">{$ui("Leaves & Time Off")}</h1>
      </div>

      <div className="flex items-center gap-2 self-start sm:self-auto">
        <LeaveExportMenu filteredRequests={filteredRequests} onToast={onToast} />

        {/* Enterprise Actions Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 bg-primary hover:bg-[#1d3066] text-primary-foreground px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shadow-2xs cursor-pointer"
          >
            <span>{$ui("Leaves")}</span>
            <i className={`ri-arrow-down-s-line text-xs transition-transform ${isDropdownOpen ? "rotate-180" : ""}`} />
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-xl shadow-lg border border-border py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150 text-foreground text-xs">
              {/* 1. Create New Leave (Super Admin Direct Leave Creation) */}
              {onCreateNewLeave && (
                <button
                  type="button"
                  onClick={() => {
                    setIsDropdownOpen(false);
                    onCreateNewLeave();
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-accent flex items-center gap-2.5 cursor-pointer font-medium text-foreground"
                >
                  <i className="ri-add-circle-line text-muted-foreground text-base" />
                  <span>{$ui("Create New Leave")}</span>
                </button>
              )}

              {/* 2. Submit Leave Request */}
              <button
                type="button"
                onClick={() => {
                  setIsDropdownOpen(false);
                  onRequestLeave();
                }}
                className="w-full px-3.5 py-2.5 text-left hover:bg-accent flex items-center gap-2.5 cursor-pointer font-medium text-foreground"
              >
                <i className="ri-file-add-line text-muted-foreground text-base" />
                <span>{$ui("Submit Leave Request")}</span>
              </button>

              {/* 3. Submit Leave Request for Member */}
              {canManage && onRequestLeaveFor && (
                <button
                  type="button"
                  onClick={() => {
                    setIsDropdownOpen(false);
                    onRequestLeaveFor();
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-accent flex items-center gap-2.5 cursor-pointer font-medium text-foreground"
                >
                  <i className="ri-user-shared-line text-muted-foreground text-base" />
                  <span>{$ui("Submit Leave Request for Member")}</span>
                </button>
              )}

              {/* 4. Leave Setting */}
              {canManageSettings && onOpenLeaveSettings && (
                <button
                  type="button"
                  onClick={() => {
                    setIsDropdownOpen(false);
                    onOpenLeaveSettings();
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-accent flex items-center gap-2.5 cursor-pointer font-medium text-foreground border-t border-border"
                >
                  <i className="ri-settings-3-line text-muted-foreground text-base" />
                  <span>{$ui("Leave Setting")}</span>
                </button>
              )}

              {/* 5. Leave Deductions (Super Admin Only) */}
              {isSuperAdmin && onOpenLeaveDeductions && (
                <button
                  type="button"
                  onClick={() => {
                    setIsDropdownOpen(false);
                    onOpenLeaveDeductions();
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-accent flex items-center gap-2.5 cursor-pointer font-medium text-foreground border-t border-border"
                >
                  <i className="ri-calendar-close-line text-muted-foreground text-base" />
                  <span>{$ui("Leave Deductions")}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
