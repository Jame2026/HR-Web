import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AppUsageLog } from "../types";
import { actionLabels } from "../constants";
import { timeAgo } from "../unityUtils";

interface UnityActivityFeedProps {
  usageLogs: AppUsageLog[];
}

export const UnityActivityFeed = memo(function UnityActivityFeed({
  usageLogs,
}: UnityActivityFeedProps) {
  const $ui = useAppUiText();
  return (
    <div className="max-w-2xl">
      <p className="text-[13px] font-semibold text-foreground mb-4">{usageLogs.length}{" "}{$ui("total events recorded")}</p>
      <div className="space-y-1">
        {usageLogs.map((log) => {
          const emp = log.employees;
          const app = log.unity_apps;
          return (
            <div key={log.id} className="flex items-start gap-3 p-3 rounded-xl hover:bg-accent transition-colors">
              {emp?.avatar_url ? (
                <img src={emp.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover flex-shrink-0 mt-0.5" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground text-xs font-bold flex-shrink-0 mt-0.5">
                  {emp?.last_name?.[0]}{emp?.first_name?.[0]}
                </div>
              )}
              <div className="flex-1">
                <p className="text-[12px] text-foreground">
                  <span className="font-semibold">{emp?.last_name} {emp?.first_name}</span>
                  {" "}{actionLabels[log.action] || log.action}{" "}
                  <span className="font-medium text-primary">{$ui("in")}{" "}{app?.name}</span>
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] text-muted-foreground">{timeAgo(log.logged_at)}</span>
                  {log.duration_minutes > 0 && <span className="text-[10px] text-muted-foreground">{$ui("&middot;")}{" "}{log.duration_minutes}{$ui("min")}</span>}
                </div>
              </div>
              {app && (
                <div className="w-6 h-6 rounded-md flex items-center justify-center text-white text-xs flex-shrink-0" style={{ backgroundColor: app.color }}>
                  <i className={`${app.icon} w-3 h-3 flex items-center justify-center`} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});
