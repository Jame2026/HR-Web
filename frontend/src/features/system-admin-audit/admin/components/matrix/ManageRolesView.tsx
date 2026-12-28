import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Plus } from "lucide-react";
import { confirmAction } from "@/shared/components/ui/confirmation";
import type { AppRole, UserAssignment } from "../../types";
import { isDefaultCanonicalRole } from "../../constants";
import { buildCategoryGroups } from "./matrixColumns";
import { RoleRow, type RoleRowActions } from "./RoleRow";
import type { CategoryGroup } from "./types";

interface ManageRolesViewProps {
  roles: AppRole[];
  users: UserAssignment[];
  canManageRoles: boolean;
  onAddSubRole: (categoryKey: string) => void;
  onEditRole: (role: AppRole) => void;
  onCloneRole?: (role: AppRole) => void;
  onDeleteRole: (id: number) => void;
}

interface RoleGroupCardProps {
  group: CategoryGroup;
  users: UserAssignment[];
  actions: RoleRowActions | null;
  onAddSubRole: (categoryKey: string) => void;
}

function RoleGroupCard({ group, users, actions, onAddSubRole }: Readonly<RoleGroupCardProps>) {
  const $ui = useAppUiText();
  const { meta, defaultRole, categoryRoles } = group;
  // Main role first, then its sub roles.
  const ordered = [...categoryRoles].sort(
    (a, b) => Number(b.id === defaultRole?.id) - Number(a.id === defaultRole?.id),
  );
  const rows = ordered.map((role) => (
    <RoleRow
      key={role.id}
      role={role}
      parent={isDefaultCanonicalRole(role) ? null : meta.name}
      userCount={users.filter((user) => user.role_id === role.id).length}
      actions={actions}
    />
  ));

  return (
    <section className="overflow-hidden rounded-[12px] border border-border bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-slate-50 px-4 py-2 dark:bg-slate-900">
        <h3 className="!text-sm !font-medium text-foreground">{$ui(meta.name)}</h3>
        {actions && (
          <button
            type="button"
            onClick={() => onAddSubRole(meta.key)}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[8px] px-3 text-sm font-medium text-primary hover:bg-primary/5"
          >
            <Plus className="size-4" strokeWidth={1.5} aria-hidden />
            {$ui("Add sub role")}
          </button>
        )}
      </div>
      {rows.length === 0 && <p className="px-4 py-4 text-[13px] text-muted-foreground">{$ui("No roles in this group yet.")}</p>}
      <ul className="divide-y divide-border">{rows}</ul>
    </section>
  );
}

export function ManageRolesView({
  roles,
  users,
  canManageRoles,
  onAddSubRole,
  onEditRole,
  onCloneRole,
  onDeleteRole,
}: Readonly<ManageRolesViewProps>) {
  const $ui = useAppUiText();

  const confirmDelete = async (role: AppRole) => {
    const assigned = users.filter((user) => user.role_id === role.id).length;
    const confirmed = await confirmAction({
      title: $ui("Delete role"),
      message: $ui("Delete the role {{value0}}? Users assigned to it: {{value1}}.", { value0: role.name, value1: assigned }),
      confirmLabel: $ui("Delete"),
    });
    if (confirmed) onDeleteRole(role.id);
  };

  const actions: RoleRowActions | null = canManageRoles
    ? { onEdit: onEditRole, onClone: onCloneRole, onDelete: (role) => void confirmDelete(role) }
    : null;

  return (
    <div className="space-y-4">
      {buildCategoryGroups(roles, users).map((group) => (
        <RoleGroupCard key={group.meta.key} group={group} users={users} actions={actions} onAddSubRole={onAddSubRole} />
      ))}
    </div>
  );
}
