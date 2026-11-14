import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { ADD_EMPLOYEE_STEPS, type AddEmployeeStepId } from "./types";

interface AddEmployeeNavTabsProps {
  activeTab: AddEmployeeStepId;
  onSelectTab: (stepId: AddEmployeeStepId) => void;
}

export const AddEmployeeNavTabs = memo(function AddEmployeeNavTabs({
  activeTab,
  onSelectTab,
}: AddEmployeeNavTabsProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-center gap-6 sm:gap-8 border-b border-border overflow-x-auto pb-1">
      {ADD_EMPLOYEE_STEPS.map((step) => {
        const isActive = step.id === activeTab;
        return (
          <button
            key={step.id}
            type="button"
            onClick={() => onSelectTab(step.id)}
            className={`pb-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer relative ${
              isActive
                ? "text-primary font-bold border-b-2 border-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {step.shortLabel}
          </button>
        );
      })}
    </div>
  );
});
