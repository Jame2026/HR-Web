import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo } from "react";
import type { AppUsageLog } from "../types";
import { actionLabels } from "../constants";
import { timeAgo, initials } from "../unityUtils";

interface AppActivityTabProps {
  appLogs: AppUsageLog[];
  totalMinutes: number;
}

export const AppActivityTab = memo(function AppActivityTab({
  appLogs,
  totalMinutes,
}: AppActivityTabProps) {
  const $ui = useAppUiText();
  const sortedLogs = useMemo(() => {
    return [...appLogs].sort(
      (a, b) => new Date(b.logged_at).getTime() - new Date(a.logged_at).getTime()
    );
  }, [appLogs]);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-[13px] font-semibold text-foreground">
          {appLogs.length}{" "}{$ui("Events &middot;")}{" "}{totalMinutes}{$ui("min total")}</p>
      </div>

      <div className="space-y-2">
        {sortedLogs.map((log) => {
          const emp = log.employees;
          const empName = emp ? `${emp.last_name} ${emp.first_name}` : "User";

          return (
            <div
              key={log.id}
              className="flex items-start gap-3 py-3 border-b border-gray-50 last:border-0 hover:bg-accent p-2 rounded-xl transition-colors"
            >
              {emp?.avatar_url ? (
                <img
                  src={emp.avatar_url}
                  alt={empName}
                  className="w-8 h-8 rounded-full object-cover shrink-0 mt-0.5 ring-1 ring-gray-100"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground text-xs font-bold shrink-0 mt-0.5">
                  {initials(emp?.first_name, emp?.last_name)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-[12px] text-foreground leading-snug">
                  <span className="font-semibold text-foreground">{empName}</span>{" "}
                  <span className="text-foreground">
                    {actionLabels[log.action] || log.action}
                  </span>
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] text-muted-foreground">{timeAgo(log.logged_at)}</span>
                  {log.duration_minutes > 0 && (
                    <span className="text-[10px] text-muted-foreground">{$ui("&middot;")}{log.duration_minutes}{$ui("min")}</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {appLogs.length === 0 && (
          <div className="py-8 text-center">
            <i className="ri-bar-chart-line text-3xl text-gray-300 block mb-2" />
            <p className="text-[13px] text-muted-foreground">{$ui("No activity recorded yet")}</p>
          </div>
        )}
      </div>
    </div>
  );
});
