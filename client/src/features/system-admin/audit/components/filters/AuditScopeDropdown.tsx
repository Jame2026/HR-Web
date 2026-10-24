import React from "react";
import type { CrossBuScopeFilter } from "../../types";
import { SCOPE_CONFIG } from "./auditFilterConstants";

interface AuditScopeDropdownProps {
  scopeFilter: CrossBuScopeFilter;
  setScopeFilter: (scope: CrossBuScopeFilter) => void;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export const AuditScopeDropdown: React.FC<AuditScopeDropdownProps> = ({
  scopeFilter,
  setScopeFilter,
  isOpen,
  onToggle,
  onClose,
}) => {
  const activeScope = SCOPE_CONFIG.find((s) => s.value === scopeFilter) || SCOPE_CONFIG[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`h-[38px] px-3 border rounded-lg text-sm font-medium transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap ${
          scopeFilter !== "all"
            ? "bg-blue-50 border-blue-200 text-blue-900"
            : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100/70"
        }`}
      >
        <i
          className={`${activeScope.icon} ${
            scopeFilter !== "all" ? "text-blue-600" : "text-slate-500"
          } text-base shrink-0`}
        />
        <span>{activeScope.label}</span>
        <i
          className={`ri-arrow-down-s-line text-gray-400 text-base shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-60 bg-white border border-gray-100 rounded-xl shadow-xl py-1.5 z-50">
          {SCOPE_CONFIG.map((opt) => {
            const isSelected = scopeFilter === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setScopeFilter(opt.value);
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-sm transition-colors text-left cursor-pointer ${
                  isSelected
                    ? "bg-[#253C7D]/5 text-[#253C7D] font-semibold"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <i
                    className={`${opt.icon} ${
                      isSelected ? "text-[#253C7D]" : "text-slate-400"
                    } text-base shrink-0`}
                  />
                  <span>{opt.label}</span>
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
