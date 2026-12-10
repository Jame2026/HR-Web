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
    <div
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-white/95 px-4 pt-2 dark:bg-slate-900/95"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        WebkitBackdropFilter: "blur(12px)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div
        className="flex w-full items-center gap-3"
        style={{
          marginBottom: "calc(var(--bottom-nav-height) + var(--bottom-nav-offset, 0px))",
        }}
      >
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
