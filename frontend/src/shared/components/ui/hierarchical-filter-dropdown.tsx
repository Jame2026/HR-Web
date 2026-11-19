import { memo, useState, useRef, useEffect, useCallback, useMemo } from "react";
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
  buttonLabel?: string;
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
  buttonLabel = "Filter",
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

    if (spaceRight < submenuWidth + minMargin && spaceLeft >= submenuWidth) {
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
  }, [activeCategory, isMobile]);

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
        aria-expanded={isOpen}
        aria-haspopup="true"
        className={cn(
          "h-9 px-3 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer select-none",
          isOpen || hasActiveFilter
            ? "border-primary bg-primary text-primary-foreground shadow-xs"
            : "border-primary/40 text-primary bg-card hover:bg-primary/5"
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

      {/* Main Dropdown - positioned directly below the button, aligned left */}
      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-0 top-full mt-1.5 z-50 bg-card border border-border rounded-lg shadow-xl text-xs py-1"
          style={{
            minWidth: isMobile ? "calc(100vw - 2rem)" : "12.5rem",
            maxWidth: isMobile ? "calc(100vw - 2rem)" : "14rem",
          }}
        >
          {/* Mobile Drill-Down: Submenu view */}
          {isMobile && mobileView === "submenu" && activeCategoryDef ? (
            <div className="p-2.5 flex flex-col w-full">
              <div className="flex items-center gap-2 pb-2 mb-2 border-b border-border">
                <button
                  type="button"
                  onClick={() => setMobileView("categories")}
                  className="flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 transition-colors cursor-pointer py-1 px-1.5 -ml-1 rounded hover:bg-accent"
                >
                  <i className="ri-arrow-left-s-line text-sm" />
                  <span>{$ui("Back")}</span>
                </button>
                <span className="text-muted-foreground text-xs">/</span>
                <span className="text-xs font-bold text-foreground truncate">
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
                className="w-full border-0 shadow-none p-0 bg-transparent"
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
                          "w-full px-3 py-2 text-left flex items-center justify-between text-xs transition-colors cursor-pointer select-none",
                          isActive
                            ? "bg-primary/10 text-primary font-semibold"
                            : "text-foreground hover:bg-accent"
                        )}
                        aria-expanded={isActive}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{$ui(cat.label)}</span>
                          {cat.count !== undefined && cat.count > 0 && (
                            <span className="px-1.5 py-0.2 bg-primary text-primary-foreground text-[10px] font-bold rounded-full leading-none shrink-0">
                              {cat.count}
                            </span>
                          )}
                        </div>
                        <i
                          className={cn(
                            "ri-arrow-right-s-line text-xs transition-colors shrink-0 ml-1.5",
                            isActive ? "text-primary font-bold" : "text-muted-foreground"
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
                            "absolute z-50 text-xs",
                            openSide === "left"
                              ? "right-full mr-1.5 pr-2 -mr-2"
                              : "left-full ml-1.5 pl-2 -ml-2"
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
                            className="w-64 bg-card border border-border rounded-lg shadow-xl"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Mobile Quick Apply Footer when categories list has pending selections */}
              {isMobile && (hasAnyDraft || hasActiveFilter) && (
                <div className="mt-1 pt-2 px-2.5 pb-1.5 border-t border-border flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplyAndClose}
                    className="flex-1 px-3 py-1.5 bg-primary hover:bg-[#1E3066] text-primary-foreground text-xs font-semibold rounded flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                  >
                    <i className="ri-filter-3-fill text-xs" />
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
