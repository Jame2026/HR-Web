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
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`h-[38px] px-3 border rounded-lg text-sm font-medium transition-colors cursor-pointer inline-flex items-center gap-2 max-w-[220px] ${
          buFilter !== "all"
            ? "bg-blue-50 border-blue-200 text-blue-900"
            : "bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100/70"
        }`}
        title={buFilter === "all" ? "All Business Units (BU)" : buFilter}
      >
        <i
          className={`${
            buFilter !== "all" ? "ri-building-2-line text-blue-600" : "ri-building-line text-slate-500"
          } text-base shrink-0`}
        />
        <span className="truncate">
          {buFilter === "all" ? "All Business Units (BU)" : buFilter}
        </span>
        <i
          className={`ri-arrow-down-s-line text-gray-400 text-base shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 w-64 max-h-72 overflow-y-auto bg-white border border-gray-100 rounded-xl shadow-xl py-1.5 z-50">
          <button
            type="button"
            onClick={() => {
              setBuFilter("all");
              onClose();
            }}
            className={`w-full flex items-center justify-between px-3.5 py-2 text-sm transition-colors text-left cursor-pointer ${
              buFilter === "all"
                ? "bg-[#253C7D]/5 text-[#253C7D] font-semibold"
                : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            <div className="flex items-center gap-2.5 truncate">
              <i className="ri-building-line text-slate-500 text-base shrink-0" />
              <span className="truncate">All Business Units (BU)</span>
            </div>
            {buFilter === "all" && <i className="ri-check-line text-[#253C7D] font-bold text-sm shrink-0" />}
          </button>

          {availableBusinessUnits.length > 0 && (
            <div className="my-1 border-t border-gray-100" />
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
                    ? "bg-[#253C7D]/5 text-[#253C7D] font-semibold"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <i className="ri-building-2-line text-slate-400 text-base shrink-0" />
                  <span className="truncate">{bu}</span>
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
