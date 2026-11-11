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
  return (
    <div className="p-4 sm:p-5 border-b border-gray-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900">
      {/* Left: Back Icon + Title + Subtabs (Users | Permissions) */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigateToUsers && onNavigateToUsers()}
          className="w-8 h-8 rounded-lg flex items-center justify-center border border-gray-200 dark:border-slate-700 text-gray-500 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="Go to User Management"
        >
          <i className="ri-arrow-left-s-line text-lg" />
        </button>

        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100">Roles</h2>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300">
            {totalSystemModules} Total Modules
          </span>
        </div>

        {/* Subtabs Segmented Control */}
        <div className="flex items-center bg-gray-100 dark:bg-slate-800 p-1 rounded-xl border border-gray-200/70 dark:border-slate-700 ml-1">
          <button
            type="button"
            onClick={() => onNavigateToUsers && onNavigateToUsers()}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-gray-600 dark:text-slate-300 hover:text-gray-900 dark:hover:text-white transition-all cursor-pointer"
          >
            Users
          </button>
          <button
            type="button"
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-[#253C7D] dark:text-sky-400 shadow-xs cursor-default"
          >
            Permissions
          </button>
        </div>
      </div>

      {/* Right Action Buttons: + Add New Role & Save Changes */}
      <div className="flex items-center gap-2.5">
        {dirtyCount > 0 && (
          <button
            type="button"
            onClick={onDiscardChanges}
            disabled={isSaving}
            className="px-3.5 py-2 rounded-xl border border-gray-300 dark:border-slate-700 text-xs font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Discard
          </button>
        )}

        {canManageRoles && (
          <button
            type="button"
            onClick={() => onOpenNewRole(selectedCategoryKey !== "all" ? selectedCategoryKey : undefined)}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-50 dark:bg-sky-950/60 border border-blue-200 dark:border-sky-800/60 text-[#253C7D] dark:text-sky-300 hover:bg-blue-100 dark:hover:bg-sky-900/60 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs"
          >
            <i className="ri-add-circle-line text-sm" />
            <span>Add New Role</span>
          </button>
        )}

        <button
          type="button"
          onClick={onSaveChanges}
          disabled={dirtyCount === 0 || isSaving}
          className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
            dirtyCount > 0
              ? "bg-[#253C7D] hover:bg-[#1d3064] text-white cursor-pointer"
              : "bg-gray-100 dark:bg-slate-800 text-gray-400 dark:text-slate-600 cursor-not-allowed border border-gray-200/60 dark:border-slate-700/60"
          }`}
        >
          {isSaving ? (
            <>
              <i className="ri-loader-4-line animate-spin text-sm" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <i className="ri-save-line text-sm" />
              <span>Save Changes {dirtyCount > 0 ? `(${dirtyCount})` : ""}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
});
