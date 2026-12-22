import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Button } from "@/shared/components/ui/button";

interface ComplaintFormActionsProps {
  saving: boolean;
  onDiscard: () => void;
  onSaveAndClose?: () => void;
}

export const ComplaintFormActions = memo(function ComplaintFormActions({
  saving,
  onDiscard,
}: ComplaintFormActionsProps) {
  const $ui = useAppUiText();

  return (
    <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2">
      <Button
        type="submit"
        size="sm"
        disabled={saving}
        className="px-4 text-xs font-semibold shadow-sm"
      >
        {saving ? (
          <>
            <i className="ri-loader-4-line animate-spin text-sm" />
            <span>{$ui("Saving...")}</span>
          </>
        ) : (
          <>
            <i className="ri-save-line text-sm" />
            <span>{$ui("Save")}</span>
          </>
        )}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onDiscard}
        disabled={saving}
        className="px-4 text-xs font-semibold shadow-sm bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
      >
        <i className="ri-close-line text-sm" />
        <span>{$ui("Discard")}</span>
      </Button>
    </div>
  );
});
