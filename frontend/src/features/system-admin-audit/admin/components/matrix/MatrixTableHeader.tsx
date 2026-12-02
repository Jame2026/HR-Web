import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { memo } from "react";
import type { AppRole } from "../../types";
import { ALL_MODULES } from "../../modulesConfig";
import type { MatrixColumn } from "./types";

interface MatrixTableHeaderProps {
  searchPermission: string;
  setSearchPermission: (val: string) => void;
  totalSystemModules: number;
  displayedColumns: MatrixColumn[];
  activeMenuKey: string | number | null;
  setActiveMenuKey: (key: string | number | null) => void;
  canManageRoles: boolean;
  getRoleModules: (role: AppRole) => string[];
  onOpenEditRole: (role: AppRole) => void;
  onOpenNewRole: (categoryKey?: string) => void;
  onCloneRole?: (role: AppRole) => void;
  onDeleteRole: (id: number) => void;
  onNavigateToUsers?: (roleName?: string) => void;
}

export const MatrixTableHeader = memo(function MatrixTableHeader({
  searchPermission,
  setSearchPermission,
  totalSystemModules,
  displayedColumns,
  activeMenuKey,
  setActiveMenuKey,
  canManageRoles,
  getRoleModules,
  onOpenEditRole,
  onOpenNewRole,
  onCloneRole,
  onDeleteRole,
  onNavigateToUsers,
}: MatrixTableHeaderProps) {
  const $ui = useAppUiText();
  return (
    <thead className="bg-white sticky top-0 z-20 shadow-2xs border-b border-border">
      <tr>
        <th className="p-3.5 w-80 min-w-[280px] bg-white sticky left-0 z-30 border-r border-border">
          <div className="space-y-1.5">
            <div className="relative">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
              <input
                type="text"
                value={searchPermission}
                onChange={(e) => setSearchPermission(e.target.value)}
                placeholder={$ui("Start type permission name...")}
                className="w-full pl-8 pr-7 py-1.5 bg-muted border border-border rounded-xl text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 font-normal"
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
            <div className="flex items-center justify-between text-[10px] text-muted-foreground font-semibold px-0.5">
              <span>{$ui("PERMISSIONS & MODULES")}</span>
              <span>{totalSystemModules}{" "}{$ui("TOTAL")}</span>
            </div>
          </div>
        </th>

        {displayedColumns.map((col) => {
          const { role, meta, customPositions, categoryUsers, totalPositions, isCategoryDefaultView } = col;
          const isMenuOpen = activeMenuKey === role.id;

          const currentModules = getRoleModules(role);
          const isWildcard = currentModules.includes("*");
          const checkedCount = isWildcard
            ? totalSystemModules
            : ALL_MODULES.filter((m) => currentModules.includes(m.key)).length;

          return (
            <th
              key={role.id}
              className="p-3 text-center w-52 min-w-[185px] border-r border-border align-top relative hover:bg-accent transition-colors"
            >
              <div className="flex flex-col items-center justify-between min-h-[70px]">
                <div className="w-full flex items-center justify-between text-[10px] text-muted-foreground uppercase tracking-wider font-bold mb-1">
                  <span className="flex items-center gap-1 truncate">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: meta.color || role.color || "#253C7D" }}
                    />
                    {isCategoryDefaultView ? $ui("CATEGORY") : $ui("ROLE")}
                  </span>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveMenuKey(isMenuOpen ? null : role.id)}
                      className="w-5 h-5 rounded hover:bg-accent text-muted-foreground hover:text-foreground dark:hover:text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                      title={$ui("Category actions")}
                    >
                      <i className="ri-more-2-fill text-xs" />
                    </button>

                    {isMenuOpen && (
                      <div className="absolute right-0 top-6 z-50 w-52 bg-white border border-border rounded-xl shadow-lg p-1.5 text-left text-xs font-medium space-y-1">
                        {canManageRoles && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuKey(null);
                              onOpenEditRole(role);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-accent text-foreground flex items-center gap-2 cursor-pointer"
                          >
                            <i className="ri-edit-line text-xs text-primary dark:text-sky-400" />
                            <span>{$ui("Edit Default Permissions")}</span>
                          </button>
                        )}

                        {canManageRoles && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuKey(null);
                              onOpenNewRole(meta.key);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-accent text-foreground flex items-center gap-2 cursor-pointer"
                          >
                            <i className="ri-add-line text-xs text-emerald-600" />
                            <span>{$ui("Add Position in")}{" "}{meta.name}</span>
                          </button>
                        )}

                        {onCloneRole && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuKey(null);
                              onCloneRole(role);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-accent text-foreground flex items-center gap-2 cursor-pointer"
                          >
                            <i className="ri-file-copy-line text-xs text-amber-500" />
                            <span>{$ui("Clone Role")}</span>
                          </button>
                        )}

                        {customPositions.length > 0 && (
                          <div className="pt-1.5 mt-1 border-t border-border">
                            <span className="text-[10px] uppercase font-bold text-muted-foreground px-2 block mb-1">{$ui("Custom Positions (")}{customPositions.length}):
                            </span>
                            {customPositions.map((pos) => {
                              const bIds = pos.branch_ids || (pos.branch_id ? [pos.branch_id] : []);
                              const scopeText = pos.site_name
                                ? `Site: ${pos.site_name}`
                                : pos.branch_name
                                ? pos.branch_name
                                : bIds.length === 0
                                ? "Global (All BUs)"
                                : `${bIds.length} BUs`;

                              return (
                                <div
                                  key={pos.id}
                                  className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-accent text-[11px]"
                                >
                                  <div className="flex flex-col min-w-0 pr-1">
                                    <span className="truncate max-w-[130px] font-semibold text-foreground">
                                      {pos.name}
                                    </span>
                                    <span className="text-[9px] text-muted-foreground truncate max-w-[130px]">
                                      {scopeText}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveMenuKey(null);
                                        onOpenEditRole(pos);
                                      }}
                                      className="p-1 text-muted-foreground hover:text-primary dark:hover:text-sky-400 cursor-pointer"
                                      title={$ui("Edit")}
                                    >
                                      <i className="ri-edit-line text-[11px]" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        setActiveMenuKey(null);
                                        if (await confirmAction(appUiText("Delete \"{{value0}}\"?", { value0: (pos.name) }))) onDeleteRole(pos.id);
                                      }}
                                      className="p-1 text-muted-foreground hover:text-red-600 cursor-pointer"
                                      title={$ui("Delete")}
                                    >
                                      <i className="ri-delete-bin-line text-[11px]" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {onNavigateToUsers && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuKey(null);
                              onNavigateToUsers(role.name);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-accent text-foreground flex items-center gap-2 cursor-pointer border-t border-border pt-1.5"
                          >
                            <i className="ri-user-line text-xs text-sky-500" />
                            <span>{$ui("View Users (")}{categoryUsers.length})</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <span className="font-bold text-foreground text-xs truncate max-w-[160px] block">
                  {isCategoryDefaultView ? meta.name : role.name}
                </span>

                <div className="flex flex-col items-center gap-1 mt-1 w-full">
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-semibold">
                    <span>{totalPositions}{" "}{$ui("Role")}{totalPositions !== 1 ? "s" : ""}</span>
                    {customPositions.length > 0 && (
                      <span className="text-[9px] px-1 rounded bg-blue-50 text-primary dark:bg-sky-950/60 dark:text-sky-300 font-bold border border-blue-200/50">
                        +{customPositions.length}{$ui("custom")}</span>
                    )}
                  </div>

                  <div
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shadow-2xs ${
                      checkedCount === totalSystemModules
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/50"
                        : checkedCount > 0
                        ? "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/50"
                        : "bg-muted text-muted-foreground border-border dark:bg-slate-800 dark:text-muted-foreground dark:border-slate-700"
                    }`}
                    title={$ui("{{value0}} of {{value1}} system modules enabled for {{value2}}", { value0: (checkedCount), value1: (totalSystemModules), value2: (role.name) })}
                  >
                    <i className="ri-checkbox-circle-fill text-[11px]" />
                    <span>
                      {checkedCount} / {totalSystemModules}{$ui("Modules")}</span>
                  </div>
                </div>
              </div>
            </th>
          );
        })}
      </tr>
    </thead>
  );
});
