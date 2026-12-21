import type { ReactNode } from "react";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { StatusStyleMenuItem } from "./StatusStyleProvider";

interface RequestActionsProps {
  children?: ReactNode;
  settings?: ReactNode;
}

export function RequestActions({ children, settings }: Readonly<RequestActionsProps>) {
  const ui = useUiText();
  return (
    <div className="flex shrink-0 items-center gap-3">
      {children && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" className="h-11 w-11 gap-1.5 rounded-lg px-0 sm:h-10 sm:w-auto sm:px-4" aria-label={ui("New request")}>
              <AppIcon className="ri-add-line size-4" />
              <span className="hidden sm:inline">{ui("New request")}</span>
              <AppIcon className="hidden ri-arrow-down-s-line size-4 opacity-90 sm:block" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-2rem)] rounded-lg">
            {children}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <DropdownMenu>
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
