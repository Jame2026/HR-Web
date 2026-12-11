import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Fragment, memo } from "react";
import type { AppRole } from "../../types";
import { MODULE_GROUPS, getModulePermissionActions, type ModuleConfig } from "../../modulesConfig";
import type { MatrixColumn, ReasonPolicy } from "./types";
import { actionGrantKey } from "./permissionGrants";
import { ReasonPolicyCard } from "./ReasonPolicyCard";

/* ---------------------------------- Card --------------------------------- */

interface ModuleCardProps {
  mod: ModuleConfig;
  displayedColumns: MatrixColumn[];
  getCheckedGrants: (role: AppRole) => Set<string>;
  onTogglePermission: (role: AppRole, moduleKey: string, action: string) => void;
}

const ModuleCard = memo(function ModuleCard({
  mod,
  displayedColumns,
  getCheckedGrants,
  onTogglePermission,
}: ModuleCardProps) {
  const $ui = useAppUiText();
  const actions = getModulePermissionActions(mod);

  return (
    <section className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg overflow-hidden shadow-2xs">
      <div className="overflow-x-auto custom-scrollbar">
        <table className="w-full border-collapse text-xs min-w-[720px] table-fixed">
          <thead>
            <tr className="bg-gray-50 dark:bg-slate-800/60 border-b border-gray-200 dark:border-slate-700">
              {/* Module name cell */}
              <th className="w-64 min-w-[240px] p-3.5 text-left sticky left-0 z-10 bg-gray-50 dark:bg-slate-800 border-r border-gray-200 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <i className={`${mod.icon} text-gray-500 dark:text-slate-400`} />
                  <span className="font-bold text-foreground truncate">{$ui(mod.label)}</span>
                </div>
              </th>

              {/* Action permission columns */}
              {actions.map((action) => (
                <th
                  key={action}
                  className="p-3.5 text-center font-medium text-gray-700 dark:text-slate-300"
                >
                  {$ui(action)}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
            {displayedColumns.map(({ role }) => {
              const checked = getCheckedGrants(role);

              return (
                <tr key={role.id} className="hover:bg-gray-50/70 dark:hover:bg-slate-800/40 transition-colors">
                  {/* Role name row label */}
                  <td className="p-3.5 sticky left-0 z-10 bg-white dark:bg-slate-900 border-r border-gray-100 dark:border-slate-800">
                    <span className="flex items-center gap-1.5 font-medium text-gray-600 dark:text-slate-300">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: role.color || "#253C7D" }}
                      />
                      {role.name}
                    </span>
                  </td>

                  {/* One checkbox per (role, action): each cell owns one grant. */}
                  {actions.map((action) => {
                    const permissionKey = actionGrantKey(mod.key, action);
                    const isChecked = checked.has(permissionKey);
                    return (
                      <td key={permissionKey} className="p-3.5 text-center align-middle">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isChecked}
                          aria-label={$ui("{{value0}} {{value1}} for {{value2}}", {
                            value0: isChecked ? "Revoke" : "Grant",
                            value1: `${mod.label} - ${action}`,
                            value2: role.name,
                          })}
                          onClick={() => onTogglePermission(role, mod.key, action)}
                          className={`mx-auto flex w-5 h-5 rounded border-2 items-center justify-center transition-all cursor-pointer ${
                            isChecked
                              ? "bg-emerald-500 border-emerald-500 text-white shadow-2xs"
                              : "bg-white dark:bg-slate-900 border-gray-300 dark:border-slate-600 hover:border-emerald-400"
                          }`}
                          title={$ui("{{value0}} {{value1}} for {{value2}}", {
                            value0: isChecked ? "Revoke" : "Grant",
                            value1: `${mod.label} - ${action}`,
                            value2: role.name,
                          })}
                        >
                          {isChecked && <i className="ri-check-line text-[11px] font-bold text-white" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
});

/* ------------------------------- Card groups ------------------------------ */

interface ModulePermissionCardsProps {
  displayedColumns: MatrixColumn[];
  filteredModulesByGroup: Record<string, ModuleConfig[]>;
  collapsedGroups: Record<string, boolean>;
  getCheckedGrants: (role: AppRole) => Set<string>;
  getReasonPolicy: (role: AppRole) => ReasonPolicy;
  onToggleGroupCollapse: (groupName: string) => void;
  onTogglePermission: (role: AppRole, moduleKey: string, action: string) => void;
  onToggleReason: (role: AppRole, key: keyof ReasonPolicy) => void;
}

export const ModulePermissionCards = memo(function ModulePermissionCards({
  displayedColumns,
  filteredModulesByGroup,
  collapsedGroups,
  getCheckedGrants,
  getReasonPolicy,
  onToggleGroupCollapse,
  onTogglePermission,
  onToggleReason,
}: ModulePermissionCardsProps) {
  const $ui = useAppUiText();

  return (
    <div className="w-full overflow-x-auto custom-scrollbar">
      <div className="min-w-[760px] p-4 sm:p-5 space-y-6">
        {/* Attendance reason flags: their own columns, so they get their own card. */}
        <ReasonPolicyCard
          displayedColumns={displayedColumns}
          getReasonPolicy={getReasonPolicy}
          onToggleReason={onToggleReason}
        />

        {/* One card per module, grouped into collapsible sections */}
        {MODULE_GROUPS.map((groupName) => {
          const modulesInGroup = filteredModulesByGroup[groupName] || [];
          if (modulesInGroup.length === 0) return null;

          const isGroupCollapsed = Boolean(collapsedGroups[groupName]);

          return (
            <Fragment key={groupName}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleGroupCollapse(groupName)}
                  className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground dark:hover:text-white transition-colors cursor-pointer"
                >
                  <i
                    className={`text-xs transition-transform ${
                      isGroupCollapsed ? "ri-arrow-right-s-line" : "ri-arrow-down-s-line"
                    }`}
                  />
                  <span className="text-[11px] uppercase tracking-wider font-bold">{groupName}</span>
                  <span className="text-[10px] font-semibold text-muted-foreground">
                    {modulesInGroup.length}
                  </span>
                </button>
                <div className="flex-1 h-px bg-gray-100 dark:bg-slate-800" />
              </div>

              {!isGroupCollapsed && (
                <div className="grid grid-cols-1 gap-4">
                  {modulesInGroup.map((mod) => (
                    <ModuleCard
                      key={mod.key}
                      mod={mod}
                      displayedColumns={displayedColumns}
                      getCheckedGrants={getCheckedGrants}
                      onTogglePermission={onTogglePermission}
                    />
                  ))}
                </div>
              )}
            </Fragment>
          );
        })}

        {MODULE_GROUPS.every((g) => (filteredModulesByGroup[g] || []).length === 0) && (
          <p className="text-sm text-muted-foreground py-10 text-center">
            {$ui("No permissions match your search.")}
          </p>
        )}
      </div>
    </div>
  );
});
