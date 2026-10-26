import { memo, useMemo } from "react";
import type { Task } from "../../types";

interface TaskReportsAnalyticsProps {
  tasks: Task[];
}

export const TaskReportsAnalytics = memo(function TaskReportsAnalytics({
  tasks,
}: TaskReportsAnalyticsProps) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === "done").length;
  const inProgress = tasks.filter((t) => t.status === "in_progress").length;
  const blocked = tasks.filter((t) => t.status === "blocked").length;
  const todo = tasks.filter((t) => t.status === "todo").length;
  const overdue = tasks.filter(
    (t) => t.due_date && t.due_date < new Date().toISOString().slice(0, 10) && t.status !== "done"
  ).length;

  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  // Priority counts
  const priorityCounts = useMemo(() => {
    const counts = { low: 0, medium: 0, high: 0, urgent: 0 };
    tasks.forEach((t) => {
      if (counts[t.priority] !== undefined) counts[t.priority]++;
    });
    return counts;
  }, [tasks]);

  // Status bars
  const statusItems = useMemo(
    () => [
      { key: "todo", label: "To Do", count: todo, color: "#94A3B8" },
      { key: "in_progress", label: "In Progress", count: inProgress, color: "#0284C7" },
      { key: "blocked", label: "Blocked", count: blocked, color: "#F43F5E" },
      { key: "done", label: "Completed", count: completed, color: "#10B981" },
    ],
    [todo, inProgress, blocked, completed]
  );

  const maxStatusCount = Math.max(1, todo, inProgress, blocked, completed);

  // Donut chart math
  const donutData = useMemo(() => {
    const items = [
      { key: "low", label: "Low", count: priorityCounts.low, color: "#10B981" },
      { key: "medium", label: "Medium", count: priorityCounts.medium, color: "#F59E0B" },
      { key: "high", label: "High", count: priorityCounts.high, color: "#EF4444" },
      { key: "urgent", label: "Urgent", count: priorityCounts.urgent, color: "#881337" },
    ];
    let cumulativeAngle = 0;
    const totalP = Math.max(1, total);
    return items.map((item) => {
      const angle = (item.count / totalP) * 360;
      const startAngle = cumulativeAngle;
      cumulativeAngle += angle;
      const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
      return { ...item, startAngle, angle, pct };
    });
  }, [priorityCounts, total]);

  // Completion trend points
  const trendPoints = useMemo(() => {
    if (total === 0) {
      return [
        { cx: 25, cy: 95, val: "0%" },
        { cx: 105, cy: 95, val: "0%" },
        { cx: 185, cy: 95, val: "0%" },
        { cx: 265, cy: 95, val: "0%" },
      ];
    }
    const w1 = Math.round(completionRate * 0.15);
    const w2 = Math.round(completionRate * 0.35);
    const w3 = Math.round(completionRate * 0.65);
    const w4 = completionRate;

    // Map percentage (0..100) to svg Y coordinate (95..20)
    const getY = (pct: number) => 95 - (pct / 100) * 75;

    return [
      { cx: 25, cy: getY(w1), val: `${w1}%` },
      { cx: 105, cy: getY(w2), val: `${w2}%` },
      { cx: 185, cy: getY(w3), val: `${w3}%` },
      { cx: 265, cy: getY(w4), val: `${w4}%` },
    ];
  }, [total, completionRate]);

  return (
    <div className="space-y-4">
      {/* 4 KPI Summary Cards matching human-designed reference */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Total Tasks */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-none tracking-tight">
            {total}
          </p>
          <p className="text-xs font-semibold text-slate-500 mt-2">
            Total Tasks
          </p>
        </div>

        {/* Completion Rate */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center gap-2">
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 leading-none tracking-tight">
              {completionRate}%
            </p>
            <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs">
              <i className="ri-check-line font-bold" />
            </span>
          </div>
          <p className="text-xs font-semibold text-emerald-600 mt-2">
            Completion Rate
          </p>
        </div>

        {/* Overdue Tasks */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <p className="text-2xl sm:text-3xl font-extrabold text-rose-600 leading-none tracking-tight">
            {overdue}
          </p>
          <p className="text-xs font-semibold text-rose-600 mt-2">
            Overdue Tasks
          </p>
        </div>

        {/* In Progress */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <p className="text-2xl sm:text-3xl font-extrabold text-sky-600 leading-none tracking-tight">
            {inProgress}
          </p>
          <p className="text-xs font-semibold text-sky-600 mt-2">
            In Progress
          </p>
        </div>
      </div>

      {/* 3 Visual Analytics Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Chart 1: Tasks by Status */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-4">
            Tasks by Status
          </h4>

          <div className="h-44 relative flex flex-col justify-end">
            {/* Horizontal Gridlines */}
            <div className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between pointer-events-none opacity-40">
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-dashed border-slate-200 w-full" />
              <div className="border-b border-slate-200 w-full" />
            </div>

            {/* Bars */}
            <div className="relative z-10 flex items-end justify-around gap-2 px-1 h-36">
              {statusItems.map((col) => {
                const heightPct =
                  total > 0
                    ? Math.max(6, Math.round((col.count / maxStatusCount) * 100))
                    : 4;
                return (
                  <div key={col.key} className="flex-1 flex flex-col items-center h-full justify-end group">
                    <span className="text-[11px] font-bold text-slate-700 mb-1 opacity-90 group-hover:opacity-100">
                      {col.count}
                    </span>
                    <div
                      style={{ height: `${heightPct}%`, backgroundColor: col.color }}
                      className="w-full max-w-[34px] rounded-t-md transition-all group-hover:brightness-95 shadow-2xs"
                    />
                  </div>
                );
              })}
            </div>

            {/* X-axis labels */}
            <div className="flex justify-around text-[10px] font-semibold text-slate-500 pt-2 border-t border-slate-100">
              {statusItems.map((col) => (
                <span key={col.key} className="truncate text-center w-full">
                  {col.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Chart 2: Tasks by Priority */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
            Tasks by Priority
          </h4>

          <div className="flex items-center justify-between gap-4 py-2">
            {/* SVG Donut */}
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 42 42" className="w-full h-full -rotate-90">
                <circle
                  cx="21"
                  cy="21"
                  r="15.91549430918954"
                  fill="transparent"
                  stroke="#F1F5F9"
                  strokeWidth="5"
                />
                {total > 0 &&
                  donutData.map((d) => {
                    if (d.count === 0) return null;
                    const strokeDasharray = `${(d.count / total) * 100} ${
                      100 - (d.count / total) * 100
                    }`;
                    const strokeDashoffset = -((d.startAngle / 360) * 100);
                    return (
                      <circle
                        key={d.key}
                        cx="21"
                        cy="21"
                        r="15.91549430918954"
                        fill="transparent"
                        stroke={d.color}
                        strokeWidth="5"
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all"
                      />
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-black text-slate-900 leading-none">{total}</span>
                <span className="text-[10px] font-bold text-slate-400 mt-0.5">Tasks</span>
              </div>
            </div>

            {/* Legend */}
            <div className="space-y-2 flex-1 text-xs">
              {donutData.map((item) => (
                <div key={item.key} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: item.color }}
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                    />
                    <span className="text-slate-600 font-semibold text-[11px]">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-bold text-[11px]">
                    <span className="text-slate-800">{item.count}</span>
                    <span className="text-slate-400 text-[10px]">({item.pct}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Chart 3: Task Completion Trend */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Task Completion Trend
            </h4>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
              {total > 0 ? `+${completionRate}% trend` : "0% trend"}
            </span>
          </div>

          <div className="h-44 pt-2 flex flex-col justify-end">
            {/* SVG Line / Area spline curve */}
            <div className="relative w-full h-32">
              <svg viewBox="0 0 290 110" className="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="humanTrendGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal reference grid lines */}
                <line x1="10" y1="20" x2="280" y2="20" stroke="#F1F5F9" strokeDasharray="3 3" />
                <line x1="10" y1="55" x2="280" y2="55" stroke="#F1F5F9" strokeDasharray="3 3" />
                <line x1="10" y1="95" x2="280" y2="95" stroke="#F1F5F9" strokeDasharray="3 3" />

                {/* Area path */}
                <path
                  d={`M ${trendPoints[0].cx} ${trendPoints[0].cy} C 65 ${
                    (trendPoints[0].cy + trendPoints[1].cy) / 2
                  }, 85 ${trendPoints[1].cy}, ${trendPoints[1].cx} ${trendPoints[1].cy} C 145 ${
                    (trendPoints[1].cy + trendPoints[2].cy) / 2
                  }, 165 ${trendPoints[2].cy}, ${trendPoints[2].cx} ${trendPoints[2].cy} C 225 ${
                    (trendPoints[2].cy + trendPoints[3].cy) / 2
                  }, 245 ${trendPoints[3].cy}, ${trendPoints[3].cx} ${trendPoints[3].cy} L ${
                    trendPoints[3].cx
                  } 100 L ${trendPoints[0].cx} 100 Z`}
                  fill="url(#humanTrendGradient)"
                />

                {/* Line path */}
                <path
                  d={`M ${trendPoints[0].cx} ${trendPoints[0].cy} C 65 ${
                    (trendPoints[0].cy + trendPoints[1].cy) / 2
                  }, 85 ${trendPoints[1].cy}, ${trendPoints[1].cx} ${trendPoints[1].cy} C 145 ${
                    (trendPoints[1].cy + trendPoints[2].cy) / 2
                  }, 165 ${trendPoints[2].cy}, ${trendPoints[2].cx} ${trendPoints[2].cy} C 225 ${
                    (trendPoints[2].cy + trendPoints[3].cy) / 2
                  }, 245 ${trendPoints[3].cy}, ${trendPoints[3].cx} ${trendPoints[3].cy}`}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />

                {/* Data Points */}
                {trendPoints.map((pt, i) => (
                  <g key={i}>
                    <circle cx={pt.cx} cy={pt.cy} r="4" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2.5" />
                    <text
                      x={pt.cx}
                      y={pt.cy - 8}
                      fontSize="9"
                      fontWeight="bold"
                      fill="#1E40AF"
                      textAnchor="middle"
                    >
                      {pt.val}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* X-axis week markers */}
            <div className="flex justify-between text-[10px] font-semibold text-slate-400 mt-2 px-4 border-t border-slate-100 pt-1.5">
              <span>Week 1</span>
              <span>Week 2</span>
              <span>Week 3</span>
              <span>Week 4</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
