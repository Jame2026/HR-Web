/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AlertCard, alertStackClasses, alertVariantStyles, type AlertVariant } from "./alerts";

/** Alias kept for call sites; the semantics live in the global alert system. */
export type ToastStatus = AlertVariant;

export type ToastPosition = "top" | "bottom";

export interface ToastAction {
  id?: string;
  label: string;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost";
}

export interface ExpandableToastProps {
  id?: string;
  status?: ToastStatus;
  title?: string;
  body?: ReactNode;
  actions?: ToastAction[];
  duration?: number;
  autoDismiss?: boolean;
  defaultExpanded?: boolean;
  position?: ToastPosition;
  className?: string;
  onClose?: () => void;
  onAction?: (action: ToastAction) => void;
  onStop?: () => void;
}

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes > 0) {
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  }
  return `${seconds}s`;
}

export function ExpandableToast({
  id,
  status = "info",
  title = "Title",
  body = "Details go here.",
  actions = [],
  duration = 5000,
  autoDismiss = true,
  defaultExpanded = false,
  className,
  onClose,
  onAction,
  onStop,
}: ExpandableToastProps) {
  const cfg = alertVariantStyles[status];
  const canAutoDismiss = autoDismiss && duration > 0;

  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [stopped, setStopped] = useState(!canAutoDismiss);
  const [showFooter, setShowFooter] = useState(false);
  const [closing, setClosing] = useState(false);
  const [remaining, setRemaining] = useState(duration);

  const deadlineRef = useRef<number>(Date.now() + duration);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!canAutoDismiss) return;
    const timer = window.setTimeout(() => setShowFooter(true), 80);
    return () => window.clearTimeout(timer);
  }, [canAutoDismiss]);

  useEffect(() => {
    if (!canAutoDismiss || stopped || closing) return;
    const id = window.setInterval(() => {
      const r = Math.max(0, deadlineRef.current - Date.now());
      setRemaining(r);
      if (r <= 0) {
        window.clearInterval(id);
        handleDismiss();
      }
    }, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAutoDismiss, stopped, closing]);

  const handleDismiss = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => {
      onClose?.();
    }, 260);
  };

  const handleStop = () => {
    setStopped(true);
    setShowFooter(false);
    onStop?.();
  };

  const handleToggle = () => {
    setExpanded((prev) => !prev);
  };

  const elapsed = Math.max(0, duration - remaining);
  const progress = canAutoDismiss && duration > 0 ? Math.min(100, (elapsed / duration) * 100) : 0;
  return (
    <div
      data-toast-id={id}
      className={cn(
        "w-full transition-all ease-out",
        visible && !closing ? "opacity-100 scale-100" : "opacity-0 scale-95",
        className,
      )}
      style={{ transitionDuration: "260ms" }}
    >
      <AlertCard
        variant={status}
        motion="none"
        title={<span className="block truncate">{title}</span>}
        onClose={handleDismiss}
        headerActions={
          <button
            type="button"
            onClick={handleToggle}
            aria-label="Toggle details"
            aria-expanded={expanded}
            className="flex size-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <i
              aria-hidden="true"
              className={cn(
                "ri-arrow-down-s-line text-lg transition-transform duration-200",
                expanded && "rotate-180",
              )}
            />
          </button>
        }
        footer={
          <div
            className={cn(
              "grid transition-[grid-template-rows] duration-300 ease-out",
              showFooter ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
            )}
          >
            <div className="overflow-hidden">
              <div
                className={cn(
                  "relative flex items-center justify-between gap-2 px-4 py-2.5 text-xs",
                  cfg.tint,
                )}
              >
                <span className="text-slate-500 dark:text-slate-400">{formatTime(remaining)} left</span>
                <button
                  type="button"
                  onClick={handleStop}
                  className="text-slate-500 underline-offset-2 hover:underline dark:text-slate-400"
                >
                  Stop
                </button>
                <span
                  className={cn(
                    "absolute bottom-0 left-0 h-0.5 transition-[width] duration-100 ease-linear",
                    cfg.bar,
                  )}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          </div>
        }
      >
        <div
          className={cn(
            "grid transition-[grid-template-rows] duration-300 ease-out",
            expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <div className="overflow-hidden">
            <p className="pt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">{body}</p>
            {actions.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {actions.map((action, index) => (
                  <button
                    key={action.id ?? index}
                    type="button"
                    onClick={() => {
                      action.onClick?.();
                      onAction?.(action);
                    }}
                    className={cn(
                      "inline-flex min-h-9 items-center rounded-lg px-3.5 text-[13px] font-semibold transition-colors active:scale-[0.98]",
                      action.variant === "primary"
                        ? cn("text-white shadow-sm", cfg.button)
                        : action.variant === "ghost"
                          ? "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
                    )}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </AlertCard>
    </div>
  );
}
// ---------------------------------------------------------------------------
// Global store + container
// ---------------------------------------------------------------------------

interface StoredToast {
  id: string;
  props: Omit<ExpandableToastProps, "id" | "onClose">;
}

let storedToasts: StoredToast[] = [];
let toastListeners: ((toasts: StoredToast[]) => void)[] = [];

function emitStored() {
  toastListeners.forEach((fn) => fn([...storedToasts]));
}

export function showExpandableToast(
  options: Omit<ExpandableToastProps, "id" | "onClose"> = {},
): string {
  const id = `et-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  storedToasts = [...storedToasts, { id, props: options }];
  emitStored();
  return id;
}

export function dismissExpandableToast(id: string) {
  storedToasts = storedToasts.filter((t) => t.id !== id);
  emitStored();
}


export function useExpandableToasts() {
  const [state, setState] = useState<StoredToast[]>([]);
  useEffect(() => {
    const listener = (t: StoredToast[]) => setState(t);
    toastListeners.push(listener);
    return () => {
      toastListeners = toastListeners.filter((l) => l !== listener);
    };
  }, []);
  return state;
}

export interface ExpandableToastContainerProps {
  position?: ToastPosition;
}

export function ExpandableToastContainer({ position = "top" }: ExpandableToastContainerProps) {
  const toasts = useExpandableToasts();
  if (toasts.length === 0) return null;
  return (
    <div className={alertStackClasses(position)}>
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <ExpandableToast {...t.props} id={t.id} onClose={() => dismissExpandableToast(t.id)} />
        </div>
      ))}
    </div>
  );
}

// Convenience aliases
export const expandableToast = showExpandableToast;
export default ExpandableToast;
