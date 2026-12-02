import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { FilterDropdownTrigger } from "./FilterDropdownTrigger";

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
  const $ui = useAppUiText();
  return (
    <div className="relative">
      <FilterDropdownTrigger isOpen={isOpen} active={Boolean(selectedType)} onClick={onToggle}>
        <span className="truncate max-w-[140px]">
          {selectedType || $ui("Mission Type")}
        </span>
      </FilterDropdownTrigger>

      {isOpen && (
        <div className="absolute left-0 mt-1 z-30 w-60 max-h-60 overflow-y-auto rounded-md border border-border bg-white py-1 text-xs shadow-lg animate-in fade-in-50 dark:bg-popover">
          <button
            type="button"
            onClick={() => onSelect("")}
            className={`flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left transition-colors ${
              !selectedType
                ? "bg-accent font-bold text-accent-foreground"
                : "text-foreground hover:bg-accent"
            }`}
          >
            <span>{$ui("All Types")}</span>
            {!selectedType && <i className="ri-check-line text-primary" />}
          </button>
          <div className="my-1 border-t border-border" />
          {missionTypes.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onSelect(t)}
              className={`flex w-full cursor-pointer items-center justify-between px-3 py-1.5 text-left transition-colors ${
                selectedType === t
                  ? "bg-accent font-bold text-accent-foreground"
                  : "text-foreground hover:bg-accent"
              }`}
            >
              <span className="truncate pr-2">{t}</span>
              {selectedType === t && <i className="ri-check-line shrink-0 text-primary" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
