import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface ViewMissionHeaderProps {
  onBack: () => void;
  /** Already-translated heading; defaults to "View Mission Detail". */
  title?: string;
  /** Extra actions rendered before the Back button. */
  actions?: React.ReactNode;
}

// Header and Back button match View Employee Change Status Detail.
export const ViewMissionHeader: React.FC<ViewMissionHeaderProps> = ({ onBack, title, actions }) => {
  const $ui = useAppUiText();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border mb-6">
      <h1 className="text-xl font-normal text-foreground tracking-tight sm:text-2xl">{title ?? $ui("View Mission Detail")}</h1>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <Button type="button" variant="outline" onClick={onBack}>
          <AppIcon className="ri-arrow-left-line size-4" />
          <span>{$ui("Back")}</span>
        </Button>
      </div>
    </div>
  );
};
