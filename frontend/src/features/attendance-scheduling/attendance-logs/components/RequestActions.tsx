import type { ReactNode } from "react";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { StatusStyleMenuItem } from "./StatusStyleProvider";

interface RequestActionsProps {
  children?: ReactNode;
  settings?: ReactNode;
  label?: string;
  showAddIcon?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function RequestActions({
  children,
  settings,
  label,
  showAddIcon = true,
  defaultOpen,
  onOpenChange,
}: Readonly<RequestActionsProps>) {
  const ui = useUiText();
  const buttonLabel = label ?? ui("New request");
  return (
    <div className="flex shrink-0 items-center gap-3">
      {children && (
        <DropdownMenu modal={false} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              className={`group h-11 gap-1.5 rounded-lg whitespace-nowrap sm:h-10 sm:w-auto sm:px-4 ${showAddIcon ? "w-11 px-0" : "w-auto px-3"}`}
              aria-label={buttonLabel}
            >
              {showAddIcon && <AppIcon className="ri-add-line size-4" />}
              <span className={showAddIcon ? "hidden sm:inline" : "text-xs sm:text-sm"}>{buttonLabel}</span>
              <AppIcon className="hidden ri-arrow-down-s-line size-4 opacity-90 transition-transform duration-150 group-data-[state=open]:rotate-180 sm:block" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-2rem)] rounded-lg">
            {children}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="icon" aria-label={ui("Record Settings")} className="h-11 w-11 rounded-lg">
            <AppIcon className="ri-more-line" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 rounded-lg">
          {settings}
          <StatusStyleMenuItem />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
