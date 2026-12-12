import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Button } from "@/shared/components/ui/button";

interface LeaveFormMobileActionsProps {
  submitting?: boolean;
  onBack: () => void;
}

/**
 * Mobile action bar pinned to the bottom of the form panel. The panel already
 * stops above the bottom dock and above the on-screen keyboard, so the bar needs
 * no clearance of its own: it is absolute, not fixed, and rides the panel.
 */
export function LeaveFormMobileActions({
  submitting = false,
  onBack,
}: LeaveFormMobileActionsProps) {
  const $ui = useAppUiText();

  return (
    <div
      className="absolute bottom-0 left-0 right-0 z-40 md:hidden bg-white/95 px-4 pb-3 pt-2 dark:bg-slate-900/95"
      style={{
        WebkitBackdropFilter: "blur(12px)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div className="flex w-full items-center gap-3">
        <Button
          type="button"
          onClick={onBack}
          className="h-[46px] flex-1 bg-sky-100 text-sky-700 hover:bg-sky-200 dark:bg-sky-900/40 dark:text-sky-200"
        >
          <span>{$ui("Cancel")}</span>
        </Button>
        <Button type="submit" disabled={submitting} className="h-[46px] flex-1">
          <i className="ri-save-line text-base" />
          <span className="truncate">
            {submitting ? $ui("Saving...") : $ui("Save Leave")}
          </span>
        </Button>
      </div>
    </div>
  );
}
