import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { MISSION_STATUS_LABELS } from "../../constants";

interface MissionStatusDropdownProps {
  isOpen: boolean;
  onToggle: () => void;
  selectedStatus: string;
  onSelect: (status: string) => void;
}

export const MissionStatusDropdown: React.FC<MissionStatusDropdownProps> = ({
  isOpen,
  onToggle,
  selectedStatus,
  onSelect,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        className={`px-3 py-1.5 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs ${
          selectedStatus !== "all"
            ? "border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-semibold"
            : "border-sky-400 bg-white text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/30"
        }`}
      >
        <span>{selectedStatus === "all" ? $ui("Status") : MISSION_STATUS_LABELS[selectedStatus] || $ui("Status")}</span>
        <i className={`ri-arrow-down-s-line text-xs transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-44 rounded-xl shadow-lg bg-white border border-border py-1.5 z-30 animate-in fade-in-50">
          {Object.entries(MISSION_STATUS_LABELS).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => onSelect(k)}
              className={`w-full text-left px-3.5 py-1.5 text-xs flex items-center justify-between cursor-pointer transition-colors ${
                selectedStatus === k
                  ? "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-bold"
                  : "text-foreground hover:bg-accent"
              }`}
            >
              <span>{$ui(label)}</span>
              {selectedStatus === k && <i className="ri-check-line text-sky-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

