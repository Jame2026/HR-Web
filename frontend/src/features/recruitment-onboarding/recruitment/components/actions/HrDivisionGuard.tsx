import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

export const HrDivisionGuard = memo(function HrDivisionGuard() {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-sm border border-amber-200/80 p-8 sm:p-12 text-center shadow-2xs">
      <div className="w-16 h-16 rounded-sm bg-amber-50 text-amber-600 flex items-center justify-center text-3xl mx-auto mb-4 border border-amber-200">
        <i className="ri-shield-keyhole-line" />
      </div>
      <h2 className="text-xl font-black text-foreground mb-2">{$ui("HR Division Exclusive Workflow")}</h2>
      <p className="text-xs sm:text-sm text-muted-foreground max-w-lg mx-auto mb-6">{$ui("The")}<strong>{$ui("My Recruitment Actions")}</strong>{" "}{$ui("view is strictly scoped to the")}{" "}<strong>{$ui("HR Division")}</strong>{$ui(". Your current workspace branch is not set to the HR Division.")}</p>
      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-muted border border-border text-xs font-bold text-foreground">
        <i className="ri-information-line text-blue-500" />{$ui("Switch your active branch scope to")}<strong>{$ui("HR Division")}</strong>{" "}{$ui("or")}{" "}<strong>{$ui("All Branches")}</strong>{$ui("to access this action inbox.")}</div>
    </div>
  );
});
