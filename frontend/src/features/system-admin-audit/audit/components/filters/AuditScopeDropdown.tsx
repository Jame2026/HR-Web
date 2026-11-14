import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
  const $ui = useAppUiText();
  const activeScope = SCOPE_CONFIG.find((s) => s.value === scopeFilter) || SCOPE_CONFIG[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`h-[38px] px-3 border rounded-lg text-sm font-medium transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap ${
          scopeFilter !== "all"
            ? "bg-blue-50 border-blue-200 text-blue-900"
            : "bg-muted border-border text-foreground hover:bg-accent"
        }`}
      >
        <i
          className={`${activeScope.icon} ${
            scopeFilter !== "all" ? "text-blue-600" : "text-muted-foreground"
          } text-base shrink-0`}
        />
        <span>{$ui(activeScope.label)}</span>
        <i
          className={`ri-arrow-down-s-line text-muted-foreground text-base shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-60 bg-white border border-border rounded-xl shadow-xl py-1.5 z-50">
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
                    ? "bg-primary/5 text-primary font-semibold"
                    : "text-foreground hover:bg-accent"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <i
                    className={`${opt.icon} ${
                      isSelected ? "text-primary" : "text-muted-foreground"
                    } text-base shrink-0`}
                  />
                  <span>{$ui(opt.label)}</span>
                </div>
                {isSelected && <i className="ri-check-line text-primary font-bold text-sm shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
