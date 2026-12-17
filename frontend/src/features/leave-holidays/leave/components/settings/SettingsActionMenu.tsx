import React from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type SettingsActionTone = "blue" | "indigo" | "amber" | "emerald" | "rose";

export interface SettingsActionItem {
  key: string;
  label: string;
  icon: string;
  tone?: SettingsActionTone;
  destructive?: boolean;
  onSelect: () => void;
}

interface SettingsActionMenuProps {
  menuId: string;
  triggerTitle: string;
  actionLabel: string;
  header?: React.ReactNode;
  items: SettingsActionItem[];
  dividerBeforeKey?: string;
  width?: number;
  menuHeight?: number;
  triggerVariant?: "pill" | "icon";
  triggerIcon?: string;
  triggerAriaLabel?: string;
}

const itemClass = "cursor-pointer gap-2.5 text-sm";

export const SettingsActionMenu: React.FC<SettingsActionMenuProps> = ({
  menuId,
  triggerTitle,
  items,
  triggerVariant = "pill",
  triggerIcon = "ri-more-2-fill",
  triggerAriaLabel,
}) => {
  const iconTriggerClass =
    "inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          id={`${menuId}-trigger`}
          type="button"
          title={triggerTitle}
          aria-label={triggerAriaLabel ?? triggerTitle}
          className={cn(triggerVariant === "icon" ? iconTriggerClass : cn(iconTriggerClass, "max-md:size-11"))}
        >
          {triggerVariant === "icon" ? (
            <i className={`${triggerIcon} text-base`} aria-hidden="true" />
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="12" cy="5" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="12" cy="19" r="2" />
            </svg>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        id={menuId}
        align="end"
        className="z-[60] min-w-56 rounded-lg bg-card shadow-lg"
      >
        {items.map((item) => (
          <DropdownMenuItem
            key={item.key}
            onSelect={item.onSelect}
            className={cn(itemClass, item.destructive && "text-rose-600 dark:text-rose-400")}
          >
            <i className={`${item.icon} text-base`} aria-hidden="true" />
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
