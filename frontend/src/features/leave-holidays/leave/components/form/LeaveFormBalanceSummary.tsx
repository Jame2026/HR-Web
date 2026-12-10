import { LeaveBalanceHeroCard, LeaveBalanceStatTiles } from "../detail/LeaveBalanceSummary";

interface LeaveFormBalanceSummaryProps {
  hasEmployee: boolean;
  typeLabel: string;
  year: number;
  entitlement: number;
  used: number;
  available: number;
  notEligible?: boolean;
}

/** Create Leave mobile hero + stat tiles, visually identical to View Leave Detail. */
export function LeaveFormBalanceSummary({
  hasEmployee,
  typeLabel,
  year,
  entitlement,
  used,
  available,
  notEligible = false,
}: LeaveFormBalanceSummaryProps) {
  return (
    <div className="space-y-3 md:hidden">
      <LeaveBalanceHeroCard
        typeLabel={hasEmployee ? typeLabel : ""}
        year={year}
        entitlement={hasEmployee ? entitlement : 0}
        used={hasEmployee ? used : 0}
        available={hasEmployee ? available : 0}
        empty={!hasEmployee}
        notEligible={hasEmployee && notEligible}
      />
      <LeaveBalanceStatTiles
        entitlement={hasEmployee ? entitlement : 0}
        used={hasEmployee ? used : 0}
        available={hasEmployee ? available : 0}
      />
    </div>
  );
}
