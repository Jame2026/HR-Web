import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect, useMemo } from "react";
import { Building2, ChevronDown, ListFilter, RotateCcw, Search, X } from "lucide-react";

interface BranchOption {
  id: string;
  name: string;
  is_site?: boolean;
  branch_id?: string;
}

interface UsersFilterBarProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterBranch: string;
  setFilterBranch: (branchId: string) => void;
  isSuperAdmin: boolean;
  branches: BranchOption[];
  branchCounts: Record<string, number>;
  scopedTotal: number;
  /** Buttons placed at the end of the search row. */
  actions?: React.ReactNode;
}

// ── Flyout checkbox panel (mirrors EmployeesFilterFlyoutPanel) ───────────────
interface FlyoutPanelProps {
  items: { id: string; label: string; isSite?: boolean }[];
  selectedValues: string[];
  onApply: (ids: string[]) => void;
  onReset: () => void;
}

function UsersFilterFlyoutPanel({ items, selectedValues, onApply, onReset }: FlyoutPanelProps) {
  const $ui = useAppUiText();
  const [pending, setPending] = useState<Set<string>>(() => new Set(selectedValues));

  const itemsKey = items.map((i) => i.id).join(",");
  const selectedKey = [...selectedValues].sort().join(",");

  useEffect(() => {
    setPending(new Set(selectedValues));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey, selectedKey]);

  const allSelected = items.length > 0 && pending.size === items.length;

  const handleToggleAll = () => {
    if (allSelected) setPending(new Set());
    else setPending(new Set(items.map((i) => i.id)));
  };

  const handleToggleItem = (id: string) => {
    const next = new Set(pending);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPending(next);
  };

  return (
    <div className="flex w-56 flex-col bg-popover px-2.5 py-2">
      <div className="max-h-64 overflow-y-auto space-y-1 pr-1 text-xs text-foreground">
        <label className="flex items-center gap-2 px-1.5 py-1 hover:bg-accent rounded cursor-pointer select-none">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={handleToggleAll}
            className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
          />
          <span className="font-semibold text-foreground">{$ui("All")}</span>
        </label>

        {items.map((item) => (
          <label
            key={item.id}
            className="flex items-center gap-2 px-1.5 py-0.5 hover:bg-accent rounded cursor-pointer select-none"
          >
            <input
              type="checkbox"
              checked={pending.has(item.id)}
              onChange={() => handleToggleItem(item.id)}
              className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
            />
            <span
              className={`truncate ${item.isSite ? "text-muted-foreground pl-2" : "font-medium text-foreground"}`}
              title={$ui(item.label)}
            >
              {$ui(item.label)}
            </span>
          </label>
        ))}
      </div>

      <div className="mt-2.5 pt-2 border-t border-border flex items-center gap-2">
        <button
          type="button"
          onClick={() => onApply(allSelected ? [] : Array.from(pending))}
          className="flex-1 px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold rounded flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <ListFilter className="size-3.5" aria-hidden />
          <span>{$ui("Apply")}</span>
        </button>
        <button
          type="button"
          onClick={() => { setPending(new Set()); onReset(); }}
          className="px-3 py-1.5 bg-slate-200/80 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-foreground text-xs font-medium rounded flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <RotateCcw className="size-3.5" aria-hidden />
          <span>{$ui("Reset")}</span>
        </button>
      </div>
    </div>
  );
}

// ── Main filter bar ──────────────────────────────────────────────────────────
export const UsersFilterBar = memo(function UsersFilterBar({
  searchQuery,
  setSearchQuery,
  filterBranch,
  setFilterBranch,
  isSuperAdmin,
  branches,
  actions,
}: UsersFilterBarProps) {
  const $ui = useAppUiText();
  const [flyoutOpen, setFlyoutOpen] = useState(false);
  const flyoutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (flyoutRef.current && !flyoutRef.current.contains(e.target as Node)) {
        setFlyoutOpen(false);
      }
    }
    if (flyoutOpen) document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [flyoutOpen]);

  // Separate BU branches vs sites
  const pureBranches = useMemo(() => branches.filter((b) => !b.is_site), [branches]);
  const sites = useMemo(() => branches.filter((b) => b.is_site), [branches]);

  // Build flyout list matching the employee filter: BU header + "BU - Site" for each site
  // Same pattern as EmployeesFilterDropdown's siteOptions
  const flyoutItems = useMemo(() => {
    const list: { id: string; label: string; isSite?: boolean }[] = [];
    pureBranches.forEach((b) => {
      list.push({ id: b.id, label: b.name });
      sites
        .filter((s) => s.branch_id === b.id)
        .forEach((s) => list.push({ id: s.id, label: `${b.name} - ${s.name}`, isSite: true }));
    });
    // Orphan sites (no matched parent BU)
    sites
      .filter((s) => !s.branch_id || !pureBranches.find((b) => b.id === s.branch_id))
      .forEach((s) => list.push({ id: s.id, label: s.name, isSite: true }));
    return list;
  }, [pureBranches, sites]);

  const selectedIds = useMemo(
    () => (filterBranch && filterBranch !== "all" ? filterBranch.split(",").filter(Boolean) : []),
    [filterBranch]
  );

  const hasActiveFilter = selectedIds.length > 0;

  const activePillLabel = useMemo(() => {
    if (!hasActiveFilter) return null;
    if (selectedIds.length === 1) {
      const found = flyoutItems.find((x) => x.id === selectedIds[0]);
      return found ? found.label : selectedIds[0];
    }
    return $ui("{{value0}} selected", { value0: selectedIds.length });
  }, [hasActiveFilter, selectedIds, flyoutItems, $ui]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={$ui("Search user by name, email, role, or branch...")}
            className="h-10 w-full rounded-[8px] border border-slate-300 bg-background pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary dark:border-border"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label={$ui("Clear search")}
              className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          )}
        </div>

        {/* Flyout filter button (Super Admin only) */}
        {isSuperAdmin && branches.length > 0 && (
          <div className="relative shrink-0" ref={flyoutRef}>
            <div className={`flex h-10 items-center rounded-lg border bg-background ${flyoutOpen || hasActiveFilter ? "border-primary text-primary" : "border-border text-foreground"}`}>
              <button
                type="button"
                onClick={() => setFlyoutOpen((o) => !o)}
                aria-expanded={flyoutOpen}
                className="flex h-full min-w-0 flex-1 items-center gap-2 px-4 text-sm font-medium"
              >
                <Building2 className="size-4 shrink-0" aria-hidden />
                <span className="truncate">{hasActiveFilter ? activePillLabel : $ui("Filter by BU / Site")}</span>
                {!hasActiveFilter && <ChevronDown className="ml-auto size-4 shrink-0" aria-hidden />}
              </button>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => setFilterBranch("all")}
                  aria-label={$ui("Clear filter")}
                  className="flex h-full items-center pr-3"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </div>

            {flyoutOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-11 z-50 overflow-hidden rounded-lg border border-border bg-popover text-xs sm:left-auto sm:right-0"
              >
                <UsersFilterFlyoutPanel
                  items={flyoutItems}
                  selectedValues={selectedIds}
                  onApply={(ids) => {
                    setFilterBranch(ids.length > 0 ? ids.join(",") : "all");
                    setFlyoutOpen(false);
                  }}
                  onReset={() => {
                    setFilterBranch("all");
                    setFlyoutOpen(false);
                  }}
                />
              </div>
            )}
          </div>
        )}
        {actions}
    </div>
  );
});
