import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface TimeLogActionsProps {
  saving: boolean;
  saveMenuOpen: boolean;
  setSaveMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  saveMenuRef: React.RefObject<HTMLDivElement | null>;
  onSave: (andNew?: boolean) => void;
  onDiscard: () => void;
}

export const TimeLogActions = memo(function TimeLogActions({
  saving,
  saveMenuOpen,
  setSaveMenuOpen,
  saveMenuRef,
  onSave,
  onDiscard,
}: TimeLogActionsProps) {
  const $ui = useAppUiText();
  return (
    <div className="pt-2 flex items-center justify-between gap-3 border-t border-border">
      <div className="flex items-center gap-2.5">
        {/* Modern Split Save Button */}
        <div className="relative inline-flex shadow-xs rounded-xl overflow-hidden" ref={saveMenuRef}>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
          >
            <i className="ri-save-3-line text-sm" />
            <span>{saving ? $ui("Saving Log...") : $ui("Save Time Log")}</span>
          </button>

          <button
            type="button"
            onClick={() => setSaveMenuOpen((p) => !p)}
            disabled={saving}
            className="px-2.5 py-2.5 bg-primary hover:bg-[#17254E] text-primary-foreground text-xs border-l border-white/20 cursor-pointer flex items-center transition-all"
            title={$ui("Additional save options")}
          >
            <i className="ri-arrow-down-s-line text-xs" />
          </button>

          {saveMenuOpen && (
            <div className="absolute left-0 bottom-full mb-1.5 w-44 bg-white border border-border rounded-xl shadow-xl py-1 z-30 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSaveMenuOpen(false);
                  onSave(false);
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-accent text-foreground cursor-pointer flex items-center gap-2 font-medium"
              >
                <i className="ri-check-line text-primary dark:text-sky-400" />
                <span>{$ui("Save & Close")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSaveMenuOpen(false);
                  onSave(true);
                }}
                className="w-full text-left px-3.5 py-2 hover:bg-accent text-foreground cursor-pointer flex items-center gap-2 font-medium"
              >
                <i className="ri-add-line text-emerald-600" />
                <span>{$ui("Save & New")}</span>
              </button>
            </div>
          )}
        </div>

        {/* Discard Button */}
        <button
          type="button"
          onClick={onDiscard}
          disabled={saving}
          className="px-4 py-2.5 bg-muted hover:bg-accent text-foreground text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
        >
          <i className="ri-close-line text-sm text-muted-foreground" />
          <span>{$ui("Discard")}</span>
        </button>
      </div>

      <p className="text-[11px] text-muted-foreground hidden sm:block">{$ui("Punch will be recorded into timesheet records")}</p>
    </div>
  );
});
