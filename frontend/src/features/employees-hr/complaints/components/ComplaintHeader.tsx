import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Button } from "@/shared/components/ui/button";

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

      {canManage && (
        <Button
          type="button"
          size="lg"
          onClick={onNew}
          className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm"
        >
          {$ui("Complaints/Suggestions")}
        </Button>
      )}
    </div>
  );
});
