import * as React from "react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import {
  FilterFlyoutPanel,
  type FilterOptionItem,
} from "@/shared/components/ui/filter-flyout-panel";
import { useUiText } from "@/hooks/useUiText";
import { cn } from "@/lib/utils";

export type { FilterOptionItem, FilterFlyoutPanelProps } from "@/shared/components/ui/filter-flyout-panel";

export interface FilterCategory {
  id: string;
  label: string;
  count: number;
  active: boolean;
}

export interface FilterFlyoutProps {
  categories: FilterCategory[];
  activeCategory: string;
  onActiveCategoryChange: (id: string) => void;
  items: FilterOptionItem[];
  selectedSet: ReadonlySet<string>;
  onToggleItem: (id: string) => void;
  onToggleAll: () => void;
  onApply: () => void;
  onReset: () => void;
  hasActiveFilter?: boolean;
  onOpenChange?: (open: boolean) => void;
  panelClassName?: string;
}

type SubmenuSide = "right" | "left";

interface Placement {
  left: number;
  top: number;
  side: SubmenuSide;
  placed: boolean;
}

const INITIAL_PLACEMENT: Placement = { left: 0, top: 0, side: "right", placed: false };

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    return window.matchMedia("(max-width: 767px)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const mql = window.matchMedia("(max-width: 767px)");
    const handleChange = (event: MediaQueryListEvent) => setIsMobile(event.matches);
    setIsMobile(mql.matches);
    if (typeof mql.addEventListener === "function") {
      mql.addEventListener("change", handleChange);
      return () => mql.removeEventListener("change", handleChange);
    }
    mql.addListener(handleChange);
    return () => mql.removeListener(handleChange);
  }, []);

  return isMobile;
}

