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
  return (
    <thead className="bg-white dark:bg-slate-900 sticky top-0 z-20 shadow-2xs border-b border-gray-200 dark:border-slate-800">
      <tr>
        {/* Sticky First Column: Permission Search Input + Total Modules Count */}
        <th className="p-3.5 w-80 min-w-[280px] bg-white dark:bg-slate-900 sticky left-0 z-30 border-r border-gray-200/80 dark:border-slate-800">
          <div className="space-y-1.5">
            <div className="relative">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
              <input
                type="text"
                value={searchPermission}
                onChange={(e) => setSearchPermission(e.target.value)}
                placeholder="Start type permission name..."
                className="w-full pl-8 pr-7 py-1.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-900 dark:text-slate-100 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-[#253C7D]/40 font-normal"
              />
              {searchPermission && (
                <button
                  type="button"
                  onClick={() => setSearchPermission("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs cursor-pointer"
                >
                  <i className="ri-close-circle-fill" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between text-[10px] text-gray-400 font-semibold px-0.5">
              <span>PERMISSIONS &amp; MODULES</span>
              <span>{totalSystemModules} TOTAL</span>
            </div>
          </div>
        </th>

        {/* Default Category Role Columns */}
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
              className="p-3 text-center w-52 min-w-[185px] border-r border-gray-100 dark:border-slate-800/80 align-top relative hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex flex-col items-center justify-between min-h-[70px]">
                {/* Sub-label & 3-dots Action Menu */}
                <div className="w-full flex items-center justify-between text-[10px] text-gray-400 uppercase tracking-wider font-bold mb-1">
                  <span className="flex items-center gap-1 truncate">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: meta.color || role.color || "#253C7D" }}
                    />
                    {isCategoryDefaultView ? "CATEGORY" : "ROLE"}
                  </span>

                  {/* 3-dots Menu Button */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setActiveMenuKey(isMenuOpen ? null : role.id)}
                      className="w-5 h-5 rounded hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-400 hover:text-gray-700 dark:hover:text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                      title="Category actions"
                    >
                      <i className="ri-more-2-fill text-xs" />
                    </button>

                    {/* Dropdown Menu */}
                    {isMenuOpen && (
                      <div className="absolute right-0 top-6 z-50 w-52 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl shadow-lg p-1.5 text-left text-xs font-medium space-y-1">
                        {canManageRoles && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuKey(null);
                              onOpenEditRole(role);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer"
                          >
                            <i className="ri-edit-line text-xs text-[#253C7D] dark:text-sky-400" />
                            <span>Edit Default Permissions</span>
                          </button>
                        )}

                        {canManageRoles && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuKey(null);
                              onOpenNewRole(meta.key);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer"
                          >
                            <i className="ri-add-line text-xs text-emerald-600" />
                            <span>Add Position in {meta.name}</span>
                          </button>
                        )}

                        {onCloneRole && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuKey(null);
                              onCloneRole(role);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer"
                          >
                            <i className="ri-file-copy-line text-xs text-amber-500" />
                            <span>Clone Role</span>
                          </button>
                        )}

                        {/* List of positions created under this category */}
                        {customPositions.length > 0 && (
                          <div className="pt-1.5 mt-1 border-t border-gray-100 dark:border-slate-700">
                            <span className="text-[10px] uppercase font-bold text-gray-400 px-2 block mb-1">
                              Custom Positions ({customPositions.length}):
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
                                  className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700/50 text-[11px]"
                                >
                                  <div className="flex flex-col min-w-0 pr-1">
                                    <span className="truncate max-w-[130px] font-semibold text-gray-800 dark:text-slate-200">
                                      {pos.name}
                                    </span>
                                    <span className="text-[9px] text-gray-400 dark:text-slate-400 truncate max-w-[130px]">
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
                                      className="p-1 text-gray-400 hover:text-[#253C7D] dark:hover:text-sky-400 cursor-pointer"
                                      title="Edit"
                                    >
                                      <i className="ri-edit-line text-[11px]" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveMenuKey(null);
                                        if (confirm(`Delete "${pos.name}"?`)) onDeleteRole(pos.id);
                                      }}
                                      className="p-1 text-gray-400 hover:text-red-600 cursor-pointer"
                                      title="Delete"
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
                            className="w-full px-2.5 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer border-t border-gray-100 dark:border-slate-700 pt-1.5"
                          >
                            <i className="ri-user-line text-xs text-sky-500" />
                            <span>View Users ({categoryUsers.length})</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Category / Role Name */}
                <span className="font-bold text-gray-900 dark:text-slate-100 text-xs truncate max-w-[160px] block">
                  {isCategoryDefaultView ? meta.name : role.name}
                </span>

                {/* Count of Roles in Category & Count of Checked Modules */}
                <div className="flex flex-col items-center gap-1 mt-1 w-full">
                  <div className="flex items-center gap-1 text-[10px] text-gray-500 dark:text-slate-400 font-semibold">
                    <span>{totalPositions} Role{totalPositions !== 1 ? "s" : ""}</span>
                    {customPositions.length > 0 && (
                      <span className="text-[9px] px-1 rounded bg-blue-50 text-[#253C7D] dark:bg-sky-950/60 dark:text-sky-300 font-bold border border-blue-200/50">
                        +{customPositions.length} custom
                      </span>
                    )}
                  </div>

                  {/* Checked Modules Count Pill */}
                  <div
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shadow-2xs ${
                      checkedCount === totalSystemModules
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/50"
                        : checkedCount > 0
                        ? "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/50"
                        : "bg-gray-100 text-gray-500 border-gray-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                    }`}
                    title={`${checkedCount} of ${totalSystemModules} system modules enabled for ${role.name}`}
                  >
                    <i className="ri-checkbox-circle-fill text-[11px]" />
                    <span>
                      {checkedCount} / {totalSystemModules} Modules
                    </span>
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
