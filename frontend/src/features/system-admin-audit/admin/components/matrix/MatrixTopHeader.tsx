import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface MatrixTopHeaderProps {
  totalSystemModules: number;
  dirtyCount: number;
  isSaving: boolean;
  canManageRoles: boolean;
  selectedCategoryKey: string;
  onNavigateToUsers?: (roleName?: string) => void;
  onOpenNewRole: (categoryKey?: string) => void;
  onDiscardChanges: () => void;
  onSaveChanges: () => void;
}

export const MatrixTopHeader = memo(function MatrixTopHeader({
  totalSystemModules,
  dirtyCount,
  isSaving,
  canManageRoles,
  selectedCategoryKey,
  onNavigateToUsers,
  onOpenNewRole,
  onDiscardChanges,
  onSaveChanges,
}: MatrixTopHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="p-4 sm:p-5 border-b border-border flex flex-wrap items-center justify-between gap-4 bg-white">
      {/* Left: Back Icon + Title + Subtabs (Users | Permissions) */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigateToUsers && onNavigateToUsers()}
          className="w-8 h-8 rounded-lg flex items-center justify-center border border-border text-muted-foreground hover:text-foreground dark:hover:text-white hover:bg-accent transition-colors cursor-pointer"
          title={$ui("Go to User Management")}
        >
          <i className="ri-arrow-left-s-line text-lg" />
        </button>

        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-foreground">{$ui("Roles")}</h2>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-muted text-foreground">
            {totalSystemModules}{$ui("Total Modules")}</span>
        </div>

        {/* Subtabs Segmented Control */}
        <div className="flex items-center bg-muted p-1 rounded-xl border border-border ml-1">
          <button
            type="button"
            onClick={() => onNavigateToUsers && onNavigateToUsers()}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-foreground hover:text-foreground dark:hover:text-white transition-all cursor-pointer"
          >{$ui("Users")}</button>
          <button
            type="button"
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-white text-primary dark:text-sky-400 shadow-xs cursor-default"
          >{$ui("Permissions")}</button>
        </div>
      </div>

      {/* Right Action Buttons: + Add New Role & Save Changes */}
      <div className="flex items-center gap-2.5">
        {dirtyCount > 0 && (
          <button
            type="button"
            onClick={onDiscardChanges}
            disabled={isSaving}
            className="px-3.5 py-2 rounded-xl border border-input text-xs font-semibold text-foreground hover:bg-accent transition-colors cursor-pointer"
          >{$ui("Discard")}</button>
        )}

        {canManageRoles && (
          <button
            type="button"
            onClick={() => onOpenNewRole(selectedCategoryKey !== "all" ? selectedCategoryKey : undefined)}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-50 dark:bg-sky-950/60 border border-blue-200 dark:border-sky-800/60 text-primary dark:text-sky-300 hover:bg-blue-100 dark:hover:bg-sky-900/60 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
          >
            <i className="ri-add-circle-line text-sm" />
            <span>{$ui("Add New Role")}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onSaveChanges}
          disabled={dirtyCount === 0 || isSaving}
          className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
            dirtyCount > 0
              ? "bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
              : "bg-muted text-muted-foreground cursor-not-allowed border border-border"
          }`}
        >
          {isSaving ? (
            <>
              <i className="ri-loader-4-line animate-spin text-sm" />
              <span>{$ui("Saving...")}</span>
            </>
          ) : (
            <>
              <i className="ri-save-line text-sm" />
              <span>{$ui("Save Changes")}{" "}{dirtyCount > 0 ? $ui("({{value0}})", { value0: (dirtyCount) }) : ""}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
});
