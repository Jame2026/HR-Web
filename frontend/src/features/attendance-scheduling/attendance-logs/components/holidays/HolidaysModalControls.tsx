import { useUiText as useAppUiText } from "@/hooks/useUiText";
const AVAILABLE_YEARS = [2024, 2025, 2026, 2027, 2028];

interface HolidaysModalControlsProps {
  year: number;
  setYear: (year: number) => void;
  canManage: boolean;
  syncing: boolean;
  showAddForm: boolean;
  onSync: () => void;
  onToggleAddForm: () => void;
}

export function HolidaysModalControls({
  year,
  setYear,
  canManage,
  syncing,
  showAddForm,
  onSync,
  onToggleAddForm,
}: Readonly<HolidaysModalControlsProps>) {
  const $ui = useAppUiText();
  return (
    <div className="p-3 sm:p-4 border-b border-border bg-muted flex flex-wrap items-center justify-between gap-2">
      {/* Year selector pills */}
      <div className="flex items-center gap-1 bg-white p-0.5 sm:p-1 rounded-xl border border-border shadow-2xs">
        {AVAILABLE_YEARS.map((y) => (
          <button
            key={y}
            type="button"
            onClick={() => setYear(y)}
            className={`px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-all cursor-pointer ${
              year === y
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-foreground hover:text-foreground dark:hover:text-white"
            }`}
          >
            {y}
          </button>
        ))}
      </div>

      {/* Sync Button & Add Button */}
      <div className="flex items-center gap-1.5">
        {canManage && (
          <>
            <button
              type="button"
              onClick={onSync}
              disabled={syncing}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-primary dark:text-blue-300 hover:bg-blue-100 text-[11px] sm:text-xs font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
              title={$ui("Sync official Cambodia public holidays from the calendar API")}
            >
              <i className={`ri-refresh-line text-xs ${syncing ? "animate-spin" : ""}`} />
              <span>{syncing ? $ui("Syncing...") : $ui("Sync {{value0}}", { value0: (year) })}</span>
            </button>

            <button
              type="button"
              onClick={onToggleAddForm}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-border text-foreground hover:bg-accent text-[11px] sm:text-xs font-bold transition-all shadow-2xs cursor-pointer"
            >
              <i className={`ri-${showAddForm ? "subtract" : "add"}-line text-xs`} />
              <span>{showAddForm ? $ui("Cancel") : $ui("Add Holiday")}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
