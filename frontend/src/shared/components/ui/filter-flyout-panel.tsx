import { uiText as appUiText } from "@/i18n/ui-text";
import { useUiText } from "@/hooks/useUiText";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

export interface FilterOptionItem {
  id: string;
  label: string;
  fullLabel?: string;
  isSubItem?: boolean;
}

export interface FilterFlyoutPanelProps {
  items: FilterOptionItem[];
  selectedSet: ReadonlySet<string>;
  onToggleItem: (id: string) => void;
  onToggleAll: () => void;
  onApply: () => void;
  onReset: () => void;
  categoryLabel?: string;
  className?: string;
}

export const FilterFlyoutPanel = memo(function FilterFlyoutPanel({
  items,
  selectedSet,
  onToggleItem,
  onToggleAll,
  onApply,
  onReset,
  categoryLabel,
  className,
}: FilterFlyoutPanelProps) {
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
        i.label.toLowerCase().includes(q) ||
        appUiText(i.label).toLowerCase().includes(q) ||
        (i.fullLabel &&
          (i.fullLabel.toLowerCase().includes(q) ||
            appUiText(i.fullLabel).toLowerCase().includes(q)))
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
    <div className={cn("w-64 py-2 px-2.5 flex flex-col bg-card text-foreground", className)}>
      {/* Quick Search inside filter category */}
      <div className="relative mb-2">
        <i className="ri-search-line absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setDisplayLimit(30);
          }}
          placeholder={
            categoryLabel
              ? tx("Search {{category}}...", { category: tx(categoryLabel) })
              : tx("Search...")
          }
          className="w-full pl-7 pr-6 py-1 text-xs border border-border rounded bg-muted focus:bg-card focus:outline-none focus:border-primary text-foreground placeholder:text-muted-foreground transition-colors"
        />
        {searchTerm && (
          <button
            type="button"
            onClick={() => setSearchTerm("")}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer"
          >
            <i className="ri-close-line text-xs" />
          </button>
        )}
      </div>

      {/* Scrollable Checkbox List */}
      <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 text-xs text-foreground">
        {/* 'All' Checkbox */}
        <label className="flex items-center gap-2 px-1.5 py-1 hover:bg-accent rounded cursor-pointer select-none">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={handleToggleAllOrFiltered}
            className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
          />
          <span className="font-medium text-foreground">
            {tx(isFiltering ? "Select All Matches" : "All")}
          </span>
        </label>

        {/* Item Checkboxes */}
        {visibleItems.length === 0 ? (
          <div className="py-4 text-center text-xs text-muted-foreground">
            {tx("No matching options")}
          </div>
        ) : (
          visibleItems.map((item) => {
            const isChecked = selectedSet.has(item.id);
            return (
              <label
                key={item.id}
                className={cn(
                  "flex items-center gap-2 px-1.5 py-0.5 hover:bg-accent rounded cursor-pointer select-none",
                  item.isSubItem && "pl-5 text-muted-foreground"
                )}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleItem(item.id)}
                  className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
                />
                <span className="truncate text-foreground" title={item.fullLabel || item.label}>
                  {tx(item.label)}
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
            className="w-full text-left px-1.5 py-1 text-[11px] text-primary hover:underline flex items-center gap-1 cursor-pointer font-medium"
          >
            <i className="ri-refresh-line text-xs" />
            <span>
              {tx("Load More ({{shown}}/{{total}})", {
                shown: visibleItems.length,
                total: filteredItems.length,
              })}
            </span>
          </button>
        )}
      </div>

      {/* Bottom Action Buttons */}
      <div className="mt-2.5 pt-2 border-t border-border flex items-center gap-2">
        <button
          type="button"
          onClick={onApply}
          className="flex-1 px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold rounded flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
        >
          <i className="ri-filter-3-fill text-xs" />
          <span>{tx("Apply")}</span>
        </button>
        <button
          type="button"
          onClick={onReset}
          className="px-3 py-1.5 bg-muted hover:bg-accent text-foreground text-xs font-medium rounded flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <i className="ri-refresh-line text-xs" />
          <span>{tx("Reset")}</span>
        </button>
      </div>
    </div>
  );
});
