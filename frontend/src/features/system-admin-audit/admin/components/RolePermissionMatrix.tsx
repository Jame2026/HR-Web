import { memo } from "react";
import type { RolePermissionMatrixProps } from "./matrix/types";
import { useRolePermissionMatrix } from "./matrix/useRolePermissionMatrix";
import { MatrixTopHeader } from "./matrix/MatrixTopHeader";
import { MatrixToolbar } from "./matrix/MatrixToolbar";
import { ModulePermissionCards } from "./matrix/ModulePermissionCards";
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
  onRefresh,
}: RolePermissionMatrixProps) {
  const {
    searchPermission,
    setSearchPermission,
    selectedCategoryKey,
    setSelectedCategoryKey,
    collapsedGroups,
    isSaving,
    totalSystemModules,
    visibleModuleCount,
    checkedGrantsFor,
    reasonPolicyFor,
    handleToggleReason,
    categoryGroups,
    displayedColumns,
    filteredModulesByGroup,
    toggleGroupCollapse,
    expandAllGroups,
    collapseAllGroups,
    handleTogglePermission,
    dirtyCount,
    handleSaveChanges,
    handleDiscardChanges,
  } = useRolePermissionMatrix({ roles, users, canManageRoles, showToast, onRefresh });

  return (
    <div className="bg-white border border-border rounded-2xl shadow-xs overflow-hidden">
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
        searchPermission={searchPermission}
        setSearchPermission={setSearchPermission}
        totalSystemModules={totalSystemModules}
        visibleModuleCount={visibleModuleCount}
      />

      {/* Module permission cards: one card per module, roles as rows */}
      <ModulePermissionCards
        displayedColumns={displayedColumns}
        filteredModulesByGroup={filteredModulesByGroup}
        collapsedGroups={collapsedGroups}
        getCheckedGrants={checkedGrantsFor}
        getReasonPolicy={reasonPolicyFor}
        onToggleGroupCollapse={toggleGroupCollapse}
        onTogglePermission={handleTogglePermission}
        onToggleReason={handleToggleReason}
      />

      {/* Footer Info */}
      <MatrixFooter totalSystemModules={totalSystemModules} totalRoles={roles.length} />
    </div>
  );
});
