import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { MISSION_FILTER_LABELS } from "../../constants";
import { FilterDropdownTrigger } from "./FilterDropdownTrigger";

interface MissionScopeDropdownProps {
  isOpen: boolean;
  onToggle: () => void;
  selectedFilter: string;
  onSelect: (filter: string) => void;
}

export const MissionScopeDropdown: React.FC<MissionScopeDropdownProps> = ({
  isOpen,
  onToggle,
  selectedFilter,
  onSelect,
}) => {
  const $ui = useAppUiText();
  return (
    <div className="relative">
      <FilterDropdownTrigger isOpen={isOpen} active={selectedFilter !== "all"} onClick={onToggle}>
        <span>{selectedFilter === "all" ? $ui("Filter") : MISSION_FILTER_LABELS[selectedFilter] || $ui("Filter")}</span>
      </FilterDropdownTrigger>

      {isOpen && (
        <div className="absolute left-0 mt-1 z-30 w-44 rounded-lg border border-border bg-card py-1 text-xs shadow-lg animate-in fade-in-50 dark:bg-popover">
          {Object.entries(MISSION_FILTER_LABELS).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => onSelect(k)}
              className={`w-full text-left px-3.5 py-1.5 text-xs flex items-center justify-between cursor-pointer transition-colors ${
                selectedFilter === k
                  ? "bg-accent text-accent-foreground font-bold"
                  : "text-foreground hover:bg-accent"
              }`}
            >
              <span>{$ui(label)}</span>
              {selectedFilter === k && <i className="ri-check-line text-primary" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

