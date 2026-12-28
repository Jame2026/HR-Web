import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, LoaderCircle, Plus, Save } from "lucide-react";
import type { AppRole } from "../types";
import { ROLE_CATEGORIES, isDefaultCanonicalRole } from "../constants";
import type { RolePermissionMatrixProps } from "./matrix/types";
import { useRolePermissionMatrix } from "./matrix/useRolePermissionMatrix";
import { savedReasonsFor } from "./matrix/useReasonPolicyDraft";
import { actionGrantKey } from "./matrix/permissionGrants";
import { PERMISSION_MODULES, REASON_COLUMNS, REASON_ENTRY_KEY, filterModules, type PermissionModule } from "./matrix/moduleCatalog";
import { PermissionSidebar } from "./matrix/PermissionSidebar";
import { PermissionTable } from "./matrix/PermissionTable";
import { ManageRolesView } from "./matrix/ManageRolesView";
import { useUnsavedChangesGuard } from "./matrix/useUnsavedChangesGuard";

export type { RolePermissionMatrixProps } from "./matrix/types";

const BUTTON =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[8px] border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50";
const NEUTRAL = `${BUTTON} border-border bg-background text-foreground hover:bg-accent`;

export const RolePermissionMatrix = memo(function RolePermissionMatrix({
  roles = [],
  users = [],
  canManageRoles = true,
  onOpenNewRole,
  onOpenEditRole,
  onCloneRole,
  onDeleteRole,
  showToast,
  onRefresh,
}: RolePermissionMatrixProps) {
  const $ui = useAppUiText();
  const {
    selectedCategoryKey: roleCategory,
    setSelectedCategoryKey: setRoleCategory,
    isSaving,
    checkedGrantsFor,
    savedGrantsFor,
    reasonPolicyFor,
    handleToggleReason,
    displayedColumns,
    handleTogglePermission,
    dirtyCount,
    handleSaveChanges,
    handleDiscardChanges,
  } = useRolePermissionMatrix({ roles, users, canManageRoles, showToast, onRefresh });

  const [view, setView] = useState<"permissions" | "manage">("permissions");
  const [search, setSearch] = useState("");
  const [moduleCategory, setModuleCategory] = useState("all");
  const [selectedKey, setSelectedKey] = useState(REASON_ENTRY_KEY);

  const modules = filterModules(PERMISSION_MODULES, search, moduleCategory, $ui);
  const selectedIndex = Math.max(0, modules.findIndex((mod) => mod.key === selectedKey));
  const selected: PermissionModule | undefined = modules[selectedIndex];
  const shownRoles = displayedColumns.map((column) => column.role);
  const SelectedIcon = selected?.icon;
  const parentOf = (role: AppRole) => {
    if (isDefaultCanonicalRole(role)) return null;
    return displayedColumns.find((column) => column.role.id === role.id)?.meta.name ?? null;
  };

  const dirtyKeys = useMemo(() => {
    const keys = new Set<string>();
    if (dirtyCount === 0) return keys;
    for (const role of roles) {
      const saved = savedGrantsFor(role);
      const current = checkedGrantsFor(role);
      for (const mod of PERMISSION_MODULES) {
        if (mod.key === REASON_ENTRY_KEY) continue;
        const changed = mod.columns.some(
          (action) => saved.has(actionGrantKey(mod.key, action)) !== current.has(actionGrantKey(mod.key, action)),
        );
        if (changed) keys.add(mod.key);
      }
      const before = savedReasonsFor(role);
      const after = reasonPolicyFor(role);
      if (before.late !== after.late || before.early !== after.early) keys.add(REASON_ENTRY_KEY);
    }
    return keys;
  }, [dirtyCount, roles, savedGrantsFor, checkedGrantsFor, reasonPolicyFor]);

  useUnsavedChangesGuard(dirtyCount > 0, $ui("You have unsaved permission changes. Leave without saving?"));

  const getCell = (role: AppRole, columnIndex: number) => {
    if (selected?.key === REASON_ENTRY_KEY) {
      const { key } = REASON_COLUMNS[columnIndex];
      const checked = reasonPolicyFor(role)[key];
      return { checked, modified: checked !== savedReasonsFor(role)[key] };
    }
    const grant = actionGrantKey(selected?.key ?? "", selected?.columns[columnIndex] ?? "");
    const checked = checkedGrantsFor(role).has(grant);
    return { checked, modified: checked !== savedGrantsFor(role).has(grant) };
  };

  const toggle = (role: AppRole, columnIndex: number) => {
    if (!selected) return;
    if (selected.key === REASON_ENTRY_KEY) handleToggleReason(role, REASON_COLUMNS[columnIndex].key);
    else handleTogglePermission(role, selected.key, selected.columns[columnIndex]);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-[10px] border border-border bg-muted p-1">
          {([["permissions", "Permissions"], ["manage", "Manage roles"]] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className={`h-9 cursor-pointer rounded-[8px] px-4 text-sm font-medium ${
                view === id ? "bg-background text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {$ui(label)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {dirtyCount > 0 && (
            <button type="button" onClick={handleDiscardChanges} disabled={isSaving} className={NEUTRAL}>
              {$ui("Discard")}
            </button>
          )}
          {canManageRoles && (
            <button
              type="button"
              onClick={() => onOpenNewRole(roleCategory !== "all" ? roleCategory : undefined)}
              className={`${BUTTON} border-primary bg-background text-primary hover:bg-primary/5`}
            >
              <Plus className="size-4" strokeWidth={1.5} aria-hidden />
              {$ui("Add new role")}
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveChanges}
            disabled={dirtyCount === 0 || isSaving}
            aria-busy={isSaving}
            className={`${BUTTON} border-primary bg-primary text-primary-foreground hover:bg-[#1D4ED8]`}
          >
            {isSaving ? (
              <LoaderCircle className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
            ) : (
              <Save className="size-4" strokeWidth={1.5} aria-hidden />
            )}
            {isSaving ? $ui("Saving...") : $ui("Save changes")}
            {!isSaving && dirtyCount > 0 && ` (${dirtyCount})`}
          </button>
        </div>
      </div>

      {view === "manage" && (
        <ManageRolesView
          roles={roles}
          users={users}
          canManageRoles={canManageRoles}
          onAddSubRole={onOpenNewRole}
          onEditRole={onOpenEditRole}
          onCloneRole={onCloneRole}
          onDeleteRole={onDeleteRole}
        />
      )}

      <div hidden={view !== "permissions"}>
      <div className="grid gap-4 md:h-[calc(100dvh-20rem)] md:min-h-[480px] md:grid-cols-[240px_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)]">
        <PermissionSidebar
          totalModules={PERMISSION_MODULES.length}
          modules={modules}
          selectedKey={selected?.key}
          dirtyKeys={dirtyKeys}
          search={search}
          category={moduleCategory}
          onSearch={setSearch}
          onCategory={setModuleCategory}
          onSelect={setSelectedKey}
        />

        <section className="flex min-h-0 min-w-0 flex-col gap-4 rounded-[12px] border border-border bg-background p-4 sm:p-5">
          {selected && SelectedIcon ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <SelectedIcon className="size-5 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                  <h3 className="!text-lg !font-medium text-foreground">{$ui(selected.label)}</h3>
                </div>
                {/* Which roles are listed: all of them, or one category with its sub roles. */}
                <div className="relative">
                  <select
                    value={roleCategory}
                    onChange={(e) => setRoleCategory(e.target.value)}
                    aria-label={$ui("Roles shown")}
                    className="h-9 cursor-pointer appearance-none rounded-[8px] border border-border bg-background pl-3 pr-9 text-[13px] text-foreground focus:border-primary focus:outline-none"
                  >
                    <option value="all">{$ui("All roles")}</option>
                    {ROLE_CATEGORIES.map((category) => (
                      <option key={category.key} value={category.key}>{$ui(category.name)}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} aria-hidden />
                </div>
              </div>

              <PermissionTable module={selected} roles={shownRoles} parentOf={parentOf} disabled={!canManageRoles} getCell={getCell} onToggle={toggle} onEditRole={canManageRoles ? onOpenEditRole : undefined} />
            </>
          ) : (
            <p className="m-auto py-10 text-sm text-muted-foreground">{$ui("No permissions match your search.")}</p>
          )}

          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <span className="text-[13px] text-muted-foreground">
              {shownRoles.length === 1 ? $ui("1 role") : $ui("{{value0}} roles", { value0: shownRoles.length })}
            </span>
            <div className="flex gap-3">
              <button type="button" className={NEUTRAL} disabled={!selected || selectedIndex === 0} onClick={() => setSelectedKey(modules[selectedIndex - 1].key)}>
                <ChevronLeft className="size-4" strokeWidth={1.5} aria-hidden />
                {$ui("Previous module")}
              </button>
              <button type="button" className={NEUTRAL} disabled={!selected || selectedIndex >= modules.length - 1} onClick={() => setSelectedKey(modules[selectedIndex + 1].key)}>
                {$ui("Next module")}
                <ChevronRight className="size-4" strokeWidth={1.5} aria-hidden />
              </button>
            </div>
          </div>
        </section>
      </div>
      </div>
    </div>
  );
});
