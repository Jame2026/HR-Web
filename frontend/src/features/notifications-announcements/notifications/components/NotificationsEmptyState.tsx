import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface NotificationsEmptyStateProps {
  filtersActive: boolean;
  onResetFilters: () => void;
}

export const NotificationsEmptyState = memo(function NotificationsEmptyState({
  filtersActive,
  onResetFilters,
}: NotificationsEmptyStateProps) {
  const $ui = useAppUiText();
  return (
    <div className="text-center py-20 bg-white border border-border rounded-2xl shadow-2xs">
      <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
        <i className="ri-notification-off-line text-2xl text-gray-300" />
      </div>
      <p className="text-base font-bold text-foreground">
        {filtersActive ? $ui("No notifications match your filters") : $ui("You're all caught up")}
      </p>
      <p className="text-sm text-muted-foreground mt-1">
        {filtersActive
          ? $ui("Try adjusting or clearing your filters.")
          : $ui("New activity across the workspace will show up here.")}
      </p>
      {filtersActive && (
        <button
          onClick={onResetFilters}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-muted hover:bg-accent border border-border text-foreground text-sm font-bold rounded-xl transition-colors cursor-pointer"
        >
          <i className="ri-filter-off-line text-sm" />{$ui("Clear filters")}</button>
      )}
    </div>
  );
});