export function FilterFlyout({
  categories,
  activeCategory,
  onActiveCategoryChange,
  items,
  selectedSet,
  onToggleItem,
  onToggleAll,
  onApply,
  onReset,
  hasActiveFilter,
  onOpenChange,
  panelClassName,
}: FilterFlyoutProps): React.JSX.Element {
  const tx = useUiText();
  const isMobile = useIsMobile();

  const [open, setOpen] = useState(false);
  const [submenuOpen, setSubmenuOpen] = useState(false);
  const [mobileDetail, setMobileDetail] = useState<string | null>(null);
  const [placement, setPlacement] = useState<Placement>(INITIAL_PLACEMENT);

  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      setSubmenuOpen(false);
    }, 200);
  }, [clearCloseTimer]);

  const activateCategory = useCallback(
    (id: string) => {
      clearCloseTimer();
      onActiveCategoryChange(id);
      setSubmenuOpen(true);
    },
    [clearCloseTimer, onActiveCategoryChange]
  );

  const handleOpenChange = useCallback(
    (next: boolean) => {
      setOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange]
  );

  const handleApply = useCallback(() => {
    onApply();
    handleOpenChange(false);
  }, [onApply, handleOpenChange]);

  // Reset transient UI whenever the flyout opens/closes or the breakpoint changes.
  useEffect(() => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (!open) {
      setSubmenuOpen(false);
      setMobileDetail(null);
      setPlacement((prev) => (prev.placed ? { ...prev, placed: false } : prev));
      return;
    }
    if (isMobile) {
      setSubmenuOpen(false);
      setMobileDetail(null);
      return;
    }
    // Desktop: auto-open the submenu for the active category (today's always-visible panel).
    setSubmenuOpen(true);
  }, [open, isMobile]);

  // Clear any pending hover timer when the component unmounts.
  useEffect(
    () => () => {
      if (closeTimerRef.current !== null) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    },
    []
  );

  // Position the portaled submenu beside the active row, before paint.
  useLayoutEffect(() => {
    if (!open || isMobile || !submenuOpen) return undefined;

    const place = () => {
      const row = rowRefs.current[activeCategory];
      const panel = panelRef.current;
      if (!row || !panel) return;

      const rowRect = row.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const panelWidth = panelRect.width || 256;
      const panelHeight = panelRect.height || 0;
      const gap = 6;
      const inset = 8;
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      let side: SubmenuSide = "right";
      let left = rowRect.right + gap;
      if (left + panelWidth > viewportWidth - inset) {
        side = "left";
        left = rowRect.left - panelWidth - gap;
      }
      const maxLeft = Math.max(inset, viewportWidth - panelWidth - inset);
      left = Math.min(Math.max(left, inset), maxLeft);
      const maxTop = Math.max(inset, viewportHeight - panelHeight - inset);
      const top = Math.min(Math.max(rowRect.top, inset), maxTop);

      setPlacement((prev) =>
        prev.placed && prev.left === left && prev.top === top && prev.side === side
          ? prev
          : { left, top, side, placed: true }
      );
    };

    place();
    const frame = requestAnimationFrame(place);

    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && panelRef.current) {
      observer = new ResizeObserver(() => place());
      observer.observe(panelRef.current);
    }

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      observer?.disconnect();
    };
  }, [open, isMobile, submenuOpen, activeCategory]);

  const hasFilter = open || Boolean(hasActiveFilter);

  const activeCategoryEntry = categories.find((category) => category.id === activeCategory);
  const mobileDetailEntry = mobileDetail
    ? categories.find((category) => category.id === mobileDetail)
    : undefined;

  const handleCategoryKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, id: string) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        activateCategory(id);
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      const currentIndex = categories.findIndex((category) => category.id === id);
      if (currentIndex === -1) return;
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const nextCategory = categories[(currentIndex + delta + categories.length) % categories.length];
      if (!nextCategory) return;
      const nextRow = rowRefs.current[nextCategory.id];
      if (nextRow) {
        nextRow.focus();
        activateCategory(nextCategory.id);
      }
    },
    [activateCategory, categories]
  );

  const renderCategoryFace = (category: FilterCategory) => (
    <>
      <span className="flex items-center gap-1.5 min-w-0">
        <span className="truncate">{tx(category.label)}</span>
        {category.active && (
          <span className="px-1.5 bg-primary text-primary-foreground text-[10px] font-bold rounded-full leading-none shrink-0">
            {category.count}
          </span>
        )}
      </span>
      <i className="ri-arrow-right-s-line text-xs text-muted-foreground shrink-0" />
    </>
  );

  const mobileView = (
    <div className="w-full rounded-md border border-border bg-card py-1 shadow-xl text-xs">
      {mobileDetailEntry ? (
        <>
          <div className="flex items-center gap-2 border-b border-border px-2 py-2">
            <button
              type="button"
              aria-label={tx("Back")}
              onClick={() => setMobileDetail(null)}
              className="flex items-center justify-center rounded p-1 text-foreground hover:bg-accent transition-colors cursor-pointer"
            >
              <i className="ri-arrow-left-line text-sm" />
            </button>
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="truncate text-xs font-semibold text-foreground">
                {tx(mobileDetailEntry.label)}
              </span>
              {mobileDetailEntry.active && (
                <span className="px-1.5 bg-primary text-primary-foreground text-[10px] font-bold rounded-full leading-none shrink-0">
                  {mobileDetailEntry.count}
                </span>
              )}
            </span>
          </div>
          <FilterFlyoutPanel
            items={items}
            selectedSet={selectedSet}
            onToggleItem={onToggleItem}
            onToggleAll={onToggleAll}
            onApply={handleApply}
            onReset={onReset}
            categoryLabel={tx(mobileDetailEntry.label)}
            className="w-full rounded-none border-0"
          />
        </>
      ) : (
        categories.map((category) => (
          <button
            key={category.id}
            type="button"
            data-filter-category={category.id}
            onClick={() => {
              setMobileDetail(category.id);
              onActiveCategoryChange(category.id);
            }}
            className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer text-foreground hover:bg-accent"
          >
            {renderCategoryFace(category)}
          </button>
        ))
      )}
    </div>
  );

  const desktopView = (
    <div className="w-40 rounded-md border border-border bg-card py-1 shadow-xl text-xs">
      {categories.map((category) => {
        const isOpenRow = submenuOpen && activeCategory === category.id;
        return (
          <button
            key={category.id}
            ref={(node) => {
              rowRefs.current[category.id] = node;
            }}
            type="button"
            data-filter-category={category.id}
            aria-expanded={isOpenRow}
            aria-controls={isOpenRow ? "filter-flyout-submenu" : undefined}
            onPointerEnter={() => activateCategory(category.id)}
            onPointerLeave={scheduleClose}
            onClick={() => activateCategory(category.id)}
            onKeyDown={(event) => handleCategoryKeyDown(event, category.id)}
            className={cn(
              "w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer",
              isOpenRow
                ? "bg-muted text-foreground font-semibold"
                : "text-foreground hover:bg-accent"
            )}
          >
            {renderCategoryFace(category)}
          </button>
        );
      })}
    </div>
  );

  const submenu =
    !isMobile && submenuOpen
      ? createPortal(
          <div
            ref={panelRef}
            data-filter-submenu=""
            data-side={placement.side}
            id="filter-flyout-submenu"
            style={{
              position: "fixed",
              left: placement.left,
              top: placement.top,
              visibility: placement.placed ? "visible" : "hidden",
            }}
            className="z-[60] max-h-[calc(100vh-16px)] overflow-y-auto"
            onPointerEnter={clearCloseTimer}
            onPointerLeave={scheduleClose}
          >
            <FilterFlyoutPanel
              items={items}
              selectedSet={selectedSet}
              onToggleItem={onToggleItem}
              onToggleAll={onToggleAll}
              onApply={handleApply}
              onReset={onReset}
              categoryLabel={activeCategoryEntry ? tx(activeCategoryEntry.label) : undefined}
              className={panelClassName}
            />
          </div>,
          document.body
        )
      : null;

  return (
    <Popover open={open} onOpenChange={handleOpenChange} modal={false}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "h-9 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer",
            hasFilter
              ? "border-primary bg-primary text-primary-foreground shadow-xs"
              : "border-primary/40 text-primary bg-card hover:bg-primary/5"
          )}
        >
          <span>{tx("Filter")}</span>
          <i className="ri-arrow-down-s-line text-xs opacity-90" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={8}
        collisionPadding={8}
        data-filter-flyout=""
        className={cn(
          "w-auto max-w-[calc(100vw-16px)] border-0 bg-transparent p-0 shadow-none",
          isMobile && "w-[calc(100vw-16px)] max-h-[70vh] overflow-y-auto"
        )}
      >
        {isMobile ? mobileView : desktopView}
      </PopoverContent>

      {submenu}
    </Popover>
  );
}
