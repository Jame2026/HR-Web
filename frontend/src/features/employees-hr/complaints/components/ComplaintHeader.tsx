import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent } from "@/shared/components/ui/dropdown-menu";
import { StatusStyleMenuItem } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";

interface ComplaintHeaderProps {
  onNew: () => void;
  canManage?: boolean;
}

export const ComplaintHeader = memo(function ComplaintHeader({
  onNew,
  canManage = true,
}: ComplaintHeaderProps) {
  const $ui = useAppUiText();

  return (
    <div className="flex items-center justify-between pt-1 pb-3">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {$ui("Complaints/Suggestions")}
      </h1>

      <div className="flex shrink-0 items-center gap-2">
        {canManage && (
          <Button type="button" onClick={onNew}>
            <AppIcon className="ri-add-line size-4" />
            {$ui("Complaints/Suggestions")}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label={$ui("More Complaint actions")}>
              <AppIcon className="ri-more-line" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-lg">
            <StatusStyleMenuItem />
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
});
