import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface AuditBuDropdownProps {
  buFilter: string;
  setBuFilter: (bu: string) => void;
  availableBusinessUnits: string[];
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export const AuditBuDropdown: React.FC<AuditBuDropdownProps> = ({
  buFilter,
  setBuFilter,
  availableBusinessUnits,
  isOpen,
  onToggle,
  onClose,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`h-[38px] px-3 border rounded-lg text-sm font-medium transition-colors cursor-pointer inline-flex items-center gap-2 max-w-[220px] ${
          buFilter !== "all"
            ? "bg-blue-50 border-blue-200 text-blue-900"
            : "bg-muted border-border text-foreground hover:bg-accent"
        }`}
        title={buFilter === "all" ? $ui("All Business Units (BU)") : buFilter}
      >
        <i
          className={`${
            buFilter !== "all" ? "ri-building-2-line text-blue-600" : "ri-building-line text-muted-foreground"
          } text-base shrink-0`}
        />
        <span className="truncate">
          {buFilter === "all" ? $ui("All Business Units (BU)") : buFilter}
        </span>
        <i
          className={`ri-arrow-down-s-line text-muted-foreground text-base shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-64 max-h-72 overflow-y-auto bg-white border border-border rounded-xl shadow-xl py-1.5 z-50">
          <button
            type="button"
            onClick={() => {
              setBuFilter("all");
              onClose();
            }}
            className={`w-full flex items-center justify-between px-3.5 py-2 text-sm transition-colors text-left cursor-pointer ${
              buFilter === "all"
                ? "bg-primary/5 text-primary font-semibold"
                : "text-foreground hover:bg-accent"
            }`}
          >
            <div className="flex items-center gap-2.5 truncate">
              <i className="ri-building-line text-muted-foreground text-base shrink-0" />
              <span className="truncate">{$ui("All Business Units (BU)")}</span>
            </div>
            {buFilter === "all" && <i className="ri-check-line text-primary font-bold text-sm shrink-0" />}
          </button>

          {availableBusinessUnits.length > 0 && (
            <div className="my-1 border-t border-border" />
          )}

          {availableBusinessUnits.map((bu) => {
            const isSelected = buFilter === bu;
            return (
              <button
                key={bu}
                type="button"
                onClick={() => {
                  setBuFilter(bu);
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-sm transition-colors text-left cursor-pointer ${
                  isSelected
                    ? "bg-primary/5 text-primary font-semibold"
                    : "text-foreground hover:bg-accent"
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <i className="ri-building-2-line text-muted-foreground text-base shrink-0" />
                  <span className="truncate">{bu}</span>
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
