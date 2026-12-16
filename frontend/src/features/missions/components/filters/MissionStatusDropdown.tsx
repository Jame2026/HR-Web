import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { MISSION_STATUS_LABELS } from "../../constants";
import { FilterDropdownTrigger } from "./FilterDropdownTrigger";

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
      <FilterDropdownTrigger isOpen={isOpen} active={selectedStatus !== "all"} onClick={onToggle}>
        <span>{selectedStatus === "all" ? $ui("Status") : MISSION_STATUS_LABELS[selectedStatus] || $ui("Status")}</span>
      </FilterDropdownTrigger>

      {isOpen && (
        <div className="absolute left-0 mt-1 z-30 w-44 rounded-lg border border-border bg-card py-1 text-xs shadow-lg animate-in fade-in-50 dark:bg-popover">
          {Object.entries(MISSION_STATUS_LABELS).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => onSelect(k)}
              className={`w-full text-left px-3.5 py-1.5 text-xs flex items-center justify-between cursor-pointer transition-colors ${
                selectedStatus === k
                  ? "bg-accent text-accent-foreground font-bold"
                  : "text-foreground hover:bg-accent"
              }`}
            >
              <span>{$ui(label)}</span>
              {selectedStatus === k && <i className="ri-check-line text-primary" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

