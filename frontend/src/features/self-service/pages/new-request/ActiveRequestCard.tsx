import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { useUiText } from "@/hooks/useUiText";
import type { ActiveRequestOption, RequestTypeId } from "./requestTypes";

interface ActiveRequestCardProps {
  option: ActiveRequestOption;
  badgeText: string;
  onSelect: (id: RequestTypeId) => void;
}

export function ActiveRequestCard({ option, badgeText, onSelect }: ActiveRequestCardProps) {
  const $ui = useUiText();
  const Icon = option.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(option.id)}
      className="group flex min-h-[176px] flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:focus-visible:ring-offset-slate-950"
    >
      <div className="flex w-full items-start justify-between gap-2">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${option.accentBg} ${option.accentText}`}
        >
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${option.badgeClasses}`}
        >
          {badgeText}
        </span>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between gap-1">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white">
            {$ui(option.title)}
          </h3>
          <ChevronRightIcon
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 dark:text-slate-500"
          />
        </div>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {$ui(option.subtitle)}
        </p>
      </div>
    </button>
  );
}
