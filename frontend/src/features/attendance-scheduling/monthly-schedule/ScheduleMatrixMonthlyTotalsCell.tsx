import { useMatrixColumns } from "./useMatrixColumns";
import { memo, useMemo } from "react";
import type { EmployeeRosterRow, DayColumn } from "./types";

interface Props {
  emp: EmployeeRosterRow;
  dayColumns: DayColumn[];
}

export const ScheduleMatrixMonthlyTotalsCell = memo(function ScheduleMatrixMonthlyTotalsCell({
  emp,
  dayColumns,
}: Props) {
  const { matrixColumn } = useMatrixColumns();
  const totals = useMemo(() => {
    let workSched = 0;
    let onDutySched = 0;
    let clocked = 0;
    let lost = 0;

    dayColumns.forEach((col) => {
      const cell = emp.dailySchedules[col.dateString];
      if (!cell) return;
      const s = cell.scheduledHours ?? 0;
      workSched += s;
      if (!col.isHoliday) {
        onDutySched += s;
      }
      const c = cell.clockedHours ?? 0;
      clocked += c;
      const l = cell.lostHours ?? 0;
      lost += l;
    });

    const finalOnDuty = onDutySched > 0 ? onDutySched : workSched;

    return {
      workSched: workSched.toFixed(workSched % 1 === 0 ? 0 : 1),
      onDutySched: finalOnDuty.toFixed(finalOnDuty % 1 === 0 ? 0 : 1),
      clocked: clocked.toFixed(clocked % 1 === 0 ? 0 : 2),
      lost: lost.toFixed(lost % 1 === 0 ? 0 : 2),
    };
  }, [emp.dailySchedules, dayColumns]);

  return (
    <>
      {/* 1. Work Schedule (Hour) */}
      <td {...matrixColumn("Work Schedule(Hour)")} className="w-[82px] min-w-[82px] max-w-[82px] select-none border-b border-border p-0.5 font-mono">
        <div className="flex h-[56px] w-full items-center justify-center rounded-[3px] bg-primary/10 text-xs font-bold text-slate-800">
          {totals.workSched}
        </div>
      </td>

      {/* 2. On Duty Hour (3 Tiers: S, C, L) */}
      <td {...matrixColumn("On Duty Hour")} className="w-[84px] min-w-[84px] max-w-[84px] select-none border-b border-border p-0.5 font-mono">
        <div className="w-full overflow-hidden rounded-[3px] bg-primary/10 text-slate-800">
          <div className="flex h-[18px] items-center justify-center text-[10.5px] font-bold">
            {totals.onDutySched}
          </div>
          <div className="flex h-[18px] items-center justify-center border-t border-b border-slate-900/5 bg-slate-900/[0.03] text-[10.5px] font-semibold">
            {totals.clocked}
          </div>
          <div className="flex h-[18px] items-center justify-center text-[10.5px] font-bold text-emerald-700">
            {totals.lost}
          </div>
        </div>
      </td>
    </>
  );
});
