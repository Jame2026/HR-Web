import { memo } from "react";
import type { RolePermissionMatrixProps } from "./matrix/types";
import { useRolePermissionMatrix } from "./matrix/useRolePermissionMatrix";
import { MatrixTopHeader } from "./matrix/MatrixTopHeader";
import { MatrixToolbar } from "./matrix/MatrixToolbar";
import { MatrixTableHeader } from "./matrix/MatrixTableHeader";
import { MatrixTableBody } from "./matrix/MatrixTableBody";
import { MatrixFooter } from "./matrix/MatrixFooter";

export type { RolePermissionMatrixProps } from "./matrix/types";

export const RolePermissionMatrix = memo(function RolePermissionMatrix({
  roles = [],
  users = [],
  canManageRoles = true,
  onOpenNewRole,
  onOpenEditRole,
  onCloneRole,
  onDeleteRole,
  onNavigateToUsers,
  showToast,
}: RolePermissionMatrixProps) {
  const {
    searchPermission,
    setSearchPermission,
    selectedCategoryKey,
    setSelectedCategoryKey,
    collapsedGroups,
    activeMenuKey,
    setActiveMenuKey,
    isSaving,
    totalSystemModules,
    getRoleModules,
    categoryGroups,
    displayedColumns,
    filteredModulesByGroup,
    toggleGroupCollapse,
    expandAllGroups,
    collapseAllGroups,
    handleTogglePermission,
    handleToggleGroup,
    dirtyCount,
    handleSaveChanges,
    handleDiscardChanges,
  } = useRolePermissionMatrix({ roles, users, canManageRoles, showToast });

  return (
    <div className="bg-white dark:bg-slate-900 border border-gray-200/90 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
      {/* Top Header */}
      <MatrixTopHeader
        totalSystemModules={totalSystemModules}
        dirtyCount={dirtyCount}
        isSaving={isSaving}
        canManageRoles={canManageRoles}
        selectedCategoryKey={selectedCategoryKey}
        onNavigateToUsers={onNavigateToUsers}
        onOpenNewRole={onOpenNewRole}
        onDiscardChanges={handleDiscardChanges}
        onSaveChanges={handleSaveChanges}
      />

      {/* Category Filter Toolbar */}
      <MatrixToolbar
        selectedCategoryKey={selectedCategoryKey}
        setSelectedCategoryKey={setSelectedCategoryKey}
        categoryGroups={categoryGroups}
        onExpandAll={expandAllGroups}
        onCollapseAll={collapseAllGroups}
      />

      {/* Permission Matrix Table */}
      <div className="w-full overflow-x-auto custom-scrollbar max-h-[calc(100vh-280px)]">
        <table className="w-full border-collapse text-left text-xs min-w-[800px]">
          <MatrixTableHeader
            searchPermission={searchPermission}
            setSearchPermission={setSearchPermission}
            totalSystemModules={totalSystemModules}
            displayedColumns={displayedColumns}
            activeMenuKey={activeMenuKey}
            setActiveMenuKey={setActiveMenuKey}
            canManageRoles={canManageRoles}
            getRoleModules={getRoleModules}
            onOpenEditRole={onOpenEditRole}
            onOpenNewRole={onOpenNewRole}
            onCloneRole={onCloneRole}
            onDeleteRole={onDeleteRole}
            onNavigateToUsers={onNavigateToUsers}
          />

          <MatrixTableBody
            displayedColumns={displayedColumns}
            filteredModulesByGroup={filteredModulesByGroup}
            collapsedGroups={collapsedGroups}
            getRoleModules={getRoleModules}
            onToggleGroupCollapse={toggleGroupCollapse}
            onToggleGroup={handleToggleGroup}
            onTogglePermission={handleTogglePermission}
          />
        </table>
      </div>

      {/* Footer Info */}
      <MatrixFooter totalSystemModules={totalSystemModules} totalRoles={roles.length} />
    </div>
  );
});
