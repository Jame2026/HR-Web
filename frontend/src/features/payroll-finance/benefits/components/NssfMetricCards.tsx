import { useUiText as useAppUiText } from "@/hooks/useUiText";
interface NssfMetricCardsProps {
  totalCount: number;
  registeredCount: number;
  unregisteredCount: number;
}

export function NssfMetricCards({
  totalCount,
  registeredCount,
  unregisteredCount,
}: NssfMetricCardsProps) {
  const $ui = useAppUiText();
  const coverageRate = totalCount > 0 ? Math.round((registeredCount / totalCount) * 100) : 0;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      <div className="bg-white rounded-2xl border border-border shadow-2xs p-4">
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">{$ui("Total Employees")}</p>
        <p className="text-2xl font-bold text-foreground">{totalCount}</p>
      </div>
      <div className="bg-white rounded-2xl border border-border shadow-2xs p-4">
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">{$ui("NSSF Registered")}</p>
        <p className="text-2xl font-bold text-green-600">{registeredCount}</p>
      </div>
      <div className="bg-white rounded-2xl border border-border shadow-2xs p-4">
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">{$ui("Pending Registration")}</p>
        <p className="text-2xl font-bold text-orange-500">{unregisteredCount}</p>
      </div>
      <div className="bg-white rounded-2xl border border-border shadow-2xs p-4">
        <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">{$ui("Coverage Rate")}</p>
        <p className="text-2xl font-bold text-primary">{coverageRate}%</p>
      </div>
    </div>
  );
}
