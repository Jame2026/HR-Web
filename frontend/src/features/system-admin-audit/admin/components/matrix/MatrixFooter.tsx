import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface MatrixFooterProps {
  totalSystemModules: number;
  totalRoles: number;
}

export const MatrixFooter = memo(function MatrixFooter({
  totalSystemModules,
  totalRoles,
}: MatrixFooterProps) {
  const $ui = useAppUiText();
  return (
    <div className="p-3 border-t border-border flex flex-wrap items-center justify-between text-xs text-muted-foreground bg-muted">
      <div className="flex items-center gap-2">
        <i className="ri-checkbox-circle-line text-primary dark:text-sky-400" />
        <span>{$ui("Total:")}<b>{totalSystemModules}{" "}{$ui("System Modules")}</b>{$ui("· Check or uncheck permissions individually or in groups")}</span>
      </div>
      <div className="flex items-center gap-3 font-semibold text-foreground">
        <span>{$ui("5 Canonical Categories ·")}{" "}{totalRoles}{" "}{$ui("Total Positions")}</span>
      </div>
    </div>
  );
});
