import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Link } from "react-router-dom";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface ModuleComingSoonProps {
  icon: string;
  titleKey: string;
  descriptionKey?: string;
  /** Omit to render the notice without a navigation button. */
  backTo?: string;
  backLabelKey?: string;
  /** Renders inside an existing card (self-service tab) instead of a full page. */
  embedded?: boolean;
}

/**
 * Placeholder for modules that are intentionally unpublished.
 * Direct links render this notice instead of the unfinished feature.
 */
export function ModuleComingSoon({
  icon,
  titleKey,
  descriptionKey,
  backTo,
  backLabelKey = "Back to Self-Service",
  embedded = false,
}: ModuleComingSoonProps) {
  const $ui = useAppUiText();
  const Heading = embedded ? "h2" : "h1";

  const content = (
    <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary dark:bg-sky-400/15 dark:text-sky-300">
        <AppIcon className={`${icon} size-8`} />
      </div>
      <span className="mt-5 inline-flex items-center rounded-full border border-amber-200/80 bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
        {$ui("Coming Soon")}
      </span>
      <Heading className="mt-3 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {$ui(titleKey)}
      </Heading>
      {descriptionKey && <p className="mt-2 text-sm leading-6 text-muted-foreground">{$ui(descriptionKey)}</p>}
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        {$ui("This module is being prepared. It will be available in a future update.")}
      </p>
      {backTo && (
        <Link
          to={backTo}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <AppIcon className="ri-arrow-left-s-line size-4" />
          {$ui(backLabelKey)}
        </Link>
      )}
    </div>
  );

  if (embedded) return <div className="py-6">{content}</div>;

  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-background p-3 sm:p-4 lg:p-5">
      <div className="w-full rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-10">{content}</div>
    </div>
  );
}
