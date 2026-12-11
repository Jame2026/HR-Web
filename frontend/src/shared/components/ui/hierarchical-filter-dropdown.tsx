import { memo, useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { cn } from "@/lib/utils";
import {
  EmployeesFilterFlyoutPanel,
  type FilterOptionItem,
} from "@/features/employees-hr/employees/components/filter/EmployeesFilterFlyoutPanel";

export type { FilterOptionItem };

export interface FilterCategoryItem {
  id: string;
  label: string;
  items: FilterOptionItem[];
  selectedSet: Set<string>;
  onToggleItem: (id: string) => void;
  onToggleAll: () => void;
  onReset: () => void;
  count?: number;
}

export interface HierarchicalFilterDropdownProps {
  appearance?: "default" | "attendance-browser";
  buttonLabel?: string;
  buttonClassName?: string;
  align?: "start" | "end";
  hasActiveFilter?: boolean;
  categories: FilterCategoryItem[];
  onApply: () => void;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

function useIsMobile(breakpoint = 640) {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.innerWidth < breakpoint;
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setIsMobile(window.innerWidth < breakpoint);
    mql.addEventListener("change", update);
    window.addEventListener("resize", update);
    return () => {
      mql.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, [breakpoint]);

  return isMobile;
}

export const HierarchicalFilterDropdown = memo(function HierarchicalFilterDropdown({
  appearance = "default",
  buttonLabel = "Filter",
  buttonClassName,
  align = "start",
  hasActiveFilter = false,
  categories = [],
  onApply,
  onOpenChange,
  className,
}: HierarchicalFilterDropdownProps) {
  const $ui = useAppUiText();
  const isMobile = useIsMobile(640);
  const [isOpen, setIsOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"categories" | "submenu">("categories");

  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const submenuRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isHoveringSubmenuRef = useRef(false);

  const [openSide, setOpenSide] = useState<"right" | "left">("right");
  const [topOffset, setTopOffset] = useState<number>(0);

  const activeCategoryDef = useMemo(
    () => categories.find((c) => c.id === activeCategory),
    [categories, activeCategory]
  );

  useLayoutEffect(() => {
    if (!isOpen) return;
    const positionMenu = () => {
      const menu = menuRef.current;
      if (!menu) return;
      menu.style.transform = "";
      const bounds = menu.getBoundingClientRect();
      const offset = Math.max(12 - bounds.left, Math.min(0, window.innerWidth - 12 - bounds.right));
      menu.style.transform = `translateX(${offset}px)`;
    };
    positionMenu();
    window.addEventListener("resize", positionMenu);
    return () => window.removeEventListener("resize", positionMenu);
  }, [isOpen, isMobile, align]);

  // Position submenu relative to selected parent category item
  const updateSubmenuPosition = useCallback(() => {
    if (!activeCategory || isMobile) return;
    const itemEl = itemRefs.current[activeCategory];
    if (!itemEl) return;

    const itemRect = itemEl.getBoundingClientRect();
    const submenuEl = submenuRef.current;
    const submenuWidth = submenuEl ? submenuEl.offsetWidth : 270;
    const submenuHeight = submenuEl ? submenuEl.offsetHeight : 340;
    const minMargin = 12;

    // Horizontal check: open left if not enough space on right
    const spaceRight = window.innerWidth - itemRect.right;
    const spaceLeft = itemRect.left;

    if ((appearance === "attendance-browser" || spaceRight < submenuWidth + minMargin) && spaceLeft >= submenuWidth) {
      setOpenSide("left");
    } else {
      setOpenSide("right");
    }

    // Vertical check: align with top of item, but shift up if overflowing bottom of screen
    const spaceBelow = window.innerHeight - itemRect.top;
    if (spaceBelow < submenuHeight + minMargin) {
      const overflow = submenuHeight + minMargin - spaceBelow;
      const maxShiftUp = Math.max(0, itemRect.top - minMargin);
      setTopOffset(-Math.min(overflow, maxShiftUp));
    } else {
      setTopOffset(0);
    }
  }, [activeCategory, isMobile, appearance]);

  useEffect(() => {
    updateSubmenuPosition();
  }, [updateSubmenuPosition]);

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveCategory(null);
        setMobileView("categories");
        onOpenChange?.(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
        setActiveCategory(null);
        setMobileView("categories");
        onOpenChange?.(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onOpenChange]);

  const handleToggleOpen = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      if (!next) {
        setActiveCategory(null);
        setMobileView("categories");
      }
      onOpenChange?.(next);
      return next;
    });
  }, [onOpenChange]);

  const handleApplyAndClose = useCallback(() => {
    onApply();
    setIsOpen(false);
    setActiveCategory(null);
    setMobileView("categories");
    onOpenChange?.(false);
  }, [onApply, onOpenChange]);

  // Desktop hover handlers with flicker-free grace period
  const handleCategoryMouseEnter = useCallback(
    (catId: string) => {
      if (isMobile) return;
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setActiveCategory(catId);
    },
    [isMobile]
  );

  const handleCategoryMouseLeave = useCallback(() => {
    if (isMobile) return;
    closeTimerRef.current = setTimeout(() => {
      if (!isHoveringSubmenuRef.current) {
        setActiveCategory(null);
      }
    }, 120);
  }, [isMobile]);

  const handleSubmenuMouseEnter = useCallback(() => {
    if (isMobile) return;
    isHoveringSubmenuRef.current = true;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, [isMobile]);

  const handleSubmenuMouseLeave = useCallback(() => {
    if (isMobile) return;
    isHoveringSubmenuRef.current = false;
    closeTimerRef.current = setTimeout(() => {
      setActiveCategory(null);
    }, 120);
  }, [isMobile]);

  const handleCategoryClick = useCallback(
    (catId: string) => {
      if (isMobile) {
        setActiveCategory(catId);
        setMobileView("submenu");
      } else {
        setActiveCategory(catId);
      }
    },
    [isMobile]
  );

  const hasAnyDraft = useMemo(
    () => categories.some((c) => c.selectedSet.size > 0),
    [categories]
  );

  return (
    <div className={cn("relative inline-block text-left", className)} ref={containerRef}>
      {/* Main Filter Button */}
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-label={$ui(buttonLabel)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={cn(
          "h-9 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer select-none",
          isOpen || hasActiveFilter
            ? "border-primary bg-primary text-primary-foreground shadow-xs"
            : "border-primary/40 text-primary bg-card hover:bg-primary/5",
          buttonClassName
        )}
      >
        <span>{$ui(buttonLabel)}</span>
        <i
          className={cn(
            "ri-arrow-down-s-line text-xs opacity-90 transition-transform duration-150",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {/* Keep the category menu below its trigger and within the viewport. */}
      {isOpen && (
        <div
          ref={menuRef}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute top-full z-50 mt-2 rounded-md border border-border bg-card py-1 shadow-lg",
            align === "end" ? "right-0" : "left-0",
            isMobile ? "w-[calc(100vw-2rem)]" : appearance === "attendance-browser" ? "w-52 rounded-sm border-[#ededed] bg-white py-0 shadow-lg before:absolute before:-top-2 before:right-5 before:h-3.5 before:w-3.5 before:rotate-45 before:border-l before:border-t before:border-[#ededed] before:bg-white" : "w-60"
          )}
        >
          {/* Mobile Drill-Down: Submenu view */}
          {isMobile && mobileView === "submenu" && activeCategoryDef ? (
            <div className="flex w-full flex-col p-3">
              <div className="mb-2 flex items-center gap-2 border-b border-border pb-2">
                <button
                  type="button"
                  onClick={() => setMobileView("categories")}
                  className="flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-sm font-medium text-primary transition-colors hover:bg-accent"
                >
                  <i className="ri-arrow-left-s-line text-base" />
                  <span>{$ui("Back")}</span>
                </button>
                <span className="text-sm text-muted-foreground">/</span>
                <span className="truncate text-sm font-medium text-foreground">
                  {$ui(activeCategoryDef.label)}
                </span>
              </div>
              <EmployeesFilterFlyoutPanel
                items={activeCategoryDef.items}
                selectedSet={activeCategoryDef.selectedSet}
                onToggleItem={activeCategoryDef.onToggleItem}
                onToggleAll={activeCategoryDef.onToggleAll}
                onApply={handleApplyAndClose}
                onReset={activeCategoryDef.onReset}
                categoryLabel={activeCategoryDef.label}
                className="w-full max-w-none rounded-none border-0 bg-transparent p-0 shadow-none"
              />
            </div>
          ) : (
            /* Desktop / Mobile Categories List */
            <>
              <div className="py-0.5">
                {categories.map((cat) => {
                  const isActive = activeCategory === cat.id;
                  const isCatSelected = cat.selectedSet.size > 0;
                  return (
                    <div
                      key={cat.id}
                      ref={(el) => {
                        itemRefs.current[cat.id] = el;
                      }}
                      className="relative"
                      onMouseEnter={() => handleCategoryMouseEnter(cat.id)}
                      onMouseLeave={handleCategoryMouseLeave}
                    >
                      <button
                        type="button"
                        onClick={() => handleCategoryClick(cat.id)}
                        className={cn(
                          "flex min-h-10 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm leading-5 transition-colors cursor-pointer select-none",
                          isActive
                            ? "bg-primary/10 text-primary font-medium"
                            : isCatSelected
                              ? "bg-primary/5 font-medium text-foreground"
                              : "text-foreground hover:bg-accent",
                          appearance === "attendance-browser" && "px-5 py-2.5 font-normal text-[#777] hover:bg-sky-50"
                        )}
                        aria-expanded={isActive}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate">{$ui(cat.label)}</span>
                          {cat.count !== undefined && cat.count > 0 && (
                            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-none text-primary-foreground">
                              {cat.count}
                            </span>
                          )}
                        </div>
                        <i
                          className={cn(
                            appearance === "attendance-browser" ? "ri-arrow-left-s-fill shrink-0 text-base" : "ri-arrow-right-s-line shrink-0 text-base transition-colors",
                            isActive ? "text-primary" : "text-muted-foreground"
                          )}
                        />
                      </button>

                      {/* Desktop Child Submenu rendered immediately beside this parent category item */}
                      {!isMobile && isActive && (
                        <div
                          ref={submenuRef}
                          onMouseEnter={handleSubmenuMouseEnter}
                          onMouseLeave={handleSubmenuMouseLeave}
                          className={cn(
                            "absolute z-50",
                            openSide === "left"
                              ? "right-full mr-1 before:absolute before:inset-y-0 before:-right-1 before:w-1 before:content-['']"
                              : "left-full ml-1 before:absolute before:inset-y-0 before:-left-1 before:w-1 before:content-['']"
                          )}
                          style={{
                            top: topOffset,
                          }}
                        >
                          <EmployeesFilterFlyoutPanel
                            items={cat.items}
                            selectedSet={cat.selectedSet}
                            onToggleItem={cat.onToggleItem}
                            onToggleAll={cat.onToggleAll}
                            onApply={handleApplyAndClose}
                            onReset={cat.onReset}
                            categoryLabel={cat.label}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Mobile Quick Apply Footer when categories list has pending selections */}
              {isMobile && (hasAnyDraft || hasActiveFilter) && (
                <div className="mt-1 flex items-center gap-2 border-t border-border px-3 pb-2 pt-2">
                  <button
                    type="button"
                    onClick={handleApplyAndClose}
                    className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-[#1E3066]"
                  >
                    <i className="ri-filter-3-fill text-base" />
                    <span>{$ui("Apply")}</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
});
