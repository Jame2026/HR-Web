import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { OnboardingHire } from "../../types";
import { getHireName, getHireInitials } from "../../checklistUtils";

interface CandidateListItemProps {
  hire: OnboardingHire;
  isSelected: boolean;
  progress: number;
  onSelect: (hire: OnboardingHire) => void;
}

export const CandidateListItem = memo(function CandidateListItem({
  hire,
  isSelected,
  progress,
  onSelect,
}: CandidateListItemProps) {
  const $ui = useAppUiText();
  const name = getHireName(hire);
  const initials = getHireInitials(hire);
  const emp = hire.employees;

  return (
    <div
      onClick={() => onSelect(hire)}
      className={`p-3 rounded-2xl border transition-all cursor-pointer ${
        isSelected
          ? "bg-primary text-primary-foreground border-primary shadow-xs"
          : "bg-white border-border hover:bg-accent text-foreground"
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 ${
              isSelected ? "bg-white/20 text-white" : "bg-primary/10 text-primary"
            }`}
          >
            {initials}
          </div>
          <div className="min-w-0">
            <h4 className="font-extrabold text-xs truncate">{name}</h4>
            <p className={`text-[10px] truncate ${isSelected ? "text-white/80" : "text-muted-foreground"}`}>
              {emp?.role || $ui("Staff")}{" "}{$ui("&middot;")}{" "}{emp?.department || $ui("General")}
            </p>
          </div>
        </div>

        <span
          className={`text-[10px] font-black px-1.5 py-0.5 rounded shrink-0 ${
            isSelected ? "bg-white/20 text-white" : "bg-muted text-foreground"
          }`}
        >
          {progress}%
        </span>
      </div>

      {/* Progress Bar */}
      <div className={`w-full h-1 rounded-full overflow-hidden ${isSelected ? "bg-white/20" : "bg-muted"}`}>
        <div
          className={`h-full rounded-full transition-all ${
            isSelected ? "bg-white" : progress === 100 ? "bg-emerald-500" : "bg-primary"
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
});
