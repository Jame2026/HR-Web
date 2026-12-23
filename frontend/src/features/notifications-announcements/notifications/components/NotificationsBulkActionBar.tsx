import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useRef, useEffect } from "react";

interface NotificationsBulkActionBarProps {
  totalCount: number;
  selectedCount: number;
  allSelected: boolean;
  isIndeterminate: boolean;
  onToggleSelectAll: () => void;
  onClearSelection: () => void;
  onMarkSelectedRead: () => void;
  onDeleteSelected: () => void;
  working?: boolean;
}

export const NotificationsBulkActionBar = memo(function NotificationsBulkActionBar({
  totalCount,
  selectedCount,
  allSelected,
  isIndeterminate,
  onToggleSelectAll,
  onClearSelection,
  onMarkSelectedRead,
  onDeleteSelected,
  working = false,
}: NotificationsBulkActionBarProps) {
  const $ui = useAppUiText();
  const checkboxRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (checkboxRef.current) {
      checkboxRef.current.indeterminate = isIndeterminate;
    }
  }, [isIndeterminate]);

  if (totalCount === 0) return null;

  return (
    <div className="flex items-center justify-between gap-2.5 bg-white px-3 sm:px-3.5 py-2 rounded-xl border border-border shadow-2xs mb-3">
      {/* Select All Checkbox & Label */}
      <label className="flex items-center gap-2 text-sm font-semibold text-foreground cursor-pointer select-none">
        <input
          ref={checkboxRef}
          type="checkbox"
          checked={allSelected}
          onChange={onToggleSelectAll}
          disabled={working}
          className="w-4 h-4 rounded text-primary border-input focus:ring-primary cursor-pointer"
        />
        <span>
          {allSelected
            ? $ui("All {{value0}} selected", { value0: (totalCount) })
            : selectedCount > 0
            ? $ui("{{value0}} of {{value1}} selected", { value0: (selectedCount), value1: (totalCount) })
            : $ui("Select all")}
        </span>
      </label>

      {/* Action Buttons when 1+ selected */}
      {selectedCount > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onMarkSelectedRead}
            disabled={working}
            className="flex items-center gap-1 px-3 py-1.5 text-sm font-semibold text-primary bg-blue-50/80 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
          >
            <i className="ri-mail-open-line text-sm" />
            <span>{$ui("Mark Read (")}{selectedCount})</span>
          </button>

          <button
            type="button"
            onClick={onDeleteSelected}
            disabled={working}
            className="flex items-center gap-1 px-3 py-1.5 text-sm font-semibold text-rose-600 bg-rose-50/80 border border-rose-200 rounded-lg hover:bg-rose-100 cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
          >
            <i className="ri-delete-bin-line text-sm" />
            <span>{$ui("Delete")}</span>
          </button>

          <button
            type="button"
            onClick={onClearSelection}
            disabled={working}
            className="px-2.5 py-1.5 text-sm text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg cursor-pointer transition-colors"
          >{$ui("Clear")}</button>
        </div>
      )}
    </div>
  );
});
