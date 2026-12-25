import { LeaveBalanceHeroCard } from "../detail/LeaveBalanceSummary";

interface LeaveFormBalanceSummaryProps {
  hasEmployee: boolean;
  typeLabel: string;
  year: number;
  entitlement: number;
  used: number;
  available: number;
}

/** Create Leave mobile hero balance card. Ring and summary share one data source. */
export function LeaveFormBalanceSummary({
  hasEmployee,
  typeLabel,
  year,
  entitlement,
  used,
  available,
}: LeaveFormBalanceSummaryProps) {
  return (
    <div className="md:hidden">
      <LeaveBalanceHeroCard
        typeLabel={hasEmployee ? typeLabel : ""}
        year={year}
        entitlement={hasEmployee ? entitlement : 0}
        used={hasEmployee ? used : 0}
        available={hasEmployee ? available : 0}
        empty={!hasEmployee}
      />
    </div>
  );
}
