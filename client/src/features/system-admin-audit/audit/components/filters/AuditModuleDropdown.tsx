import React from "react";
import { MODULES } from "../../constants";
import { MODULE_ICONS } from "./auditFilterConstants";

interface AuditModuleDropdownProps {
  moduleFilter: string;
  setModuleFilter: (module: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export const AuditModuleDropdown: React.FC<AuditModuleDropdownProps> = ({
  moduleFilter,
  setModuleFilter,
  isOpen,
  onToggle,
  onClose,
}) => {
  const activeModuleIcon = MODULE_ICONS[moduleFilter] || "ri-apps-2-line";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`h-[38px] px-3 border rounded-lg text-sm font-medium transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap ${
          moduleFilter !== "all"
            ? "bg-blue-50 border-blue-200 text-blue-900"
            : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100/70"
        }`}
      >
        <i className={`${activeModuleIcon} ${moduleFilter !== "all" ? "text-blue-600" : "text-slate-500"} text-base shrink-0`} />
        <span className="capitalize">
          {moduleFilter === "all" ? "All Modules" : moduleFilter}
        </span>
        <i
          className={`ri-arrow-down-s-line text-gray-400 text-base shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-52 max-h-72 overflow-y-auto bg-white border border-gray-100 rounded-xl shadow-xl py-1.5 z-50">
          {MODULES.map((m) => {
            const isSelected = moduleFilter === m;
            const icon = MODULE_ICONS[m] || "ri-apps-2-line";
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setModuleFilter(m);
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-sm transition-colors text-left cursor-pointer ${
                  isSelected
                    ? "bg-[#253C7D]/5 text-[#253C7D] font-semibold"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <i className={`${icon} ${isSelected ? "text-[#253C7D]" : "text-slate-400"} text-base shrink-0`} />
                  <span className="capitalize">{m === "all" ? "All Modules" : m}</span>
                </div>
                {isSelected && <i className="ri-check-line text-[#253C7D] font-bold text-sm shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
