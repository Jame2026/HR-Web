import { BellAlertIcon, BellIcon } from "@heroicons/react/24/outline";
import { useUiText } from "@/hooks/useUiText";
import type { UpcomingRequestOption } from "./requestTypes";

interface ComingSoonRowProps {
  option: UpcomingRequestOption;
  isNotified: boolean;
  onToggleNotify: (id: UpcomingRequestOption["id"]) => void;
}

export function ComingSoonRow({ option, isNotified, onToggleNotify }: ComingSoonRowProps) {
  const $ui = useUiText();
  const Icon = option.icon;

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-200 bg-white/70 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900/50">
      <div className="flex min-w-0 items-center gap-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
          <Icon aria-hidden="true" className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-slate-700 dark:text-slate-300">
            {$ui(option.title)}
          </h3>
          <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
            {$ui(option.subtitle)}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onToggleNotify(option.id)}
        aria-pressed={isNotified}
        aria-label={$ui(isNotified ? "Notified" : "Notify")}
        className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 active:scale-95 ${
          isNotified
            ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300"
            : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        }`}
      >
        {isNotified ? (
          <>
            <BellAlertIcon aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{$ui("Notified")}</span>
          </>
        ) : (
          <>
            <BellIcon aria-hidden="true" className="h-3.5 w-3.5" />
            <span>{$ui("Notify")}</span>
          </>
        )}
      </button>
    </div>
  );
}
