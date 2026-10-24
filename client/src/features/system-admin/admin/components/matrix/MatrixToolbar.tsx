import { memo } from "react";
import { ROLE_CATEGORIES } from "../../constants";
import type { CategoryGroup } from "./types";

interface MatrixToolbarProps {
  selectedCategoryKey: string;
  setSelectedCategoryKey: (key: string) => void;
  categoryGroups: CategoryGroup[];
  onExpandAll: () => void;
  onCollapseAll: () => void;
}

export const MatrixToolbar = memo(function MatrixToolbar({
  selectedCategoryKey,
  setSelectedCategoryKey,
  categoryGroups,
  onExpandAll,
  onCollapseAll,
}: MatrixToolbarProps) {
  return (
    <div className="px-4 sm:px-5 py-2.5 border-b border-gray-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400 font-medium">
          <i className="ri-filter-3-line text-sm text-[#253C7D] dark:text-sky-400" />
          <span>Category View:</span>
        </div>

        <div className="relative">
          <select
            value={selectedCategoryKey}
            onChange={(e) => setSelectedCategoryKey(e.target.value)}
            className="pl-3 pr-8 py-1.5 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-gray-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#253C7D] cursor-pointer appearance-none shadow-2xs"
          >
            <option value="all">All Default Categories (5)</option>
            {ROLE_CATEGORIES.map((cat) => {
              const group = categoryGroups.find((g) => g.meta.key === cat.key);
              const count = group ? group.categoryRoles.length : 0;
              return (
                <option key={cat.key} value={cat.key}>
                  {cat.name} ({count} {count === 1 ? "role" : "roles"})
                </option>
              );
            })}
          </select>
          <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none text-xs" />
        </div>

        {selectedCategoryKey !== "all" && (
          <button
            type="button"
            onClick={() => setSelectedCategoryKey("all")}
            className="text-xs text-[#253C7D] dark:text-sky-400 hover:underline cursor-pointer font-medium ml-1"
          >
            Reset to all
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-slate-400">
        <button
          type="button"
          onClick={onExpandAll}
          className="hover:text-gray-900 dark:hover:text-white cursor-pointer font-medium"
        >
          Expand All
        </button>
        <span>·</span>
        <button
          type="button"
          onClick={onCollapseAll}
          className="hover:text-gray-900 dark:hover:text-white cursor-pointer font-medium"
        >
          Collapse All
        </button>
      </div>
    </div>
  );
});
