import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { LeaveTypeBalanceStats } from "../../types";
import { getLeaveTypeDisplay } from "../../utils/leaveDisplayUtils";

interface LeaveFormTypeBalancesProps {
  currentStats: LeaveTypeBalanceStats;
  /** Leave type name, used for the card heading (e.g. "Annual Leave Summary"). */
  leaveTypeLabel?: string;
}

const BALANCE_CARDS = [
  {
    key: "entitlement",
    statKey: "balance" as const,
    label: "Total Leave Entitlement",
    background: "linear-gradient(112deg, #e8485f 0%, #ef4f66 55%, #f2607a 100%)",
    shadowClass: "shadow-rose-500/30",
  },
  {
    key: "used",
    statKey: "used" as const,
    label: "Total Leave Used",
    background: "linear-gradient(112deg, #6d28d9 0%, #7c3aed 55%, #8b3ff2 100%)",
    shadowClass: "shadow-violet-500/30",
  },
  {
    key: "available",
    statKey: "available" as const,
    label: "Total Leave Available",
    background: "linear-gradient(112deg, #16b6c9 0%, #1cc2d6 55%, #2fd0e0 100%)",
    shadowClass: "shadow-cyan-500/30",
  },
];

export function LeaveFormTypeBalances({
  currentStats,
  leaveTypeLabel,
}: LeaveFormTypeBalancesProps) {
  const $ui = useAppUiText();
  const stats = currentStats || { balance: 0, used: 0, available: 0 };

  // Resolve the configured leave type name to its English display form, e.g. "Annual Leave Summary".
  const knownTypeName = leaveTypeLabel ? getLeaveTypeDisplay(leaveTypeLabel).fullName : "";
  const typeHeading =
    knownTypeName && knownTypeName !== leaveTypeLabel
      ? knownTypeName.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")")
      : leaveTypeLabel;

  const formatValue = (v: number | string | undefined | null) => {
    if (v === "No limit" || v === "Unlimited" || v === undefined || v === null) {
      return 0;
    }
    return v;
  };

  return (
    <section
      aria-label={$ui("Leave Summary")}
      className="hidden rounded-2xl border border-border bg-card p-3.5 shadow-sm sm:block sm:p-5 dark:border-white/10 dark:bg-slate-900/60"
    >
      <div className="flex items-center">
        <h3 className="min-w-0 text-sm font-bold leading-snug text-foreground sm:text-[15px] dark:text-slate-100">
          {typeHeading ? $ui(typeHeading) : $ui("Leave")}{" "}
          <span className="font-bold text-foreground dark:text-foreground">{$ui("Summary")}</span>
        </h3>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 sm:mt-4 sm:gap-4">
        {BALANCE_CARDS.map((card) => (
          <div
            key={card.key}
            className={`relative isolate flex min-h-[72px] flex-col justify-between overflow-hidden rounded-lg px-2.5 py-2 shadow-lg ring-1 ring-inset ring-white/20 sm:min-h-[96px] sm:px-4 sm:py-3 ${card.shadowClass}`}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10"
              style={{ background: card.background }}
            />
            {/* Soft bubbles in the lower-left corner, matching the reference cards. */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-9 -left-6 -z-10 size-24 rounded-full"
              style={{ background: "rgba(255,255,255,0.16)" }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 left-12 -z-10 size-16 rounded-full"
              style={{ background: "rgba(255,255,255,0.14)" }}
            />

            <p className="relative text-right text-[22px] font-semibold leading-none tracking-tight text-white/95 sm:text-[28px]">
              {formatValue(stats[card.statKey])}
            </p>
            <p className="relative mt-1.5 text-right text-[10px] font-normal leading-snug text-white/85 sm:mt-2 sm:text-[11px]">
              {$ui(card.label)}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
