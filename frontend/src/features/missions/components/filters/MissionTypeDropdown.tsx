import React from "react";

interface MissionTypeDropdownProps {
  isOpen: boolean;
  onToggle: () => void;
  selectedType: string;
  onSelect: (type: string) => void;
  missionTypes: string[];
}

export const MissionTypeDropdown: React.FC<MissionTypeDropdownProps> = ({
  isOpen,
  onToggle,
  selectedType,
  onSelect,
  missionTypes,
}) => {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`px-3 py-1.5 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs ${
          selectedType
            ? "border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-semibold"
            : "border-sky-400 bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30"
        }`}
      >
        <span className="truncate max-w-[140px]">
          {selectedType || "Mission Type"}
        </span>
        <i className={`ri-arrow-down-s-line text-xs transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-60 rounded-xl shadow-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-1.5 z-30 max-h-60 overflow-y-auto animate-in fade-in-50">
          <button
            type="button"
            onClick={() => onSelect("")}
            className={`w-full text-left px-3.5 py-1.5 text-xs flex items-center justify-between cursor-pointer transition-colors ${
              !selectedType
                ? "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-bold"
                : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60"
            }`}
          >
            <span>All Types</span>
            {!selectedType && <i className="ri-check-line text-sky-600" />}
          </button>
          <div className="border-t border-slate-100 dark:border-slate-700 my-1" />
          {missionTypes.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onSelect(t)}
              className={`w-full text-left px-3.5 py-1.5 text-xs flex items-center justify-between cursor-pointer transition-colors ${
                selectedType === t
                  ? "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-bold"
                  : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/60"
              }`}
            >
              <span className="truncate pr-2">{t}</span>
              {selectedType === t && <i className="ri-check-line text-sky-600 shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

