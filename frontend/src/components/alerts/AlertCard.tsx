import { memo, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type AlertVariant = "info" | "success" | "warning" | "error" | "notification";

export interface AlertAction {
  id?: string;
  label: ReactNode;
  onClick?: () => void;
  tone?: "primary" | "muted";
  disabled?: boolean;
}

export interface AlertCardProps {
  variant?: AlertVariant;
  title?: ReactNode;
  message?: ReactNode;
  actions?: AlertAction[];
  onClose?: () => void;
  closeLabel?: string;
  children?: ReactNode;
  className?: string;
}

export const AlertCard = memo(function AlertCard({
  variant = "info",
  title,
  message,
  actions = [],
  onClose,
  closeLabel = "Close",
  children,
  className,
}: AlertCardProps) {
  const isError = variant === "error";
  const headingColor = isError ? "text-destructive dark:text-red-400" : "text-foreground";

  return (
    <div
      data-motion="toast"
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={cn(
        "pointer-events-auto flex w-full items-start gap-2 rounded-lg border border-border bg-card py-3 pl-4 text-card-foreground shadow-md",
        onClose ? "pr-2" : "pr-4",
        className,
      )}
    >
      <div className={cn("min-w-0 flex-1 break-words text-[13px] leading-5", onClose && !title && "py-1")}>
        {title ? <p className={cn("font-semibold", headingColor)}>{title}</p> : null}
        {message ? <p className={title ? "text-muted-foreground" : cn("font-medium", headingColor)}>{message}</p> : null}
        {children}
        {actions.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs">
            {actions.map((action, index) => (
              <button
                key={action.id ?? index}
                type="button"
                onClick={action.onClick}
                disabled={action.disabled}
                className={cn(
                  "cursor-pointer font-semibold hover:underline disabled:cursor-default disabled:opacity-60",
                  action.tone === "muted" ? "text-muted-foreground" : "text-primary",
                )}
              >
                {action.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <i aria-hidden="true" className="ri-close-line text-base" />
        </button>
      ) : null}
    </div>
  );
});

export default AlertCard;
