import { useUiText as useAppUiText } from "@/hooks/useUiText";

interface LeaveBalanceHeroCardProps {
  typeLabel: string;
  year: number;
  entitlement: number;
  used: number;
  available: number;
  /** No employee picked yet: ring at zero with a prompt. */
  empty?: boolean;
  /** Probation/internship: show the eligibility message instead of "0 days left". */
  notEligible?: boolean;
  emptyMessage?: string;
  notEligibleMessage?: string;
}

const RING_RADIUS = 38;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Blue gradient balance hero with a donut chart. Shared by View Leave Detail
 * and Create Leave so both show the same card.
 */
export function LeaveBalanceHeroCard({
  typeLabel,
  year,
  entitlement,
  used,
  available,
  empty = false,
  notEligible = false,
  emptyMessage,
  notEligibleMessage,
}: LeaveBalanceHeroCardProps) {
  const $ui = useAppUiText();
  const totalDays = Number(entitlement) || 0;
  const usedDays = Number(used) || 0;
  const availableDays = Number(available) || 0;
  const leftShare =
    totalDays > 0 ? Math.min(1, Math.max(0, availableDays / totalDays)) : 0;
  const showPrompt = empty || notEligible;
  const showLegend = !showPrompt && totalDays > 0;
  const trackOnly = showPrompt || totalDays <= 0;
  const message = empty
    ? emptyMessage || $ui("Select an employee to see leave balance")
    : notEligibleMessage || $ui("Not eligible during probation");

  return (
    <div className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#1E3FAE] via-[#1F5FD6] to-[#2B86E8] p-4 text-white shadow-lg shadow-blue-900/20">
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <svg viewBox="0 0 96 96" className="size-24 -rotate-90" aria-hidden="true">
            <circle
              cx="48"
              cy="48"
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(255,255,255,0.2)"
              strokeWidth="9"
            />
            {!trackOnly && usedDays > 0 ? (
              <circle
                cx="48"
                cy="48"
                r={RING_RADIUS}
                fill="none"
                stroke="#fbbf24"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${RING_CIRCUMFERENCE * (1 - leftShare)} ${RING_CIRCUMFERENCE}`}
              />
            ) : null}
            <circle
              cx="48"
              cy="48"
              r={RING_RADIUS}
              fill="none"
              stroke="#7dd3fc"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${RING_CIRCUMFERENCE * (trackOnly ? 0 : leftShare)} ${RING_CIRCUMFERENCE}`}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <div className="text-2xl font-extrabold leading-none">
                {showPrompt ? 0 : availableDays}
              </div>
              <div className="mt-0.5 text-[9px] font-medium text-white/75">
                {$ui("of")} {showPrompt ? 0 : totalDays} {$ui("days")}
              </div>
            </div>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-white/70">
            {typeLabel}
            {typeLabel ? " · " : ""}
            {year}
          </p>
          {showPrompt ? (
            <p className="mt-1 text-sm font-semibold leading-snug text-white">
              {message}
            </p>
          ) : (
            <>
              <p className="mt-1 text-xl font-extrabold leading-tight">
                {availableDays}{" "}
                <span className="text-sm font-semibold text-white/90">
                  {$ui("days left")}
                </span>
              </p>
              <p className="mt-0.5 text-[11.5px] text-white/80">
                {usedDays} {$ui("used")}
              </p>
            </>
          )}
          {showLegend && (
            <div className="mt-2 flex items-center gap-3 text-[10.5px] font-medium text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-[#7dd3fc]" />
                {$ui("Left")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-[#fbbf24]" />
                {$ui("Used")}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface LeaveBalanceStatTilesProps {
  entitlement: number;
  used: number;
  available: number;
}

/** Three compact white stat tiles under the balance hero. */
export function LeaveBalanceStatTiles({
  entitlement,
  used,
  available,
}: LeaveBalanceStatTilesProps) {
  const $ui = useAppUiText();
  const miniCards = [
    {
      label: $ui("Total Leave Entitlement"),
      value: entitlement,
      icon: "ri-calendar-line",
      tone: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
    },
    {
      label: $ui("Total Leave Used"),
      value: used,
      icon: "ri-checkbox-circle-line",
      tone: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
    },
    {
      label: $ui("Total Leave Available"),
      value: available,
      icon: "ri-time-line",
      tone: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-2.5">
      {miniCards.map((card) => (
        <div
          key={card.label}
          className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
        >
          <span
            className={`inline-flex size-6 items-center justify-center rounded-md ${card.tone}`}
          >
            <i className={`${card.icon} text-[13px]`} aria-hidden="true" />
          </span>
          <div className="mt-1.5 text-xl font-bold leading-none text-slate-900 dark:text-slate-100">
            {card.value}
          </div>
          <div className="mt-1 text-[10px] font-medium leading-tight text-slate-500 dark:text-slate-400">
            {card.label}
          </div>
        </div>
      ))}
    </div>
  );
}
