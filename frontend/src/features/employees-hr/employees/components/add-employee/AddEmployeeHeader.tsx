import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface AddEmployeeHeaderProps {
  onClose: () => void;
  isEdit?: boolean;
  autoSaveEnabled?: boolean;
  onToggleAutoSave?: (enabled: boolean) => void;
  autoSaveStatus?: "idle" | "saving" | "saved" | "error";
  lastSavedAt?: Date | null;
  onClearDraft?: () => void;
}

export const AddEmployeeHeader = memo(function AddEmployeeHeader({
  onClose,
  isEdit = false,
  autoSaveEnabled = true,
  onToggleAutoSave,
  autoSaveStatus = "idle",
  lastSavedAt,
  onClearDraft,
}: AddEmployeeHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="flex items-center justify-between px-6 sm:px-8 py-3.5 border-b border-border bg-white">
      <div className="flex items-center gap-4">
        <h1 className="text-base sm:text-lg font-normal text-foreground tracking-tight">
          {isEdit ? $ui("Edit Employee") : $ui("Create Employee")}
        </h1>

        {/* Auto-Save Status & Controls for Create & Edit Mode */}
        <div className="flex items-center gap-2">
          {autoSaveStatus === "saving" && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-700 animate-pulse">
              <i className="ri-loader-4-line animate-spin text-xs" />
              <span>{$ui("Saving draft...")}</span>
            </span>
          )}

          {autoSaveStatus !== "saving" && lastSavedAt && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-medium text-emerald-700"
              title={$ui("Last auto-saved at {{value0}}", { value0: (lastSavedAt.toLocaleTimeString()) })}
            >
              <i className="ri-check-line text-xs font-bold" />
              <span>{$ui("Draft saved at")}{" "}{$ui(lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }))}</span>
            </span>
          )}

          {lastSavedAt && onClearDraft && (
            <button
              type="button"
              onClick={onClearDraft}
              className="text-[11px] text-muted-foreground hover:text-rose-600 transition-colors underline cursor-pointer"
              title={$ui("Discard saved draft and start fresh")}
            >{$ui("Clear draft")}</button>
          )}

          {onToggleAutoSave && (
            <label
              className="hidden sm:flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer ml-1 select-none"
              title={autoSaveEnabled ? $ui("Auto-save is ON") : $ui("Auto-save is OFF")}
            >
              <input
                type="checkbox"
                checked={autoSaveEnabled}
                onChange={(e) => onToggleAutoSave(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
              />
              <span>{$ui("Auto-save")}</span>
            </label>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-input bg-muted hover:bg-slate-200 text-xs font-medium text-foreground transition-colors cursor-pointer"
      >
        <i className="ri-arrow-left-s-line text-sm" />
        <span>{$ui("Back")}</span>
      </button>
    </div>
  );
});
