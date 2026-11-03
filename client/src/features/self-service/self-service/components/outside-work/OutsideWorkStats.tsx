interface OutsideWorkStatsProps {
  totalDays: number;
  completedCount: number;
  totalHours: number;
}

export function OutsideWorkStats({ totalDays, completedCount, totalHours }: OutsideWorkStatsProps) {
  const stats = [
    { label: "Work Days", value: totalDays, icon: "ri-calendar-check-line" },
    { label: "Completed", value: completedCount, icon: "ri-checkbox-circle-line" },
    { label: "Total Hours", value: `${totalHours.toFixed(1)}h`, icon: "ri-time-line" },
  ];

  return (
    <div className="grid grid-cols-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-2xs overflow-hidden">
      {stats.map((stat) => (
        <div key={stat.label} className="flex flex-col items-center justify-center gap-1 p-3 text-center border-r last:border-r-0 border-slate-100 dark:border-slate-800">
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <i className={`${stat.icon} text-xs`} />
            {stat.label}
          </span>
          <span className="text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">{stat.value}</span>
        </div>
      ))}
    </div>
  );
}
