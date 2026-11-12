import React from "react";
import { ACTION_ICONS, ACTION_COLORS } from "../../constants";

interface AuditActionDropdownProps {
  actionFilter: string;
  setActionFilter: (action: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}

const ACTION_OPTIONS = ["all", "created", "updated", "approved", "rejected", "deleted", "processed"];

export const AuditActionDropdown: React.FC<AuditActionDropdownProps> = ({
  actionFilter,
  setActionFilter,
  isOpen,
  onToggle,
  onClose,
}) => {
  const activeActionIcon =
    actionFilter !== "all" ? ACTION_ICONS[actionFilter] || "ri-record-circle-line" : "ri-sound-module-line";
  const activeActionColor =
    actionFilter !== "all" ? ACTION_COLORS[actionFilter] || "text-gray-500" : "text-slate-500";

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`h-[38px] px-3 border rounded-lg text-sm font-medium transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap ${
          actionFilter !== "all"
            ? "bg-blue-50 border-blue-200 text-blue-900"
            : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100/70"
        }`}
      >
        <i className={`${activeActionIcon} ${activeActionColor} text-base shrink-0`} />
        <span className="capitalize">
          {actionFilter === "all" ? "All Actions" : actionFilter}
        </span>
        <i
          className={`ri-arrow-down-s-line text-gray-400 text-base shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-52 bg-white border border-gray-100 rounded-xl shadow-xl py-1.5 z-50">
          {ACTION_OPTIONS.map((a) => {
            const isSelected = actionFilter === a;
            const icon = a === "all" ? "ri-sound-module-line" : ACTION_ICONS[a] || "ri-record-circle-line";
            const iconColor = a === "all" ? "text-slate-500" : ACTION_COLORS[a] || "text-gray-500";
            return (
              <button
                key={a}
                type="button"
                onClick={() => {
                  setActionFilter(a);
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 text-sm transition-colors text-left cursor-pointer ${
                  isSelected
                    ? "bg-[#253C7D]/5 text-[#253C7D] font-semibold"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <i className={`${icon} ${iconColor} text-base shrink-0`} />
                  <span className="capitalize">{a === "all" ? "All Actions" : a}</span>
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
