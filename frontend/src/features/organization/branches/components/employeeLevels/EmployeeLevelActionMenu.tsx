import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useRef, useEffect } from "react";
import type { EmployeeLevel } from "../../types";

interface EmployeeLevelActionMenuProps {
  employeeLevel: EmployeeLevel;
  onView: (item: EmployeeLevel) => void;
  onEdit: (item: EmployeeLevel) => void;
  onToggleStatus: (item: EmployeeLevel) => void;
  onDelete: (item: EmployeeLevel) => void;
}

export function EmployeeLevelActionMenu({
  employeeLevel,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
}: EmployeeLevelActionMenuProps) {
  const $ui = useAppUiText();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isDisabled = employeeLevel.status === "disabled";

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      {/* Cog button [ ⚙ ∨ ] */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center justify-center gap-0.5 px-2 py-1 bg-white border border-input hover:border-[#2b8de3] text-[#2b8de3] rounded text-xs font-medium shadow-2xs cursor-pointer transition-colors"
      >
        <i className="ri-settings-3-line text-xs" />
        <i className="ri-arrow-down-s-line text-xs -mr-0.5" />
      </button>

      {open && (
        <div className="absolute right-full top-0 mr-2 w-32 bg-white rounded-md shadow-lg border border-border py-1 z-50 animate-in fade-in zoom-in-95 duration-100 text-xs">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onView(employeeLevel);
            }}
            className="w-full text-left px-3 py-1.5 text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
          >
            <i className="ri-eye-line text-muted-foreground" />
            <span>{$ui("View")}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onEdit(employeeLevel);
            }}
            className="w-full text-left px-3 py-1.5 text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
          >
            <i className="ri-edit-line text-muted-foreground" />
            <span>{$ui("Edit")}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onToggleStatus(employeeLevel);
            }}
            className="w-full text-left px-3 py-1.5 text-foreground hover:bg-accent flex items-center gap-2 cursor-pointer"
          >
            <i
              className={
                isDisabled
                  ? "ri-checkbox-circle-line text-emerald-500"
                  : "ri-forbid-line text-amber-500"
              }
            />
            <span>{isDisabled ? $ui("Enable") : $ui("Disable")}</span>
          </button>

          <div className="my-1 border-t border-border" />

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onDelete(employeeLevel);
            }}
            className="w-full text-left px-3 py-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 cursor-pointer"
          >
            <i className="ri-delete-bin-line text-rose-500" />
            <span>{$ui("Delete")}</span>
          </button>
        </div>
      )}
    </div>
  );
}
