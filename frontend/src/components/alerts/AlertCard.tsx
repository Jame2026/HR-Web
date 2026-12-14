import { memo, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { alertVariantStyles, type AlertVariant } from "./alertVariants";

/**
 * Global alert surface. Every alert in the app (toasts, geofence prompts,
 * expandable toasts) renders through this component so the semantic colours,
 * radius, spacing and mobile behaviour stay in one place.
 *
 * Layout is single-column on every breakpoint: icon on the left, title/body/
 * actions stacked in the content column. That keeps long titles readable at
 * 320px instead of squeezing them next to an inline button.
 */

export interface AlertAction {
  id?: string;
  label: ReactNode;
  onClick?: () => void;
  /** Remix icon class rendered before the label. */
  icon?: string;
  /** solid = filled semantic colour (default), soft = neutral secondary. */
  tone?: "solid" | "soft";
  className?: string;
}

export interface AlertCardProps {
  variant?: AlertVariant;
  title?: ReactNode;
  message?: ReactNode;
  /** Remix icon class overriding the variant default. */
  icon?: string;
  /** Tailwind colour class for the overridden icon's circle. */
  iconBgClassName?: string;
  actions?: AlertAction[];
  onClose?: () => void;
  closeLabel?: string;
  /** Extra content rendered under the message, above the actions. */
  children?: ReactNode;
  /** Controls rendered left of the close button (e.g. an expand toggle). */
  headerActions?: ReactNode;
  /** Entrance-animation hint consumed by SystemMotion. */
  motion?: "toast" | "popover" | "none";
  /** Rendered flush at the bottom of the card, outside the padded row. */
  footer?: ReactNode;
  className?: string;
}

export const AlertCard = memo(function AlertCard({
  variant = "info",
  title,
  message,
  icon,
  iconBgClassName,
  actions = [],
  onClose,
  closeLabel = "Close",
  children,
  footer,
  headerActions,
  motion = "toast",
  className,
}: AlertCardProps) {
  const style = alertVariantStyles[variant];

  return (
    <div
      data-motion={motion}
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
      className={cn(
        "w-full overflow-hidden rounded-xl border bg-white shadow-lg shadow-slate-900/10",
        "dark:bg-slate-900 dark:shadow-black/40",
        style.border,
        className,
      )}
    >
      <div className="flex items-start gap-3 p-3.5 sm:gap-3.5 sm:p-4">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full sm:size-10",
            iconBgClassName ?? style.iconBg,
          )}
        >
          <i aria-hidden="true" className={cn(icon ?? style.icon, "text-lg text-white sm:text-xl")} />
        </span>

        <div className="min-w-0 flex-1">
          {title ? (
            <p className="break-words text-sm font-bold leading-snug text-slate-900 sm:text-[15px] dark:text-white">
              {title}
            </p>
          ) : null}
          {message ? (
            <p
              className={cn(
                "break-words text-[13px] leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300",
                title && "mt-1",
              )}
            >
              {message}
            </p>
          ) : null}
          {children}
          {actions.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {actions.map((action, index) => (
                <button
                  key={action.id ?? index}
                  type="button"
                  onClick={action.onClick}
                  className={cn(
                    "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-[13px] font-semibold",
                    "transition-colors active:scale-[0.98] sm:text-sm",
                    action.tone === "soft"
                      ? "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      : cn("text-white shadow-sm", style.button),
                    action.className,
                  )}
                >
                  {action.icon ? <i aria-hidden="true" className={cn(action.icon, "text-sm")} /> : null}
                  <span>{action.label}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {headerActions || onClose ? (
          <div className="flex shrink-0 items-center gap-0.5 -mr-1">
            {headerActions}
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                title={closeLabel}
                className={cn(
                  "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400",
                  "transition-colors hover:bg-slate-100 hover:text-slate-600",
                  "dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white",
                )}
              >
                <i aria-hidden="true" className="ri-close-line text-lg" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {footer}
    </div>
  );
});

export default AlertCard;
