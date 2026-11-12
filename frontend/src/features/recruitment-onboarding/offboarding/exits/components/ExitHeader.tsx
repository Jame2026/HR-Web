import { memo, useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import type { EmployeeExit } from "../types";

interface ExitHeaderProps {
  onRecord: () => void;
  exits?: EmployeeExit[];
  canViewEmployees?: boolean;
  canViewChangeStatus?: boolean;
  canViewWarnings?: boolean;
  canViewComplaints?: boolean;
  canManage?: boolean;
  canManageSettings?: boolean;
  canCreateExit?: boolean;
  onOpenSettings?: () => void;
}

export const ExitHeader = memo(function ExitHeader({
  onRecord,
  canManage = false,
  canCreateExit = false,
  onOpenSettings,
}: ExitHeaderProps) {
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    if (showDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showDropdown]);

  return (
    <div className="flex items-center justify-between pt-1 pb-3">
      {/* Title */}
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-normal text-slate-700 dark:text-slate-200 tracking-tight">
          Exits
        </h1>
      </div>

      {/* Top Right Actions */}
      <div className="flex items-center gap-2">
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setShowDropdown(!showDropdown)}
            className="px-4 py-1.5 rounded-sm bg-[#1b62a5] hover:bg-[#154e85] text-white text-xs font-medium flex items-center gap-2 transition-all cursor-pointer shadow-2xs"
          >
            <span>Exits</span>
            <i
              className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${
                showDropdown ? "rotate-180" : ""
              }`}
            />
          </button>

          {showDropdown && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-8 w-56 rounded-md bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 shadow-xl py-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-100"
            >
              {(canManage || canCreateExit) && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDropdown(false);
                    onRecord();
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer"
                >
                  <i className="ri-add-circle-line text-sm text-[#1b62a5] shrink-0 w-5 text-center" />
                  <span>Create New Exit</span>
                </button>
              )}

              <Link
                to="/exit/settings"
                onClick={() => {
                  setShowDropdown(false);
                  if (onOpenSettings) onOpenSettings();
                }}
                className="w-full text-left px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer border-t border-slate-100 dark:border-slate-700"
              >
                <i className="ri-settings-3-line text-sm text-slate-500 dark:text-slate-400 shrink-0 w-5 text-center" />
                <span>Exit Setting</span>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
