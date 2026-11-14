import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { SPECIAL_REQUIREMENTS_OPTIONS } from "../../constants";

interface RequirementsSelectorProps {
  selectedRequirements: string[];
  onToggleRequirement: (label: string) => void;
}

export const RequirementsSelector = memo(function RequirementsSelector({
  selectedRequirements,
  onToggleRequirement,
}: RequirementsSelectorProps) {
  const $ui = useAppUiText();
  return (
    <div>
      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">{$ui("Required Equipment & Support")}</label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {SPECIAL_REQUIREMENTS_OPTIONS.map((req) => {
          const isSelected = selectedRequirements.includes(req.label);
          return (
            <button
              key={req.label}
              type="button"
              onClick={() => onToggleRequirement(req.label)}
              className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all text-xs font-semibold cursor-pointer shadow-2xs ${
                isSelected
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted border-border text-foreground hover:bg-accent hover:border-input"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <i className={`${req.icon} text-sm shrink-0 ${isSelected ? "text-white" : "text-primary"}`} />
                <span className="truncate">{$ui(req.label)}</span>
              </div>
              <span
                className={`w-4 h-4 rounded-md border flex items-center justify-center text-[10px] shrink-0 ${
                  isSelected ? "bg-white/20 border-white/40 text-white" : "border-input bg-white"
                }`}
              >
                {isSelected && <i className="ri-check-line font-bold" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});
