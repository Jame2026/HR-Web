import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { ROLE_CATEGORIES } from "../../constants";
import type { CategoryGroup } from "./types";

interface MatrixToolbarProps {
  selectedCategoryKey: string;
  setSelectedCategoryKey: (key: string) => void;
  categoryGroups: CategoryGroup[];
  onExpandAll: () => void;
  onCollapseAll: () => void;
  searchPermission: string;
  setSearchPermission: (val: string) => void;
  totalSystemModules: number;
  /** Modules still matching the search; equals totalSystemModules when idle. */
  visibleModuleCount: number;
}

export const MatrixToolbar = memo(function MatrixToolbar({
  selectedCategoryKey,
  setSelectedCategoryKey,
  categoryGroups,
  onExpandAll,
  onCollapseAll,
  searchPermission,
  setSearchPermission,
  totalSystemModules,
  visibleModuleCount,
}: MatrixToolbarProps) {
  const $ui = useAppUiText();
  return (
    <div className="px-4 sm:px-5 py-2.5 border-b border-border bg-muted flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 flex-1 min-w-[260px]">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
          <i className="ri-filter-3-line text-sm text-primary dark:text-sky-400" />
          <span>{$ui("Category View:")}</span>
        </div>

        <div className="relative">
          <select
            value={selectedCategoryKey}
            onChange={(e) => setSelectedCategoryKey(e.target.value)}
            className="pl-3 pr-8 py-1.5 bg-white border border-border rounded-lg text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer appearance-none shadow-2xs"
          >
            <option value="all">{$ui("All Default Categories (5)")}</option>
            {ROLE_CATEGORIES.map((cat) => {
              const group = categoryGroups.find((g) => g.meta.key === cat.key);
              const count = group ? group.categoryRoles.length : 0;
              return (
                <option key={cat.key} value={cat.key}>
                  {cat.name} ({count} {count === 1 ? $ui("role") : $ui("roles")})
                </option>
              );
            })}
          </select>
          <i className="ri-arrow-down-s-line absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none text-xs" />
        </div>

        {selectedCategoryKey !== "all" && (
          <button
            type="button"
            onClick={() => setSelectedCategoryKey("all")}
            className="text-xs text-primary dark:text-sky-400 hover:underline cursor-pointer font-medium ml-1"
          >{$ui("Reset to all")}</button>
        )}

        {/* Search box + total */}
        <div className="relative ml-auto w-full sm:w-64">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            value={searchPermission}
            onChange={(e) => setSearchPermission(e.target.value)}
            placeholder={$ui("Start type permission name...")}
            className="w-full pl-8 pr-7 py-1.5 bg-white border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 font-normal"
          />
          {searchPermission && (
            <button
              type="button"
              onClick={() => setSearchPermission("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs cursor-pointer"
            >
              <i className="ri-close-circle-fill" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5 font-semibold">
          <i className="ri-checkbox-circle-line text-primary dark:text-sky-400" />
          <span>
            {visibleModuleCount === totalSystemModules
              ? `${totalSystemModules} ${$ui("TOTAL")}`
              : $ui("{{value0}} of {{value1}}", {
                  value0: visibleModuleCount,
                  value1: totalSystemModules,
                })}
          </span>
        </div>
        <button
          type="button"
          onClick={onExpandAll}
          className="hover:text-foreground dark:hover:text-white cursor-pointer font-medium"
        >{$ui("Expand All")}</button>
        <span>·</span>
        <button
          type="button"
          onClick={onCollapseAll}
          className="hover:text-foreground dark:hover:text-white cursor-pointer font-medium"
        >{$ui("Collapse All")}</button>
      </div>
    </div>
  );
});
