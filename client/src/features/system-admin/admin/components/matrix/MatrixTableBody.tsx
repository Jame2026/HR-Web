import { memo, Fragment } from "react";
import type { AppRole } from "../../types";
import { MODULE_GROUPS, type ModuleConfig } from "../../modulesConfig";
import type { MatrixColumn } from "./types";

interface MatrixTableBodyProps {
  displayedColumns: MatrixColumn[];
  filteredModulesByGroup: Record<string, ModuleConfig[]>;
  collapsedGroups: Record<string, boolean>;
  getRoleModules: (role: AppRole) => string[];
  onToggleGroupCollapse: (groupName: string) => void;
  onToggleGroup: (role: AppRole, groupName: string) => void;
  onTogglePermission: (role: AppRole, moduleKey: string) => void;
}

export const MatrixTableBody = memo(function MatrixTableBody({
  displayedColumns,
  filteredModulesByGroup,
  collapsedGroups,
  getRoleModules,
  onToggleGroupCollapse,
  onToggleGroup,
  onTogglePermission,
}: MatrixTableBodyProps) {
  return (
    <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
      {MODULE_GROUPS.map((groupName) => {
        const modulesInGroup = filteredModulesByGroup[groupName] || [];
        if (modulesInGroup.length === 0) return null;

        const isGroupCollapsed = Boolean(collapsedGroups[groupName]);

        return (
          <Fragment key={groupName}>
            {/* Expandable Group Header Row */}
            <tr className="bg-slate-50/80 dark:bg-slate-850/90 font-bold border-y border-gray-200/80 dark:border-slate-800">
              {/* Left Sticky Header Cell */}
              <td className="p-3 sticky left-0 z-10 bg-slate-50/90 dark:bg-slate-850/90 border-r border-gray-200/80 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onToggleGroupCollapse(groupName)}
                  className="flex items-center gap-2 text-gray-800 dark:text-slate-200 hover:text-[#253C7D] dark:hover:text-sky-400 transition-colors cursor-pointer w-full text-left"
                >
                  <i
                    className={`text-xs text-gray-400 transition-transform ${
                      isGroupCollapsed ? "ri-arrow-right-s-line" : "ri-arrow-down-s-line"
                    }`}
                  />
                  <span className="text-xs uppercase tracking-wide">{groupName}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-gray-200/70 dark:bg-slate-700 text-gray-600 dark:text-slate-300 ml-1">
                    {modulesInGroup.length}
                  </span>
                </button>
              </td>

              {/* Master Checkbox & Group Checked Ratio for each column */}
              {displayedColumns.map(({ role }) => {
                const current = getRoleModules(role);
                const isWildcard = current.includes("*");
                const groupKeys = modulesInGroup.map((m) => m.key);
                const activeCount = isWildcard
                  ? groupKeys.length
                  : groupKeys.filter((k) => current.includes(k)).length;

                const isAll = activeCount === groupKeys.length;
                const isSome = activeCount > 0 && activeCount < groupKeys.length;

                return (
                  <td
                    key={role.id}
                    onClick={() => onToggleGroup(role, groupName)}
                    className="p-3 text-center border-r border-gray-100 dark:border-slate-800/80 align-middle cursor-pointer hover:bg-blue-50/40 dark:hover:bg-slate-800/40"
                  >
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleGroup(role, groupName);
                        }}
                        className={`w-5 h-5 rounded flex items-center justify-center transition-all cursor-pointer ${
                          isAll
                            ? "bg-[#253C7D] text-white shadow-2xs"
                            : isSome
                            ? "bg-[#253C7D]/85 text-white"
                            : "bg-white dark:bg-slate-800 border-2 border-gray-300 dark:border-slate-600 hover:border-[#253C7D]"
                        }`}
                        title={`Toggle all ${groupName} permissions for ${role.name}`}
                      >
                        {isAll ? (
                          <i className="ri-check-line text-xs font-bold" />
                        ) : isSome ? (
                          <i className="ri-subtract-line text-xs font-bold" />
                        ) : null}
                      </button>
                      <span className="text-[10px] text-gray-400 font-semibold min-w-7 text-left">
                        {activeCount}/{groupKeys.length}
                      </span>
                    </div>
                  </td>
                );
              })}
            </tr>

            {/* Permission Sub-Rows */}
            {!isGroupCollapsed &&
              modulesInGroup.map((mod) => (
                <tr
                  key={mod.key}
                  className="hover:bg-blue-50/30 dark:hover:bg-slate-800/30 transition-colors"
                >
                  {/* Sticky Left Column: Permission Name + Info Icon */}
                  <td className="p-3 sticky left-0 z-10 bg-white dark:bg-slate-900 border-r border-gray-200/80 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2 pl-4">
                      <div className="flex items-center gap-2 min-w-0">
                        <i className={`${mod.icon} text-gray-400 dark:text-slate-500 text-xs`} />
                        <span className="font-medium text-gray-800 dark:text-slate-200 truncate">
                          {mod.label}
                        </span>
                      </div>

                      {/* Info tooltip */}
                      <div className="relative group shrink-0">
                        <i className="ri-information-line text-gray-300 hover:text-gray-600 dark:text-slate-600 dark:hover:text-slate-300 text-xs cursor-help" />
                        {mod.description && (
                          <div className="absolute left-6 top-1/2 -translate-y-1/2 z-40 hidden group-hover:block w-56 p-2 bg-gray-900 text-white dark:bg-slate-800 text-[11px] rounded-lg shadow-xl pointer-events-none">
                            {mod.description}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Checkbox for each default category column */}
                  {displayedColumns.map(({ role }) => {
                    const current = getRoleModules(role);
                    const isChecked = current.includes("*") || current.includes(mod.key);

                    return (
                      <td
                        key={role.id}
                        onClick={() => onTogglePermission(role, mod.key)}
                        className="p-3 text-center border-r border-gray-100 dark:border-slate-800/60 align-middle cursor-pointer hover:bg-blue-50/50 dark:hover:bg-slate-800/50"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTogglePermission(role, mod.key);
                          }}
                          className={`w-4.5 h-4.5 rounded flex items-center justify-center mx-auto transition-all cursor-pointer ${
                            isChecked
                              ? "bg-[#253C7D] text-white shadow-2xs border border-[#253C7D]"
                              : "bg-white dark:bg-slate-800 border-2 border-gray-300 dark:border-slate-600 hover:border-[#253C7D]"
                          }`}
                          title={`${isChecked ? "Revoke" : "Grant"} ${mod.label} for ${role.name}`}
                        >
                          {isChecked && <i className="ri-check-line text-[11px] font-bold" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
          </Fragment>
        );
      })}
    </tbody>
  );
});
