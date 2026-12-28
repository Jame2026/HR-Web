import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import type { AppRole } from "../types";
import { formatRoleOptionLabel } from "../constants";

export interface RoleGroup {
  label: string;
  roles: AppRole[];
}

interface RoleSelectProps {
  value: number | null | undefined;
  groups: RoleGroup[];
  noRoleLabel: string;
  ariaLabel: string;
  /** Extra classes for the button. */
  className?: string;
  onChange: (roleId: number | null) => void;
}

// Every option is one line of the same height.
const ITEM = "h-9 whitespace-nowrap rounded-[6px] text-[13px]";

export function RoleSelect({ value, groups, noRoleLabel, ariaLabel, className, onChange }: Readonly<RoleSelectProps>) {
  const selected = groups.flatMap((group) => group.roles).find((role) => role.id === value);
  const selectedLabel = selected ? formatRoleOptionLabel(selected) : noRoleLabel;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`${ariaLabel}: ${selectedLabel}`}
          title={selectedLabel}
          className={cn(
            "group flex h-9 w-full max-w-sm cursor-pointer items-center justify-between gap-2 rounded-[8px] border border-border bg-background px-3 text-left text-[13px] font-medium text-foreground transition-colors hover:border-muted-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:border-primary",
            className,
          )}
        >
          <span className="min-w-0 truncate">{selectedLabel}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="max-h-80 w-max min-w-[var(--radix-dropdown-menu-trigger-width)] max-w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-[8px] p-1">
        <DropdownMenuRadioGroup value={String(value ?? "")} onValueChange={(next) => onChange(next ? Number(next) : null)}>
          <DropdownMenuRadioItem value="" className={`${ITEM} text-muted-foreground`}>
            <span className="min-w-0 truncate">{noRoleLabel}</span>
          </DropdownMenuRadioItem>
          {groups.filter((group) => group.roles.length > 0).map((group) => (
            <div key={group.label}>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {group.label}
              </DropdownMenuLabel>
              {group.roles.map((role) => (
                <DropdownMenuRadioItem key={role.id} value={String(role.id)} className={ITEM} title={formatRoleOptionLabel(role)}>
                  <span className="min-w-0 truncate">{formatRoleOptionLabel(role)}</span>
                </DropdownMenuRadioItem>
              ))}
            </div>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
