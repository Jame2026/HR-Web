import { memo, useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";

interface EmployeesHeaderProps {
  branchCount: number;
  canManage: boolean;
  onOpenAddModal: () => void;
  onOpenChangeStatus?: () => void;
  canManageSettings?: boolean;
  onOpenSettings?: () => void;
}

export const EmployeesHeader = memo(function EmployeesHeader({
  canManage,
  onOpenAddModal,
  canManageSettings,
  onOpenSettings,
}: EmployeesHeaderProps) {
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
      <h1 className="text-xl font-normal text-slate-700 tracking-tight">
        Employees
      </h1>

      {/* Top Right Action Buttons: Employees Menu & Settings */}
      <div className="flex items-center gap-2">
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setShowDropdown(!showDropdown)}
            className="px-4 py-1.5 rounded-sm bg-[#253C7D] hover:bg-[#1E3066] text-white text-xs font-medium flex items-center gap-2 transition-all cursor-pointer shadow-2xs"
          >
            <span>Employees</span>
            <i className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${showDropdown ? "rotate-180" : ""}`} />
          </button>

          {showDropdown && canManage && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-10 w-56 rounded-md bg-white border border-slate-200/90 shadow-xl py-1 z-50 animate-in fade-in zoom-in-95 duration-100 text-xs overflow-hidden font-sans"
            >
              <button
                type="button"
                onClick={() => {
                  setShowDropdown(false);
                  onOpenAddModal();
                }}
                className="w-full text-left px-4 py-2 text-xs font-normal text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
              >
                <i className="ri-user-add-line text-sm text-[#253C7D] shrink-0 w-4 text-center" />
                <span>Create New Employee</span>
              </button>
              <Link
                to="/hire"
                onClick={() => setShowDropdown(false)}
                className="w-full text-left px-4 py-2 text-xs font-normal text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
              >
                <i className="ri-user-search-line text-sm text-slate-500 shrink-0 w-4 text-center" />
                <span>Hire New</span>
              </Link>
              {(canManageSettings ?? true) && (
                <Link
                  to="/employees/settings"
                  onClick={() => {
                    setShowDropdown(false);
                    if (onOpenSettings) onOpenSettings();
                  }}
                  className="w-full text-left px-4 py-2 text-xs font-normal text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer border-t border-slate-100"
                >
                  <i className="ri-settings-3-line text-sm text-slate-600 shrink-0 w-4 text-center" />
                  <span>Employee Settings</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
