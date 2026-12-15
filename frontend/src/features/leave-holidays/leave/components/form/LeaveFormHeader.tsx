import { useUiText as useAppUiText } from "@/hooks/useUiText";

interface LeaveFormHeaderProps {
  onBack: () => void;
  isSuperAdmin: boolean;
  formMode?: "self" | "for_employee" | "direct_create";
  titleId?: string;
  title?: string;
  mobileTitle?: string;
  /** Use the same header treatment as View Leave Detail on mobile. */
  detailHeader?: boolean;
  headerRight?: React.ReactNode;
}

export function LeaveFormHeader({ onBack, formMode = "self", titleId, title: titleProp, mobileTitle, detailHeader = false, headerRight }: LeaveFormHeaderProps) {
  const $ui = useAppUiText();
  const title = titleProp ?? (
    formMode === "direct_create"
      ? "Create Leave"
      : formMode === "for_employee"
      ? "Create Leave Request for Member"
      : "Create Leave Request"
  );

  return (
    <div className={`create-leave-header sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b border-border bg-white dark:bg-slate-950 px-4 py-2.5 sm:gap-4 sm:px-6 sm:py-2.5 md:px-8`}>
      <button
        type="button"
        onClick={onBack}
        className="create-leave-header-back inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded border border-input bg-muted px-2 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 sm:px-3"
        aria-label={$ui("Back")}
      >
        {detailHeader ? (
          <>
            <i className="ri-arrow-left-line text-sm md:hidden" />
            <i className="ri-arrow-left-s-line hidden text-sm md:inline" />
          </>
        ) : (
          <i className="ri-arrow-left-s-line text-sm" />
        )}
        <span className={detailHeader ? "inline" : "hidden sm:inline"}>{$ui("Back")}</span>
      </button>

      <h1 id={titleId} className="create-leave-header-title min-w-0 truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
        {mobileTitle ? (
          <>
            <span className="md:hidden">{$ui(mobileTitle)}</span>
            <span className="hidden md:inline">{$ui(title)}</span>
          </>
        ) : (
          $ui(title)
        )}
      </h1>

      {headerRight && (
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {headerRight}
        </div>
      )}
    </div>
  );
}