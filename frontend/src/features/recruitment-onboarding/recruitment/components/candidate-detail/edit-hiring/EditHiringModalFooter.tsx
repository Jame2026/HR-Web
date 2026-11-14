import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { HIRING_STEPS } from "./types";

interface EditHiringModalFooterProps {
  currentStepIndex: number;
  autoSaveEnabled: boolean;
  lastSavedAt: Date | null;
  saving: boolean;
  onPrevStep: () => void;
  onNextStep: () => void;
  onClose: () => void;
}

export const EditHiringModalFooter = memo(function EditHiringModalFooter({
  currentStepIndex,
  autoSaveEnabled,
  lastSavedAt,
  saving,
  onPrevStep,
  onNextStep,
  onClose,
}: EditHiringModalFooterProps) {
  const $ui = useAppUiText();
  return (
    <div className="px-6 py-3.5 bg-muted border-t border-border flex items-center justify-between shrink-0">
      <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
        <span className="px-2.5 py-1 rounded-lg bg-slate-200/70 text-foreground font-extrabold text-[11px]">{$ui("Step")}{currentStepIndex + 1}{" "}{$ui("of 5:")}{" "}{HIRING_STEPS[currentStepIndex].shortLabel}
        </span>
        <span className="hidden sm:inline text-muted-foreground">•</span>
        {autoSaveEnabled ? (
          <span className="hidden sm:inline-flex items-center gap-1.5 text-emerald-700 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/80">
            <i className="ri-flashlight-line text-emerald-600" />
            <span>{$ui("Auto-Save Active")}</span>
            {lastSavedAt && (
              <span className="text-emerald-600/70 font-normal text-[10px]">
                ({$ui(lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }))})
              </span>
            )}
          </span>
        ) : (
          <span className="hidden sm:inline-flex items-center gap-1.5 text-muted-foreground font-medium bg-muted px-2.5 py-0.5 rounded-full border border-border">
            <i className="ri-pause-circle-line text-muted-foreground" />
            <span>{$ui("Auto-Save Paused (Manual Save Only)")}</span>
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        {currentStepIndex > 0 ? (
          <button
            type="button"
            onClick={onPrevStep}
            disabled={saving}
            className="px-3.5 py-2 text-xs font-bold text-foreground bg-white hover:bg-accent border border-border rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <i className="ri-arrow-left-s-line text-sm" />
            <span>{$ui("Previous")}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-3.5 py-2 text-xs font-bold text-foreground hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >{$ui("Cancel")}</button>
        )}

        {currentStepIndex < HIRING_STEPS.length - 1 && (
          <button
            type="button"
            onClick={onNextStep}
            disabled={saving}
            className="px-4 py-2 text-xs font-bold text-primary bg-blue-50 hover:bg-blue-100 border border-blue-200/80 rounded-xl transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
          >
            <span>{$ui("Next:")}{" "}{HIRING_STEPS[currentStepIndex + 1].shortLabel}</span>
            <i className="ri-arrow-right-s-line text-sm" />
          </button>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs font-extrabold rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {saving ? (
            <>
              <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>{$ui("Saving...")}</span>
            </>
          ) : (
            <>
              <i className="ri-save-line text-sm" />
              <span>{$ui("Save All Fields")}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
});
