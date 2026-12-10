import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";

interface LeaveFormMobileActionsProps {
  submitting?: boolean;
  onBack: () => void;
}

/** Fixed mobile action bar sitting just above the bottom navigation. */
export function LeaveFormMobileActions({
  submitting = false,
  onBack,
}: LeaveFormMobileActionsProps) {
  const $ui = useAppUiText();

  return (
    <div className="fixed bottom-[calc(var(--mobile-bottom-nav-height)+env(safe-area-inset-bottom,0px))] left-0 right-0 z-40 flex w-full items-center gap-3 border-t border-border bg-white/90 px-4 py-2 backdrop-blur md:hidden dark:bg-slate-900/90">
      <Button type="button" variant="ghost" onClick={onBack} className="h-[46px] flex-1 text-muted-foreground">
        <span>{$ui("Cancel")}</span>
      </Button>
      <Button type="submit" disabled={submitting} className="h-[46px] flex-1">
        <i className="ri-save-line text-base" />
        <span className="truncate">
          {submitting ? $ui("Saving...") : $ui("Save Leave")}
        </span>
      </Button>
    </div>
  );
}
