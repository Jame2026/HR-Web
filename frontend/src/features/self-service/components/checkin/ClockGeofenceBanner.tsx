import { useUiText as useAppUiText } from "@/hooks/useUiText";
interface ClockGeofenceBannerProps {
  checkInMessage: string;
  checkInDistance?: number | null;
  branchRadius?: number;
  onReset: () => void;
}

export function ClockGeofenceBanner({
  checkInMessage,
  checkInDistance,
  branchRadius = 100,
  onReset,
}: ClockGeofenceBannerProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-700/60 rounded-xl p-3 text-xs space-y-2">
      <div className="flex items-start gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center shrink-0 text-rose-600 dark:text-rose-400">
          <i className="ri-map-pin-range-line text-base" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between">
            <p className="font-bold text-rose-900 dark:text-rose-200 text-xs uppercase tracking-wide">{$ui("Outside 100m Building Area")}</p>
            <button
              type="button"
              onClick={onReset}
              className="text-muted-foreground hover:text-foreground dark:hover:text-slate-200 cursor-pointer"
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
          <p className="text-[11.5px] text-rose-700 dark:text-rose-300 leading-snug mt-1">
            {$ui(checkInMessage)}
          </p>
          {checkInDistance != null && (
            <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100/80 dark:bg-rose-900/30 text-rose-800 dark:text-rose-300 text-[10.5px] font-semibold">
              <i className="ri-compass-3-line text-[11px]" />
              <span>{$ui("Current:")}{" "}{checkInDistance}{$ui("m (Allowed: max")}{" "}{branchRadius}m)</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
