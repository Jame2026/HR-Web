import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Copy, Pencil, Trash2, type LucideIcon } from "lucide-react";
import type { AppRole } from "../../types";
import { getRoleScopeLabel } from "../../constants";

export interface RoleRowActions {
  onEdit: (role: AppRole) => void;
  onClone?: (role: AppRole) => void;
  onDelete: (role: AppRole) => void;
}

interface RoleRowProps {
  role: AppRole;
  /** Parent group name for a sub role, or null for a main role. */
  parent: string | null;
  userCount: number;
  actions: RoleRowActions | null;
}

function IconButton({ label, icon: Icon, danger, onClick }: Readonly<{ label: string; icon: LucideIcon; danger?: boolean; onClick: () => void }>) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex size-9 cursor-pointer items-center justify-center rounded-[8px] text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${danger ? "hover:text-red-600" : "hover:text-primary"}`}
    >
      <Icon className="size-4" strokeWidth={1.5} aria-hidden />
    </button>
  );
}

export function RoleRow({ role, parent, userCount, actions }: Readonly<RoleRowProps>) {
  const $ui = useAppUiText();

  return (
    <li className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800">
      <div className={`min-w-0 flex-1 basis-48 ${parent ? "pl-6" : ""}`}>
        <p className="text-sm text-foreground">{role.name}</p>
        <p className="text-xs text-muted-foreground">
          {parent ? $ui("Sub role of {{value0}}", { value0: parent }) : $ui("Main role")}
        </p>
      </div>
      <span className="text-xs text-muted-foreground sm:w-40">{getRoleScopeLabel(role)}</span>
      <span className="text-xs text-muted-foreground sm:w-20">{$ui("{{value0}} users", { value0: userCount })}</span>
      {actions && (
        <div className="flex w-28 justify-end gap-1">
          <IconButton label={$ui("Edit role {{value0}}", { value0: role.name })} icon={Pencil} onClick={() => actions.onEdit(role)} />
          {actions.onClone && (
            <IconButton label={$ui("Duplicate role")} icon={Copy} onClick={() => actions.onClone?.(role)} />
          )}
          {/* Main roles cannot be deleted from here; only sub roles. */}
          {parent && <IconButton label={$ui("Delete role")} icon={Trash2} danger onClick={() => actions.onDelete(role)} />}
        </div>
      )}
    </li>
  );
}
