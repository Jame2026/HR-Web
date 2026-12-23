import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";

interface NotificationsFilterBarProps {
  search: string;
  setSearch: (search: string) => void;
}

export const NotificationsFilterBar = memo(function NotificationsFilterBar({
  search,
  setSearch,
}: NotificationsFilterBarProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white rounded-xl border border-border p-2 sm:p-2.5 shadow-2xs flex items-center mb-4 sm:mb-5">
      {/* Search Input */}
      <div className="relative flex-1 min-w-0 md:max-w-xs">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={$ui("Search notifications...")}
          className="w-full pl-9 pr-7 py-2 bg-muted border border-border rounded-lg text-sm text-foreground placeholder-slate-400 focus:bg-white focus:outline-none focus:border-primary transition-colors"
        />
        {search && (
          <button
            onClick={() => setSearch("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <i className="ri-close-line text-sm" />
          </button>
        )}
      </div>
    </div>
  );
});
