import { memo } from "react";
import { useUiText } from "@/hooks/useUiText";
import type { ModuleCount } from "../types";

interface RecycleBinFilterChipsProps {
  filter: string;
  setFilter: (filter: string) => void;
  totalCount: number;
  counts: ModuleCount[];
}

export const RecycleBinFilterChips = memo(function RecycleBinFilterChips({
  filter,
  setFilter,
  totalCount,
  counts,
}: RecycleBinFilterChipsProps) {
  const $ui = useUiText();
  const tabs = [{ table: "all", name: "All", count: totalCount }, ...counts];

  return (
    <div className="flex w-fit min-w-0 max-w-full gap-1 overflow-x-auto overscroll-x-contain rounded-xl border border-[#dfe3ec] bg-[#edf0f6] p-1">
      {tabs.map(({ table, name, count }) => {
        const active = filter === table;
        return (
          <button
            key={table}
            type="button"
            aria-pressed={active}
            onClick={() => setFilter(table)}
            className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2b52d1] ${
              active ? "bg-white text-[#2b52d1] shadow-sm" : "text-slate-600 hover:bg-white/60"
            }`}
          >
            {$ui(name)}
            <span
              className={`min-w-5 rounded-full px-1.5 text-xs font-semibold tabular-nums leading-5 ${
                active ? "bg-[#2b52d1] text-white" : "bg-slate-200 text-slate-600"
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
});
