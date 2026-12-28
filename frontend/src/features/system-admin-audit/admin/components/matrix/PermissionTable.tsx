import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Check, Pencil } from "lucide-react";
import type { AppRole } from "../../types";
import type { PermissionModule } from "./moduleCatalog";

export interface PermissionCell {
  checked: boolean;
  modified: boolean;
}

interface PermissionTableProps {
  module: PermissionModule;
  roles: AppRole[];
  /** Parent category name for a sub role, or null for a main role. */
  parentOf: (role: AppRole) => string | null;
  disabled: boolean;
  getCell: (role: AppRole, column: number) => PermissionCell;
  onToggle: (role: AppRole, column: number) => void;
  /** Opens the role editor; omitted when roles cannot be managed. */
  onEditRole?: (role: AppRole) => void;
}

/** Pastel avatar colours, repeated down the rows. */
const AVATAR_TONES = [
  "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  "bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-200",
];

function initials(name: string) {
  const words = name.split(/\s+/).filter((word) => word && word.toLowerCase() !== "and");
  const letters = words.length > 1 ? `${words[0][0]}${words[1][0]}` : (words[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

// "!" sizes: the global th/td rules use !important. These match the User Management table.
const HEAD = "sticky top-0 h-12 border-b border-border bg-slate-50 px-4 !text-xs !font-semibold text-foreground dark:bg-slate-900";
const CELL = "h-14 border-b border-border px-4 group-last:border-b-0 group-hover:bg-slate-100 dark:group-hover:bg-slate-800";

export function PermissionTable({ module, roles, parentOf, disabled, getCell, onToggle, onEditRole }: Readonly<PermissionTableProps>) {
  const $ui = useAppUiText();

  return (
    <div className="min-h-0 overflow-auto rounded-[10px] border border-border">
      <table className="w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th scope="col" className={`${HEAD} left-0 z-30 min-w-[180px] text-left sm:min-w-[260px]`}>{$ui("Role")}</th>
            {module.columns.map((column) => (
              <th key={column} scope="col" className={`${HEAD} z-20 min-w-[140px] text-center`}>{$ui(column)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {roles.map((role, rowIndex) => {
            const parent = parentOf(role);
            return (
            <tr key={role.id} className="group">
              <th scope="row" className={`${CELL} sticky left-0 z-10 bg-background text-left !text-sm !font-normal`}>
                <span className={`flex items-center gap-3 ${parent ? "pl-6" : ""}`}>
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-medium ${AVATAR_TONES[rowIndex % AVATAR_TONES.length]}`} aria-hidden>
                    {initials(role.name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm text-foreground">{role.name}</span>
                    {parent && (
                      <span className="block text-xs text-muted-foreground">{$ui("Sub role of {{value0}}", { value0: parent })}</span>
                    )}
                  </span>
                  {onEditRole && (
                    <button
                      type="button"
                      onClick={() => onEditRole(role)}
                      aria-label={$ui("Edit role {{value0}}", { value0: role.name })}
                      title={$ui("Edit role {{value0}}", { value0: role.name })}
                      className="ml-auto flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-muted-foreground hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <Pencil className="size-4" strokeWidth={1.5} aria-hidden />
                    </button>
                  )}
                </span>
              </th>
              {module.columns.map((column, columnIndex) => {
                const { checked, modified } = getCell(role, columnIndex);
                const label = `${$ui(module.label)}, ${$ui(column)}, ${role.name}`;
                return (
                  <td key={column} className={`${CELL} text-center`}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={label}
                      title={modified ? $ui("Unsaved change") : label}
                      disabled={disabled}
                      onClick={() => onToggle(role, columnIndex)}
                      className={`mx-auto flex size-[18px] cursor-pointer items-center justify-center rounded-[4px] border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                        checked ? "border-primary bg-primary text-primary-foreground" : "border-slate-300 bg-background dark:border-slate-600"
                      } ${modified ? "ring-2 ring-amber-400 ring-offset-2" : ""}`}
                    >
                      {checked && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />}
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
  );
}
