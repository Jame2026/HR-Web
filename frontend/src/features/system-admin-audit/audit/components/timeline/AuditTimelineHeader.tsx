import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface AuditTimelineHeaderProps {
  selectedCount: number;
  hasLogs: boolean;
  isAllPageSelected: boolean;
  isSomePageSelected: boolean;
  onToggleSelectPage: () => void;
  onClearSelection: () => void;
  onOpenBulkDeleteModal: () => void;
  filteredCount: number;
}

export const AuditTimelineHeader: React.FC<AuditTimelineHeaderProps> = ({
  selectedCount,
  hasLogs,
  isAllPageSelected,
  isSomePageSelected,
  onToggleSelectPage,
  onClearSelection,
  onOpenBulkDeleteModal,
  filteredCount,
}) => {
  const $ui = useAppUiText();
  if (selectedCount > 0) {
    return (
      <div className="px-5 py-3 bg-blue-50/80 border-b border-blue-100 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-200">
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={isAllPageSelected}
            ref={(el) => {
              if (el) el.indeterminate = isSomePageSelected;
            }}
            onChange={onToggleSelectPage}
            className="w-4 h-4 rounded border-input text-primary focus:ring-primary/30 cursor-pointer"
          />
          <span className="text-sm font-semibold text-primary">
            {selectedCount}{" "}{$ui("log")}{selectedCount > 1 ? "s" : ""}{$ui("selected")}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClearSelection}
            className="px-3 py-1.5 text-xs text-foreground hover:text-foreground hover:bg-white/80 rounded-lg transition-colors cursor-pointer"
          >{$ui("Deselect all")}</button>
          <button
            type="button"
            onClick={onOpenBulkDeleteModal}
            className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <i className="ri-delete-bin-line text-sm" />{$ui("Delete Selected (")}{selectedCount})
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-5 py-3 border-b border-border flex items-center justify-between">
      <div className="flex items-center gap-3">
        {hasLogs && (
          <input
            type="checkbox"
            checked={isAllPageSelected}
            ref={(el) => {
              if (el) el.indeterminate = isSomePageSelected;
            }}
            onChange={onToggleSelectPage}
            className="w-4 h-4 rounded border-input text-primary focus:ring-primary/30 cursor-pointer"
            title={$ui("Select all on this page")}
          />
        )}
        <span className="text-sm font-semibold text-foreground">{$ui("Activity Timeline")}</span>
      </div>
      <span className="text-xs text-muted-foreground">{filteredCount}{" "}{$ui("events")}</span>
    </div>
  );
};
