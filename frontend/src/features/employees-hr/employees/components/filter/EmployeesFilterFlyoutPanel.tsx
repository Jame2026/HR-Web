import { uiText as appUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUiText } from "@/hooks/useUiText";
import { memo, useState, useMemo, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";

export interface FilterOptionItem {
  id: string;
  label: string;
  fullLabel?: string;
  isSubItem?: boolean;
}

interface EmployeesFilterFlyoutPanelProps {
  items: FilterOptionItem[];
  selectedSet: Set<string>;
  onToggleItem: (id: string) => void;
  onToggleAll: () => void;
  onApply: () => void;
  onReset: () => void;
  categoryLabel?: string;
  className?: string;
}

export const EmployeesFilterFlyoutPanel = memo(function EmployeesFilterFlyoutPanel({
  items,
  selectedSet,
  onToggleItem,
  onToggleAll,
  onApply,
  onReset,
  categoryLabel,
  className,
}: EmployeesFilterFlyoutPanelProps) {
  const $ui = useAppUiText();
  const tx = useUiText();
  const [searchTerm, setSearchTerm] = useState("");
  const [displayLimit, setDisplayLimit] = useState(30);

  // Reset search term and display limit when switching category
  useEffect(() => {
    setSearchTerm("");
    setDisplayLimit(30);
  }, [items]);

  const filteredItems = useMemo(() => {
    if (!searchTerm.trim()) return items;
    const q = searchTerm.toLowerCase().trim();
    return items.filter(
      (i) =>
        (i.label.toLowerCase().includes(q) || appUiText(i.label).toLowerCase().includes(q)) ||
        (i.fullLabel && (i.fullLabel.toLowerCase().includes(q) || appUiText(i.fullLabel).toLowerCase().includes(q)))
    );
  }, [items, searchTerm]);

  const isFiltering = searchTerm.trim().length > 0;
  const allSelected =
    filteredItems.length > 0 && filteredItems.every((i) => selectedSet.has(i.id));
  const visibleItems = filteredItems.slice(0, displayLimit);
  const hasMore = filteredItems.length > displayLimit;

  const handleToggleAllOrFiltered = useCallback(() => {
    if (!isFiltering) {
      onToggleAll();
      return;
    }
    const allFilteredChecked =
      filteredItems.length > 0 && filteredItems.every((i) => selectedSet.has(i.id));
    if (allFilteredChecked) {
      filteredItems.forEach((i) => {
        if (selectedSet.has(i.id)) onToggleItem(i.id);
      });
    } else {
      filteredItems.forEach((i) => {
        if (!selectedSet.has(i.id)) onToggleItem(i.id);
      });
    }
  }, [isFiltering, onToggleAll, filteredItems, selectedSet, onToggleItem]);

  return (
    <div
      className={cn(
        "flex w-80 max-w-[calc(100vw-2rem)] flex-col rounded-md border border-border bg-card text-sm leading-5 text-foreground shadow-lg",
        className
      )}
    >
      {/* Quick Search inside filter category */}
      <div className="px-3 pt-3">
        <div className="relative">
          <i className="ri-search-line pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-base text-muted-foreground" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setDisplayLimit(30);
            }}
            placeholder={categoryLabel ? tx('Search {{category}}...', { category: tx(categoryLabel) }) : tx('Search...')}
            className="h-9 w-full rounded-md border border-border bg-muted pl-8 pr-8 text-sm leading-5 text-foreground placeholder-slate-400 transition-colors focus:border-primary focus:bg-card focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded text-base text-muted-foreground hover:text-foreground"
            >
              <i className="ri-close-line text-base" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Checkbox List */}
      <div className="mt-2 max-h-64 overflow-y-auto pb-1">
        {/* 'All' Checkbox */}
        <label className="flex min-h-10 cursor-pointer select-none items-center gap-2.5 px-3 hover:bg-accent">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={handleToggleAllOrFiltered}
            className="size-4 shrink-0 cursor-pointer rounded border-input text-primary focus:ring-primary"
          />
          <span className="font-medium text-foreground">
            {tx(isFiltering ? "Select All Matches" : "All")}
          </span>
        </label>

        {/* Item Checkboxes */}
        {visibleItems.length === 0 ? (
          <div className="px-3 py-6 text-center text-sm text-muted-foreground">{tx("No matching options")}</div>
        ) : (
          visibleItems.map((item) => {
            const isChecked = selectedSet.has(item.id);
            return (
              <label
                key={item.id}
                className={cn(
                  "flex min-h-10 cursor-pointer select-none items-center gap-2.5 px-3 hover:bg-accent",
                  item.isSubItem && "pl-6"
                )}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleItem(item.id)}
                  className="size-4 shrink-0 cursor-pointer rounded border-input text-primary focus:ring-primary"
                />
                <span
                  className={cn(
                    "truncate text-foreground",
                    isChecked && "font-medium"
                  )}
                  title={item.fullLabel || item.label}
                >
                  {$ui(item.label)}
                </span>
              </label>
            );
          })
        )}

        {/* Load More Button */}
        {hasMore && (
          <button
            type="button"
            onClick={() => setDisplayLimit((prev) => prev + 30)}
            className="flex w-full cursor-pointer items-center gap-1.5 px-3 py-2 text-left text-sm font-medium text-primary hover:underline"
          >
            <i className="ri-refresh-line text-base" />
            <span>{tx('Load More ({{shown}}/{{total}})', { shown: visibleItems.length, total: filteredItems.length })}</span>
          </button>
        )}
      </div>

      {/* Bottom Action Buttons matching screenshot */}
      <div className="flex shrink-0 items-center gap-2 border-t border-border p-2.5">
        <button
          type="button"
          onClick={onApply}
          className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-[#1E3066]"
        >
          <i className="ri-filter-3-fill text-base" />
          <span>{tx("Apply")}</span>
        </button>
        <button
          type="button"
          onClick={onReset}
          className="flex h-9 cursor-pointer items-center justify-center gap-1 rounded-md bg-slate-200/80 px-3 text-sm font-medium text-foreground transition-colors hover:bg-slate-300"
        >
          <i className="ri-refresh-line text-base" />
          <span>{tx("Reset")}</span>
        </button>
      </div>
    </div>
  );
});
