import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { cn } from "@/lib/utils";
import React from "react";
import type { ProratePreviewResult } from "../../services/leaveSettingsService";

type CarryForward = NonNullable<ProratePreviewResult["carry_forward"]>;

interface LeaveTypeCarryBreakdownProps {
  carry: CarryForward;
  toYear: number;
}

function formatDays(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export const LeaveTypeCarryBreakdown: React.FC<LeaveTypeCarryBreakdownProps> = ({ carry, toYear }) => {
  const $ui = useAppUiText();
  const rows: Array<{ label: string; value: string; strong?: boolean }> = [
    { label: $ui("Carried into {{year}}", { year: carry.from_year }), value: `+ ${formatDays(carry.carried_in_previous_year)}` },
    {
      label: carry.pending
        ? $ui("Earned in {{year}} (pending probation)", { year: carry.from_year })
        : $ui("Earned in {{year}}", { year: carry.from_year }),
      value: `+ ${formatDays(carry.earned)}`,
    },
    { label: $ui("Seniority"), value: `+ ${formatDays(carry.seniority)}` },
    { label: $ui("Used in {{year}}", { year: carry.from_year }), value: `− ${formatDays(carry.used)}` },
    {
      label: $ui("Balance on 31 Dec {{year}}", { year: carry.from_year }),
      value: formatDays(carry.year_end_balance),
      strong: true,
    },
  ];

  return (
    <div
      className={cn(
        "rounded-lg border px-4 py-3 text-[12px]",
        carry.pending
          ? "border-amber-200 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/10"
          : "border-slate-200 bg-white dark:border-border dark:bg-background"
      )}
    >
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">
          {$ui("Carry Forward from {{from}} to {{to}}", { from: carry.from_year, to: toYear })}
        </h4>
        <span className="text-slate-500">
          {$ui("Max {{max}} days · Minimum balance {{min}}", {
            max: formatDays(carry.max_days),
            min: formatDays(carry.min_balance),
          })}
        </span>
      </div>

      <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[1fr_auto] sm:max-w-md">
        {rows.map((row) => (
          <React.Fragment key={row.label}>
            <dt className={cn("text-slate-600 dark:text-slate-300", row.strong && "border-t border-slate-200 pt-1 font-medium text-slate-800 dark:border-border dark:text-slate-100")}>
              {row.label}
            </dt>
            <dd className={cn("text-right tabular-nums text-slate-800 dark:text-slate-200", row.strong && "border-t border-slate-200 pt-1 font-semibold dark:border-border")}>
              {row.value}
            </dd>
          </React.Fragment>
        ))}
      </dl>

      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
        <span className="font-semibold text-slate-800 dark:text-slate-100">
          {$ui("Carried to {{year}}", { year: toYear })}:{" "}
          <span className={carry.pending ? "text-amber-700" : "text-[#2F80C8]"}>{formatDays(carry.carried)}</span>
          {carry.pending && <span className="ml-1 font-normal text-amber-700">({$ui("pending until confirmed")})</span>}
        </span>
        {carry.forfeited > 0 && (
          <span className="text-rose-600">{$ui("Lost: {{days}}", { days: formatDays(carry.forfeited) })}</span>
        )}
        {carry.carried > 0 && (
          <span className="text-slate-500">
            {carry.expires_on
              ? $ui("Use by {{date}}", { date: carry.expires_on })
              : $ui("Does not expire")}
          </span>
        )}
      </div>
    </div>
  );
};
