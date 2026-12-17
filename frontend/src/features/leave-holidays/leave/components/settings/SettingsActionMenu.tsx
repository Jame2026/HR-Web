import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type SettingsActionTone = "blue" | "indigo" | "amber" | "emerald" | "rose";

export interface SettingsActionItem {
  key: string;
  label: string;
  icon: string;
  tone?: SettingsActionTone;
  destructive?: boolean;
  onSelect: () => void;
}

interface SettingsActionMenuProps {
  menuId: string;
  triggerTitle: string;
  actionLabel: string;
  header: React.ReactNode;
  items: SettingsActionItem[];
  dividerBeforeKey?: string;
  width?: number;
  menuHeight?: number;
  triggerVariant?: "pill" | "icon";
  triggerIcon?: string;
  triggerAriaLabel?: string;
}

const TONE_CLASSES: Record<SettingsActionTone, string> = {
  blue: "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400",
  indigo: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400",
  amber: "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400",
  emerald: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400",
  rose: "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400",
};

export const SettingsActionMenu: React.FC<SettingsActionMenuProps> = ({
  menuId,
  triggerTitle,
  actionLabel,
  header,
  items,
  dividerBeforeKey,
  width = 280,
  menuHeight = 240,
  triggerVariant = "pill",
  triggerIcon = "ri-more-2-fill",
  triggerAriaLabel,
}) => {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);
  const isOpen = coords !== null;

  useEffect(() => {
    if (!coords) return;

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const menu = document.getElementById(menuId);
      if (menu?.contains(target) || triggerRef.current?.contains(target)) return;
      setCoords(null);
    };
    const handleScroll = () => setCoords(null);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCoords(null);
    };

    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [coords, menuId]);

  const handleToggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (coords) {
      setCoords(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < menuHeight;
    const left = Math.max(12, Math.min(window.innerWidth - width - 16, rect.right - width));
    setCoords({
      top: openUpward ? rect.top - 8 : rect.bottom + 8,
      left,
      openUpward,
    });
  };

  const handleSelect = (item: SettingsActionItem) => {
    setCoords(null);
    item.onSelect();
  };

  const pillTriggerClass = `settings-action-btn px-2.5 py-1.5 text-xs font-bold rounded-xl border transition-all shadow-2xs inline-flex items-center gap-1 cursor-pointer ${
    isOpen
      ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-foreground"
      : "bg-white border-border text-foreground hover:border-primary hover:text-primary"
  }`;
  const iconTriggerClass = `inline-flex size-8 items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
    isOpen ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground"
  }`;

  const menu = coords
    ? createPortal(
        <div
          id={menuId}
          style={{
            position: "fixed",
            top: coords.openUpward ? "auto" : `${coords.top}px`,
            bottom: coords.openUpward ? `${window.innerHeight - coords.top}px` : "auto",
            left: `${coords.left}px`,
            width: `${width}px`,
          }}
          className="z-[9999] bg-white border border-border rounded-2xl shadow-2xl p-1.5 animate-in fade-in zoom-in-95 duration-150 text-left select-none ring-1 ring-black/10 dark:ring-white/10"
        >
          <div className="px-3 py-2 border-b border-border flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">{header}</div>
            <span className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider shrink-0">
              {actionLabel}
            </span>
          </div>

          <div className="p-1 space-y-0.5">
            {items.map((item) => (
              <React.Fragment key={item.key}>
                {dividerBeforeKey === item.key && <div className="my-1 border-t border-border" />}
                <button
                  type="button"
                  onClick={() => handleSelect(item)}
                  className={`w-full px-2.5 py-2 text-left rounded-xl flex items-center gap-2.5 cursor-pointer font-medium text-xs group transition-colors ${
                    item.destructive
                      ? "text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      : "text-foreground hover:bg-accent"
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform ${
                      TONE_CLASSES[item.tone ?? "blue"]
                    }`}
                  >
                    <i className={`${item.icon} text-sm`} />
                  </div>
                  <span
                    className={`whitespace-nowrap ${
                      item.destructive
                        ? "font-semibold text-rose-600 dark:text-rose-400"
                        : "font-medium text-foreground"
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        title={triggerTitle}
        aria-label={triggerAriaLabel ?? triggerTitle}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={handleToggle}
        className={triggerVariant === "icon" ? iconTriggerClass : pillTriggerClass}
      >
        {triggerVariant === "icon" ? (
          <i className={`${triggerIcon} text-base`} />
        ) : (
          <>
            <i
              className={`ri-equalizer-line text-sm ${
                isOpen ? "text-white dark:text-foreground" : "text-primary dark:text-blue-400"
              }`}
            />
            <i
              className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </>
        )}
      </button>
      {menu}
    </>
  );
};
